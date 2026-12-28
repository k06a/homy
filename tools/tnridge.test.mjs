// No road stands in the air over a ridge its tunnel takes off: node tools/tnridge.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since TN_GORGE_GW (src/game/35_span.js Span.free, src/game/35_tunnel.js Tunnel.open). The free profile of a road
// takes the narrow ridges off its land (the tunnels) and closes its narrow gorges over (the bridges). The two were measured on
// different lands: the gorges on the land as it is, so a notch in a ridge far above the floor of the tunnel was "a gorge" and its
// closing put the road back on top of the ridge, a deck in the air over the mountain with both its ends at the slope of a wall
// (seed 4242: 109 grade faults of the roads critic, 1 in 4.5 on a motorway). And the end of a line was a bottomless valley for the
// ridges: the plateau a road starts on, between its end and a rift, was taken off down to the floor of the rift (so a ridge
// stands between places a road can stand on: the land goes on past the ends, a rift one sample wide is no foot, Tunnel.open feet).
// A road in its tunnel passes under a road on the mountain with no junction (Xplan.base), or the junction lifts it to the summit.
//   1. the census: in the worlds of the list no point of a road under a ridge its tunnel takes off lies more than a bridge height
//      (SP_BRH) over the land, and the list has such ridges (but where it passes over another way on a bridge: there it is as high as
//      the clearance asks, and comes down from it at the slope of its class: seed 4242 at 4426,-98, two motorways, 20 cells apart);
//   2. the named roads: the motorways of seeds 880612074 and 4242 nowhere climb steeper than their class with a quarter to spare;
//   3. the named rift: the road of seed 880612074 at 1993,1600 crosses its rift on a deck over the rims, not under the water in it.
//   4. two held heights the slope of the class cannot join are joined by one even grade from flat to flat (Span.hold since SP_EVEN_GW):
//      the nearer hold won every point, and the motorway of seed 880612074 came out of its tunnel 1 in 10 for 150 cells where 1 in 14
//      over the 270 between a railway over it and a junction joins the two.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since TN_GORGE_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Span, Tunnel, Xing, RD_CLS } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = true;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, BRH = 9, NAMED = { 880612074: 'e2147516412:2147516415', 4242: 'e2147647486:2147713024' }, RIFT = [880612074, 'e2147581952:2147450882', 1999, 1595];
let under = 0, over = 0;
for (const seed of [880612074, 4242, 20261129, 1767951604]) {
  const K = world(W, seed, { spec: { gw: GW } }), { T } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T); let u = 0, o = 0, first = '', named = false;
  for (const r of Roads.all(T, N, -R, -R, R, R).roads) { if (r.cls > 4 || r.rail || r.ramp || r.ring) continue;
    const g = Span.land(T, r).g, op = Tunnel.open(g, r, ON), sl = RD_CLS[r.cls].sl;
    // 1. under a ridge the road is in the rock or on the land, never on a deck over it
    // (the bridges of this road over another way: the least height they leave it at point i)
    const ups = op ? Xing.holds(T, N, r).filter(h => h.j && h.j.up >= 0 && (h.j.up ? h.j.B : h.j.A) === r) : [], bridge = i => Math.max(-1e9, ...ups.map(h => h.y - Math.max(0, Math.abs(i - h.c) - h.k) * sl * 16));
    if (op) for (let i = 0; i < r.n; i++) { if (!(op[i] < g[i] - 1)) continue; u++; if (r.hy[i] > Math.max(g[i] + BRH, bridge(i) + 1)) { o++; if (!first) first = `road ${r.key} (class ${r.cls}) at ${Math.round(r.px[i])},${Math.round(r.pz[i])}: the road at ${r.hy[i].toFixed(0)}, the land at ${g[i].toFixed(0)}, the floor under the ridge at ${op[i].toFixed(0)}`; } }
    // 2. the named motorway keeps the slope of its class
    if (r.key === NAMED[seed]) { named = true; let st = 0, w = 0, wi = 0; for (let i = 0; i + 1 < r.n; i++) { const d = Math.abs(r.hy[i + 1] - r.hy[i]) / 16; if (d > sl * 1.25) st++; if (d > w) { w = d; wi = i; } }
      if (st) miss(`seed ${seed}: the road ${r.key} (class ${r.cls}) is steeper than its class at ${st} of its ${r.n} points, 1 in ${(1 / w).toFixed(1)} at ${Math.round(r.px[wi])},${Math.round(r.pz[wi])} (the class climbs 1 in ${Math.round(1 / sl)})`);
      else if (V) console.log(`  seed ${seed}: the road ${r.key} (class ${r.cls}) climbs 1 in ${(1 / w).toFixed(1)} at most`); }
    // 3. the named rift is crossed over its rims
    if (seed === RIFT[0] && r.key === RIFT[1]) { let bi = -1, bd = 1e9; for (let i = 0; i < r.n; i++) { const d = Math.hypot(r.px[i] - RIFT[2], r.pz[i] - RIFT[3]); if (d < bd) { bd = d; bi = i; } }
      const rim = Math.min(g[Math.max(0, bi - 2)], g[Math.min(r.n - 1, bi + 2)]);
      // (the line of this road moved with its city since: it goes round the rift now, 53 cells off, and no other road crosses it)
      if (bd > 16) console.log(`  (seed ${seed}: the road ${r.key} passes ${Math.round(bd)} cells from the rift at ${RIFT[2]},${RIFT[3]} in this world version: the named place is not looked at)`);
      else if (!(r.hy[bi] >= rim)) miss(`seed ${seed}: the road ${r.key} crosses the rift at ${RIFT[2]},${RIFT[3]} at ${r.hy[bi].toFixed(1)}, under its rim at ${rim.toFixed(1)} (the floor of the rift at ${g[bi].toFixed(1)})`);
      else if (V) console.log(`  seed ${seed}: the road ${r.key} crosses the rift at ${RIFT[2]},${RIFT[3]} at ${r.hy[bi].toFixed(1)}, its rim at ${rim.toFixed(1)}`); }
  }
  if (NAMED[seed] && !named) fail(`seed ${seed}: the road ${NAMED[seed]} is not in the world any more`);
  under += u; over += o;
  if (o) miss(`seed ${seed}: ${o} of ${u} points of roads under the ridges their tunnels take off lie more than ${BRH} cells over the land: ${first}`); else if (V) console.log(`  seed ${seed}: ${u} points of roads under the ridges their tunnels take off, none over the land`);
  forget(K);
}
console.log(`  ${under} points of roads under the ridges their tunnels take off, ${over} of them more than ${BRH} cells over the land`);
if (ON && !under) fail('no ridge is passed under in the worlds of the list: the rule is not tried');
// 4. the even grade between two holds that miss each other
{ const n = 40, hy = new Float32Array(n).fill(50), H = [{ c: 8, k: 2, y: 40 }, { c: 30, k: 2, y: 70 }]; Span.hold({ n, hy, closed: false }, H, 1, .5, GW >= W.SP_EVEN_GW);
  let w = 0; for (let i = 1; i < n; i++) w = Math.max(w, Math.abs(hy[i] - hy[i - 1])); const even = 30 / 18;
  if (hy[8] !== 40 || hy[30] !== 70) fail(`a held height is not kept: ${hy[8]} and ${hy[30]} for 40 and 70`);
  if (w > even + .01) miss(`two holds 30 cells apart in height and 18 points apart are joined by a step of ${w.toFixed(2)} cells, the even grade is ${even.toFixed(2)}`); else if (V) console.log(`  two holds that miss each other: the steepest step ${w.toFixed(2)}, the even grade ${even.toFixed(2)}`); }
console.log(bad ? `\n${bad} FAILED` : '\n✓ tnridge'); process.exit(bad ? 1 : 0);
