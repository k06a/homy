// v434: chairlifts on the snowy slopes (35_ski.js, 77_lift.js) and skis and snowboards down the groomed piste (78_glide.js): the bottom
// station with the chairs coming round the bull wheel, the view from a chair on the way up, the top platform with the skis on the snow,
// on skis down the piste and on a snowboard (third person)
import { game, LOAD } from './lib.mjs';
// HOLD stops the game between the steps (the page's own frames skip Walk.update): the picture shows the moment the steps chose
const LIB = `window.HOLD = 0; (() => { const W = G.Walk, f = W.update; W.update = function (dt) { return HOLD ? undefined : f.call(this, dt); }; })();
window.RUN = (n) => { const W = G.Walk, w = W.w, h = HOLD; HOLD = 0; for (let i = 0; i < n; i++) { W.update(1 / 30); if (i % 10 === 0) w.update(W.p.x, W.p.y, W.p.z, 60); } HOLD = h; return 1; };
window.UNTIL = (f, n) => { for (let i = 0; i < (n || 3000); i++) { if (f()) return 1; RUN(1); } return 0; };
window.AT = (u, v) => { const r = LR; return [r.x + r.dx * u - r.dz * v, r.z + r.dz * u + r.dx * v]; };
window.LGO = () => { const W = G.Walk, w = W.w, p = W.p; G.Wx.mode = 1; W.night = false; W.dayT = 480; G.Fp.on = false;
  const all = G.Lift.near(p.x, p.z, 4000); if (!all.length) return 'no lift'; window.LR = all.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  p.fly = false; [p.x, p.z] = AT(-1, G.LIFT.r + 1.5); p.y = LR.y0 + 1; p.vy = 0; p.yaw = Math.atan2(-LR.dx, -LR.dz); for (let i = 0; i < 40 && !w._idle; i++) w.update(p.x, p.y, p.z, 200); RUN(60);
  return 'lift ' + Math.round(LR.D) + ' cells, ' + Math.round(LR.y1 - LR.y0) + ' up'; };
window.LOOK = (u, v, y, tu, tv, ty) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); RUN(2); } if (W.tp) W.act('tp'); p.fly = true; [p.x, p.z] = AT(u, v); p.y = y; const [tx, tz] = AT(tu, tv); p.yaw = Math.atan2(tx - p.x, tz - p.z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - p.x, tz - p.z)); RUN(1); return 1; };
window.CHAIR = (uu) => { const W = G.Walk, D = G.Drive, p = W.p; if (W.tp) W.act('tp'); if (!(W.ride && W.ride.car.kind === 'lift')) { if (W.ride) { D.exit(true); RUN(2); } p.fly = false; [p.x, p.z] = AT(-1, G.LIFT.r + 1.5); p.y = LR.y0 + 1; p.vy = 0; RUN(2);
    let got = null; UNTIL(() => { const b = D.find(p); if (b && b.u.car.kind === 'lift') { got = b; return 1; } }, 1500); if (!got) return 'no chair'; D.enter({ ...got, now: 1 }); RUN(3); }
  const ok = UNTIL(() => { const u = (p.x - LR.x) * LR.dx + (p.z - LR.z) * LR.dz; return u >= uu; }, 30 * 60); p.yaw = W.ride.yaw; p.pitch = .05; W.tp = false; RUN(1); return ok ? 'on the chair at u ' + Math.round((p.x - LR.x) * LR.dx + (p.z - LR.z) * LR.dz) : 'never'; };
window.MIDSPAN = f => { const S = LR.S, t = LR.D * f; for (let i = 1; i < S.length; i++) if (S[i][0] >= t) return (S[i - 1][0] + S[i][0]) / 2; return t; };   /* halfway between two towers: no tower in the face */
window.SKI = (id, secs, tp) => { const W = G.Walk, D = G.Drive, p = W.p; if (W.ride) { D.exit(true); RUN(3); } const c = G.Town.cars.find(c => c.kind === 'ski' && c.lk === LR.key && c.id === id && !c.occ[0]); if (!c) return 'no ' + id;
  p.fly = false; p.x = c.x; p.z = c.z; p.y = c.y + .5; RUN(2); D.enter({ u: c, n: 0, now: 1 }); RUN(3); if (W.ride !== c) return 'not on';
  G.Drive.tank = 1; W.joy = [0, -1]; RUN(60); W.joy = [0, 0]; G.Drive.tank = 0; UNTIL(() => c.v > 14, 30 * secs); RUN(15);
  if (tp) { if (!W.tp) W.act('tp'); p.yaw = c.yaw + tp; p.pitch = -.25; } else { if (W.tp) W.act('tp'); p.yaw = c.yaw; p.pitch = -.22; } RUN(1); return id + ' at ' + (c.v * .72).toFixed(0) + ' km/h, ' + Math.round(LR.y1 - c.y) + ' cells down'; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ type: 'north', site: ['mount'], biome: 'snow' }, 20261129), LIB, 'LGO()', LOAD],
  shots: [
    { name: 'lift-station', note: 1, title: 'The bottom station of a chairlift on a snowy slope: the platform under the roof, the liftman\'s hut, the chairs coming round the bull wheel, the towers going up', steps: [
      'LOOK(-34, -26, LR.y0 + 22, 40, 0, LR.y0 + 10)', 'HOLD = 1', LOAD, 'wait:15000'] },
    { name: 'lift-ride', note: 2, title: 'From a chair on the way up: the chairs ahead on the cable, the towers and the groomed piste beside the line', steps: [
      'HOLD = 0', 'CHAIR(MIDSPAN(.45))', 'HOLD = 1', LOAD, 'wait:15000'] },
    { name: 'lift-top', note: 3, title: 'The top station: the chair sets you down on the platform; skis and snowboards lie on the packed snow at its end', steps: [
      'HOLD = 0', 'LOOK(LR.D - 22, -19, LR.y1 + 16, LR.D - 6, 4, LR.y1)', 'HOLD = 1', LOAD, 'wait:15000'] },
    { name: 'ski-run', note: 3, title: 'On skis down the piste beside the lift: pushed off with the poles, the slope does the rest', steps: [
      'HOLD = 0', 'SKI("ski_pair", 8, -.6)', 'HOLD = 1', LOAD, 'wait:15000'] },
    { name: 'snowboard-run', note: 3, title: 'On a snowboard down the piste, third person', steps: [
      'HOLD = 0', 'SKI("snowboard", 8, .5)', 'HOLD = 1', LOAD, 'wait:15000'] },
  ],
};
