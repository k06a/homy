// Builds the single-file bundle: the game at the start of the file, the resources (Zopfli) after it.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const CACHE = path.join(ROOT, '.cache');
fs.mkdirSync(CACHE, { recursive: true });

const buildN = +(process.env.BUILD_N || 0);
// release notes: the last six go into the bundle (for "What's new") and into version.json (for the update card)
const { NOTES } = await import('./notes.mjs');
const notes = Object.keys(NOTES).map(Number).filter(n => !buildN || n <= buildN).sort((a, b) => b - a).slice(0, 6).map(n => [n, NOTES[n].ru, NOTES[n].en]);
if (buildN && !NOTES[buildN]) console.warn(`⚠️ no release notes for version ${buildN}: add an entry to build/notes.mjs`);
const t0 = Date.now();

// ---------- resources ----------
function zopfli(buf) {
  const h = crypto.createHash('sha1').update(buf).digest('hex');
  const cf = path.join(CACHE, h + '.deflate');
  if (fs.existsSync(cf)) return fs.readFileSync(cf);
  const tmp = path.join(CACHE, h + '.bin');
  fs.writeFileSync(tmp, buf);
  execFileSync('zopfli', ['--deflate', '--i' + (process.env.ZOPFLI_ITER || 25), tmp]);
  fs.renameSync(tmp + '.deflate', cf);
  fs.unlinkSync(tmp);
  return fs.readFileSync(cf);
}

let resources = [];
const dslPath = path.join(ROOT, 'build/dsl.mjs');
if (fs.existsSync(dslPath)) {
  const dsl = await import(pathToFileURL(dslPath));
  const dir = path.join(ROOT, 'build/items');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mjs')).sort()) {
    await import(pathToFileURL(path.join(dir, f)));
  }
  resources = dsl.finalize();
}

// every text of the game must exist in all 27 languages (see build/lang.mjs); LANG_WARN=1 turns the failure into a warning for a local try
{
  const lang = await import('./lang.mjs'), r = await lang.check(resources), lines = lang.report(r);
  if (lines.length) { console.error('🌐 ' + lines.join('\n')); if (!process.env.LANG_WARN) process.exit(1); }
}

let rawTotal = 0, zTotal = 0;
const manifest = [];
const resTags = [];
resources.forEach((r, i) => {
  const z = zopfli(r.bytes);
  const back = zlib.inflateRawSync(z);
  if (Buffer.compare(back, r.bytes) !== 0) throw new Error('zopfli roundtrip failed: ' + r.id);
  rawTotal += r.bytes.length; zTotal += z.length;
  const b64 = z.toString('base64');
  manifest.push([r.id, r.meta.name, r.meta.cat, r.meta.emoji || '', b64.length, r.meta.en]);
  resTags.push(`<script>L(${i},"${b64}")</script>`);
});
resTags.push('<script>L(-1)</script>');

// ---------- game ----------
const gameDir = path.join(SRC, 'game');
const files = fs.readdirSync(gameDir).filter(f => f.endsWith('.js')).sort();
let js = `(()=>{'use strict';\nconst BUILD=${JSON.stringify({ n: buildN, t: t0 })};\nconst NOTES=${JSON.stringify(notes)};\nconst MANIFEST=${JSON.stringify(manifest)};\n`;
for (const f of files) js += `\n// ---- ${f} ----\n` + fs.readFileSync(path.join(gameDir, f), 'utf8') + '\n';
js += '\n})();';
if (/<\/script/i.test(js)) throw new Error('game js contains closing script tag');

// syntax check
fs.writeFileSync(path.join(CACHE, 'game.js'), js);
execFileSync(process.execPath, ['--check', path.join(CACHE, 'game.js')], { stdio: 'inherit' });

const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const icon = fs.readFileSync(path.join(ROOT, 'assets/icon-32.png')).toString('base64');
html = html.split('/*ICON*/').join(icon).split('/*CSS*/').join(css).split('/*GAME*/').join(js).split('<!--RES-->').join(resTags.join('\n'));

fs.writeFileSync(path.join(ROOT, 'index.html'), html);
fs.writeFileSync(path.join(ROOT, 'version.json'), JSON.stringify({ n: buildN, t: t0, kb: Math.round(zlib.gzipSync(html).length / 1024), items: resources.length, notes }));
fs.writeFileSync(path.join(ROOT, '.nojekyll'), '');

const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`build #${buildN}: game ${kb(js.length)}, resources ${resources.length} items ${kb(rawTotal)} → zopfli ${kb(zTotal)}, bundle ${kb(html.length)} (gzip ~${kb(zlib.gzipSync(html).length)}) in ${Date.now() - t0} ms`);
