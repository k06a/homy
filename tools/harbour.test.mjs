// Two hulls never take the same water at the same time (src/game/77_ship.js Ships.slot / Ships.apart, src/game/38_port.js Port.moor),
// without a browser: node tools/harbour.test.mjs [seeds] [hours]
// A ship follows its timetable, a pure function of the clock, and the timetables of the voyages of one harbour were made each for
// itself (found 2026-12-03, on a picture of a destroyer at its berth with a paddle steamer of the line across its bow: in seven worlds
// the hulls of 31 pairs among 56 ships went through each other within six hours: on the lanes, in the turning basins that lie over
// each other off one pier, and over a ship lying at its berth). Near the player the physics of the hulls kept them apart and broke the
// timetables; far away they sat in each other. So for every port of a few worlds, every voyage the game sails (Ships.spec → Ships.build):
//   - over hours of the clock, a second apart, no two hulls overlap (their own rectangles, length × beam, asked here with no margin
//     and by another way than the game's own: the corners of each against the axes of both);
//   - no hull under way at sea or swinging round in a basin is over the water of a berth (beside a pier, as wide and as far in from
//     its end as the biggest ship of that kind of port lies): a ship lying there cannot give way;
//   - the timetable of a line is the same fact from either of its ports, and the periods of the voyages that share water divide the
//     longest of them (so what was checked over one common period holds for ever);
//   - nobody is cut out for it: a floor on the count of ships, and every ship still lies at its berth as long as it did before.
// And the question of two rectangles itself (Ships.lap) is asked of known pairs.
import { game } from './gen/load.mjs';
const W = await game(), GW = W.GENV.gw, R = 6, S = W.Ships, SEEDS = (process.argv[2] || '2,7,8,9,11,16,22,24,70').split(',').map(Number), HRS = +(process.argv[3] || 6);   // (9, 24: harbours whose timetable is made again with the trains of a railway span that opens, Ships.final)
let bad = 0, ships = 0, voyages = 0, lines = 0, two = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
// the corners of a hull at a pose, and do two such rectangles overlap (the separating axes of both)
const rect = (q, len, hw) => { const s = Math.sin(q[2]), k = Math.cos(q[2]); return [[len / 2, hw], [len / 2, -hw], [-len / 2, -hw], [-len / 2, hw]].map(([a, b]) => [q[0] + s * a + k * b, q[1] + k * a - s * b]); };
const over = (A, B) => { for (const Q of [A, B]) for (let i = 0; i < 4; i++) { const nx = Q[(i + 1) % 4][1] - Q[i][1], nz = -(Q[(i + 1) % 4][0] - Q[i][0]); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const d = p[0] * nx + p[1] * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const p of B) { const d = p[0] * nx + p[1] * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; } return true; };

// ---- the question of two rectangles ----
{
  const lap = (dx, dz, ya, la, wa, yb, lb, wb) => S.lap(dx, dz, ya, la, wa, yb, lb, wb);
  if (!lap(0, 0, 0, 50, 10, 1, 50, 10)) say('lap: two hulls on one spot do not overlap');
  if (lap(0, 61, 0, 50, 10, Math.PI / 2, 50, 10)) say('lap: a hull across the bow of another, a cell clear of it, overlaps');
  if (!lap(0, 59, 0, 50, 10, Math.PI / 2, 50, 10)) say('lap: a hull across the bow of another, a cell into it, does not overlap');
  if (lap(21, 0, 0, 50, 10, 0, 50, 10)) say('lap: two hulls side by side, a cell apart, overlap');
  if (!lap(19, 90, 0, 50, 10, 0, 50, 10)) say('lap: two hulls side by side, a cell into each other, do not overlap');
  // against the corners, on many poses
  let dif = 0; const rnd = W.hash2;
  for (let i = 0; i < 4000; i++) { const dx = (rnd(i, 1, 7) - .5) * 300, dz = (rnd(i, 2, 7) - .5) * 300, ya = rnd(i, 3, 7) * 6.28, yb = rnd(i, 4, 7) * 6.28, la = 20 + rnd(i, 5, 7) * 80, wa = 5 + rnd(i, 6, 7) * 20, lb = 20 + rnd(i, 7, 7) * 80, wb = 5 + rnd(i, 8, 7) * 20;
    if (lap(dx, dz, ya, la, wa, yb, lb, wb) !== over(rect([0, 0, ya], la * 2, wa), rect([dx, dz, yb], lb * 2, wb))) dif++; }
  if (dif) say(`lap: ${dif} of 4000 pairs of rectangles answered otherwise than their corners say`);
}

