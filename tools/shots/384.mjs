// v384: a skateboard and roller skates (78_glide.js): both lying on the lot of a new game, a push down a street of the town seen from
// behind, a grind along a rail the player put up by the road, a carve on roller skates
import { game, LOAD } from './lib.mjs';
const LIB = `window.RUN = (n) => { const W = G.Walk, w = W.w; for (let i = 0; i < n; i++) { W.update(1 / 30); if (i % 10 === 0) w.update(W.p.x, W.p.y, W.p.z, 60); } return 1; };
window.ITEM = (id) => { const W = G.Walk, p = W.p; return W.w.insts.filter(i => i && i.it.id === id).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; };
window.SPOT = () => { const W = G.Walk, w = W.w, T = w.T, p = W.p, D = G.Drive;
  for (let r = 6; r < 160; r += 2) for (let a = 0; a < 48; a++) { const x = Math.floor(p.x + Math.cos(a / 48 * 6.283) * r), z = Math.floor(p.z + Math.sin(a / 48 * 6.283) * r);
    if (T.road(x, z) !== 1) continue; const y = G.Ground.under(x + .5, z + .5, p.y + 6);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let ok = true; for (let i = -8; i <= 70 && ok; i++) { const X = x + dx * i, Z = z + dz * i; const k = T.road(X, Z), k2 = T.road(X - dz * 3, Z + dx * 3); ok = (k === 1 || k === 4) && (k2 === 1 || k2 === 4) && G.Ground.under(X + .5, Z + .5, y + 3) === y; } if (ok) return (window.S = { x: x + .5, z: z + .5, y, dx, dz, yaw: Math.atan2(dx, dz) }) && 'road ' + [x, z, dx, dz]; } }
  return 'no road'; };
window.RIDE = (id, u0, v0) => { const W = G.Walk, D = G.Drive, p = W.p; if (W.ride) { const o = W.ride; o.v = 0; D.exit(true); D.halt = 0; RUN(2); } const it = ITEM(id); if (!it) return 'no ' + id;
  p.fly = false; p.x = it.x + 1; p.z = it.z + 1; p.y = it.y; D.enter({ inst: it, n: 0, now: 1 }); const c = W.ride; if (!c) return 'not on it';
  v0 = v0 || 0; c.x = S.x + S.dx * u0 - S.dz * v0; c.z = S.z + S.dz * u0 + S.dx * v0; c.y = S.y; c.yaw = S.yaw; c.v = 0; c.air = false; c.gr = null; c.gy = null; W.tp = true; W.night = false; RUN(2); return 'on ' + c.id; };
window.RAIL = (u0, n) => { const w = G.Walk.w, id = w.bid(7, '#f2c230'), post = w.bid(7, '#3a3f46'); for (let i = 0; i < n; i++) { const X = Math.floor(S.x + S.dx * (u0 + i)), Z = Math.floor(S.z + S.dz * (u0 + i)); w.set(X, S.y + 1, Z, id); if (i === 0 || i === n - 1 || i % 8 === 4) w.set(X, S.y, Z, post); } return 1; };
window.LOOK = (a, b) => { const p = G.Walk.p; p.yaw = G.Walk.ride.yaw + a; p.pitch = b; RUN(1); return 1; };
window.PUSH = (n, st) => { const W = G.Walk; W.joy = [st || 0, -1]; RUN(n); W.joy = [0, 0]; return W.ride.v.toFixed(1); };
window.GRIND = () => { const W = G.Walk, c = W.ride; W.joy = [0, -1]; for (let i = 0; i < 300 && (c.x - S.x) * S.dx + (c.z - S.z) * S.dz < 29 - c.v * .3; i++) RUN(1); W.joy = [0, 0]; G.Drive.jq = .3; for (let i = 0; i < 120 && !c.gr; i++) RUN(1); for (let i = 0; i < 14 && c.gr; i++) RUN(1); LOOK(1.4, -.32); return c.gr ? 'grinding at ' + c.v.toFixed(1) : 'no grind'; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ site: ['town'], biome: 'meadow' }, 20261129), LIB, '(()=>{ G.Walk.dayT = 600; G.Fp.on = false; return 1 })()', 'SPOT()'],
  shots: [
    { name: 'skate-lot', title: 'A skateboard and roller skates lie about the lot of a new game, to ride: tap 🛹 or 🛼 next to them', steps: [
      '(()=>{ const W = G.Walk, p = W.p, it = ITEM("skateboard"); p.fly = true; p.x = it.x + 7; p.z = it.z - 6; p.y = it.y + 5; p.yaw = Math.atan2(it.x + 1 - p.x, it.z + 2 - p.z); p.pitch = -.45; W.night = false; RUN(2); return 1 })()', LOAD, 'wait:20000'] },
    { name: 'skateboard-push', title: 'On the skateboard: the joystick pushes, the rider stands sideways and leans into the carve', steps: [
      'RIDE("skateboard", -6)', 'PUSH(60, 0)', 'PUSH(14, .4)', 'LOOK(.9, -.3)', LOAD, 'wait:20000'] },
    { name: 'skateboard-grind', title: 'An ollie onto a rail by the road: the board locks onto it and grinds along with sparks', steps: [
      'RIDE("skateboard", -10)', 'RAIL(30, 36)', 'GRIND()', LOAD, 'wait:20000'] },
    { name: 'roller-skates', title: 'Roller skates: they push from skate to skate, the skater sways with every stride', steps: [
      'RIDE("roller_skates", -6, 5)', 'PUSH(50, 0)', 'PUSH(12, -.35)', 'LOOK(-.8, -.3)', LOAD, 'wait:20000'] },
  ],
};
