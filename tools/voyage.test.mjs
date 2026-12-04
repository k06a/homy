// Every voyage of the sea ports sweeps only open water (src/game/77_ship.js Ships.way, src/game/38_port.js Port.berth / Port.swing /
// Port.open), without a browser: node tools/voyage.test.mjs [seeds]
// A ship is moved by the one physics of a hull (77_hull.js), which keeps it off land: where the timetable of a voyage puts any part of
// the hull over land or the shallows, the ship runs aground there and the timetable is broken (found 2026-12-02: a 147 m ferry swung its
// stern over 14 cm of water turning off its berth; 2026-12-03: the bay cruises of ports without a line were never asked here, and a 57 m
// catamaran lay with its stern over the beach of a village pier). So for every port of a few worlds, every voyage the game sails from it
// (Ships.spec: the line, the home ship, the bay cruise), every leg: the hull
// at its pose (the six points Hull.free asks: bow, stern, both sides fore and aft) has at least a cell of water under it (Hull.wet).
// Then each voyage is sailed by the helm through the physics (Helm.follow → Hull.phys, the landscape as the water): the ship never leaves
// its timetable by more than 12 cells plus 1.5 % of its length (a sharp bend the rudder cannot take would show here).
// And nothing is built over that water (found 2026-12-03: a trawler lay at its berth across the roadway of a road bridge, 1.4 m over the
// sea, that left the town at the very point of the shore its pier did; in 72 worlds 4 ports of 91 had a berth, a turning basin or a lane
// under a road or railway bridge, and one city pier ran under the bridge of its ring road): no point of a hull on its voyage, and (in the
// worlds since PORT_OPEN_GW, where a port looks for such a place along its shore) no point of a pier, has the deck of a bridge over it
// (Terr.dk); a port that had to move keeps its ships (the world of the find, at its own version and at the current one); and the physics
// itself refuses the pose (Hull.free: a hull lies only where the air over the water is clear to its own height), whoever made the plan.
import { game } from './gen/load.mjs';
const W = await game(), GW = +process.env.GW || W.GENV.gw, R = 6, SEEDS = (process.argv[2] || '2,7,11,22,16,70').split(',').map(Number);
// the world of the find (seed 2718841 at 170 × 185, gw 89): as it was made, and as the current generator makes it
const FIND = { seed: 2718841, lx: 170, lz: 185, opt: { site: ['town', 'cliff'], biome: 'sakura', town: 1, life: ['pet', 'wild', 'people'], bx: 85, road: 'road', hut: 0, relief: [] }, port: 'Santa Branca' };
// a far place whose bay is small: the home ship sails the shortest tour with the tightest turn (Port.tour, PORT_TOUR; tools/idle.test.mjs),
// in the world as it was made before PORT_LEAVE_GW too
const BAY = { seed: 126, lx: 120, lz: 124, at: [54595, -378544], R: 2 };
// the worlds of the find of the keel (the critics of the worlds, a line over water shallower than its ship draws): made as they were before
// KEEL_GW, an icebreaker and a catamaran ferry sail with half the water they draw; the count below proves the check still sees it
const KEEL = [16, 70];
const WORLDS = [...SEEDS.map(seed => ({ seed, lx: 120, lz: 124, opt: { site: ['town'], gw: GW } })), ...(process.argv[2] ? [] : [...KEEL.map(seed => ({ seed, lx: 120, lz: 124, opt: { site: ['town'], gw: W.KEEL_GW - 1 } })), { ...FIND, opt: { ...FIND.opt, gw: 89 } }, { ...FIND, opt: { ...FIND.opt, gw: GW } }, { ...BAY, opt: { site: ['sea'], gw: W.PORT_LEAVE_GW - 1 } }, { ...BAY, opt: { site: ['sea'], gw: GW } }])];
const UKC = 1.1;   // depth to draught, PIANC report 121 (2014), a sheltered channel
let bad = 0, nv = 0, np = 0, mx = 0, stay = 0, aground = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
// since SEAWAY_GW a deck over a lane lets its ships through: high over their masts, or a bascule span (when it is open: tools/seaway.test.mjs)
const passes = (T, G, d) => { if (!(T.gw >= W.SEAWAY_GW)) return false; const r = d.r, sp = r.sp && r.spi ? r.sp[r.spi[d.i] >= 0 ? r.spi[d.i] : r.spi[Math.min(r.n - 1, d.i + 1)]] : null; return d.y - 3 - W.WL0 - (G.q.H - G.q.T) * 5 >= 2 || !!(sp && sp.nav && sp.ty === W.BRT.BASC); };
const over = (T, x, z) => { T.at(x, z); const d = T.dk; return d ? d[0] : null; };   // the lowest deck over a point (a road, a railway, a footpath on a bridge)
for (const o of WORLDS) {
  const seed = o.seed, T = new W.Terr(seed, o.lx, o.lz, o.opt), hx = Math.floor((o.at ? o.at[0] : T.lx / 2) / W.ST_G), hz = Math.floor((o.at ? o.at[1] : T.lz / 2) / W.ST_G), S = W.Ships, t0 = performance.now(), tag = `seed ${seed} gw ${o.opt.gw}`;
  S.vg = new Map(); const STAY = new Set(), V = new Set(), Ps = W.Port.around(T, hx, hz, o.R || R);
  for (const P of Ps) {
    np++; for (const sp of S.spec(T, P.gx, P.gz).vs) V.add(S.build(T, sp)); if (T.gw >= W.SEAWAY_GW) for (const G of W.Ships.all(T, P)) if (G.sail === false) STAY.add(G.id);   // (through the facts of each port cell, as the game takes them from a worker: Ships.spec → Ships.build)
    // the pier: nothing built over it (a port of the worlds since PORT_OPEN_GW stands where its pier and its basin are open)
    if (o.opt.gw >= W.PORT_OPEN_GW) { let hit = null; for (let v = 0; v <= P.PL && !hit; v += 6) for (const u of [-18, -9, 0, 9, 18]) { const [x, z] = W.Port.xz(P, u, v), d = over(T, x, z); if (d) { hit = { v, d }; break; } } if (hit) say(`${tag} ${P.name}: the pier runs under the deck of a ${hit.d.r.rail ? 'railway' : 'road of class ' + hit.d.r.cls} ${(hit.d.y - P.y).toFixed(1)} cells over it, ${hit.v} cells from its root`); }
  }
  stay += STAY.size;
  if (o.port && !Ps.some(P => P.name === o.port)) say(`${tag}: ${o.port} has no port`);
  for (const G of V) {
    nv++; const len = G.q.L * 5, hw = G.q.B * 2.5 * .8, hb = G.q.B * 2.5, q = [0, 0, 0, 0, 0, 0]; let worst = null, deck = null, pier = null, keel = null;
    // the water under the keel: a depth of UKC draughts of this very hull all along its track (worked out here from the catalog, not asked of the game)
    const need = Math.max(2, Math.ceil(G.q.T * 5 * UKC));
    for (let t = 0; t < G.T; t += .5) {
      S.pose(G, 0, t - G.ph, q); const s = Math.sin(q[2]), k = Math.cos(q[2]);
      for (const [a, b] of [[len * .46, 0], [-len * .46, 0], [len * .2, hw], [len * .2, -hw], [-len * .3, hw], [-len * .3, -hw]]) {
        const x = q[0] + s * a + k * b, z = q[1] + k * a - s * b, h = T.at(x, z); if (!(h < T.wl - 1) && (!worst || h > worst.h)) worst = { h, t, leg: G.legs[q[4]].k, a, b, wl: T.wl };
        if (!(h < T.wl - need) && (!keel || h > keel.h)) keel = { h, t, leg: G.legs[q[4]].k, x, z, wl: T.wl };
      }
      // nothing built over any part of the hull: its whole length, the middle and both sides
      if (!deck && G.legs[q[4]].k !== 'dock' || !deck && t < 1) for (let a = -len / 2; a <= len / 2 && !deck; a += 8) for (const b of [-hb, 0, hb]) { const x = q[0] + s * a + k * b, z = q[1] + k * a - s * b, d = over(T, x, z); if (d && !passes(T, G, d)) { deck = { d, t, leg: G.legs[q[4]].k, x, z }; break; } }
      // nor does it go through a pier, its own or another's (found with the bridges: 7 voyages of 71 swung an end of the hull through the end of the pier they had just left)
      if (!pier) for (const [a, b] of [[len * .46, 0], [-len * .46, 0], [len * .2, hw], [len * .2, -hw], [-len * .3, hw], [-len * .3, -hw]]) { const x = q[0] + s * a + k * b, z = q[1] + k * a - s * b; for (const Q of Ps) { if (Math.abs(x - Q.x) > 1400 || Math.abs(z - Q.z) > 1400) continue; const [u, v] = W.Port.uv(Q, x, z); if (Math.abs(u) <= 18 && v >= 0 && v <= Q.PL) pier = { Q, t, leg: G.legs[q[4]].k, u, v }; } }
    }
    if (keel) { if (T.gw >= W.KEEL_GW) say(`${tag} ${G.id} (${G.q.id}, draught ${G.q.T * 5} cells): ${(keel.wl - keel.h).toFixed(1)} cells of water under the hull on a '${keel.leg}' leg at ${keel.t.toFixed(0)} s (${Math.round(keel.x)}, ${Math.round(keel.z)}), it needs ${need}`); else { aground++; if (process.env.GW) console.log(`  aground: ${tag} ${G.id} ${G.q.id} ${(keel.wl - keel.h).toFixed(1)} of ${need}`); } }
    if (pier) say(`${tag} ${G.id} (${G.q.id}, ${G.q.L} m): the hull goes through the pier of ${pier.Q.name} on a '${pier.leg}' leg at ${pier.t.toFixed(0)} s (${pier.u.toFixed(0)} across it, ${pier.v.toFixed(0)} of ${pier.Q.PL} along)`);
    if (deck) say(`${tag} ${G.id} (${G.q.id}, ${G.q.L} m): the hull under the deck of a ${deck.d.r.rail ? 'railway' : 'road of class ' + deck.d.r.cls} ${(deck.d.y - T.wl).toFixed(1)} cells over the water on a '${deck.leg}' leg at ${deck.t.toFixed(0)} s (${Math.round(deck.x)}, ${Math.round(deck.z)})`);
    // sail it: the helm through the physics over the real water
    W.Boat.w = { T, solid: () => false }; W.Fauna.loaded = () => false;   // (no blocks: the landscape is the shore)
    const H = W.Hull.make({ len, wid: G.q.B * 5, vmax: G.q.v * 5, acc: (G.q.v * 5) ** 2 / 720, draft: 1, turn: .22, rud: .14, side: 14 }), c = { x: 0, z: 0, yaw: 0, len, wid: G.q.B * 5, ht: (G.q.H - G.q.T) * 5 + 1, H, veh: { hw: G.q.B * 2.5 }, units: [], crew: [] }, ref = {};
    const plan = S0 => (t, q) => { const r = S.pose(G, 0, S0 + t - G.ph, [0, 0, 0, 0, 0, 0]); q[0] = r[0]; q[1] = r[1]; q[2] = r[2]; return q; };
    W.Helm.keep(c, W.Helm.ref(plan(0), 0, ref)); let off = 0, at = 0;
    let now = 0; W.Seaway.clock = () => now - G.ph;   // (a bascule span opens by the clock of the ships: here the clock of this sail)
    for (let t = 0; t < G.T; t += .05) { now = t; W.Helm.ref(plan(t + .05), 0, ref); W.Hull.phys(c, W.Helm.follow(c, ref, null), .05, null); const d = Math.hypot(c.x - ref.x, c.z - ref.z); if (d > off) { off = d; at = t; } }
    const lim = 12 + len * .015, ow = S.pose(G, 0, at - G.ph, [0, 0, 0, 0, 0, 0]); if (off > lim) say(`${tag} ${G.id} (${G.q.id}, ${G.q.L} m): the helm falls ${off.toFixed(1)} cells off the timetable at ${at.toFixed(0)} s, ${G.legs[ow[4]].k} leg ${ow[4]} at ${ow[5].toFixed(1)} s (limit ${lim.toFixed(0)})`);
    mx = Math.max(mx, off / len);
    if (worst) say(`${tag} ${G.id} (${G.q.id}, ${G.q.L} m): the hull over ${(worst.wl - worst.h).toFixed(1)} cells of water on a '${worst.leg}' leg at ${worst.t.toFixed(0)} s (point ${worst.a.toFixed(0)}, ${worst.b.toFixed(0)})`);
  }
  // the physics itself: under the lowest deck over deep water near a port a tall hull has no place, a hull lower than the deck has
  if (o.port && o.opt.gw === 89) {
    const P = Ps.find(p => p.name === o.port); let at = null;
    for (let v = 100; v <= P.PL + 300 && !at; v += 6) for (let u = -200; u <= 200; u += 6) { const [x, z] = W.Port.xz(P, u, v), d = over(T, x, z); if (d && d.d < 4 && T.at(x, z) < T.wl - 4) { at = { x, z, d, yaw: Math.atan2(d.r.px[d.i + 1] - d.r.px[d.i], d.r.pz[d.i + 1] - d.r.pz[d.i]) }; break; } }
    if (!at) say(`${tag}: no deck over deep water at ${o.port} (the scene of the find is gone)`);
    else {
      W.Boat.w = { T, solid: () => false }; W.Fauna.loaded = () => false; const mk = (len, wid, ht) => ({ x: at.x, z: at.z, yaw: at.yaw, len, wid, ht, H: W.Hull.make({ len, wid, vmax: 30, draft: 1 }), veh: { hw: wid / 2 }, units: [], crew: [] });
      const clr = at.d.y - T.wl, tall = mk(40, 12, clr + 20), low = mk(18, 6, 2);
      if (W.Hull.free(tall, at.x, at.z, at.yaw)) say(`${tag}: a hull ${(clr + 20).toFixed(0)} cells high has a place under a deck ${clr.toFixed(1)} cells over the water (Hull.free)`);
      if (!W.Hull.free(low, at.x, at.z, at.yaw)) say(`${tag}: a hull 2 cells high has no place under a deck ${clr.toFixed(1)} cells over the water (Hull.free)`);
      // and it does not sail in: from open water beside the deck, full ahead across it, the tall hull stops short of the deck
      const side = Math.atan2(-(at.d.r.pz[at.d.i + 1] - at.d.r.pz[at.d.i]), at.d.r.px[at.d.i + 1] - at.d.r.px[at.d.i]); let st = null;
      for (const sg of [1, -1]) { const x = at.x - Math.sin(side) * 160 * sg, z = at.z - Math.cos(side) * 160 * sg; tall.x = x; tall.z = z; tall.yaw = side + (sg < 0 ? Math.PI : 0); if (W.Hull.free(tall, x, z, tall.yaw)) { st = sg; break; } }
      if (st == null) say(`${tag}: no open water 160 cells beside the deck to sail from`);
      else {
        tall.v = 0; tall.vs = 0; tall.r = 0; let under = 0; for (let t = 0; t < 60; t += .05) { W.Hull.phys(tall, { thr: 1, rud: 0, tw: 0, side: 0 }, .05, null); const s = Math.sin(tall.yaw), k = Math.cos(tall.yaw); for (const a of [-18, -9, 0, 9, 18]) if (over(T, tall.x + s * a, tall.z + k * a)) under++; }
        if (under) say(`${tag}: full ahead at the bridge, the tall hull was under its deck for ${under} samples (Hull.phys)`);
        if (Math.hypot(tall.x - at.x, tall.z - at.z) > 150) say(`${tag}: the hull that sailed at the bridge never got near it (${Math.hypot(tall.x - at.x, tall.z - at.z).toFixed(0)} cells away): the check checked nothing`);
      }
    }
  }
  console.log(`${tag}: ${Ps.length} ports, ${V.size} voyages checked in ${Math.round(performance.now() - t0)} ms`);
}
// the catalog and the port agree: no ship of a kind of port is wider or longer than what its berths are kept open for
for (let k = 0; k < 3; k++) for (const id of new Set([...W.PORT_LINE[k], ...W.PORT_HOME[k]])) for (let n = 0; n < 17; n++) { const q = W.SHIP.look(id, n); if (q.B * 5 > W.PORT_BM[k] || q.L * 5 > W.PORT_LM[k] || q.L * 5 > W.PORT_PL[k] - 28) { say(`a ${id} ${q.L} × ${q.B} m does not fit the berth of a port of kind ${k} (PORT_BM ${W.PORT_BM[k]}, PORT_LM ${W.PORT_LM[k]} cells)`); break; } }
// the checks check something: the worlds of the default run have ports and ships (a question too strict would pass with no voyage at all)
if (!process.argv[2] && (np < 25 || nv < 22)) say(`only ${nv} voyages of ${np} ports in the worlds of the test (25 ports and 22 voyages at least: 31 and 30 when this was written)`);
if (!process.argv[2] && !process.env.GW && aground < 2) say(`the worlds before KEEL_GW (seeds ${KEEL}) hold ${aground} voyages with less water than their keel needs: the scene of the find is gone, or the check sees nothing`);
if (process.env.GW) console.log(`aground before the keel rule: ${aground}`);
console.log(bad ? `FAIL: ${bad} faults in ${nv} voyages of ${np} ports` : `✓ ${nv} voyages of ${np} ports (${stay} more stay in port): the whole hull over open water all the way with nothing built over it that does not let it through, the helm within ${(mx * 100).toFixed(2)} % of the length of its timetable`);
process.exit(bad ? 1 : 0);
