// The binary format stays with the vendor decoder on the host. Only bounded
// traceprinter text crosses into the shared analysis engine.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const tf = require('../src/trace');

function fromKev(file, run = spawnSync) {
  const output = run('traceprinter', ['-f', path.resolve(file), '-p', tf.printerFormat], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: tf.MAX_BYTES,
    timeout: 120000,
  });
  if (output.error?.code === 'ENOENT')
    throw Error(
      'Cannot find traceprinter. Activate the QNX SDP 8.0 host environment or supply a converted .txt file.',
    );
  if (output.error?.code === 'ENOBUFS')
    throw Error('Traceprinter output exceeds 32 MiB. Use a shorter capture.');
  if (output.error) throw output.error;
  if (output.status !== 0) throw Error('traceprinter failed. ' + output.stderr.trim());
  if (output.stderr.trim()) console.error(output.stderr.trim());
  return output.stdout;
}

function readInput(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile()) throw Error('Expected a trace file.');
  if (path.extname(file).toLowerCase() === '.kev') return fromKev(file);
  if (stat.size > tf.MAX_BYTES) throw Error('File exceeds 32 MiB.');
  return fs.readFileSync(file, 'utf8');
}
module.exports = { fromKev, readInput };
