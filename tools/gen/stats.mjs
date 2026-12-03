// What many seeds make, as shares, each held to a band. A share outside its band means a generator went lopsided: a biome that never comes,
// a house type that takes over, a world under water, towns that stopped appearing. The bands are wide on purpose (they catch a broken
// rule, not a tuned weight); the numbers of every run are printed, so a deliberate change of weights shows what moved.
// Measured without voxels: the options the start screen draws for "any" (UIStart.prep), the house plan type (genPlan), the height
// landscape on a coarse grid of 12 × 12 km (Terr.nat: the natural height, before roads and towns level it) and the settlements of that
// area (Settle.cell).
import { seeds, many } from './lib.mjs';
const pct = (a, n) => a / n;
export async function run(R, W) {
  const N = many(100), S = seeds(N, 41), BIOMES = W.BIOMES, SITES = W.SITES, types = Object.keys(W.HTYPES);
  const cnt = o => o || 0, biome = {}, site = {}, type = {}, typeB = {}, style = {}, kinds = [0, 0, 0];
  let water = 0, pts = 0, high = 0, towns = 0, noTown = 0, hsum = 0;
  const ws = [];
  for (const seed of S) {
    for (const k of Object.keys(W.P)) delete W.P[k];
    Object.assign(W.P, { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: [], lot: 4, water: [], outs: [], yard: [], trees: 1, fence: 1, roof: 'any', style: 'any', site: 'any', biome: 'any', town: 1, life: [], relief: [], way: 'any', nb: 'any', hs: 0, ls: 0 }, W.GENV);
    W.UIStart.demo = { seed, v: 0 };
    const PP = W.UIStart.prep(seed), plan = W.genPlan(PP, seed, (seed >>> 8) & 3);
    biome[PP.biome] = cnt(biome[PP.biome]) + 1; for (const s of PP.site) site[s] = cnt(site[s]) + 1; type[plan.type] = cnt(type[plan.type]) + 1; (typeB[PP.biome] = typeB[PP.biome] || {})[plan.type] = 1;
    const T = new W.Terr(seed | 0, 120, 140, { site: PP.site, biome: PP.biome, town: PP.town, life: [], gw: PP.gw | 0, relief: [] });
    let wet = 0, n = 0;
    for (let z = -6000; z <= 6000; z += 500) for (let x = -6000; x <= 6000; x += 500) { T.q = 64; const h = T.nat(x, z); n++; if (h < W.WL0 - .5) wet++; if (h > W.LG + 120) high++; hsum += h; }
    T.q = 0; water += wet; pts += n; ws.push(wet / n);
    let here = 0; for (let gz = -4; gz < 4; gz++) for (let gx = -4; gx < 4; gx++) { if (W.Settle.kmax(T, gx, gz) < 0) continue; const s = W.Settle.cell(T, gx, gz).s; if (!s) continue; here++; kinds[s.kind]++; style[s.style] = cnt(style[s.style]) + 1; }
    towns += here; if (!here) noTown++;
  }
  const show = (name, o, n = N) => R.log(name + ': ' + Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / n).toFixed(0)}%`).join(', '));
  show('biomes', biome); show('places (each world has one or more)', site); show('house types', type); show('town styles', style, towns);
  R.log(`water ${(100 * water / pts).toFixed(1)}% of the land, peaks ${(100 * high / pts).toFixed(1)}%, mean height ${(hsum / pts).toFixed(1)}, ${(towns / N).toFixed(1)} settlements per 12.8 × 12.8 km (villages ${kinds[0]}, towns ${kinds[1]}, cities ${kinds[2]}), worlds without any ${noTown}`);
  // the bands
  // "any" draws from the biomes old seeds knew (UIStart.prep: meadow or one of the first six), so a biome added later is reached only by
  // choosing it; it is listed, and each drawn one is held to its band
  const drawn = BIOMES.slice(0, 6); R.log('biomes reached only by choosing them: ' + (BIOMES.filter(b => !biome[b]).join(', ') || 'none'));
  for (const b of drawn) R.ok(pct(cnt(biome[b]), N) >= (b === 'meadow' ? .25 : .02) && pct(cnt(biome[b]), N) <= (b === 'meadow' ? .6 : .25), `biome ${b} in ${(100 * pct(cnt(biome[b]), N)).toFixed(0)}% of the worlds that let the seed choose (meadow 25..60%, every other 2..25%)`);
  for (const s of SITES) R.ok(pct(cnt(site[s]), N) >= .04 && pct(cnt(site[s]), N) <= .8, `place "${s}" in ${(100 * pct(cnt(site[s]), N)).toFixed(0)}% of the worlds (4..80%)`);
  for (const [t, v] of Object.entries(type)) R.ok(pct(v, N) <= .5, `house type ${t} takes ${(100 * pct(v, N)).toFixed(0)}% of the worlds (at most half)`);
  const seen = Object.keys(type).length; R.ok(seen >= Math.min(types.length, 10), `only ${seen} of ${types.length} house types come from ${N} seeds`);
  for (const [b, o] of Object.entries(typeB)) R.ok(Object.keys(o).length >= 1, `no house type for biome ${b}`);
  R.ok(water / pts >= .03 && water / pts <= .6, `water covers ${(100 * water / pts).toFixed(1)}% of the land (3..60%)`);
  R.ok(ws.filter(x => x > .95).length <= N * .02, `${ws.filter(x => x > .95).length} worlds are almost all water`);
  R.ok(high / pts <= .25, `peaks cover ${(100 * high / pts).toFixed(1)}% (at most 25%)`);
  R.ok(towns / N >= 8 && towns / N <= 64, `${(towns / N).toFixed(1)} settlements per world area (8..64)`);
  R.ok(noTown <= N * .02, `${noTown} worlds have no settlement at all in 12.8 km`);
  // every size is there, in the numbers of the central places (34_settle.js SIZE_GW, K = 4: of the cells one in four is a centre of order 1,
  // a town at most, one in sixteen of order 2 and up, a city at most; the land makes some of them smaller): many villages and hamlets,
  // fewer towns, the fewest cities. (Before SIZE_GW every cell rolled its kind alike and each kind had to be a tenth at least: a fifth
  // of the settlements were cities.) tools/sizes.test.mjs holds the lattice and the rank-size rule themselves
  { const sh = k => kinds[k] / towns, pc = k => (100 * sh(k)).toFixed(0);
    R.ok(sh(0) >= .5, `villages and hamlets are only ${pc(0)}% of the settlements (at least 50%)`);
    R.ok(sh(1) >= .08 && sh(1) <= .35, `towns are ${pc(1)}% of the settlements (8..35%)`);
    R.ok(sh(2) >= .03 && sh(2) <= .12, `cities are ${pc(2)}% of the settlements (3..12%)`);
    R.ok(kinds[0] > kinds[1] && kinds[1] > kinds[2], `the smaller places are not the more numerous: ${kinds[0]} villages, ${kinds[1]} towns, ${kinds[2]} cities`); }
  for (const st of Object.keys(W.ST_STYLES)) R.ok(cnt(style[st]) > 0, `town style ${st} never comes from ${N} seeds`);
}
