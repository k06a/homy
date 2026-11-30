// climbing with jumps in a row: holds are found by the shape of the voxels (fence tops, hedges, bushes)
import { game, TOWN } from './lib.mjs';
// spot(): a free place in the yard right at the left fence, facing it. climb(n, top): walk into the fence and jump n times;
// top = false stops at the moment the hands hold on and keeps the player hanging there for the picture.
// side(a, pitch): third-person camera turned by a around the player.
const LIB = `window.spot = () => { const W = G.Walk, w = W.w, p = W.p; if (p.fly) W.act('fly'); W.night = false; clearInterval(window.pin);
  for (let i = 0; i < 70; i++) { const z = 40 + (i & 1 ? i >> 1 : -(i >> 1)) + .5; let y = Math.floor(w.meta.spawn.y) + 6; while (y > 0 && !w.solid(4, y - 1, Math.floor(z))) y--;
    if (w.solid(0, y + 3, Math.floor(z)) && !w.solid(0, y + 8, Math.floor(z)) && !W.hitTest(4.5, y, z) && !W.hitTest(3, y, z)) { Object.assign(p, { x: 4.5, y, z, vy: 0, yaw: Math.PI / 2, pitch: -.15, ground: true }); return z; } }
  return 'no spot'; };
window.climb = (n, top) => { const W = G.Walk, p = W.p; let k = 0, xb = 0; W.joy = [0, 1];
  for (let i = 0; i < 600; i++) { if (k < n && (p.ground && i > 20 || p.hung && p.vy <= 0)) { W.jumpQ = true; k++; } W.update(1 / 60); if (!top && k === n && p.hung && p.vy <= 0) break; if (p.hung && !xb) xb = p.x; if (top && xb && p.x < xb - .1) { W.joy = [0, 0]; if (p.ground) break; } }
  W.joy = [0, 0]; const y = p.y; if (!top) window.pin = setInterval(() => { p.y = y; p.vy = 0; p.hang = 1; }, 4); return [p.x, p.y, p.hung, p.ground].join(' '); };
window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI / 2 + a; p.pitch = pt == null ? -.2 : pt; return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const scene = (id, fence, what) => ({
  id, start: [...game({ ...TOWN, fence }, 20261129), LIB, Q, 'wait:60000'],
  shots: [
    { name: id + '-hold', title: `One jump: the hands hold on to the top of the ${what}`, steps: ['spot()', 'wait:2000', 'climb(1, false)', 'side(.8, -.25)', 'wait:6000'] },
    { name: id + '-top', title: `The second jump lifts the player onto the ${what}`, steps: ['spot()', 'wait:1000', 'climb(2, true)', 'side(2.2, -.3)', 'wait:6000'] },
  ],
});
export default { scenes: [scene('fence', 1, 'fence'), scene('hedge', 2, 'hedge')] };
