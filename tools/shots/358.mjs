// v358: the front door of a village house looks onto the street (worlds since GENV.gw 35): a porch no longer pushes the door round to the back
// (A.doors took its open piers for a wall), and a house turns its front to the street of its slot (src/game/34_settle.js PRC_GW, tools/front.test.mjs)
import { game, TOWN, LOAD } from './lib.mjs';
// TW(): the nearest village, its plan in G.__P. PORCH(i): the camera in the street before the i-th house with a porch (nearest the middle
// first), at eye height, looking at its door. FRONT(i): the same for the i-th house of any kind. RUNW(n): n frames with the camera held
const LIB = `window.TW = () => { const W = G.Walk, w = W.w; let s = null; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.kind === 0 && (!s || Math.hypot(q.x, q.z) < Math.hypot(s.x, s.z))) s = q; } G.__s = s; G.__P = G.Settle.plan(w, s); return s.name + ' ' + (s.vg ? s.vg.ty : '?') + ' ' + s.cu + ' R ' + s.R; };
window.HOUSES = pr => { const s = G.__s, V = s.vg, cx = V ? V.cx : s.x, cz = V ? V.cz : s.z; return G.__P.bld.map(b => ({ v: b.vols.find(w => !w.lo && w.y0 <= 3 && w.door >= 0 && !(w.F && w.F.pr)), p: b.vols.find(w => w.F && w.F.pr && !w.y0) })).filter(h => h.v && (!pr || h.p)).sort((a, b) => Math.hypot((a.v.x0 + a.v.x1) / 2 - cx, (a.v.z0 + a.v.z1) / 2 - cz) - Math.hypot((b.v.x0 + b.v.x1) / 2 - cx, (b.v.z0 + b.v.z1) / 2 - cz)); };
window.AT = (h, d) => { const v = h.v, p = G.Walk.p, FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0], k = v.door, mx = k === 1 ? v.x1 : k === 3 ? v.x0 : (v.x0 + v.x1) / 2, mz = k === 0 ? v.z0 : k === 2 ? v.z1 : (v.z0 + v.z1) / 2; p.fly = true; p.x = mx + FX[k] * d + FZ[k] * d * .35; p.z = mz + FZ[k] * d - FX[k] * d * .35; p.y = G.__s.y + 12; p.yaw = Math.atan2(mx - p.x, mz - p.z); p.pitch = -.12; G.__cam = [p.x, p.y, p.z]; return k; };
window.PORCH = i => { const h = HOUSES(1); return h.length ? AT(h[Math.min(i, h.length - 1)], 62) + ' of ' + h.length : 'none'; };
window.FRONT = i => { const h = HOUSES(0); return AT(h[Math.min(i, h.length - 1)], 70) + ' of ' + h.length; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return TW() })()`;
const scene = (id, seed, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, seed), LIB, day, 'wait:3000'], shots });
const at = (name, title, f) => ({ name, title, steps: [f, LOAD, 'RUNW(30)', 'wait:15000'] });
export default { scenes: [
  scene('village', 20261158, [at('porch-front-1', 'A village house with a porch: the door is under the porch, facing the street', 'PORCH(0)'),
    at('porch-front-2', 'Another porch house of the same village: its door looks onto the street too', 'PORCH(1)'),
    at('house-front', 'A house without a porch: the gate, the path and the door all face the street', 'FRONT(0)')]),
] };
