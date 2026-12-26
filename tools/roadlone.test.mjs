// No settlement is left without a road by the home zone: node tools/roadlone.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since RD_LONE_GW (src/game/35_roads.js; docs/ARCHITECTURE.md "No settlement without a road"). The home and its
// street take every road whose straight line crosses them, so a settlement whose every neighbour lies beyond them had no road at
// all: the reach critic (tools/critics/reach.mjs) found it as a village a car comes to only across the fields and a river.
//   1. the census: in the 7 × 7 cells round the home of every world of the list each settlement has a road (an edge of the network,
//      the road from the home street to its town, a spur of that street), or no neighbour the home zone alone keeps it from;
//   2. a road that goes round the zone has no point inside it, and a world that has made nothing yet finds that road from a small
//      square at its farthest corner (Roads.cand looks for a road by the box of its two ends and its way round);
//   3. the named places: Zandsluis of seed 58 and Ponte Real of seed 91 have a road to a place on their own side of the zone (the place
//      that lay "between" them is beyond the home street).
// The worlds have filled since the rule was written: villages stand where there were none, and in 330 worlds tried no settlement is left
// with the zone as its only way (Hanahara of seed 1767951604 and the city Las Fe of seed 24, the first two named, have plain roads now).
// So where the list holds no road round the zone, part 2 makes one: a settlement at an edge the zone lies across is told to be the one
// with no other road (its line of Roads.lone, N.ln, before anything else is asked), and that edge is laid and looked for as any.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since RD_LONE_GW: an older world keeps no edge the
// zone took, so there the test only counts the settlements with no road).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Settle } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = true;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const mk = seed => world(W, seed, { spec: { gw: GW } });
const inside = (r, hz) => { let n = 0; for (let i = 0; i < r.n; i++) if (r.px[i] > hz[0] && r.px[i] < hz[2] && r.pz[i] > hz[1] && r.pz[i] < hz[3]) n++; return n; };

