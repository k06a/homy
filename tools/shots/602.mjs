// A meeting of two friends is kept by both or by none (Folk.meet, Folk.meetOf, Folk.meetOk in src/game/77_folk.js).
import { FOLK_START } from './folk.lib.mjs';
// meetBench(): the first town around where two friends chat on a bench on one of the next days, by daylight. MEET() puts the clock
// to the middle of the meeting with the camera across the bench, on its open side. Returns who is where.
const LIB = `window.meetBench = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s);
  for (let D = F.dayN() + 1; D < F.dayN() + 8; D++) for (const a of P.folk) { if (a.role === 'k') continue; F.budget = 1e9; const v = F.day(P, a, D).V.find(v => v.mt && !v.p.sh && !v.p.home && v.s > 9.5 && v.s + v.d < 17.5); if (!v) continue;
    const b = v.mt, u = F.day(P, b, D).V.find(u => u.mt === a); if (!u) continue; const h = Math.max(v.s, u.s) + v.d * .5, mid = { x: (v.p.x + u.p.x) / 2, z: (v.p.z + u.p.z) / 2 };
    const L = Math.hypot(u.p.x - v.p.x, u.p.z - v.p.z) || 1, tx = (u.p.x - v.p.x) / L, tz = (u.p.z - v.p.z) / L, g = G.Ground.at(mid.x, mid.z, s.y + 40), g0 = g == null ? s.y : g, R0 = 16, Y0 = 4.6;
    const blocked = (ax, az) => { let n = 0; for (let i = 1; i <= 12; i++) { const k = i / 12, x = mid.x + R0 * ax * k, z = mid.z + R0 * az * k, yy = g0 + 2 + (Y0 - 2) * k, mx = Math.round(x) - P.ox, mz = Math.round(z) - P.oz;
      for (const q of P.boxes) if (x >= q[0] - 1 && x <= q[3] + 1 && z >= q[2] - 1 && z <= q[5] + 1 && yy >= q[1] && yy <= q[4] + 1) n++; if (mx >= 0 && mz >= 0 && mx < P.S && mz < P.S && P.m[mz * P.S + mx] === 11) n++; for (const t of P.trees || []) if (Math.hypot(t.x - x, t.z - z) < 6) n++; } return n; };
    let cam = null; for (const tilt of [0, .35, -.35]) for (const k of [1, -1]) { const ax = -tz * k + tx * tilt, az = tx * k + tz * tilt, l = Math.hypot(ax, az); if (!cam && !blocked(ax / l, az / l)) cam = [ax / l, az / l]; } if (!cam) continue;
    window.MEET = () => { setDay(D, h); F.budget = 1e9; see(s, mid, R0, Y0, -.15, cam[0], cam[1]); return F.hm(h) + ': ' + [a, b].map(m => { const st = F.state(P, m, D, h); return m.name + ' ' + (st ? Math.round(st.x) + ',' + Math.round(st.z) + (st.move ? ' on the way' : ' there') : 'indoors'); }).join(' | '); }; window.S0 = s; window.P0 = P; MEET();
    return s.name + ': ' + a.name + ' and ' + b.name + ' on the bench at ' + Math.round(mid.x) + ', ' + Math.round(mid.z) + ' on day ' + D + ' from ' + F.hm(v.s) + ' for ' + Math.round(v.d * 60) + ' min'; } } return 0; }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'meet', start: [...FOLK_START, LIB], shots: [
      { name: 'meet-bench', note: 0, title: 'Two friends on a bench at the hour they agreed on: both are there', steps: ['meetBench()', 'run(150)', 'wait:15000', 'MEET()', 'run(60)', 'MEET()', 'run(3)', 'wait:700'] },
    ] },
  ],
};
