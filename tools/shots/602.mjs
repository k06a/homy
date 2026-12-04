// A meeting of two friends is kept by both or by none (Folk.meet, Folk.meetOf, Folk.meetOk in src/game/77_folk.js). And a call of the
// ambulance takes somebody of the home to the hospital (Folk.calls, Folk.callPt in src/game/77_folk_cars.js).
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
// patient(): the first town around whose ambulance takes somebody along from a call on one of the next days (Folk.calls). TAKE() puts
// the clock to the last steps of the three from the door of the home to the ambulance, DRIVE() to the middle of the drive back, IN() to
// the walk from the stall to the door of the hospital; the camera beside the file of the three and above it, on the clearer side. Returns who is where.
const PAT = `window.patient = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s);
  for (const drv of P.own) { const C = drv.car; if (!C.duty || C.duty.kind !== 'hospital') continue;
    for (let D = F.dayN() + 1; D < F.dayN() + 8; D++) { F.budget = 1e9; const day = F.day(P, drv, D), j = day.V.findIndex(u => u.bk && u.bk.pt && u.car); if (j < 0) continue;
      const m = day.V[j].bk.pt, dm = F.day(P, m, D), k = dm.V.findIndex(v => v.amb === drv); if (k < 0 || !dm.V[k].ride) continue;
      const e = F.left(P, drv, day, j), t = e === undefined ? null : F.trip(P, drv, day, j); if (!t || t.t1 < .03) continue;
      const who = h => [drv, C.mate, m].map(q => { const st = F.state(P, q, D, h); return q.name + ' ' + (st ? Math.round(st.x) + ',' + Math.round(st.z) + (st.drv ? ' in the car' : ' on foot') : 'indoors'); }).join(' | ');
      const side = (mid, tx, tz, R0, Y0, pt) => { const g = G.Ground.at(mid.x, mid.z, s.y + 40), g0 = g == null ? s.y : g, bl = (ax, az) => { let n = 0; for (let i = 1; i <= 12; i++) { const k = i / 12, x = mid.x + R0 * ax * k, z = mid.z + R0 * az * k, yy = g0 + 2 + (Y0 - 2) * k, mx = Math.round(x) - P.ox, mz = Math.round(z) - P.oz;
        for (const q of P.boxes) if (x >= q[0] - 1 && x <= q[3] + 1 && z >= q[2] - 1 && z <= q[5] + 1 && yy >= q[1] && yy <= q[4] + 1) n++; if (mx >= 0 && mz >= 0 && mx < P.S && mz < P.S && P.m[mz * P.S + mx] === 11) n++; for (const t of P.trees || []) if (Math.hypot(t.x - x, t.z - z) < 6) n++; } return n; };
        let best = null, bn = 1e9; for (const tilt of [0, .4, -.4]) for (const k of [1, -1]) { const ax = -tz * k + tx * tilt, az = tx * k + tz * tilt, l = Math.hypot(ax, az), n = bl(ax / l, az / l) + Math.abs(tilt); if (n < bn) { bn = n; best = [ax / l, az / l]; } } see(s, mid, R0, Y0, pt, best[0], best[1]); };
      const at = (h, r, y, pt, mid) => { setDay(D, h); F.budget = 1e9; const o = {}, c = F.carAt(P, drv, D, h, null, o), w = mid && F.state(P, mid, D, h);
        if (w) { const L = Math.hypot(c.x - w.x, c.z - w.z) || 1; side({ x: w.x + (c.x - w.x) * .25, z: w.z + (c.z - w.z) * .25 }, (c.x - w.x) / L, (c.z - w.z) / L, r, y, pt); } else view(P, s, { x: c.x, z: c.z }, r, y, pt); return F.hm(h) + ': ' + who(h); };
      window.TAKE = () => at(e + Math.max(t.t1 * .3, t.t1 - 4 / 77), 15, 10.5, -.5, C.mate); window.DRIVE = () => at(e + t.t1 + t.t2 * .5, 24, 8, -.2); window.IN = () => at(e + t.t1 + t.t2 + Math.min(t.t3 * .6, 8 / 77), 15, 10.5, -.5, C.mate); window.S0 = s; window.P0 = P; TAKE();
      return s.name + ': the ambulance of the hospital at ' + C.duty.x + ', ' + C.duty.z + ' (' + drv.name + ' and ' + C.mate.name + ') takes ' + m.name + ' (' + m.job.t + ') from ' + F.plName(day.V[j - 1].p) + ' on day ' + D + ', away at ' + F.hm(e); } } } return 0; }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'meet', start: [...FOLK_START, LIB], shots: [
      { name: 'meet-bench', note: 0, title: 'Two friends on a bench at the hour they agreed on: both are there', steps: ['meetBench()', 'run(150)', 'wait:15000', 'MEET()', 'run(60)', 'MEET()', 'run(3)', 'wait:700'] },
    ] },
    { id: 'patient', start: [...FOLK_START, PAT], shots: [
      { name: 'patient-take', note: 3, title: 'A call takes somebody of the home along: the two of the crew and their patient on the last steps to the ambulance', steps: ['patient()', 'run(150)', 'wait:15000', 'TAKE()', 'run(60)', 'TAKE()', 'run(3)', 'wait:700'] },
      { name: 'patient-in', note: 3, title: 'Back at the hospital: the three walk from the stall of the ambulance to the door', steps: ['IN()', 'run(60)', 'IN()', 'run(3)', 'wait:700'] },
    ] },
  ],
};
