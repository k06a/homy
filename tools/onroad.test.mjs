// A way keeps right on a road however it was found: node tools/onroad.test.mjs
//   SEEDS=n worlds (default 10) · V=1 prints every case
// A car's way is laid along the roads of the network, each point with the lane of its road (Navi.build), and off the roads by one search
// over the land (Navi.off*, Navi.gap), whose points carry no lane. That search takes the paved cells of a road where they go its way, on
// whichever side of the road they lie: the last stretch of a way to a place on open land ran on along the road for 76 cells, drifting
// over the oncoming lane to the far edge, before it left (tools/keepright.test.mjs, seed 20261140, "way far E", at 2711,106: 18 cells
// left of the middle of a two-way road).
// The rule (Navi.onRoad): a stretch off the roads that runs along a road hands that run back to the road: its points become the points
// of the road with the lane of the road, as the legs along the network have them. A stretch that only crosses a road stays as it is.
// What is checked, on real roads of real worlds (two-way roads between settlements, a piece of five points clear of both ends):
//   1. a line that starts on the axis, drifts to the far left of the road over five points and leaves it: after onRoad and Navi.lane
//      every look along the piece lies right of the middle, seen along the way; the same driven the other way;
//   2. a line that crosses the road at a right angle is returned as it was;
//   3. the ends of the line are kept.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
const W = await game(), N = +process.env.SEEDS || 10, V = process.env.V;
const SITES = [['town'], ['town', 'mount'], ['river'], ['town', 'lake'], ['mount'], ['town', 'sea']];
const list = [[20261140, ['town']], ...seeds(N - 1, 311).map((s, i) => [s, SITES[(i + 1) % SITES.length]])];
let bad = 0, roads = 0, looks = 0; const fail = m => { bad++; if (bad <= 20) console.log('✗ ' + m); };
for (const [seed, site] of list) {
  const K = world(W, seed, { spec: { site, biome: 'meadow', town: 2 } }), T = K.T, Nv = K.G.Navi, R = W.Roads; let k = 0;
  for (const r of R.list(T, -4000, -4000, 4000, 4000, 1)) {
    if (r.rail || r.ring || !(r.cls >= 2 && r.cls <= 4) || r.n < 16 || k >= 6) continue;
    const i0 = Math.floor(r.n / 2) - 3, i1 = i0 + 5, w = K.G.RD_CLS[r.cls].w, id = `seed ${seed} ${JSON.stringify(site)} road ${r.key} (class ${r.cls}) points ${i0}..${i1}`;
    const tan = i => { const a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1), x = r.px[b] - r.px[a], z = r.pz[b] - r.pz[a], d = Math.hypot(x, z) || 1; return [x / d, z / d]; };
    // (the land must name this road along the whole piece: a junction or another road alongside is another test)
    // (T.rd on the axis: the land keeps the last road it named in T.rdr, and names none where this one runs in a tunnel)
    let own = true; for (let i = i0; i <= i1; i++) for (const o of [-.8, 0, .8]) { const [ux, uz] = tan(i); T.at(r.px[i] + uz * w * o, r.pz[i] - ux * w * o); if (T.rdr !== r || !o && !T.rd) own = false; } if (!own) continue; roads++; k++;
    // lateral place of a point of the way against the axis, positive to the right of the way's own heading; null off the piece
    const lat = (q, yaw) => { let best = null; for (let i = i0; i < i1; i++) { const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, ll = dx * dx + dz * dz, t = ((q.x - ax) * dx + (q.z - az) * dz) / ll; if (t < 0 || t > 1) continue; const d = ((q.x - ax) * -dz + (q.z - az) * dx) / Math.sqrt(ll), dot = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.sqrt(ll); if (!best || Math.abs(d) < Math.abs(best.d)) best = { d, dot }; } return best && Math.abs(best.dot) > .9 && Math.abs(best.d) <= w ? best.d * Math.sign(best.dot) : null; };
    for (const dir of [1, -1]) {
      const a = dir > 0 ? i0 : i1, b = dir > 0 ? i1 : i0, [tx, tz] = tan(b), lx = tz * dir, lz = -tx * dir;   // (the left of the way's heading at b)
      // 1. from the axis at a, over to the far left by b, then off the road on that side
      const P = [[r.px[a], r.pz[a]], [r.px[b] + lx * w * .8, r.pz[b] + lz * w * .8], [r.px[b] + lx * (w + 90) + tx * dir * 40, r.pz[b] + lz * (w + 90) + tz * dir * 40]];
      const Q = Nv.onRoad ? Nv.onRoad(T, P) : P, l = Nv.line(Nv.lane(Q)); let n = 0, left = 0, worst = 0;
      for (let s = 6; s < l.L - 6; s += 2) { const q = Nv.at(l, s), d = lat(q, q.yaw); if (d == null) continue; n++; looks++; if (d < .75) { left++; worst = Math.min(worst, d); } }
      if (V) console.log(`${id} ${dir > 0 ? 'there' : 'back'}: ${P.length} → ${Q.length} points, ${n} looks along the piece, ${left} not on the right`);
      if (n < 12) fail(`${id}: only ${n} looks of the way lie along the piece`);
      if (left) fail(`${id}, driven ${dir > 0 ? 'up' : 'down'} the road: ${left} of ${n} looks are not on the right-hand side (${(-worst).toFixed(1)} cells left of the middle at worst)`);
      if (Q[0] !== P[0] || Q[Q.length - 1] !== P[P.length - 1]) fail(`${id}: the ends of the line were changed`);
    }
    // 2. straight across
    { const m = (i0 + i1) >> 1, [tx, tz] = tan(m), P = [[r.px[m] + tz * (w + 60), r.pz[m] - tx * (w + 60)], [r.px[m] - tz * (w + 60), r.pz[m] + tx * (w + 60)]], Q = Nv.onRoad ? Nv.onRoad(T, P) : P;
      if (Q.length !== P.length || Q.some((q, i) => q[0] !== P[i][0] || q[1] !== P[i][1] || q[2] != null)) fail(`${id}: a line straight across the road was changed (${P.length} → ${Q.length} points)`); }
  }
  forget(K);
}
console.log(`${list.length} worlds, ${roads} roads, ${looks} looks along them`);
if (roads < 6) fail(`only ${roads} roads tried: the test has lost its worlds`);
console.log(bad ? `FAIL ${bad}` : 'ok   a stretch off the roads that runs along a road keeps to its right-hand side'); process.exit(bad ? 1 : 0);
