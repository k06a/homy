// GitHub release for a build: notes from build/notes.mjs plus the screenshots described in tools/shots/<build>.mjs.
// Screenshots are taken here, uploaded as release assets and shown in a comment of the pull request; they never go into git.
// The release text puts every picture right under the note it shows (tools/relnotes.mjs); releases since FIRST written the old way
// (a gallery at the end) are rewritten so too, from their own assets, by whichever release runs next.
//   node tools/release.mjs            (in the "release" workflow; needs gh and GH_TOKEN)
//   DRY=1 BUILD=65 node tools/release.mjs   (local check: takes the screenshots into tmp/release/, prints the texts)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NOTES } from '../build/notes.mjs';
import { body as relBody, gallery as relGallery, fileOf, MARK } from './relnotes.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = process.env.BUILD || JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).n, N = isNaN(+B) ? B : +B;   // a name instead of a number: a list checked locally (DRY=1 BUILD=readme)
const DRY = !!process.env.DRY, TAG = 'v' + N, REPO = process.env.GITHUB_REPOSITORY || 'k06a/homy', SHA = process.env.GITHUB_SHA || '';
const OUT = path.join(ROOT, 'tmp', 'release'); fs.mkdirSync(OUT, { recursive: true });
const gh = (...a) => { if (DRY) { console.log('gh', a.join(' ').slice(0, 200)); return ''; } return execFileSync('gh', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); };
const tryGh = (...a) => { try { return gh(...a); } catch { return null; } };

// 1. screenshots: one browser session per scene, the steps of all its shots in a row. A list is one scene ({ start, shots, w, h, dpr, ua, pre, gpu }: ua and pre make another device, gpu a page that may use WebGPU, see tools/shot.mjs)
// or several ({ scenes: [...] }: other worlds or screen sizes); scenes run two at a time, SCENE=a,b takes only some of them (local checks)
const file = path.join(ROOT, 'tools', 'shots', N + '.mjs');
let shots = [], taken = [];
if (fs.existsSync(file)) {
  const d = (await import(pathToFileURL(file))).default, only = process.env.SCENE ? process.env.SCENE.split(',') : null;
  const scenes = (d.scenes || [d]).filter(c => !only || only.includes(c.id)), all = scenes.flatMap(c => c.shots), queue = [...scenes];
  const LIMIT = +(process.env.SCENE_LIMIT || 2400) * 1000;
  const run = c => new Promise(done => {
    const steps = [...(c.start || [])];
    for (const s of c.shots) steps.push(...s.steps.map(x => x.replace('{file}', path.join(OUT, fileOf(s)))), ...(s.file ? [] : ['shot:' + path.join(OUT, fileOf(s))]));   // a shot with a file (a sound sample) makes it by its own steps: 'audio:{file}=…'
    const p = spawn('node', [path.join(ROOT, 'tools', 'shot.mjs'), ...steps], { cwd: ROOT, stdio: 'inherit', detached: true, env: { ...process.env, W: String(c.w || 1180), H: String(c.h || 820), DPR: String(c.dpr || process.env.DPR || 1), ...(c.gpu ? { GPU: '1' } : {}), ...(c.ua ? { UA: c.ua } : {}), ...(c.pre ? { PRE: c.pre } : {}) } });
    // a page that stopped answering (the game hung while it made a world: builds 468 to 486) never ends its scene, and five such runs
    // held their runners for hours: a scene has SCENE_LIMIT seconds, then it is killed with its browser and its pictures are missing
    const kill = setTimeout(() => { console.log(`scene ${c.id}: killed after ${LIMIT / 1000} s (the page stopped answering)`); p.kill('SIGTERM'); setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, 5000).unref(); }, LIMIT);   // (SIGTERM first: puppeteer then closes its browser, which lives in a process group of its own)
    p.on('exit', () => { clearTimeout(kill); done(); });
  });
  const worker = async () => { while (queue.length) await run(queue.shift()); };
  await Promise.all(Array.from({ length: Math.min(+(process.env.POOL || 2), scenes.length) }, worker));
  taken = all.filter(s => fs.existsSync(path.join(OUT, fileOf(s))));
  if (taken.length < all.length) console.log('missing shots:', all.filter(s => !taken.includes(s)).map(s => s.name).join(', '));
  shots = only ? (d.scenes || [d]).flatMap(c => c.shots) : taken;   // a partial retake: the texts still list every picture of the build
}
const urlOf = tag => s => `https://github.com/${REPO}/releases/download/${tag}/${fileOf(s)}`, url = urlOf(TAG);
const gallery = relGallery(NOTES[N], shots, url);

// 2. the release: each note in both languages with its pictures under it
const notes = path.join(OUT, 'notes.md'); fs.writeFileSync(notes, relBody(N, NOTES[N], shots, url));
if (tryGh('release', 'view', TAG, '--json', 'tagName') == null) gh('release', 'create', TAG, '--title', TAG, '--notes-file', notes, ...(SHA && !process.env.BUILD ? ['--target', SHA] : []));
if (taken.length) gh('release', 'upload', TAG, '--clobber', ...taken.map(s => path.join(OUT, fileOf(s))));
gh('release', 'edit', TAG, '--notes-file', notes);

// 3. a comment with the pictures in the pull request this build came from
if (shots.length && !process.env.SCENE) {
  let pr = process.env.PR || '';
  if (!pr && SHA) pr = (tryGh('api', `repos/${REPO}/commits/${SHA}/pulls`, '--jq', '.[0].number') || '').trim();
  const c = path.join(OUT, 'comment.md');
  fs.writeFileSync(c, `### Screenshots of build ${TAG}\n\n${gallery}\nAll of them are assets of the [${TAG} release](https://github.com/${REPO}/releases/tag/${TAG}).\n`);
  if (pr) gh('pr', 'comment', pr, '--body-file', c); else console.log('no pull request found for', SHA);
}
// 4. older releases (build FIRST and later) still written with a gallery at the end: the same layout, from the assets they have
const FIRST = 351;
let old = [];   // read even in a dry run: reading changes nothing
try { old = JSON.parse(execFileSync('gh', ['api', `repos/${REPO}/releases?per_page=100`, '--jq', '[.[] | {tag: .tag_name, body, assets: [.assets[].name]}]'], { cwd: ROOT, encoding: 'utf8' }) || '[]'); } catch (e) { console.log('releases not listed:', e.message); }
for (const r of old) {
  const b = +String(r.tag).replace(/^v/, '');
  if (!(b >= FIRST) || b === N || (r.body || '').includes(MARK)) continue;
  const f = path.join(ROOT, 'tools', 'shots', b + '.mjs'), d = fs.existsSync(f) ? (await import(pathToFileURL(f))).default : null;
  const have = (d ? (d.scenes || [d]).flatMap(c => c.shots) : []).filter(s => r.assets.includes(fileOf(s))), t = path.join(OUT, `notes-${b}.md`);
  fs.writeFileSync(t, relBody(b, NOTES[b], have, urlOf(r.tag)));
  if (tryGh('release', 'edit', r.tag, '--notes-file', t) != null) console.log(r.tag, 'rewritten:', have.length, 'screenshots under their notes');
}
console.log(TAG, 'release:', shots.length, 'screenshots');
