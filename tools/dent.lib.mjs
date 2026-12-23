// In-page helpers for the dents of the vehicles (src/game/78_dent.js), shared by tools/crashdent.test.mjs and the shots of the release.
// strip(): a clean concrete strip high above the world (nothing generated gets in the way; what was put on it before is gone). wall(x0, x1, z0, z1, h, mat): blocks on it.
// drv(kind, x, z, yaw, seed): the player at the wheel there. park(kind, x, z, yaw, seed): a parked vehicle. lamp(x, z, id): a street lamp (furniture: it does not break). run(v, n, st): n frames at speed v
// with the throttle (st: the steering). aim(x, y, z, tx, ty, tz): the camera flies to (x, y, z) and looks at (tx, ty, tz). dn(c): its dents.
export const DLIB = `window.strip = () => { const W = G.Walk, w = W.w, y0 = Math.floor(w.meta.spawn.y) + 60, g = w.bid(G.MAT.concrete, '#9a9ea6'); G.Crash.sync = 1; G.Fp.on = false;
  const T = G.Town; T.carT = 1e9; T.routeT = 1e9; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.cars.length = 0; W.night = false;
  for (let x = -30; x <= 30; x++) for (let z = -40; z <= 90; z++) { w.set(x, y0 - 1, z, g); for (let Y = y0; Y < y0 + 20; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); } for (const i of w.insts.slice()) if (i && i.y >= y0 - 1 && i.y < y0 + 20 && Math.abs(i.x) < 32 && i.z > -42 && i.z < 92) w.removeInst(i); window.Y0 = y0; return y0; };
window.wall = (x0, x1, z0, z1, h, mat, col) => { const w = G.Walk.w, id = w.bid(mat == null ? G.MAT.brick : mat, col || '#a8452f'); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let Y = Y0; Y < Y0 + h; Y++) w.set(x, Y, z, id); return 1; };
window.drv = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); if (W.ride) { G.Drive.exit(true); G.Drive.end(); }
  const c = T.build(kind, x, z, yaw, { solo: 1, seed: seed || 7 }); T.cars.push(c); c.empty = true; c.crew.length = 0; c.occ.length = 0;   /* (nobody in it, like a car left parked, 74_town.js: with every seat taken the wheel is not given up) */ c.y = Y0; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.park = (kind, x, z, yaw, seed) => { const T = G.Town, c = T.build(kind, x, z, yaw, { solo: 1, seed: seed || 11 }); T.cars.push(c); c.y = Y0; c.mode = 'park'; c.v = 0; T.place(c, 0); return c; };
window.run = (v, n, st) => { const W = G.Walk; if (v != null) HC.v = v; G.Drive.tank = 1, W.joy = [st || 0, -1]; for (let i = 0; i < n; i++) W.update(1 / 60); G.Drive.tank = 1, W.joy = [0, 0]; return HC.v; };
window.idle = n => { const W = G.Walk; G.Drive.tank = 1, W.joy = [0, 0]; for (let i = 0; i < (n || 30); i++) W.update(1 / 60); return 1; };
window.lamp = (x, z, id) => { const w = G.Walk.w, it = G.Lib.get(id || 'street_lamp'); return it ? w.addInst(G.dbg.makeInst(it, x, Y0, z, 0)) : -1; };
window.dn = c => JSON.stringify(c.units.map(u => (u.dn || []).map(d => [d[6], d[7], d[8], d[9]])));
window.aim = (x, y, z, tx, ty, tz) => { const W = G.Walk, p = W.p; G.Fp.on = false; if (W.ride) { HC.v = 0; G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  const dx = tx - x, dy = ty - y, dz = tz - z; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); return 1; }; 1`.replace(/\n/g, ' ');
