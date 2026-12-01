// v239: E next to W is the green button on a computer (sit down, get in a car, board, draw curtains, ...); the catalog moved to B;
// the buttons wear the letters of their keys
import { game, TOWN } from './lib.mjs';
// go(id): stand in front of a seat (as in 100.mjs), looking at it
const GO = `window.go = (id) => { const W = G.Walk, p = W.p, w = W.w, i = w.insts.filter(i => i && i.id === id)[0]; if (!i) return 'none'; const d = i.d, M = i.M, fx = M[8] * 4, fz = M[10] * 4; G.Sit.end();
  p.x = i.x + d[0] / 2 + fx * (i.it.model.size[2] / 8 + 1.6); p.z = i.z + d[2] / 2 + fz * (i.it.model.size[2] / 8 + 1.6); p.y = i.y; p.yaw = Math.atan2(-fx, -fz); p.pitch = -.45; return id; };
window.face = (a, pt) => { const p = G.Walk.p, O = G.Sit.pose(G.Sit.on, {}); p.yaw = O.yaw + Math.PI + (a || 0); p.pitch = pt; return 1; }; 1`.replace(/\n/g, ' ');
// a computer: the key letters show on the buttons (the release runner has a touch screen, so it is switched on by hand); first person, day
const DESK = `(()=>{ const W = G.Walk; G.Mouse.desk = true; W.hud.classList.add('desk'); W.night = false; W.setZoom(0, true); G.Quality.lock = 7; return 1 })()`;
// a parked car on the lot; the player stands where the driver's door is offered, looking at the car
const CAR = `(()=>{ const W = G.Walk, p = W.p; G.Sit.end(); if (p.fly) W.act('fly'); if (W.tp) W.act('tp');
  const c = G.Town.build('car', 8.5, 22.5, Math.PI, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = Math.floor(W.w.meta.spawn.y); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  const u = c.units[0]; for (let dx = -7; dx <= 7; dx += .5) for (let dz = -7; dz <= 7; dz += .5) { p.x = c.x + dx; p.z = c.z + dz; p.y = c.y; p.vy = 0; if (W.hitTest(p.x, p.y, p.z)) continue;
    const f = G.Drive.find(p); if (f && f.u === u && f.n === 0) { p.yaw = Math.atan2(c.x - p.x, c.z - p.z) + .35; p.pitch = -.3; G.Drive.nearT = 0; return 'car'; } } return 'nocar'; })()`.replace(/\n/g, ' ');
// the door animation runs on the town clock, which crawls on a software renderer: finish it at once
const FIN = `(()=>{ if (G.Drive.tr) G.Drive.end(); return 1 })()`;
const say = `(()=>{ const f = G.Walk.focus(); return 'green: ' + f.a + ' ' + G.loc(f.l || '') })()`;
export default {
  scenes: [
    { id: 'desk', w: 1280, h: 800, dpr: 1, start: [...game(TOWN, 20261129), GO, DESK, 'wait:8000'], shots: [
      { name: 'e-sit-down', title: 'A computer: every button wears its key; looking at an armchair, the green button offers “Sit down” under E', steps: [`go('armchair')`, 'wait:6000', 'until:G.Sit.near', 'wait:1500', say] },
      { name: 'e-seated', title: 'One press of E: seated in the armchair, E now stands up', steps: ['key:KeyE,80', 'wait:3000', `'seated: ' + !!G.Sit.on`, `(()=>{ G.Walk.act('tp'); face(-.7, -.3); return 1 })()`, 'wait:5000', say] },
      { name: 'e-car', title: 'Beside a parked car: E is “Drive”', steps: ['key:KeyE,80', 'wait:2000', `'seated: ' + !!G.Sit.on`, CAR, 'wait:8000', say] },
      { name: 'e-at-the-wheel', title: 'E pressed: at the wheel; E again gets out', steps: ['key:KeyE,80', 'wait:3000', `'getting in: ' + (G.Drive.tr && G.Drive.tr.k)`, FIN, 'wait:3000', `'riding: ' + !!G.Walk.ride`, say] },
      { name: 'e-help', title: 'Out of the car with E; the help in the ☰ menu: E — use (hold: more), B — catalog', steps: ['key:KeyE,80', 'wait:3000', `'getting out: ' + (G.Drive.tr && G.Drive.tr.k)`, FIN, `'riding: ' + !!G.Walk.ride`,
        `(()=>{ G.Walk.act('menu'); G.Walk.act('m-help'); return 1 })()`, 'wait:4000'] },
    ] },
  ],
};
