// All the tests at once: node tools/test.mjs [name|name:part ...] [-j N] [--shard i/n] [--list] [--json] [-v]
// Every tools/*.test.mjs is a job of its own (a separate node process with its own browser, port and TMPDIR), so they run side by side.
// Directives in the first comment lines of a test:
//   // @parts VAR=a,b,c   the test can run in pieces: one job per piece, the piece goes in env VAR (a run with no VAR does all of them)
//   // @needs A,B         the test runs only when these env variables are set (it is listed as skipped otherwise)
// The slowest jobs start first (times of the last local run are kept in tmp/test-times.json, over the CI times in
// tools/test-times.json). -j node processes at once (default: the
// cores), of them at most -b browser jobs (default: a quarter of the cores, at least one). With no GPU, headless Chrome draws the
// game in software on about four cores, so two browsers on a 4-core box only halve each other's speed, and tests that wait on
// the page's clock (sound, net) then run out of time. On GitHub every job has a machine of its own (.github/workflows/tests.yml).
// Tests that are known to fail wait in tools/skip.json, each with the day and the reason: a run of everything (and every share of one)
// leaves them out and says which. A test asked for by name runs all the same, --skipped runs all that wait, --skips prints the list.
// A test that passes again leaves the list (tools/skip.test.mjs holds its length: it only falls).
// RETRY=1 (the runs on GitHub) gives a test that failed one more try after all the others, and says so: a test that needed it is flaky, not
// green, and its first failure is in the log; one that fails twice is red.
// A test that is red on main (state.json of the merge queue, tools/red.mjs) gets no second try: its answer is known, and the quarter of an hour it
// waits for the second time once took a share past its time limit, where the log names no test and the whole round of the queue is lost.
// --shard i/n runs the i-th of n equal shares (by time) of the jobs; --list prints the jobs (--json for a CI matrix).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { killOrphans } from './orphans.mjs';
import { again, redOnMain } from './red.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIMES = path.join(ROOT, 'tmp/test-times.json');
// times measured on GitHub runners: --shard splits by these alone, so the CI list job and every shard agree on the split
const CI_TIMES = path.join(ROOT, 'tools/test-times.json');
const argv = process.argv.slice(2), opt = { j: os.availableParallelism(), names: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '-j' || a === '--jobs') opt.j = +argv[++i];
  else if (a === '--shard') opt.shard = argv[++i].split('/').map(Number);
  else if (a === '--list') opt.list = true;
  else if (a === '--json') opt.json = true;
  else if (a === '--skipped') opt.skipped = true;
  else if (a === '--skips') opt.skips = true;
  else if (a === '-v') opt.v = true;
  else opt.names.push(a.replace(/\.test\.mjs$/, '').replace(/^tools\//, ''));
}
opt.j = Math.max(1, opt.j || 1);
opt.b = Math.max(1, Math.min(opt.j, opt.b || Math.floor(os.availableParallelism() / 4)));
const LIMIT = +(process.env.TEST_TIMEOUT || 1200) * 1000;

// ---- the jobs ----
const jobs = [];
for (const f of fs.readdirSync(path.join(ROOT, 'tools')).filter(f => f.endsWith('.test.mjs')).sort()) {
  const name = f.slice(0, -9), src = fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8'), head = src.split('\n').slice(0, 30).join('\n');
  const browser = /puppeteer-core|tools\/shot\.mjs/.test(src);
  const needs = (/^\/\/ @needs (.+)$/m.exec(head) || [, ''])[1].split(',').map(s => s.trim()).filter(Boolean);
  const pm = /^\/\/ @parts (\w+)=(.+)$/m.exec(head), parts = pm ? pm[2].split(',').map(s => s.trim()) : [null];
  for (const part of parts) jobs.push({ id: part ? name + ':' + part : name, name, file: f, browser, needs, env: part ? { [pm[1]]: part } : {} });
}
const wait = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/skip.json'), 'utf8')), waits = j => wait[j.id] || wait[j.name];
if (opt.skips) {   // the list as a table for the summary of a run on GitHub
  const w = jobs.filter(waits); console.log(`### ${w.length} of ${jobs.length} tests wait for a fix (tools/skip.json)\n\n| test | since | why |\n|---|---|---|`);
  for (const j of w) console.log(`| ${j.id} | ${waits(j).since} | ${waits(j).why.replace(/\|/g, '/')} |`);
  process.exit(0);
}
let pick = opt.skipped ? jobs.filter(waits) : jobs.filter(j => !waits(j));
const left = opt.skipped || opt.names.length ? [] : jobs.filter(waits);
if (opt.names.length) {
  pick = jobs.filter(j => opt.names.some(n => n === j.id || n === j.name));
  const miss = opt.names.filter(n => !jobs.some(j => n === j.id || n === j.name)); if (miss.length) { console.error('no such test: ' + miss.join(' ')); process.exit(2); }
}
const readJson = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
const known = opt.shard ? readJson(CI_TIMES) : { ...readJson(CI_TIMES), ...readJson(TIMES) };
const est = j => known[j.id] || (j.browser ? 120 : 10);
pick = pick.slice().sort((a, b) => est(b) - est(a) || a.id.localeCompare(b.id));
if (opt.shard) {   // longest first into the share that ends soonest: the same split on every machine that has the same times
  // A share runs on a 4-core runner: its browser jobs one after another, its node jobs on the 3 other cores, so it takes about
  // max(browser time, node time / 3).
  const [i, n] = opt.shard, bt = new Array(n).fill(0), nt = new Array(n).fill(0), mine = [];
  const end = (q, j) => Math.max(bt[q] + (j && j.browser ? est(j) : 0), (nt[q] + (j && !j.browser ? est(j) : 0)) / 3);
  for (const j of pick) {
    let k = 0; for (let q = 1; q < n; q++) if (end(q, j) < end(k, j) || (end(q, j) === end(k, j) && end(q) < end(k))) k = q;
    if (j.browser) bt[k] += est(j); else nt[k] += est(j);
    if (k === i - 1) mine.push(j);
  }
  pick = mine;
}
const skip = pick.filter(j => j.needs.some(v => !process.env[v])); pick = pick.filter(j => !skip.includes(j));
if (opt.list) {
  if (opt.json) console.log(JSON.stringify(pick.map(j => ({ id: j.id, browser: j.browser }))));
  else for (const j of pick) console.log(j.id.padEnd(22), j.browser ? 'browser' : 'node   ', '~' + Math.round(est(j)) + ' s');
  process.exit(0);
}

// ---- running ----
const T0 = Date.now(), queue = pick.slice(), live = new Set(), fmt = ms => (ms / 1000).toFixed(1) + ' s';
let free = opt.j, freeB = opt.b, res = [];
if (left.length) console.log(`${left.length} tests wait for a fix and do not run (tools/skip.json, node tools/test.mjs --skips): ${left.map(j => j.id).join(' ')}`);
console.log(`${pick.length} jobs, ${opt.j} at once, ${opt.b} of them in a browser` + (skip.length ? `, skipped: ${skip.map(j => j.id + ' (needs ' + j.needs.join(', ') + ')').join(', ')}` : ''));
const run = j => new Promise(done => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'homy-test-')), t0 = Date.now(), out = [];
  const p = spawn(process.execPath, [path.join('tools', j.file)], { cwd: ROOT, env: { ...process.env, ...j.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  const add = d => { out.push(d); if (opt.v) process.stdout.write(String(d).replace(/^(?=.)/gm, `[${j.id}] `)); };
  p.stdout.on('data', add); p.stderr.on('data', add);
  const kill = setTimeout(() => { out.push(Buffer.from(`\n(killed after ${fmt(LIMIT)})\n`)); try { process.kill(-p.pid, 'SIGKILL'); } catch {} killOrphans(tmp); }, LIMIT);
  p.on('close', code => {
    clearTimeout(kill); try { process.kill(-p.pid, 'SIGKILL'); } catch {} killOrphans(tmp);   // a browser left behind by a failed test (it leads a group of its own)
    fs.rmSync(tmp, { recursive: true, force: true });
    const ms = Date.now() - t0, text = Buffer.concat(out).toString(), ok = code === 0;
    res.push({ j, ok, ms, code });
    const last = text.trim().split('\n').pop() || '';
    console.log(`${ok ? '✓' : '✗'} ${j.id.padEnd(22)} ${fmt(ms).padStart(8)}  ${ok ? last.slice(0, 100) : 'exit ' + code}`);
    if (!ok && !opt.v) console.log(text.replace(/^/gm, `  │ `));
    done();
  });
});
const drain = () => new Promise(all => {
  const next = () => {
    if (!queue.length && !live.size) return all();
    // the first job in the queue that fits (node jobs slip in beside the browsers)
    for (let i = 0; i < queue.length && free > 0; i++) {
      const j = queue[i], b = j.browser ? 1 : 0;
      if (b > freeB) continue;
      queue.splice(i--, 1); free--; freeB -= b; const pr = run(j); live.add(pr);
      pr.then(() => { live.delete(pr); free++; freeB += b; next(); });
    }
  };
  next();
});
await drain();
const lost = process.env.RETRY ? res.filter(r => !r.ok) : [], red = lost.length ? redOnMain(ROOT) : [], more = again(lost.map(r => r.j.id), red), second = lost.filter(r => more.includes(r.j.id)), flaky = [];
if (more.length < lost.length) console.log(`\nred on main too, not tried again: ${lost.filter(r => !second.includes(r)).map(r => r.j.id).join(' ')}`);
if (second.length) {
  console.log(`\nonce more: ${more.join(' ')}`);
  res = res.filter(r => !second.includes(r)); queue.push(...second.map(r => r.j)); await drain();
  flaky.push(...second.filter(r => res.some(q => q.ok && q.j === r.j)).map(r => r.j.id));
  if (flaky.length) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}flaky, passed on the second try only: ${flaky.join(' ')}`);
}

const bad = res.filter(r => !r.ok), wall = Date.now() - T0, sum = res.reduce((s, r) => s + r.ms, 0);
console.log(`\n${res.length - bad.length}/${res.length} passed in ${fmt(wall)} (the jobs one after another: ${fmt(sum)})` + (bad.length ? `\nfailed: ${bad.map(r => r.j.id).join(' ')}` : ''));
if (!opt.shard) {   // keep the times for the order of the next run
  for (const r of res) known[r.j.id] = Math.round(r.ms / 1000);
  fs.mkdirSync(path.dirname(TIMES), { recursive: true }); fs.writeFileSync(TIMES, JSON.stringify(known, null, 1));
}
process.exit(bad.length ? 1 : 0);
