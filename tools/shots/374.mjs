// v374: kayaks for rent at the water (35_rent.js, 77_rent.js) and the current of the rivers (Terr.current): the jetty with its kiosk and
// moored kayaks, paddling out in one, drifting downstream with the paddle at rest
import { game, LOAD } from './lib.mjs';
const LIB = `window.RUN = (n) => { const W = G.Walk, w = W.w; for (let i = 0; i < n; i++) { W.update(1 / 30); if (i % 10 === 0) w.update(W.p.x, W.p.y, W.p.z, 60); } return 1; };
window.FIND = () => { const T = G.Walk.w.T, p = G.Walk.p, R = 2400; const L = T.rents(p.x - R, p.z - R, p.x + R, p.z + R, []).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); window.RR = L[0]; return L.length + ' places'; };
window.GO = (u, v, y, yaw, pitch) => { const r = RR, p = G.Walk.p; p.fly = true; p.x = r.x + r.dx * u - r.dz * v; p.z = r.z + r.dz * u + r.dx * v; p.y = r.top + y; p.vy = 0; p.yaw = Math.atan2(r.dx, r.dz) + yaw; p.pitch = pitch; G.Walk.night = false; return 1; };
window.STEER = (n) => { const W = G.Walk, k = W.keys, c = W.ride; for (let i = 0; i < n; i++) { const o = W.w.T.current(c.x, c.z, [0, 0]), a = Math.atan2(o[0], o[1]); let d = a - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); k.KeyA = d > .12; k.KeyD = d < -.12; RUN(1); } k.KeyA = k.KeyD = false; return c.yaw.toFixed(2); };
window.BOARD = () => { const c = [...G.Rent.live.values()].sort((a, b) => (a.rent & 7) - (b.rent & 7))[0]; if (!c) return 'no kayak'; const p = G.Walk.p; p.fly = false; p.x = c.x; p.z = c.z; p.y = c.y + 2; G.Drive.enter({ u: c, n: 0, now: 1 }); return 'in ' + (G.Walk.ride === c); }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ site: ['river'], biome: 'meadow' }, 3), LIB, '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()', 'FIND()'],
  shots: [
    { name: 'kayak-rental', title: 'A kayak rental by the river: a jetty on piles runs out from a kiosk with a striped awning, four kayaks moored along it', steps: [
      'GO(RR.b + 44, -26, 14, Math.PI + .55, -.22)', 'RUN(60)', LOAD, 'wait:20000'] },
    { name: 'kayak-paddle', title: 'In a kayak: the joystick paddles, the paddle dips left and right with the stroke', steps: [
      'BOARD()', '(()=>{ G.Walk.keys.KeyW = true; RUN(45); const y = STEER(60); G.Walk.tp = true; RUN(8); return y })()', LOAD, 'wait:20000', 'G.Walk.keys.KeyW = false; 1'] },
    { name: 'kayak-drift', title: 'The paddle at rest in the middle of the river: the current carries the kayak downstream, seen from the seat', steps: [
      '(()=>{ RUN(60); STEER(30); RUN(30); G.Walk.tp = false; RUN(4); const c = G.Walk.ride, o = G.Walk.w.T.current(c.x, c.z, [0, 0]); return "current " + o.map(v => v.toFixed(2)) })()', LOAD, 'wait:20000'] },
  ],
};
