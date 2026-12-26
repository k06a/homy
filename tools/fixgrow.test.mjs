// The order the builders mend in (Fix.grow, src/game/79_fix.js; docs/ARCHITECTURE.md "What the world mends by itself"):
// node tools/fixgrow.test.mjs
// The rule: the builders build on from what still stands, never a block in the air. No browser: Fix.grow is run on lists of holes
// in a small world of this test. Fails when:
//  1. a block is set while none of its six neighbours stands (a block the damage left, or one set in an earlier round), in a wall with
//     a hole, a deck between two piers, a tower, a hollow house, random holes in a solid body;
//  2. a block is set beside or under the structure while a hole that rests on a standing block is open (a wall grows from its foot);
//  3. a deck between piers does not start at the piers, or a wall starts anywhere but in its lowest row;
//  4. a cell of the list is given twice or not at all, debris is cleared before the holes of its builder, or debris counts as a block
//     that holds;
//  5. holes nothing leads to are not counted (loose), or holes something leads to are;
//  6. the order of main before this rule (thirds along the long side, the lowest first) would pass the check of 1 on the deck
//     (the check must catch the defect it was written for);
//  7. a crater of 300 000 holes takes longer than 3 s;
//  8. the clock that writes the cells its builders are late with (Fix.work) writes one before the cell of another builder it builds on:
//     each builder is late by his own time (he waited for a way), so the shares are not at the same place (red on slow machines).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext(new Proxy({ Math, Object, Array, Number, JSON, Map, Set, console, clamp: (x, a, b) => x < a ? a : x > b ? b : x }, { has: () => true, get: (t, k) => k in t ? t[k] : k in globalThis ? globalThis[k] : stub }));
vm.runInContext(VM_FAST + fs.readFileSync(path.join(SRC, '79_fix.js'), 'utf8') + '\n;this.Fix = Fix; this.FIX = FIX;', ctx);
const { Fix, FIX } = ctx, bad = [], say = s => bad.push(s), K = (x, y, z) => x + ',' + y + ',' + z;
const NB = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];

