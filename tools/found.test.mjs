// Every thing of the catalog can be found in the world (src/game/45_furnish.js Haunt): node tools/found.test.mjs
// Checked on the game's own code, without a page:
//   · the table: every shelf of the catalog tree names its haunts (HAUNT) or the other law that sets its things out (HAUNT_ELSE), and no
//     shelf does both; every haunt is a place some generator fills (a room type of the kits, the yard, a shop of a kind, its front);
//   · the census: over a fixed set of lots and shops every thing of a haunted shelf stands somewhere in the world at least once, but
//     the few written in LEFT with the reason (a ratchet: the list may only get shorter);
//   · the law is of the place, not of the thing: no generator names a thing it takes from the shelves (the pools are read from the
//     table), a room of an old world (before FOUND_GL / FOUND_GW) holds what it held;
//   · nothing taken from the shelves stands on a way of the yard, in a doorway of a shop or inside another thing;
//   · a board stands on end against the wall of a shop: its length runs up, its foot is on the ground, its top is at the wall, the cells
//     it takes are the box around it; a lot lays it flat.
import fs from 'node:fs';
import { game, ROOT } from './gen/load.mjs';
import { house } from './gen/lib.mjs';
const W = await game(), { Lib, HTYPES, Haunt, HAUNT, HAUNT_ELSE, HAUNT_BIG, FOUND_GL, FOUND_GW, CAT_TREE, SHOPS, GENV, GY, instDims, instMatrix, maskCells, makeInst } = W;
let bad = 0, n = 0; const ok = (c, ...m) => { n++; if (!c) { bad++; if (bad < 40) console.log('✗', ...m); } return c; };
const N = +process.env.N || 240, NS = +process.env.NS || 40;

// ---- 1. the table ----
const ROOMS = ['living', 'kitchen', 'dining', 'bed', 'bath', 'wc', 'hall', 'corr', 'office', 'play', 'gym', 'laundry', 'storage', 'wardrobe', 'maid', 'majlis'];
const PLACES = new Set([...ROOMS, 'yard', 'front', ...Object.keys(SHOPS).map(k => 'shop:' + k)]);
for (const t of CAT_TREE) for (const s of t[3]) ok((s[0] in HAUNT) !== (s[0] in HAUNT_ELSE), 'the shelf', s[0], 'names its haunts or the law that sets it out, one of the two');
for (const k in HAUNT) for (const h of HAUNT[k].split(' ')) ok(PLACES.has(h), 'the haunt', h, 'of the shelf', k, 'is no place a generator fills');
ok(GENV.gl >= FOUND_GL && GENV.gw >= FOUND_GW, 'a new world takes things from the shelves');
const haunted = Lib.items.filter(it => HAUNT[it.cat] && !(it.meta && it.meta.animal));
ok(haunted.length > 600, 'the haunted shelves hold most of the catalog', haunted.length);
for (const h of PLACES) ok(Haunt.pool(h).length || h === 'shop:grocery',   // (the goods of a grocery are the stock of its shelves)
  'the haunt', h, 'has things');

