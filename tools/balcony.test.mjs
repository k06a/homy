// Balconies, one law for every house (src/game/36_detail.js Detail.balcony): node tools/balcony.test.mjs [folder]
// Part 1, the houses on lots and the villas (buildHouse): every house type × 2 and 3 storeys × N seeds, before and since BALC_GH:
// the gate and determinism; with the law off no balcony at all; nothing hangs; a large balcony has a deck, head room, a guard
// BALC.rail high all round, and the walker who starts at the front door stands on it; small ones have no door.
// With a folder it draws houses with large balconies there (oblique PPM).
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
import { walkable, floatingWorld } from './gen/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, setTimeout: () => 0, clearTimeout: () => 0, requestAnimationFrame: () => 0, location: { search: '', hash: '', href: '' }, addEventListener: () => 0, Sea: stub, SEA_TX: stub, SEA_TX2: stub, Float32Array, Uint8Array, Uint16Array, Int32Array, Uint32Array, Int16Array, Int8Array, Float64Array, Map, Set, JSON, Object, Array, Date });
const code = ['00_util', '08_mats', '09_core', '10_vox', '30_world', '31_terrain', '31_terrlife', '32_land', '33_flora', '33_species', '36_detail', '40_house', '41_villa', '42_plan'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
vm.runInContext(VM_FAST + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES, GY, FH, MAT, HFIN_GH, CHAIN_GH, BALC_GH, BALC, DETAIL_ST, DETAIL_CUL, Detail };', ctx);
const { genPlan, buildHouse, HTYPES, GY, MAT, HFIN_GH, CHAIN_GH, BALC_GH, BALC, DETAIL_ST, DETAIL_CUL, Detail } = ctx.T; const rain0 = Detail.rain; let calls = 0; Detail.rain = function (o) { calls++; return rain0.call(this, o); };
const want = process.argv[2];
const draw = (w, name) => { const S = 3; for (const side of ['garden', 'street']) {
  const IW = w.sx * S, IH = Math.round(w.sz * S * .6) + w.sy * S + 8, img = Buffer.alloc(IW * IH * 3, 235);
  const px = (X, Y, r, g, b) => { if (X >= 0 && Y >= 0 && X < IW && Y < IH) { const o = (Y * IW + X) * 3; img[o] = r; img[o + 1] = g; img[o + 2] = b; } };
  for (let k = 0; k < w.sz; k++) { const z = side === 'garden' ? k : w.sz - 1 - k; for (let y = 0; y < w.sy; y++) for (let j = 0; j < w.sx; j++) {
    const x = side === 'garden' ? j : w.sx - 1 - j, b = w.get(x, y, z); if (!b) continue;
    const t = w.transp[b] ? .75 : 1, r = w.pr[b], g = w.pg[b], bl = w.pb[b], X0 = j * S, Y0 = Math.round(k * S * .6) + (w.sy - y) * S;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) px(X0 + dx, Y0 + dy, r * .72 * t, g * .72 * t, bl * .72 * t);
    for (let dy = 1; dy <= 2; dy++) for (let dx = 0; dx < S; dx++) px(X0 + dx, Y0 - dy, r * t, g * t, bl * t);
  } }
  fs.writeFileSync(path.join(want, `${name}-${side}.ppm`), Buffer.concat([Buffer.from(`P6 ${IW} ${IH} 255\n`), img]));
} };
const TYPES = Object.keys(HTYPES), AREAS = [120, 160, 240, 320];
let bad = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
const st = { n: 0, small: 0, large: 0, walked: 0, hang: 0, off: 0, seats: 0 }, by = {};
for (const type of TYPES) for (let floors = 2; floors <= 3; floors++) for (let i = 0; i < (+process.env.N || 6); i++) {
  const seed = 7000 + i * 17 + floors * 211, K = HTYPES[type];
  const P0 = { type, floors, beds: 1 + i % 5, baths: 1 + i % 3, area: AREAS[i % AREAS.length], size: 1, garage: i % 4 === 0 ? 1 : 0, garden: 2, lot: [0, 600, 1200, 2400][i % 4], pool: i % 3 ? 1 : 0, trees: i % 2, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', biome: ['meadow', 'snow', 'desert', 'tropic'][i & 3], wings: i % 3 ? 1 : 0, outs: [], gl: 9 };
  const id = `${type} F${floors} i${i} seed${seed}`, mk = gh => { const P = Object.assign({}, P0, { gh }); return buildHouse(genPlan(P, seed, i & 3), P); };
  const a = mk(BALC_GH - 1), b = mk(BALC_GH), c = mk(BALC_GH); st.n++;
  const s = by[type] || (by[type] = { n: 0, small: 0, large: 0 }); s.n++;
  // 1. the gate; the same seed, the same house
  assert(!a.meta.balc, id + ': balconies of the law before its gate'); assert(b.meta.balc, id + ': no record of balconies');
  assert(Buffer.from(b.blk.buffer).equals(Buffer.from(c.blk.buffer)), id + ': the same seed gives other balconies');
  const f = b.meta.balc, m = b.meta; st.small += f.small; st.large += f.large.length; s.small += f.small; s.large += f.large.length;
  // 0. one pass: with the law off no house has a balcony of any kind, and a type that never had one is the house before the gate
  if (i < 2) { const keep = Detail.balcony; Detail.balcony = () => null; const d = mk(BALC_GH); Detail.balcony = keep; st.off++;
    if (!K.balc && !K.bal && !K.vil) { let df = 0; for (let q = 0; q < a.blk.length && !df; q++) { const p = a.blk[q], r = d.blk[q]; if (!p !== !r || (p && (a.pm[p] !== d.pm[r] || a.pr[p] !== d.pr[r] || a.pg[p] !== d.pg[r] || a.pb[p] !== d.pb[r]))) { df = 1; say(`${id}: with Detail.balcony off a block differs from the house before the gate`); } } } }
  // 2. nothing hangs
  for (const q of floatingWorld(b, x => x && b.transp[x] !== 2, x => x && b.pm[x] === MAT.water)) { if (q.wet || [...q.ids.keys()].every(x => b.pm[x] === MAT.leaves || b.pm[x] === MAT.wood)) continue; st.hang++; say(`${id}: ${q.cnt} blocks hang in the air at ${q.at}`); }
  // 3. a large balcony is real: a deck under every cell, head room over it, a guard BALC.rail high all round but at the wall, a door, and
  //    the walker who starts at the front door of the house stands on it
  if (f.large.length) { const wk = walkable(b, [m.spawn.x, m.spawn.y, m.spawn.z]), G = (x, y, z) => b.get(m.ox + x, y, m.oz + z);
    for (const q of f.large) { let deck = 0, head = 0, on = 0, n = 0;
      for (let z = q.z0; z <= q.z1; z++) for (let x = q.x0; x <= q.x1; x++) { n++; if (!G(x, q.y - 1, z)) deck++; for (let y = q.y; y < q.y + 9; y++) if (G(x, y, z)) head++; if (wk.seen[wk.idx(m.ox + x, q.y, m.oz + z)]) on++; }
      if (deck || head) say(`${id}: the balcony ${[q.x0, q.z0, q.x1, q.z1]} at ${q.y}: ${deck} cells without a deck, ${head} blocks in its air`);
      if ((q.x1 - q.x0 + 1) * (q.z1 - q.z0 + 1) < (BALC.min - 1) * (BALC.narrow - 2)) say(`${id}: the balcony ${[q.x0, q.z0, q.x1, q.z1]} is too small to stand on`);
      // the guard: every cell of the ring round the deck that is not the wall of the house has its top rail, and no gap under it wider than a cell
      let gap = 0; for (let z = q.z0 - 1; z <= q.z1 + 1; z++) for (let x = q.x0 - 1; x <= q.x1 + 1; x++) { if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) continue; let top = 0; for (let y = q.y; y < q.y + 12; y++) if (G(x, y, z)) top = y - q.y + 1; if (top < BALC.rail && !q.door.some(d => Math.abs(d[0] - x) + Math.abs(d[1] - z) <= (q.dw >> 1) + 1)) gap++; }
      if (gap) say(`${id}: the guard of the balcony ${[q.x0, q.z0, q.x1, q.z1]} at ${q.y} is open or low in ${gap} cells`);
      // 4. what stands on it (Detail.seat) stands on the deck and off the way of its doors
      { const got = []; st.seats += Detail.seat(q, (id, x, z, r) => { got.push([id, x, z, r]); return true; }, (id, r) => id === 'garden_chair' ? [3, 4, 3] : r ? [2, 3, 6] : [6, 3, 2]);
        for (const [id, x, z, r] of got) { const d = id === 'garden_chair' ? [3, 4, 3] : r ? [2, 3, 6] : [6, 3, 2]; if (x < q.x0 || z < q.z0 || x + d[0] - 1 > q.x1 || z + d[2] - 1 > q.z1) say(`${id}: a ${id} off the deck ${[q.x0, q.z0, q.x1, q.z1]}`);
          if (q.door.some(c => c[1] < q.z0 || c[1] > q.z1 ? c[0] >= x - 1 && c[0] <= x + d[0] && Math.min(Math.abs(c[1] - z), Math.abs(c[1] - z - d[2] + 1)) <= 3 : c[1] >= z - 1 && c[1] <= z + d[2] && Math.min(Math.abs(c[0] - x), Math.abs(c[0] - x - d[0] + 1)) <= 3)) say(`${id}: a ${id} in the way of a door of the balcony ${[q.x0, q.z0, q.x1, q.z1]}`); } }
      if (on) st.walked++; else say(`${id}: the walker never stands on the balcony ${[q.x0, q.z0, q.x1, q.z1]} at ${q.y} (door ${q.door})`);
    } }
  if (want && bad < 12 && f.large.length && i < 1) draw(b, `${type}-F${floors}`);
}
for (const k of Object.keys(by)) console.log(`${k}: ${by[k].n} houses, large ${by[k].large}, small ${by[k].small}`);
console.log(`${st.n} houses of ${TYPES.length} types: ${st.large} large balconies, the walker stands on ${st.walked}; ${st.small} small ones; ${st.seats} things stand on the large ones; ${st.off} houses built with the law off; ${bad} problems`);
assert(st.large > 30 && st.small > 30, 'too few balconies to judge');
assert(st.seats >= st.large, 'the large balconies stand empty');
assert(bad === 0, 'the balconies of lot houses are broken');
console.log('balcony: all ok');
