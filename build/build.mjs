// Builds the single-file bundle: the game code (minified, deflated, Base91), with catalog item descriptions and compressed language packs.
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

export const ascii = s => s.replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));

// GLSL template minifier: strips // and /* */ comments (including dead ${...} inside comments) and collapses whitespace
// while keeping #version 300 es and # directives on their own lines.
function minGlsl(s) {
  const isVer = s.startsWith('#version 300 es');
  s = s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '');
  const lines = s.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  let out = '';
  for (const l of lines) {
    if (l.startsWith('#')) out = (out && !out.endsWith('\n') ? out + '\n' : out) + l + '\n';
    else { if (out && !/[\n;{}]/.test(out[out.length - 1])) out += ' '; out += l; }
  }
  return isVer && !out.startsWith('#version 300 es\n') ? out.replace(/^#version 300 es\s*/, '#version 300 es\n') : out;
}
function minifyShaders(src) {
  const n = src.length; let i = 0, last = '', out = '', p0 = 0;
  const skipStr = q => { for (i++; i < n && src[i] !== q; i++) if (src[i] === '\\') i++; i++; };
  const readExpr = () => {
    let d = 1; const s0 = i;
    while (i < n && d > 0) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
      if (c === '\'' || c === '"') { skipStr(c); continue; }
      if (c === '`') { i++; while (i < n && src[i] !== '`') { if (src[i] === '\\') i += 2; else if (src[i] === '$' && src[i + 1] === '{') { i += 2; readExpr(); } else i++; } i++; continue; }
      if (c === '{') d++; else if (c === '}') { if (--d === 0) { const e = src.slice(s0, i); i++; return e; } }
      i++;
    }
    return src.slice(s0, i);
  };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === '\'' || c === '"') { skipStr(c); last = 'x'; continue; }
    if (c === '`') {
      const t0 = i, pre = src.slice(Math.max(0, t0 - 80), t0);
      const isGlsl = src.startsWith('`#version 300 es', t0) || /\b(?:FOG|HZ|GLOW|NEON|WIND|WX|SHADE)_GLSL\s*=(?:[^{`]*return\s*)?$/.test(pre);
      if (isGlsl) {
        out += src.slice(p0, t0); i++;
        let raw = ''; const exprs = [];
        while (i < n && src[i] !== '`') {
          if (src[i] === '$' && src[i + 1] === '{') { i += 2; const e = readExpr(); raw += `\x00${exprs.length}\x00`; exprs.push(e); }
          else if (src[i] === '\\') { raw += src[i] + src[i + 1]; i += 2; }
          else raw += src[i++];
        }
        i++; p0 = i;
        out += '`' + minGlsl(raw).replace(/\x00(\d+)\x00/g, (_, k) => '${' + exprs[+k] + '}') + '`';
        last = 'x'; continue;
      }
      i++;
      while (i < n && src[i] !== '`') {
        if (src[i] === '\\') i += 2;
        else if (src[i] === '$' && src[i + 1] === '{') { i += 2; readExpr(); }
        else i++;
      }
      i++; last = 'x'; continue;
    }
    if (c === '/') {
      if (!last || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || last === 'k') {
        for (i++; i < n && src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') { for (i++; i < n && src[i] !== ']'; i++) if (src[i] === '\\') i++; } }
        i++; last = 'x'; continue;
      }
      i++; last = c; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < n && /[\w$]/.test(src[j])) j++;
      const id = src.slice(i, j); i = j;
      last = /^(return|typeof|case|in|of|do|else|void|delete|throw|new|yield|await)$/.test(id) ? 'k' : 'x'; continue;
    }
    if (!/\s/.test(c)) last = /[\d)\]]/.test(c) ? 'x' : c;
    i++;
  }
  return out + src.slice(p0);
}

