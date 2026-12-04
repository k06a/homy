// Builds the single-file bundle: the game code (minified), with the descriptions of the catalog items and all the language packs inside.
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
// BUILD_T: the build time to stamp (CI rebuilds with the committed one to check that index.html matches its sources)
const stamp = +(process.env.BUILD_T || t0);

// ---------- catalog items ----------
// The items are checked here (drawn by the same code the game has), but the bundle carries their descriptions, not the voxels.
const dsl = await import(pathToFileURL(path.join(ROOT, 'build/dsl.mjs')));
const itemDir = path.join(ROOT, 'build/items');
const itemFiles = fs.readdirSync(itemDir).filter(f => f.endsWith('.mjs')).sort();
for (const f of itemFiles) await import(pathToFileURL(path.join(itemDir, f)));
const resources = dsl.finalize();
// the item files as a part of the game: every file in its own block, what a file exports is visible to the files after it
function itemsJs() {
  const { ITEM_EN, SLOT_EN } = dsl.tables, shared = [];
  const blocks = itemFiles.map(f => {
    let src = fs.readFileSync(path.join(itemDir, f), 'utf8').replace(/^import [^\n]*\n/gm, '').replace(/^export const (\w+) =/gm, (m, n) => { shared.push(n); return n + ' ='; });
    if (/^\s*(import|export)\b/m.test(src)) throw new Error(`build/items/${f}: only "import … from" lines and "export const name =" are understood`);
    return `// ${f}\n{\n${src}}\n`;
  });
  return `ITEM_EN=${JSON.stringify(ITEM_EN)};\nSLOT_EN=${JSON.stringify(SLOT_EN)};\nITEM_DEFS=[];\nconst item=(id,meta,fn)=>{ITEM_DEFS.push({id,meta,fn});};\n${shared.length ? 'let ' + shared.join(',') + ';\n' : ''}${blocks.join('')}`;
}

// ---------- languages ----------
// every text of the game must exist in all 27 languages (see build/lang.mjs); LANG_WARN=1 turns the failure into a warning for a local try
const lang = await import('./lang.mjs');
const langCheck = await lang.check(resources);
{
  const lines = lang.report(langCheck);
  if (lines.length) { console.error('🌐 ' + lines.join('\n')); if (!process.env.LANG_WARN) process.exit(1); }
}
// all the packs go into the bundle (build/pack.mjs): only the texts the game has, in one order for every language
const { packLangs } = await import('./pack.mjs');
const langz = packLangs([...langCheck.keys.keys()], Object.fromEntries(lang.PACK_IDS.map(l => [l, lang.readPack(l)])), CACHE, buildN);

// ---------- game ----------
const gameDir = path.join(SRC, 'game');
const files = fs.readdirSync(gameDir).filter(f => f.endsWith('.js')).sort();
// the Rust core (wasm/, built by wasm/build.sh into wasm/homy_core.wasm): carried as base64, see src/game/09_core.js
const coreFile = path.join(ROOT, 'wasm/homy_core.wasm'), coreB64 = fs.existsSync(coreFile) && process.env.CORE !== '0' ? fs.readFileSync(coreFile).toString('base64') : '';
const flowFile = path.join(ROOT, 'wasm/homy_flow.wasm'), flowB64 = fs.existsSync(flowFile) && process.env.CORE !== '0' ? fs.readFileSync(flowFile).toString('base64') : '';
const fallFile = path.join(ROOT, 'wasm/homy_fall.wasm'), fallB64 = fs.existsSync(fallFile) && process.env.CORE !== '0' ? fs.readFileSync(fallFile).toString('base64') : '';
const lightFile = path.join(ROOT, 'wasm/homy_light.wasm'), lightB64 = fs.existsSync(lightFile) && process.env.CORE !== '0' ? fs.readFileSync(lightFile).toString('base64') : '';
const { WK_KEEP, WK_EXT, WK_OPEN, WK_CLOSE, stripWorkerSrc } = await import('./worker.mjs');
const head = `(()=>{'use strict';\nconst BUILD=${JSON.stringify({ n: buildN, t: stamp })};\nconst NOTES=${JSON.stringify(notes)};\nconst CORE_B64=${JSON.stringify(coreB64)};\nconst FLOW_B64=${JSON.stringify(flowB64)};\nconst FALL_B64=${JSON.stringify(fallB64)};\nconst LIGHT_B64=${JSON.stringify(lightB64)};\n`;
let body = '', inSkip = false;
const setSkip = want => { if (want === inSkip) return; body += want ? WK_OPEN : WK_CLOSE; inSkip = want; };
for (const f of files) {
  setSkip(!WK_KEEP.has(f));
  body += `\n// ---- ${f} ----\n` + fs.readFileSync(path.join(gameDir, f), 'utf8') + '\n';
  if (f === '59_dsl.js') { setSkip(true); body += '\n// ---- build/items ----\n' + itemsJs() + '\n'; }
}
setSkip(false);
const plain = head + body + '\n})();';

