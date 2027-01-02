// The merge queue: pull requests land on main one train at a time, tested on the state main will really have.
//   node tools/merge.mjs <pr>            puts a PR into the queue (label "queue"); that is all a thread does
//   node tools/queue.mjs try <pr>...     here, without pushing anything: would these PRs combine with main, and as which builds? (NOBUILD=1: skip the bundle)
//   node tools/queue.mjs state           who waits, what is red on main, the last trains
//   node tools/queue.mjs run             the queue itself (.github/workflows/queue.yml; one at a time)
//
// Why (2026-12-02): every PR carried the next build number, its release notes under that number, the screenshot list of that number and
// the built index.html. Two PRs always collided there, so each merge sent every other open PR round a "merge main, renumber, rebuild,
// wait for the tests again" loop (seven open PRs all said "Build 468"; #466 waited an hour). And what was tested was the PR's branch,
// not main with the PR in it. GitHub's own merge queue is not offered for a repository of a personal account, so this is ours.
//
// What the queue does, in a loop until nobody waits:
//   1. the train: main's tip, then each waiting PR in the order it was queued (TRAIN at most), merged on top of the one before. The files
//      that only say "which build is this" are made anew instead of merged: the PR's new release notes get the next free number
//      (build/notes.mjs), its screenshot list is renamed to that number (tools/shots/<n>.mjs), index.html and version.json are rebuilt.
//      Lists that every PR adds a line to are merged by meaning: flat JSON files by key (language packs, tools/test-times.json), the
//      ratchets (tools/rules/ratchet.json) by key and the lower number, the
//      EXPOSE list of tools/gen/load.mjs by name, the
//      window.G line of 99_main.js by name, docs (*.md) keeping both sides. Any other conflict is a real one: the PR leaves the queue
//      with the list of files, its thread merges main and queues it again;
//   2. the tests: the whole suite (tests.yml) on the tip of the train, failed jobs run once more (a test that passes the second time is
//      written down as flaky). A train that changes only docs needs none;
//   3. green: main is moved to the tip (every PR of the train shows as merged), Pages and the release screenshots are started;
//      red: only a test that is not red on main counts (the failing ones are run on main itself before anybody is blamed).
//      With several PRs in the train, the failing tests are run on each step of the train and the first PR that turns them red leaves
//      the queue with their names; the rest go round again.
// What is red on main is kept in state.json on the branch queue-data (`red`): a landing can only shrink it (red := what failed in the
// train that landed), so a test that was fixed is guarded from then on. It is a list of bugs with owners, not a licence.
// Never lands: a PR from another repository, a PR that changes .github/workflows (the workflow token may not push those: merge it with
// `node tools/merge.mjs <pr> --direct`).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { again } from './red.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = process.env.GITHUB_REPOSITORY || 'k06a/homy', LABEL = 'queue', DATA = 'queue-data';
const TRAIN = +(process.env.TRAIN || 6), POLL = 30e3, WHO = ['-c', 'user.name=homy merge queue', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let W = ROOT;   // the clone the trains are built in
export const setW = d => { W = d; };
const sh = (cmd, a, o = {}) => spawnSync(cmd, a, { cwd: W, encoding: 'utf8', maxBuffer: 1 << 30, ...o });
const git = (...a) => { const r = sh('git', a); if (r.status) throw new Error(`git ${a.join(' ')}: ${(r.stderr || r.stdout).trim()}`); return r.stdout.replace(/\n$/, ''); };
const show = (rev, f) => { const r = sh('git', ['show', `${rev}:${f}`]); return r.status ? null : r.stdout; };
const lines = s => s.split('\n').filter(Boolean);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- files merged by meaning ----------
// build/notes.mjs as an object (the text of any commit)
let impN = 0;
export async function notesOf(text) {
  if (text == null) return {};
  const f = path.join(os.tmpdir(), `homy-notes-${process.pid}-${impN++}.mjs`); fs.writeFileSync(f, text);
  try { return (await import(pathToFileURL(f).href)).NOTES; } finally { fs.rmSync(f, { force: true }); }
}
// ... and back: the comment at the top stays, the newest build first, one line of the card per line
export function notesText(head, N) {
  const val = v => Array.isArray(v) ? '[' + v.map(s => JSON.stringify(s)).join(',\n      ') + ']' : JSON.stringify(v);
  return head + Object.keys(N).map(Number).sort((a, b) => b - a).map(k => `  ${k}: {\n${Object.keys(N[k]).map(f => `    ${f}: ${val(N[k][f])},\n`).join('')}  },\n`).join('') + '};\n';
}
const NOTES_HEAD = '// Short release notes: build number → { ru: [...], en: [...] }.\n// The last few go into the bundle and into version.json; the game shows them on the update card (with an RU/EN switch)\n// and once after an update ("What\'s new"). A PR adds its entry under the number it expects; the merge queue (tools/queue.mjs)\n// gives it the number it really gets and writes this file.\nexport const NOTES = {\n';
// The PR's notes on top of main's: an entry the PR added (not in the base, B) gets the next number after n0, whatever number the PR
// gave it; an older entry the PR reworded is taken when main left it alone. → { notes, map: { the PR's number: the real one }, n }
export function notesMerge(B, M, P, n0) {
  const out = { ...M }, map = {};
  for (const k of Object.keys(P)) if (k in B && !eq(P[k], B[k]) && k in M && eq(M[k], B[k])) out[k] = P[k];
  let n = n0;
  for (const k of Object.keys(P).map(Number).filter(k => !(k in B) && !(k in M && eq(M[k], P[k]))).sort((a, b) => a - b)) { map[k] = ++n; out[n] = P[k]; }
  return { notes: out, map, n };
}
// A flat JSON object with one key per line (a language pack, the test times): the PR's changes against the base, put on main's.
// → { text } | { conflict: key } (both changed one key differently; prefer 'theirs': the PR's wins) | null (not such a file)
export function jsonMerge(Bt, Mt, Pt, prefer) {
  let B, M, P; try { B = Bt == null ? {} : JSON.parse(Bt); M = JSON.parse(Mt); P = JSON.parse(Pt); } catch (e) { return null; }
  if ([B, M, P].some(o => !o || typeof o !== 'object' || Array.isArray(o))) return null;
  const ind = (/^\{\n([ \t]*)"/.exec(Mt) || [])[1]; if (ind == null) return null;
  const ser = o => '{\n' + Object.keys(o).map(k => ind + JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n') + '\n}\n';
  if (ser(M) !== Mt) return null;   // written some other way: not ours to rewrite
  const out = { ...M };
  for (const k of new Set([...Object.keys(B), ...Object.keys(P)])) {
    if (eq(P[k], B[k])) continue;   // the PR left it alone
    if (!eq(M[k], B[k]) && !eq(M[k], P[k]) && prefer !== 'theirs') return { conflict: k };
    if (P[k] === undefined) delete out[k]; else out[k] = P[k];
  }
  return { text: ser(out) };
}
// tools/rules/ratchet.json: numbers that may only go down, one line per family (movers.*, split.*, read.*). Two PRs that each lower a
// number always collide on its line. Per key: the side that changed it against the base; where both did, the lower (a ratchet never
// goes up, and the test that owns the number says so if the two together reach lower still). A key one side added is kept.
// → the text | null (not such a file, or a side raised a number: that is for a reader)
export function ratchetMerge(Bt, Mt, Pt) {
  let B, M, P; try { B = Bt == null ? {} : JSON.parse(Bt); M = JSON.parse(Mt); P = JSON.parse(Pt); } catch (e) { return null; }
  if ([B, M, P].some(o => !o || typeof o !== 'object' || Array.isArray(o) || Object.values(o).some(v => typeof v !== 'number'))) return null;
  const out = {};
  for (const k of [...Object.keys(M), ...Object.keys(P).filter(k => !(k in M))]) {
    const b = B[k], m = M[k], p = P[k];
    if ((b != null && m != null && m > b) || (b != null && p != null && p > b)) return null;
    if (m == null) { if (b == null) out[k] = p; }                 // new in the PR (taken away on main: stays away)
    else if (p == null) { if (b == null) out[k] = m; }            // new on main (taken away in the PR: goes)
    else out[k] = Math.min(m, p);
  }
  const fam = new Map(); for (const k of Object.keys(out)) { const f = k.split('.')[0]; if (!fam.has(f)) fam.set(f, []); fam.get(f).push(JSON.stringify(k) + ': ' + out[k]); }
  return '{ ' + [...fam.values()].map(l => l.join(', ')).join(',\n  ') + ' }\n';
}
// git merge-file on three texts → the merged text, or null on a conflict (union: both sides' lines are kept instead)
export function mergeFile(Bt, Mt, Pt, union) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'homy-mf-')), f = n => path.join(d, n);
  try {
    fs.writeFileSync(f('b'), Bt); fs.writeFileSync(f('m'), Mt); fs.writeFileSync(f('p'), Pt);
    const r = spawnSync('git', ['merge-file', '-p', ...(union ? ['--union'] : []), f('m'), f('b'), f('p')], { encoding: 'utf8', maxBuffer: 1 << 30 });
    return r.status === 0 ? r.stdout : null;
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
// src/game/99_main.js: every module is named on the one line `window.G = { A, B, …, dbg: {…} };`, and a new module is added at its
// front: two PRs always collide there. The names are merged as a set (the PR's new ones first), the rest of the file as text.
const G_RE = /^window\.G = \{ (.*?), dbg: /m, G_HOLE = 'window.G = { @@G@@, dbg: ';
export function gMerge(Bt, Mt, Pt) {
  const names = t => { const m = G_RE.exec(t); return m ? m[1].split(', ') : null; }, b = names(Bt), m = names(Mt), p = names(Pt);
  if (!b || !m || !p) return null;
  const hole = t => t.replace(G_RE, () => G_HOLE), t = mergeFile(hole(Bt), hole(Mt), hole(Pt));
  if (t == null) return null;
  const add = p.filter(x => !b.includes(x) && !m.includes(x)), del = b.filter(x => !p.includes(x));
  return t.replace(G_HOLE, () => 'window.G = { ' + [...add, ...m.filter(x => !del.includes(x))].join(', ') + ', dbg: ');
}
// tools/gen/load.mjs: what the tests may see of the game is one list, `const EXPOSE = ['A', 'B', …];`, and a PR with a new module adds
// its names there: two PRs always collide on it (three times in the trains of 2026-12-03). Merged as a set like the G line: the PR's
// new names first, main's list as it is written, without what the PR took away; the rest of the file as text.
const X_RE = /^const EXPOSE = \[([^\]]*)\];$/m, X_HOLE = 'const EXPOSE = [@@X@@];';
export function exposeMerge(Bt, Mt, Pt) {
  const names = t => { const m = X_RE.exec(t); return m ? m[1].match(/'[^']+'/g) || [] : null; }, b = names(Bt), m = names(Mt), p = names(Pt);
  if (!b || !m || !p) return null;
  const hole = t => t.replace(X_RE, () => X_HOLE), t = mergeFile(hole(Bt), hole(Mt), hole(Pt));
  if (t == null) return null;
  const add = p.filter(x => !b.includes(x) && !m.includes(x)), del = b.filter(x => !p.includes(x));
  let list = X_RE.exec(Mt)[1];
  for (const x of del) { const q = x.replace(/[$]/g, '\\$&'); list = list.replace(new RegExp(q + ',\\s*'), '').replace(new RegExp(',\\s*' + q + '$'), ''); }
  return t.replace(X_HOLE, () => 'const EXPOSE = [' + add.map(x => x + ', ').join('') + list + '];');
}

// ---------- one PR on top of the train ----------
const RELEASE = f => f === 'index.html' || f === 'version.json' || f === 'build/notes.mjs' || /^tools\/shots\/\d+\.mjs$/.test(f);
let lockSeen = null;
function bundle(n, t) {
  const lock = show('HEAD', 'package-lock.json');   // (a PR with a new dependency)
  const env = { ...process.env, BUILD_N: String(n) }; if (t) env.BUILD_T = String(t);
  for (const k of ['GH_TOKEN', 'GITHUB_TOKEN', 'QUEUE_TOKEN']) delete env[k];   // the PR's code is run here: it gets no token
  if (lockSeen !== null && lock !== lockSeen && fs.existsSync(path.join(W, 'package-lock.json'))) { const r = sh('npm', ['ci', '--no-audit', '--no-fund'], { env }); if (r.status) throw new Error('npm ci: ' + r.stderr.slice(-1500)); }
  lockSeen = lock;
  const r = sh('node', ['build/build.mjs'], { env });
  if (r.status) throw Object.assign(new Error((r.stderr || r.stdout).trim().slice(-1500)), { build: true });
}
// pr: { number, head, ref, title }. → { sha, builds: [n…], merged: [files merged by meaning] } | { eject: why, files } | { skip }
// The checks of a few seconds that read the whole source: what merges as text and not as meaning (a name one PR took away and
// another still uses: build 481 froze in every town with an estate; a generator gate below the floor; a member named twice).
// A PR is blamed only for a check that passes on the tip before it.
const STATIC = ['tools/undef.test.mjs', 'tools/members.test.mjs', 'tools/genv.test.mjs', 'tools/dupkeys.test.mjs', 'tools/quotes.test.mjs', 'tools/srclist.test.mjs', 'tools/vmfast.test.mjs', 'tools/swallow.test.mjs'], redAt = new Map();
function statics() {
  const F = new Map(), env = { ...process.env }; for (const k of ['GH_TOKEN', 'GITHUB_TOKEN', 'QUEUE_TOKEN']) delete env[k];
  for (const f of STATIC) if (fs.existsSync(path.join(W, f))) { const r = sh('node', [f], { env, timeout: 120e3 }); if (r.status !== 0) F.set(f, ((r.stdout || '') + (r.stderr || '')).trim().slice(-1200)); }
  return F;
}
export async function combine(cur, pr, { build = true, fix = null } = {}) {
  git('checkout', '-q', '--detach', '-f', cur); git('clean', '-fdq', '-e', 'node_modules', '-e', 'tmp');
  const base = git('merge-base', cur, pr.head);
  if (base === pr.head) return { skip: 'everything in it is on main already' };
  if (!redAt.has(cur)) redAt.set(cur, new Set(statics().keys()));
  const touched = lines(git('diff', '--name-only', base, pr.head));
  if (touched.some(f => f.startsWith('.github/workflows/'))) return { eject: 'workflows', files: touched.filter(f => f.startsWith('.github/workflows/')) };
  const mr = sh('git', [...WHO, 'merge', '--no-ff', '--no-commit', pr.head]);
  if (mr.status > 1) throw new Error('git merge: ' + mr.stderr);
  const merged = [], bad = [], ctx = { W, base, cur, head: pr.head, git, show };
  if (fix && fix.pre) await fix.pre(ctx);   // a train driven by hand: what only a reader can merge (two PRs that took the same generator number)
  for (const f of lines(git('diff', '--name-only', '--diff-filter=U'))) {
    if (RELEASE(f)) continue;   // made anew below
    const B = show(base, f), M = show(cur, f), P = show(pr.head, f); let t = null;
    if (M != null && P != null) {
      if (f === 'src/game/99_main.js' && B != null) t = gMerge(B, M, P);
      else if (f === 'tools/gen/load.mjs' && B != null) t = exposeMerge(B, M, P);
      else if (f === 'tools/rules/ratchet.json') t = ratchetMerge(B, M, P);
      else if (f.endsWith('.json')) { const r = jsonMerge(B, M, P, f === 'tools/test-times.json' ? 'theirs' : ''); if (r && r.text) t = r.text; }
      else if (f.endsWith('.md')) t = mergeFile(B ?? '', M, P, true);
    }
    if (t == null) bad.push(f); else { fs.writeFileSync(path.join(W, f), t); git('add', '--', f); merged.push(f); }
  }
  const abort = (why, files) => { sh('git', ['merge', '--abort']); git('checkout', '-q', '--detach', '-f', cur); return { eject: why, files }; };
  if (bad.length) return abort('conflict', bad);
  if (fix && fix.post) await fix.post(ctx);
  // the release files: main's, plus what this PR brings, under the numbers it really gets
  const ver = JSON.parse(show(cur, 'version.json')), Mt = show(cur, 'build/notes.mjs'), Mn = await notesOf(Mt);
  const n0 = Math.max(ver.n, ...Object.keys(Mn).map(Number));
  const nm = notesMerge(await notesOf(show(base, 'build/notes.mjs')), Mn, await notesOf(show(pr.head, 'build/notes.mjs')), n0);
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.writeFileSync(path.join(W, f), t); git('add', '--', f); };
  const mine = f => { const t = show(cur, f); if (t == null) { sh('git', ['rm', '-qf', '--cached', '--', f]); fs.rmSync(path.join(W, f), { force: true }); } else { git('checkout', cur, '--', f); } };
  mine('index.html'); mine('version.json');
  const writeNotes = N => eq(N, Mn) ? mine('build/notes.mjs') : put('build/notes.mjs', notesText(NOTES_HEAD, N));
  writeNotes(nm.notes);
  let builds = Object.values(nm.map);
  if (!builds.length && build) {
    // no notes of its own: a build only if the game itself changed (the bundle of main's number and stamp comes out different)
    try { bundle(ver.n, ver.t); } catch (e) { if (!e.build) throw e; return abort('build', [e.message]); }
    if (fs.readFileSync(path.join(W, 'index.html'), 'utf8') !== show(cur, 'index.html')) {
      const n = n0 + 1, line = ['🔧 ' + pr.title.replace(/^Build \d+:\s*/i, '')];
      nm.notes[n] = { ru: line, en: line }; nm.n = n; builds = [n]; writeNotes(nm.notes);
    } else { mine('index.html'); mine('version.json'); }
  }
  // the screenshot lists the PR added: each goes to the number its notes got (a PR with one build and one list: to that build)
  for (const f of lines(git('diff', '--name-only', '--diff-filter=A', base, pr.head, '--', 'tools/shots')).filter(f => /^tools\/shots\/\d+\.mjs$/.test(f))) {
    const k = +/(\d+)\.mjs$/.exec(f)[1], P = show(pr.head, f), M = show(cur, f), to = nm.map[k] || (M != null && M !== P && builds.length === 1 ? builds[0] : k);
    if (to === k) { if (M != null && M !== P) return abort('conflict', [f]); put(f, P); continue; }
    mine(f); put(`tools/shots/${to}.mjs`, P);
  }
  const left = lines(git('diff', '--name-only', '--diff-filter=U'));
  if (left.length) return abort('conflict', left);
  if (builds.length && build) { try { bundle(nm.n, Date.now()); } catch (e) { if (!e.build) throw e; return abort('build', [e.message]); } git('add', '--', 'index.html', 'version.json'); }
  const SF = statics(), fresh = [...SF.keys()].filter(f => !redAt.get(cur).has(f));
  if (fresh.length) return abort('static', fresh.map(f => f + '\n' + SF.get(f)));
  git(...WHO, 'commit', '-q', '--no-verify', '-m', `Merge pull request #${pr.number} from ${REPO.split('/')[0]}/${pr.ref}\n\n${pr.title}\n\nMerge queue${builds.length ? ': build ' + builds.join(', ') : ''}`);
  const sha = git('rev-parse', 'HEAD'); redAt.set(sha, new Set(SF.keys()));
  return { sha, builds, merged };
}

// ---------- GitHub ----------
const TOKEN = process.env.QUEUE_TOKEN || process.env.GH_TOKEN || '';
const ghRaw = a => { const r = spawnSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 30 }); if (r.error || r.status !== 0) throw new Error(`gh api ${a.join(' ')}: ${r.error ? r.error.message : (r.stderr || '').trim() || 'ended by ' + (r.signal || r.status)}`); return r.stdout; };
const gh = (...a) => { const t = ghRaw(a); return t ? JSON.parse(t) : null; };
const ghTry = (...a) => { try { return gh(...a); } catch (e) { console.log('  (' + e.message.split('\n')[0] + ')'); return null; } };
const remote = () => TOKEN && process.env.GITHUB_ACTIONS ? `https://x-access-token:${TOKEN}@github.com/${REPO}.git` : 'origin';
const push = (sha, ref, force) => {
  const r = sh('git', ['push', '-q', ...(force ? ['-f'] : []), remote(), `${sha}:refs/heads/${ref}`]);
  if (r.status) console.log(`  push to ${ref} refused: ${(r.stderr || '').replace(/x-access-token:[^@]*@/g, '').trim().split('\n').slice(-3).join(' | ')}`);
  return r;
};
const RUN = process.env.GITHUB_RUN_ID ? `https://github.com/${REPO}/actions/runs/${process.env.GITHUB_RUN_ID}` : '';
const say = (n, text) => ghTry('-X', 'POST', `repos/${REPO}/issues/${n}/comments`, '-f', `body=${text}\n\n---\n_Merge queue (tools/queue.mjs)${RUN ? ` · [its run](${RUN})` : ''}_`);
const unlabel = n => { try { ghRaw(['-X', 'DELETE', `repos/${REPO}/issues/${n}/labels/${LABEL}`]); } catch (e) {} };
const eject = (pr, text) => { console.log(`  #${pr.number} leaves the queue: ${text.split('\n')[0]}`); say(pr.number, `🚫 **Out of the merge queue.** ${text}\n\nWhen it is fixed, queue it again: \`node tools/merge.mjs ${pr.number}\`.`); unlabel(pr.number); };
// who waits, in the order they were queued
function queued() {
  const out = [];
  for (const i of gh(`repos/${REPO}/issues?labels=${LABEL}&state=open&per_page=100`).filter(i => i.pull_request)) {
    const P = gh(`repos/${REPO}/pulls/${i.number}`), ev = (ghTry(`repos/${REPO}/issues/${i.number}/events?per_page=100`) || []).filter(e => e.event === 'labeled' && e.label && e.label.name === LABEL);
    out.push({ number: i.number, head: P.head.sha, ref: P.head.ref, title: P.title, repo: P.head.repo && P.head.repo.full_name, t: ev.length ? ev[ev.length - 1].created_at : i.updated_at });
  }
  return out.sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : a.number - b.number);
}
// tests.yml on a branch (only: these tests, each on a runner of its own) → the run's id
async function start(ref, sha, only = '') {
  const t0 = new Date(Date.now() - 60e3).toISOString();
  gh('-X', 'POST', `repos/${REPO}/actions/workflows/tests.yml/dispatches`, '-f', `ref=${ref}`, '-f', `inputs[tests]=${only}`);
  for (let i = 0; i < 60; i++) {
    await sleep(6e3);
    // (the plain list: the filtered ones lag by minutes)
    const r = (ghTry(`repos/${REPO}/actions/runs?per_page=50`) || { workflow_runs: [] }).workflow_runs.find(r => r.event === 'workflow_dispatch' && r.path === '.github/workflows/tests.yml' && r.head_branch === ref && (!sha || r.head_sha === sha) && r.created_at >= t0);
    if (r) return r.id;
  }
  throw new Error(`the tests of ${ref} did not start`);
}
// The end of a run. stale(): asked at every look; when it says yes the run is of no use any more (main moved under a train: what was
// tested is not what would land), so the run is ended and the wait throws Stale. (On 2 December 2026 a train waited an hour for runners
// while main moved twice: twelve runners then tested a state nobody could land.)
export class Stale extends Error {}
export async function waitRun(get, attempt, stale, end, nap) {
  for (;;) { const r = get(); if (r && r.status === 'completed' && r.run_attempt >= attempt) return r; if (stale && stale()) { end(); throw new Stale('main moved'); } await nap(); }
}
const done = (id, attempt = 1, stale = null) => waitRun(() => ghTry(`repos/${REPO}/actions/runs/${id}`), attempt, stale, () => ghTry('-X', 'POST', `repos/${REPO}/actions/runs/${id}/cancel`), () => sleep(POLL));
// What a share's log says: the tests it names as failed ("failed: a b"), and whether it is a log at all. GitHub answers 200 with an XML
// error (BlobNotFound) for a log it has not stored yet: read as a log it names no test, and a failure without a name was once laid at
// the door of the one PR in the train (#616, 2026-12-03, eleven shares "red" that nobody had read).
export function logFailed(log) {
  const real = /^\d{4}-\d\d-\d\dT[\d:.]+Z /m.test(log), tests = [];
  for (const x of log.matchAll(/^\S+Z failed: ([\w:.\- ]+?)\r?$/gm)) for (const t of x[1].trim().split(/\s+/)) tests.push(t);
  return { real, tests };
}
// A log is asked for in every way we have, again and again until one gives it: ways [[name, () => text], …]. What each of them said last
// is kept and told (why): on 31 December 2026 the queue ended round after round on "cannot be read" and its error was thrown away, so
// nobody could know the cause while the same log opened elsewhere.
export async function readLog(ways, nap, tries = 30) {
  const said = {};
  for (let i = 0; i < tries; i++) {
    if (i) await nap();
    for (const [name, get] of ways) try {
      const t = String(await get() || ''), L = logFailed(t); if (L.real) return { ...L, why: '' };
      said[name] = t ? 'no log but ' + JSON.stringify(t.slice(0, 160)) : 'an empty answer';
    } catch (e) { said[name] = String(e && e.message || e).slice(0, 300) + (e && e.cause ? ' (' + String(e.cause.message || e.cause).slice(0, 160) + ')' : ''); }
  }
  return { real: false, tests: [], why: Object.entries(said).map(([n, w]) => n + ': ' + w).join(' | ') };
}
// the second way to a log, without gh: the API answers with the address of the file, and the file is taken from there without our token
// (the store refuses a request that brings one)
export async function fetchLog(url, token, get = fetch) {
  const r = await get(url, { redirect: 'manual', headers: { accept: 'application/vnd.github+json', ...(token ? { authorization: 'Bearer ' + token } : {}) } }), to = r.headers.get('location');
  if (r.status === 200) return r.text();
  if (!to) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const f = await get(to); if (f.status !== 200) throw new Error(`the store: HTTP ${f.status}: ${(await f.text()).slice(0, 160)}`); return f.text();
}
// the tests that failed in a run: a share's log names them, in a run of chosen tests the job is the test. A log that cannot be read is
// asked for again; when it never comes the round ends: nobody is blamed for a failure nobody has read
async function failed(id) {
  const F = new Set();
  for (let p = 1; ; p++) {
    const J = gh(`repos/${REPO}/actions/runs/${id}/jobs?per_page=100&page=${p}`).jobs;
    for (const j of J) {
      if (j.conclusion === 'success' || j.conclusion === 'skipped' || j.name === 'tests ok') continue;
      if (j.name === 'list' || j.name === 'bundle') { F.add('job:' + j.name); continue; }
      if (!/^\d+\/\d+$/.test(j.name)) { F.add(j.name); continue; }
      // (asked for ten minutes: the log of a share that was cut at its time limit comes late)
      const at = `repos/${REPO}/actions/jobs/${j.id}/logs`, L = await readLog([['gh', () => ghRaw([at])], ['fetch', () => fetchLog('https://api.github.com/' + at, process.env.GH_TOKEN || process.env.GITHUB_TOKEN)]], () => sleep(20e3));
      if (!L.real) throw Object.assign(new Error(`the log of share ${j.name} of run ${id} cannot be read: which tests failed there is not known (${L.why})`), { fatal: true });
      if (L.tests.length) for (const t of L.tests) F.add(t); else F.add('job:' + j.name);
    }
    if (J.length < 100) break;
  }
  return [...F].sort();
}
// run, and what failed runs once more: → { id, url, F: still failing, flaky: passed the second time }
// known: what is red on main. A run in which nothing else failed is not run again: it was an hour for an answer nobody asks for
async function measure(ref, sha, only = '', stale = null, known = []) {
  const id = await start(ref, sha, only), url = `https://github.com/${REPO}/actions/runs/${id}`; console.log(`  tests of ${ref}${only ? ' (' + only + ')' : ''}: ${url}`);
  let r = await done(id, 1, stale); if (r.conclusion === 'success') return { id, url, F: [], flaky: [] };
  const F1 = await failed(id); if (!again(F1, known).length) { console.log('  failed: ' + F1.join(' ') + ' (red on main too: not run again)'); return { id, url, F: F1, flaky: [] }; }
  console.log('  failed: ' + F1.join(' ') + ' → once more');
  if (!ghTry('-X', 'POST', `repos/${REPO}/actions/runs/${id}/rerun-failed-jobs`)) return { id, url, F: F1, flaky: [] };
  await sleep(20e3); r = await done(id, 2, stale);
  const F = r.conclusion === 'success' ? [] : await failed(id);
  return { id, url, F, flaky: F1.filter(t => !F.includes(t)) };
}
// state.json on the branch queue-data: { main: the commit `red` is true for, red: [tests red on main], flaky: { test: times }, log: [the last trains] }
function load() { const S = sh('git', ['fetch', '-q', 'origin', DATA]).status ? null : JSON.parse(show('FETCH_HEAD', 'state.json') || 'null'); return { main: '', red: [], flaky: {}, log: [], ...S }; }
function save(S) {
  S.log = S.log.slice(-60);
  const f = path.join(os.tmpdir(), `homy-state-${process.pid}.json`); fs.writeFileSync(f, JSON.stringify(S, null, 1) + '\n');
  const blob = git('hash-object', '-w', f), tree = sh('git', ['mktree'], { input: `100644 blob ${blob}\tstate.json\n` }).stdout.trim();
  const par = sh('git', ['fetch', '-q', 'origin', DATA]).status ? [] : ['-p', git('rev-parse', 'FETCH_HEAD')];
  const c = git(...WHO, 'commit-tree', tree, ...par, '-m', 'merge queue state'); if (push(c, DATA).status) console.log('  (state not saved)');
}

