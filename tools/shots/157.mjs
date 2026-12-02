// cars put together from parts, their interiors, and the small vehicles: a motorcycle, a moped, scooters, a quad bike and a golf cart
import { game, TOWN } from './lib.mjs';
// row(kinds, x0, z, dx, yaw, seed): vehicles with their crews parked in a row. look(x, y, z, yaw, pitch): the player flies there.
// car(kind, x, z, yaw, seed): a vehicle on the street with the player at the wheel. go(n, thr, st): n frames with the joystick held.
// cam(yaw, pitch): the third person view. sheet(list of [item, colours]): pictures of models side by side over the game; sheet() takes them away.
const LIB = `window.row = (kinds, x0, z, dx, yaw, seed0) => { const T = G.Town, W = G.Walk; T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0; W.night = false;
  kinds.forEach((k, i) => { const x = x0 + i * dx, c = T.build(k, x, z, yaw, { solo: 1, seed: seed0 + i * 7919 }); if (!c) return; T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0); window.GY = c.y; });
  return T.cars.length; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.car = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.v.toFixed(1); };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
const LOOKS = `(()=>{ const C = G.Cars, keep = C.gc; C.gc = () => {}; const o = [], cols = ['#d8443c', '#3a5fa8', '#f4f1ea', '#2a2a30', '#3e8948', '#feae34', '#8a8f98', '#68386c', '#2ce8f5']; let i = 0;
  for (const [k, n] of [['car', 14], ['car_mini', 5], ['car_van', 5], ['car_pickup', 6]]) for (let j = 0; j < n; j++) { const B = G.CAR.body[k].length, it = C.it(k, j * 5 % B + (j * 7 % 6) * B); o.push([it, C.slots(it, (i * 2654435761) >>> 0, cols[i++ % 9])]); }
  const r = sheet(o, 200); C.gc = keep; return r; })()`.replace(/\n/g, ' ');
const NEW = `sheet(['car_estate', 'car_cabrio', 'car_sport', 'car_suv', 'motorcycle', 'scooter', 'quad', 'golf_cart', 'kick_scooter', 'escooter', 'car_fire', 'tractor'].map(i => [G.Lib.byId[i], null]), 300)`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'cars-looks', title: 'Thirty of the cars the street now takes its traffic from: saloons, hatchbacks, estates, coupes, convertibles, sports cars, off-roaders, city cars, vans and pickups', steps: [LOOKS, 'wait:2000'] },
    { name: 'cars-catalog', title: 'New in the catalog: an estate, a convertible, a sports car, an off-roader, a motorcycle, a quad bike, a golf cart and an electric scooter; the moped and the kick scooter can be ridden now', steps: [NEW, 'wait:2000'] },
    { name: 'cars-street', title: 'On the street: every car has its own body, lights, rims, roof load and colours of the seats', steps: ['sheet()', 'row(["car", "car", "car", "car_mini", "car_van", "car_pickup"], -55, -13.5, 24, Math.PI / 2, 900)', 'look(5, GY + 20, 20, Math.PI, -.5)', 'wait:9000'] },
    { name: 'car-interior', title: 'At the wheel: the dashboard with dials, the steering wheel turns with the joystick, the mirror on the door', steps: ['car("car", -40, -13.5, Math.PI / 2, 900)', 'go(50)', 'go(25, -1, 1)', '(()=>{ G.Walk.p.pitch = -.3; return 1 })()', 'wait:6000'] },
    { name: 'small-vehicles', title: 'A motorcycle, a moped, an electric scooter, a kick scooter, a quad bike, a golf cart and a bicycle with their riders', steps: ['row(["moto", "moped", "scoot", "scoot", "quad", "golf", "bike"], -32, -13.5, 11, Math.PI / 2, 500)', 'look(3, GY + 12, 12, Math.PI, -.42)', 'wait:9000'] },
    { name: 'moto-lean', title: 'A motorcycle leans into the turn, and the view of its rider leans with it', steps: ['car("moto", -40, -13.5, Math.PI / 2, 5)', 'go(60)', 'go(25, -1, 1)', 'cam(Math.PI / 2 + .5, -.25)', 'go(2, -1, 1)', 'wait:6000'] },
    { name: 'moto-first-person', title: 'The same turn from the saddle: the handlebars are turned, the horizon is tilted', steps: ['car("moto", -40, -13.5, Math.PI / 2, 5)', 'go(60)', 'go(25, -1, 1)', 'wait:6000'] },
    { name: 'quad-off-road', title: 'A quad bike goes across the garden where a car would not', steps: ['car("quad", 8.5, 40, 0, 11)', 'go(150)', 'cam(.6, -.3)', 'go(2)', 'wait:6000'] },
  ],
};
