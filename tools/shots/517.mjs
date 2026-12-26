// Settlements of every size (worlds since GENV.gw SIZE_GW, src/game/34_settle.js): a hamlet, a village, a town and a city of one world from
// the same height, and the big map with the highways between the neighbouring cities (Roads.trunk)
import { game, TOWN, LOAD } from './lib.mjs';
// PL(kind): the nearest place of that kind to the home ('hamlet', 'village', 'town', 'city'); SKY(d, h, a): the camera d cells from its
// middle in the direction a, h cells above it, looking at the middle
const LIB = `window.PL = (kind) => { const W = G.Walk, w = W.w, p = W.p, hx = Math.floor(p.x / 1600), hz = Math.floor(p.z / 1600); let s = null; for (let gz = -9; gz <= 9; gz++) for (let gx = -9; gx <= 9; gx++) { if (G.Settle.kmax(w.T, hx + gx, hz + gz) < 0) continue; const q = G.Settle.cell(w.T, hx + gx, hz + gz).s; if (!q) continue; const k = q.ham ? 'hamlet' : ['village', 'town', 'city'][q.kind]; if (k !== kind) continue; if (!s || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(s.x - p.x, s.z - p.z)) s = q; } G.__s = s; if (!s) return 'none'; const P = G.Settle.plan(w, s); return kind + ' ' + s.name + ' R ' + s.R + ' buildings ' + P.bld.length; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SKY = (d, h, a) => { const p = G.Walk.p, s = G.__s, cx = s.wv ? s.wv.cx : s.x, cz = s.wv ? s.wv.cz : s.z; p.fly = true; p.x = cx + Math.sin(a) * d; p.z = cz - Math.cos(a) * d; p.y = s.y + h; p.yaw = Math.atan2(cx - p.x, cz - p.z); p.pitch = -Math.atan2(h, d); G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); return SETH(10.5) })()`;
const scene = (id, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, day, 'wait:3000'], shots });
const sky = (kind, name, title, d, h, a, note) => ({ name, title, note, steps: [`PL('${kind}')`, `SKY(${d}, ${h}, ${a})`, LOAD, 'wait:20000'] });
export default { scenes: [
  scene('small', [sky('hamlet', 'size-hamlet', 'A hamlet: a handful of farmsteads where two tracks meet, no landmark and no shop', 150, 330, .6, 2),
    sky('village', 'size-village', 'A village from the same height: a dozen houses at a fork of lanes', 150, 330, .6, 1)]),
  scene('big', [sky('town', 'size-town', 'A town from the same height: its square and the first streets round it', 150, 330, .6, 1),
    sky('city', 'size-city', 'A city from the same height: it runs out of the picture', 150, 330, .6, 1)]),
  scene('map', [{ name: 'size-map', title: 'The big map round a city: its ring and the highway (orange) to the neighbouring city, ordinary roads (white) to the towns', note: 3, steps: ["PL('city')", 'SKY(150, 330, .6)', 'size:1180,820', '(()=>{ G.BigMap.open(); G.BigMap.zoom(64, null, null, true); return 1 })()', 'wait:20000', LOAD, 'wait:20000', LOAD, 'wait:10000'] }]),
] };
