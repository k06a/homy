// v315: a footpath never overwrites a car road where the two cross (35_roads.js and 35_span.js lay); the navigator's way goes round
// the island of a roundabout (73_navi.js isle). The shots find, at run time, the crossing nearest to a point where the old code laid the footpath over the road (seed 20261101).
import { game, TOWN, LOAD } from './lib.mjs';
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.xing = (D, H, ax = 0, az = 0, R = 2000, only) => { const T = G.Walk.w.T, Rd = G.Roads, rs = Rd.list(T, -R, -R, R, R, true).filter(r => r.cls <= 3), fs = Rd.paths(T, -R, -R, R, R); let best = null;
  const X = (ax, az, bx, bz, cx, cz, dx, dz) => { const ex = bx - ax, ez = bz - az, fx = dx - cx, fz = dz - cz, q = ex * fz - ez * fx; if (Math.abs(q) < 1e-9) return null; const s = ((cx - ax) * fz - (cz - az) * fx) / q, u = ((cx - ax) * ez - (cz - az) * ex) / q; return s >= 0 && s <= 1 && u >= 0 && u <= 1 ? [ax + ex * s, az + ez * s, Math.atan2(ez, ex), s] : null; };
  for (const f of fs) for (const r of rs) { if (f.x0 > r.x1 || f.x1 < r.x0 || f.z0 > r.z1 || f.z1 < r.z0) continue;
    for (let i = 0; i + 1 < r.n; i++) { if (r.br && (r.br[i] || r.br[i + 1])) continue; const a0 = Math.min(r.px[i], r.px[i + 1]), a1 = Math.max(r.px[i], r.px[i + 1]), b0 = Math.min(r.pz[i], r.pz[i + 1]), b1 = Math.max(r.pz[i], r.pz[i + 1]);
      for (let j = 0; j + 1 < f.n; j++) { if (Math.max(f.px[j], f.px[j + 1]) < a0 || Math.min(f.px[j], f.px[j + 1]) > a1 || Math.max(f.pz[j], f.pz[j + 1]) < b0 || Math.min(f.pz[j], f.pz[j + 1]) > b1) continue;
        const p = X(r.px[i], r.pz[i], r.px[i + 1], r.pz[i + 1], f.px[j], f.pz[j], f.px[j + 1], f.pz[j + 1]); if (!p) continue; const d = Math.hypot(p[0] - ax, p[1] - az);
        if ( (!best || d < best.d)) best = { d, x: p[0], z: p[1], a: p[2], y: r.hy ? r.hy[i] + (r.hy[i + 1] - r.hy[i]) * p[3] : T.at(p[0], p[1]) }; } } }
  if (!best || only) return best ? Math.round(best.x) + "," + Math.round(best.z) + " d " + Math.round(best.d) : "no crossing r" + rs.length + " f" + fs.length; const c = Math.cos(best.a), s = Math.sin(best.a);
  camAt(best.x - c * D * .8 + s * D * .6, best.z - s * D * .8 - c * D * .6, best.y + H, best.x, best.z, best.y); return 'crossing at ' + Math.round(best.x) + ',' + Math.round(best.z) + ' rd ' + T.at(best.x, best.z) + '/' + T.rd; }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
export default {
  scenes: [
    { id: 'path-crossing', start: START(TOWN, 20261101), shots: [
      { name: 'footpath-crosses-road', title: 'A footpath crosses a country track: the track stays whole (before, the footpath took over 14 cells of it, and cars and the navigator saw a gap in the road)', steps: go(`xing(46, 40, -402, -1221)`) },
      { name: 'footpath-crosses-road-close', title: 'The same crossing close up: the track runs on through the crossing, the footpath meets it at its edge', steps: go(`xing(18, 14, -402, -1221)`) },
    ] },
  ],
};
