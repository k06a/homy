// v367: cars of the generator dressed in kits (luxury, sport, off-road, retro, work, eco, painted, taxi) whose parts combine; cars with
// three rows of seats, long people carriers and a limousine; three-wheelers (a tuk-tuk, cargo trikes, a small car with one front wheel,
// a roadster with two); tipping over in a hard bend, worked out from the geometry in the shared physics (Kin.tip, Drive.tip).
import { game, TOWN } from './lib.mjs';
// park(kinds, x0, z, dx, yaw, seed): vehicles parked one after another where the street is level under the whole car (no kerb, no bus stop); view(tx, tz, dx, dy, dz): the camera dx, dy, dz away looks at (tx, tz); look(x, y, z, yaw, pitch): the player flies there.
// car(kind, body, x, z, yaw): a car of that body with the player at the wheel; go(n, thr, st): n frames with the joystick held;
// tip(n): the joystick full to the side with the throttle off until the car lifts its wheels; cam(yaw, pitch): the third person view.
// sheet(list of [item, colours]): pictures of models side by side over the game; sheet() takes them away.
const LIB = `window.park = (kinds, x0, z, dx, yaw, seed0) => { const T = G.Town, W = G.Walk, Y = W.w.meta.spawn.y + 2, gr = (x, z) => G.Ground.at(x, z, Y), g0 = gr(x0, z); let x = x0; T.carT = 1e9; T.routeT = 1e9; W.night = false;
  kinds.forEach((k, i) => { for (let t = 0; t < 60 && ![-11, -5, 0, 5, 11].every(d => [-6, 0, 6].every(e => gr(x + d, z + e) === g0)); t++) x += 2;
    const c = T.build(k, x, z, yaw, { solo: 1, seed: seed0 + i * 7919 }); if (!c) return; T.cars.push(c); c.y = g0; c.mode = 'park'; c.v = 0; T.place(c, 0); window.GY = c.y; x += dx; });
  return T.cars.length; };
window.view = (tx, tz, ox, oy, oz) => look(tx + ox, GY + oy, tz + oz, Math.atan2(-ox, -oz), -Math.atan2(oy, Math.hypot(ox, oz)));
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.seedFor = (k, b) => { for (let s = 1; s < 20000; s++) if (G.CAR.look(k, (Math.imul(s, 2654435761) >>> 9) % 40)[1] === b) return s; return 1; };
window.car = (kind, b, x, z, yaw) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed: seedFor(kind, b) }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.v.toFixed(1); };
window.tip = (n, to) => { const W = G.Walk; W.joy = [1, 0]; for (let i = 0; i < n && (HC.tp || 0) < to; i++) W.update(1 / 60); return (HC.tp || 0).toFixed(2); };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
// looks of every class side by side, each in the colours its kit picks (Cars.slots with no colour given)
const LOOKS = (list) => `(()=>{ const C = G.Cars, keep = C.gc; C.gc = () => {}; const o = []; let i = 0;
  for (const [k, ns] of ${JSON.stringify(list)}) for (const n of ns) { const it = C.it(k, n); o.push([it, C.slots(it, (Math.imul(++i, 2654435761) >>> 0))]); }
  const r = sheet(o, o.length > 24 ? 160 : 190); C.gc = keep; return r; })()`.replace(/\n/g, ' ');
const KITS = LOOKS([['car', [0, 3, 9, 14, 17, 22, 28, 33, 41, 47, 52, 60, 66, 71, 79, 85]], ['car_mini', [2, 7, 13, 20]], ['car_pickup', [1, 6, 11, 17]], ['car_van', [0, 5, 9]], ['car_xl', [2, 6]]]);
const BIG = LOOKS([['car_xl', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], ['car_van', [3, 4, 8, 13, 18, 23]]]);
const MON = LOOKS([['car_monster', [0, 1, 2, 3, 4, 5, 6, 7, 8]]]);
const TRI = LOOKS([['car_tri', [0, 5, 10, 15, 20, 25, 1, 6, 11, 2, 7, 12, 3, 8, 13, 4, 9, 14]]]);
const ROWS = `(()=>{ sheet(); const T = G.Town, R = G.dbg.ROAD, x = G.Walk.w.T.lx / 2 + 20; T.cars.length = 0;
  park(['car', 'car_xl', 'car_mini', 'car_tri', 'car_van', 'car_pickup'], x, R.ln[1], 27, Math.PI / 2, 300); park(['car_xl', 'car', 'car_tri', 'car_van', 'car_mini', 'car'], x, R.ln[-1], 27, -Math.PI / 2, 900);
  window.PX = T.cars.reduce((a, c) => a + c.x, 0) / T.cars.length; return T.cars.length })()`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'cars-park', note: 7, title: 'A street parked full: saloons, hatchbacks, estates, coupes, off-roaders, seven-seaters, minivans, pickups and three-wheelers, each in a kit with its own bumpers, grille, lamps, rims and colours', steps: [ROWS, 'view(PX, G.dbg.ROAD.c, 20, 45, -50)', 'wait:14000'] },
    { name: 'cars-park-low', title: 'The same street at eye height', steps: [ROWS, 'look(PX - 80, GY + 7, G.dbg.ROAD.c, Math.PI / 2, -.08)', 'wait:14000'] },
    { name: 'cars-kits', title: 'Kits and their parts combined: chrome or sport bumpers, bull bars, snorkels, scoops, roof racks, wings, running boards, two-tone and wood paint, eight rim designs', steps: [KITS, 'wait:2500'] },
    { name: 'cars-three-rows', title: 'Three rows of seats: seven-seat SUVs, crossovers and estates, a limousine, long people carriers and a high-roof minibus with four rows', steps: [BIG, 'wait:2500'] },
    { name: 'cars-three-wheelers', title: 'Three-wheelers: tuk-tuks, cargo trikes with a bed or a box, a small car with one front wheel and a roadster with two wheels in front and a V-twin', steps: [TRI, 'wait:2500'] },
    { name: 'monster-trucks', title: 'Monster trucks: 1.7 m tyres with a deep tread, beam axles, shocks and springs under a pickup, an off-roader or a muscle car body', steps: [MON, 'wait:2500'] },
    { name: 'monster-street', title: 'A monster truck (3.7 m wide) on the street next to an ordinary car', steps: ['sheet()', '(()=>{ const T = G.Town, R = G.dbg.ROAD, x = G.Walk.w.T.lx / 2 + 30; T.cars.length = 0; park(["car_monster", "car"], x, R.ln[1], 32, Math.PI / 2, 4250); window.PX = T.cars[0].x; return T.cars.length })()', 'view(PX + 6, G.dbg.ROAD.ln[1], 12, 9, 28 * (Math.sign(G.dbg.ROAD.c - G.dbg.ROAD.ln[1]) || 1))', 'wait:14000'] },
    { name: 'tuk-tip', title: 'A tuk-tuk taken through a hard bend at full speed lifts its inner wheels and rolls over: the limit comes from the track and the height of its centre of mass', steps: ['sheet()', 'car("car_tri", 0, G.Walk.w.T.lx / 2 + 40, G.dbg.ROAD.ln[1], Math.PI / 2)', 'go(200)', 'tip(70, .5)', 'cam(Math.PI / 2 + 2.4, -.25)', 'go(1, 0, 1)', 'wait:8000'] },
  ],
};
