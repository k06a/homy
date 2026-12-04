// The languages of the game. Russian and English are written in the code as tr('ру', 'en'); every other language is a file
// i18n/<id>.json: { "English text": "translation" }. This module finds every text of the game and checks that each
// language file has each of them: the build fails when one is missing, so a new text cannot ship untranslated.
//
//   node build/lang.mjs                 the check alone (exit code 1 when something is missing or broken)
//   node build/lang.mjs --missing       { lang: [English texts without a translation] } as JSON, to translate and merge
//   node build/lang.mjs --merge f.json  merges { lang: { "English": "translation" } } into the language files
//   node build/lang.mjs --prune         drops translations of texts the game no longer has
//
// The texts come from: tr('…', '…') calls in src/game/*.js (both must be plain string literals: the texts are found
// without running the game), the material labels (MAT_UI) and the names of the catalog items and of their parts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SLOT_EN } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LANG_DIR = path.join(ROOT, 'i18n');
// the same 27 languages as in k06a/pickit (en and ru live in the code)
export const LANG_IDS = ['en', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'pt', 'ru', 'uk', 'be', 'id', 'ur', 'de', 'ja', 'mr', 'te', 'tr', 'ta', 'vi', 'ko', 'fa', 'it', 'sw', 'pa', 'th', 'fil'];
export const PACK_IDS = LANG_IDS.filter(l => l !== 'en' && l !== 'ru');

// ---- tr('…', '…') calls of a source file: [{ ru, en, line }] ----
// A small JavaScript reader: it only has to tell code from strings, comments, templates and regular expressions.
export function scanTr(src, file = '') {
  const out = [], n = src.length;
  let i = 0, line = 1, last = '';            // last — the last meaningful character of the code (to tell a regexp from a division)
  const tpl = [];                            // open template literals: the depth of { } inside the current ${ … }
  const fail = m => { throw new Error(`${file}:${line}: ${m}`); };
  const str = q => {                         // a quoted string from i (at the opening quote) → its value
    let j = i + 1, v = '';
    for (; j < n && src[j] !== q; j++) {
      if (src[j] === '\\') { const c = src[++j]; if (c === 'n') v += '\n'; else if (c === 'u' || c === 'x') fail('write the character itself instead of an escape'); else v += c; }
      else { if (src[j] === '\n') { if (q !== '`') fail('a string runs over the end of the line'); line++; } if (q === '`' && src[j] === '$' && src[j + 1] === '{') return null; v += src[j]; }
    }
    i = j + 1; return v;
  };
  const ws = () => { while (i < n && /\s/.test(src[i])) { if (src[i] === '\n') line++; i++; } };
  const skipStr = q => { for (i++; i < n && src[i] !== q; i++) { if (src[i] === '\\') i++; else if (src[i] === '\n') line++; } i++; };
  const template = () => {                   // from just after ` or after the } that closes ${ … }
    for (; i < n; i++) {
      const c = src[i];
      if (c === '\\') i++; else if (c === '\n') line++; else if (c === '`') { i++; return; } else if (c === '$' && src[i + 1] === '{') { i += 2; tpl.push(0); return; }
    }
  };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); for (let k = i; k < e; k++) if (src[k] === '\n') line++; i = e + 2; continue; }
    if (c === '\'' || c === '"') { skipStr(c); last = 'x'; continue; }
    if (c === '`') { i++; template(); last = 'x'; continue; }
    if (c === '{' && tpl.length) { tpl[tpl.length - 1]++; i++; last = c; continue; }
    if (c === '}' && tpl.length) { if (tpl[tpl.length - 1]-- === 0) { tpl.pop(); i++; template(); last = 'x'; continue; } i++; last = c; continue; }
    if (c === '/') {                         // a regular expression unless it follows a value
      if (!last || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || last === 'k') { for (i++; i < n && src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') { for (i++; i < n && src[i] !== ']'; i++) if (src[i] === '\\') i++; } } i++; last = 'x'; continue; }
      i++; last = c; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < n && /[\w$]/.test(src[j])) j++;
      const id = src.slice(i, j), idAt = i, dot = last === '.'; i = j;
      if (id === 'tr' && !dot) {
        ws();
        if (src[i] === '(') {
          const l0 = line; i++; ws();
          const q1 = src[i]; if (q1 !== '\'' && q1 !== '"' && q1 !== '`') fail('tr() needs two plain string literals: tr(\'ру\', \'en\', …arguments). Put changing parts into {0}, {1}');
          const ru = str(q1); if (ru == null) fail('tr() text must not hold ${…}: use {0} and pass the value as an argument');
          ws(); if (src[i] !== ',') fail('tr() needs the English text as its second argument'); i++; ws();
          const q2 = src[i]; if (q2 !== '\'' && q2 !== '"' && q2 !== '`') fail('tr() needs two plain string literals: tr(\'ру\', \'en\', …arguments)');
          const en = str(q2); if (en == null) fail('tr() text must not hold ${…}: use {0} and pass the value as an argument');
          out.push({ ru, en, line: l0, at: idAt, end: i }); last = 'x'; continue;
        }
      }
      last = /^(return|typeof|case|in|of|do|else|void|delete|throw|new|yield|await)$/.test(id) ? 'k' : 'x'; continue;
    }
    if (!/\s/.test(c)) last = /[\d)\]]/.test(c) ? 'x' : c;
    i++;
  }
  return out;
}

