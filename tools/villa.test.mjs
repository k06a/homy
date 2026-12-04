// Villa plans without a browser: node tools/villa.test.mjs [folder]
// Runs the plan generator and the builder (src/game/41_villa.js inside buildHouse) over many seeds, sizes and storeys and checks that
// 1. a villa type nearly always gets a villa plan (the ordinary block is only the fallback), 2. every room can be reached from the hall,
// 3. rooms never overlap and stay inside the plan, 4. the same seed gives the same plan, 5. the builder runs and the house fits its lot.
// 6. the bold moves come out of the seed often enough and the houses of the current numbers (GENV.gh) stay the very same blocks (a golden hash).
// With a folder it also draws a few lots there (oblique views as PPM, the plans as plans.json).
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
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, Sea: stub, SEA_TX: stub, SEA_TX2: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout });
const code = ['00_util', '08_mats', '09_core', '10_vox', '30_world', '31_terrain', '31_terrlife', '32_land', '33_flora', '33_species', '36_detail', '40_house', '41_villa', '42_plan'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
vm.runInContext(VM_FAST + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES, GY, FH, MAT };', ctx);
const { genPlan, buildHouse, HTYPES, GY, FH } = ctx.T;
const TYPES = Object.keys(HTYPES).filter(k => HTYPES[k].vil), AREAS = [0, 80, 120, 160, 240, 320, 480];
const stat = {}, dump = [], want = process.argv[2];
let n = 0, fall = 0, bad = 0; const say = t => { bad++; if (bad < 30) console.log('✗ ' + t); };
const gold = crypto.createHash('sha256'), gold11 = crypto.createHash('sha256');
for (const type of TYPES) for (let floors = 1; floors <= 3; floors++) for (let i = 0; i < 60; i++) {
  const seed = 1000 + i * 7 + floors * 131, beds = 1 + i % 5, baths = 1 + i % 3, area = AREAS[i % AREAS.length];
  const P = { type, floors, beds, baths, area, size: 1, garage: i % 4 === 0 ? 1 : 0, garden: 2, lot: [0, 600, 1200, 2400][i % 4], pool: i % 3 ? 1 : 0, trees: i % 2, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', biome: 'meadow', wings: 1, outs: [], furnish: 1, gh: GH, gl: GL };
  const plan = genPlan(P, seed, i & 3), again = genPlan(P, seed, i & 3); n++;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(plan, (k, v) => k === 'gal' ? undefined : v)), JSON.parse(JSON.stringify(again, (k, v) => k === 'gal' ? undefined : v)), 'the same seed gives another plan');
  const id = `${type} F${floors} beds${beds} area${area} seed${seed}`;
  gold.update(JSON.stringify(plan, (k, v) => k === 'gal' ? undefined : v));
  // (the villas of gh 11 keep the blocks they had before the balconies of the one law, gh 12 BALC_GH, until the floor passes them)
  if (i < 20) { const P11 = Object.assign({}, P, { gh: 11 }), p11 = genPlan(P11, seed, i & 3); gold11.update(JSON.stringify(p11, (k, v) => k === 'gal' ? undefined : v)); if (p11.vil) { const w11 = buildHouse(p11, P11); gold11.update(Buffer.from(w11.blk.buffer)); gold11.update(JSON.stringify(w11.pal)); } }
  if (!plan.vil) { fall++; continue; }
  const key = type + ' ' + plan.vil.parti; stat[key] = (stat[key] || 0) + 1;
  { const b = plan.vil.b || {}; for (const k of ['dh', 'frame', 'fins', 'deck', 'sunk']) if (b[k]) stat['bold ' + k] = (stat['bold ' + k] || 0) + 1; if (plan.vil.parti === 'aitch' && plan.vil.pool) stat['bold thru'] = (stat['bold thru'] || 0) + 1; }
  if (area && Math.abs(Math.log(plan.area / area)) > .45) stat['area off'] = (stat['area off'] || 0) + 1;
  plan.floors.forEach((fl, f) => {
    const rs = fl.rooms;
    for (const r of rs) if (r.x0 < 0 || r.z0 < 0 || r.x1 > plan.W || r.z1 > plan.D || r.x1 - r.x0 < 6 || r.z1 - r.z0 < 6) say(`${id}: a room out of the plan or too thin: ${JSON.stringify([f, r.type, r.x0, r.z0, r.x1, r.z1])}`);
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if (rs[a].x0 < rs[b].x1 && rs[b].x0 < rs[a].x1 && rs[a].z0 < rs[b].z1 && rs[b].z0 < rs[a].z1) say(`${id}: rooms overlap: ${rs[a].type} and ${rs[b].type} on storey ${f}`);
    // every room can be reached: a door lies on a wall both rooms share
    const touch = (r, d) => d.ax === 'x' ? (d.z === r.z0 || d.z === r.z1) && d.x > r.x0 && d.x + d.w - 1 < r.x1 : (d.x === r.x0 || d.x === r.x1) && d.z > r.z0 && d.z + d.w - 1 < r.z1;
    const seen = new Set([rs.findIndex(r => r.type === (f ? 'stairs' : 'hall'))]);
    for (let more = true; more;) { more = false; for (const d of fl.doors) { const t = rs.map((r, k) => touch(r, d) ? k : -1).filter(k => k >= 0); if (t.some(k => seen.has(k)) && t.some(k => !seen.has(k))) { t.forEach(k => seen.add(k)); more = true; } } }
    if (seen.size < rs.length) say(`${id}: storey ${f}: no way to ${rs.filter((r, k) => !seen.has(k)).map(r => r.type)}`);
    if (!fl.wins.length) say(`${id}: storey ${f} has no windows`);
    // the doors are 2.4 m tall and 1.2 m wide where the shared wall allows (a wall of 5 cells keeps a 1.0 m opening), the halls between the
    // rooms at least 1.6 m (40_house.js HM)
    { for (const d of fl.doors) if (d.h < 13 && (d.w < 5 || d.h < 12)) say(`${id}: storey ${f}: a narrow door ${JSON.stringify(d)}`); for (const r of rs) if (r.type === 'corr' && Math.min(r.x1 - r.x0, r.z1 - r.z0) - 1 < 8) say(`${id}: storey ${f}: a narrow hall ${JSON.stringify(r)}`); }
  });
  if (!plan.xd.some(d => d.f === 0)) say(`${id}: no glass door to the court or the garden`);
  const w = buildHouse(plan, P), m = w.meta;
  gold.update(Buffer.from(w.blk.buffer)); gold.update(JSON.stringify(w.pal));
  if (m.ox + plan.W + 8 > w.sx || m.oz + plan.D + 8 > w.sz) say(`${id}: the house does not fit the lot`);
  if (floors > 1) { const s = plan.stairs, y = GY + (m.fh || FH); if (w.get(m.ox + s.x0 + 3, y, m.oz + s.zs - 8) && w.get(m.ox + s.x0 + 9, y, m.oz + s.zs - 8)) say(`${id}: the stairwell is closed`); }
  if (want && i < 12 && (floors < 3 || i < 4)) {
    // two oblique pictures (from the garden and from the street) and the plans of the storeys, as PPM files
    const S = 3, name = `${type}-F${floors}-${String(i).padStart(2, '0')}-${plan.vil.parti}-${plan.area}m2`;
    for (const side of ['garden', 'street']) {
      const IW = w.sx * S, IH = Math.round(w.sz * S * .6) + w.sy * S + 8, img = Buffer.alloc(IW * IH * 3, 235);
      const px = (X, Y, r, g, b) => { if (X >= 0 && Y >= 0 && X < IW && Y < IH) { const o = (Y * IW + X) * 3; img[o] = r; img[o + 1] = g; img[o + 2] = b; } };
      for (let k = 0; k < w.sz; k++) { const z = side === 'garden' ? k : w.sz - 1 - k; for (let y = 0; y < w.sy; y++) for (let j = 0; j < w.sx; j++) {
        const x = side === 'garden' ? j : w.sx - 1 - j, b = w.get(x, y, z); if (!b) continue;
        const t = w.transp[b] ? .75 : 1, r = w.pr[b], g = w.pg[b], bl = w.pb[b], X0 = j * S, Y0 = Math.round(k * S * .6) + (w.sy - y) * S;
        for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) px(X0 + dx, Y0 + dy, r * .72 * t, g * .72 * t, bl * .72 * t);
        for (let dy = 1; dy <= 2; dy++) for (let dx = 0; dx < S; dx++) px(X0 + dx, Y0 - dy, r * t, g * t, bl * t);
      } }
      fs.writeFileSync(path.join(want, `${name}-${side}.ppm`), Buffer.concat([Buffer.from(`P6 ${IW} ${IH} 255\n`), img]));
    }
    dump.push({ id: name, W: plan.W, D: plan.D, floors: plan.floors.map(fl => ({ rooms: fl.rooms.map(r => [r.type, r.x0, r.z0, r.x1, r.z1]), doors: fl.doors, wins: fl.wins })), xd: plan.xd, door: plan.door, out: plan.vil.out, pool: plan.vil.pool, lg: plan.vil.lg });
  }
}
console.log(JSON.stringify(stat, null, 1));
console.log(`${n} houses, ${fall} fell back to an ordinary block, ${bad} problems`);
if (want) fs.writeFileSync(path.join(want, 'plans.json'), JSON.stringify(dump));
assert(bad === 0, 'villa plans are broken');
for (const k of ['villa cross', 'bold dh', 'bold frame', 'bold fins', 'bold deck', 'bold sunk', 'bold thru']) assert(stat[k] >= 3, 'the seed hardly ever draws: ' + k);
// the seed makes a good part of its houses villas: Anton found the bold ones hardly ever came up (1 house in 25)
{ let v = 0, b = 0; for (let i = 0; i < 400; i++) { const p = genPlan({ type: 'any', floors: 1 + i % 3, beds: 3, baths: 2, area: 160, size: 1, garage: 0, garden: 2, lot: 1200, pool: 1, trees: 1, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', biome: ['meadow', 'desert', 'tropic', 'snow'][i & 3], wings: 1, outs: [], furnish: 1, gh: GH, gl: GL }, 9000 + i * 7919, i & 3); if (p.vil) v++; if (p.vil && p.vil.b) b++; }
  console.log(`the seed picks the type: ${v} villas of 400, ${b} with bold moves`); assert(v >= 140 && b >= 100, 'villas are rare again'); }
// THE PROMISE OF GENV: a house of the current numbers stays the same blocks until the floor (75_seed.js GFLOOR) passes them. A change of this
// hash means a saved world would be rebuilt: give the change a new generator version (GENV.gh) and write the new hash with GOLD=1
const GOLD11 = '06a5602d919a9d83795252b0e02bcd4ce059a3691c558ef01ddb1fcc13a65390', got11 = gold11.digest('hex'); if (process.env.GOLD) console.log('gh 11', got11); else assert.strictEqual(got11, GOLD11, 'the villas of gh 11 have changed');
const GOLD = 'd29df476ca0ecbafdd44b134e0e91a51925b5261745d92e101174d91b763d28a', got = gold.digest('hex'); if (process.env.GOLD) console.log(got); else assert.strictEqual(got, GOLD, 'the houses of the current numbers have changed'); assert(fall < n * .05, 'too many villas fall back to an ordinary block');
