// The cost of reading the code (docs/ARCHITECTURE.md "The cost of reading"): node tools/read.test.mjs
// A change to one thing must not need a whole file read: the map (tools/api.mjs) gives the contract of a module (the head of its file,
// its members with the comment over each, who uses it) and the text of one member by its name. This test keeps the map true and the
// units of reading small:
//  1. the map reads a file the way it is written: a made-up file gives the declarations, members, lines and comments it should;
//  2. every file of src/game starts with a head comment (what it is, what it keeps), and every member
//     the map names lies inside its declaration, after the one before it;
//  3. docs/ARCHITECTURE.md is cut into sections the map finds by a word, so a rule is read by its lines;
//  4. the ratchet (tools/rules/ratchet.json), which may only go down:
//     read.files  files over 100 KB,
//     read.units  members (or declarations without members) over 16 KB: what must be read whole to change one thing,
//     read.lines  lines over 400 characters.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SRC, files, file, scan, find, text, rules } from './api.mjs';

const bad = [], say = s => bad.push(s);

// ---- 1. a made-up file ----
{
  const S = scan([
    '// ---------- the head ----------',
    '// what it keeps',
    'const K = { a: 1, b: 2 };',
    '',
    '// the thing',
    '// more about it',
    'const Thing = {',
    '  n: 0,',
    '  // adds one',
    '  // (twice when asked)',
    '  add(x, twice) {',
    '    if (twice) { x++; }',
    '    return x + 1;',
    '  },',
    '  get size() { return this.n; },   // how many',
    '',
    '  async *walk(a) {',
    '    for (const v of a) yield v;',
    '  },',
    '};',
    '',
    '// a helper',
    'function help(a) {',
    '  return a;',
    '}',
    'class Box {',
    '  static make() { return new Box(); }',
    '  #hid() { return 1; }',
    '}',
  ].join('\n'));
  const eq = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) say(`the map of a made-up file: ${what} is ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  eq('the head', S.head.length, 2);
  eq('the declarations', S.tops.map(T => [T.kind, T.name, T.line, T.end]), [['const', 'K', 3, 3], ['const', 'Thing', 7, 20], ['function', 'help', 23, 25], ['class', 'Box', 26, 29]]);
  eq('the comment over a declaration', [S.tops[1].note, S.tops[2].note, S.tops[3].note], ['the thing', 'a helper', '']);
  eq('the members', S.tops[1].mem.map(M => [M.name, M.top, M.line, M.end]), [['n', 8, 8, 8], ['add', 9, 11, 14], ['size', 15, 15, 15], ['walk', 17, 17, 19]]);
  eq('the comment over a member', S.tops[1].mem.map(M => M.note), ['', 'adds one', '', '']);
  eq('the members of a class', S.tops[3].mem.map(M => [M.name, M.line, M.end]), [['make', 27, 27], ['#hid', 28, 28]]);
  eq('a statement is not a member', S.tops[2].mem.length, 0);
}

// ---- 2. every file of the game ----
const now = { 'read.files': 0, 'read.units': 0, 'read.lines': 0 }, where = { 'read.files': [], 'read.units': [], 'read.lines': [] };
const FILE = 100 * 1024, UNIT = 16 * 1024, LINE = 400;
for (const f of files()) {
  const F = file(f), size = fs.statSync(path.join(SRC, f)).size;
  if (!F.head.length) say(`${f} does not start with a head comment: say in its first lines what it is and what it keeps`);
  if (size > FILE) { now['read.files']++; where['read.files'].push(`${f} ${size >> 10} KB`); }
  F.L.forEach((l, i) => { if (l.length > LINE) { now['read.lines']++; where['read.lines'].push(`${f}:${i + 1} ${l.length}`); } });
  const bytes = (a, b) => Buffer.byteLength(F.L.slice(a - 1, b).join('\n'));
  let pe = F.head.length;
  for (const T of F.tops) {
    if (!(T.line > pe && T.end >= T.line && T.end <= F.L.length)) say(`${f}: ${T.name} at ${T.line}-${T.end} does not follow the declaration before it (ends at ${pe})`);
    pe = T.end;
    let pm = T.line;
    for (const M of T.mem) {
      if (!(M.top > pm && M.line >= M.top && M.end >= M.line && M.end <= T.end)) say(`${f}: ${T.name}.${M.name} at ${M.top}-${M.end} is not inside ${T.name} (${T.line}-${T.end}) after the member before it (ends at ${pm})`);
      pm = M.end;
      if (bytes(M.line, M.end) > UNIT) { now['read.units']++; where['read.units'].push(`${f} ${T.name}.${M.name} ${bytes(M.line, M.end) >> 10} KB`); }
    }
    if (!T.mem.length && bytes(T.line, T.end) > UNIT) { now['read.units']++; where['read.units'].push(`${f} ${T.name} ${bytes(T.line, T.end) >> 10} KB`); }
  }
}
// a name the whole game knows is found, and one member of it comes out as its own text
{
  const h = find('Ground');
  if (h.length !== 1) say(`the map finds ${h.length} declarations of Ground, not 1`);
  else {
    const M = h[0].T.mem.find(m => m.name === 'at');
    if (!M) say('the map does not see Ground.at');
    else if (!/^\s*\d+ {2} {2}at\(/m.test(text(h[0].f, M.line, M.end))) say('the text of Ground.at does not start with its own line');
  }
}

// ---- 3. the rules by sections ----
{
  const all = rules(), md = fs.readFileSync(path.join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8').split('\n').length;
  if (all.length < 20) say(`docs/ARCHITECTURE.md has ${all.length} sections for the map: its rules are found by "## " and "### " titles`);
  for (let k = 1; k < all.length; k++) if (all[k].line !== all[k - 1].end + 1) say(`the sections of docs/ARCHITECTURE.md do not follow each other at line ${all[k].line}`);
  if (all.length && all[all.length - 1].end !== md) say('the last section of docs/ARCHITECTURE.md does not end with the document');
  const mine = rules('tools/api.mjs');
  if (!mine.some(s => /The cost of reading/.test(s.title))) say('docs/ARCHITECTURE.md "The cost of reading" is not found by the word tools/api.mjs');
  if (mine.length > all.length / 4) say(`a word that one rule names is found in ${mine.length} sections of ${all.length}`);
}

// ---- 4. the ratchet ----
const RF = path.join(ROOT, 'tools/rules/ratchet.json'), R = JSON.parse(fs.readFileSync(RF, 'utf8'));
const lower = [];
for (const k of Object.keys(now)) {
  if (R[k] == null) { say(`tools/rules/ratchet.json has no '${k}': add it (${now[k]})`); continue; }
  if (now[k] > R[k]) say(`${k} went up: ${now[k]} > ${R[k]}. ${k === 'read.files' ? 'A file grew past 100 KB: move a part of it with its own contract into a file of its own' : k === 'read.units' ? 'A member grew past 16 KB: cut it into named steps, each of which reads on its own' : 'A line grew past 400 characters: break it'}.\n    ${process.argv.includes('--list') ? where[k].join('\n    ') : 'node tools/read.test.mjs --list prints them all'}`);
  else if (now[k] < R[k]) lower.push(`${k} ${R[k]} → ${now[k]}`);
}
if (process.argv.includes('--list')) for (const k of Object.keys(now)) console.log(`${k} ${now[k]}:\n  ${where[k].join('\n  ')}`);
if (lower.length) console.log(`the ratchet can go down, lower it in tools/rules/ratchet.json: ${lower.join(', ')}`);

if (bad.length) { console.error(`read.test: ${bad.length} failed\n  ` + bad.join('\n  ')); process.exit(1); }
console.log(`read.test ok: ${files().length} files in the map; over 100 KB ${now['read.files']}, members over 16 KB ${now['read.units']}, lines over 400 ${now['read.lines']}`);
