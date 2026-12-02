// Build 455: trains and the roller coaster on one physics of the rails (09_rphys.js RailPhys); the timetable is the driver's plan
// (Train.drive: throttle and brake only), the coaster's operator trims it with the chain, the tyres and the brakes (Coaster.drive)
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); if(!W.ride){p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt;} } return 1 })()`;
// the station with a hall nearest home
const find = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-9000,-9000,9000,9000,1); let b=null; for(const r of L) for(const q of r.st){ if(!q.hall) continue; const d=Math.hypot(r.px[q.i],r.pz[q.i]); if(!b||d<b.d) b={r,q,d}; } window._b=b; return b.q.name })()`;
// the camera at (u cells along the line from the middle of the platform, a across it to the platform side, dy over the platform) looking at (lu, la, ly)
const fly = (u, a, dy, lu, la, ly) => `(()=>{ const b=window._b, r=b.r, q=b.q, ss=q.i*16, [x,z]=G.Train.pt(r, ss+${u}, q.side*${a}), [x2,z2]=G.Train.pt(r, ss+${lu}, q.side*${la}); const W=G.Walk,p=W.p; p.fly=true; p.x=x; p.z=z; p.y=q.y+${dy}; p.vy=0; p.yaw=Math.atan2(x2-x,z2-z); p.pitch=Math.atan2(q.y+${ly}-p.y, Math.hypot(x2-x,z2-z)); W.tp=false; return 1 })()`;
// the next train of the loop stops at this station in sec seconds (the timetable is a pure function of the clock: shift its phase)
const due = sec => `(()=>{ const b=window._b, r=b.r, tt=G.Rail.tt(r), k=r.st.indexOf(b.q), g=tt.seg.find(g=>g.k===k), S=G.Wx.clock(); tt.ph=((g.t0-${30 /* RL_DW */}-${sec}-S)%tt.P+tt.P)%tt.P; return 1 })()`;
// what the driver does now: the train, its speed, how far off the plan, throttle and brake
const say = `(()=>{ const c=G.Town.cars.find(c=>c.kind==='train'); return c ? 'v '+(c.v*.72).toFixed(0)+' km/h, off the plan '+((c.err||0)*20).toFixed(1)+' cm, throttle '+(c.th*100).toFixed(0)+'%, brake '+(c.br*100).toFixed(0)+'%, doors '+(G.Train.open(c)?'open':'shut') : 'no train' })()`;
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
const SEG = `window.SG = (() => { const t = Q.q.t, SL = t.st[1] + 8, C = Math.PI * 12 / 2, b0 = SL + C, SB = (t.L - 2 * SL - 4 * C) / 2; return { crest: [t.lift[1] - 2, t.lift[1] + 1], drop: [b0 + SB * .62, b0 + SB * .68], turn: [b0 + SB + C * .35, b0 + SB + C * .6], b0, SB, C, SL }; })(); JSON.stringify(SG)`;
// over the funfair, high enough to look over the roofs of the town round it
const TOP = `window.TOP = () => { const W = G.Walk, p = W.p, r = Q.r, x = Q.cx - r.U[0] * r.len * .75 - r.O[0] * r.dep * .2, z = Q.cz - r.U[1] * r.len * .75 - r.O[1] * r.dep * .2; p.fly = true; p.x = x; p.z = z; p.y = Q.s.y + 80; p.yaw = Math.atan2(Q.cx - x, Q.cz - z); p.pitch = -Math.atan2(70, Math.hypot(Q.cx - x, Q.cz - z)); W.tp = false; RUN(1); return 1; }; 1`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), find, fly(222 + 90, 22, 14, 60, 0, 10), run(2), LOAD],
  shots: [
    { name: 'arrive', note: 1, title: 'A train braking into the station: the driver has only throttle and brake, the timetable is the plan it keeps to', steps: [fly(200, 16, 16, -120, 0, 12), due(10), run(3), say, 'wait:12000'] },
    { name: 'stop', note: 1, title: 'Stopped at its mark: the doors open only once the train stands still where the timetable puts it', steps: [run(8), say, fly(-60, 16, 13, 40, 8, 12), run(.2), 'wait:12000'] },
    { name: 'coaster', note: 2, title: 'The roller coaster in its first drop: the same physics of the rails, at the real 9.81 m/s²', steps: [LIB, TOP, '(()=>{ G.Fp.on = false; return 1 })()', 'CGO()', LOAD, SEG, 'RIDETO(SG.drop[0], SG.drop[1])', 'TOP()', 'HOLD = 1', LOAD, 'wait:20000'] },
  ],
};
