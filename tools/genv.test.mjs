// The generator version floor (src/game/75_seed.js GFLOOR, docs/ARCHITECTURE.md "Generator version floor"): node tools/genv.test.mjs
// Old generator rules are not kept for ever. When GFLOOR is raised, every gate at or below it is collapsed to the current rule and the old
// branch is deleted. This test reads the code without running it and fails on what a collapse left behind:
//   1. a version constant (NAME_GW / _GH / _GL / _HGW = n) at or below the floor of its layer: its gate is always open now
//   2. a comparison of a generator number with a literal at or below the floor ((opt.gw | 0) >= 12, T.gw < 30, (P.gh | 0) >= 8 …)
//   3. a version constant that is used but defined nowhere (a gate half removed: a ReferenceError only when that code runs)
//   4. a comment that still tells of a number at or below the floor ("worlds since GENV.gw 15", "lots since gl 3")
//   5. a tool or test (tools/) that builds a world with a number below the floor (gw: 46, GW || 23): it would run rules that are gone; pin
//      the current numbers (tools/genv.mjs) instead
// and checks the seed side of it: numbers past 63 (the high rows of Seed.F), Seed.old / Seed.lift / Seed.liftCode.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const src = Object.fromEntries(files.map(f => [f, fs.readFileSync(dir + f, 'utf8')]));
const { Seed, GENV, GFLOOR } = new Function(src['75_seed.js'] + '; return { Seed, GENV, GFLOOR };')();
const bad = [], at = (f, i) => f + ':' + (src[f].slice(0, i).split('\n').length);
const layer = s => /gh|_GH$/i.test(s) ? 'gh' : /gl|_GL$/i.test(s) ? 'gl' : 'gw';

assert.ok(GFLOOR.gh <= GENV.gh && GFLOOR.gl <= GENV.gl && GFLOOR.gw <= GENV.gw, 'the floor is above the current numbers');

// 1 and 3: version constants
const defined = new Map(), used = new Map();
for (const f of files) {
  const s = src[f];
  for (const m of s.matchAll(/\b([A-Z][A-Z0-9_]*_(?:H?GW|GH|GL))\s*=\s*(\d+)/g)) defined.set(m[1], { v: +m[2], at: at(f, m.index) });
  for (const m of s.matchAll(/\b([A-Z][A-Z0-9_]*_(?:H?GW|GH|GL))\b/g)) if (!used.has(m[1])) used.set(m[1], at(f, m.index));
}
for (const [k, d] of defined) { const L = layer(k.replace(/^.*_/, '')); if (d.v <= GFLOOR[L]) bad.push(`${d.at}: ${k} = ${d.v} is at or below the floor (${L} ${GFLOOR[L]}): collapse its gates and remove it`); }
for (const [k, a] of used) if (!defined.has(k)) bad.push(`${a}: ${k} is used but defined nowhere`);

// 2: comparisons of a generator number with a literal (the number on the left, as the code writes it)
for (const f of files) {
  const s = src[f];
  const re = /(?:\b(gw|gh|gl)\s*\|\s*0\s*\)|\.(gw|gh|gl)\b)\s*(>=|<=|>|<)\s*(\d+)/g;
  for (const m of s.matchAll(re)) {
    const L = m[1] || m[2], n = +m[4]; if (n === 0 && (m[3] === '<' || m[3] === '>=')) continue;   // a sentinel (-1 = none: a sea mark K.gl), not a version
    // the right side of a comparison with the number on the right (n >= T.gw) is not a gate of this shape; a grid width (f.gw) is no version
    if (L === 'gw' && /\bf\.gw\b|\bu\.gw\b|\bm\.gw\b|inst\.gw/.test(s.slice(Math.max(0, m.index - 6), m.index + 4))) continue;
    if (n <= GFLOOR[L]) bad.push(`${at(f, m.index)}: "${m[0]}" compares ${L} with ${n}, at or below the floor (${GFLOOR[L]})`);
  }
}

// 4: comments that tell of a number at or below the floor
for (const f of files) {
  const s = src[f];
  for (const m of s.matchAll(/\b(?:since|before|from)\s+(?:GENV\.?\s*)?(gw|gh|gl)\s+(\d+)/gi)) if (+m[2] <= GFLOOR[m[1].toLowerCase()]) bad.push(`${at(f, m.index)}: the comment "${m[0]}" tells of a collapsed number (floor ${m[1]} ${GFLOOR[m[1].toLowerCase()]})`);
  if (f !== '75_seed.js') for (const m of s.matchAll(/GENV\.(gw|gh|gl)\s+(\d+)/g)) if (+m[2] <= GFLOOR[m[1]]) bad.push(`${at(f, m.index)}: the comment "${m[0]}" tells of a collapsed number`);
}

