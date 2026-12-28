// No port lies idle (src/game/38_port.js Port.tour, Port.leaves), without a browser: node tools/idle.test.mjs
// Found 2026-12-03 by the critic of the sea (tools/critics/sea.mjs, sea.idle: seed 567378838, three ports of three): a pier with no
// voyage, for ever without a ship. In 40 worlds 13 ports of 109 were so, of three causes:
//   · the tour of the home ship was 1400 to 3000 cells out or none at all, and the bay was smaller (6): the tour is as long as its
//     water now (Port.tour), in every world, also those made before;
//   · the pier stood in a cove some 150 m across, where no ship can turn (6), or behind the bridge of the road along its shore, across
//     the water of its turning basin (1): since PORT_LEAVE_GW a port stands only where a ship can leave it (Port.leaves: the question
//     its voyages ask later, asked of the place before the pier is built), else at the next place along the shore, else not at all.
//     A town's pier 93 m from a city's, its every way out over the city's berths, was the last: a port is placed in the water of the
//     ports that come before it (Port.elders). In the 40 worlds after: 101 ports, each with a voyage (96 sailed before).
// What is held:
//   1. Port.loop on made water (a straight coast, round bays of three sizes): the open coast has the tour it always had, point for
//      point; a middle bay has a shorter one, every point of it PORT_MIN off the shore; a cove has none;
//   2. the catalog and PORT_SM agree: for every look of the ships a port of each kind keeps at home, one is no larger than PORT_SM;
//   3. worlds (the homes of the sea tests, the two places of the find, four of the census): in the worlds of today every port sails a
//      voyage, and the ports are the same whichever of them is asked for first; in the
//      same worlds as they were made before (gw PORT_LEAVE_GW - 1) no voyage that sailed has changed (the tour the old rule gave is the
//      tour still, unless the plan of a railway or a footpath crosses it: then the port sails one that crosses neither; in the worlds of today
//      also unless it comes too near the lane of another harbour), ports the old rule left without a tour sail one now, and what stays idle there is counted and may only go down;
//   4. the rule does not empty the coasts: a floor on the ports of today's worlds.
import { game } from './gen/load.mjs';
const W = await game(), GW = W.GENV.gw, Port = W.Port, S = W.Ships, GATE = 0, MIN = 70, t00 = performance.now();
let bad = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
// the tour as the old rule made it (38_port.js before PORT_TOUR): six directions at the length drawn, one side, a turn of 260 cells
const old = (T, P) => {
  const [ax, az] = Port.off(P), h = W.hash2(P.gx, P.gz, T.s + 4715);
  for (let j = 0; j < 6; j++) {
    const a = (h - .5) * 1.6 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .45, D = 1400 + W.hash2(P.gx, P.gz, T.s + 4716 + j) * 1600, c = Math.cos(a), s = Math.sin(a);
    const dx = P.nx * c - P.ux * s, dz = P.nz * c - P.uz * s, fx = ax + dx * D, fz = az + dz * D;
    if (Port.sea(T, fx, fz) < MIN * 3 || !Port.clear(T, ax, az, fx, fz, 120, 0)) continue;
    const r = 260, px = dz, pz = -dx, cx = fx + px * r, cz = fz + pz * r, V = [ax, az];
    for (let i = 0; i <= 8; i++) { const t = i * Math.PI / 8; V.push(cx - px * r * Math.cos(t) + dx * r * Math.sin(t), cz - pz * r * Math.cos(t) + dz * r * Math.sin(t)); }
    V.push(ax, az);
    let ok = true; for (let i = 2; i + 3 < V.length && ok; i += 2) ok = Port.clear(T, V[i], V[i + 1], V[i + 2], V[i + 3], 0, i + 4 >= V.length ? 120 : 0);
    if (ok) return V;
  }
  return null;
};
const same = (A, B) => !!A === !!B && (!A || A.length === B.length && A.every((v, i) => v === B[i])), len = V => { let L = 0; for (let i = 0; i + 3 < V.length; i += 2) L += Math.hypot(V[i + 2] - V[i], V[i + 3] - V[i + 1]); return L; };

