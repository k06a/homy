// The merge queue's combiner (tools/queue.mjs), without GitHub: node tools/queue.test.mjs
//  1. release notes: an entry a PR added gets the next free number whatever number the PR gave it (two PRs that both say "468"), an
//     entry already on main is not taken twice, an older entry the PR reworded is taken, the file written back reads as the same notes
//     (the real build/notes.mjs too);
//  2. flat JSON lists (language packs, test times): both sides' new keys are kept, a key both changed differently is a conflict
//     (the test times: the PR's wins), a file written another way is left to git;
//  3. the window.G line of 99_main.js: names from both sides, a name the PR removed stays removed, the rest of the file merged as text;
//  4. a whole PR on a scratch repository: main and the PR both made "build 2" with notes, a screenshot list tools/shots/2.mjs, a
//     language key, a test time, a module on the G line and a line of docs. The PR lands as build 3: its notes under 3, its list as
//     tools/shots/3.mjs beside main's 2.mjs, both keys, both names, both doc lines, and the PR's head is an ancestor (GitHub shows
//     it as merged). A PR that changes a workflow file, and one with a real conflict in the code, are turned away with the files named;
//  5. two PRs in a row (a train): the second is combined on top of the first and gets the number after it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { again, redOnMain } from './red.mjs';
import { notesOf, notesText, notesMerge, jsonMerge, ratchetMerge, gMerge, exposeMerge, combine, setW, waitRun, Stale, logFailed, readLog, fetchLog } from './queue.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

