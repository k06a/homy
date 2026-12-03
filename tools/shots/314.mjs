// v314: the police story is the player's own (Ent own): it outlives an update of the game, also for a guest, and an old save brings back the ride
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; W.joy = [0, 0]; W.keys = {};
  if (!window.P0) window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; };
window.off = () => { const W = G.Walk, L = G.Law; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'ride-after-update', title: 'The game was updated during the ride home: the player is still on the back seat of the police car, and it drives on', steps: [
      // what the new build reads back (Ent 'law', the player's own rows), restored once the town is there
      `(()=>{ const W = G.Walk, L = G.Law, w = W.w, K = G.Ent.kinds.law; off(); L.reset(w); const p = W.p; p.fly = false; const [gx, gz] = L.gate(); p.x = gx + 260; p.z = gz + 30; p.y = G.Ground.road(p.x, p.z) + 1; TK(1);
        K.load([{ s: 5 }], 2, w); return 1 })()`,
      'until:(()=>{ TK(.1); return !G.Law.pend })()',
      'until:(()=>{ TK(2); const c = G.Law.car; return c && c.lg && c.lg.l && c.lg.s > 60 })()',
      // seen from behind and beside the car (third person), the police held still for the picture
      '(()=>{ const W = G.Walk, p = W.p, c = G.Law.car; W.tp = 1; W.setZoom(.45); p.yaw = c.yaw + 2.5; p.pitch = -.3; TK(1); G.Law.hold = 1; return 1 })()', LOAD, 'wait:10000'] },
  ],
};