// Rewrites Cyrillic slot labels in build/items/*.mjs to trI(idx), and drops redundant Russian/English item name literals
// (item() assigns the exact indexed trI(ITEM_NI[k]) name to every registered definition).
function rewriteItemSrc(src, slotIdxOf, enSet) {
  const n = src.length; let i = 0, out = '', p0 = 0;
  const readStr = q => {
    let j = i + 1, v = '';
    for (; j < n && src[j] !== q; j++) { if (src[j] === '\\') { const c = src[++j]; v += c === 'n' ? '\n' : c; } else v += src[j]; }
    return { end: j + 1, v };
  };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === '\'' || c === '"') {
      const s = readStr(c);
      if (/[\u0400-\u04ff]/.test(s.v)) {
        const si = slotIdxOf(s.v);
        out += src.slice(p0, i) + (si != null ? `trI(${si})` : "''");
        p0 = i = s.end;
        let k = i; while (k < n && /[ \t]/.test(src[k])) k++;
        if (src[k] === ',') {
          let k2 = k + 1; while (k2 < n && /[ \t]/.test(src[k2])) k2++;
          if (src[k2] === '\'' || src[k2] === '"') {
            const s2 = (() => { let j = k2 + 1, v = ''; for (; j < n && src[j] !== src[k2]; j++) { if (src[j] === '\\') v += src[++j]; else v += src[j]; } return { end: j + 1, v }; })();
            if (enSet.has(s2.v)) { out += ',0'; p0 = i = s2.end; }
          }
        }
        continue;
      }
      const pre = src.slice(Math.max(0, i - 16), i);
      if (/(?:^|[,{])\s*en\s*:\s*$/.test(pre) && enSet.has(s.v)) {
        out += src.slice(p0, i) + '0';
        p0 = i = s.end; continue;
      }
      i = s.end; continue;
    }
    i++;
  }
  return out + src.slice(p0);
}

const { NOTES } = await import('./notes.mjs');
const buildN = process.env.BUILD_N != null ? +process.env.BUILD_N : Math.max(0, ...Object.keys(NOTES).map(Number));
const notes = Object.keys(NOTES).map(Number).filter(n => !buildN || n <= buildN).sort((a, b) => b - a).slice(0, 6).map(n => [n, NOTES[n].ru, NOTES[n].en]);
if (buildN && !NOTES[buildN]) console.warn(`⚠️ no release notes for version ${buildN}: add an entry to build/notes.mjs`);
const t0 = Date.now();
const stamp = +(process.env.BUILD_T || t0);

// ---------- catalog items ----------
const dsl = await import(pathToFileURL(path.join(ROOT, 'build/dsl.mjs')));
const itemDir = path.join(ROOT, 'build/items');
const itemFiles = fs.readdirSync(itemDir).filter(f => f.endsWith('.mjs')).sort();
const itemMods = {};
// NO MODEL IS DRAWN IN A FRAME THAT CAN WAIT FOR IT (docs/ARCHITECTURE.md): every file of descriptions stays in the bundle of the
// workers, so a worker can draw and mesh any model of the catalog (Bake, 60_lib.js). What a drawing costs does not follow from the box
// of the model (a crane truck of one million cells costs as much as a hall of fifteen), so no size picks the files.
for (const f of itemFiles) Object.assign(itemMods, await import(pathToFileURL(path.join(itemDir, f))));
const resources = dsl.finalize();

// ---------- languages ----------
const lang = await import('./lang.mjs');
const langCheck = await lang.check(resources);
{
  const lines = lang.report(langCheck);
  if (lines.length) { console.error('🌐 ' + lines.join('\n')); if (!process.env.LANG_WARN) process.exit(1); }
}
const pairs = await lang.collectPairs(resources, langCheck.keys);
const { packLangs, B91, b91enc } = await import('./pack.mjs');
const packDicts = { ru: pairs.list.map(e => e.ru), ...Object.fromEntries(lang.PACK_IDS.map(l => [l, lang.readPack(l)])) };
const langz = packLangs(pairs.list.map(e => e.en), packDicts, CACHE, buildN);