// 1, 2. the census
const NAMED = 1767951604, R = 3, HAVE = {}; let all = 0, none = 0, taken = 0, round = 0, side = 0, inz = 0, far = null, across = null;
const SEEDS = [NAMED, 24, 58, 91, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 7, 20261129, 987654321, 1548020161];
for (const seed of SEEDS) {
  const K = mk(seed), { T } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), spur = Roads.spurs(T, N);
  for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) {
    if (Settle.kmax(T, gx, gz) < 0) continue; const s = Settle.cell(T, gx, gz).s; if (!s) continue; all++;
    if (!across) for (let dz = 0; dz <= 2 && !across; dz++) for (let dx = -2; dx <= 2; dx++) { if (!dz && dx <= 0) continue; const c = Roads.cand0(T, N, gx, gz, dx, dz); if (c && c.hz && Roads.round(c, N.hz)) { across = { seed, gx, gz, dx, dz }; break; } }
    const L = Roads.ends(T, N, s); if (L.length) HAVE[seed + ' ' + s.name] = L.map(e => (e.a === s ? e.b : e.a).name + (e.via ? ' round' : e.zb ? ' side' : '')).join(', ');
    for (const e of L) if (e.zb && e.a === s) { side++; if (V) console.log(`  seed ${seed}: ${e.a.name} – ${e.b.name}, neighbours on one side of the home zone`); }
    for (const e of L) if (e.via && e.a === s) { round++; const r = Roads.edge(T, N, e), n = inside(r, N.hz); if (V) console.log(`  seed ${seed}: ${e.a.name} – ${e.b.name} goes round the home zone by ${e.via.length} corner(s), ${Math.round(r.len)} cells for ${Math.round(e.d)} straight`);
      if (n) { inz++; fail(`seed ${seed}: the road ${e.a.name} – ${e.b.name} round the home zone has ${n} points inside it`); }
      if (!far) { let fd = -1, fx = 0, fz = 0; const ux = e.b.x - e.a.x, uz = e.b.z - e.a.z, ul = Math.hypot(ux, uz);
        for (let i = 0; i < r.n; i++) { const d = Math.abs((r.px[i] - e.a.x) * uz - (r.pz[i] - e.a.z) * ux) / ul; if (d > fd) { fd = d; fx = r.px[i]; fz = r.pz[i]; } }
        far = { seed, key: r.key, x: fx, z: fz, off: fd, name: e.a.name + ' – ' + e.b.name }; } }
    if (L.length || T.link && T.link.s === s || spur.some(r => r.b === s)) continue; none++;
    // what kept it from every neighbour: the home zone alone (an edge by its two places that only the zone took), or the sea, the distance
    let hz = null;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { if (!dx && !dz) continue; const c = dz > 0 || !dz && dx > 0 ? Roads.cand0(T, N, gx, gz, dx, dz) : Roads.cand0(T, N, gx + dx, gz + dz, -dx, -dz); if (c && (c.hz || c.zb)) hz = c.a === s ? c.b : c.a; }
    if (hz) { taken++; miss(`seed ${seed}: ${s.name} at ${Math.round(s.x)},${Math.round(s.z)} has no road: the home zone lies between it and ${hz.name}`); }
    else if (V) console.log(`  seed ${seed}: ${s.name} at ${Math.round(s.x)},${Math.round(s.z)} has no road (the sea or the distance, not the home zone)`);
  }
  forget(K);
}
console.log(`  ${all} settlements of ${SEEDS.length} worlds: ${none} with no road, ${taken} of them kept from a neighbour by the home zone alone; ${side} roads to a neighbour on the same side of the zone, ${round} round the zone, ${inz} with a point inside it`);
// 2. a road round the zone, found by a world that has made nothing yet
// (the world of a made road: the settlement of the edge is told to have no other before anything is asked)
const told = A => { const K = mk(A.seed), { T } = K, q0 = T.q; T.q = 0; const N = Roads.init(T), c = Roads.cand0(T, N, A.gx, A.gz, A.dx, A.dz); Roads.round(c, N.hz); T.q = q0; (N.ln || (N.ln = new Map())).set(Roads.key(A.gx, A.gz), c.key); return K; };
if (!far && across) { const K = told(across), { T } = K, N = T._rn; T.q = 0; const e = Roads.pair(T, N, across.gx, across.gz, across.dx, across.dz);
  if (!e || !e.via) fail(`seed ${across.seed}: the edge across the home zone from cell ${across.gx},${across.gz} is not kept for the settlement that has no other`);
  else { round++; const r = Roads.edge(T, N, e), n = inside(r, N.hz); if (n) { inz++; fail(`seed ${across.seed}: the road ${e.a.name} – ${e.b.name} round the home zone has ${n} points inside it`); }
    let fd = -1, fx = 0, fz = 0; const ux = e.b.x - e.a.x, uz = e.b.z - e.a.z, ul = Math.hypot(ux, uz);
    for (let i = 0; i < r.n; i++) { const d = Math.abs((r.px[i] - e.a.x) * uz - (r.pz[i] - e.a.z) * ux) / ul; if (d > fd) { fd = d; fx = r.px[i]; fz = r.pz[i]; } }
    far = { seed: across.seed, key: r.key, x: fx, z: fz, off: fd, name: e.a.name + ' – ' + e.b.name, told: across };
    if (V) console.log(`  seed ${across.seed}: ${far.name} is made to go round the home zone by ${e.via.length} corner(s), ${Math.round(r.len)} cells for ${Math.round(e.d)} straight`); }
  forget(K); }
if (!far) miss('no road goes round the home zone in the worlds of the list, and no edge lies across it: the rule is not tried');
else { const K = far.told ? told(far.told) : mk(far.seed), { T } = K, N = T._rn || Roads.init(T), q0 = T.q; T.q = 0; const C = Roads.cand(T, N, far.x - 8, far.z - 8, far.x + 8, far.z + 8, []); T.q = q0;
  if (V) console.log(`  seed ${far.seed}: the road ${far.name} runs ${Math.round(far.off)} cells off the straight line at ${Math.round(far.x)},${Math.round(far.z)}`);
  if (!C.some(r => r.key === far.key)) fail(`seed ${far.seed}: a new world does not find the road ${far.name} at ${Math.round(far.x)},${Math.round(far.z)}, ${Math.round(far.off)} cells off the straight line between its ends`);
  forget(K); }
// 3. the named places
for (const [k, want] of [['58 Zandsluis', 'Ulvvik side'], ['91 Ponte Real', 'El Alta side']]) { const h = HAVE[k] || 'no road'; if (V) console.log(`  seed ${k}: ${h}`); if (!h.split(', ').includes(want)) miss(`seed ${k}: its roads are "${h}", not "${want}"`); }
console.log(bad ? `\n${bad} FAILED` : '\n✓ roadlone'); process.exit(bad ? 1 : 0);
