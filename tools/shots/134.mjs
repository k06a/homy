// the horse under the player: steps over ledges of 3 to 4 cells, jumps 5 to 6
import { game, TOWN } from './lib.mjs';
// stage(): a platform high in the air: two ledges of 4 cells, then a wall of 6 and far behind it a wall of 9; the player mounts a horse there.
// ride(n, jumpAt): n frames at full gallop; jumpAt — the x (from the start of the stage) where the jump is pressed. side(a, pitch): the camera.
const LIB = `window.stage = () => { const W = G.Walk, w = W.w, p = W.p, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.floor(s.y) + 60; if (p.fly) W.act('fly'); W.night = false;
  const id = w.get(X, Math.floor(s.y) - 1, Z) || 1; window.SY = Y; window.SX = X;
  const H = x => x < 24 ? 0 : x < 44 ? 4 : x < 70 ? 8 : x < 110 ? 14 : 23;
  for (let x = -10; x < 130; x++) for (let z = -10; z <= 10; z++) for (let y = -1; y < H(x); y++) w.set(X + x, Y + y, Z + z, id);
  const c = G.Town.build('rider', X + .5, Z + .5, Math.PI / 2, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = Y; c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: X + .5, y: Y, z: Z + 3.5, vy: 0, yaw: Math.PI / 2, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); p.yaw = Math.PI / 2; p.pitch = -.1; return c.mode; };
window.ride = (n, jx) => { const W = G.Walk, c = HC; W.joy = [0, -1]; let top = 0; for (let i = 0; i < n; i++) { if (jx && c.x - SX > jx && c.gnd) { W.jumpQ = true; jx = 0; } W.update(1 / 60); top = Math.max(top, c.y - SY); } W.joy = [0, 0];
  return [(c.x - SX).toFixed(1), (c.y - SY).toFixed(2), c.gnd, top.toFixed(2), c.v.toFixed(1), (W.p.y - SY).toFixed(2)].join(' '); };
window.pin = on => { clearInterval(window.pinI); if (!on) return 1; const c = HC, s = { x: c.x, y: c.y, z: c.z, vy: c.vy, v: c.v, gnd: c.gnd, tilt: c.tilt, hv: c.hv }; window.pinI = setInterval(() => Object.assign(c, s), 2); return 1; };
window.back = x => { pin(0); const c = HC; c.x = SX + x; c.v = 0; c.vy = 0; G.Town.place(c, 0); return 1; };
window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI / 2 + a; p.pitch = pt == null ? -.2 : pt; return [HC.tilt, HC.hv, HC.y - SY, HC.gnd].join(' '); }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), LIB, Q, 'wait:20000', 'stage()', 'wait:3000'],
  shots: [
    { name: 'horse-step', title: 'A ledge of four blocks: the horse steps onto it at a gallop', steps: ['side(1.9, -.2)', 'ride(79)', 'pin(1)', 'side(1.9, -.2)', 'wait:6000'] },
    { name: 'horse-wall', title: 'Six blocks are too high for a step: without a jump the horse stops', steps: ['pin(0)', 'ride(200)', 'side(1.9, -.2)', 'wait:6000'] },
    { name: 'horse-jump', title: 'The jump clears the six-block wall', steps: ['back(46)', 'ride(62, 57)', 'pin(1)', 'side(1.9, -.2)', 'wait:6000'] },
    { name: 'horse-top', title: 'Up on the wall; nine blocks ahead stay a wall even with a jump', steps: ['pin(0)', 'ride(40)', 'ride(200, 96)', 'side(1.9, -.2)', 'wait:6000'] },
  ],
};
