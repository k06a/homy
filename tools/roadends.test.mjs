// Every road that comes to a settlement is met by a street a car can take to its middle: node tools/roadends.test.mjs
//   SEEDS="a b c" worlds (default: the 8 below) · RG=n the settlement cells round the home, each way (default 1) · GW=<n> · V=1 lists every one
// A taxi reaches a settlement by a road and then by its streets (Navi.tg, the car net of the plan). Three things left a road with no way
// on (the critics of the worlds, 2026-12-03: from the home a car reached 2 of 25, 1 of 3, 6 of 24 and 3 of 24 destinations):
//   body   — a star city with the avenue from the home lost every street it grew: the avenue is one piece of two points, nothing saw it
//            but at its ends, and "one network" kept the avenue alone (WV_BODY_GW, 34_weave.js)
//   estate — the lane of a road that came to an estate village from another side than its gate ended at the wall of the estate
//            (VIL_EST_GW, 34_vill.js: it goes round the wall to the gate now)
//   square — the square is the walker's (SQP_GW); where the street round it is not whole, the ways that came to it from two sides had
//            no way for a car between them (SQ_THRU_GW: such ways keep their carriageway across the square)
// The check, on real worlds: for every road that ends at a settlement (Roads.into) the nearest car edge lies within NEARBY cells of
// the road's end, and it belongs to the part of the car net that holds the middle of the settlement.
// KNOWN: an estate whose wall corners stand in water has no way round over land, and its other roads still end at the wall; a ratchet,
// it may only go down.
import { load, fakeLand } from './city.mjs';
import { GW } from './genv.mjs';
const X = load(['31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '73_navi'], { BigMap: {}, Minimap: {}, StShare: {}, now: () => performance.now(), Volc: { reach: () => 1 } }, 'X.Terr = Terr; X.Roads = Roads; X.Navi = Navi; X.C = { WV_BODY_GW, VIL_EST_GW, SQP_GW, SQ_THRU_GW };');
const { Settle, Navi, Roads, C } = X, gw = +(process.env.GW || GW), RG = +(process.env.RG || 1), V = process.env.V, NEARBY = 60, KNOWN = 1;
const WORLDS = [[20261139, ['town']], [20261140, ['river']], [7, ['mount']], [123456, ['town', 'sea']], [20261129, ['island', 'sea']], [987654321, ['lake', 'forest']], [99, ['mount']], [44, ['town', 'sea']]];
const worlds = process.env.SEEDS ? process.env.SEEDS.split(/[ ,]+/).map((v, i) => [+v, WORLDS[i % WORLDS.length][1]]) : WORLDS, KIND = ['village', 'town', 'city'];
let fails = 0; const fail = m => { fails++; console.log('FAIL', m); }, ok = m => console.log('ok  ', m);
for (const k in C) if (C[k] > GW) fail(`${k} ${C[k]} is above GENV.gw ${GW}: the rule is not in the current worlds`);
let places = 0, ends = 0, far = 0, cut = 0, nonet = 0, thru = 0, squares = 0; const bad = [];
for (const [seed, site] of worlds) {
  const T = new X.Terr(seed, 120, 124, { site, gw }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw }; w.inf = 1;
  for (let gz = -RG; gz <= RG; gz++) for (let gx = -RG; gx <= RG; gx++) {
    const s = Settle.cell(T, gx, gz).s; if (!s) continue; const P = Settle.plan(w, s), G = Navi.tg(P, s.kind), E = Roads.into(T, s), at = `seed ${seed} ${site}: ${KIND[s.kind]} ${s.name} at ${s.x},${s.z}`; places++;
    if (P.sqp) { squares++; if (P.sqp.thru) thru++; }
    if (!G) { if (E.length) { nonet++; bad.push(`${at} has no street net (${E.length} roads come to it)`); } continue; }
    const mid = Navi.near(G, s.x, s.z, true); let mg = -1, md = 1e9; for (const [g, o] of mid) if (o.d < md) { md = o.d; mg = g; }   // the part of the car net at the middle
    for (const e of E) { ends++; let d0 = 1e9, dm = 1e9; for (const [g, o] of Navi.near(G, e.x, e.z, true)) { d0 = Math.min(d0, o.d); if (g === mg) dm = o.d; }
      if (d0 > NEARBY) { far++; bad.push(`${at}: the road at ${e.x | 0},${e.z | 0} (class ${e.cls}) has no street within ${d0 > 1e8 ? 'reach' : Math.round(d0) + ' cells'}`); }
      else if (dm > NEARBY) { cut++; bad.push(`${at}: the street at the road ${e.x | 0},${e.z | 0} is not joined to the middle (the nearest joined street is ${dm > 1e8 ? 'out of reach' : Math.round(dm) + ' cells off'})`); } }
  }
}
if (V || far || nonet || cut > KNOWN) for (const b of bad) console.log('  ' + b);
console.log(`gw ${gw}: ${worlds.length} worlds, ${places} settlements, ${ends} roads come to them: ${far} met by no street, ${cut} met by a street cut off from the middle (known: ${KNOWN}), ${nonet} settlements without a net; ${squares} squares with a street round them, ${thru} crossed by a way`);
far ? fail(`${far} of ${ends} roads end at a settlement with no street`) : ok(`${ends} roads that come to a settlement: a street at the end of each`);
nonet ? fail(`${nonet} settlements with roads and no street net`) : ok('every settlement a road comes to has a car net');
cut > KNOWN ? fail(`${cut} roads are met by a street that is cut off from the middle: more than the ${KNOWN} known`) : ok(`${ends - cut} of ${ends} roads lead to the middle of their settlement by its streets${cut < KNOWN ? ` (${cut} cut off, fewer than the ${KNOWN} known: lower KNOWN)` : ''}`);
if (!ends) fail('no road came to any settlement: has the test lost its worlds?');
if (fails) process.exitCode = 1;
