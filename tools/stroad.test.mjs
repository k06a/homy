// Every railway station has a road (src/game/35_track.js Rail.sroad, Rail.roads; worlds since GENV.gw RL_RD_GW):
// node tools/stroad.test.mjs            (SEEDS=…, SITES='town;river', V=1 lists every road)
// The rule (2026-12-03): whatever stands outside a town and serves it (a station, as an airport before it) gets a road from the streets
// of the town, made by the generator, so a taxi, a bus and a fire engine get there. A station stood 80 to 350 cells outside its town
// with no road at all (the critics of reach, tools/critics/reach.mjs: 0 of 20 stations in 4 worlds). Over the railways of several worlds:
//   1. every station has a road; it runs from where its town takes it over (Roads.into names it; the first end of a road is a real
//      settlement, as the navigator reads every road) to the kerb of the forecourt (Rail.fore), which it meets square to the track; a halt in the country has no town, its road runs on to the nearest settlement; the road
//      of a town's station never crosses the track of that station;
//   2. it is a road of the net: Roads.cand finds it by any rectangle that meets it, its profile is made, its start lies at the height
//      of the station, and it is no steeper than its class (the tolerance of every road);
//   3. the generator is local: asked roads first or railways first, a fresh world gives the same roads, and what a railway is made
//      from does not hold a station road (a region made first and a region made last are the same);
//   4. worlds made before RL_RD_GW have none;
//   6. at the kerb the bed of the station keeps its cells under the round end of the road (Span.apply): the forecourt and the hall
//      are the station's, the road has its own cells from the kerb on;
//   5. the halts of trunk lines in the country (35_track_trunk.js): each has a road to the nearest settlement, drivable by a car.
import { load } from './roads.mjs';
const X = load(), R = X.Roads, RL = X.Rail, G = X.ST_G, C = { GW: 0, ...X.RLRD }, GW = +(process.env.GW || (await import('./genv.mjs')).GW);
const seeds = (process.env.SEEDS || '987654321,7,20261129').split(',').map(Number), sites = (process.env.SITES || 'town;river').split(';').map(s => s.split(','));
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, V = !!process.env.V, SP = 5 * G;
const stat = { st: 0, rd: 0, len: 0, short: 1e9, long: 0, ring: 0, deck: 0, halt: 0, kerb: 0, over: 0 };
const sig = o => o.key + '|' + o.n + '|' + Array.from(o.px, v => v.toFixed(2)).join() + '|' + Array.from(o.pz, v => v.toFixed(2)).join();
const lines = (seed, site, first) => {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }), out = new Map(), seen = new Set();
  if (first === 'roads') { const N = R.init(T); for (let z = -SP; z < SP; z += 1600) for (let x = -SP; x < SP; x += 1600) { for (const o of R.cand(T, N, x, z, x + 1600, z + 1600, [])) if (o.stn) seen.add(o); const s = X.Settle.cell(T, Math.floor(x / G), Math.floor(z / G)).s; if (s) R.into(T, s); } }
  for (const r of RL.list(T, -SP, -SP, SP, SP, 0)) for (const q of r.st) { const o = RL.sroad(T, r, q); if (o) out.set(o.key, sig(o) + '|' + R.into(T, o.a).some(e => e.r === o)); }
  for (const o of seen) if (out.has(o.key) && !out.get(o.key).startsWith(sig(o))) out.set(o.key + ' (as Roads.cand gave it)', sig(o));   // (one road, one object)
  return out;
};
// a halt in the country stands where its line is, not where a town is: a junction with another road close by may hold its road off the
// class slope (the ease of every road, 35_span.js), so its bounds are what a car climbs and the kerb a wheel takes
const CAR = .25, KERB = 1.5;
function one(T, N, r, q, at) {
    const w = `${at}: ${q.name} (${r.key})`, halt = !!q.s.stub; stat.st++;
    const o = RL.sroad(T, r, q); if (!o) { fail(`${w}: no road`); return; }
    stat.rd++; stat.len += o.len; stat.short = Math.min(stat.short, o.len); stat.long = Math.max(stat.long, o.len);
    // 1. from the town to the forecourt
    const tw = o.a, m = o.n - 1, inn = R.into(T, tw).find(e => e.r === o); if (q.s.stub) stat.halt++;
    if (!q.s.stub && tw !== q.s) fail(`${w}: the road goes to ${tw.name}, not to the town of the station`);
    if (!inn) fail(`${w}: ${tw.name} does not get the end of the road (Roads.into)`);
    else if (Math.hypot(inn.x - tw.x, inn.z - tw.z) > tw.R + 2) fail(`${w}: the road stops ${Math.round(Math.hypot(inn.x - tw.x, inn.z - tw.z) - tw.R)} cells outside ${tw.name}`);
    const [u, a] = RL.fore(q), E = RL.spt(r, q, u, a), de = Math.hypot(o.px[m] - E[0], o.pz[m] - E[1]); if (de > 4) fail(`${w}: the road ends ${de.toFixed(1)} cells off the forecourt`);
    { const D = RL.door(T, r, q); if (D[0] !== o.px[m] || D[1] !== o.pz[m]) fail(`${w}: Rail.door is not the kerb of the forecourt`); }   // (where a car serves the station: the critic of reach drives there)
    { const F = RL.spt(r, q, u, 0), nx = (E[0] - F[0]) / Math.abs(a), nz = (E[1] - F[1]) / Math.abs(a), k = Math.max(0, m - 2), dx = o.px[k] - o.px[m], dz = o.pz[k] - o.pz[m], cs = (dx * nx + dz * nz) / (Math.hypot(dx, dz) || 1);
      if (cs < .94) fail(`${w}: the road leaves the forecourt ${(Math.acos(Math.min(1, Math.max(-1, cs))) * 180 / Math.PI).toFixed(0)}° off square`); }
    { const J = []; R.cross(o, r, J); if (J.length && halt) stat.over++; if (J.length && !halt) fail(`${w}: the road crosses the track of its own station at ${Math.round(J[1])},${Math.round(J[2])}`); }
    // 2. a road of the net
    if (!R.cand(T, N, o.px[m] - 8, o.pz[m] - 8, o.px[m] + 8, o.pz[m] + 8, []).includes(o)) fail(`${w}: Roads.cand does not find the road at the forecourt`);
    try { R.prof(T, N, o); } catch (e) { fail(`${w}: the profile throws ${String(e && e.message || e).slice(0, 160)}`); return; }
    if (Math.abs(o.hy[m] - q.y) > (halt ? KERB : .05)) fail(`${w}: the road ends at ${o.hy[m].toFixed(1)}, the station stands at ${q.y.toFixed(1)}`);
    let st = 0, dk = 0; for (let k = 1; k <= m; k++) { st = Math.max(st, Math.abs(o.hy[k] - o.hy[k - 1]) / X.RD_STEP); if (o.br && o.br[k]) dk++; } if (dk) stat.deck++;
    if (st > (halt ? CAR : X.RD_CLS[o.cls].sl * 1.25 + .02)) fail(`${w}: a step of ${st.toFixed(3)} per cell, ${halt ? 'a car climbs ' + CAR : 'its class allows ' + X.RD_CLS[o.cls].sl.toFixed(3)}`);
    if (R.cand(T, N, o.x0, o.z0, o.x1, o.z1, []).some(p => p.ring && (() => { const J = []; R.cross(o, p, J); return J.length; })())) stat.ring++;
    // 6. the kerb: the bed of the station keeps its cells under the round end of the road, the road has its own beyond the kerb
    for (const du of [-10, 0, 10]) {
      const B = RL.spt(r, q, u + du, a - 5 * Math.sign(a)); T.q = 0; T.at(Math.round(B[0]), Math.round(B[1])); stat.kerb++;
      if (T.rd !== 7 || T.rdr !== r) fail(`${w}: the cell of the bed 5 before the kerb (${Math.round(B[0])},${Math.round(B[1])}) is ${T.rd === 7 ? 'another railway\'s' : 'a road\'s (class ' + T.rd + ')'}`);
    }
    { const B = RL.spt(r, q, u, a + 6 * Math.sign(a)); T.q = 0; T.at(Math.round(B[0]), Math.round(B[1])); if (T.rdr !== o && !(T.rd && T.rd !== 7 && T.rd !== 5)) fail(`${w}: no road 6 cells beyond the kerb (${Math.round(B[0])},${Math.round(B[1])}: class ${T.rd})`); }
    if (V) console.log(`  ${w}: ${o.len} cells, class ${o.cls}, steepest ${st.toFixed(3)}${dk ? ', ' + dk + ' points on a deck' : ''}`);
}
if (GW >= C.GW) for (const seed of seeds) for (const site of sites) {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }), at = `seed ${seed} ${site.join()}`, L = RL.list(T, -SP, -SP, SP, SP, 1), N = T._rn;
  for (const r of L) for (const q of r.st) { const i = Math.round(q.i); if (Math.abs(r.px[i]) <= SP && Math.abs(r.pz[i]) <= SP) one(T, N, r, q, at); }
  // 3. local: roads first or railways first
  const A = lines(seed, site, 'roads'), B = lines(seed, site, 'rails');
  if (A.size !== B.size) fail(`${at}: ${A.size} station roads when the roads are asked first, ${B.size} when the railways are`);
  for (const [k, v] of A) if (B.get(k) !== v) fail(`${at}: the road ${k} differs with the order of the questions`);
}
// 4. worlds made before the rule (none since the gate of the rule went below the version floor)
if (C.GW > 0) { const T = new X.Terr(seeds[0], 120, 124, { site: sites[0], gw: C.GW - 1 }), N = R.init(T), n = R.cand(T, N, -SP, -SP, SP, SP, []).filter(o => o.stn).length; if (n) fail(`a world of version ${C.GW - 1} has ${n} station roads`); for (const r of RL.list(T, -SP, -SP, SP, SP, 0)) for (const q of r.st) { const D = RL.door(T, r, q), i = RL.wrap(r, q.i); if (D[0] !== r.px[i] || D[1] !== r.pz[i]) fail(`version ${C.GW - 1}: Rail.door of ${q.name} is not the middle of its platform`); } }
// 5. the halts of trunk lines in the country (a piece that ends in a terminus where no town is): the road runs on to the nearest settlement
if (GW >= C.GW && RL.trPiece) for (const seed of seeds.slice(0, 2)) {
  const T = new X.Terr(seed, 120, 124, { site: sites[0], gw: GW }), N = R.init(T), at = `seed ${seed} ${sites[0].join()}`;
  for (const b of [-1, 0]) for (let i = -6; i <= 6; i++) { const r = RL.trPiece(T, b, i); if (r) for (const q of r.st) if (q.s && q.s.stub) one(T, N, r, q, at); }
}
if (GW >= C.GW && !process.env.SEEDS && stat.halt < 2) fail(`only ${stat.halt} halts in the country: too few to test`);
if (GW >= C.GW && stat.st < 30) fail(`only ${stat.st} stations in ${seeds.length * sites.length} worlds: too few to test`);
console.log(`${stat.st} stations in ${seeds.length * sites.length} worlds, ${stat.rd} with a road (${stat.short} to ${stat.long} cells long, ${Math.round(stat.len / Math.max(1, stat.rd))} on average; ${stat.ring} through the ring road of a city, ${stat.deck} with a deck, ${stat.halt} from a halt in the country to the nearest settlement, ${stat.over} of them over its own track; ${stat.kerb} cells of the bed at the kerb the station's)`);
if (bad) { console.log(`✗ stroad: ${bad} failures`); process.exit(1); }
console.log('✓ stroad');