// minified: comments and spaces go, local names become short. Names the outside world uses stay: the properties (G.*, window.*)
// and the constants of the head, which is kept as it is (the update check of older builds reads "const BUILD={"n":…" from the file).
// MINIFY=0 leaves the code readable (to read an error on a device).
async function minify(code) {
  let terser; try { terser = await import('terser'); } catch (e) { throw new Error('the build needs terser: run "npm ci" in the repository first'); }
  const opt = { ecma: 2018, toplevel: true, compress: { passes: 2 }, mangle: { reserved: WK_EXT }, format: { comments: false } };
  const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/terser/package.json'), 'utf8')).version;
  const cf = path.join(CACHE, crypto.createHash('sha1').update(ver + JSON.stringify(opt) + code).digest('hex') + '.min.js');
  if (fs.existsSync(cf)) return fs.readFileSync(cf, 'utf8');
  const r = await terser.minify("'use strict';" + code, opt);
  const out = r.code.replace(/^"use strict";/, '');
  for (const n of ['BUILD', 'NOTES']) if (!new RegExp('\\b' + n + '\\b').test(out)) throw new Error('minified code lost ' + n);
  fs.writeFileSync(cf, out);
  return out;
}
// The game's script is written in ASCII alone: every other character becomes its \uXXXX escape (legal and the same value in a string,
// a template, a regular expression and a name). A browser keeps the text of a script for as long as the page lives, one byte a
// character while all of them are Latin-1 and two bytes a character otherwise, and every worker thread keeps a copy of its own: the 1.5%
// of Cyrillic and emoji in the code doubled 4 MB of text in the page and in each worker (measured in Chromium: 6.6 → 3.6 MB a thread;
// the file grows by 7 KB gzipped). tools/leak.test.mjs part `ascii` guards it.
export const ascii = s => s.replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
const js = process.env.MINIFY === '0' ? plain : ascii(head + await minify(body) + '\n})();');
if (/<\/script/i.test(js)) throw new Error('game js contains closing script tag');

// syntax check
fs.writeFileSync(path.join(CACHE, 'game.js'), plain);   // the readable code, to look up a place by a name
fs.writeFileSync(path.join(CACHE, 'game.min.js'), js);
fs.writeFileSync(path.join(CACHE, 'game.wk.min.js'), stripWorkerSrc(js));
for (const f of ['game.js', 'game.min.js', 'game.wk.min.js']) execFileSync(process.execPath, ['--check', path.join(CACHE, f)], { stdio: 'inherit' });
// The same code (and its stripped worker slice) must also load without a page: this is how LodPool worker threads start it.
try {
  for (const f of ['game.min.js', 'game.wk.min.js']) execFileSync(process.execPath, ['-e', 'globalThis.self=globalThis; require(process.argv[1]); process.exit(0)', path.join(CACHE, f)], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000 });
}
catch (e) { console.error('the game does not load inside a worker (page-less run of .cache/game.js failed):\n' + String(e.stderr || e).slice(0, 1500)); process.exit(1); }