// a list from cells [x, y, z, k] (k 1: a hole, 0: debris lying there)
const list = cells => { const L = new Int32Array(cells.length * 5); cells.forEach((c, i) => { L[i * 5] = c[0]; L[i * 5 + 1] = c[1]; L[i * 5 + 2] = c[2]; L[i * 5 + 3] = 7; L[i * 5 + 4] = c[3] == null ? 1 : c[3]; }); return L; };
const box = L => { const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < L.length; i += 5) { b[0] = Math.min(b[0], L[i]); b[1] = Math.max(b[1], L[i]); b[2] = Math.min(b[2], L[i + 2]); b[3] = Math.max(b[3], L[i + 2]); b[4] = Math.min(b[4], L[i + 1]); b[5] = Math.max(b[5], L[i + 1]); } return b; };
// the work played round by round: what is wrong with an order. holds(x, y, z): the blocks the damage left (outside the list)
function play(name, L, parts, holds, opt = {}) {
  const N = L.length / 5, at = new Map(), set = new Set(), seen = new Uint8Array(N), out = { air: 0, low: 0, first: [] }; for (let i = 0; i < N; i++) at.set(K(L[i * 5], L[i * 5 + 1], L[i * 5 + 2]), i);
  const stands = (x, y, z) => { const k = K(x, y, z); return at.has(k) ? set.has(k) : holds(x, y, z); };
  const rests = i => stands(L[i * 5], L[i * 5 + 1] - 1, L[i * 5 + 2]), touches = i => NB.some(d => stands(L[i * 5] + d[0], L[i * 5 + 1] + d[1], L[i * 5 + 2] + d[2]));
  const rounds = Math.max(...parts.map(q => q.length)), open = new Set(); for (let i = 0; i < N; i++) if (L[i * 5 + 4]) open.add(i);
  for (let r = 0; r < rounds; r++) {
    const now = parts.map(q => r < q.length ? q[r] : -1).filter(j => j >= 0);
    for (const j of now) { if (seen[j]++) say(`${name}: cell ${j} is given twice`); }
    const puts = now.filter(j => L[j * 5 + 4]);
    if (puts.some(j => !rests(j)) && !opt.loose) { let res = 0; for (const i of open) if (!puts.includes(i) && rests(i)) { res = 1; break; } if (res && puts.some(j => !rests(j))) out.low++; }
    for (const j of puts) { if (!touches(j)) out.air++; if (!out.first.length || r === 0) out.first.push(j); }
    for (const j of puts) { set.add(K(L[j * 5], L[j * 5 + 1], L[j * 5 + 2])); open.delete(j); }
    if (now.some(j => !L[j * 5 + 4]) && parts.some((q, b) => { const j = r < q.length ? q[r] : -1; return j >= 0 && !L[j * 5 + 4] && q.slice(r + 1).some(i => i >= 0 && L[i * 5 + 4]); })) say(`${name}: a builder clears debris before his holes are filled`);
  }
  for (let i = 0; i < N; i++) if (!seen[i] && !(opt.used && opt.used[i])) say(`${name}: cell ${i} is never given`);
  return out;
}
const grow = (L, holds, used) => Fix.grow(L, used || new Uint8Array(L.length / 5), box(L), holds);
// the order before this rule: the cells in thirds along the long side, each third from the lowest block up, along, then across
function old(L) {
  const N = L.length / 5, bb = box(L), ax = bb[1] - bb[0] >= bb[3] - bb[2] ? 0 : 2, ord = [...Array(N).keys()].sort((i, j) => L[i * 5 + ax] - L[j * 5 + ax]), per = Math.ceil(N / FIX.crew), parts = [];
  for (let b = 0; b < FIX.crew; b++) parts.push(ord.slice(b * per, (b + 1) * per).sort((i, j) => L[i * 5 + 1] - L[j * 5 + 1] || L[i * 5 + ax] - L[j * 5 + ax] || L[i * 5 + 2 - ax] - L[j * 5 + 2 - ax]));
  return parts;
}
const check = (name, L, holds, want = {}) => {
  const G = grow(L, holds, want.used), o = play(name, L, G.parts, holds, want);
  if (o.air !== (want.air || 0)) say(`${name}: ${o.air} blocks set in the air (none of the six neighbours stands), ${want.air || 0} expected`);
  if (o.low) say(`${name}: ${o.low} rounds set a block that rests on nothing while a hole that rests on a block was open`);
  if (G.loose !== (want.loose || 0)) say(`${name}: ${G.loose} beginnings nothing leads to, ${want.loose || 0} expected`);
  return { G, o };
};

