// The merge gate for the threads that merge their own pull requests: node tools/merge.mjs <pr> [--wait] [--dry]
// Merges the PR (a merge commit, pinned to the head that was checked) only when the "tests ok" check of .github/workflows/tests.yml
// is green on its head. A race for the build number costs no second run: the workflow itself passes a head whose changes, release
// files aside, already passed at an earlier head of the PR. --wait polls while the run is going (every 30 s, up to 40 min); --dry only
// says what it would do. Uses `gh api` (REST).
import { execFileSync } from 'node:child_process';

const REPO = 'k06a/homy', CHECK = 'tests ok';
const args = process.argv.slice(2), pr = +args.find(a => /^\d+$/.test(a)), wait = args.includes('--wait'), dry = args.includes('--dry');
if (!pr) { console.error('usage: node tools/merge.mjs <pr> [--wait] [--dry]'); process.exit(2); }
const gh = (...a) => JSON.parse(execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }) || 'null');
const sleep = ms => new Promise(r => setTimeout(r, ms));

for (const t0 = Date.now(); ;) {
  const P = gh(`repos/${REPO}/pulls/${pr}`);
  if (P.state !== 'open') { console.error(`PR #${pr} is ${P.merged ? 'merged' : P.state}`); process.exit(1); }
  const head = P.head.sha, runs = gh(`repos/${REPO}/commits/${head}/check-runs?check_name=${encodeURIComponent(CHECK)}&per_page=100`).check_runs.sort((a, b) => b.id - a.id);
  const r = runs[0], s = !r ? 'none' : r.status !== 'completed' ? 'running' : r.conclusion;
  if (s === 'success') {
    console.log(`"${CHECK}" is green on the head ${head.slice(0, 7)}`);
    if (dry) { console.log('--dry: not merging'); process.exit(0); }
    const m = gh('-X', 'PUT', `repos/${REPO}/pulls/${pr}/merge`, '-f', 'merge_method=merge', '-f', `sha=${head}`);
    console.log(m.merged ? `merged #${pr}: ${m.sha}` : `not merged: ${m.message}`); process.exit(m.merged ? 0 : 1);
  }
  if ((s === 'running' || s === 'none') && wait && Date.now() - t0 < 40 * 60e3) { console.log(`"${CHECK}" on ${head.slice(0, 7)}: ${s === 'none' ? 'not started yet' : 'running'}, waiting…`); await sleep(30e3); continue; }
  console.error(s === 'running' || s === 'none' ? `"${CHECK}" on ${head.slice(0, 7)} is ${s === 'none' ? 'not started yet' : 'still running'}: run again with --wait`
    : `"${CHECK}" is ${s} on ${head.slice(0, 7)}: ${r.html_url}\nfix the red tests and push; the gate is described in docs/ARCHITECTURE.md`);
  process.exit(1);
}