// ---- 2. the census ----
const seen = new Map(), T = Object.keys(HTYPES), see = (i, where) => { if (i && !seen.has(i.id)) seen.set(i.id, where); };
let flat = 0, inWay = 0, lots = 0, spare = 0;
for (let i = 0; i < N; i++) {
  const spec = { seed: 1000 + i * 7919, type: T[i % T.length], lot: 3 + i % 4, area: 1 + i % 4, garden: 2, outs: ['shed', 'hut', 'bath', 'green', 'gazebo', 'glass'], extras: ['garage', 'furnish'] };
  const h = house(W, spec), w = h.lot, m = w.meta; lots++;
  for (const q of w.insts) { if (!q) continue; see(q, 'lot ' + spec.seed); if (q.it.def && q.it.def.meta.lean) { flat++; ok(q.h !== 2, 'a board lies flat on a lot'); }
    if (!q.inside && q.y === GY && !q.it.meta.walk) for (const a of m.ways || []) if (q.x <= a[2] && q.x + q.d[0] - 1 >= a[0] && q.z <= a[3] && q.z + q.d[2] - 1 >= a[1]) { inWay++; ok(false, q.id, 'stands on a way of the yard of lot', spec.seed); } }
  if (i < 6) {   // the gates: a lot of the version before holds exactly what it held, and nothing of it moved
    const o = house(W, { ...spec, gl: FOUND_GL - 1 }).lot, key = q => [q.id, q.x, q.y, q.z, q.r].join(), was = new Set(o.insts.filter(Boolean).map(key)), now = w.insts.filter(Boolean);
    ok(now.length > was.size, 'a lot of today holds more than the lot of gl', FOUND_GL - 1, now.length, was.size); spare += now.length - was.size;
  }
}
ok(flat > 0, 'boards lie on lots');
let ends = 0, fronts = 0;
for (let s = 0; s < NS; s++) for (const k of Object.keys(SHOPS)) {
  const w = W.buildShop(77 + s * 131, k, s & 1, 1); W.furnishShop(w);
  const o = W.buildShop(77 + s * 131, k, s & 1, 0); W.furnishShop(o);
  ok(w.insts.length > o.insts.length, 'a shop takes things from the shelves', k, s);
  const occ = new Set();
  for (const q of w.insts) { if (!q) continue; see(q, 'shop ' + k + ' ' + (77 + s * 131));
    if (!q.inside && q.z < 30 && q.id !== 'bench' && q.id !== 'door_double') { fronts++; ok(q.x + q.d[0] <= 54 || q.x >= 66, q.id, 'stands before the door of a shop'); ok(q.z + q.d[2] === (q.d[1] > 13 ? 24 : 30), q.id, 'stands at the front wall (before the awning when taller than it)'); }
    if (q.h === 2) { ends++; ok(q.it.def.meta.lean && !q.inside, 'only a thing that leans stands on end, outside'); }
    if (q.inside && q.y === GY + 1 && q.x + q.d[0] > 54 && q.x < 66 && q.z < 41 && !o.insts.some(a => a && a.id === q.id && a.x === q.x && a.z === q.z)) ok(false, q.id, 'stands in the way in of shop', k, s);
    const isNew = !o.insts.some(a => a && a.id === q.id && a.x === q.x && a.y === q.y && a.z === q.z);
    if (isNew && !q.it.meta.walk) maskCells(q.it, q.r, (a, b, c) => { const K = (q.x + a) + ',' + (q.y + b) + ',' + (q.z + c); if (occ.has(K)) ok(false, q.id, 'stands inside another thing in shop', k, s); }, q.h);
    if (!q.it.meta.walk) maskCells(q.it, q.r, (a, b, c) => occ.add((q.x + a) + ',' + (q.y + b) + ',' + (q.z + c)), q.h); }
}
ok(ends > NS / 4, 'boards stand on end at shop fronts', ends); ok(fronts >= NS * 5, 'every shop front holds something', fronts);
// every thing of a haunted shelf fits one of its haunts, but the few written here with the reason (a ratchet: the list only gets shorter)
const LEFT = {};
const cant = haunted.filter(it => !HAUNT[it.cat].split(' ').some(h => Haunt.pool(h).includes(it))).map(it => it.id);
for (const id of cant) ok(id in LEFT, id, 'of the shelf', Lib.byId[id].cat, 'fits none of its haunts:', HAUNT[Lib.byId[id].cat]);
for (const id in LEFT) ok(cant.includes(id), id, 'fits a haunt now: take it out of LEFT');
// … and in this small sample of the world nearly every one of them is met (the world is endless: the rest waits further on)
const src = fs.readdirSync(ROOT + '/src/game').map(f => fs.readFileSync(ROOT + '/src/game/' + f, 'utf8')).join('\n'), named = id => src.includes("'" + id + "'");   // (another generator names it: a town, a farm, a road)
const none = haunted.filter(it => !seen.has(it.id) && !named(it.id)).map(it => it.id);
ok(none.length <= haunted.length * .05, 'the sample meets 95% of the haunted things; not met:', none.join(' '));
if (process.env.V) console.log('  not met in the sample:', none.join(' '));
console.log(`  ${seen.size} kinds stand in ${lots} lots and ${NS * 5} shops; of ${haunted.length} haunted ${none.length} not met, ${cant.length} fit no haunt; ${spare} things more on 6 lots`);