const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const icon = fs.readFileSync(path.join(ROOT, 'assets/icon-32.png')).toString('base64');
// the language packs come last, in a script of their own: the game starts while they are still on the way
const langzJs = `self.HOMY_LANGZ=${JSON.stringify(langz.LANGZ)};`;
if (/<\/script/i.test(langzJs)) throw new Error('language packs contain a closing script tag');
let finalHtml = html.split('/*ICON*/').join(icon).split('/*CSS*/').join(css).split('/*LANGZ*/').join(langzJs).split('/*GAME*/').join(js);

if (process.env.COMPACT === '1') {
  const combined = js + '\n;' + langzJs;
  const gz = zlib.gzipSync(combined, { level: 9 });
  const A = "!#$%&'()*+,-./0123456789:;=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";
  let b = 0, n = 0, b91 = "";
  for (let i = 0; i < gz.length; i++) {
    b |= gz[i] << n; n += 8;
    if (n > 13) {
      let v = b & 8191;
      if (v > 88) { b >>= 13; n -= 13; }
      else { v = b & 16383; b >>= 14; n -= 14; }
      b91 += A[v % 91] + A[(v / 91) | 0];
    }
  }
  if (n) { b91 += A[b % 91]; if (n > 7 || b > 90) b91 += A[(b / 91) | 0]; }
  const bootloader = "(async()=>{const A=" + JSON.stringify(A) + ";const d=document.getElementById('homy_blob').textContent.trim();const t=new Int16Array(256).fill(-1);for(let i=0;i<91;i++)t[A.charCodeAt(i)]=i;const out=[];let v=-1,b=0,n=0;for(let i=0;i<d.length;i++){const c=t[d.charCodeAt(i)];if(c===-1)continue;if(v<0)v=c;else{v+=c*91;b|=v<<n;n+=(v&8191)>88?13:14;do{out.push(b&255);b>>=8;n-=8;}while(n>7);v=-1;}}if(v>-1)out.push((b|(v<<n))&255);const bytes=new Uint8Array(out);const s=new DecompressionStream('gzip');const w=s.writable.getWriter();w.write(bytes);w.close();const c=await new Response(s.readable).text();self.SELF_SRC=c;const sc=document.createElement('script');sc.textContent=c;document.body.appendChild(sc);})();";
  finalHtml = html.split('/*ICON*/').join(icon).split('/*CSS*/').join(css)
    .replace('<script>/*GAME*/</script>\n<script>/*LANGZ*/</script>',
             () => `<script id="homy_blob" type="text/plain">\n${b91}\n</script>\n<script id="homy_boot">${bootloader}</script>`);
}

html = finalHtml;
fs.writeFileSync(path.join(ROOT, 'index.html'), finalHtml);
// h: SHA-256 of index.html, the service worker (sw.js) keeps a downloaded update only when its bytes match; hc: SHA-256 of the
// game's own code (the text of every <script> without attributes, each followed by a newline: core() in sw.js), which still matches
// when an antivirus or a proxy put a script of its own into the page on the way; len: the size of index.html in bytes
fs.writeFileSync(path.join(ROOT, 'version.json'), JSON.stringify({ n: buildN, t: stamp, kb: Math.round(zlib.gzipSync(html).length / 1024), h: crypto.createHash('sha256').update(html).digest('hex'), hc: crypto.createHash('sha256').update([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1] + '\n').join('')).digest('hex'), len: Buffer.byteLength(html), items: resources.length, notes }));
fs.writeFileSync(path.join(ROOT, '.nojekyll'), '');

const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`build #${buildN}: game ${kb(Buffer.byteLength(plain))} → ${kb(Buffer.byteLength(js))}, ${resources.length} items, ${lang.PACK_IDS.length} language packs ${kb(langz.bytes)}, bundle ${kb(Buffer.byteLength(html))} (gzip ~${kb(zlib.gzipSync(html).length)}) in ${Date.now() - t0} ms`);
