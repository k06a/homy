// v290: town streets with lanes (worlds since GENV.gw 17, Street in src/game/34_settle.js): avenues of two lanes each way, two-way streets
// with kerb parking bays, narrow one-way lanes with arrows in the old centre, residents' cars in their lanes
import { game, TOWN, LOAD } from './lib.mjs';
// TW(k): the nearest settlement of at least kind k, its plan in G.__P. ST(test): the longest street piece of the plan that passes test(profile, piece)
// ALONG(g, back, up, side): the camera behind the middle of piece g looking along it. RUNW(n): n frames of the world with the camera held
const LIB = `window.TW = k => { const W = G.Walk, w = W.w; let s = null; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.kind >= k && (!s || Math.hypot(q.x, q.z) < Math.hypot(s.x, s.z))) s = q; } G.__s = s; G.__P = G.Settle.plan(w, s); return s.name + ' ' + s.layout + ' ' + s.cu; };
window.ST = (f, near) => { const P = G.__P, s = G.__s; let b = null, bv = -1e9; for (const g of P.sg) { if (!g[7] || !f(g[7], g)) continue; const mx = (g[0] + g[2]) / 2, mz = (g[1] + g[3]) / 2, v = g[6] - (near ? Math.hypot(mx - P.S / 2, mz - P.S / 2) * near : 0); if (v > bv) { bv = v; b = g; } } return b; };
window.ALONG = (g, back, up, side, t) => { const P = G.__P, p = G.Walk.p, ux = (g[2] - g[0]) / g[6], uz = (g[3] - g[1]) / g[6], tt = t == null ? .5 : t, mx = P.ox + g[0] + (g[2] - g[0]) * tt, mz = P.oz + g[1] + (g[3] - g[1]) * tt; p.fly = true; p.x = mx - ux * back - uz * side; p.z = mz - uz * back + ux * side; p.y = G.__s.y + up; p.yaw = Math.atan2(ux, uz); p.pitch = -Math.atan2(up, back); G.__cam = [p.x, p.y, p.z]; return 1; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = k => `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return TW(${k}) })()`;
export default { scenes: [
  { id: 'city', start: [...game(TOWN, 20261160), LIB, day(2), 'wait:3000'], shots: [
    { name: 'avenue', title: 'A city avenue: two lanes each way, a double solid line in the middle, dashed lines between the lanes, wide sidewalks', steps: [
      '(()=>{ const g = ST(p => p.c === 0 && p.n > 1, .3); return ALONG(g, 70, 30, 0) && RUNW(90) })()', LOAD, 'wait:20000'] },
    { name: 'kerb-parking', title: 'An ordinary street: a lane each way and parking bays along both kerbs, cars parked with the traffic of their side', steps: [
      '(()=>{ SETH(9.5); const P = G.__P; let g = null, bn = 0; for (const q of P.sg) { if (!q[7] || !q[7].pk || q[6] < 60) continue; const hx = q[2] - q[0], hz = q[3] - q[1], ll = hx * hx + hz * hz; let n = 0; for (const b of P.kerb) { const t = ((b.x - P.ox - q[0]) * hx + (b.z - P.oz - q[1]) * hz) / ll, d = Math.hypot(P.ox + q[0] + hx * t - b.x, P.oz + q[1] + hz * t - b.z); if (t > 0 && t < 1 && d < q[4] + 3) n++; } if (n > bn) { bn = n; g = q; } } return ALONG(g, 34, 16, 0, .12) && RUNW(150) })()', LOAD, 'wait:20000'] },
    { name: 'from-above', title: 'The city from above: avenues, two-way streets with parking bays, the narrow lanes of the old centre', steps: [
      '(()=>{ const p = G.Walk.p, s = G.__s; p.fly = true; p.x = s.x + s.R * .35; p.z = s.z + s.R * .35; p.y = s.y + s.R * .5; p.yaw = Math.atan2(-1, -1); p.pitch = -.7; G.__cam = [p.x, p.y, p.z]; return RUNW(30) })()', LOAD, 'wait:30000'] },
  ] },
  // a nordic town of the world 20261129 (Borgköping): its old lanes are one-way, the arrow painted on the dirt
  { id: 'old', start: [...game(TOWN, 20261129), LIB, day(1), 'wait:3000'], shots: [
    { name: 'one-way-lane', title: 'An old town: a narrow one-way lane, the arrow says which way', steps: [
      '(()=>{ SETH(10.5); const g = ST(p => p.ow && p.n === 1, 0) || ST(p => p.ow, 0); return ALONG(g, 30, 14, 0, .15) && RUNW(60) })()', LOAD, 'wait:20000'] },
  ] },
] };
