// Tall grass that feels who goes through it (src/game/79_grass.js): it bends away from the legs of a walker, a car leaves two ruts
// and a flattened band between them, and the grass grows back one cell a minute of the world clock.
// A savanna world (seed 7): the strip of tall dry grass is found by the recipe itself (findStrip), so a change of the land does not break it.
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, site: [], town: 0, biome: 'savanna', fence: 0, trees: 0, pets: 0 };
// groundY: the first cell over the ground (plants are not ground). plants: tall grass cells over it, -9 where anything stands higher.
// flat(x, z0, len): no step over one cell under the whole way of the car (slopes are fine). findStrip(R, len): the level place within R cells of the start where two tyres 8 cells apart run longest through tall grass along +z.
// car(x, z): the player at the wheel of a car heading +z. go(n, thr): n frames with the throttle. look(...): out of the car, a free camera.
// walk(x, z, n): the player on foot there, walking +z for n frames, the camera behind.
const LIB = `window.groundY = (x, z) => { const L = G.Walk.w, M = G.MAT; for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone, M.plain].includes(L.pm[id])) return y + 1; } return 0; };
window.plants = (x, z) => { const L = G.Walk.w, y0 = groundY(x, z); let n = 0; for (let y = y0; y < y0 + 5; y++) { const id = L.get(x, y, z); if (L.plant[id] && L.pm[id] === G.MAT.leaves) n++; else break; } for (let y = y0 + n; y < y0 + 14; y++) if (L.get(x, y, z)) return -9; return n; };
window.flat = (x, z0, len) => { let q = null; for (let k = -20; k < len + 100; k += 2) { const g = groundY(x, z0 + k); if (q != null && Math.abs(g - q) > 1) return false; q = g; for (let d = -5; d <= 5; d++) if (Math.abs(groundY(x + d, z0 + k) - g) > 1) return false; } return true; };
window.findStrip = (R, len) => { const s = G.Walk.w.meta.spawn; let best = null, bn = 0; for (let gz = -R; gz <= R; gz += 6) for (let gx = -R; gx <= R; gx += 6) { const x = Math.floor(s.x + gx), z0 = Math.floor(s.z + gz); if (Math.abs(z0) < 50) continue; let n = 0; for (let k = -12; k < len + 12; k += 2) n += Math.min(2, plants(x - 4, z0 + k)) + Math.min(2, plants(x + 4, z0 + k)); if (n > bn && flat(x, z0, len)) { bn = n; best = [x, z0]; } } window.S = best; window.SY = groundY(best[0], best[1]); return best.concat(bn); };
window.car = (x, z) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); if (W.ride) { G.Drive.exit(true); G.Drive.end(); }
  const c = G.Town.build('car', x, z, 0, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = groundY(Math.floor(x), Math.floor(z)); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw: 0, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = 0; return c.y; };
window.go = (n, thr) => { const W = G.Walk; W.joy = [0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return [HC.x.toFixed(1), HC.z.toFixed(1), G.Grass.cells.size].join(' '); };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.ride) { HC.v = 0; G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.walk = (x, z, n) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); Object.assign(p, { x, z, y: groundY(Math.floor(x), Math.floor(z)), vy: 0, yaw: 0, pitch: -.42 }); if (!W.tp) W.act('tp'); W.joy = [0, -1]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return p.y; };
window.grow = k => { G.Life.T += G.GRASS.grow * k; G.Grass.gT = 1; G.Walk.update(1 / 60); return G.Grass.cells.size; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 5; G.Fp.on = false; G.Law.harm = () => false; G.Walk.night = false; return 1 })()';
export default {
  start: [...game(P, 7), LIB, Q, '(()=>JSON.stringify(findStrip(200, 40)))()', 'wait:5000'],
  shots: [
    { name: 'grass-parting', title: 'Walking through tall grass: the stems bend away from the legs and stand up again behind', steps: ['walk(S[0] + .5, S[1] + 14, 24)', 'wait:20000'] },
    { name: 'grass-ruts', title: 'A car drove through the grass: two ruts down to the ground, the grass between them pressed down to one cell by the body', steps: ['car(S[0] + .5, S[1] - 16)', 'go(200, -.6)', 'go(90, 0)', 'look(S[0] - 3, SY + 15, S[1] - 22, .12, -.42)', 'wait:25000'] },
    { name: 'grass-ruts-above', title: 'The same tracks from above: the trodden ground of the ruts', steps: ['look(S[0] + .5, SY + 36, S[1] - 4, 0, -1.05)', 'wait:20000'] },
    { name: 'grass-regrow-1', title: 'One minute later by the world clock: the grass in the ruts is one cell high again', steps: ['grow(1.01)', 'look(S[0] - 3, SY + 15, S[1] - 22, .12, -.42)', 'wait:20000'] },
    { name: 'grass-regrown', title: 'A few minutes later the grass has grown back fully and the tracks are gone', steps: ['grow(4)', 'wait:20000'] },
  ],
};