// ---------- the queue ----------
// One loop at a time, whatever the workflow's own concurrency group does: two loops would build two trains on one main. The lock is a
// branch: creating a ref that exists fails, so only one run gets it. A lock left by a run that died is taken over when no other run of
// the queue is at work.
// (Written on 2026-12-02 when nine runs of the queue stood "queued" for an hour and I took the group for stuck. It was not: the account
// runs 20 jobs at once, and 18 release runs with screenshots, a whole test run and the threads' own runs held every one of them. A run
// that waits for a runner cannot be cancelled either: "has not been queued yet". The lock stays: it costs one request.)
const LOCK = 'queue-lock';
function lock() {
  const me = String(process.env.GITHUB_RUN_ID || ''); if (!me) return true;   // by hand: no lock
  const sha = gh(`repos/${REPO}/git/ref/heads/main`).object.sha;
  for (let i = 0; i < 2; i++) {
    try { gh('-X', 'POST', `repos/${REPO}/git/refs`, '-f', `ref=refs/heads/${LOCK}`, '-f', `sha=${sha}`); return true; } catch (e) {}
    const runs = (ghTry(`repos/${REPO}/actions/workflows/queue.yml/runs?per_page=40`) || { workflow_runs: [] }).workflow_runs;
    if (runs.some(r => r.status === 'in_progress' && String(r.id) !== me)) return false;
    ghTry('-X', 'DELETE', `repos/${REPO}/git/refs/heads/${LOCK}`);
  }
  return false;
}
const unlock = () => { if (process.env.GITHUB_RUN_ID) ghTry('-X', 'DELETE', `repos/${REPO}/git/refs/heads/${LOCK}`); };
async function loop() {
  if (!queued().length) return console.log('nobody waits');
  if (!lock()) return console.log('another run of the queue is at work: it takes everybody who waits');
  try { await work(); } finally { unlock(); }
}
async function work() {
  const T0 = Date.now(); let single = false, errs = 0;
  for (;;) {
    if (Date.now() - T0 > 5 * 3600e3) { unlock(); ghTry('-X', 'POST', `repos/${REPO}/actions/workflows/queue.yml/dispatches`, '-f', 'ref=main'); return console.log('five hours: the next run goes on'); }
    let Q = queued(); if (!Q.length) return console.log('nobody waits');
    try { await round(Q); errs = 0; } catch (e) { console.log('  the round broke: ' + e.message); sh('git', ['merge', '--abort']); if (e.fatal || ++errs >= 3) throw e; await sleep(60e3); }
  }
  async function round(Q) {
    git('fetch', '-q', 'origin', 'main', ...Q.map(p => `+refs/pull/${p.number}/head:refs/remotes/pr/${p.number}`));
    const base = git('rev-parse', 'origin/main'), S = load(), train = []; let cur = base;
    console.log(`\nmain ${base.slice(0, 8)}, waiting: ${Q.map(p => '#' + p.number).join(' ')}`);
    for (const pr of Q) {
      if (train.length >= (single ? 1 : TRAIN)) break;
      if (pr.repo !== REPO) { eject(pr, 'It comes from another repository: the queue lands only branches of this one.'); continue; }
      pr.head = git('rev-parse', `refs/remotes/pr/${pr.number}`);
      let r; try { r = await combine(cur, pr); } catch (e) { sh('git', ['merge', '--abort']); eject(pr, `The queue could not combine it with main:\n\n\`\`\`\n${e.message.slice(0, 1500)}\n\`\`\``); continue; }
      if (r.skip) { console.log(`  #${pr.number}: ${r.skip}`); unlabel(pr.number); continue; }
      if (r.eject === 'workflows') { eject(pr, `It changes workflow files (${r.files.join(', ')}), which the queue's token may not push. Merge it through the old gate: \`node tools/merge.mjs ${pr.number} --direct --wait\`.`); continue; }
      if (r.eject === 'conflict' && cur !== base) { console.log(`  #${pr.number}: conflicts with the PRs before it (${r.files.join(', ')}): waits for the next train`); continue; }
      if (r.eject === 'conflict') { eject(pr, `It conflicts with main in:\n${r.files.map(f => '- `' + f + '`').join('\n')}\n\nMerge main into the branch and settle these. The build number, the notes' number, \`index.html\` and \`version.json\` need no care: the queue makes them.`); continue; }
      if (r.eject === 'static') { eject(pr, `With main merged in, a check of the whole source fails (it passes on main without this PR):\n\n${r.files.map(t => '```\n' + t + '\n```').join('\n\n')}\n\nUsually a name another PR took away or renamed. Merge main into the branch and run the check named above.`); continue; }
      if (r.eject === 'build') { eject(pr, `With main merged in, the bundle does not build:\n\n\`\`\`\n${r.files[0]}\n\`\`\``); continue; }
      train.push({ ...pr, sha: r.sha, builds: r.builds, merged: r.merged }); cur = r.sha;
      console.log(`  #${pr.number} → ${r.sha.slice(0, 8)}${r.builds.length ? ' build ' + r.builds.join(', ') : ''}${r.merged.length ? ' (merged by meaning: ' + r.merged.join(', ') + ')' : ''}`);
    }
    if (!train.length) return;
    const names = train.map(c => '#' + c.number).join(' ');
    // (words only, docs and *.md: nothing a test could see)
    const words = lines(git('diff', '--name-only', base, cur)).every(f => /^docs\/|\.md$/.test(f));
    if (!words && push(cur, 'queue/train', true).status) throw new Error('cannot push the train');
    const moved = () => { sh('git', ['fetch', '-q', 'origin', 'main']); return git('rev-parse', 'origin/main') !== base; };
    let T; try { T = words ? { url: '', F: S.red.slice(), flaky: [], words } : await measure('queue/train', cur, '', moved, S.red); }
    catch (e) { if (e instanceof Stale) return console.log('  main moved while the train was tested: its run is ended, the train is made again'); throw e; }
    for (const t of T.flaky) S.flaky[t] = (S.flaky[t] || 0) + 1;
    let fresh = T.F.filter(t => !S.red.includes(t));
    // before anybody is blamed: are they red on main itself, right now? (the very first train, a push to main past the queue, a test
    // that fails every other time and happened to pass in the train that landed last)
    if (fresh.length && !fresh.some(t => t.startsWith('job:'))) {
      const M = await measure('main', null, fresh.join(' '));
      if (M.F.length) { console.log('  red on main itself: ' + M.F.join(' ')); S.red = [...new Set([...S.red, ...M.F.filter(t => !t.startsWith('job:'))])].sort(); S.log.push({ t: new Date().toISOString(), main: base, 'red on main': M.F, run: M.url }); save(S); }
      fresh = fresh.filter(t => !S.red.includes(t));
    }
    if (!fresh.length) {
      if (push(cur, 'main').status) {
        git('fetch', '-q', 'origin', 'main'); if (git('rev-parse', 'origin/main') !== base) { console.log('  main moved meanwhile: the train is made again'); return; }
        // main did not move, and the push was refused: the other way in (the train is on GitHub as a branch, main's name is moved to it)
        if (words) push(cur, 'queue/train', true);
        if (!ghTry('-X', 'PATCH', `repos/${REPO}/git/refs/heads/main`, '-f', `sha=${cur}`, '-F', 'force=false')) throw Object.assign(new Error('the tested train could not be put on main (see above)'), { fatal: true });   // (the run ends: a person looks)
      }
      console.log(`  landed ${names}: main is ${cur.slice(0, 8)}`);
      const fixed = S.red.filter(t => !T.F.includes(t));
      Object.assign(S, { main: cur, red: T.F.filter(t => !t.startsWith('job:')) }); S.log.push({ t: new Date().toISOString(), landed: train.map(c => c.number), builds: train.flatMap(c => c.builds), main: cur, run: T.url, red: T.F, flaky: T.flaky, fixed }); save(S);
      for (const c of train) {
        say(c.number, `✅ **Landed on main**${c.builds.length ? ` as **build ${c.builds.join(', ')}**` : ' (no new build: the game itself did not change)'} with ${train.length > 1 ? 'the train ' + names : 'main as it was'}. ${T.words ? 'Only docs changed: no tests were needed' : `[Tests of the combined state](${T.url})${T.F.length ? `; still red on main, as before: ${T.F.join(', ')}` : ': all green'}`}.${fixed.length ? ` Green again and guarded from now on: ${fixed.join(', ')}.` : ''}${c.merged.length ? `\n\nMerged by meaning: ${c.merged.map(f => '`' + f + '`').join(', ')}.` : ''}`);
        unlabel(c.number);
        for (const b of c.builds) ghTry('-X', 'POST', `repos/${REPO}/actions/workflows/release.yml/dispatches`, '-f', 'ref=main', '-f', `inputs[build]=${b}`, '-f', `inputs[pr]=${c.number}`);
      }
      ghTry('-X', 'POST', `repos/${REPO}/actions/workflows/pages.yml/dispatches`, '-f', 'ref=main');
      sh('git', ['push', '-q', remote(), ':refs/heads/queue/train']); single = false; return;
    }
    // red, and not main's: whose is it?
    // a share that ended without naming a test (cut off at its time limit) is nobody's by what is known: with one PR in the train the
    // round ends for a person to look, with several the next trains take one PR at a time
    const blind = fresh.filter(t => t.startsWith('job:'));
    if (blind.length && train.length === 1) {
      S.log.push({ t: new Date().toISOString(), blind, train: [train[0].number], run: T.url }); save(S);
      throw Object.assign(new Error(`with #${train[0].number} alone ${blind.join(', ')} ended twice without naming a test (${T.url}): not known whose that is, nobody is put out`), { fatal: true });
    }
    let who = train.length === 1 ? train[0] : null;
    if (!who && !fresh.some(t => t.startsWith('job:'))) {
      const steps = train.slice(0, -1); for (const [i, c] of steps.entries()) push(c.sha, `queue/step-${i}`, true);
      const R = await Promise.all(steps.map((c, i) => measure(`queue/step-${i}`, c.sha, fresh.join(' ')).catch(e => ({ F: [], err: e.message }))));
      for (const i of steps.keys()) sh('git', ['push', '-q', remote(), `:refs/heads/queue/step-${i}`]);
      const at = R.findIndex(r => r.F.length); who = train[at < 0 ? train.length - 1 : at];
    }
    S.log.push({ t: new Date().toISOString(), red: fresh, train: train.map(c => c.number), out: who ? who.number : null, run: T.url }); save(S);
    if (who) eject(who, `With it on main these tests go red (they are green on main, and failed twice): **${fresh.join(', ')}**. [The run](${T.url})${train.length > 1 ? `, the train was ${names}` : ''}.\n\nRun them here with main merged in (\`node tools/test.mjs ${fresh.filter(t => !t.startsWith('job:')).join(' ')}\`), fix the cause.`);
    else { console.log('  a job failed that names no test: one PR at a time from here'); single = true; }
  }
}

