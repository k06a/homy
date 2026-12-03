// Interchanges and junctions, driven and looked at without a browser (src/game/35_span.js: Xing, Xplan).
//   node tools/xing.test.mjs            — over many seeds: every road and ramp around every junction is driven along its axis, every
//                                         point around it is looked at; faults are counted and listed
//   SEEDS=1,2 GW=46 V=1 node tools/xing.test.mjs   — some seeds, worlds of an older generator (default: the current GENV.gw), every fault
// Faults:
//   step   — along its own axis a road's surface (its deck, or the land laid to it) jumps more than a car climbs (a deck that ends in the
//            air, a ramp that meets its road a storey off, a cliff between two holds)
//   lost   — along its axis a road has no surface of its own and none of another road at its height (it ends abruptly, a hole)
//   clash  — two roads at one point less than a vehicle's height apart but not level (a deck over a road a car cannot pass under,
//            a lane over a lane)
//   close  — two junctions whose footprints overlap (planned one by one, they fight over the same ground)
// Ratchet: for the current generator every seed has a ceiling per fault (LIM, its count at the last change). Over it the test fails,
// under it the test asks to lower the ceiling in the same PR, so the faults only ever go down.
// @parts SEEDS=20261139,20261140,7,99,123456,5150,4242,1,2,3,4,5
import fs from 'node:fs';
import { load } from './roads.mjs';
const X = load(), G = X.ST_G, A = +(process.env.A || 3), V = process.env.V;
const SEEDS = (process.env.SEEDS || '20261139,20261140,7,99,123456,5150,4242,1,2,3,4,5').split(',').map(Number), GW = +(process.env.GW || /gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8').match(/const GENV = .*/)[0])[1]);
// [step, lost, clash, close] per seed, worlds of gw 90 (settlements by rank, SIZE_GW: another layout of places, roads and loops, so the
// counts are those of its sample). One open class of the junction planner is left: seed 1 clash 335 was one flyover decided where the
// road is held by a roundabout nearer than its ramp needs (loop rl2147516416 under the highway of two adjacent cities, 5 points from a
// station), gone since gw 97: the station keeps the run of a climb from such a highway (Rail.slide, RL_OVER_GW); seed 4242 lost 1 (gw 93: a crossing is decided inside what holds
// its roads, Xplan.fit; the half step of a tunnel before its first point is the road's surface). Every other count of the old sample went to 0.
// Seed 3 clash 8 is not a junction's fault and not a new one: a road between two villages (e2147713024:2147713025) lies on a deck 3 cells
// over the bed of line ln2147516416 beside its station at Montilla (4829,1160 on). The same 8 points are there in worlds of gw 97;
// since gw 100 the road of that station meets the ring road in a roundabout at 4597,1260, and the place came into the 260 cells this
// test looks at round a junction (7 points since gw 103: the roundabout is at 4673,994). A class of the crossing rules (a road over a track beside a station), next with the railway's findings.
const LIM = { 20261139: [0, 0, 0, 0], 20261140: [0, 0, 0, 0], 7: [0, 0, 0, 0], 99: [0, 0, 0, 0], 123456: [0, 0, 0, 0], 5150: [0, 0, 0, 0], 4242: [0, 1, 0, 0], 1: [0, 0, 0, 0], 2: [0, 0, 0, 0], 3: [0, 0, 7, 0], 4: [0, 0, 0, 0], 5: [0, 0, 0, 0] }, LIM_GW = 56;
const CLR = 15, STEP = 2.6;   // a car is 9-10 cells tall (a bus 13): under a deck less than 15 over a road it hits; a car climbs a step of 2 cells (8 voxels) at most
const tot = { step: 0, lost: 0, clash: 0, close: 0, J: 0, ramps: 0 }, kinds = {}, worst = [];
const t0 = performance.now(), per = {};
for (const seed of SEEDS) {
  const t1 = { ...tot };
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }); T.at(0, 0); const N = T._rn;
  const J = X.Xing.find(T, 0, 0, A * G).filter(o => o.j.ty !== 0 || o.j.plan);
  // a surface at (x, z): [road, y] of every road whose asphalt (or deck) is there
  let tnY = 0;   // the floor of a tunnel under the point surf() looked at last
  const surf = (x, z) => { T.q = 0; T.dk = null; T.rdb = 0; const h = T.at(x, z), out = []; tnY = T.tn || 0; if (T.rd && T.rdg && T.rdr && T.rd !== 5) out.push([T.rdr, h]); if (T.dk) for (const e of T.dk) if (e.d <= e.r.w && e.r.cls !== 5) out.push([e.r, e.y]); return out; };
  const seen = new Set();
  for (const o of J) {
    const j = o.j, name = o.name, at = `${seed} ${name} ${o.x | 0},${o.z | 0}`, f = { step: 0, lost: 0, clash: 0 };
    kinds[name] = (kinds[name] || 0) + 1; tot.J++;
    const R = j.plan ? j.plan.R : 260, roads = [j.A, j.B].concat(X.Xing.ramps(T, N, j)); tot.ramps += roads.length - 2;
    // along every road of the junction
    for (const r of roads) {
      if (!r.hy) X.Span.prof(T, N, r); let py = null, pl = 0;
      for (let i = 0; i + 1 < r.n; i++) for (let u = 0; u < 8; u++) {
        const t = u / 8, x = r.px[i] + (r.px[i + 1] - r.px[i]) * t, z = r.pz[i] + (r.pz[i + 1] - r.pz[i]) * t; if (Math.hypot(x - o.x, z - o.z) > R) { py = null; continue; }
        const key = r.key + ':' + i + ':' + u; if (seen.has(key)) continue; seen.add(key);
        const y0 = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t, S = surf(Math.round(x), Math.round(z)); let me = S.find(s => s[0] === r);
        if (!me) { const oth = S.find(s => Math.abs(s[1] - y0) < 3); if (!oth) { const lc = N.lc; if (r.tn && r.tn[i] || tnY && Math.abs(tnY - y0) < 3 || lc && lc.isl && lc.isl.some(o => Math.hypot(x - o.x, z - o.z) < o.ri + 3)) { py = null; continue; }   // (a tunnel: by the flag of the road's point, or the land has the floor of one at the road's height there, since a tunnel begins half a step before its first point; the island of a roundabout the road goes round)
          pl++; if (pl === 2) { f.lost++; if (V) console.log('  lost', r.key.slice(0, 40), Math.round(x), Math.round(z), 'y', y0.toFixed(1), S.map(s => s[1].toFixed(1)).join('/')); } py = null; continue; } me = oth; }
        pl = 0; if (py != null && Math.abs(me[1] - py) > STEP) { f.step++; if (V) console.log('  step', r.key.slice(0, 40), Math.round(x), Math.round(z), py.toFixed(1), '->', me[1].toFixed(1)); }
        py = me[1];
      }
    }
    // every point around it
    for (let z = o.z - R; z <= o.z + R; z += 4) for (let x = o.x - R; x <= o.x + R; x += 4) {
      if (Math.hypot(x - o.x, z - o.z) > R) continue; const k = Math.round(x / 4) + ',' + Math.round(z / 4); if (seen.has(k)) continue; seen.add(k);
      const S = surf(Math.round(x), Math.round(z)); if (S.length < 2) continue;
      for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { const d = Math.abs(S[a][1] - S[b][1]); if (S[a][0] !== S[b][0] && d > 2 && d < CLR) { f.clash++; if (V) console.log('  clash', S[a][0].key.slice(0, 30), S[b][0].key.slice(0, 30), x | 0, z | 0, d.toFixed(1)); a = S.length; break; } }
    }
    for (const k in f) tot[k] += f[k];
    const s = f.step + f.lost + f.clash; if (s) worst.push([s, at, f]);
  }
  // junctions planned on top of each other: two crossings this close belong to one node (planned together, 35_span.js Xplan)
  const nodeOf = j => N.xn && N.xn.get(j.key);
  for (let a = 0; a < J.length; a++) for (let b = a + 1; b < J.length; b++) { const p = J[a], q = J[b], d = Math.hypot(p.x - q.x, p.z - q.z); if (p.j !== q.j && d < 120 && !(nodeOf(p.j) && nodeOf(p.j) === nodeOf(q.j))) { tot.close++; if (V) console.log('  close', seed, p.name, q.name, d | 0); } }
  per[seed] = ['step', 'lost', 'clash', 'close'].map(k => tot[k] - t1[k]);
  console.log(`seed ${seed}: ${J.length} junctions, faults ${JSON.stringify(per[seed])}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}
worst.sort((a, b) => b[0] - a[0]); for (const w of worst.slice(0, 15)) console.log('  ', w[1], JSON.stringify(w[2]));
console.log('kinds', JSON.stringify(kinds));
console.log(`junctions ${tot.J}, ramps ${tot.ramps}: steps ${tot.step}, lost ${tot.lost}, clashes ${tot.clash}, close ${tot.close}`);
let bad = 0;
if (GW >= LIM_GW) for (const seed in per) {   // a later gw that does not plan junctions anew (gw 57: the coarse decisions without lava) keeps the ceilings
  const lim = LIM[seed]; if (!lim) { if (per[seed].some(v => v)) { bad++; console.log(`seed ${seed}: no ceiling, faults ${per[seed]}`); } continue; }
  per[seed].forEach((v, i) => { const k = ['step', 'lost', 'clash', 'close'][i]; if (v > lim[i]) { bad++; console.log(`FAIL seed ${seed}: ${k} ${v} > ceiling ${lim[i]}`); } else if (v < lim[i]) console.log(`seed ${seed}: ${k} ${v} < ceiling ${lim[i]}, lower it in LIM`); });
} else bad = tot.step + tot.lost + tot.clash + tot.close;
process.exit(bad ? 1 : 0);
