// GitHub release for a build: notes from build/notes.mjs plus the screenshots described in tools/shots/<build>.mjs.
// Screenshots are taken here, uploaded as release assets and shown in a comment of the pull request; they never go into git.
//   node tools/release.mjs            (in the "release" workflow; needs gh and GH_TOKEN)
//   DRY=1 BUILD=65 node tools/release.mjs   (local check: takes the screenshots into tmp/release/, prints the texts)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NOTES } from '../build/notes.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const N = +(process.env.BUILD || JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).n);
const DRY = !!process.env.DRY, TAG = 'v' + N, REPO = process.env.GITHUB_REPOSITORY || 'k06a/homy', SHA = process.env.GITHUB_SHA || '';
const OUT = path.join(ROOT, 'tmp', 'release'); fs.mkdirSync(OUT, { recursive: true });
const gh = (...a) => { if (DRY) { console.log('gh', a.join(' ').slice(0, 200)); return ''; } return execFileSync('gh', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); };
const tryGh = (...a) => { try { return gh(...a); } catch { return null; } };

// 1. screenshots: one browser session, the steps of all shots in a row
const file = path.join(ROOT, 'tools', 'shots', N + '.mjs');
let shots = [];
if (fs.existsSync(file)) {
  const d = (await import(pathToFileURL(file))).default, steps = [...(d.start || [])];
  for (const s of d.shots) steps.push(...s.steps, 'shot:' + path.join(OUT, s.name + '.png'));
  execFileSync('node', [path.join(ROOT, 'tools', 'shot.mjs'), ...steps], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, W: String(d.w || 1180), H: String(d.h || 820) } });
  shots = d.shots.filter(s => fs.existsSync(path.join(OUT, s.name + '.png')));
  if (shots.length < d.shots.length) console.log('missing shots:', d.shots.filter(s => !shots.includes(s)).map(s => s.name).join(', '));
}
const url = s => `https://github.com/${REPO}/releases/download/${TAG}/${s.name}.png`;
const gallery = shots.map(s => `**${s.title}**\n\n![${s.title}](${url(s)})\n`).join('\n');

// 2. the release: notes in both languages, then the pictures
const n = NOTES[N], list = a => (a || []).map(t => '- ' + t).join('\n');
const body = (n ? `${list(n.en)}\n\n---\n\n${list(n.ru)}\n` : '') + (gallery ? `\n## Screenshots\n\n${gallery}` : '');
const notes = path.join(OUT, 'notes.md'); fs.writeFileSync(notes, body || TAG);
if (tryGh('release', 'view', TAG, '--json', 'tagName') == null) gh('release', 'create', TAG, '--title', TAG, '--notes-file', notes, ...(SHA && !process.env.BUILD ? ['--target', SHA] : []));
if (shots.length) gh('release', 'upload', TAG, '--clobber', ...shots.map(s => path.join(OUT, s.name + '.png')));
gh('release', 'edit', TAG, '--notes-file', notes);

// 3. a comment with the pictures in the pull request this build came from
if (shots.length) {
  let pr = process.env.PR || '';
  if (!pr && SHA) pr = (tryGh('api', `repos/${REPO}/commits/${SHA}/pulls`, '--jq', '.[0].number') || '').trim();
  const c = path.join(OUT, 'comment.md');
  fs.writeFileSync(c, `### Screenshots of build ${TAG}\n\n${gallery}\nAll of them are assets of the [${TAG} release](https://github.com/${REPO}/releases/tag/${TAG}).\n`);
  if (pr) gh('pr', 'comment', pr, '--body-file', c); else console.log('no pull request found for', SHA);
}
console.log(TAG, 'release:', shots.length, 'screenshots');
