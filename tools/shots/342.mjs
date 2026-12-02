// v342: no cliffs and no steps where a road meets a deck (35_span.js ease, apply): the camera at a driver's eyes on the road, looking along it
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
      { name: 'road-between-roundabouts', title: 'Between two roundabouts at different heights the road climbs at 1 in 10 (it was a cliff of 9 blocks)', steps: go(`road('e2147123198:2147319807', -7951, -878, 3)`) },
      { name: 'ramp-onto-deck', title: 'A ramp of a diamond runs onto its deck without a step', steps: go(`road('xe2147319807:2147254273|o2147319807@-3894,-90:0', -4055, -32, 2)`) },
    ] },
  ],
};
