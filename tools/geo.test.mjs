// The geography of the worlds since GENV.gw MACRO_GW (31_terrgeo.js), without a browser:
//  · the home scene is the land of the version before (nothing of the new level comes near it), the home stands inside a continent;
//  · continents and oceans: a fair share of each over 160 km, the oceans deep enough for ships beyond the shelf;
//  · islands of every kind across a few worlds, each with dry land, none higher than the world, the same at every scale;
//  · towns placed by geography: river mouths, bays, confluences, islands, coasts; s.sea on every sea-shore town, s.isl on island towns;
//  · roads between towns never cross more open sea than RD_SEA on a bridge.
//   node tools/geo.test.mjs          (SEEDS=a,b,c to pick the worlds)
import { game } from './gen/load.mjs';
const W = await game(), GW = W.GENV.gw, MG = W.MACRO_GW, ST_G = W.ST_G, LSY = W.LSY;
const SEEDS = (process.env.SEEDS || '20261202,7,424242,99').split(',').map(Number);
let bad = 0; const fail = m => { bad++; if (bad < 40) console.log('FAIL', m); };
const kinds = {}, geo = {}, t0 = performance.now(), shares = [], deeps = [];
for (const seed of SEEDS) {
  const mk = gw => new W.Terr(seed, 120, 124, { site: ['town'], gw }), T = mk(GW), O = mk(MG - 1), hx = 60, hz = 62;
  // the home scene
  for (let z = hz - 800; z <= hz + 800; z += 37) for (let x = hx - 800; x <= hx + 800; x += 41) {
    if (Math.hypot(x - hx, z - hz) > 800) continue; T.q = O.q = 0; const a = T.nat(x, z), b = O.nat(x, z);
    if (a !== b || T.b !== O.b) { fail(`seed ${seed}: the home scene changed at ${x},${z}: ${a} vs ${b}, biome ${T.b} vs ${O.b}`); break; }
  }
  if (!(T.macro(hx, hz) > .05)) fail(`seed ${seed}: the home is not well inside a continent (${T.macro(hx, hz)})`);
  // continents and oceans
  let sea = 0, n = 0, deep = 0; T.q = 0;
  for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) { const x = hx + (i - 40) * 2000, z = hz + (j - 40) * 2000, e = T.seaE(x, z); n++; if (e < 0) { sea++; if (T.macro(x, z) < -.03 && T.nat(x, z) < T.wl - 30) deep++; } }
  const sh = sea / n; console.log(`seed ${seed}: sea ${(sh * 100).toFixed(0)} % of 160 km, deep ocean ${(deep / n * 100).toFixed(0)} %`);
  if (sh < .08 || sh > .85) fail(`seed ${seed}: sea share ${sh.toFixed(2)}`); shares.push(sh); deeps.push(deep / n);
  // islands
  const L = T.isles(-120000, -120000, 120000, 120000), F = mk(GW); F.q = 2048;
  for (const I of L) {
    kinds[I.kind] = (kinds[I.kind] || 0) + 1;
    const J = F.isleCell(Math.floor(I.x / 8000), Math.floor(I.z / 8000)); if (!J || J.kind !== I.kind || J.x !== I.x || J.r !== I.r) fail(`seed ${seed}: island ${I.id} differs at a coarse scale`);
    if (kinds[I.kind] > 3) continue;
    let dry = 0, top = 0; T.q = 0;
    for (let k = 0; k < 40; k++) { const a = k * 2.4, rr = I.r * Math.sqrt(k / 40) * .95, x = Math.round(I.x + Math.cos(a) * rr), z = Math.round(I.z + Math.sin(a) * rr), h = T.nat(x, z); if (h >= T.wl) dry++; top = Math.max(top, h); if (T.isle(x, z) && T.b !== I.b) fail(`seed ${seed}: ${I.kind} island at ${x},${z} has biome ${T.b}, not ${I.b}`); }
    if (!dry) fail(`seed ${seed}: ${I.kind} island at ${I.x},${I.z} has no dry land`); if (top > LSY - 8) fail(`seed ${seed}: ${I.kind} island too high (${top})`);
  }
  // towns near the coast nearest to home, and on the islands around
  let cx = 0, cz = 0;
  for (let r = 4000; r < 200000 && !cx; r += 2000) for (let a = 0; a < 48; a++) { const x = hx + Math.cos(a / 48 * 6.2832) * r, z = hz + Math.sin(a / 48 * 6.2832) * r; if (T.macro(x, z) < 0) { cx = x; cz = z; break; } }
  const g0x = Math.floor(cx / ST_G), g0z = Math.floor(cz / ST_G), S = [];
  for (let gz = g0z - 6; gz <= g0z + 6; gz++) for (let gx = g0x - 6; gx <= g0x + 6; gx++) { const s = W.Settle.cell(T, gx, gz).s; if (s) S.push(s); }
  for (const I of L.slice(0, 40)) { const s = W.Settle.cell(T, Math.floor(I.x / ST_G), Math.floor(I.z / ST_G)).s; if (s && !S.includes(s)) S.push(s); }
  for (const s of S) {
    geo[s.geo] = (geo[s.geo] || 0) + 1;
    if (['coast', 'mouth', 'bay'].includes(s.geo) && !s.sea) fail(`seed ${seed}: ${s.geo} town ${s.name} without s.sea`);
    if (s.geo === 'island' && !s.isl) fail(`seed ${seed}: island town ${s.name} without s.isl`);
    T.q = 0; if (T.nat(s.x, s.z) < T.wl) fail(`seed ${seed}: town ${s.name} stands in the water`);
  }
  // the roads among them
  const box = [g0x * ST_G - 3 * ST_G, g0z * ST_G - 3 * ST_G, g0x * ST_G + 4 * ST_G, g0z * ST_G + 4 * ST_G]; let nr = 0;
  for (const r of W.Roads.list(T, box[0], box[1], box[2], box[3], 0)) {
    if (!r.a || !r.b || r.a === r.b) continue; nr++;
    const run = W.Roads.sea(T, r.a.x, r.a.z, r.b.x, r.b.z); if (run > 700) fail(`seed ${seed}: road ${r.a.name} – ${r.b.name} crosses ${Math.round(run)} cells of open sea`);
  }
  console.log(`seed ${seed}: ${L.length} islands, ${S.length} towns by the coast and on islands, ${nr} roads checked`);
}
console.log('island kinds', JSON.stringify(kinds)); console.log('town places', JSON.stringify(geo));
const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
if (avg(shares) < .2) fail(`the sea is only ${(avg(shares) * 100).toFixed(0)} % of the worlds`); if (avg(deeps) < .05) fail(`deep ocean only ${(avg(deeps) * 100).toFixed(0)} % of the worlds`);
const KN = W.ISL.map(k => k.id).filter(k => !kinds[k]); if (KN.length) fail('island kinds never met: ' + KN.join(', '));
for (const g of ['mouth', 'bay', 'island', 'coast']) if (!geo[g]) fail(`no ${g} town in ${SEEDS.length} worlds`);
console.log(bad ? `${bad} failure(s)` : 'OK', Math.round((performance.now() - t0) / 1000) + ' s'); process.exit(bad ? 1 : 0);
