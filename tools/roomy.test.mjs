// House metrics without a browser: node tools/roomy.test.mjs
// Every ordinary house type is built with the one metrics table HM of 40_house.js, true to the scale of the person: a storey of 17 cells
// (3.0 m clear), door openings of 1.2 × 2.4 m (1.0 m where a wall of 5 cells leaves no more), a hallway of at least 1.6 m, a garage door of
// 3.0 × 2.4 m. (The older tables HM_NEW, HM_XL, HM_REAL of gh 2 to 6 went with the generator version floor, docs/ARCHITECTURE.md.)
// 1. the houses of the current numbers (GENV.gh, gl) are pinned by a golden hash over every ordinary type, storeys, sizes, outbuildings;
// 2. they keep their promises: no narrow door or hallway, every room reachable, no overlaps, a bigger area picked makes a bigger house, the lot fits;
// 3. the storey and the clear height under the ceiling are measured in the blocks; the mean clear widths are printed.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [GH, GL] = /GENV = \{ gh: (\d+), gl: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8')).slice(1).map(Number);
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout , treeId: (L, id) => id});
const code = ['00_util', '08_mats', '09_core', '10_vox', '30_world', '31_terrain', '31_terrlife', '33_flora', '33_species', '36_detail', '40_house', '41_villa', '42_plan'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
vm.runInContext(VM_FAST + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES };', ctx);
const { genPlan, buildHouse, HTYPES } = ctx.T;
const TYPES = Object.keys(HTYPES).filter(k => !HTYPES[k].vil), AREAS = [0, 60, 120, 160, 240, 320, 480], OUTS = ['shed', 'hut', 'bath', 'green', 'gazebo', 'glass'];
const byArea = {}; let bad = 0, worst = 0; const say = t => { bad++; if (bad < 30) console.log('✗ ' + t); };
const gold = crypto.createHash('sha256'), gold9 = crypto.createHash('sha256'), gold10 = crypto.createHash('sha256'), gold11 = crypto.createHash('sha256'), stat = [];
const P0 = (type, floors, i) => ({ type, floors, beds: 1 + i % 5, baths: 1 + i % 3, area: AREAS[i % AREAS.length], size: 1, garage: i % 4 === 0 ? 1 : 0, garden: 2, lot: [0, 600, 1200, 2400][i % 4], pool: i % 3 ? 1 : 0, pond: i % 5 === 0 ? 1 : 0, trees: i % 2, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', biome: 'meadow', wings: 1, outs: i % 3 === 0 ? [OUTS[i % 6], OUTS[(i + 2) % 6]] : [], furnish: 1, gh: GH, gl: GL });
for (const type of TYPES) for (let floors = 1; floors <= 3; floors++) for (let i = 0; i < 12; i++) {
  const seed = 2000 + i * 7 + floors * 131, P = P0(type, floors, i), plan = genPlan(P, seed, i & 3), id = `${type} F${floors} area${P.area} seed${seed}`;
  const w = buildHouse(plan, P), m = w.meta;
  { const P9 = Object.assign({}, P, { gh: 9 }), p9 = genPlan(P9, seed, i & 3), w9 = buildHouse(p9, P9); gold9.update(JSON.stringify(p9)); gold9.update(Buffer.from(w9.blk.buffer)); gold9.update(JSON.stringify(w9.pal)); gold9.update(JSON.stringify(w9.meta.doors)); }
  { const PX = Object.assign({}, P, { gh: 10 }), pX = genPlan(PX, seed, i & 3), wX = buildHouse(pX, PX); gold10.update(JSON.stringify(pX)); gold10.update(Buffer.from(wX.blk.buffer)); gold10.update(JSON.stringify(wX.pal)); gold10.update(JSON.stringify(wX.meta.doors)); }
  { const PX = Object.assign({}, P, { gh: 11 }), pX = genPlan(PX, seed, i & 3), wX = buildHouse(pX, PX); gold11.update(JSON.stringify(pX)); gold11.update(Buffer.from(wX.blk.buffer)); gold11.update(JSON.stringify(wX.pal)); gold11.update(JSON.stringify(wX.meta.doors)); }
  gold.update(JSON.stringify(plan)); gold.update(Buffer.from(w.blk.buffer)); gold.update(JSON.stringify(w.pal)); gold.update(JSON.stringify(m.doors));
  if (m.ox + plan.W + 4 > w.sx || m.oz + plan.D + 4 > w.sz) say(`${id}: the house does not fit the lot`);
  // the floor area the player picked: a small area with many bedrooms never fits, a tiny house of storeys grows round its stairwell (4.2 m
  // deep for stairs of 40 cm treads) and a big one stops at its lot, so the promise is the order: the big ones bigger than the small ones
  if (P.area) { const k = type + floors, A = byArea[k] ??= { lo: [], hi: [] }; if (P.area <= 120) A.lo.push(plan.area); else if (P.area >= 240) A.hi.push(plan.area); worst = Math.max(worst, Math.abs(Math.log(plan.area / P.area))); }
  plan.floors.forEach((fl, f) => {
    const rs = fl.rooms;
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if (rs[a].x0 < rs[b].x1 && rs[b].x0 < rs[a].x1 && rs[a].z0 < rs[b].z1 && rs[b].z0 < rs[a].z1) say(`${id}: rooms overlap: ${rs[a].type} and ${rs[b].type} on storey ${f}`);
    for (const d of fl.doors) if (d.h < 13 && (d.w < 5 || d.h < 12)) say(`${id}: storey ${f}: a narrow door ${JSON.stringify(d)}`);
    for (const r of rs) if (r.type === 'corr' && Math.min(r.x1 - r.x0, r.z1 - r.z0) - 1 < 8) say(`${id}: storey ${f}: a narrow hallway`);
    // every room can be reached from the hallway: through a door on a wall both rooms share, or by the hallway itself (the rooms along it)
    const touch = (r, d) => d.ax === 'x' ? (d.z === r.z0 || d.z === r.z1) && d.x + d.w - 1 > r.x0 && d.x < r.x1 : (d.x === r.x0 || d.x === r.x1) && d.z + d.w - 1 > r.z0 && d.z < r.z1;
    const seen = new Set([rs.findIndex(r => r.type === 'corr')]);
    for (let more = true; more;) { more = false; for (const d of fl.doors) { const t = rs.map((r, k) => touch(r, d) ? k : -1).filter(k => k >= 0); if (t.some(k => seen.has(k)) && t.some(k => !seen.has(k))) { t.forEach(k => seen.add(k)); more = true; } } }
    if (seen.size < rs.length) say(`${id}: storey ${f}: no way to ${rs.filter((r, k) => !seen.has(k)).map(r => r.type)}`);
    if (floors === 2 && i < 12) { for (const r of rs) { const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1; if (r.type === 'corr') stat.push(['hallway', Math.min(a, b)]); else if (r.type === 'hall') stat.push(['entrance hall', Math.min(a, b)]); else if (r.type !== 'stairs') { stat.push(['room side', Math.min(a, b)]); stat.push(['room area m²', a * b * .04]); } }
      for (const d of fl.doors) if (d.h < 13) stat.push(['door width', d.w], ['door height', d.h]); }
  });
}
// the storey and the clear height under the ceiling over the middle of every room, measured in the blocks (17 cells, 3.0 m clear)
const FHg = 17;
for (const type of TYPES) for (let i = 0; i < 4; i++) { const P = P0(type, 2, i), plan = genPlan(P, 4000 + i * 13, i & 3), w = buildHouse(plan, P), m = w.meta; if (m.fh !== FHg) say(`${type}: a storey of ${m.fh} cells`);
  for (const [f, t, x0, z0, x1, z1] of m.rooms) { if (t === 'stairs') continue; const x = m.ox + ((x0 + x1) >> 1), z = m.oz + ((z0 + z1) >> 1), y0 = 10 + f * FHg + 1; let y = y0; while (y < w.sy && !w.get(x, y, z)) y++; if (y - y0 !== FHg - 2) say(`${type} seed ${4000 + i * 13}: ${t} on storey ${f}: ${y - y0} clear cells under the ceiling`); } }
const mean = k => { const v = stat.filter(s => s[0] === k).map(s => s[1]); return v.reduce((a, b) => a + b, 0) / v.length; };
for (const k of ['hallway', 'entrance hall', 'door width', 'door height', 'room side', 'room area m²']) console.log(`${k.padEnd(14)} ${mean(k).toFixed(1).padStart(6)}`);
console.log(`the worst area off by ×${Math.exp(worst).toFixed(2)}`);
for (const [k, A] of Object.entries(byArea)) { const m = a => a.reduce((s, v) => s + v, 0) / a.length; if (!(m(A.hi) > m(A.lo) * 1.15)) say(`${k}: the big areas picked make ${m(A.hi).toFixed(0)} m², the small ones ${m(A.lo).toFixed(0)} m²`); }
// THE PROMISE OF GENV: the houses and lots of the current numbers stay the same blocks until the floor (75_seed.js GFLOOR) passes them (see
// tools/villa.test.mjs for the villas). A change of this hash means a saved world would be rebuilt: give the change a new generator version
// (GENV.gh, gl) and write the new hash with GOLD=1. (Build 468 wrote it for gl 9, the lot trees on sites; gl 8 still gives the hash of the code before the collapse of the old versions.)
// gh 10 (36_detail.js HFIN_GH) adds the finish; the houses of gh 9 keep the hash they had before it (GOLD9) until the floor passes them
assert.strictEqual(gold10.digest('hex'), '15592563ca6dd946b33a9d5826cc8fadb3d0abd8174db832e62a63aee3b58b3a', 'the houses of gh 10 have changed');   // (gh 11, CHAIN_GH: rain chains are whole)
assert.strictEqual(gold11.digest('hex'), 'e40f5eab92917c8db72893de14aab20de854a63bd66396655b5f2c3b175026b9', 'the houses of gh 11 have changed');   // (gh 12, BALC_GH: balconies by the one law)
assert.strictEqual(gold9.digest('hex'), '9e58cbe2a1ee81810e0f4a2de7a2f73c3078695628d0f8e701d02710df1bd713', 'the houses of gh 9 have changed');
const GOLD = 'b2ca78cf5f72dc5be3d0ac98c0c7d6b7cb24291e605eb1dd2858b67f1a59f2dd', got = gold.digest('hex'); if (process.env.GOLD) { console.log(got); process.exit(0); } assert.strictEqual(got, GOLD, 'the houses of the current numbers have changed');
console.log(`${bad} problems`);
assert(bad === 0, 'roomy houses are broken');