function itemsJs() {
  const { ITEM_EN, SLOT_EN } = dsl.tables, allDefs = dsl.allDefs(), shared = [];
  const itemNi = allDefs.map(d => {
    const k = pairs.idx(d.meta.name, d.meta.en || ITEM_EN[d.id] || d.meta.name);
    if (k == null) throw new Error('missing pair index for item ' + d.id);
    return k;
  });
  const enSet = new Set(allDefs.map(d => d.meta.en || ITEM_EN[d.id]).filter(Boolean));
  const slotIdxOf = ru => SLOT_EN[ru] ? pairs.idx(ru, SLOT_EN[ru]) : null;
  const shipBlocks = [], blocks = [], bigBlocks = [];
  for (const f of itemFiles) {
    let src = fs.readFileSync(path.join(itemDir, f), 'utf8').replace(/^import [^\n]*\n/gm, '').replace(/^export const (\w+) =/gm, (m, n) => { shared.push(n); return n + ' ='; });
    if (/^\s*(import|export)\b/m.test(src)) throw new Error(`build/items/${f}: only "import … from" lines and "export const name =" are understood`);
    src = rewriteItemSrc(src, slotIdxOf, enSet);
    // a file of descriptions runs once, where the workers run too: there `item` only notes what it is given (ITEM_WK), and the page
    // hands the notes on to the catalog at the file's own place, so the order of the catalog is the order of the files
    if (f === '72_ships.mjs') shipBlocks.push(`// ${f}\n{\n${src}}\n`);
    else { const k = bigBlocks.length; bigBlocks.push(`// ${f}\n{\nITEM_WF=${k};\n${src}}\n`); blocks.push(`// ${f} (above)\nfor(const d of ITEM_WK[${k}]||[])item(d.id,d.meta,d.fn);\n`); }
  }
  const wkData = ['AIRC', 'PLANE', 'TRAIN', 'BUS', 'TRUCK', 'TRACTOR_TOOL', 'FOODS', 'CAR', 'PPL']
    .filter(k => itemMods[k] !== undefined && typeof itemMods[k] === 'object')
    .map(k => `${k}=${JSON.stringify(itemMods[k])};`).join('');
  return {
    pre: `${shared.length ? 'let ' + shared.join(',') + ';\n' : ''}${wkData}\n${shipBlocks.join('')}let ITEM_WF=0,item=(id,meta,fn)=>{(ITEM_WK[ITEM_WF]||(ITEM_WK[ITEM_WF]=[])).push({id,meta,fn});};const ITEM_WK=[];\n${bigBlocks.join('')}`,
    skipped: `ITEM_EN={};SLOT_EN={};ITEM_DEFS=[];const ITEM_NI=[${itemNi.join(',')}];item=(id,meta,fn)=>{meta.name=trI(ITEM_NI[ITEM_DEFS.length]);delete meta.en;ITEM_DEFS.push({id,meta,fn});};\n${blocks.join('')}`,
  };
}

function rewriteGameFile(src, f) {
  const hits = lang.scanTr(src, f);
  if (hits.length) {
    let out = '', p = 0;
    for (const h of hits) {
      const k = pairs.idx(h.ru, h.en);
      if (k == null) throw new Error(`${f}:${h.line}: missing pair index for tr(${JSON.stringify(h.ru)}, ${JSON.stringify(h.en)})`);
      out += src.slice(p, h.at) + 'trI(' + k;
      p = h.end;
    }
    src = out + src.slice(p);
  }
  if (f === '08_mats.js') {
    src = src.replace(/\[(\d+),\s*('[^']+')\s*,\s*'([^']+)'\s*,\s*'([^']+)'\]/g, (m, id, em, ru, en) => {
      const k = pairs.idx(ru, en); return k == null ? m : `[${id},${em},trI(${k})]`;
    });
  }
  return minifyShaders(src);
}

