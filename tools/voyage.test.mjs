// Every voyage of the sea ports sweeps only water (src/game/77_ship.js Ships.way, src/game/38_port.js Port.berth / Port.swing), without a
// browser: node tools/voyage.test.mjs [seeds]
// A ship is moved by the one physics of a hull (77_hull.js), which keeps it off land: where the timetable of a voyage puts any part of
// the hull over land or the shallows, the ship runs aground there and the timetable is broken (found 2026-12-02: a 147 m ferry swung its
// stern over 14 cm of water turning off its berth; 2026-12-03: the bay cruises of ports without a line were never asked here, and a 57 m
// catamaran lay with its stern over the beach of a village pier). So for every port of a few worlds, every voyage the game sails from it
// (Ships.spec: the line, the home ship, the bay cruise), every leg: the hull
// at its pose (the six points Hull.free asks: bow, stern, both sides fore and aft) has at least a cell of water under it (Hull.wet).
// Then each voyage is sailed by the helm through the physics (Helm.follow → Hull.phys, the landscape as the water): the ship never leaves
// its timetable by more than 12 cells plus 1.5 % of its length (a sharp bend the rudder cannot take would show here).
import { game } from './gen/load.mjs';
const W = await game(), GW = W.GENV.gw, R = 6, SEEDS = (process.argv[2] || '2,7,11,22').split(',').map(Number);
let bad = 0, nv = 0, np = 0, mx = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
for (const seed of SEEDS) {
  const T = new W.Terr(seed, 120, 124, { site: ['town'], gw: GW }), hx = Math.floor(T.lx / 2 / W.ST_G), hz = Math.floor(T.lz / 2 / W.ST_G), S = W.Ships, t0 = performance.now();
  S.vg = new Map(); const V = new Set();
  // (through the facts of each port cell, as the game takes them from a worker: Ships.spec → Ships.build, the bay cruise of a port without a line included)
  for (const P of W.Port.around(T, hx, hz, R)) { np++; for (const sp of S.spec(T, P.gx, P.gz).vs) V.add(S.build(T, sp)); }
  for (const G of V) {
    nv++; const len = G.q.L * 5, hw = G.q.B * 2.5 * .8, o = [0, 0, 0, 0, 0, 0]; let worst = null;
    for (let t = 0; t < G.T; t += .5) {
      S.pose(G, 0, t - G.ph, o); const s = Math.sin(o[2]), k = Math.cos(o[2]);
      for (const [a, b] of [[len * .46, 0], [-len * .46, 0], [len * .2, hw], [len * .2, -hw], [-len * .3, hw], [-len * .3, -hw]]) {
        const x = o[0] + s * a + k * b, z = o[1] + k * a - s * b, h = T.at(x, z); if (!(h < T.wl - 1) && (!worst || h > worst.h)) worst = { h, t, leg: G.legs[o[4]].k, a, b, wl: T.wl };
      }
    }
    // sail it: the helm through the physics over the real water
    W.Boat.w = { T, solid: () => false }; W.Fauna.loaded = () => false;   // (no blocks: the landscape is the shore)
    const H = W.Hull.make({ len, wid: G.q.B * 5, vmax: G.q.v * 5, acc: (G.q.v * 5) ** 2 / 720, draft: 1, turn: .22, rud: .14, side: 14 }), c = { x: 0, z: 0, yaw: 0, len, wid: G.q.B * 5, H, veh: { hw: G.q.B * 2.5 }, units: [], crew: [] }, ref = {};
    const plan = S0 => (t, q) => { const r = S.pose(G, 0, S0 + t - G.ph, [0, 0, 0, 0, 0, 0]); q[0] = r[0]; q[1] = r[1]; q[2] = r[2]; return q; };
    W.Helm.keep(c, W.Helm.ref(plan(0), 0, ref)); let off = 0, at = 0;
    for (let t = 0; t < G.T; t += .05) { W.Helm.ref(plan(t + .05), 0, ref); W.Hull.phys(c, W.Helm.follow(c, ref, null), .05, null); const d = Math.hypot(c.x - ref.x, c.z - ref.z); if (d > off) { off = d; at = t; } }
    const lim = 12 + len * .015, ow = S.pose(G, 0, at - G.ph, [0, 0, 0, 0, 0, 0]); if (off > lim) say(`seed ${seed} ${G.id} (${G.q.id}, ${G.q.L} m): the helm falls ${off.toFixed(1)} cells off the timetable at ${at.toFixed(0)} s, ${G.legs[ow[4]].k} leg ${ow[4]} at ${ow[5].toFixed(1)} s (limit ${lim.toFixed(0)})`);
    mx = Math.max(mx, off / len);
    if (worst) say(`seed ${seed} ${G.id} (${G.q.id}, ${G.q.L} m): the hull over ${(worst.wl - worst.h).toFixed(1)} cells of water on a '${worst.leg}' leg at ${worst.t.toFixed(0)} s (point ${worst.a.toFixed(0)}, ${worst.b.toFixed(0)})`);
  }
  console.log(`seed ${seed}: ${V.size} voyages checked in ${Math.round(performance.now() - t0)} ms`);
}
console.log(bad ? `FAIL: ${bad} of ${nv} voyages run aground` : `✓ ${nv} voyages of ${np} ports: the whole hull over water all the way, the helm within ${(mx * 100).toFixed(2)} % of the length of its timetable`);
process.exit(bad ? 1 : 0);
