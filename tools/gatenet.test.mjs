// Every road that ends at a settlement is joined to its streets: node tools/gatenet.test.mjs
//   SEEDS=n worlds (default 12) · GW=<n> the world version · V=1 lists every settlement · SEED=<n> one world (the critics' world of that seed)
// A road of the network ends at the edge of a settlement, and from there a street of the plan carries it on (Edge.gates names the
// places). Three plans lost that street (found 2026-12-03 from one cut way of the reach critic, then counted over 48 worlds: 11 of
// 1282 roads into villages, 1 of 742 into towns, 0 of 357 into cities):
//   · a village that is one estate: the way round its wall went by six points and asked the land as nature left it, so a road that
//     came in on its own embankment over a pond, or a corner of the wall on a bank, left no way round and the lane ended at the wall
//     (Gründorf, seed 933894223 at -3852,4537; Granvik, seed 2760248808, two of its three roads);
//   · a village with an estate beside its streets: the estate cut back the lane a road came in by (Little Burford, seed 824891632
//     at 764,-1055);
//   · a town whose road came in beside the avenue of the road from home: it was given to the axis of the plan on that side, which
//     is not built there (Yuncheng, seed 1339924007 at -2337,-1738).
// The rule (GATE_IN_GW, 34_vill.js): a road is brought in by a street that reaches it, whatever else the plan lays out.
// What is checked: the carriageways of each plan (Settle.way, the rule of the car nets) fall into pieces (cells that touch, a gate
// of an estate, JOIN cells of fence line, counted as touching); the biggest piece is the net of the settlement, and every road gate
// must lie within NEAR cells of it.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 12, V = process.env.V, R = 5000, NEAR = 12, JOIN = 4, KIND = ['village', 'town', 'city'];
const list = process.env.SEED ? [+process.env.SEED] : [1339924007, 824891632, 987654321, ...seeds(N - 3, 4411)];
const NB = []; for (let j = -JOIN; j <= JOIN; j++) for (let i = -JOIN; i <= JOIN; i++) if (i || j) NB.push([i, j]);
let bad = 0; const tot = [[0, 0], [0, 0], [0, 0]], fail = m => { bad++; console.log('✗ ' + m); };
// the pieces of the carriageways of plan P: [C: the piece of each cell (0 none), the biggest piece]
function pieces(P, vil) {
  const S = P.S, C = new Int32Array(S * S), Q = new Int32Array(S * S), way = new Uint8Array(S * S); let nc = 0, big = 0, bn = 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) way[j * S + i] = W.Settle.way(P, vil, P.ox + i, P.oz + j) ? 1 : 0;
  for (let k0 = 0; k0 < S * S; k0++) { if (!way[k0] || C[k0]) continue; nc++; let h = 0, t = 0; Q[t++] = k0; C[k0] = nc;
    while (h < t) { const c = Q[h++], ci = c % S, cj = (c - ci) / S; for (const [di, dj] of NB) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= S || j >= S) continue; const k = j * S + i; if (way[k] && !C[k]) { C[k] = nc; Q[t++] = k; } } }
    if (t > bn) { bn = t; big = nc; } }
  return [C, big, nc, bn];
}
for (const seed of list) {
  let K; try { K = world(W, seed, { spec: { gw } }); } catch (e) { fail(`seed ${seed}: the world threw ${e.message}`); continue; }
  const T = K.T, L = K.L; T.q = 0;
  for (const s of W.Settle.over(T, -R, -R, R, R, [])) {
    if (s.ham) continue; let P, gs; try { P = W.Settle.plan(L, s); gs = W.Edge.gates(T, s).filter(g => g.k === 'road'); } catch (e) { fail(`${K.id}: ${s.name} threw ${e.message}`); continue; }
    if (!gs.length) continue; const [C, big, nc, bn] = pieces(P, s.kind === 0), S = P.S; let off = 0;
    for (const g of gs) { tot[s.kind][0]++; const x = Math.round(g.x) - P.ox, z = Math.round(g.z) - P.oz; let d = Infinity;
      for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) { const ii = x + i, jj = z + j; if (ii < 0 || jj < 0 || ii >= S || jj >= S) continue; if (C[jj * S + ii] === big) d = Math.min(d, Math.hypot(i, j)); }
      if (d <= NEAR) continue; off++; tot[s.kind][1]++;
      console.log(`  ${K.id}: ${KIND[s.kind]} ${s.name} at ${s.x},${s.z}: the road ${g.id} (class ${g.c}) comes in at ${Math.round(g.x)},${Math.round(g.z)}, the streets of the settlement are ${d === Infinity ? 'over 40' : d.toFixed(0)} cells away`); }
    if (V) console.log(`  ${K.id}: ${KIND[s.kind]} ${s.name}: ${gs.length} roads, ${off} not joined; ${nc} pieces of carriageway, the net ${bn} cells`);
  }
  forget(K);
}
const n = tot[0][0] + tot[1][0] + tot[2][0], o = tot[0][1] + tot[1][1] + tot[2][1];
console.log(`gw ${gw}: ${list.length} worlds, roads that end at a settlement and are not joined to its streets: ` + tot.map((t, k) => `${KIND[k]} ${t[1]} of ${t[0]}`).join(', '));
if (!process.env.SEED && n < 400) fail(`only ${n} roads looked at: the test has lost its worlds`);
if (o) fail(`${o} roads end at a settlement with no street to its net`);
console.log(bad ? `FAIL ${bad}` : 'ok   every road that ends at a settlement is joined to its streets'); process.exit(bad ? 1 : 0);