// 1. a wall on the ground with a hole from its foot to its top
{
  const cells = []; for (let x = 5; x <= 15; x++) for (let y = 1; y <= 10; y++) cells.push([x, y, 0]);
  const L = list(cells), holds = (x, y, z) => y <= 0 || z === 0 && y <= 10 && x >= 0 && x <= 20, { G, o } = check('wall', L, holds);
  if (o.first.some(j => L[j * 5 + 1] !== 1)) say('wall: the first blocks are not in the lowest row');
  // every column is built from below: a block never before the one under it
  const when = new Map(); G.parts.forEach(q => q.forEach((j, r) => { if (j >= 0) when.set(K(L[j * 5], L[j * 5 + 1], L[j * 5 + 2]), r); }));
  for (const c of cells) if (c[1] > 1 && when.get(K(c[0], c[1], c[2])) <= when.get(K(c[0], c[1] - 1, c[2]))) { say(`wall: block ${c} is set before the one under it`); break; }
}
// 2. a deck between two piers over nothing: it grows from the piers towards the middle
{
  const cells = []; for (let x = 0; x <= 30; x++) for (let z = 0; z <= 5; z++) cells.push([x, 10, z]);
  const L = list(cells), holds = (x, y, z) => (x < 0 || x > 30) && y <= 10 && z >= 0 && z <= 5, { G, o } = check('deck', L, holds);
  if (o.first.some(j => L[j * 5] !== 0 && L[j * 5] !== 30)) say('deck: the first blocks are not at the piers');
  const po = play('deck, the order before', L, old(L), holds);
  if (!po.air) say('deck: the order before this rule passes the check (the check does not catch a block in the air)');
}
// 3. a tower on the ground, wholly gone: from its foot up, three builders, one column of rounds each
{
  const cells = []; for (let y = 1; y <= 40; y++) for (let x = 0; x < 2; x++) for (let z = 0; z < 2; z++) cells.push([x, y, z]);
  const L = list(cells), { G } = check('tower', L, (x, y, z) => y <= 0);
  const m = Math.max(...G.parts.map(q => q.length)); if (m < 40) say(`tower: 40 rows in ${m} rounds: a row was begun before the row under it stood`);
}
// 4. a hollow house (walls, a flat roof), wholly gone; and a lamp that hung under a roof which is not mended: nothing leads to it
{
  const cells = []; for (let x = 0; x <= 12; x++) for (let z = 0; z <= 9; z++) for (let y = 1; y <= 9; y++) if (x === 0 || x === 12 || z === 0 || z === 9 || y === 9) cells.push([x, y, z]);
  check('house', list(cells), (x, y, z) => y <= 0);
  const lamp = [[40, 20, 0], [40, 19, 0], [40, 18, 0]]; check('house and a lamp in the air', list(cells.concat(lamp)), (x, y, z) => y <= 0, { loose: 1, air: 1, loose1: 1 });
}
// 5. debris: it is no block that holds, it goes after the holes, the debris a hole takes back (used) is not cleared by itself
{
  const cells = [[0, 1, 0], [0, 2, 0], [0, 3, 0], [5, 1, 0, 0], [5, 2, 0, 0], [6, 1, 0, 0], [9, 5, 0], [9, 4, 0, 0]], L = list(cells), used = new Uint8Array(cells.length); used[5] = 1;
  const G = grow(L, (x, y, z) => y <= 0, used), o = play('debris', L, G.parts, (x, y, z) => y <= 0, { used, loose: 1 });
  if (G.loose !== 1 || o.air !== 1) say(`debris: a hole over lying debris counts as held (loose ${G.loose}, in the air ${o.air}; 1 and 1 expected)`);
  if (G.n !== 7) say(`debris: ${G.n} cells of work, 7 expected (four holes and three pieces of debris nobody needs)`);
  if (G.parts.some(q => q.includes(5))) say('debris: the piece a hole takes back is in a share');
}
// 6. random holes in a solid body, random bodies on the ground: every hole touches something that stands
{
  let s = 12345; const R = () => (s = Math.imul(s, 1103515245) + 12345 >>> 0) / 4294967296;
  for (let t = 0; t < 300; t++) {
    const cells = [], W = 3 + (R() * 14 | 0), H = 2 + (R() * 12 | 0), D = 1 + (R() * 10 | 0), p = .15 + R() * .85, ground = R() < .5;
    for (let x = 0; x < W; x++) for (let y = 1; y <= H; y++) for (let z = 0; z < D; z++) if (R() < p) cells.push([x, y, z, R() < .1 ? 0 : 1]);
    if (!cells.some(c => c[3])) continue;
    const L = list(cells), holds = ground ? (x, y, z) => y <= 0 : (x, y, z) => x >= 0 && x < W && y >= 0 && y <= H + 1 && z >= 0 && z < D || y <= 0;
    const G = grow(L, holds), o = play('random ' + t, L, G.parts, holds, { loose: 1 });
    if (o.air !== G.loose + G.edges) { say(`random ${t} (${W}×${H}×${D}): ${o.air} blocks touch no face of a standing block, ${G.loose} beginnings nothing leads to and ${G.edges} from an edge`); break; }
    if (!ground && G.loose + G.edges) { say(`random ${t}: ${G.loose + G.edges} beginnings nothing leads to inside a solid body`); break; }
  }
}
// 7. a crater: a ball of holes in the ground
{
  const R = 42, cells = []; for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) if (x * x + y * y + z * z <= R * R) cells.push([x, y + 100, z]);
  const L = list(cells), t0 = Date.now(), G = grow(L, (x, y, z) => y <= 100), ms = Date.now() - t0;
  if (ms > 3000) say(`crater: ${cells.length} holes ordered in ${ms} ms (3000 at most)`);
  if (G.loose) say(`crater: ${G.loose} beginnings nothing leads to`);
  const m = Math.max(...G.parts.map(q => q.length)), n = G.parts.reduce((c, q) => c + q.filter(j => j >= 0).length, 0);
  if (n !== cells.length) say(`crater: ${n} of ${cells.length} holes given`);
  if (m > cells.length / FIX.crew * 1.1 + 50) say(`crater: ${m} rounds for ${cells.length} holes: the builders wait where they could work`);
  console.log(`crater: ${cells.length} holes in ${ms} ms, ${m} rounds`);
}
// 8. the clock behind three builders who each lost another time
{
  let s = 777; const R = () => (s = Math.imul(s, 1103515245) + 12345 >>> 0) / 4294967296; let air = 0, want = 0, n = 0, left = 0, runs = 0;
  for (let t = 0; t < 60; t++) {
    const cells = [], W = 6 + (R() * 20 | 0), H = 3 + (R() * 10 | 0), D = 1 + (R() * 4 | 0); for (let x = 0; x < W; x++) for (let y = 1; y <= H; y++) for (let z = 0; z < D; z++) if (R() < .9) cells.push([x, y, z, 1]);
    const L = list(cells), G = grow(L, (x, y, z) => y <= 0), set = new Set(), N = L.length / 5, m = Math.max(...G.parts.map(q => q.length)), r = m / 200;
    const J = { L, src: new Int32Array(N).fill(-1), r: r / 30, m, parts: G.parts.map(q => ({ q, i: 0 })) }, V = { ph: 2, job: J, crew: t % 5 ? G.parts.map(() => ({ lag: R() * 40 })) : null };
    const own = { one: Fix.one, held: Fix.held }, touches = (x, y, z) => NB.some(d => y + d[1] <= 0 || set.has(K(x + d[0], y + d[1], z + d[2])));
    Fix.held = touches; Fix.one = (v, j) => { const x = L[j * 5], y = L[j * 5 + 1], z = L[j * 5 + 2]; if (!touches(x, y, z)) air++; set.add(K(x, y, z)); n++; return true; };
    ctx.LOCK = { HZ: 30 }; ctx.Net = { det: 0 }; ctx.Save = { touch() {} };
    for (let k = 0; k < 400; k++) { if (t % 5 === 0 && k < 100) { for (const P of J.parts) P.i = 0; } else for (const P of J.parts) P.i = Math.min(P.q.length, Math.floor(k * r)); if (k > 330) V.ph = 3; Fix.work(V, V.crew ? 1 : 0); }
    Object.assign(Fix, own); want += G.loose + G.edges; left += N - set.size; runs++;
  }
  if (air > want) say(`the clock behind late builders: ${air} of ${n} blocks set in the air (${want} beginnings nothing leads to)`);
  if (left) say(`the clock behind late builders: ${left} cells never written`);
  console.log(`the clock behind late builders: ${n} blocks of ${runs} walls, ${air} in the air, ${want} beginnings nothing leads to`);
}
if (bad.length) { console.error('FAIL\n' + bad.join('\n')); process.exit(1); }
console.log('fixgrow.test: ok');