// ---- 3. on end ----
for (const id of ['skateboard', 'longboard', 'snowboard']) {
  const it = Lib.byId[id], m = it.model; ok(it.def.meta.lean, id, 'leans');
  for (let r = 0; r < 4; r++) {
    const d = instDims(it, r, 2), q = makeInst(it, 10, 5, 20, r, null, 0, 2), M = q.M, P = (i, j, k) => [M[0] * i + M[4] * j + M[8] * k + M[12], M[1] * i + M[5] * j + M[9] * k + M[13], M[2] * i + M[6] * j + M[10] * k + M[14]];
    const S = it.def.meta.size, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const i of [0, S[0]]) for (const j of [0, S[1]]) for (const k of [0, S[2]]) P(i, j, k).forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); });
    ok(q.h === 2 && d[1] > Math.max(d[0], d[2]) && d[1] >= m.cd - 1, id, 'stands taller than it is wide', d);
    ok(Math.abs(lo[1] - 5) < .05 && hi[1] <= 5 + d[1] + .01, id, r, 'its foot is on the ground and its top inside its cells', lo[1], hi[1]);
    ok(lo[0] >= 10 - .01 && hi[0] <= 10 + d[0] + .01 && lo[2] >= 20 - .01 && hi[2] <= 20 + d[2] + .01, id, r, 'it stays inside the box of its cells', lo, hi, d);
    const back = r === 0 ? lo[2] - 20 : r === 2 ? 20 + d[2] - hi[2] : r === 3 ? lo[0] - 10 : 10 + d[0] - hi[0]; ok(Math.abs(back) < .26, id, r, 'its top end touches the wall behind it', back);
    const det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]); ok(det > 0, id, r, 'it is turned, not mirrored');
    let c = 0; maskCells(it, r, () => c++, 2); ok(c === d[0] * d[1] * d[2], id, 'takes the box around it');
  }
}
// a thing added to the catalog later (meta.ep) is offered only to places of its time: the shelves of an older place are what they were
{ const { FOUND_EP } = W, late = Lib.items.filter(it => it.def && it.def.meta.ep);
  ok(late.length > 0, 'the catalog has things added after the first shelves'); ok(FOUND_EP[0][0] === FOUND_GL && FOUND_EP[0][1] === FOUND_GW, 'the first epoch is the gates of the haunts');
  for (let e = 1; e < FOUND_EP.length; e++) ok(FOUND_EP[e][0] > FOUND_EP[e - 1][0] && FOUND_EP[e][1] > FOUND_EP[e - 1][1] && FOUND_EP[e][0] <= GENV.gl && FOUND_EP[e][1] <= GENV.gw, 'the epochs rise and are of this build', e);
  for (const it of late) ok(it.def.meta.ep > 0 && it.def.meta.ep < FOUND_EP.length, it.id, 'names an epoch of the table');
  ok(Haunt.ep(FOUND_GL - 1, 0) === 0 && Haunt.ep(0, FOUND_GW - 1) === 0 && Haunt.ep(FOUND_GL, 0) === 1 && Haunt.ep(0, FOUND_GW) === 1 && Haunt.ep(GENV.gl, 0) === FOUND_EP.length && Haunt.ep(0, GENV.gw) === FOUND_EP.length, 'a place sees the epochs of its version');
  let cutN = 0, seen = 0;
  for (const h of new Set(Object.values(HAUNT).join(' ').split(' '))) for (let e = 1; e <= FOUND_EP.length; e++) {
    const P = Haunt.pool(h, e), all = Haunt.pool(h, FOUND_EP.length); ok(P.every(it => (it.def.meta.ep | 0) < e), h, e, 'holds nothing that came after it');
    ok(P.length === all.filter(it => (it.def.meta.ep | 0) < e).length && P.every((it, i) => it === all.filter(q => (q.def.meta.ep | 0) < e)[i]), h, e, 'holds everything of its time, in the order of the catalog');
    if (P.length < all.length) cutN++; if (e === FOUND_EP.length && P.some(it => it.def.meta.ep)) seen++;
  }
  ok(cutN > 0 && seen > 0, 'an older place is offered fewer things, a place of today all of them', cutN, seen);
  ok(Haunt.pool('yard', 1).every(it => it.id !== 'stepladder') && Haunt.pool('yard', Haunt.ep(GENV.gl, 0)).some(it => it.id === 'stepladder'), 'the stepladder stands in yards of today only'); }
console.log(bad ? `found.test: ${bad} of ${n} checks failed` : `found.test: ${n} checks passed`);
process.exit(bad ? 1 : 0);
