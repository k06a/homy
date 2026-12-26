// The perf gate catches a slow build: tools/perf.mjs, as the `ab` job of .github/workflows/perf.yml runs it, on the bundle of this
// checkout and on a copy of it whose every frame burns 40 ms more in Walk.update. It must exit 3 and name cpu.mean.
// (40: the runner has other tests beside this one, and the frame of one build was 14 ms in one turn and 34 in the next; with 10 ms more the
// turns of the two builds overlapped, and the gate rightly called it noise.)
// (From build 468 to 485 the job compared main with itself: PRs carried no bundle of their own any more and the job took the committed
// index.html for the PR's build. Every regression passed, and what failed was the chance of a turn. The job now builds both from sources.)
//   node tools/perfgate.test.mjs            HTML=/path/to/index.html — another build
import './chrome.mjs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HTML = process.env.HTML || path.join(ROOT, 'index.html');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homy-perfgate-')), slow = path.join(dir, 'slow.html');
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
try {
  const SLOW = `<script>(function wait() { if (!window.G || !G.Walk || !G.Walk.update) return setTimeout(wait, 20); const f = G.Walk.update; G.Walk.update = function () { const t = performance.now(); while (performance.now() - t < 40); return f.apply(this, arguments); }; })();</script>`;
  fs.writeFileSync(slow, fs.readFileSync(HTML, 'utf8') + SLOW);
  const r = spawnSync('node', [path.join(ROOT, 'tools/perf.mjs'), HTML, slow], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, SCEN: 'idle', REP: '2', SEC: '4', A: 'main', B: 'PR', OUT: dir } });
  ok(r.status === 3, `a build 40 ms a frame slower fails the gate (exit ${r.status})` + (r.status === 3 ? '' : '\n' + (r.stdout + r.stderr).slice(-1500)));
  const res = fs.existsSync(path.join(dir, 'result.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8')) : null, row = res && res.cmp && res.cmp.rows.find(q => q.scen === 'idle' && q.key === 'cpu.mean');
  ok(row && row.verdict === 'worse' && row.gate && row.b - row.a > 25, `it names the frame time of the idle scenario: ${row ? row.a.toFixed(1) + ' → ' + row.b.toFixed(1) + ' ms' : 'no row'}`);
  ok(/❌ \*\*Slower than main\*\*/.test(fs.readFileSync(path.join(dir, 'summary.md'), 'utf8')), 'the comment says so');
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/perf.yml'), 'utf8'), ab = wf.slice(wf.indexOf('\n  ab:'), wf.indexOf('\n  nightly:'));
  ok((ab.match(/node build\/build\.mjs/g) || []).length === 2 && !/git show HEAD\^1:index\.html/.test(ab), 'the job builds main and the PR from their sources (no committed bundle is taken for either)');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(fail ? `perfgate: ${fail} failed` : 'perfgate: ok'); process.exit(fail ? 1 : 0);