// node tools/queue.mjs try <pr>...: the train of these PRs on main, in a scratch copy; nothing is pushed
async function tryOut(nums) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homy-queue-'));
  git('fetch', '-q', 'origin', 'main', ...nums.map(n => `+refs/pull/${n}/head:refs/remotes/pr/${n}`));
  git('worktree', 'add', '-q', '--detach', dir, 'origin/main'); const root = W; W = dir;
  try {
    if (!process.env.NOBUILD) fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
    let cur = git('rev-parse', 'HEAD'), ok = true;
    for (const n of nums) {
      let title = 'PR ' + n, ref = 'pr-' + n; try { const P = gh(`repos/${REPO}/pulls/${n}`); title = P.title; ref = P.head.ref; } catch (e) {}
      const r = await combine(cur, { number: n, head: git('rev-parse', `refs/remotes/pr/${n}`), ref, title }, { build: !process.env.NOBUILD });
      if (r.sha) { cur = r.sha; console.log(`#${n}: combines${r.builds.length ? ', build ' + r.builds.join(', ') : ', no new build'}${r.merged.length ? '; merged by meaning: ' + r.merged.join(', ') : ''}`); }
      else { ok = ok && !!r.skip; console.log(`#${n}: ${r.skip || (r.eject === 'conflict' ? 'conflicts with main in ' : r.eject + ': ') + r.files.join(', ')}`); }
    }
    return ok;
  } finally { W = root; sh('git', ['worktree', 'remove', '--force', dir]); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'run') await loop();
  else if (cmd === 'try' && rest.length) process.exit(await tryOut(rest.map(Number)) ? 0 : 1);
  else if (cmd === 'failed' && rest.length) console.log((await failed(+rest[0])).join(' ') || 'nothing failed');   // (the tests that failed in a run of tests.yml)
  else if (cmd === 'state') console.log(JSON.stringify({ waiting: queued().map(p => p.number), ...load() }, null, 1));
  else { console.error('usage: node tools/queue.mjs try <pr>... | state | failed <run id> | run'); process.exit(2); }
}
