// front wheels that steer: every vehicle on wheels turns them by the steering and swings about its rear axle (73_kin.js); trailers on the hitch
import { game, TOWN } from './lib.mjs';
import S157 from './157.mjs';
const LIB = S157.start.find(s => s.startsWith('window.row'));
// lock(a): every vehicle of the row has its front wheels turned by a (radians)
const LOCK = `window.lock = a => { for (const c of G.Town.cars) { c.wa = a; G.Town.place(c, 0); } return G.Town.cars.length; }; 1`;
// tow(kind, seed): a vehicle with a trailer behind, the player at the wheel (seeds are tried until the trailer comes)
const TOW = `window.tow = (kind, x, z, yaw) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  let c = null; for (let s = 1; s < 400 && !(c && c.units.length > 1); s++) c = T.build(kind, x, z, yaw, { seed: s * 7919 }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.units.length; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, LOCK, TOW, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'wheels-turned', title: 'Front wheels that steer: a saloon, a pickup, a quad bike, a golf cart and a motorcycle with the wheel turned', steps: ['row(["car", "car_pickup", "quad", "golf", "moto"], -34, -13.5, 12, 0, 900)', 'lock(.5)', 'look(-44, GY + 8, 6, 2.2, -.3)', 'wait:9000'] },
    { name: 'big-wheels-turned', title: 'The bus, the fire engine and the tractor steer their front wheels too', steps: ['row(["tractor", "car_fire", "car_bus"], -34, -16, 18, 0, 77)', 'lock(.5)', 'look(-52, GY + 15, 18, 2.3, -.36)', 'wait:9000'] },
    { name: 'turn-third-person', title: 'At the wheel: the car turns about its rear axle, the front wheels show the turn (the smallest circle follows from the wheelbase and the full lock of the class)', steps: ['car("car", -40, -13.5, Math.PI / 2, 900)', 'go(45)', 'go(22, -.4, -1)', 'cam(Math.PI / 2 + 2.3, -.3)', 'go(2, -.4, -1)', 'wait:6000'] },
    { name: 'trailer-hitch', title: 'A trailer hangs on the hitch: in a bend it swings about it and follows its own wheels', steps: ['tow("tractor", -40, -13.5, Math.PI / 2)', 'go(50, -1, 0)', 'go(40, -.6, -1)', 'cam(Math.PI / 2 + 2.1, -.45)', 'go(2, -.6, -1)', 'wait:6000'] },
  ],
};
