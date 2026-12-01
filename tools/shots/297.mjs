// v297: village streets two cars wide (worlds since GENV.gw 19, Street.set in src/game/34_settle.js): the main street, the streets and the lanes
// of a village all let two cars pass, the village is a little bigger for them
import { game, TOWN, LOAD } from './lib.mjs';
// TW(k): the nearest settlement of at least kind k (k = -1: the nearest village), its plan in G.__P. ST(test): the longest street piece that passes test
// ALONG(g, back, up, side, t): the camera behind the point t of piece g looking along it. RUNW(n): n frames with the camera held. SETH(h): the hour
const LIB = `window.TW = k => { const W = G.Walk, w = W.w; let s = null; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && (k < 0 ? q.kind === 0 : q.kind >= k) && (!s || Math.hypot(q.x, q.z) < Math.hypot(s.x, s.z))) s = q; } G.__s = s; G.__P = G.Settle.plan(w, s); return s.name + ' ' + s.layout + ' ' + s.cu; };
window.ST = (f, near) => { const P = G.__P, s = G.__s; let b = null, bv = -1e9; for (const g of P.sg) { if (!g[7] || !f(g[7], g)) continue; const mx = (g[0] + g[2]) / 2, mz = (g[1] + g[3]) / 2, v = g[6] - (near ? Math.hypot(mx - P.S / 2, mz - P.S / 2) * near : 0); if (v > bv) { bv = v; b = g; } } return b; };
window.ALONG = (g, back, up, side, t) => { const P = G.__P, p = G.Walk.p, ux = (g[2] - g[0]) / g[6], uz = (g[3] - g[1]) / g[6], tt = t == null ? .5 : t, mx = P.ox + g[0] + (g[2] - g[0]) * tt, mz = P.oz + g[1] + (g[3] - g[1]) * tt; p.fly = true; p.x = mx - ux * back - uz * side; p.z = mz - uz * back + ux * side; p.y = G.__s.y + up; p.yaw = Math.atan2(ux, uz); p.pitch = -Math.atan2(up, back); G.__cam = [p.x, p.y, p.z]; return 1; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = k => `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return TW(${k}) })()`;
export default { scenes: [
  { id: 'village', start: [...game(TOWN, 20261160), LIB, day(-1), 'wait:3000'], shots: [
    { name: 'village-street', title: 'A village: its main street lets two cars pass', steps: [
      '(()=>{ SETH(10.5); const g = ST(() => true, .1); return ALONG(g, 40, 16, 0, .2) && RUNW(90) })()', LOAD, 'wait:20000'] },
    { name: 'village-lane', title: 'A lane of the village: two cars wide too', steps: [
      '(()=>{ const g = ST(p => p.w <= 9, 0) || ST(p => p.w <= 10, 0); return ALONG(g, 30, 14, 0, .15) && RUNW(60) })()', LOAD, 'wait:20000'] },
    { name: 'village-above', title: 'The village from above', steps: [
      '(()=>{ const p = G.Walk.p, s = G.__s; p.fly = true; p.x = s.x + s.R * .5; p.z = s.z + s.R * .5; p.y = s.y + s.R * .7; p.yaw = Math.atan2(-1, -1); p.pitch = -.75; G.__cam = [p.x, p.y, p.z]; return RUNW(30) })()', LOAD, 'wait:30000'] },
  ] },
] };