async function metaResources() {
  const dsl = await import(pathToFileURL(path.join(ROOT, 'build/dsl.mjs')));
  const idir = path.join(ROOT, 'build/items');
  for (const f of fs.readdirSync(idir).filter(f => f.endsWith('.mjs')).sort()) await import(pathToFileURL(path.join(idir, f)));
  return dsl.allDefs().slice().sort((a, b) => dsl.ITEM_CATS.indexOf(a.meta.cat) - dsl.ITEM_CATS.indexOf(b.meta.cat)).map(d => ({
    id: d.id,
    meta: { ...d.meta, en: d.meta.en || dsl.tables.ITEM_EN[d.id] || d.id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) },
  }));
}

// ---- every text of the game: Map(English → { ru, where }) ----
export async function collect(resources) {
  const keys = new Map(), errs = [];
  const add = (en, ru, where) => {
    if (typeof en !== 'string' || !en) return;
    if (/[<>]/.test(en + ru)) errs.push(`${where}: no HTML inside a text ("${en.slice(0, 40)}"): join the parts in the code`);
    if (!keys.has(en)) keys.set(en, { ru, where });
  };
  const dir = path.join(ROOT, 'src/game');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) {
    try { for (const t of scanTr(fs.readFileSync(path.join(dir, f), 'utf8'), f)) add(t.en, t.ru, f + ':' + t.line); } catch (e) { errs.push(e.message); }
  }
  const MAT_UI = new Function(fs.readFileSync(path.join(dir, '08_mats.js'), 'utf8') + '; return MAT_UI;')();
  for (const u of MAT_UI) add(u[3], u[2], 'material');
  if (!resources) resources = await metaResources();
  for (const r of resources) {
    add(r.meta.en || r.meta.name, r.meta.name, 'item ' + r.id);
    for (const s of r.meta.slots || []) if (s[3] !== 0) add(SLOT_EN[s[0]] || s[0], s[0], 'part of ' + r.id);   // the parts the editor shows
  }
  return { keys, errs };
}

// Ordered (en, ru) rows for CM packing: every key of collect() first, then any extra Russian wording sharing an English key.
export async function collectPairs(resources, keys) {
  if (!resources) resources = await metaResources();
  if (!keys) ({ keys } = await collect(resources));
  const list = [], map = new Map();
  const add = (ru, en) => {
    if (typeof en !== 'string' || !en) return -1;
    const p = ru + '\0' + en;
    if (map.has(p)) return map.get(p);
    const k = list.length; list.push({ en, ru }); map.set(p, k); return k;
  };
  for (const [en, v] of keys) add(v.ru, en);
  const dir = path.join(ROOT, 'src/game');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort())
    for (const t of scanTr(fs.readFileSync(path.join(dir, f), 'utf8'), f)) add(t.ru, t.en);
  const MAT_UI = new Function(fs.readFileSync(path.join(dir, '08_mats.js'), 'utf8') + '; return MAT_UI;')();
  for (const u of MAT_UI) add(u[2], u[3]);
  for (const r of resources) {
    add(r.meta.name, r.meta.en || r.meta.name);
    for (const s of r.meta.slots || []) if (s[3] !== 0) add(s[0], SLOT_EN[s[0]] || s[0]);
  }
  return { list, map, idx: (ru, en) => map.get(ru + '\0' + en) };
}