// ---- 1. notes ----
{
  const e = s => ({ ru: [s + ' ру'], en: [s] }), B = { 1: e('one') }, M = { 1: e('one'), 2: e('main two') };
  let r = notesMerge(B, M, { 1: e('one'), 2: e('pr two') }, 2);
  assert.deepEqual(r.map, { 2: 3 }); assert.deepEqual(r.notes[3], e('pr two')); assert.deepEqual(r.notes[2], e('main two')); assert.equal(r.n, 3);
  r = notesMerge(B, M, { 1: e('one'), 2: e('main two'), 3: e('pr three'), 4: e('pr four') }, 2);   // the PR had merged main: 2 is main's
  assert.deepEqual(r.map, { 3: 3, 4: 4 }, 'main\'s own entry is not taken again');
  r = notesMerge(B, M, { 1: e('one, reworded') }, 2);
  assert.deepEqual(r.notes[1], e('one, reworded')); assert.deepEqual(r.map, {});
  const N = { 7: { ru: ['🚜 «кавычки» \'одинарные\' "двойные" \\ ${x}', 'вторая'], en: ['it\'s `this`\nnew line'] }, 12: e('twelve') };
  const text = notesText('// head\nexport const NOTES = {\n', N);
  assert.deepEqual(await notesOf(text), N, 'the written notes read back the same');
  assert.ok(text.indexOf('  12: {') < text.indexOf('  7: {'), 'the newest first');
  const real = fs.readFileSync(path.join(ROOT, 'build/notes.mjs'), 'utf8'), R = await notesOf(real);
  assert.deepEqual(await notesOf(notesText('export const NOTES = {\n', R)), R, 'the real notes survive a rewrite');
  pass(`notes: renumbered, not doubled, rewording kept, ${Object.keys(R).length} real entries read back the same`);
}
// ---- 2. flat JSON ----
{
  const J = o => '{\n' + Object.keys(o).map(k => JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n') + '\n}\n';
  const B = J({ a: 'A', b: 'B' }), M = J({ a: 'A', b: 'B', m: 'M' }), P = J({ a: 'A2', b: 'B', p: 'П' });
  assert.equal(jsonMerge(B, M, P).text, J({ a: 'A2', b: 'B', m: 'M', p: 'П' }));
  assert.deepEqual(jsonMerge(B, J({ a: 'A3', b: 'B' }), P), { conflict: 'a' });
  assert.equal(jsonMerge(B, J({ a: 'A3', b: 'B' }), P, 'theirs').text, J({ a: 'A2', b: 'B', p: 'П' }));
  assert.equal(jsonMerge(B, J({ a: 'A', m: 'M' }), J({ a: 'A' })).text, J({ a: 'A', m: 'M' }), 'a key both removed');
  assert.equal(jsonMerge(B, JSON.stringify({ a: 'A' }, null, 2), P), null, 'another layout is not rewritten');
  assert.equal(jsonMerge(B, '[1]\n', P), null);
  for (const f of ['i18n/de.json', 'i18n/ja.json', 'tools/test-times.json']) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert.equal(jsonMerge(t, t, t).text, t, f + ' is a flat list the queue can merge'); }
  pass('flat JSON: keys of both sides, conflicts told, the real packs keep their bytes');
}
// ---- 2b. the EXPOSE list of the tests' loader ----
{
  const F = (l, tail = 'let SRC = null;') => "import vm from 'node:vm';\nconst EXPOSE = [" + l + "];\n" + tail + "\n";
  const B = F("'A', 'B',\n  'C', '$D'"), M = F("'Jobs', 'A', 'B', 'M',\n  'C', '$D'"), P = F("'Kick', 'KICK_TC', 'A',\n  'C', '$D'", 'let SRC = null, n = 0;');
  assert.equal(exposeMerge(B, M, P), F("'Kick', 'KICK_TC', 'Jobs', 'A', 'M',\n  'C', '$D'", 'let SRC = null, n = 0;'), 'the names of both sides, the PR took B away, main keeps its lines');
  assert.equal(exposeMerge(B, M, F("'A', 'B',\n  'C'")), F("'Jobs', 'A', 'B', 'M',\n  'C'"), 'the last name taken away');
  assert.equal(exposeMerge(B, F("'A', 'B',\n  'C', '$D'", 'let SRC = 1;'), F("'A', 'B',\n  'C', '$D'", 'let SRC = 2;')), null, 'a real conflict elsewhere in the file stays one');
  const real = fs.readFileSync(path.join(ROOT, 'tools/gen/load.mjs'), 'utf8'); assert.equal(exposeMerge(real, real, real), real, 'the real loader keeps its bytes');
  pass('EXPOSE: names of both sides, removals kept, the rest as text');
}
// ---- 2a. the ratchets ----
{
  const R = (...f) => '{ ' + f.map(o => Object.keys(o).map(k => JSON.stringify(k) + ': ' + o[k]).join(', ')).join(',\n  ') + ' }\n';
  const B = R({ 'm.a': 11 }, { 's.x': 21, 's.y': 18, 's.z': 17 });
  // (the trains of builds 539 to 551: one PR lowers bricks, another spawn, a third adds a family, a fourth a counter of its own)
  assert.equal(ratchetMerge(B, R({ 'm.a': 11 }, { 's.x': 11, 's.y': 18, 's.z': 17 }, { 'r.f': 10 }), R({ 'm.a': 11 }, { 's.x': 21, 's.y': 11, 's.z': 16, 's.new': 61 })), R({ 'm.a': 11 }, { 's.x': 11, 's.y': 11, 's.z': 16, 's.new': 61 }, { 'r.f': 10 }), 'each side lowers its own, both keep what they added');
  assert.equal(ratchetMerge(B, R({ 'm.a': 11 }, { 's.x': 11, 's.y': 18, 's.z': 17 }), R({ 'm.a': 11 }, { 's.x': 0, 's.y': 18, 's.z': 17 })), R({ 'm.a': 11 }, { 's.x': 0, 's.y': 18, 's.z': 17 }), 'both lowered one: the lower');
  assert.equal(ratchetMerge(B, B, R({ 'm.a': 12 }, { 's.x': 21, 's.y': 18, 's.z': 17 })), null, 'a number that went up is for a reader');
  assert.equal(ratchetMerge(B, R({ 's.x': 21, 's.y': 18, 's.z': 17 }), R({ 'm.a': 9 }, { 's.x': 21, 's.y': 18, 's.z': 17 })), R({ 's.x': 21, 's.y': 18, 's.z': 17 }), 'a counter main took away stays away');
  assert.equal(ratchetMerge(B, '[1]\n', B), null);
  const real = fs.readFileSync(path.join(ROOT, 'tools/rules/ratchet.json'), 'utf8'); assert.equal(ratchetMerge(real, real, real), real, 'the real file keeps its bytes');
  pass('ratchets: by key, the lower number, a raised one is told');
}
// ---- 3. the G line ----
const main99 = (names, body = '') => `// head\nconst a = 1;\n${body}window.G = { ${names.join(', ')}, dbg: { x, y } };\nGuard.arm(window.G);\n// tail\n`;
{
  const B = main99(['Old', 'Gone', 'Net']), M = main99(['Farm', 'FARM', 'Old', 'Gone', 'Net'], 'const m = 2;\n'), P = main99(['Slip', 'Old', 'Net']) + '// the PR\'s tail\n';
  const t = gMerge(B, M, P);
  assert.ok(t.includes('window.G = { Slip, Farm, FARM, Old, Net, dbg: { x, y } };'), t);
  assert.ok(t.includes('const m = 2;') && t.includes('// the PR\'s tail'), 'the rest of the file is merged as text');
  assert.equal(gMerge(B, M.replace('const a = 1;', 'const a = 2;'), P.replace('const a = 1;', 'const a = 3;')), null, 'a real conflict elsewhere in the file stays one');
  pass('window.G: names of both sides, removals kept, the rest as text');
}
// ---- 4, 5. whole PRs on a scratch repository ----
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homy-queue-test-')), env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const git = (...a) => { const r = spawnSync('git', a, { cwd: dir, encoding: 'utf8', env }); if (r.status) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  const get = (rev, f) => { const r = spawnSync('git', ['show', `${rev}:${f}`], { cwd: dir, encoding: 'utf8' }); return r.status ? null : r.stdout; };
  const J = o => '{\n' + Object.keys(o).map(k => JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n') + '\n}\n';
  const notes = N => notesText('export const NOTES = {\n', N), e = s => ({ ru: [s], en: [s] });
  const commit = m => { git('add', '-A'); git('commit', '-qm', m); return git('rev-parse', 'HEAD'); };
  try {
    git('init', '-q', '-b', 'main');
    put('build/notes.mjs', notes({ 1: e('one') })); put('version.json', JSON.stringify({ n: 1, t: 5 })); put('index.html', 'bundle 1\n'); put('tools/shots/1.mjs', '// 1\n');
    put('i18n/de.json', J({ a: 'A' })); put('tools/test-times.json', J({ old: 5 })); put('src/game/99_main.js', main99(['Net'])); put('docs/A.md', '# doc\n\n- one\n'); put('src/game/10_x.js', 'let x = 1;\n');
    put('.github/workflows/tests.yml', 'name: tests\n');
    // a check of the whole source, as tools/undef.test.mjs is in the real repository: a name used that nothing declares
    put('src/game/11_str.js', 'let STR = 1;\n');
    put('tools/undef.test.mjs', `import fs from 'node:fs'; const t = fs.readdirSync('src/game').map(f => fs.readFileSync('src/game/' + f, 'utf8')).join('\\n');\nif (/= STR\\b/.test(t) && !/let STR\\b/.test(t)) { console.log('STR is not declared'); process.exit(1); }\n`);
    const base = commit('base');
    const branch = (name, f) => { git('checkout', '-q', '-b', name, base); f(); const h = commit(name); git('checkout', '-q', 'main'); return h; };
    const build2 = who => { put('build/notes.mjs', notes({ 2: e(who + ' two'), 1: e('one') })); put('version.json', JSON.stringify({ n: 2, t: 6 })); put('index.html', `bundle 2 of ${who}\n`); put('tools/shots/2.mjs', `// shots of ${who}\n`); };
    const pr1 = branch('pr1', () => { build2('pr1'); put('i18n/de.json', J({ a: 'A', p: 'P' })); put('tools/test-times.json', J({ old: 5, slip: 9 })); put('src/game/99_main.js', main99(['Slip', 'Net'])); put('docs/A.md', '# doc\n\n- one\n- of the PR\n'); put('src/game/20_slip.js', 'let slip;\n'); });
    const pr2 = branch('pr2', () => { build2('pr2'); put('src/game/30_hdr.js', 'let hdr;\n'); });
    const wf = branch('wf', () => { put('.github/workflows/tests.yml', 'name: tests2\n'); });
    const clash = branch('clash', () => { put('src/game/10_x.js', 'let x = 3;\n'); });
    build2('main'); put('i18n/de.json', J({ a: 'A', m: 'M' })); put('tools/test-times.json', J({ old: 5, farm: 7 })); put('src/game/99_main.js', main99(['Farm', 'Net'])); put('docs/A.md', '# doc\n\n- one\n- of main\n'); put('src/game/10_x.js', 'let x = 2;\n');
    const main = commit('main: build 2');
    setW(dir);
    const r1 = await combine(main, { number: 11, head: pr1, ref: 'pr1', title: 'Build 2: slip' }, { build: false });
    assert.ok(r1.sha, JSON.stringify(r1)); assert.deepEqual(r1.builds, [3]);
    const N1 = await notesOf(get(r1.sha, 'build/notes.mjs'));
    assert.deepEqual(N1[3], e('pr1 two')); assert.deepEqual(N1[2], e('main two'));
    assert.equal(get(r1.sha, 'tools/shots/3.mjs'), '// shots of pr1\n'); assert.equal(get(r1.sha, 'tools/shots/2.mjs'), '// shots of main\n');
    assert.deepEqual(JSON.parse(get(r1.sha, 'i18n/de.json')), { a: 'A', m: 'M', p: 'P' }); assert.deepEqual(JSON.parse(get(r1.sha, 'tools/test-times.json')), { old: 5, farm: 7, slip: 9 });
    assert.ok(get(r1.sha, 'src/game/99_main.js').includes('window.G = { Slip, Farm, Net, dbg'));
    const doc = get(r1.sha, 'docs/A.md'); assert.ok(doc.includes('- of main') && doc.includes('- of the PR') && !doc.includes('<<<<'), doc);
    assert.equal(get(r1.sha, 'src/game/20_slip.js'), 'let slip;\n'); assert.equal(get(r1.sha, 'src/game/10_x.js'), 'let x = 2;\n');
    assert.equal(git('merge-base', '--is-ancestor', pr1, r1.sha), '', 'the PR\'s head is in the train'); assert.equal(git('rev-parse', r1.sha + '^1'), main);
    assert.deepEqual(r1.merged.sort(), ['docs/A.md', 'i18n/de.json', 'src/game/99_main.js', 'tools/test-times.json']);
    assert.ok(/^Merge pull request #11 from .*\/pr1\n\nBuild 2: slip\n\nMerge queue: build 3/.test(git('log', '-1', '--format=%B', r1.sha)));
    assert.equal(git('status', '--porcelain'), '', 'nothing is left over');
    pass('a PR that says "build 2" lands on a main that has a build 2 as build 3: notes, shots, lists, G line, docs');
    const r2 = await combine(r1.sha, { number: 12, head: pr2, ref: 'pr2', title: 'Build 2: hdr' }, { build: false });
    assert.deepEqual(r2.builds, [4]); const N2 = await notesOf(get(r2.sha, 'build/notes.mjs'));
    assert.deepEqual([N2[4], N2[3], N2[2]], [e('pr2 two'), e('pr1 two'), e('main two')]); assert.equal(get(r2.sha, 'tools/shots/4.mjs'), '// shots of pr2\n');
    assert.equal(git('merge-base', '--is-ancestor', pr1, r2.sha), ''); assert.equal(git('merge-base', '--is-ancestor', pr2, r2.sha), '');
    pass('the next PR of the train goes on top and gets build 4');
    assert.deepEqual(await combine(main, { number: 13, head: wf, ref: 'wf', title: 'ci' }, { build: false }), { eject: 'workflows', files: ['.github/workflows/tests.yml'] });
    assert.deepEqual(await combine(main, { number: 14, head: clash, ref: 'clash', title: 'x' }, { build: false }), { eject: 'conflict', files: ['src/game/10_x.js'] });
    assert.equal(git('status', '--porcelain'), '', 'a refused PR leaves the copy clean'); assert.equal(git('rev-parse', 'HEAD'), main);
    assert.deepEqual(await combine(r1.sha, { number: 11, head: pr1, ref: 'pr1', title: 'again' }, { build: false }), { skip: 'everything in it is on main already' });
    pass('a workflow change and a real conflict are turned away with the files named; a PR already on main is skipped');
    // 7. two PRs that merge as text and not as meaning: one takes a name away, the other still uses it (build 481)
    const drop = branch('drop', () => { fs.rmSync(path.join(dir, 'src/game/11_str.js')); }), use = branch('use', () => { put('src/game/40_est.js', 'let est = STR;\n'); });
    const r7 = await combine(main, { number: 15, head: drop, ref: 'drop', title: 'floor' }, { build: false }); assert.ok(r7.sha, JSON.stringify(r7));
    const r8 = await combine(r7.sha, { number: 16, head: use, ref: 'use', title: 'estates' }, { build: false });
    assert.equal(r8.eject, 'static', JSON.stringify(r8)); assert.ok(/^tools\/undef\.test\.mjs\nSTR is not declared/.test(r8.files[0]), r8.files[0]);
    assert.equal(git('status', '--porcelain'), '', 'a refused PR leaves the copy clean'); assert.equal(git('rev-parse', 'HEAD'), r7.sha);
    assert.ok((await combine(main, { number: 16, head: use, ref: 'use', title: 'estates' }, { build: false })).sha, 'alone it lands');
    // a check that is red on the tip already blames no PR
    git('checkout', '-q', '-b', 'red', r7.sha); git('merge', '-q', '--no-edit', use); const red = git('rev-parse', 'HEAD'); git('checkout', '-q', 'main');
    assert.ok((await combine(red, { number: 12, head: pr2, ref: 'pr2', title: 'Build 2: hdr' }, { build: false })).sha, 'red before it: not its fault');
    pass('a name one PR took away and another still uses: the second is turned away by the check of the whole source; a check red already blames nobody');
  } finally { setW(ROOT); fs.rmSync(dir, { recursive: true, force: true }); }
}
// ---- 7b. what is red on main is not tried twice ----
{
  assert.deepEqual(again(['a', 'b:1', 'job:2/18'], ['b:1', 'c']), ['a', 'job:2/18'], 'only what main has too is left out');
  assert.deepEqual(again(['a'], []), ['a'], 'nothing is known of main: everything is tried again');
  // the runner itself, with a test that cannot pass (no browser there)
  const run = red => spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'test.mjs'), 'townstart'], { encoding: 'utf8', env: { ...process.env, CHROME: '/nowhere', RETRY: '1', RED: red } });
  const A = run('townstart quay'), B = run('');
  assert.equal(A.status, 1, 'a test red on main is red here too'); assert.equal(A.stdout.split('✗ townstart').length - 1, 1, 'a test red on main ran twice'); assert.match(A.stdout, /not tried again: townstart/); assert.match(A.stdout, /^failed: .*townstart/m, 'the log names it all the same');
  assert.equal(B.status, 1); assert.equal(B.stdout.split('✗ townstart').length - 1, 2, 'a test not known to be red on main has its second try');
  process.env.RED = 'x y'; assert.deepEqual(redOnMain('.'), ['x', 'y']); delete process.env.RED;
  pass('a test that is red on main is run once, and the log still names it');
}
// ---- 8. a train whose main moved while it was tested ----
{
  let n = 0, ended = 0;
  const run = () => (++n >= 4 ? { status: 'completed', run_attempt: 1, conclusion: 'success' } : { status: n > 1 ? 'in_progress' : 'queued', run_attempt: 1 });
  const r = await waitRun(run, 1, () => false, () => ended++, async () => {});
  assert.equal(r.conclusion, 'success'); assert.equal(ended, 0, 'main stood still: the run is waited for to its end');
  n = 0; let looks = 0;
  await assert.rejects(waitRun(run, 1, () => ++looks >= 2, () => ended++, async () => {}), Stale);
  assert.equal(ended, 1, 'main moved: the run is ended once'); assert.equal(n, 2, 'and nobody waits for it any longer');
  n = 3; assert.equal((await waitRun(run, 1, () => true, () => ended++, async () => {})).conclusion, 'success', 'a run that is over is taken as it is, whatever main did');
  pass('main moves while a train is tested: its run is ended and the wait gives up, so the next train is made on the new main');
}
{
  const ts = '2026-12-03T18:14:31.1234567Z ';
  const log = [ts + '17 jobs, 4 at once, 1 of them in a browser', ts + '\u2713 odds   38.3 s  578 checks, 0 failed', ts + '\u2717 law:b  124.6 s  exit 1', ts + 'failed: law:b netlaw:relay', ts + '##[error]Process completed with exit code 1.'].join('\n');
  assert.deepEqual(logFailed(log), { real: true, tests: ['law:b', 'netlaw:relay'] }, 'a share names its failed tests');
  assert.deepEqual(logFailed(log.replace(/^.*failed: .*\n/m, '')), { real: true, tests: [] }, 'a share cut off at its limit is a log that names no test');
  const xml = '\ufeff<?xml version="1.0" encoding="utf-8"?><Error><Code>BlobNotFound</Code><Message>The specified blob does not exist.\nRequestId:0\nTime:2026-12-03T18:46:29.9661738Z</Message></Error>';
  assert.deepEqual(logFailed(xml), { real: false, tests: [] }, 'the answer for a log that is not stored yet is no log');
  assert.equal(logFailed('').real, false, 'nor is an empty answer');
  pass('logs: a log that cannot be read is told from a share that names no test');
  // a log that one way refuses comes by the other; when none gives it, the error says what each of them answered
  let naps = 0; const nap = async () => { naps++; }, bad = () => { throw new Error('HTTP 403'); };
  assert.deepEqual((await readLog([['gh', bad], ['fetch', async () => log]], nap)).tests, ['law:b', 'netlaw:relay'], 'the second way was not tried'); assert.equal(naps, 0, 'it waited though the second way had the log');
  let n = 0; assert.deepEqual((await readLog([['gh', () => ++n < 3 ? xml : log]], nap)).tests, ['law:b', 'netlaw:relay'], 'a log that comes late'); assert.equal(naps, 2);
  const none = await readLog([['gh', bad], ['fetch', () => xml], ['third', () => null]], nap, 2); assert.equal(none.real, false); assert.ok(/gh: HTTP 403/.test(none.why) && /fetch: no log but/.test(none.why) && /third: an empty answer/.test(none.why), none.why);
  // the file is asked for without our token
  const asked = [], reply = (status, body, location) => ({ status, headers: { get: () => location || null }, text: async () => body });
  assert.equal(await fetchLog('api', 'T', async (u, o) => { asked.push([u, o && o.headers && o.headers.authorization]); return u === 'api' ? reply(302, '', 'store') : reply(200, log); }), log); assert.deepEqual(asked, [['api', 'Bearer T'], ['store', undefined]]);
  await assert.rejects(fetchLog('api', '', async () => reply(410, 'gone')), /HTTP 410: gone/);
  pass('logs: two ways to a log, and what went wrong is told');
}
console.log('queue: ok');
