// v321: geography far from home (31_terrgeo.js): seas, rivers in their valleys; towns where people would put them (34_settle.js geoSite);
// roads through the mountains in lit tunnels (35_tunnel.js). Worlds since GENV.gw 24.
import { game, TOWN, LOAD } from './lib.mjs';
// tun(mode): the nearest tunnel at least 160 cells long; 'out' — from the cutting in front of its portal, 'in' — inside, along the road
// town(geo): the nearest settlement of that kind of place well out of the home's own scene, seen from over its water (river, coast) or from the slope above it (mount)
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.tun = mode => { const T = G.Walk.w.T, L = G.Tunnel.find(T, 0, 0, 9000).filter(o => o.t.L >= 160).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); if (!L.length) return 'no tunnel';
  const o = L[0], r = o.r, t = o.t, P = i => [r.px[i], r.pz[i], r.hy[i]];
  if (mode === 'in') { const i = Math.min(t.i1 - 3, t.i0 + 4), a = P(i), b = P(i + 3), l = r.cls >= 3 ? 9 : 4, ux = b[0] - a[0], uz = b[1] - a[1], ul = Math.hypot(ux, uz) || 1; camAt(a[0] + uz / ul * l, a[1] - ux / ul * l, a[2] + 15, b[0] + uz / ul * l, b[1] - ux / ul * l, a[2] + 13); }
  else { const i = Math.max(0, t.i0 - 9), a = P(i), b = P(t.i0); camAt(a[0], a[1], Math.max(a[2] + 30, T.at(a[0], a[1]) + 12), b[0], b[1], b[2] + 10); }
  return 'tunnel at ' + [o.x, o.z, o.y].map(Math.round) + ', ' + t.L + ' cells long, road class ' + r.cls; };
window.town = geo => { const T = G.Walk.w.T, S = G.Settle; let best = null;
  const M = geo === 'coast' ? 14 : 7; for (let gz = -M; gz <= M; gz++) for (let gx = -M; gx <= M; gx++) { const s = S.cell(T, gx, gz).s; if (s && s.geo === geo && Math.hypot(s.x - T.lx / 2, s.z - T.lz / 2) > 3600 && (!best || Math.hypot(s.x, s.z) < Math.hypot(best.x, best.z))) best = s; }
  if (!best) return 'no ' + geo; const s = best, R = s.R; let dx = 1, dz = 0;
  const p = geo === 'river' ? T.geoPull(s.x, s.z, 0, 0, 3000) : geo === 'coast' ? T.geoPull(s.x, s.z, 1, -60, 3000) : null;
  if (p) { dx = p[0] - s.x; dz = p[1] - s.z; } else { let lo = 1e9; for (let a = 0; a < 6.28; a += .5) { const h = T.at(s.x + Math.cos(a) * R * 2, s.z + Math.sin(a) * R * 2); if (h < lo) { lo = h; dx = Math.cos(a); dz = Math.sin(a); } } }
  const l = Math.hypot(dx, dz) || 1, D = p ? l + R * 1.2 : R * 1.9, cx = s.x + dx / l * D, cz = s.z + dz / l * D, f = p ? .3 : 0;   /* by the water: from beyond it, looking at the waterfront */
  camAt(cx, cz, Math.max(s.y + R * (p ? 1.1 : .75), T.at(cx, cz) + 40), s.x + dx * f, s.z + dz * f, s.y); return geo + ' town ' + s.name + ' at ' + [s.x, s.z, s.y] + ', R ' + R; }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
export default {
  scenes: [
    { id: 'geo', start: START({ ...TOWN }, 20261139), shots: [
      { name: 'tunnel-portal', title: 'A road goes into a ridge: the cutting, then the stone portal of a tunnel', steps: go(`tun('out')`) },
      { name: 'tunnel-inside', title: 'Inside the tunnel: an arched concrete tube, lamps in the crown and in the walls, walkways on both sides', steps: go(`tun('in')`) },
      { name: 'town-river', title: 'A town on a river bank: the river runs along its quay', steps: go(`town('river')`) },
      { name: 'town-coast', title: 'A town on the sea coast', steps: go(`town('coast')`) },
      { name: 'town-mountain', title: 'A town levelled into a mountain valley', steps: go(`town('mount')`) },
      { name: 'town-lake', title: 'A town on a lake shore', steps: go(`town('lake')`) },
    ] },
  ],
};
