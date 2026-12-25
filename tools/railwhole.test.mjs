// The platform of a station is whole: node tools/railwhole.test.mjs      (no build, no browser)
// A loop is laid round a settlement whose level it cannot meet. The corner of that way round fell into the middle of the platform of the
// loop's own station: the line left the piece the station was placed on, and the station stood 212 cells away in a bend with a
// road under the standing train (seed 6). And a loop that only passed the town of another region crossed that town's own loop beside its
// platform, both held at the town's level: 13 cells of climb where a storey takes 24, a step of 56 cells in the track (seed 55).
// Rule: docs/ARCHITECTURE.md "The platform of a station is whole" (RL_WHOLE_GW, Rail.xhold). The whole network: tools/rail.test.mjs.
// GW=145 node tools/railwhole.test.mjs shows the worlds before the rule (the test fails there).
import assert from 'node:assert';
import { load } from './roads.mjs';
const X = load(), RL = X.Rail, GW = +(process.env.GW || (await import('./genv.mjs')).GW), STEP = X.RD_STEP;
const bad = []; let stations = 0, pairs = 0;
for (const seed of [6, 17, 55]) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }), placed = new Map(), slide = RL.slide;
  // where Rail.slide put each station last, and along which way
  RL.slide = function (T, N, w, tx, tz) { const u = slide.apply(this, arguments); if (w.s) placed.set(w.s, (placed.get(w.s) || []).concat([[w.x + tx * u, w.z + tz * u, tx, tz]])); return u; };
  try { T.at(0, 0); T._rn || X.Roads.init(T);
    const L = RL.list(T, -6400, -6400, 6400, 6400, 1);
    for (const r of L) {
      for (let i = 1; i < r.n; i++) { const d = Math.abs(r.hy[i] - r.hy[i - 1]); if (d > 1.1) bad.push(`seed ${seed} ${r.key}: a step of ${d.toFixed(1)} at ${Math.round(r.px[i])},${Math.round(r.pz[i])}`); }
      if (r.ln) continue;
      for (const q of r.st) { stations++;
        const x = r.px[q.i], z = r.pz[q.i], P = placed.get(q.s) || [], d = Math.min(...P.map(p => Math.hypot(p[0] - x, p[1] - z)));
        if (!(d <= 1.5 * STEP)) bad.push(`seed ${seed} ${r.key}: the station of ${q.s.name} stands ${Math.round(d)} cells from the place that was found for it`); }
      const h = RL.xhold && RL.xhold(T, r); pairs++; if (h) bad.push(`seed ${seed} ${r.key} crosses the railway of ${h.name} beside its platform, with no room for a storey`);
    }
  } finally { RL.slide = slide; }
}
assert.ok(stations >= 12, `the worlds have their stations: ${stations}`);
assert.deepEqual(bad, [], 'every station stands where it was placed and nothing crosses beside its platform');
console.log(`railwhole: ok (${stations} stations on ${pairs} loops)`);
