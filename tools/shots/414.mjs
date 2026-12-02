// v396: roller coasters at the funfair (79_coaster.js): the track round the inside of the fence with the train on its first drop, the
// view from the front seat at the top of the chain lift, in the first drop (the view pitches down with the track) and in a banked turn
// (the view rolls with the car)
import { game, LOAD } from './lib.mjs';
// HOLD stops the game between the steps (the page's own frames skip Walk.update): the picture shows the moment the steps chose,
// not one some seconds later while the world loads
const LIB = `window.HOLD = 0; (() => { const W = G.Walk, f = W.update; W.update = function (dt) { return HOLD ? undefined : f.call(this, dt); }; })();
window.RUN = (n) => { const W = G.Walk, w = W.w, h = HOLD; HOLD = 0; for (let i = 0; i < n; i++) { W.update(1 / 30); if (i % 10 === 0) w.update(W.p.x, W.p.y, W.p.z, 60); } HOLD = h; return 1; };
window.CGO = () => { const W = G.Walk, w = W.w, T = w.T, p = W.p, C = G.Coaster; let best = null;
  for (const s of G.Settle.over(T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, [])) { const P = G.Settle.plan(w, s); for (const r of P.coast || []) { const d = Math.hypot(r.a[0] - p.x, r.a[1] - p.z); if (!best || d < best.d) best = { d, r, s }; } }
  if (!best) return 'no coaster'; const q = C.prep(best.r, best.s.y), t = q.t, i = q.i0, j = (i + 2) % q.n, dx = q.X[j] - q.X[i], dz = q.Z[j] - q.Z[i], d = Math.hypot(dx, dz) || 1;
  let nx = -dz / d, nz = dx / d; const cx = best.r.a[0] + best.r.U[0] * best.r.len / 2 - best.r.O[0] * best.r.dep / 2, cz = best.r.a[1] + best.r.U[1] * best.r.len / 2 - best.r.O[1] * best.r.dep / 2; if ((cx - q.X[i]) * nx + (cz - q.Z[i]) * nz < 0) { nx = -nx; nz = -nz; }
  window.Q = { r: best.r, s: best.s, q, nx, nz, cx, cz }; p.fly = false; p.x = q.X[i] + nx * 3.5; p.z = q.Z[i] + nz * 3.5; p.y = best.s.y + 1; p.yaw = Math.atan2(-nx, -nz); p.pitch = -.1; W.night = false; W.dayT = 500; RUN(20);
  return 'at ' + best.s.style + ' ' + Math.round(best.d) + ' cells, lap ' + q.run.toFixed(1) + ' s'; };
window.TRAIN = () => G.Town.cars.find(c => c.kind === 'coaster' && c.ck === Q.r.key);
window.AT = () => G.Coaster.at(Q.q, G.Wx.clock());
window.UNTIL = (f, n) => { for (let i = 0; i < (n || 3000); i++) { if (f()) return 1; RUN(1); } return 0; };
window.BOARD = () => { const W = G.Walk, D = G.Drive, p = W.p; if (W.ride && W.ride.car.kind === 'coaster') return 'still in';
  for (let lap = 0; lap < 6; lap++) { if (!UNTIL(() => TRAIN() && G.Coaster.open(TRAIN()) && AT().wait > 8)) return 'no open train'; const u = TRAIN().units[0], S = u.veh.seats;
    let n = 0; for (let j = 1; j < S.length; j++) if (D.seatAB(u, j)[0] > D.seatAB(u, n)[0]) n = j;
    if (u.occ[n]) { UNTIL(() => !G.Coaster.open(TRAIN())); continue; }
    p.fly = false; p.x = u.x + Q.nx * 3; p.z = u.z + Q.nz * 3; p.y = u.y; D.enter({ u, n, now: 1 }); RUN(3); return W.ride ? 'in the front seat ' + n + ' of ' + W.ride.car.kind : 'not in'; }
  return 'the front seat was always taken'; };
window.RIDETO = (s0, s1) => { const t = Q.q.t; const ok = UNTIL(() => { const a = AT(); return !a.open && a.s >= s0 && a.s <= s1 && a.v > 0; }); RUN(1); return ok ? 'at s ' + AT().s.toFixed(1) + ' v ' + (AT().v * .72).toFixed(0) + ' km/h' : 'never'; };
window.FPV = (a, b) => { const W = G.Walk, p = W.p; W.tp = false; p.yaw = W.ride.yaw + (a || 0); p.pitch = b || 0; RUN(1); return 1; };
window.VIEW = () => { const W = G.Walk, p = W.p, q = Q.q, t = q.t, b0 = t.L * 0; const c = TRAIN(); if (W.ride) { G.Drive.exit(true); RUN(2); }
  const r = Q.r, x = r.a[0] - r.O[0] * (r.dep + 30) + r.U[0] * (r.len + 25), z = r.a[1] - r.O[1] * (r.dep + 30) + r.U[1] * (r.len + 25); p.fly = true; p.x = x; p.z = z; p.y = Q.s.y + 45; p.yaw = Math.atan2(Q.cx - x, Q.cz - z); p.pitch = -.42; W.tp = false; RUN(1); return 1; }; 1`.replace(/\n/g, ' ');
// the parts of the lap (s along the track): the top of the lift, the first drop, the corner after the drop
const SEG = `window.SG = (() => { const t = Q.q.t, SL = t.st[1] + 8, C = Math.PI * 12 / 2, b0 = SL + C, SB = (t.L - 2 * SL - 4 * C) / 2; return { crest: [t.lift[1] - 2, t.lift[1] + 1], drop: [b0 + SB * .62, b0 + SB * .68], turn: [b0 + SB + C * .35, b0 + SB + C * .6], b0, SB, C, SL }; })(); JSON.stringify(SG)`;
export default {
  start: [...game({ site: ['town'], biome: 'meadow' }, 20261129), LIB, '(()=>{ G.Fp.on = false; return 1 })()', 'CGO()', LOAD, SEG],
  shots: [
    { name: 'coaster-fair', title: 'A roller coaster round the inside of the fence of a funfair: the station, the chain lift, the first drop, the camel hump, the span over the gate; the Ferris wheel stands inside the track', steps: [
      'RIDETO(SG.drop[0], SG.drop[1])', 'VIEW()', 'HOLD = 1', LOAD, 'wait:20000'] },
    { name: 'coaster-crest', title: 'From the front seat at the top of the chain lift: the train slows over the crest before the drop', steps: [
      'HOLD = 0', 'BOARD()', 'RIDETO(SG.crest[0], SG.crest[1])', 'FPV(0, -.15)', 'HOLD = 1', LOAD, 'wait:20000'] },
    { name: 'coaster-drop', title: 'In the first drop: the view pitches down with the track', steps: [
      'HOLD = 0', 'BOARD()', 'RIDETO(SG.drop[0], SG.drop[1])', 'FPV(0, 0)', 'HOLD = 1', LOAD, 'wait:20000'] },
    { name: 'coaster-turn', title: 'In the banked turn after the drop: the view rolls with the car', steps: [
      'HOLD = 0', 'BOARD()', 'RIDETO(SG.turn[0], SG.turn[1])', 'FPV(0, 0)', 'HOLD = 1', LOAD, 'wait:20000'] },
  ],
};
