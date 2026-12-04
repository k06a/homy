// What the scenes of residents share (the posts of buildings, the families, their cars): the settlements around, the clock of a day,
// the camera by the ground of a point. A file with a name: the merge queue gives a scene file the number of its build, and an import
// of one numbered scene from another would point at the wrong file after that.
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the settlements around, the nearest first; day(D): the clock moves to day D
// see(s, st, r, y, pitch, ax, az): the camera r cells aside of a point (to the side ax, az) and y above the ground there, looking at it
// (the own body of the first person is switched off: looking down, the camera showed its shoulders across the picture);
// view(P, s, st, r, y, pitch): the same from the side whose line of sight meets the fewest buildings (cells of the mask, 11), things and trees of the plan and the fewest vehicles away from the point (a camera over a parked car shows its roof)
// No // comments inside the string: its lines are joined into one.
export const FOLK_LIB = `window.towns = () => { const w = G.Walk.w, T = []; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q) T.push(q); } return T.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); };
window.setDay = (D, h) => { ${SETH} G.Life.T += (D - G.Folk.dayN()) * 24; setH(h); return G.Folk.dayN() + ' ' + G.Life.h.toFixed(2); };
window.weekday = () => { let D = G.Folk.dayN(); while (((D % 7) + 7) % 7 > 4) D++; return D; };
window.run = n => { const W = G.Walk, p = W.p, x = p.x, y = p.y, z = p.z; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.venue = kind => { for (const s of towns()) { const P = G.Settle.plan(G.Walk.w, s), A = G.Folk.pop(P, s), L = P.shops.filter(sh => sh.kind === kind && !sh.v.y0).sort((a, b) => b.crew[0].length - a.crew[0].length); if (L.length && L[0].crew[0].length > 2) { const sh = L[0]; sh.inn = sh.inn || G.Venue.inner(P, sh); window.S0 = s; window.P0 = P; window.V0 = sh; return s.name + ': ' + A.filter(a => a.job.sh === sh).map(a => a.job.q + '/' + a.job.n).join(' '); } } return 0; };
window.see = (s, st, r, y, pitch, ax, az) => { ax = ax == null ? 1 : ax; az = az == null ? 1 : az; const p = G.Walk.p, g = G.Ground.at(st.x, st.z, s.y + 40); G.Walk.night = false; G.Fp.on = false; G.Wx.take(1); p.fly = true; p.x = st.x + r * ax; p.z = st.z + r * az; p.y = (g == null ? s.y : g) + y; p.vy = 0; p.yaw = Math.atan2(-ax, -az); p.pitch = pitch; return 1; };
window.view = (P, s, st, r, y, pitch) => { const g = G.Ground.at(st.x, st.z, s.y + 40), g0 = g == null ? s.y : g; let best = [1, 1], bn = 1e9;
  for (const [ax, az] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1.4, 0], [0, 1.4], [-1.4, 0], [0, -1.4]]) { let n = 0;
    for (let i = 2; i <= 12; i++) { const k = i / 12, x = st.x + r * ax * k, z = st.z + r * az * k, yy = g0 + 2 + (y - 2) * k;
      for (const b of P.boxes) if (x >= b[0] - 1 && x <= b[3] + 1 && z >= b[2] - 1 && z <= b[5] + 1 && yy >= b[1] && yy <= b[4] + 1) n += i === 12 ? 9 : 1;
      { const mx = Math.round(x) - P.ox, mz = Math.round(z) - P.oz; if (mx >= 0 && mz >= 0 && mx < P.S && mz < P.S && P.m[mz * P.S + mx] === 11) n += i === 12 ? 9 : 2; }
      for (const t of P.trees || []) if (Math.hypot(t.x - x, t.z - z) < 5) n += i === 12 ? 9 : 1;
      if (i > 5) for (const c of G.Town.cars) if (Math.hypot(c.x - x, c.z - z) < 8) n += i === 12 ? 9 : 2; }
    if (n < bn) { bn = n; best = [ax, az]; } } return see(s, st, r, y, pitch, best[0], best[1]); }; 1`.replace(/\n/g, ' ');
export const FOLK_START = [...game(TOWN, 20261139), FOLK_LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:3000'];
