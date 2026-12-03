// A taxi reaches the middle of every settlement (worlds since GENV.gw 93: SQP_GW, VIL_MID_GW, ST_CLEAR_GW): the main square of a town
// with the street round it, and the middle of a village with its centrepiece beside the crossing
import { game, TOWN, LOAD } from './lib.mjs';
// PL(kind): the nearest place of that kind to the home ('village', 'town', 'city'); SKY(d, h, a): the camera d cells from the middle of
// its square in the direction a, h cells above it, looking at it; SKYM: the same round the centrepiece of a village (P.mid)
const LIB = `window.PL = (kind) => { const W = G.Walk, w = W.w, p = W.p, hx = Math.floor(p.x / 1600), hz = Math.floor(p.z / 1600); let s = null; for (let gz = -9; gz <= 9; gz++) for (let gx = -9; gx <= 9; gx++) { if (G.Settle.kmax(w.T, hx + gx, hz + gz) < 0) continue; const q = G.Settle.cell(w.T, hx + gx, hz + gz).s; if (!q || q.ham) continue; if (['village', 'town', 'city'][q.kind] !== kind) continue; if (kind === 'village' && !G.Settle.plan(w, q).mid) continue; if (!s || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(s.x - p.x, s.z - p.z)) s = q; } G.__s = s; if (!s) return 'none'; return kind + ' ' + s.name + ' R ' + s.R; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.AT = (cx, cz, d, h, a) => { const p = G.Walk.p, s = G.__s; p.fly = true; p.x = cx + Math.sin(a) * d; p.z = cz - Math.cos(a) * d; p.y = s.y + h; p.yaw = Math.atan2(cx - p.x, cz - p.z); p.pitch = -Math.atan2(h, d); G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.SKY = (d, h, a) => { const s = G.__s; return AT(s.wv ? s.wv.cx : s.x, s.wv ? s.wv.cz : s.z, d, h, a); };
window.SKYM = (d, h, a) => { const s = G.__s, m = G.Settle.plan(G.Walk.w, s).mid || [s.x, s.z]; return AT(m[0], m[1], d, h, a); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); return SETH(10.5) })()`;
const scene = (id, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, day, 'wait:3000'], shots });
export default { scenes: [
  scene('square', [{ name: 'taxi-square', title: 'The main square of a town is the walker\'s: the street goes round it, and the ways that come to the square meet on that street', note: 1, steps: ["PL('town')", 'SKY(110, 150, .6)', LOAD, 'wait:20000'] }]),
  scene('village', [{ name: 'taxi-village', title: 'The middle of a village: the well, the cross or the old tree stands beside the crossing, and the way through the village is clear', note: 4, steps: ["PL('village')", 'SKYM(55, 60, .6)', LOAD, 'wait:20000'] }]),
] };