// ---------- game ----------
const gameDir = path.join(SRC, 'game');
const files = fs.readdirSync(gameDir).filter(f => f.endsWith('.js')).sort();
const { WK_KEEP, WK_EXT, WK_OPEN, WK_CLOSE, stripWorkerSrc } = await import('./worker.mjs');
const encWasm = f => fs.existsSync(f) && process.env.CORE !== '0' ? b91enc(fs.readFileSync(f)) : '';
const coreB91 = encWasm(path.join(ROOT, 'wasm/homy_core.wasm'));
const flowB91 = encWasm(path.join(ROOT, 'wasm/homy_flow.wasm'));
const fallB91 = encWasm(path.join(ROOT, 'wasm/homy_fall.wasm'));
const lightB91 = encWasm(path.join(ROOT, 'wasm/homy_light.wasm'));
const head = `(()=>{'use strict';\nconst BUILD=typeof self!=='undefined'&&self.BUILD||{n:${buildN},t:${stamp}};\nconst NOTES=${JSON.stringify(notes)};\nconst CORE_B64=${JSON.stringify(coreB91)};\nconst FLOW_B64=${JSON.stringify(flowB91)};\nconst FALL_B64=${JSON.stringify(fallB91)};\nconst LIGHT_B64=${JSON.stringify(lightB91)};\n`;
let body = '', inSkip = false;
const setSkip = want => { if (want === inSkip) return; body += want ? WK_OPEN : WK_CLOSE; inSkip = want; };
for (const f of files) {
  setSkip(!WK_KEEP.has(f));
  const raw = fs.readFileSync(path.join(gameDir, f), 'utf8');
  body += `\n// ---- ${f} ----\n` + rewriteGameFile(raw, f) + '\n';
  if (f === '59_dsl.js') { const it = itemsJs(); setSkip(false); body += '\n// ---- build/items-data ----\n' + it.pre; setSkip(true); body += '\n// ---- build/items ----\n' + it.skipped + '\n'; }
}
setSkip(false);
const plain = head + body + '\n})();';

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
const js = process.env.MINIFY === '0' ? plain : ascii(head + await minify(body) + '\n})();');
if (/<\/script/i.test(js)) throw new Error('game js contains closing script tag');

// syntax check (both full bundle and stripped worker slice)
const wkJs = stripWorkerSrc(js);
fs.writeFileSync(path.join(CACHE, 'game.js'), plain);
fs.writeFileSync(path.join(CACHE, 'game.min.js'), js);
fs.writeFileSync(path.join(CACHE, 'game.wk.min.js'), wkJs);
for (const f of ['game.js', 'game.min.js', 'game.wk.min.js']) execFileSync(process.execPath, ['--check', path.join(CACHE, f)], { stdio: 'inherit' });
try {
  for (const f of ['game.min.js', 'game.wk.min.js']) execFileSync(process.execPath, ['-e', 'globalThis.self=globalThis; require(process.argv[1]); process.exit(0)', path.join(CACHE, f)], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000 });
}
catch (e) { console.error('the game does not load inside a worker (page-less run failed):\n' + String(e.stderr || e).slice(0, 1500)); process.exit(1); }

const rawCss = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
const css = process.env.MINIFY === '0' ? rawCss : rawCss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replace(/\s*([{};])\s*/g, '$1').replace(/:\s+/g, ':').replace(/,\s+/g, ',').replace(/;}/g, '}');
const tpl = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
// (a clone without Git LFS holds a text of three lines in place of each picture: such a build went out from 722 to 741 without an icon)
const iconPng = fs.readFileSync(path.join(ROOT, 'assets/icon-32.png'));
if (iconPng.readUInt32BE(0) !== 0x89504e47) { console.error('assets/icon-32.png is no picture but a pointer of Git LFS: run git lfs pull --include "assets/icon-32.png"'); process.exit(1); }
const icon = iconPng.toString('base64');
const buildJs = `const BUILD=${JSON.stringify({ n: buildN, t: stamp })};self.BUILD=BUILD;`;

