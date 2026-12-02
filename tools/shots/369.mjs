// v369: hands on the controls (src/game/63_grip.js): every driver and rider holds the wheel, the bars, the reins, the yoke, the oars;
// the hands turn with the wheel and the bars. Riders of the street from the side, the player at the wheel in the first and third person,
// the reins of a horse, a hay cart, a camel and a dragon.
import { game, TOWN } from './lib.mjs';
// row(kinds, x0, z, dx, yaw, seed, col): vehicles with their crews parked in a row (col: the colour of an animal), steer(k) turns their wheels and bars. look(x, y, z, yaw, pitch):
// the camera flies there. car(kind, x, z, yaw, seed): a vehicle on the street with the player at the wheel. go(n, thr, st): n frames with the
// joystick held. drake(x, z, yaw): the player in the saddle of a dragon. cam(yaw, pitch, zoom): the third person view. fp(): back to the first person view.
const LIB = `G.Fp.on = true; window.row = (kinds, x0, z, dx, yaw, seed0, col) => { const T = G.Town, W = G.Walk; T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0; W.night = false;
  kinds.forEach((k, i) => { const x = x0 + i * dx, c = T.build(k, x, z, yaw, { solo: 1, seed: seed0 + i * 7919, col }); if (!c) return; T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0); window.GY = c.y; });
  return T.cars.length; };
window.steer = k => { for (const c of G.Town.cars) { c.wa = -k * G.Vcls.get(c).sa; c.steer = k; c.wk = 1; G.Town.place(c, 0); } return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; G.Fp.on = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.car = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town; G.Fp.on = true; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.tpD = 0; W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.drake = (x, z, yaw) => { const W = G.Walk, p = W.p, T = G.Town; G.Fp.on = true; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.tpD = 0; W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2), y = g == null ? Math.floor(W.w.meta.spawn.y) : g, u = G.Drive.dragon(x, y, z, yaw, 1); Object.assign(p, { x: x + 4, y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = u; G.Drive.enter({ u, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return !!u; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.v.toFixed(1); };
window.cam = (yaw, pitch, zoom) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); W.tpZ = zoom || 1; p.yaw = yaw; p.pitch = pitch; return 1; };
window.fp = pitch => { const W = G.Walk; if (W.tp) W.act('tp'); W.tpD = 0; W.p.pitch = pitch; return 1; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'hands-two-wheels', title: 'A motorcycle, a moped and an electric scooter: the riders hold the bars, turned into a bend', steps: ['row(["moto", "moped", "scoot"], -40, -13.5, 12, Math.PI / 2, 500)', 'steer(.8)', 'look(-30, GY + 5, -5, Math.PI + .15, -.3)', 'wait:9000'] },
    { name: 'hands-quad-bike', title: 'A quad bike, a bicycle with city bars and a golf cart: hands on the bars and on the wheel', steps: ['row(["quad", "bike", "golf"], -40, -13.5, 12, Math.PI / 2, 700)', 'steer(-.6)', 'look(-29, GY + 7, -4, Math.PI + .1, -.4)', 'wait:9000'] },
    { name: 'hands-reins-horse', title: 'A rider holds the reins: two straps from the hands to the bit', steps: ['row(["rider"], -40, -13.5, 16, Math.PI / 2, 900, "#e8e2d5")', 'look(-33.5, GY + 9, -8.5, Math.PI + .75, -.5)', 'wait:9000'] },
    { name: 'hands-reins-wagon', title: 'The driver of a hay cart holds the reins of the horse in front', steps: ['row(["wagon"], -40, -13.5, 16, Math.PI / 2, 910)', 'look(-30, GY + 12, -4, Math.PI + .6, -.55)', 'wait:9000'] },
    { name: 'hands-reins-camel', title: 'On a camel the reins go to the halter and nod with its head', steps: ['row(["camel"], -40, -13.5, 18, Math.PI / 2, 300, "#c9a273")', 'look(-33, GY + 11, -8, Math.PI + .75, -.45)', 'wait:9000'] },
    { name: 'hands-reins-dragon', title: 'A dragon rider holds the reins to its jaw', steps: ['drake(-40, -13.5, Math.PI / 2)', 'cam(Math.PI * 1.5 + .7, -.45, .4)', 'go(1, 0, 0)', 'wait:7000'] },
    { name: 'hands-wheel-first-person', title: 'At the wheel in the first person view: both hands on the rim, turning with it', steps: ['car("car", -40, -13.5, Math.PI / 2, 900)', 'go(40)', 'go(12, -1, .7)', 'fp(-.3)', 'go(1, -1, .7)', 'wait:7000'] },
    { name: 'hands-wheel-third-person', title: 'The same in a convertible from above: the driver reaches for the wheel with both hands', steps: ['car("car_cabrio", -40, -13.5, Math.PI / 2, 77)', 'go(20, 0, 1)', 'cam(Math.PI * 1.5 + .25, -1, .4)', 'go(1, 0, 1)', 'wait:7000'] },
    { name: 'hands-moto-first-person', title: 'A motorcycle in a turn from the saddle: the hands on the turned bars', steps: ['car("moto", -40, -13.5, Math.PI / 2, 5)', 'go(60)', 'go(25, -1, 1)', 'fp(-.5)', 'go(1, -1, 1)', 'wait:7000'] },
    { name: 'hands-horse-third-person', title: 'The player on a horse: the reins in both hands', steps: ['car("rider", -40, -13.5, Math.PI / 2, 21)', 'go(60)', 'cam(Math.PI / 2 + 2.1, -.3)', 'go(1)', 'wait:7000'] },
  ],
};
