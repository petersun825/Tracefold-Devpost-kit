const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const tf = require('../src/trace');
const samples = require('../src/samples');
const read = (i) => tf.read(samples.make(i));
const header = ' TRACE_CYCLES_PER_SEC:: 1000000\n';
const row = (t, state, cpu = 0) =>
  'c:0x' +
  BigInt(t).toString(16).padStart(16, '0') +
  ' CPU:0' +
  cpu +
  ' THREAD   :TH' +
  state +
  ' pid:53 tid:1\n';
const cli = (...args) => spawnSync(process.execPath, ['cli.js', ...args], { encoding: 'utf8' });

test('full-width clock preserves adjacent ticks beyond safe integer range', () => {
  const start = 0xf0123456789abcden;
  const t = tf.read(header + row(start, 'REPLY') + row(start + 1n, 'RUNNING'));
  assert.equal(t.waits[0].us, 1);
  assert.equal(t.duration, 1);
});
test('default printer padding, wrapped names and a low word rollover', () => {
  const t = tf.read(
    header +
      't:0xfffffffc CPU:00 CONTROL :TIME msb:0x0000000a, lsb(offset):0xfffffffc\n' +
      't:0xfffffffd CPU:00 PROCESS :PROCCREATE_NAME\n    ppid:1\n    pid:53\n    name:/bin/pump\n' +
      't:0xfffffffe CPU:01 THREAD  :THREADY     pid:53 tid:1\n' +
      't:0x00000001 CPU:00 CONTROL :TIME msb:0x0000000b, lsb(offset):0x00000001\n' +
      't:0x00000002 CPU:00 THREAD  :THRUNNING\n    pid:53\n    tid:1\n',
  );
  assert.equal(t.lanes[0].name, 'pump');
  assert.equal(t.waits[0].us, 4);
  assert.equal(t.waits[0].nextCpu, 0);
  assert.equal(t.short, true);
});
test('ignore sleep, receive, same-tick states and open tail waits', () => {
  const t = tf.read(
    header +
      row(0, 'NANOSLEEP') +
      row(4000, 'RECEIVE') +
      row(4100, 'SEND') +
      row(4100, 'REPLY') +
      row(6100, 'READY') +
      row(6300, 'RUNNING') +
      row(7000, 'MUTEX'),
  );
  assert.deepEqual(
    t.waits.map((s) => s.us),
    [2000, 200],
  );
  assert.equal(tf.analyze(t, 2000).overruns.length, 0);
  assert.equal(t.partial, 1);
});
test('wait intervals survive repeated notifications across cores and close on the correct thread', () => {
  const t = tf.read(
    header +
      row(0, 'READY') +
      row(10, 'RUNNING').replace('tid:1', 'tid:2') +
      row(20, 'READY', 1) +
      row(30, 'RUNNING', 1),
  );
  assert.equal(t.lanes.length, 2);
  assert.equal(t.waits[0].us, 30);
});
test('PID/TID reuse cannot join two unrelated visits', () => {
  const t = tf.read(header + row(0, 'SEND') + row(12, 'CREATE') + row(14, 'RUNNING'));
  assert.equal(t.lanes.length, 2);
  assert.equal(t.waits.length, 0);
});
test('malformed text or unordered clocks fail with guidance', () => {
  assert.throws(() => tf.read('\0sample'), /traceprinter/);
  assert.throws(() => tf.read('nothing to read'), /No THREAD/);
  assert.throws(() => tf.read(row(0, 'READY')), /clock/);
  assert.throws(() => tf.read(header + row(20, 'READY') + row(10, 'RUNNING')), /backwards/);
  assert.throws(() => tf.read(header + row(0, 'SEND').replace('tid:1', '')), /tid/);
  assert.throws(() => tf.analyze(read(0), 0), /positive/);
});
test('full cycles exclude left- and right-censored iterations', () => {
  const t = tf.read(
    header +
      row(0, 'RUNNING') +
      row(12, 'NANOSLEEP') +
      row(30, 'RUNNING') +
      row(43, 'NANOSLEEP') +
      row(60, 'READY') +
      row(65, 'RUNNING'),
  );
  const loop = tf.cycles(t.lanes[0], 13);
  assert.deepEqual(
    loop.all.map((c) => c.us),
    [13],
  );
  assert.equal(loop.late.length, 0);
});
test('air handler reproduces the evidence and late fan cycle', () => {
  const t = read(0);
  const result = tf.analyze(t, 2000);
  assert.deepEqual(
    result.overruns.map((s) => [s.state, s.us]),
    [
      ['REPLY', 4820],
      ['MUTEX', 2860],
      ['READY', 2400],
      ['SEND', 2180],
    ],
  );
  const loop = tf.cycles(t.lanes[1], 5000);
  assert.equal(loop.all.length, 7);
  assert.equal(loop.late.length, 1);
  assert.equal(loop.late[0].us, 6830);
  assert.equal(loop.late[0].peak, result.overruns[0]);
  assert.equal(tf.analyze(t, 2000, 16394).overruns.length, 1);
  assert.match(t.lines[loop.late[0].peak.line - 1], /THREPLY/);
  assert.ok(tf.overlap(t, t.waits[0]).some((o) => o.key === 2));
});
test('revised loop is within bounds and pump example flags CPU delay', () => {
  const revised = read(1),
    pump = read(2);
  const loop = tf.cycles(revised.lanes[1], 5000);
  assert.equal(loop.all.length, 8);
  assert.equal(Math.max(...loop.all.map((c) => c.us)), 2850);
  assert.equal(tf.analyze(revised, 2000).overruns.length, 0);
  assert.equal(tf.cycles(pump.lanes[4], 5000).late[0].peak.state, 'READY');
});
test('distributed fixtures match the generator and never double-book a core', () => {
  samples.scenarios.forEach(([, file], i) => {
    assert.equal(fs.readFileSync('examples/' + file + '.txt', 'utf8'), samples.make(i));
    const running = read(i)
      .lanes.flatMap((l) => l.spans.filter((s) => s.state === 'RUNNING'))
      .sort((a, b) => a.start - b.start);
    const free = new Map();
    for (const s of running) {
      assert.ok(s.start >= (free.get(s.cpu) || 0), file + ' CPU ' + s.cpu + ' at ' + s.start);
      free.set(s.cpu, s.end);
    }
  });
});
test('CI fails on overrun and has machine-readable evidence', () => {
  const proc = cli('examples/ahu.txt', '--loop', '16394:1', '--json', '--check');
  assert.equal(proc.status, 1);
  const report = JSON.parse(proc.stdout);
  assert.equal(report.controlLoop.late, 1);
  assert.equal(report.longest.waitUs, 4820);
  assert.equal(report.synthetic, true);
  assert.equal(cli('examples/ahu.txt', '--loop', '16394:1', '--budget-us', '6000', '--check').status, 1);
});
test('CI distinguishes a clean run, inconclusive selection and invalid usage', () => {
  assert.equal(cli('examples/revised.txt', '--check', '--loop', '16394:1').status, 0);
  assert.equal(cli('examples/ahu.txt', '--pid', '999', '--check').status, 2);
  assert.equal(cli('examples/ahu.txt', '--limit-us', '500').status, 2);
  assert.equal(cli('examples/ahu.txt', '--loop', '999:1').status, 2);
});

test('KEV adapter requests full-width counters through a bounded argument-vector call', () => {
  const { fromKev } = require('../tools/input');
  const file = '/tmp/air handler (1).kev';
  const converted = fromKev(file, (program, args, options) => {
    assert.equal(program, 'traceprinter');
    assert.deepEqual(args, ['-f', file, '-p', 'c:0x%016c CPU:%02C %-16Z:%-18z']);
    assert.ok(!options.shell);
    assert.equal(options.maxBuffer, tf.MAX_BYTES);
    return { status: 0, stdout: samples.make(0), stderr: '' };
  });
  assert.equal(tf.read(converted).waits[0].us, 4820);
});
test('KEV adapter surfaces missing SDP, failed decoder and excessive output', () => {
  const { fromKev } = require('../tools/input');
  assert.throws(() => fromKev('x.kev', () => ({ error: { code: 'ENOENT' } })), /QNX SDP/);
  assert.throws(() => fromKev('x.kev', () => ({ status: 1, stderr: 'License check failed' })), /License/);
  assert.throws(() => fromKev('x.kev', () => ({ error: { code: 'ENOBUFS' } })), /32 MiB/);
});
