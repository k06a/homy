// The fishing hut and the other yard outbuildings without a browser: node tools/hut.test.mjs
// 1. On a lot without real water every outbuilding that was asked for is built, whatever the house, the lot size, the pool and the pond
//    (a full garden used to drop the fishing hut without a word).
// 2. By a sea, a lake, a river or on an island the fishing hut switched on is the boathouse on the water (Terr.hutPlan): it is there for every seed,
//    switched off it is not there at all;
//    its porch stands over the water, and Terr.hutBox covers it (the start-screen preview builds exact voxels over that box).
// 3. Without water the world builds no boathouse (on a dry cliff it used to stand on the ground under the cliff, next to the lot's own hut).
// 4. With two waters by the lot (the sea or a lake behind the garden and a river beside it or running past into the sea) the seed picks
//    the water: both choices come up, and a hut on the river stands in river water (no swell), not in the sea.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub });
const code = ['00_util', '08_mats', '09_core', '10_vox', '30_world', '31_terrain', '31_terrforms', '31_terrgeo', '33_flora', '33_species', '38_port', '40_house', '41_villa', '42_plan'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
vm.runInContext(VM_FAST + 'const treeId = (L, id) => id, NUL = new Proxy({}, { get: (t, k) => k === "on" ? false : () => null }), Roads = NUL, Air = NUL, ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }), kmax: () => -1 };\n' + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES, Terr, siteSet };', ctx);
const { genPlan, buildHouse, HTYPES, Terr, siteSet } = ctx.T;
const TYPES = Object.keys(HTYPES), LOTS = [200, 300, 400, 600, 800, 1200, 1600, 2400], AREAS = [60, 80, 120, 160, 240, 320, 480, 640];
const OUTSETS = [['hut'], ['hut', 'shed'], ['hut', 'bath'], ['hut', 'glass'], ['shed', 'hut', 'bath', 'green', 'gazebo'], ['shed', 'hut', 'bath', 'green', 'gazebo', 'glass']];
let n = 0, bad = 0; const miss = {}, say = t => { bad++; if (bad < 25) console.log('✗ ' + t); };
// 1. lots without real water
for (let i = 0; i < 420; i++) {
  const type = TYPES[i % TYPES.length], outs = OUTSETS[i % OUTSETS.length], lot = LOTS[(i >> 1) % LOTS.length], seed = 7 + i * 7919;
  const P = { type, floors: 1 + i % 3, beds: 1 + i % 5, baths: 1 + i % 3, area: AREAS[(i * 3) % AREAS.length], wings: 1, garage: i % 4 === 0 ? 1 : 0, lot, pool: i % 3 ? 1 : 0, pond: i % 2,
    terrace: i % 5 ? 1 : 0, flowers: 1, trees: i % 3, fence: 1, furnish: 0, roof: 'any', style: 'any', biome: 'meadow', outs, ls: 1 + (i * 104729 >>> 0) % 99991 };
  const plan = genPlan(P, seed, i & 3), w = buildHouse(plan, P), got = (w.meta.outs || []).map(o => o.k); n++;
  for (const k of outs) if (!got.includes(k)) { miss[k] = (miss[k] || 0) + 1; if (k === 'hut') say(`${type} lot ${lot} m² outs ${outs} pool ${P.pool} pond ${P.pond}: no fishing hut (got ${got})`); }
  // what is built does not overlap
  const os = w.meta.outs || []; for (let a = 0; a < os.length; a++) for (let b = a + 1; b < os.length; b++) { const A = os[a], B = os[b];
    if (A.x0 <= B.x1 && B.x0 <= A.x1 && A.z0 <= B.z1 && B.z0 <= A.z1) say(`${type} lot ${lot}: ${A.k} and ${B.k} overlap`); }
}
console.log(`${n} lots without water; outbuildings left out: ${JSON.stringify(miss)}`);
assert.ok(!miss.hut, 'a lot without water lost its fishing hut');
for (const k in miss) assert.ok(miss[k] * 200 < n, `${k} is left out of ${miss[k]} lots of ${n}`);
// 2-3. the boathouse in the world
const SITESETS = [['sea'], ['lake'], ['river'], ['island'], ['cliff', 'sea'], ['cliff', 'lake'], ['cliff', 'river'], ['river', 'forest'], ['lake', 'forest'], ['island', 'lake'], ['island', 'river'], ['cliff', 'island'],
  ['sea', 'river'], ['sea', 'lake', 'river'], ['mount', 'river'], ['town', 'river'], ['town', 'sea'], ['town', 'lake', 'mount'], ['cliff'], ['town'], ['forest'], ['mount'], []];
let boats = 0;
for (const site of SITESETS) for (let s = 0; s < 30; s++) {
  const seed = 5 + s * 31, lx = 90 + (s * 13) % 70, lz = 90 + (s * 29) % 120, T = new Terr(seed, lx, lz, { site, biome: 'meadow', town: 1, bx: lx >> 1, hut: 1 }), ss = siteSet(site), h = T.hutPlan(), id = `${site.join('+') || 'field'} seed ${seed}`;
  if (!(ss.wat || ss.island)) { assert.equal(h, null, id + ': a boathouse without water'); continue; }
  assert.ok(h, id + ': no boathouse by the water'); boats++;
  assert.equal(new Terr(seed, lx, lz, { site, biome: 'meadow', town: 1, bx: lx >> 1, hut: 0 }).hutPlan(), null, id + ': the fishing hut is switched off but stands there');
  // the porch: on stilts above the water
  let wet = 0; for (let du = 1; du <= 11; du++) { const c = T.hutW(h.hx + du, h.hz + 13); if (T.at(c[0], c[1]) < h.fy) wet++; }
  assert.ok(wet >= 6, `${id}: the porch of the boathouse stands on the ground (${wet} of 11 cells over water or below the floor)`);
  const b = T.hutBox(); for (const [u, w] of [[h.hx, h.hz], [h.hx + 12, h.hz + 14], [h.x, h.s0 || h.hz]]) { const c = T.hutW(u, w); assert.ok(c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3], id + ': the box misses the boathouse'); }
}
console.log(`${boats} boathouses by the water`);
// 4. two waters: the seed picks one
for (const site of [['sea', 'river'], ['lake', 'river'], ['sea', 'lake', 'river']]) {
  let two = 0, onRiver = 0;
  for (let s = 0; s < 200; s++) {
    const seed = 3 + s * 17, T = new Terr(seed, 110, 105, { site, biome: 'meadow', town: 1, bx: 55, hut: 1 }), h = T.hutPlan(), id = `${site.join('+')} seed ${seed}`;
    if (!T.rv && !T.rs) continue; two++;
    const river = !!h.rot || h.x !== T.walk.x; if (!river) continue; onRiver++;
    let sea = 0; for (let du = 1; du <= 11; du++) { const c = T.hutW(h.hx + du, h.hz + 12); T.at(c[0], c[1]); if (T.sea) sea++; }
    assert.ok(!sea, id + ': the hut on the river stands in the sea');
  }
  console.log(`${site.join('+')}: ${onRiver} of ${two} worlds with a river by the lot put the hut on the river`);
  assert.ok(onRiver > two * .3 && onRiver < two * .7, site.join('+') + ': the seed does not pick between the two waters');
}
assert.ok(!bad, bad + ' problems');
console.log('ok');