// 5: tools that pin a number below the floor (not the tests of the floor itself, which make old worlds on purpose)
{
  const tdir = path.join(path.dirname(fileURLToPath(import.meta.url))), own = new Set(['genv.test.mjs', 'regen.test.mjs', 'seed.test.mjs']);
  const tf = [...fs.readdirSync(tdir).filter(f => f.endsWith('.mjs') && !own.has(f)).map(f => path.join(tdir, f)), ...fs.readdirSync(path.join(tdir, 'gen')).filter(f => f.endsWith('.mjs')).map(f => path.join(tdir, 'gen', f))];
  for (const f of tf) {
    const s = fs.readFileSync(f, 'utf8'), rel = path.relative(path.join(tdir, '..'), f), ln = i => s.slice(0, i).split('\n').length;
    // (only where the line is about a world: options with a site, a biome or another generator number, a Terr or a Land; a gate's
    //  own gw, as in 79_pen.js, is not a generator version)
    const line = i => s.slice(s.lastIndexOf('\n', i) + 1, (s.indexOf('\n', i) + 1 || s.length + 1) - 1), world = /\bsite\b|\bbiome\b|\bg[whl]\s*:\s*\d+[^\n]*\bg[whl]\s*:|Terr\(|Land\(|\bopt\b/;
    for (const m of s.matchAll(/\bg([whl])\s*:\s*(\d+)\b/g)) if (+m[2] < GFLOOR['g' + m[1]] && world.test(line(m.index))) bad.push(`${rel}:${ln(m.index)}: "${m[0]}" builds with a number below the floor (g${m[1]} ${GFLOOR['g' + m[1]]})`);
    for (const m of s.matchAll(/process\.env\.GW\s*(?:\|\||=)\s*'?(\d+)/g)) if (+m[1] < GFLOOR.gw) bad.push(`${rel}:${ln(m.index)}: "${m[0]}" defaults to a gw below the floor (${GFLOOR.gw})`);
  }
}

if (bad.length) { console.error(bad.join('\n')); console.error(`genv: ${bad.length} version gates or traces below the floor`); process.exit(1); }

// the seed: generator numbers past 63 keep counting in the high rows, an old seed reads 0 there
{
  const base = Seed.dec(Seed.enc({ gw: 60, gh: 9, gl: 8 }, 77)).P;
  assert.equal(base.gw, 60); assert.ok(!('gwx' in base) && !('ghx' in base) && !('glx' in base), 'the high rows are folded into gh / gl / gw');
  for (const v of [0, 1, 59, 60, 61, 63, 64, 65, 127, 128, 1000, 4095]) {
    const P = { gw: v, gh: (v * 7) % 4096, gl: (v * 13) % 4096 }, r = Seed.dec(Seed.enc(P, 4242));
    assert.ok(r.ok && !r.newer, 'seed with gw ' + v); assert.equal(r.P.gw, v); assert.equal(r.P.gh, P.gh); assert.equal(r.P.gl, P.gl);
  }
  // a seed with numbers under 64 has nothing in the high rows: the same string as before they existed (cut tail)
  const s60 = Seed.enc({ gw: 60, gh: 9, gl: 8 }, 77), s64 = Seed.enc({ gw: 64, gh: 9, gl: 8 }, 77);
  assert.ok(s64.length > s60.length, 'gw 64 needs the high row');
}
// below the floor: old, lifted to the current numbers; at or above: kept
{
  const low = { gw: GFLOOR.gw - 1, gh: GFLOOR.gh, gl: 0 }, ok = { gw: GFLOOR.gw, gh: GFLOOR.gh, gl: GFLOOR.gl };
  assert.ok(Seed.old(low) && !Seed.old(ok) && Seed.old(null) && Seed.old({}), 'Seed.old');
  const L = Object.assign({}, low); assert.ok(Seed.lift(L)); assert.deepEqual([L.gw, L.gh, L.gl], [GENV.gw, GFLOOR.gh, GENV.gl]);
  const K = Object.assign({}, ok); assert.ok(!Seed.lift(K)); assert.deepEqual(K, ok);
  // a saved world holds only the number of its surroundings (Seed.SAVED): it is judged and lifted by that layer alone, a house number is never added to it
  const W = { gw: GFLOOR.gw, site: ['lake'] }, O = { gw: GFLOOR.gw - 1 };
  assert.ok(Seed.old(W) && !Seed.old(W, Seed.SAVED) && Seed.old(O, Seed.SAVED) && Seed.old(null, Seed.SAVED), 'Seed.old of a saved world');
  assert.ok(!Seed.lift(W, Seed.SAVED) && Seed.lift(O, Seed.SAVED)); assert.deepEqual(O, { gw: GENV.gw });
  const s = Seed.enc(Object.assign({ site: ['lake'], biome: 'snow' }, low), 99), t = Seed.liftCode(s), r = Seed.dec(t);
  assert.ok(t !== s && r.ok && r.seed === 99 && r.P.gw === GENV.gw && r.P.biome === 'snow' && r.P.site.join() === 'lake', 'Seed.liftCode keeps the rest of the seed');
  const s2 = Seed.enc(ok, 5); assert.equal(Seed.liftCode(s2), s2);
}
console.log(`genv: ok, floor gh ${GFLOOR.gh} gl ${GFLOOR.gl} gw ${GFLOOR.gw}, current gh ${GENV.gh} gl ${GENV.gl} gw ${GENV.gw}`);
