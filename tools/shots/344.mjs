// v344: junctions that stand close together agree on their heights (35_track.js Rail.junc with Xing.jpin), ramps bridge the lanes they cross
// and stay level with their road while the two asphalts overlap (35_span.js ramp): the camera at a driver's eyes on the road, looking along it
import { game, TOWN, LOAD } from './lib.mjs';
// road(key, x, z, back): the camera on road `key` (a main road or a ramp) `back` points before its point nearest to (x, z), looking along it
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.road = (key, x, z, back) => { const T = G.Walk.w.T, X = G.Xing; let r = G.Roads.list(T, x - 400, z - 400, x + 400, z + 400, 1).find(q => q.key === key);
  if (!r) for (const { j } of X.find(T, x, z, 900)) for (const q of X.ramps(T, T._rn, j)) if (q.key === key) r = q; if (!r) return 'no road ' + key;
  const f = X.near(r, x, z), a = f - back, [px, pz] = X.pt(r, a), [tx, tz] = X.pt(r, f + 1); camAt(px, pz, X.hy(r, a) + 9, tx, tz, X.hy(r, f + 1) + 6); return key + ' at ' + [x, z]; }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
export default {
  scenes: [
    { id: 'roads', start: START(TOWN, 20261129), shots: [
      { name: 'rail-by-interchange', title: 'Leaving an interchange the road meets the railway at the level the interchange holds it (it was a cliff of 24 blocks down to an underpass)', steps: go(`road('e2147254273:2147319810', -4944, 2759, 5)`) },
      { name: 'ramp-over-lane', title: 'A ramp passes over a village lane on a short bridge (there was a hole down to the lane)', steps: go(`road('xe2147778557:2147647486|o2147647486@4727,-2856:1', 4642, -3061, 3)`) },
      { name: 'ramp-beside-road', title: 'Where a ramp still overlaps its road it stays level with it: no kerb across the ramp', steps: go(`road('xe2147319807:2147254273|o2147319807@-3894,-90:0', -4101, -50, 3)`) },
    ] },
  ],
};
