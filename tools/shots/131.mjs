// walking onto ledges up to two cells high without a jump (a third cell still needs one)
import { game, TOWN } from './lib.mjs';
// stage(): a platform high in the air with stairs of two-cell steps and, further on, a three-cell wall.
// walk(n): n frames of walking forward with no jump. side(a, pitch): third-person camera turned by a around the player.
const LIB = `window.stage = () => { const W = G.Walk, w = W.w, p = W.p, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.floor(s.y) + 60; if (p.fly) W.act('fly'); W.night = false;
  const id = w.get(X, Math.floor(s.y) - 1, Z) || 1; window.SY = Y;
  for (let x = -6; x < 60; x++) for (let z = -8; z <= 8; z++) { const h = x < 8 ? 0 : x < 40 ? 2 * Math.min(4, 1 + Math.floor((x - 8) / 6)) : 8 + 3; for (let y = -1; y < h; y++) w.set(X + x, Y + y, Z + z, id); }
  Object.assign(p, { x: X + .5, y: Y, z: Z + .5, vy: 0, yaw: Math.PI / 2, pitch: -.1, ground: true }); W.eyeY = p.y + 8; return 1; };
window.walk = n => { const W = G.Walk, p = W.p; W.joy = [0, -1]; let s = 0; for (let i = 0; i < n; i++) { W.update(1 / 60); s = Math.min(s, W.stepY); } W.joy = [0, 0]; return [p.x.toFixed(2), p.y - SY, p.ground, s.toFixed(2)].join(' '); };
window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI / 2 + a; p.pitch = pt == null ? -.2 : pt; return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), LIB, Q, 'wait:20000', 'stage()', 'wait:3000'],
  shots: [
    { name: 'step-first-person', title: 'Two-cell steps ahead: the player just walks up', steps: ['walk(40)', 'wait:5000'] },
    { name: 'step-stairs', title: 'On the stairs of two-cell steps, no jump pressed', steps: ['walk(60)', 'side(2.3, -.3)', 'wait:6000'] },
    { name: 'step-wall', title: 'A three-cell ledge still stops the walk: it needs a jump', steps: ['side(0, -.1)', 'walk(240)', 'side(2.3, -.3)', 'wait:6000'] },
  ],
};
