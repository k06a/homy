// v148: the ghost of a catalog item never lands behind the wall that is aimed at
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [], furnish: 1 };
// a wall on the lawn with a niche between two pillars: a radiator five cells wide does not fit into it, and the nearest free spots are
// in front of the niche and behind the wall
const STAGE = `(()=>{ const W = G.Walk, w = W.w, p = W.p, X = Math.floor(p.x), Y = Math.floor(p.y), Z = Math.floor(p.z), a = w.bid(0, '#d9cfc0'), f = w.bid(0, '#b08a5a');
  const box = (x0, y0, z0, x1, y1, z1, v) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(X + x, Y + y, Z + z, v); };
  box(-12, 0, -20, 12, 30, 4, 0); box(-12, -1, -20, 12, -1, 4, f); box(-9, 0, -10, 9, 11, -10, a); box(-2, 0, -9, -2, 11, -8, a); box(2, 0, -9, 2, 11, -8, a);
  W.night = false; Object.assign(p, { x: X + .5, y: Y, z: Z + .5, vy: 0, yaw: Math.PI, pitch: -.16 }); G.Build.startPlace(G.Lib.get('radiator')); window.S0 = [X, Y, Z]; return 1 })()`.replace(/\n/g, ' ');
const ABOVE = `(()=>{ const W = G.Walk, p = W.p, [X, Y, Z] = S0; G.Build.tap(G.Build.hit); if (!p.fly) W.act('fly'); Object.assign(p, { x: X + 13.5, y: Y + 13, z: Z - 9.5, vy: 0, yaw: -Math.PI / 2, pitch: -.6 }); return 1 })()`;
export default { w: 852, h: 393, dpr: 2, start: [...game(P, 7), 'G.Quality.lock = 3; 1'], shots: [
  { name: 'niche-aim', title: 'Aiming at the wall of a niche that is too narrow: the radiator is offered in front of the niche, on the side of the player', steps: [STAGE, 'wait:12000'] },
  { name: 'niche-above', title: 'The same spot from the end of the wall (the player stood on the left): nothing is offered behind the wall', steps: [ABOVE, 'wait:12000'] },
] };
