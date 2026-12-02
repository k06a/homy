// Roomier houses without a browser: node tools/roomy.test.mjs
// Houses made since GENV.gh 2 (lots since gl 2) use the interior metrics HM_NEW of 40_house.js: rooms ×1.25, a 1.6 m hallway, 1.2 × 2.4 m doors.
// 1. old houses and lots (gh 0/1, gl 0/1) are the very same blocks as before (a golden hash over every ordinary house type, storeys, sizes, outbuildings);
// 2. new houses keep their promises: no narrow door or hallway, every room reachable, no overlaps, the area the player picked, the lot fits;
// 3. prints the measured interior metrics of old and new houses next to each other (what the release notes quote).
// Houses since gh 5 (lots since gl 4) use HM_XL: rooms half as big again in width, depth and height (a storey of 21 cells, 3.8 m clear).
// The houses of gh 2..4 are pinned by a golden hash of their own (GOLD4), the gh 5 ones by GOLD5 and checked like the gh 2 ones with their wider hallway.
// Houses since gh 6 (lots since gl 5) use HM_REAL: true to the scale of the person, a storey of 17 cells (3.0 m clear), 1.0 × 2.2 m doors, a 1.6 m hallway;
// gh 6 is pinned by GOLD6, gh 7 (HM_R7: 1.2 × 2.4 m door openings, a garage door of 3.0 × 2.4 m) is checked.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout , treeId: (L, id) => id});
const code = ['00_util', '08_mats', '10_vox', '30_world', '31_terrain', '33_flora', '33_species', '40_house', '41_villa', '42_plan'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
vm.runInContext(VM_FAST + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES };', ctx);
const { genPlan, buildHouse, HTYPES } = ctx.T;
const TYPES = Object.keys(HTYPES).filter(k => !HTYPES[k].vil), AREAS = [0, 60, 120, 160, 240, 320, 480], OUTS = ['shed', 'hut', 'bath', 'green', 'gazebo', 'glass'];
let bad = 0; const say = t => { bad++; if (bad < 30) console.log('✗ ' + t); };
const gold = crypto.createHash('sha256'), gold4 = crypto.createHash('sha256'), gold5 = crypto.createHash('sha256'), gold6 = crypto.createHash('sha256'), stat = { 1: [], 2: [], 5: [], 7: [] };
const P0 = (type, floors, i, gh) => ({ type, floors, beds: 1 + i % 5, baths: 1 + i % 3, area: AREAS[i % AREAS.length], size: 1, garage: i % 4 === 0 ? 1 : 0, garden: 2, lot: [0, 600, 1200, 2400][i % 4], pool: i % 3 ? 1 : 0, pond: i % 5 === 0 ? 1 : 0, trees: i % 2, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', biome: 'meadow', wings: 1, outs: i % 3 === 0 ? [OUTS[i % 6], OUTS[(i + 2) % 6]] : [], furnish: 1, gh, gl: gh === 7 ? 6 : gh === 6 ? 5 : gh === 5 ? 4 : gh === 4 ? 3 : gh ? gh : 1 });   // the lot versions that came with each house version
for (const gh of [0, 1, 2, 4, 5, 6, 7]) for (const type of TYPES) for (let floors = 1; floors <= 3; floors++) for (let i = 0; i < 12; i++) {
  const seed = 2000 + i * 7 + floors * 131, P = P0(type, floors, i, gh), plan = genPlan(P, seed, i & 3), id = `gh${gh} ${type} F${floors} area${P.area} seed${seed}`;
  const w = buildHouse(plan, P), m = w.meta;
  if (gh < 2) { gold.update(JSON.stringify(plan)); gold.update(Buffer.from(w.blk.buffer)); gold.update(JSON.stringify(w.pal)); gold.update(JSON.stringify(m.doors)); continue; }
  // gh 4: plan.hm (the metrics table) is left out of the hash, it gained fields (fh, wk) in build 289
  if (gh === 4) { if (i % 3 === 0) { gold4.update(JSON.stringify(plan, (k, v) => k === 'hm' ? undefined : v)); gold4.update(Buffer.from(w.blk.buffer)); gold4.update(JSON.stringify(w.pal)); gold4.update(JSON.stringify(m.doors)); } continue; }
  // gh 5: pinned as built in build 293, when gh 6 (HM_REAL) came
  if (gh === 5 && i % 3 === 0) { gold5.update(JSON.stringify(plan)); gold5.update(Buffer.from(w.blk.buffer)); gold5.update(JSON.stringify(w.pal)); gold5.update(JSON.stringify(m.doors)); }
  // gh 6: pinned as built in build 317, when gh 7 (wider doors and garage doors) came
  if (gh === 6 && i % 3 === 0) { gold6.update(JSON.stringify(plan)); gold6.update(Buffer.from(w.blk.buffer)); gold6.update(JSON.stringify(w.pal)); gold6.update(JSON.stringify(m.doors)); }
  if (m.ox + plan.W + 4 > w.sx || m.oz + plan.D + 4 > w.sz) say(`${id}: the house does not fit the lot`);
  // the floor area the player picked is kept as well as before (a small area with many bedrooms never fits: compare with the old house of the same options);
  // since gh 6 a tiny house of storeys grows round its stairwell, 4.2 m deep for stairs of 40 cm treads
  if (P.area) { const old = genPlan(P0(type, floors, i, 1), seed, i & 3), e = Math.abs(Math.log(plan.area / P.area)), e1 = Math.abs(Math.log(old.area / P.area)); if (e > Math.max(.45, e1 + (gh >= 6 && floors > 1 ? .4 : .25))) say(`${id}: ${plan.area} m² instead of ${P.area} (the old house: ${old.area})`); }
  plan.floors.forEach((fl, f) => {
    const rs = fl.rooms;
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if (rs[a].x0 < rs[b].x1 && rs[b].x0 < rs[a].x1 && rs[a].z0 < rs[b].z1 && rs[b].z0 < rs[a].z1) say(`${id}: rooms overlap: ${rs[a].type} and ${rs[b].type} on storey ${f}`);
    for (const d of fl.doors) if (d.h < 13 && (d.w < (gh === 6 ? 5 : 6) || d.h < (gh === 6 ? 11 : 12))) say(`${id}: storey ${f}: a narrow door ${JSON.stringify(d)}`);
    for (const r of rs) if (r.type === 'corr' && Math.min(r.x1 - r.x0, r.z1 - r.z0) - 1 < (gh >= 6 ? 8 : gh >= 5 ? 12 : 8)) say(`${id}: storey ${f}: a narrow hallway`);
    // every room can be reached from the hallway: through a door on a wall both rooms share, or by the hallway itself (the rooms along it)
    const touch = (r, d) => d.ax === 'x' ? (d.z === r.z0 || d.z === r.z1) && d.x + d.w - 1 > r.x0 && d.x < r.x1 : (d.x === r.x0 || d.x === r.x1) && d.z + d.w - 1 > r.z0 && d.z < r.z1;
    const seen = new Set([rs.findIndex(r => r.type === 'corr')]);
    for (let more = true; more;) { more = false; for (const d of fl.doors) { const t = rs.map((r, k) => touch(r, d) ? k : -1).filter(k => k >= 0); if (t.some(k => seen.has(k)) && t.some(k => !seen.has(k))) { t.forEach(k => seen.add(k)); more = true; } } }
    if (seen.size < rs.length) say(`${id}: storey ${f}: no way to ${rs.filter((r, k) => !seen.has(k)).map(r => r.type)}`);
  });
}
// gh 5 / gh 6: the storey and the clear height under the ceiling over the middle of every room, measured in the blocks (3.8 m and 3.0 m)
for (const [gh, FHg] of [[5, 21], [6, 17], [7, 17]]) for (const type of TYPES) for (let i = 0; i < 4; i++) { const P = P0(type, 2, i, gh), plan = genPlan(P, 4000 + i * 13, i & 3), w = buildHouse(plan, P), m = w.meta; if (m.fh !== FHg) say(`gh${gh} ${type}: a storey of ${m.fh} cells`);
  for (const [f, t, x0, z0, x1, z1] of m.rooms) { if (t === 'stairs') continue; const x = m.ox + ((x0 + x1) >> 1), z = m.oz + ((z0 + z1) >> 1), y0 = 10 + f * FHg + 1; let y = y0; while (y < w.sy && !w.get(x, y, z)) y++; if (y - y0 !== FHg - 2) say(`gh${gh} ${type} seed ${4000 + i * 13}: ${t} on storey ${f}: ${y - y0} clear cells under the ceiling`); } }
// the metrics of the same options in old (gh 1), roomier (gh 2) and big (gh 5) houses: clear widths in cells of 20 cm
for (const gh of [1, 2, 5, 7]) for (const type of TYPES) for (let i = 0; i < 12; i++) {
  const P = P0(type, 2, i, gh), plan = genPlan(P, 3000 + i * 11, i & 3), S = stat[gh];
  for (const fl of plan.floors) {
    for (const r of fl.rooms) { const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1; if (r.type === 'corr') S.push(['hallway', Math.min(a, b)]); else if (r.type === 'hall') S.push(['entrance hall', Math.min(a, b)]); else if (r.type !== 'stairs') { S.push(['room side', Math.min(a, b)]); S.push(['room area m²', a * b * .04]); } }
    for (const d of fl.doors) if (d.h < 13) S.push(['door width', d.w], ['door height', d.h]);
  }
}
const mean = (S, k) => { const v = S.filter(s => s[0] === k).map(s => s[1]); return v.reduce((a, b) => a + b, 0) / v.length; };
for (const k of ['hallway', 'entrance hall', 'door width', 'door height', 'room side', 'room area m²']) { const a = mean(stat[1], k), b = mean(stat[2], k), c = mean(stat[5], k), d = mean(stat[7], k); console.log(`${k.padEnd(14)} ${a.toFixed(1).padStart(6)} → ${b.toFixed(1).padStart(6)} → ${c.toFixed(1).padStart(6)} → ${d.toFixed(1).padStart(6)}   gh 7 ×${(d / a).toFixed(2)} against gh 1`); }
// THE PROMISE OF GENV: houses and lots of older builds stay the same blocks for ever (see tools/villa.test.mjs for the villas). A change of this hash means
// an old world would be rebuilt: gate the change by the generator version (P.gh, P.gl) instead of changing the number here
// (Changed once, build 410, PR #417, and not by a change of the houses: Flora.cache was keyed by seed, kind and height alone, so a
// lot built after another one in this run reused the other lot's tree skeletons. The old numbers held that leak; the old code with the
// cache switched off gives exactly the new ones, the houses a player gets in a fresh world.)
const GOLD = '5176d6fee3a42ef1294b1634863e995ef6bdaab605eddfcc13f58db4a22528ed', GOLD4 = '0c012206e585410e38f720a9e45c96fc74e586f6e879955d7f1ddf9e188a0e79', GOLD5 = '32a288f1d802488910e809ce62777a86afc1bce84372032b417f531125f4f20e', GOLD6 = '17a26e1f10809493b39f35e49addf59a02ea88c4eb8c2a850c23c5762afe2e2b', got = gold.digest('hex'), got4 = gold4.digest('hex'), got5 = gold5.digest('hex'), got6 = gold6.digest('hex'); if (process.env.GOLD) { console.log(got, got4, got5, got6); process.exit(0); } assert.strictEqual(got, GOLD, 'old houses (gh 0/1, gl 1) have changed'); assert.strictEqual(got4, GOLD4, 'the houses of gh 4 have changed'); assert.strictEqual(got5, GOLD5, 'the houses of gh 5 have changed'); assert.strictEqual(got6, GOLD6, 'the houses of gh 6 have changed');
console.log(`${bad} problems`);
assert(bad === 0, 'roomy houses are broken');
