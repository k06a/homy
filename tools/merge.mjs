// The merge gate for the threads that merge their own pull requests: node tools/merge.mjs <pr> [--wait] [--dry]
// Merges the PR only when the "tests ok" check (.github/workflows/tests.yml) is green for the PR's own changes:
//  - on its head commit, or
//  - on an earlier commit of it whose changes to everything but the release files are the same as the head's. A race with another
//    thread for the build number (rebase on main, rebuild, renumber) touches only the release files, so it never needs a second run.
// The release files: index.html, version.json, build/notes.mjs, tools/shots/*. --wait polls while the run is still going (every 30 s,
// up to 40 min); --dry says what it would do. Uses `gh api` (REST) and the local git, so run it in the repository with the PR's head fetched.
import { execFileSync } from 'node:child_process';

const REPO = 'k06a/homy', CHECK = 'tests ok';
const RELEASE = f => f === 'index.html' || f === 'version.json' || f === 'build/notes.mjs' || f.startsWith('tools/shots/');
const args = process.argv.slice(2), pr = +args.find(a => /^\d+$/.test(a)), wait = args.includes('--wait'), dry = args.includes('--dry');
if (!pr) { console.error('usage: node tools/merge.mjs <pr> [--wait] [--dry]'); process.exit(2); }
const gh = (...a) => JSON.parse(execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }) || 'null');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20 }).trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));

const P = gh(`repos/${REPO}/pulls/${pr}`);
if (P.state !== 'open') { console.error(`PR #${pr} is ${P.merged ? 'merged' : P.state}`); process.exit(1); }
const head = P.head.sha;
git('fetch', '-q', 'origin', `pull/${pr}/head`, P.base.ref);
// the PR's own changes, release files aside, and its commits from the newest
const base = git('merge-base', `origin/${P.base.ref}`, head);
const own = git('diff', '--name-only', base, head).split('\n').filter(f => f && !RELEASE(f));
const commits = [];
for (let page = 1; ; page++) { const c = gh(`repos/${REPO}/pulls/${pr}/commits?per_page=100&page=${page}`); commits.push(...c.map(x => x.sha)); if (c.length < 100) break; }
commits.reverse();
const same = c => c === head || !own.length || (() => { try { git('cat-file', '-e', c); } catch { git('fetch', '-q', 'origin', c); } return !git('diff', '--name-only', c, head, '--', ...own); })();
const state = c => { const r = gh(`repos/${REPO}/commits/${c}/check-runs?check_name=${encodeURIComponent(CHECK)}&per_page=100`).check_runs; if (!r.length) return 'none'; r.sort((a, b) => b.id - a.id); return r[0].status !== 'completed' ? 'running' : r[0].conclusion; };

for (const t0 = Date.now(); ;) {
  let ok = null, running = null;
  for (const c of commits) {
    if (!same(c)) break;   // older commits differ in the PR's own changes: their runs do not count
    const s = state(c);
    if (s === 'success') { ok = c; break; }
    if (s === 'running' && !running) running = c;
  }
  if (ok) {
    console.log(`"${CHECK}" is green on ${ok.slice(0, 7)}${ok === head ? ' (the head)' : `, the head ${head.slice(0, 7)} differs from it only in release files`}`);
    if (dry) { console.log('--dry: not merging'); process.exit(0); }
    const m = gh('-X', 'PUT', `repos/${REPO}/pulls/${pr}/merge`, '-f', 'merge_method=merge', '-f', `sha=${head}`);
    console.log(m.merged ? `merged #${pr}: ${m.sha}` : `not merged: ${m.message}`); process.exit(m.merged ? 0 : 1);
  }
  if (running && wait && Date.now() - t0 < 40 * 60e3) { console.log(`"${CHECK}" is still running on ${running.slice(0, 7)}, waiting…`); await sleep(30e3); continue; }
  console.error(running ? `"${CHECK}" is still running on ${running.slice(0, 7)}: run again with --wait, or later`
    : `no green "${CHECK}" for the PR's changes: fix the red tests (Actions → tests) and push; the gate is in docs/ARCHITECTURE.md`);
  process.exit(1);
}
