// No road climbs steeper than a car can, whatever its junctions ask for (35_span.js Span.ease), without a browser:
//   node tools/grade.test.mjs   (env SEEDS, R: cells round the home)
// Every road and street of the network round the home of several worlds: the height between two points of its profile (16 cells
// apart) never changes by more than SP_CLIMB. Before build 389 two holds a few points apart (a crossing over a railway by the roundabout
// of a ring, a junction by the end of a road, a pontoon next to a high bank) left cliffs of up to 40 cells in 16: a voxel stair a car
// drove into.
import { load } from './roads.mjs';
import { GW } from './genv.mjs';   // the current generator version
const X = load(), SEEDS = (process.env.SEEDS || '20261129,7,123456,99,5150').split(',').map(Number), RAD = +(process.env.R || 3500);
const lim = 16 * .22 + .05; let roads = 0, bad = 0, worst = 0, pts = 0, kink = 0;
for (const seed of SEEDS) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }); T.at(0, 0); let n = 0;
  for (const r of X.Roads.list(T, -RAD, -RAD, RAD, RAD, 1)) {
    if (r.cls > 4) continue; roads++; n++;
    // the crests and the dips are rounded (Span.vc): the profile bends no sharper than its vertical curve, except where held points leave no room
    const v = [0, 24, 46, 64, 80][r.cls],   // (RD_CLS vl)
      K = 256 / Math.max(400, 4 * v * v / 62); if (!r.ring) for (let i = 1; i + 1 < r.n; i++) if (!r.br[i]) { pts++; if (Math.abs(r.hy[i - 1] - 2 * r.hy[i] + r.hy[i + 1]) > K + .05) kink++; }
    for (let i = 1; i < r.n; i++) { const d = Math.abs(r.hy[i] - r.hy[i - 1]); worst = Math.max(worst, d); if (d > lim) { bad++; if (bad <= 12) console.log(`FAIL seed ${seed} road ${r.key} (class ${r.cls}) point ${i}: ${r.hy[i - 1].toFixed(1)} → ${r.hy[i].toFixed(1)} at ${Math.round(r.px[i])}, ${Math.round(r.pz[i])}`); } }
  }
  console.log(`seed ${seed}: ${n} roads`);
}
console.log(`kinks sharper than the vertical curve: ${kink} of ${pts} points (${(kink / pts * 100).toFixed(1)}%, at most 2%)`); if (kink > pts * .02) bad++;
console.log(bad ? `FAILED: ${bad} steps steeper than ${lim.toFixed(2)} cells in 16` : `ok: ${roads} roads, the steepest step ${worst.toFixed(2)} cells in 16 (at most ${lim.toFixed(2)})`);
process.exit(bad ? 1 : 0);