// ---- 1. made water: e(x, z) is the distance to the shore, negative on the sea (the field of the coasts, Terr.seaE) ----
{
  // (the made water has no roads, railways or footpaths: the ways a tour may not cross, Port.plans, are none here; nor another harbour whose lanes it keeps clear of, Port.others)
  const plans = Port.plans, others = Port.others; Port.plans = () => []; Port.others = () => null;
  const water = e => ({ s: 4242, q: 0, dk: null, _pf: 1, link: null, seaE: e, at(x, z) { this.dk = null; return e(x, z) < 0 ? 0 : 200; } });   // (_pf: no port in this water but the one asked about)
  const pier = (gx, gz) => ({ key: 1, gx, gz, kind: 0, x: 0, z: 0, nx: 0, nz: 1, ux: -1, uz: 0, PL: 380, vw: 24, x0: -300, x1: 300, z0: -12, z1: 540 });
  const coast = (x, z) => -z, bay = R => (x, z) => Math.max(-z, Math.hypot(x, z - R) - R);   // a straight shore along z = 0; a round bay of radius R behind it
  let open = 0, mid = 0, none = 0, n = 0;
  for (let g = 0; g < 24; g++) {
    n++; const A = water(coast), Va = Port.loop(A, pier(g, 7 * g + 1)), Vo = old(A, pier(g, 7 * g + 1));
    if (!Va) { say(`made water, port ${g}: no tour off a straight open coast`); continue; }
    if (!same(Va, Vo)) say(`made water, port ${g}: off an open coast the tour is not the one the old rule gave (a voyage that sailed has changed)`); else open++;
    const B = water(bay(1100)), Vb = Port.loop(B, pier(g, 7 * g + 1));
    if (!Vb) say(`made water, port ${g}: no tour in a bay 2200 cells across (the old rule: ${old(B, pier(g, 7 * g + 1)) ? 'one' : 'none'})`);
    else { mid++; if (!(len(Vb) < len(Va))) say(`made water, port ${g}: the tour of the bay (${len(Vb).toFixed(0)} cells) is not shorter than the one of the open coast (${len(Va).toFixed(0)})`);
      let near = 1e9; for (let i = 2; i + 3 < Vb.length - 2; i += 2) for (let k = 0; k <= 8; k++) near = Math.min(near, -bay(1100)(Vb[i] + (Vb[i + 2] - Vb[i]) * k / 8, Vb[i + 1] + (Vb[i + 3] - Vb[i + 1]) * k / 8));
      if (near < MIN - 1) say(`made water, port ${g}: the tour of the bay comes ${near.toFixed(0)} cells from its shore (${MIN} at least)`); }
    const C = water(bay(420)), Vc = Port.loop(C, pier(g, 7 * g + 1)); if (Vc) say(`made water, port ${g}: a tour in a cove 840 cells across, ${len(Vc).toFixed(0)} cells long`); else none++;
  }
  console.log(`made water: ${n} ports: ${open} tours off the open coast as they always were, ${mid} shorter ones in a bay, ${none} coves without`);
  Port.plans = plans; Port.others = others;
}

// ---- 2. the catalog: a port of each kind keeps a ship no larger than PORT_SM at home, whatever the look ----
if (W.PORT_SM) for (let k = 0; k < 3; k++) for (let n = 0; n < 17; n++) {
  if (![...new Set(W.PORT_HOME[k])].some(id => { const q = W.SHIP.look(id, n); return q.L * 5 <= W.PORT_SM[k][0] && q.B * 5 <= W.PORT_SM[k][1]; })) { say(`no ship of the home list of a port of kind ${k} is within PORT_SM (${W.PORT_SM[k]}) at look ${n}`); break; }
}
else say('PORT_SM is not there');

// ---- 3. worlds ----
// [seed, site, where (cells; null: the home), how far round it (settlement cells)]
const PLACES = [[2, ['town'], null, 6], [7, ['town'], null, 6], [11, ['town'], null, 6], [16, ['town'], null, 6], [70, ['town'], null, 6], [8, ['town'], null, 6],
  [567378838, ['town', 'river'], [-477285, -132000], 3], [567378838, ['town', 'river'], [145014, 70649], 3], [126, ['sea'], [54595, -378544], 2], [126, ['sea'], [-439092, -317826], 2], [109, ['river'], [406014, -214704], 2], [112, ['island', 'sea'], [12268, -47239], 2]];   // (the last four: the shortest tour of the census, a cove, a bridge across the basin, a town's pier 93 m from a city's)