const args = t => new Set((t.match(/\{(\d)/g) || []).map(x => x[1]));
export function readPack(l) { const f = path.join(LANG_DIR, l + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; }
export function writePack(l, d, keys) {
  const o = {}; for (const k of keys ? keys.keys() : Object.keys(d)) if (d[k] != null) o[k] = d[k];
  if (keys) for (const k in d) if (!(k in o)) o[k] = d[k];
  fs.mkdirSync(LANG_DIR, { recursive: true });
  fs.writeFileSync(path.join(LANG_DIR, l + '.json'), '{\n' + Object.keys(o).map(k => JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n') + '\n}\n');
}

// ---- the check: { errs, missing: { lang: [en] }, stale: { lang: [en] } } ----
export async function check(resources) {
  const { keys, errs } = await collect(resources), missing = {}, stale = {};
  for (const l of PACK_IDS) {
    let d; try { d = readPack(l); } catch (e) { errs.push(`i18n/${l}.json: ${e.message}`); continue; }
    const m = [], s = [];
    for (const [en, k] of keys) {
      const t = d[en];
      if (typeof t !== 'string' || !t.trim() && en.trim()) { m.push(en); continue; }
      const have = new Set([...args(en), ...args(k.ru)]);
      for (const a of args(t)) if (!have.has(a)) errs.push(`i18n/${l}.json: "${en}" → "${t}" uses {${a}}, which the text does not have`);
      if (/[<>⁡-⁤]/.test(t)) errs.push(`i18n/${l}.json: "${en}": no HTML or control characters in a translation`);
    }
    for (const k in d) if (!keys.has(k)) s.push(k);
    if (m.length) missing[l] = m; if (s.length) stale[l] = s;
  }
  return { keys, errs, missing, stale };
}

export function report(r) {
  const lines = r.errs.slice();
  const ls = Object.keys(r.missing);
  if (ls.length) {
    const all = new Set(); for (const l of ls) for (const k of r.missing[l]) all.add(k);
    lines.push(`${all.size} text(s) have no translation in: ${ls.map(l => `${l} (${r.missing[l].length})`).join(', ')}`);
    for (const k of [...all].slice(0, 12)) lines.push(`   "${k}"  ← ${r.keys.get(k).where}`);
    if (all.size > 12) lines.push(`   … and ${all.size - 12} more`);
    lines.push('Every text needs all 27 languages: run `node build/lang.mjs --missing`, translate, then `node build/lang.mjs --merge <file>`.');
  }
  return lines;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  if (a[0] === '--merge') {
    const add = JSON.parse(fs.readFileSync(a[1], 'utf8')), { keys } = await collect();
    for (const l in add) { if (!PACK_IDS.includes(l)) { console.error('unknown language: ' + l); continue; } writePack(l, Object.assign(readPack(l), add[l]), keys); }
  }
  const r = await check();
  if (a[0] === '--prune') { for (const l in r.stale) { const d = readPack(l); for (const k of r.stale[l]) delete d[k]; writePack(l, d, r.keys); } console.log('pruned: ' + (Object.keys(r.stale).map(l => `${l} ${r.stale[l].length}`).join(', ') || 'nothing')); }
  else if (a[0] === '--missing') console.log(JSON.stringify(r.missing, null, 1));
  else {
    const lines = report(r);
    for (const l in r.stale) console.warn(`i18n/${l}.json: ${r.stale[l].length} translation(s) of texts the game no longer has (node build/lang.mjs --prune)`);
    if (lines.length) { console.error(lines.join('\n')); process.exit(1); }
    console.log(`OK: ${r.keys.size} texts × ${LANG_IDS.length} languages`);
  }
}
