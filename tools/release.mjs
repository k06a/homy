// GitHub release for a build: notes from build/notes.mjs plus the screenshots described in tools/shots/<build>.mjs.
// Screenshots are taken here, uploaded as release assets and shown in a comment of the pull request; they never go into git.
//   node tools/release.mjs            (in the "release" workflow; needs gh and GH_TOKEN)
//   DRY=1 BUILD=65 node tools/release.mjs   (local check: takes the screenshots into tmp/release/, prints the texts)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NOTES } from '../build/notes.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = process.env.BUILD || JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).n, N = isNaN(+B) ? B : +B;   // a name instead of a number: a list checked locally (DRY=1 BUILD=readme)
const DRY = !!process.env.DRY, TAG = 'v' + N, REPO = process.env.GITHUB_REPOSITORY || 'k06a/homy', SHA = process.env.GITHUB_SHA || '';
const OUT = path.join(ROOT, 'tmp', 'release'); fs.mkdirSync(OUT, { recursive: true });
const gh = (...a) => { if (DRY) { console.log('gh', a.join(' ').slice(0, 200)); return ''; } return execFileSync('gh', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); };
const tryGh = (...a) => { try { return gh(...a); } catch { return null; } };

// 1. screenshots: one browser session per scene, the steps of all its shots in a row. A list is one scene ({ start, shots, w, h, dpr })
// or several ({ scenes: [...] }: other worlds or screen sizes); scenes run two at a time, SCENE=a,b takes only some of them (local checks)
const file = path.join(ROOT, 'tools', 'shots', N + '.mjs');
let shots = [], taken = [];
const fileOf = s => s.file || s.name + '.png';
if (fs.existsSync(file)) {
  const d = (await import(pathToFileURL(file))).default, only = process.env.SCENE ? process.env.SCENE.split(',') : null;
  const scenes = (d.scenes || [d]).filter(c => !only || only.includes(c.id)), all = scenes.flatMap(c => c.shots), queue = [...scenes];
  const run = c => new Promise(done => {
    const steps = [...(c.start || [])];
    for (const s of c.shots) steps.push(...s.steps.map(x => x.replace('{file}', path.join(OUT, fileOf(s)))), ...(s.file ? [] : ['shot:' + path.join(OUT, fileOf(s))]));   // a shot with a file (a sound sample) makes it by its own steps: 'audio:{file}=…'
    spawn('node', [path.join(ROOT, 'tools', 'shot.mjs'), ...steps], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, W: String(c.w || 1180), H: String(c.h || 820), DPR: String(c.dpr || process.env.DPR || 1) } }).on('exit', done);
  });
  const worker = async () => { while (queue.length) await run(queue.shift()); };
  await Promise.all(Array.from({ length: Math.min(+(process.env.POOL || 2), scenes.length) }, worker));
  taken = all.filter(s => fs.existsSync(path.join(OUT, fileOf(s))));
  if (taken.length < all.length) console.log('missing shots:', all.filter(s => !taken.includes(s)).map(s => s.name).join(', '));
  shots = only ? (d.scenes || [d]).flatMap(c => c.shots) : taken;   // a partial retake: the texts still list every picture of the build
}
const url = s => `https://github.com/${REPO}/releases/download/${TAG}/${fileOf(s)}`;
const gallery = shots.map(s => `**${s.title}**\n\n${s.file ? `🎧 [${s.file}](${url(s)})` : `![${s.title}](${url(s)})`}\n`).join('\n');

// 2. the release: notes in both languages, then the pictures
const n = NOTES[N], list = a => (a || []).map(t => '- ' + t).join('\n');
const body = (n ? `${list(n.en)}\n\n---\n\n${list(n.ru)}\n` : '') + (gallery ? `\n## Screenshots\n\n${gallery}` : '');
const notes = path.join(OUT, 'notes.md'); fs.writeFileSync(notes, body || TAG);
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
console.log(TAG, 'release:', shots.length, 'screenshots');
