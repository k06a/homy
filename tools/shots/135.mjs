// riding a unicorn (and any horse that lives in the world) with the physics of the horse
import { game, TOWN } from './lib.mjs';
// stage(): a platform high in the air with a ledge of 4 cells and a wall of 6; a unicorn from the catalog stands on it next to the player.
// ride(n, jumpAt): n frames at full gallop; jumpAt — the x (from the start of the stage) where the jump is pressed. pin(1) holds the pose for the picture.
const LIB = `window.stage = () => { const W = G.Walk, w = W.w, p = W.p, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.floor(s.y) + 60; if (p.fly) W.act('fly'); W.night = false;
  const id = w.get(X, Math.floor(s.y) - 1, Z) || 1; window.SY = Y; window.SX = X;
  const H = x => x < 30 ? 0 : x < 60 ? 4 : 10;
  for (let x = -12; x < 100; x++) for (let z = -12; z <= 12; z++) for (let y = -1; y < H(x); y++) w.set(X + x, Y + y, Z + z, id);
  window.UC = G.Fauna.adopt(G.Town.it('unicorn'), X + 4.5, Y, Z + .5, Math.PI / 2); UC.wait = 1e9;
  Object.assign(p, { x: X + 3.5, y: Y, z: Z + 5.5, vy: 0, yaw: 2.6, pitch: -.25, ground: true }); return G.Fauna.list.indexOf(UC); };
window.hc = () => G.Walk.ride && G.Walk.ride.car;
window.ride = (n, jx) => { const W = G.Walk, c = hc(); W.joy = [0, -1]; let top = 0; for (let i = 0; i < n; i++) { if (jx && c.x - SX > jx && c.gnd) { W.jumpQ = true; jx = 0; } W.update(1 / 60); top = Math.max(top, c.y - SY); } W.joy = [0, 0];
  return [c.id, (c.x - SX).toFixed(1), (c.y - SY).toFixed(2), c.gnd, top.toFixed(2), c.v.toFixed(1)].join(' '); };
window.pin = on => { clearInterval(window.pinI); if (!on) return 1; const c = hc(), s = { x: c.x, y: c.y, z: c.z, vy: c.vy, v: c.v, gnd: c.gnd, tilt: c.tilt, hv: c.hv }; window.pinI = setInterval(() => Object.assign(c, s), 2); return 1; };
window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI / 2 + a; p.pitch = pt == null ? -.2 : pt; return 1; };
window.info = () => [G.Drive.label, !!G.Walk.ride, G.Fauna.list.indexOf(UC), G.Town.cars.filter(c => c.id === 'unicorn').length, (UC.x - SX).toFixed(1), (UC.y - SY).toFixed(1)].join(' '); 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), LIB, Q, 'wait:20000', 'stage()', 'wait:3000'],
  shots: [
    { name: 'unicorn-button', title: 'Next to a unicorn the “🦄 Mount” button appears', steps: ['info()', 'wait:3000'] },
    { name: 'unicorn-ride', title: 'In the saddle: the unicorn steps onto a four-block ledge at a gallop', steps: [`(()=>{ G.Walk.act('ride'); return 1 })()`, 'wait:3000', 'info()', 'side(1.9, -.2)', 'ride(104)', 'pin(1)', 'wait:6000'] },
    { name: 'unicorn-jump', title: 'A jump over the six-block wall', steps: ['pin(0)', 'ride(40, 42)', 'pin(1)', 'wait:6000'] },
    { name: 'unicorn-free', title: 'After getting off the unicorn lives on where it was left', steps: ['pin(0)', 'ride(60)', `(()=>{ hc().v = 0; hc().x = SX + 80; G.Walk.act('ride'); return 1 })()`, 'wait:15000', 'info()', 'side(1.2, -.25)', 'wait:5000'] },
  ],
};