// what the worlds made before the rule keep (the land is theirs: a pier in a cove stays): idle ports there, and the ports the fitted tour set sailing
const WAS = { idle: 5, sail: 6 };
let np = 0, nv = 0, ord = 0, moved = 0, apart = 0, was = { ports: 0, idle: 0, sail: 0, kept: 0 };
for (const [seed, site, at, R] of PLACES) for (const gw of GATE && GATE <= GW ? [GATE - 1, GW] : [GW]) {
  const T = new W.Terr(seed, 120, 124, { site, gw }), gx = Math.floor((at ? at[0] : T.lx / 2) / W.ST_G), gz = Math.floor((at ? at[1] : T.lz / 2) / W.ST_G), now = gw >= GATE, tag = `seed ${seed} ${site} gw ${gw}`;
  S.vg = new Map(); const t0 = performance.now(), Ps = Port.around(T, gx, gz, R), idle = [];
  for (const P of Ps) {
    const vs = S.spec(T, P.gx, P.gz).vs, Vo = old(T, P), Vn = Port.loop(T, P);
    // (A tour the old rule gave stands unless the plan of a railway or a footpath crosses it: such a way often cannot let a ship through,
    // so Port.tour takes first a tour that crosses neither, 38_seaway.js. Then the new tour is one that does not cross them.)
    if (Vo && !same(Vo, Vn)) { const [ox, oz] = Port.off(P), Wb = (Port.plans(T, ox, oz, 3000 * W.PORT_TOUR[0][0] + 600) || []).filter(r => r.rail || r.cls === 5);
      // (nor does it stand when it comes too near the lane of another harbour, since PORT_OWN_GW: then the new one is clear of them, by half the room at least)
      const own = Port.others(T, P) || [], near = (V, f) => own.some(r => Port.crossed([r], V, r.M * f));
      if (!Port.crossed(Wb, Vo) && near(Vo, 1)) { if (Vn && near(Vn, .5)) say(`${tag} ${P.name}: the tour the old rule gave comes too near the lane of another harbour, and so does the one it sails now`); else apart++; }
      else if (!Port.crossed(Wb, Vo)) say(`${tag} ${P.name}: the tour of its home ship is not the one the old rule gave (a voyage that sailed has changed)`);
      else if (Vn && Port.crossed(Wb, Vn)) say(`${tag} ${P.name}: the tour the old rule gave crosses the plan of a railway or a footpath, and so does the one it sails now`);
      else moved++; }
    if (now) { np++; nv += vs.length; if (!vs.length) say(`${tag} ${P.name}: no voyage sails from it (${Vn ? 'a tour, and no ship that its berth holds' : Port.line(T, P) ? 'a line nobody can sail' : 'no tour and no line'})`); }
    else { was.ports++; if (Vo) was.kept++; if (!vs.length) { was.idle++; idle.push(P.name); } else if (!Vo && Vn && vs.some(v => v.kind === 'home')) was.sail++; }
  }
  // the ports of a coast are the same in whatever order they are found (a port is placed in the water of those before it, Port.elders)
  if (now && Ps.length > 1) { const T2 = new W.Terr(seed, 120, 124, { site, gw }), Q = []; for (let dz = R; dz >= -R; dz--) for (let dx = R; dx >= -R; dx--) { const P = Port.site(T2, gx + dx, gz + dz); if (P) Q.push(P); }
    const sig = L => L.map(P => `${P.key}:${P.x},${P.z}`).sort().join(' '); if (sig(Q) !== sig(Ps)) say(`${tag}: asked in the other order, the ports are others (${Q.length} against ${Ps.length})`); else ord++; }
  console.log(`${tag}: ${Ps.length} ports${now ? '' : `, ${idle.length} idle as made before${idle.length ? ' (' + idle.join(', ') + ')' : ''}`} (${Math.round(performance.now() - t0)} ms)`);
}
if (GATE && GATE <= GW) {
  if (was.idle > WAS.idle) say(`${was.idle} idle ports in the worlds made before the rule (${WAS.idle} when this was written: the number may only go down)`);
  if (was.sail < WAS.sail) say(`only ${was.sail} ports of the worlds made before sail a fitted tour (${WAS.sail} at least: the check checks something)`);
}
// ---- 4. the coasts are not emptied ----
if (np < 30) say(`only ${np} ports in the worlds of the test (30 at least)`);
console.log(bad ? `FAIL: ${bad} faults` : `✓ ${np} ports, each with a voyage (${nv} voyages), the same in either order of asking (${ord} places), ${moved} tours moved off the plan of a railway or a footpath, ${apart} off the lane of another harbour; in the same worlds as made before: ${was.ports} ports, ${was.kept} tours as they always were, ${was.sail} set sailing by a tour that fits its water, ${was.idle} idle (a pier in a cove stays), ${Math.round(performance.now() - t00)} ms`);
process.exit(bad ? 1 : 0);
