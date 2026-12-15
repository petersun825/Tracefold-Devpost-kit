#!/usr/bin/env node
'use strict';
const { readInput } = require('./tools/input');
const tf = require('./src/trace');
const args = process.argv.slice(2);
const usage =
  'Usage: node cli.js <run.txt|run.kev> [--budget-us 2000] [--pid 123] [--loop PID:TID --limit-us 5000] [--json] [--check]';
function run() {
  if (args[0] === '--help') {
    console.log(usage);
    return 0;
  }
  const file = args.shift();
  if (!file || file.startsWith('--')) throw Error(usage);
  let budget = 2000,
    limit,
    id,
    pid,
    json = false,
    check = false;
  while (args.length) {
    switch (args.shift()) {
      case '--budget-us':
        budget = Number(args.shift());
        break;
      case '--loop':
        id = args.shift();
        if (!id) throw Error(usage);
        break;
      case '--limit-us':
        limit = Number(args.shift());
        break;
      case '--pid':
        pid = Number(args.shift());
        if (!Number.isSafeInteger(pid) || pid < 1) throw Error('Expected a positive integer PID.');
        break;
      case '--json':
        json = true;
        break;
      case '--check':
        check = true;
        break;
      default:
        throw Error(usage);
    }
  }
  const trace = tf.read(readInput(file));
  if (limit !== undefined && (!id || !Number.isFinite(limit) || limit <= 0)) throw Error(usage);
  const matches = trace.lanes.filter((lane) => lane.id === id);
  if (id && matches.length !== 1) throw Error('Select one unique PID:TID for --loop.');
  const loop = id && tf.cycles(matches[0], limit ?? 5000);
  const report = tf.report(trace, tf.analyze(trace, budget, pid), loop);
  if (pid !== undefined) report.selectedPid = pid;
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(
      'Tracefold | ' +
        (trace.synthetic ? 'Synthetic | ' : '') +
        report.threads +
        ' threads | ' +
        report.completedWaits +
        ' completed waits | ' +
        report.overruns.length +
        ' over ' +
        budget +
        ' us',
    );
    for (const s of report.overruns)
      console.log(
        s.name,
        s.pid + ':' + s.tid,
        s.state,
        s.waitUs + ' us',
        '(lines ' + s.entryLine + '–' + s.exitLine + ')',
      );
    if (loop)
      console.log(loop.lane.name, loop.late.length + '/' + loop.all.length, 'cycles over', loop.limit, 'us');
    for (const w of trace.warnings) console.error('Note:', w);
  }
  if (check && (!report.completedWaits || trace.short || (loop && !loop.all.length))) {
    console.error(
      'Inconclusive. --check requires full cycle timestamps and at least one completed wait in scope. A selected loop must have a complete cycle.',
    );
    return 2;
  }
  return check && (report.overruns.length || loop?.late.length) ? 1 : 0;
}
try {
  process.exitCode = run();
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}
