// What a test leaves running is stopped with it, and nothing else (tools/orphans.mjs):   node tools/orphans.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { killOrphans, orphans } from './orphans.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms)), mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'homy-orphan-')), A = mk(), B = mk();
const run = d => { const p = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)', '--', '--user-data-dir=' + d + '/profile'], { detached: true, stdio: 'ignore' }), o = { pid: p.pid, dead: false }; p.on('exit', () => { o.dead = true; }); return o; };
const a = run(A), b = run(B); await sleep(500);
try {
  assert.deepEqual(orphans(A), [a.pid], 'the program that names the folder is found');
  assert.equal(killOrphans(A), 1); await sleep(300); assert(a.dead, 'it is stopped'); assert(!b.dead, 'the program of another test runs on');
  assert.equal(killOrphans(A), 0, 'nothing is left'); assert.equal(killOrphans(''), 0, 'no folder: nobody is stopped');
} finally { killOrphans(A); killOrphans(B); fs.rmSync(A, { recursive: true, force: true }); fs.rmSync(B, { recursive: true, force: true }); }
console.log('ok: what a test leaves running is stopped with it'); process.exit(0);
