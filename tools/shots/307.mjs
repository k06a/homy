// v307: the cars are 25% wider and 10% longer (build/items/71_cars.mjs CAR.grown), and the streets of new worlds grew with them
// (GENV.gw 21, CAR_GW in src/game/34_settle.js): a lane is 1.85 cars, parking strips 2.4 m, sidewalks 1.2 to 3 m, stalls and kerb bays longer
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
  { id: 'city', start: [...game(TOWN, 20261160), LIB, day(2), 'wait:3000'], shots: [
    { name: 'city-avenue', title: 'An avenue of a new world: two lanes each way of 1.85 cars, wide sidewalks', steps: [
      '(()=>{ SETH(10.5); const g = ST(p => p.c === 0, .2); return ALONG(g, 50, 20, 0, .3) && RUNW(120) })()', LOAD, 'wait:20000'] },
    { name: 'city-street', title: 'A street with parking strips at both kerbs: the grown cars fit, two people pass on the sidewalk', steps: [
      '(()=>{ const g = ST(p => p.c === 1 && p.pk > 0, .3); return ALONG(g, 40, 14, 0, .3) && RUNW(120) })()', LOAD, 'wait:20000'] },
    { name: 'city-kerb', title: 'At eye level by the kerb: a parked car next to the sidewalk', steps: [
      '(()=>{ const g = ST(p => p.c === 1 && p.pk > 0, .3), p = G.__s; return ALONG(g, 26, 7, -(g[4] + 4), .45) && RUNW(120) })()', LOAD, 'wait:20000'] },
  ] },
  { id: 'village', start: [...game(TOWN, 20261160), LIB, day(-1), 'wait:3000'], shots: [
    { name: 'village-wide', title: 'A village of a new world: its streets let two of the grown cars pass', steps: [
      '(()=>{ SETH(10.5); const g = ST(() => true, .1); return ALONG(g, 40, 16, 0, .2) && RUNW(90) })()', LOAD, 'wait:20000'] },
  ] },
] };
