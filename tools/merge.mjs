// How a thread merges its pull request: node tools/merge.mjs <pr> [--wait]
// Puts the PR into the merge queue (the label "queue"). The queue (tools/queue.mjs, .github/workflows/queue.yml) combines it with main
// and the PRs queued before it, gives it its build number, rebuilds the bundle, runs every test on that combined state and moves main
// there. So: no merging of main for the build number, no renumbering, no waiting for a run of the branch. --wait stays until the PR
// has landed (exit 0) or was put out of the queue (exit 1, with the queue's reason: a real conflict, or tests it turns red).
//   node tools/merge.mjs <pr> --out               takes it out of the queue again
//   node tools/merge.mjs <pr> --direct [--wait]   the old gate, only for a PR that changes .github/workflows (the queue's token may not
//                                                 push those): merges the head when its own "tests ok" check is green
//   node tools/queue.mjs try <pr>                 here, without pushing: does it combine with main, and as which build?
// Uses `gh api` (REST).
import { execFileSync } from 'node:child_process';

const REPO = 'k06a/homy', CHECK = 'tests ok', LABEL = 'queue';
const args = process.argv.slice(2), pr = +args.find(a => /^\d+$/.test(a)), has = f => args.includes(f), wait = has('--wait');
if (!pr) { console.error('usage: node tools/merge.mjs <pr> [--wait] | <pr> --out | <pr> --direct [--wait]'); process.exit(2); }
const gh = (...a) => JSON.parse(execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }) || 'null');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const P0 = gh(`repos/${REPO}/pulls/${pr}`);
if (P0.state !== 'open') { console.error(`PR #${pr} is ${P0.merged ? 'merged' : P0.state}`); process.exit(P0.merged ? 0 : 1); }

if (has('--out')) { try { execFileSync('gh', ['api', '-X', 'DELETE', `repos/${REPO}/issues/${pr}/labels/${LABEL}`], { stdio: 'ignore' }); } catch (e) {} console.log(`#${pr} is out of the queue`); process.exit(0); }

if (has('--direct')) {
  const files = gh(`repos/${REPO}/pulls/${pr}/files?per_page=100`).map(f => f.filename);
  if (!files.some(f => f.startsWith('.github/workflows/'))) { console.error(`#${pr} changes no workflow file: it goes through the queue (node tools/merge.mjs ${pr})`); process.exit(1); }
  for (const t0 = Date.now(); ;) {
    const P = gh(`repos/${REPO}/pulls/${pr}`), head = P.head.sha, r = gh(`repos/${REPO}/commits/${head}/check-runs?check_name=${encodeURIComponent(CHECK)}&per_page=100`).check_runs.sort((a, b) => b.id - a.id)[0];
    const s = !r ? 'none' : r.status !== 'completed' ? 'running' : r.conclusion;
    if (s === 'success') { const m = gh('-X', 'PUT', `repos/${REPO}/pulls/${pr}/merge`, '-f', 'merge_method=merge', '-f', `sha=${head}`); console.log(m.merged ? `merged #${pr}: ${m.sha}` : `not merged: ${m.message}`); process.exit(m.merged ? 0 : 1); }
    if ((s === 'running' || s === 'none') && wait && Date.now() - t0 < 60 * 60e3) { console.log(`"${CHECK}" on ${head.slice(0, 7)}: ${s === 'none' ? 'not started yet' : 'running'}, waiting…`); await sleep(30e3); continue; }
    console.error(s === 'running' || s === 'none' ? `"${CHECK}" on ${head.slice(0, 7)} is ${s === 'none' ? 'not started yet' : 'still running'}: run again with --wait` : `"${CHECK}" is ${s} on ${head.slice(0, 7)}: ${r.html_url}`);
    process.exit(1);
  }
}

if (P0.head.repo.full_name !== REPO) { console.error(`#${pr} comes from ${P0.head.repo.full_name}: the queue lands only branches of ${REPO}`); process.exit(1); }
const t0 = new Date().toISOString();
gh('-X', 'POST', `repos/${REPO}/issues/${pr}/labels`, '-f', `labels[]=${LABEL}`);
try { gh('-X', 'POST', `repos/${REPO}/actions/workflows/queue.yml/dispatches`, '-f', 'ref=main'); } catch (e) {}   // (the label starts the queue too; a second start is harmless)
const before = gh(`repos/${REPO}/issues?labels=${LABEL}&state=open&per_page=100`).filter(i => i.pull_request && i.number !== pr).length;
console.log(`#${pr} is in the merge queue${before ? ` (${before} waiting with it)` : ''}: https://github.com/${REPO}/actions/workflows/queue.yml`);
if (!wait) { console.log('It lands by itself; the queue writes on the PR what became of it. (--wait: stay until then)'); process.exit(0); }
for (const T = Date.now(); Date.now() - T < 4 * 3600e3;) {
  await sleep(45e3);
  let P; try { P = gh(`repos/${REPO}/pulls/${pr}`); } catch (e) { continue; }
  const said = () => { try { const c = gh(`repos/${REPO}/issues/${pr}/comments?per_page=100&since=${t0}`).filter(c => /Merge queue \(tools\/queue\.mjs\)/.test(c.body)); return c.length ? '\n' + c[c.length - 1].body.split('\n---\n')[0] : ''; } catch (e) { return ''; } };
  if (P.merged) { console.log(`#${pr} landed on main.${said()}`); process.exit(0); }
  if (P.state !== 'open') { console.error(`#${pr} was closed`); process.exit(1); }
  if (!P.labels.some(l => l.name === LABEL)) { console.error(`#${pr} is out of the queue.${said()}`); process.exit(1); }
}
console.error(`#${pr} is still waiting after four hours: look at https://github.com/${REPO}/actions/workflows/queue.yml`); process.exit(1);
