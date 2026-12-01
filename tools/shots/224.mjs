// v220: classes of vehicles. The pull and the top speed of each class, the blow by ½·m·v² (a dent, a hole, straight through), and the
// drivers who ram a wall built across the road after two to three minutes of honking
import S from './139.mjs';
const tick = n => `(()=>{ for (let i = 0; i < ${n}; i++) G.Walk.update(1 / 60); return 1 })()`;
const undo = '(()=>{ while (G.Hist.at > (window.H0 || 0)) G.Build.undoLast(); return G.Hist.at })()';
// a vehicle of the given kind with its nose at the same place in front of the house wall, at speed v, then 1.5 s of the world
const blow = (k, v) => `(()=>{ window.H0 = G.Hist.at; car('${k}', 78.5, 0, 0); const L = HC.len; let z0 = 32.5 - L / 2; car('${k}', 78.5, z0, 0);
  while (!G.Drive.worldFree(HC, HC.x, z0, 0, 2.6) && z0 > 32.5 - L / 2 - 6) z0 -= .5; HC.z = z0; G.Town.place(HC, 0); G.Crash.sync = 1; G.Walk.joy = [0, 0];
  for (let i = 0; i < 90; i++) { if (i < 30) HC.v = Math.max(HC.v, ${v}); G.Walk.update(1 / 60); } HC.v = 0; HC.z -= 34; HC.x += 30; G.Town.place(HC, 0); return G.Hist.at - H0 })()`.replace(/\n/g, ' ');
const wallView = 'look(70, 72, 20, .35, -.12)';
// the race: one of each class side by side on a strip, full throttle for 2.2 s (the same pedal as the player's: Drive.pedal)
const RACE = `(()=>{ const W = G.Walk, w = W.w, y0 = Math.floor(w.meta.spawn.y) + 40; if (W.ride) { G.Drive.exit(true); G.Drive.end(); }
  for (let x = -48; x <= 48; x++) for (let z = -30; z <= 160; z++) { w.set(x, y0 - 1, z, z === 0 || z === 1 ? 2 : 1); for (let Y = y0; Y < y0 + 16; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); }
  const ks = ['kick_scooter', 'golf_cart', 'car_bus', 'car_van', 'car_mini', 'car_suv', 'car_sport', 'motorcycle'], cs = ks.map((k, i) => { const c = G.Town.build(k, -42 + i * 12, 0, 0, { solo: 1, seed: 11 }); G.Town.cars.push(c); c.mode = 'park'; c.y = y0; c.v = 0; c.z = 2 - c.len / 2; G.Town.place(c, 0); return c; });
  for (let i = 0; i < 132; i++) for (const c of cs) { G.Drive.pedal(c, G.Vcls.get(c), 1, 1 / 60); c.z += c.v / 60; c.dist += c.v / 60; G.Town.place(c, 1 / 60); }
  W.night = false; if (W.tp) W.act('tp'); if (!W.p.fly) W.act('fly'); Object.assign(W.p, { x: 0, y: y0 + 105, z: 34, vy: 0, yaw: 0, pitch: -1.5 });
  return cs.map(c => G.Vcls.get(c).cls + ' ' + (c.z + c.len / 2 - 2).toFixed(0)).join(', '); })()`.replace(/\n/g, ' ');
// a wall of two rows across the home street; the traffic is run for up to five minutes of game time until a driver has rammed a way through
const ANGRY = `(()=>{ const W = G.Walk, w = W.w, sp = w.meta.spawn; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } window.H0 = G.Hist.at;
  const X0 = Math.round(sp.x) + 40; window.WALL = []; for (let z = -34; z <= -7; z++) for (let Y = 64; Y < 70; Y++) for (let x = X0; x < X0 + 2; x++) { w.set(x, Y, z, 5); WALL.push([x, Y, z]); }
  Object.assign(W.p, { x: X0 - 30, z: 0, y: 64 }); if (!W.p.fly) W.act('fly');
  let t = 0; for (; t < 420; t += 1 / 30) { G.Town.update(1 / 30, W.p); if (WALL.some(q => (q[2] > -16 && q[2] < -11 || q[2] > -30 && q[2] < -25) && q[1] < 67 && !w.get(q[0], q[1], q[2])) && t > 1) break; }
  for (let i = 0; i < 20; i++) G.Town.update(1 / 30, W.p);
  W.night = false; Object.assign(W.p, { x: X0 - 34, y: 86, z: -52, vy: 0, yaw: .85, pitch: -.42 }); return t.toFixed(0) + ' s'; })()`.replace(/\n/g, ' ');
export default {
  start: [...S.start, '(()=>{ G.Fp.on = false; return 1 })()'],
  shots: [
    { name: 'classes-race', title: 'Two seconds of full throttle from one line: kick scooter, golf cart, bus, van, city car, off-roader, sports car, motorcycle', steps: [RACE, 'wait:9000'] },
    { name: 'golf-cart-scratch', title: 'A golf cart at its top speed (3 kJ) only knocks a few bricks out of the wall', steps: [blow('golf_cart', 18), tick(60), wallView, 'wait:8000'] },
    { name: 'car-dent', title: 'A car at a third of its top (16 kJ): a dent, its rim crumbles, the rubble lies at the foot of the wall', steps: [undo, blow('car', 24), tick(60), wallView, 'wait:8000'] },
    { name: 'car-hole', title: 'Twice as fast is four times the energy (65 kJ): a hole, and the brick over it comes down', steps: [undo, blow('car', 48), tick(90), wallView, 'wait:8000'] },
    { name: 'bus-through', title: 'A bus at its top (311 kJ, twenty times the car at a third of its speed): a hole as wide as the bus, and the masonry over it comes down', steps: [undo, blow('car_bus', 36), tick(90), wallView, 'wait:8000'] },
    { name: 'angry-driver', title: 'A wall across the road: the drivers honk, and after two to three minutes the first one rams it open', steps: [undo, ANGRY, 'wait:9000'] },
  ],
};
