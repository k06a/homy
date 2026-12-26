// Build 748: the last save of the living world is never lost (tools/entsave.test.mjs, tools/tow.test.mjs part save). A tow truck lifts a car
// in one go, the world is saved while the save before is still being written, and the page goes away at once: the car is on the wheel-lift.
import { game, TOWN } from './lib.mjs';
const LIFT = `(()=>{ const W = G.Walk, T = G.Town, D = G.Drive, H = G.Hitch, p = W.p, s = W.w.meta.spawn; W.night = false; W.dayT = 400; p.fly = false; T.cars.length = 0; T.carT = T.routeT = 1e9;
  const x = p.x, z = G.TOWN_LANE ? G.TOWN_LANE[1] : -20, y = G.Ground.road(x, z), a = D.own('car_tow', null, x, y, z, Math.PI / 2, 0); T.place(a, 0); Object.assign(p, { x, y, z }); D.enter({ u: a, n: 0, now: 1 }); D.end();
  const b = T.build('car', x - 14, z, Math.PI / 2, { solo: 1, seed: 4949 }); T.cars.push(b); b.y = G.Ground.road(x - 14, z); b.mode = 'park'; b.v = 0; b.empty = true; b.crew.length = b.occ.length = 0; T.place(b, 0);
  H.ofT = 0; H.ui(1); H.act(); let n = 0; for (; n < 1800 && a.units.length < 2; n++) W.update(1 / 60); for (let i = 0; i < 60; i++) W.update(1 / 60); console.log('engine lifted', a.units.length, 'after', n); G.Save.now(); location.reload(); return 1 })()`.replace(/\n\s*/g, ' ');
const RESUME = `(()=>{ const b = [...document.querySelectorAll('button')].find(b => /resume|continue|продолж/i.test(b.textContent)); b ? b.click() : G.Game.play(); return 1 })()`;
const LOOK = `(()=>{ const W = G.Walk, p = W.p, a = W.ride && W.ride.car; if (!a) { console.log('engine no truck'); return 0; } console.log('engine after the reload', a.id, a.units.length); G.Drive.exit(true); G.Drive.end(); W.night = false; W.dayT = 400;
  p.x = a.x - 4; p.z = a.z + 13; p.y = G.Ground.road(p.x, p.z) + 1; p.yaw = Math.PI; p.pitch = -.12; G.Fp.on = false; return 1 })()`.replace(/\n\s*/g, ' ');
export default {
  start: game({ ...TOWN, site: ['town'] }, 20261129),
  shots: [{ name: 'tow-after-reload', note: 1, title: '💾 A car on the tow truck is still there after the game is opened again', steps: ['wait:4000', LIFT, 'wait:14000', RESUME, 'wait:20000', LOOK, 'wait:6000'] }],
};
