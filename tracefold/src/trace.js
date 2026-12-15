// Shared between a plain browser script and Node's CommonJS loader.
const Tracefold = (() => {
  'use strict';
  const MAX_BYTES = 32 * 1024 * 1024;
  const WAIT = new Set(['SEND', 'REPLY', 'MUTEX', 'READY']);
  const capture = 'tracelogger -s 1 -F 1 -F 2 -F 6 -F 7 -f /tmp/run.kev';
  const printerFormat = 'c:0x%016c CPU:%02C %-16Z:%-18z';
  const convert = "traceprinter -f run.kev -p '" + printerFormat + "' -o run.txt";
  const advice = {
    REPLY: [
      'The server received the message. The client was waiting for a reply.',
      'Check for blocking work between MsgReceive() and MsgReply() on the server.',
    ],
    SEND: [
      'The client was waiting for a server thread to receive its message.',
      'Check whether the channel has a receiver available in MsgReceive().',
    ],
    READY: [
      'The thread was runnable but waiting for CPU time.',
      'Inspect priorities, competing work and CPU affinity during this window.',
    ],
    MUTEX: [
      'The thread was waiting to acquire a mutex.',
      'Trace the lock owner and look for slow work inside the critical section.',
    ],
    RUNNING: [
      'The scheduler placed this thread on a CPU.',
      'This span can include interrupt time. Compare the same window across threads.',
    ],
  };
  function read(text) {
    if (typeof text !== 'string' || text.includes('\0'))
      throw Error('Expected text. Convert the .kev file with traceprinter first.');
    if (text.length > MAX_BYTES) throw Error('Export a smaller window (up to 32 MiB).');
    const lines = text.split(/\r?\n/);
    const events = [],
      names = new Map(),
      active = new Map(),
      lanes = [],
      cpus = new Set();
    let hz = 0,
      release = '',
      machine = '',
      cpuCount = 0,
      synthetic = false;
    let high = 0n,
      previous = null,
      origin = null,
      short = false,
      partial = 0;
    let current;
    // The printer can wrap event parameters onto indented lines, especially process names.
    function commit() {
      if (!current) return;
      const { kind, state, payload, line, time, cpu } = current;
      const pid = /\bpid\s*:\s*(\d+)\b/i.exec(payload)?.[1];
      const tid = /\btid\s*:\s*(\d+)\b/i.exec(payload)?.[1];
      if ((pid && !Number.isSafeInteger(+pid)) || (tid && !Number.isSafeInteger(+tid)))
        throw Error('Invalid ID on line ' + line);
      if (kind === 'PROCESS') {
        if (!pid) return;
        const name = /\bname:\s*([^\r\n]+)/i.exec(payload)?.[1]?.trim().split('/').pop();
        if (state.startsWith('PROCCREATE')) {
          if (name) names.set(pid, name);
          else names.delete(pid);
        }
        if (state.startsWith('PROCDESTROY')) {
          names.delete(pid);
          for (const [key, lane] of active) if (lane.pid === +pid) active.delete(key);
        }
        return;
      }
      if (kind !== 'THREAD' || !state.startsWith('TH')) return;
      if (!pid || !tid)
        throw Error('Missing pid or tid at line ' + line + '. Check the traceprinter format.');
      const id = +pid + ':' + +tid;
      if (state === 'THCREATE') active.delete(id);
      if (!active.has(id)) {
        const lane = {
          key: lanes.length,
          id,
          pid: +pid,
          tid: +tid,
          name: names.get(pid) || 'pid_' + pid,
          events: [],
          spans: [],
        };
        lanes.push(lane);
        active.set(id, lane);
      }
      const lane = active.get(id);
      const e = { cpu, line, state: state.slice(2), time, key: lane.key };
      events.push(e);
      lane.events.push(e);
      if (e.state === 'DESTROY' || e.state === 'DEAD') active.delete(id);
    }
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i];
      const header = /^\s*TRACE_(\w+)::\s*(.*?)\s*$/.exec(s);
      if (header) {
        const [, key, value] = header;
        if (key === 'CYCLES_PER_SEC') {
          if (hz || previous !== null)
            throw Error('Use a single trace with one clock header before the events.');
          hz = Number(value);
        }
        if (key === 'SYS_RELEASE') release = value;
        if (key === 'MACHINE') machine = value;
        if (key === 'CPU_NUM') cpuCount = Number(value);
        if (key === 'SYNTHETIC') synthetic = value === 'TRUE';
        continue;
      }
      const match = /^\s*([ct]):0x([\da-f]+)\s+CPU:\s*(\d+)\s+(\w+)\s*:\s*(\w*)\s*(.*)$/i.exec(s);
      if (!match) {
        if (/^(?:\s*[ct]:|.*\bCPU:\s*\d+\s+THREAD\s*:)/i.test(s))
          throw Error(
            'Unknown timestamp or event at line ' + (i + 1) + '. Use the export command in Capture guide.',
          );
        if (current && /^\s+\w+\s*:/.test(s)) current.payload += '\n' + s;
        continue;
      }
      commit();
      if (!Number.isSafeInteger(hz) || hz <= 0)
        throw Error('Missing TRACE_CYCLES_PER_SEC clock rate. Keep the traceprinter header.');
      const [, prefix, hex, core, kind, state, payload] = match;
      if (hex.length > 16) throw Error('Invalid cycle counter on line ' + (i + 1));
      // The default t: format can print only the low word. CONTROL:TIME supplies the high word.
      let tick = BigInt('0x' + hex);
      if (prefix === 't' && hex.length <= 8) {
        short = true;
        const anchor = kind === 'CONTROL' && state === 'TIME' && /\bmsb:\s*(0x[\da-f]+)/i.exec(payload);
        if (anchor) high = BigInt(anchor[1]) << 32n;
        tick += high;
      } else {
        high = (tick >> 32n) << 32n;
      }
      if (previous !== null && tick < previous)
        throw Error(
          'Time moves backwards on line ' + (i + 1) + '. Use an ordered capture with full 64-bit cycles.',
        );
      if (origin === null) origin = tick;
      previous = tick;
      const time = (Number(tick - origin) * 1e6) / hz;
      cpus.add(+core);
      current = { kind, state, payload, line: i + 1, time, cpu: +core };
    }
    commit();
    if (!events.length)
      throw Error('No THREAD events found. Use traceprinter text and keep thread tracing enabled.');
    if (previous === origin) throw Error('At least two distinct timestamps are required.');
    const duration = (Number(previous - origin) * 1e6) / hz;
    const waits = [];
    for (const lane of lanes) {
      // Never assume the trace boundary is a state change or the end of a wait.
      for (let i = 0; i < lane.events.length; i++) {
        const a = lane.events[i];
        if (a.state === 'CREATE' || a.state === 'DESTROY' || a.state === 'DEAD') continue;
        while (
          lane.events[i + 1]?.state === a.state &&
          (a.state !== 'RUNNING' || lane.events[i + 1]?.cpu === a.cpu)
        )
          i++;
        const b = lane.events[i + 1];
        if (!b) {
          if (WAIT.has(a.state)) partial++;
          continue;
        }
        const us = Math.round((b.time - a.time) * 1e6) / 1e6;
        if (us <= 0) continue;
        const span = {
          key: lane.key,
          state: a.state,
          cpu: a.cpu,
          start: a.time,
          end: b.time,
          us,
          line: a.line,
          endLine: b.line,
          next: b.state,
          nextCpu: b.cpu,
        };
        lane.spans.push(span);
        if (WAIT.has(span.state)) waits.push(span);
      }
    }
    waits.sort((a, b) => b.us - a.us || a.start - b.start);
    const warnings = [];
    if (short)
      warnings.push('Short counters rely on CONTROL:TIME anchors. Use full cycles for a reliable CI check.');
    if (partial)
      warnings.push(partial + ' open wait' + (partial === 1 ? '' : 's') + ' excluded at the trace boundary.');
    if (release && !/^8\.0\b/.test(release))
      warnings.push('This capture reports release ' + release + '. Designed for QNX 8.0.');
    return {
      hz,
      release,
      machine,
      cpuCount: Math.max(cpus.size, Number.isSafeInteger(cpuCount) ? cpuCount : 0),
      synthetic,
      lines,
      events,
      duration,
      lanes,
      waits,
      warnings,
      partial,
      short,
    };
  }
  function analyze(trace, budget, pid) {
    if (!Number.isFinite(budget) || budget <= 0) throw Error('Enter a positive budget in microseconds.');
    const waits = pid === undefined ? trace.waits : trace.waits.filter((s) => trace.lanes[s.key].pid === pid);
    return { budget, waits, overruns: waits.filter((s) => s.us > budget) };
  }
  // For single-period workers that sleep once per iteration, bracket each active window.
  // A capture may begin within an iteration. Require both a wake and a subsequent sleep.
  function cycles(lane, limit) {
    if (!Number.isFinite(limit) || limit <= 0) throw Error('Enter a positive cycle limit.');
    const all = [];
    let wake = null;
    for (let i = 1; i < lane.events.length; i++) {
      const e = lane.events[i],
        before = lane.events[i - 1];
      if (before.state === 'NANOSLEEP' && ['READY', 'RUNNING'].includes(e.state)) {
        wake = e;
      }
      if (!wake || e.state !== 'NANOSLEEP') continue;
      const us = Math.round((e.time - wake.time) * 1e6) / 1e6;
      if (us > 0)
        all.push({ start: wake.time, end: e.time, us, key: lane.key, line: wake.line, endLine: e.line });
      wake = null;
    }
    let j = 0;
    for (const c of all) {
      while (j < lane.spans.length && lane.spans[j].start < c.end) {
        const s = lane.spans[j++];
        if (s.start >= c.start && WAIT.has(s.state) && (!c.peak || s.us > c.peak.us)) c.peak = s;
      }
    }
    return { all, late: all.filter((c) => c.us > limit), limit, lane };
  }
  function overlap(trace, span) {
    // Running at the same time is evidence of concurrency, never of IPC or lock ownership.
    return trace.lanes
      .filter((l) => l.key !== span.key)
      .map((lane) => {
        let us = 0;
        for (const s of lane.spans) {
          if (s.start >= span.end) break;
          if (s.end > span.start && s.state === 'RUNNING')
            us += Math.min(s.end, span.end) - Math.max(s.start, span.start);
        }
        return { key: lane.key, us };
      })
      .filter((x) => x.us > 0)
      .sort((a, b) => b.us - a.us);
  }
  function report(trace, result, loop) {
    function describe(s) {
      const { name, pid, tid } = trace.lanes[s.key];
      return {
        name,
        pid,
        tid,
        state: s.state,
        startUs: s.start,
        endUs: s.end,
        waitUs: s.us,
        excessUs: Math.max(0, s.us - result.budget),
        entryLine: s.line,
        exitLine: s.endLine,
        nextState: s.next,
        check: advice[s.state][1],
      };
    }
    return {
      format: 'tracefold/v1',
      synthetic: trace.synthetic,
      release: trace.release,
      machine: trace.machine,
      cyclesPerSecond: trace.hz,
      cpus: trace.cpuCount,
      durationUs: trace.duration,
      threadEvents: trace.events.length,
      threads: trace.lanes.length,
      budgetUs: result.budget,
      completedWaits: result.waits.length,
      controlLoop: loop && {
        name: loop.lane.name,
        pid: loop.lane.pid,
        tid: loop.lane.tid,
        limitUs: loop.limit,
        completed: loop.all.length,
        late: loop.late.length,
        cycles: loop.all.map(({ peak, ...c }) => ({ ...c, longestWait: peak && describe(peak) })),
      },
      longest: result.waits.length ? describe(result.waits[0]) : null,
      overruns: result.overruns.map(describe),
      warnings: trace.warnings,
    };
  }
  return { read, analyze, cycles, overlap, report, WAIT, advice, capture, convert, printerFormat, MAX_BYTES };
})();
if (typeof module !== 'undefined') module.exports = Tracefold;