for (const seed of SEEDS) {
  const T = new W.Terr(seed, 120, 124, { site: ['town'], gw: GW }), hx = Math.floor(T.lx / 2 / W.ST_G), hz = Math.floor(T.lz / 2 / W.ST_G), t0 = performance.now(), tag = `seed ${seed}`; S.vg = new Map();
  const Ps = W.Port.around(T, hx, hz, R), all = new Map(), facts = new Map();
  for (const P of Ps) for (const sp of S.spec(T, P.gx, P.gz).vs) {
    const G = S.build(T, sp); if (!all.has(G)) all.set(G, new Set()); all.get(G).add(P.name);
    // the same fact from either port of a line
    const j = JSON.stringify([sp.T, sp.ph, sp.ship, sp.n]); if (facts.has(sp.id) && facts.get(sp.id) !== j) say(`${tag} ${sp.id}: its two ports tell different timetables: ${facts.get(sp.id)} and ${j}`); facts.set(sp.id, j);
  }
  const sh = []; for (const [G, ps] of all) { voyages++; if (G.kind === 'line') { lines++; if (G.n === 2) two++; } for (let i = 0; i < G.n; i++) sh.push([G, i, ps]); }
  ships += sh.length;
  // the periods of the voyages that share a port divide the longest of them, and nobody lies at a berth for less than its stay
  for (const [G, ps] of all) {
    for (const [H, qs] of all) { if (H === G || ![...ps].some(n => qs.has(n)) || H.T < G.T) continue; const k = H.T / G.T; if (Math.abs(k - Math.round(k)) > 1e-6) say(`${tag} ${G.id} (${[...ps].join(', ')}): its round trip of ${G.T.toFixed(1)} s does not divide the ${H.T.toFixed(1)} s of ${H.id} at the same port`); }
    for (const g of G.legs) if (g.k === 'dock' && g.T < W.SHIP_DWELL[G.kind] - 1e-6) say(`${tag} ${G.id}: at a berth for ${g.T.toFixed(0)} s, less than its stay of ${W.SHIP_DWELL[G.kind]} s`);
  }
  // no two hulls in the same water at the same time
  const seen = new Map(), o = sh.map(() => [0, 0, 0, 0, 0, 0]);
  for (let t = 0; t < HRS * 3600; t += 1) {
    for (let a = 0; a < sh.length; a++) S.pose(sh[a][0], sh[a][1], t, o[a]);
    for (let a = 0; a < sh.length; a++) for (let b = a + 1; b < sh.length; b++) {
      const A = sh[a][0], B = sh[b][0]; if (Math.hypot(o[a][0] - o[b][0], o[a][1] - o[b][1]) > (A.q.L + B.q.L) * 2.5 + 10) continue;
      if (!over(rect(o[a], A.q.L * 5, A.q.B * 2.5), rect(o[b], B.q.L * 5, B.q.B * 2.5))) continue;
      const k = A.id + '#' + sh[a][1] + ' × ' + B.id + '#' + sh[b][1], e = seen.get(k) || { n: 0, t, A, B, pa: sh[a][2], pb: sh[b][2], legs: new Set() }; e.n++; e.legs.add(A.legs[o[a][4]].k + '/' + B.legs[o[b][4]].k); seen.set(k, e);
    }
  }
  for (const e of seen.values()) say(`${tag}: a ${e.A.q.id} of ${e.A.q.L} m (${e.A.kind}, ${[...e.pa].join(' and ')}) and a ${e.B.q.id} of ${e.B.q.L} m (${e.B.kind}, ${[...e.pb].join(' and ')}) are in each other for ${e.n} s of ${HRS} h, first at ${e.t} s (legs ${[...e.legs].join(', ')})`);
  // no hull under way at sea or swinging round in a basin over the water of a berth
  const q = [0, 0, 0, 0, 0, 0];
  for (const [G] of all) {
    const len = G.q.L * 5, hw = G.q.B * 2.5 * .8, la = len * .46; let hit = null;
    for (let t = 0; t < G.T && !hit; t += 1) {
      S.pose(G, 0, t - G.ph, q); const g = G.legs[q[4]]; if (g.k !== 'sail' && g.k !== 'turn') continue; const s = Math.sin(q[2]), k = Math.cos(q[2]);
      for (const [a, b] of [[la, 0], [-la, 0], [len * .2, hw], [len * .2, -hw], [0, hw], [0, -hw], [-len * .3, hw], [-len * .3, -hw]]) {
        const x = q[0] + s * a + k * b, z = q[1] + k * a - s * b;
        for (const Q of Ps) { if (Math.abs(x - Q.x) > 1600 || Math.abs(z - Q.z) > 1600) continue; const [u, v] = W.Port.uv(Q, x, z), au = Math.abs(u); if (au > 18 && au <= 21 + W.PORT_BM[Q.kind] && v >= Q.PL - W.PORT_LM[Q.kind] - 14 && v <= Q.PL - 14) { hit = { Q, t, u, v, leg: g.k }; break; } }
        if (hit) break;
      }
    }
    if (hit) say(`${tag} ${G.id} (${G.q.id}, ${G.q.L} m): on a '${hit.leg}' leg at ${hit.t} s its hull is over the water of a berth of ${hit.Q.name} (${hit.u.toFixed(0)} across the pier, ${hit.v.toFixed(0)} of ${hit.Q.PL} along)`);
  }
  console.log(`${tag}: ${Ps.length} ports, ${all.size} voyages, ${sh.length} ships, ${HRS} h of the clock in ${Math.round(performance.now() - t0)} ms`);
}
if (!process.argv[2] && (ships < 45 || two < 6)) say(`only ${ships} ships and ${two} lines of two ships in the worlds of the test (45 and 6 at least: a timetable too strict cannot pass with nobody to meet)`);
console.log(bad ? `FAIL: ${bad} faults among ${ships} ships of ${voyages} voyages` : `✓ ${ships} ships of ${voyages} voyages (${lines} lines, ${two} of them with two ships): no two hulls in the same water over ${HRS} h of the clock, nobody under way over the water of a berth`);
process.exit(bad ? 1 : 0);