// Split language packs: wasm + k + ru up front (#dz-langz) for instant boot, the other 25 languages at the tail (#dz-langz-more)
const Z = langz.LANGZ, zCore = { wasm: Z.wasm, k: Z.k, ru: Z.ru }, zMore = {};
for (const k of Object.keys(Z)) if (!(k in zCore)) zMore[k] = Z[k];
const coreLangJson = JSON.stringify(zCore), moreLangJson = JSON.stringify(zMore);
if (/<\/script/i.test(coreLangJson) || /<\/script/i.test(moreLangJson)) throw new Error('language packs contain a closing script tag');
const coreLangTag = `<script id="dz-langz" type="application/octet-stream">${coreLangJson}</script>`;
const moreLangTag = `<script id="dz-langz-more" type="application/octet-stream">${moreLangJson}</script>`;

const compact = process.env.PLAIN_BUNDLE !== '1' && process.env.COMPACT !== '0';
let gameBlock;
if (compact) {
  const def = zlib.deflateRawSync(Buffer.from(js, 'utf8'), { level: 9 });
  const b91 = b91enc(def);
  const bootloader = `(async()=>{const A=${JSON.stringify(B91)},d=document.getElementById('homy_blob').textContent,t=new Int16Array(128).fill(-1);for(let i=0;i<91;i++)t[A.charCodeAt(i)]=i;const u=new Uint8Array(d.length);let o=0,v=-1,b=0,k=0;for(let i=0;i<d.length;i++){const c=d.charCodeAt(i),x=c<128?t[c]:-1;if(x<0)continue;if(v<0)v=x;else{v+=x*91;b|=v<<k;k+=(v&8191)>88?13:14;do{u[o++]=b&255;b>>=8;k-=8;}while(k>7);v=-1;}}if(v>-1)u[o++]=(b|(v<<k))&255;const s=new DecompressionStream('deflate-raw'),w=s.writable.getWriter();w.write(u.subarray(0,o));w.close();const c=await new Response(s.readable).text();self.SELF_SRC='self.BUILD='+JSON.stringify(BUILD)+';'+c;const sc=document.createElement('script');sc.textContent=c;document.body.appendChild(sc);})();`;
  gameBlock = `${coreLangTag}\n<script id="homy_blob" type="application/octet-stream">${b91}</script>\n<script id="homy_boot">${bootloader}</script>`;
} else {
  gameBlock = `${coreLangTag}\n<script>${js}</script>`;
}

const html = tpl.split('/*ICON*/').join(icon).split('/*BUILD*/').join(buildJs).split('/*CSS*/').join(css).split('/*GAME*/').join(gameBlock).split('/*LANGZ*/').join(moreLangTag);
fs.writeFileSync(path.join(ROOT, 'index.html'), html);

// Service worker core hash (hc): matches sw.js core(t)
const CORE_RE = /<script(?:\s+id="(?:homy_(?:blob|boot)|dz-langz[^"]*)"[^>]*)?>([\s\S]*?)<\/script>/g;
const coreText = [...html.matchAll(CORE_RE)].map(m => m[1] + '\n').join('');
fs.writeFileSync(path.join(ROOT, 'version.json'), JSON.stringify({ n: buildN, t: stamp, kb: Math.round(zlib.gzipSync(html).length / 1024), h: crypto.createHash('sha256').update(html).digest('hex'), hc: crypto.createHash('sha256').update(coreText).digest('hex'), len: Buffer.byteLength(html), items: resources.length, notes }));
fs.writeFileSync(path.join(ROOT, '.nojekyll'), '');

const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`build #${buildN}: game ${kb(Buffer.byteLength(plain))} → ${kb(Buffer.byteLength(js))} (worker ${kb(Buffer.byteLength(wkJs))}), ${resources.length} items, ${Object.keys(packDicts).length} language packs ${kb(langz.bytes)}, bundle ${kb(Buffer.byteLength(html))} (gzip ~${kb(zlib.gzipSync(html, { level: 9 }).length)}) in ${Date.now() - t0} ms`);
