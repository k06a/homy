// water runs into a crater blown on the beach: before, while it runs in, full to the level of the sea, one undo step
import { game } from './lib.mjs';
const SEA = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return G.Flood.n; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; W.night = false; if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.beach = () => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, top = (x, z) => { for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; }; const px = Math.floor(p.x), pz = Math.floor(p.z);
  for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) { const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = top(x, z); if (!t[1] || water(t[1])) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = top(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return window.B = [x, t[0], z, dx, dz]; } } return null; };
window.aim = (back, up) => { const [x, y, z, dx, dz] = B, ex = x + .5 - dx * back + dz * back * .4, ez = z + .5 - dz * back - dx * back * .4, ey = y + up; return look(ex, ey, ez, Math.atan2(x + .5 - ex, z + .5 - ez), Math.atan2(y - ey, Math.hypot(x + .5 - ex, z + .5 - ez))); };
window.put = (x, y, z, n) => { const w = G.Walk.w; G.Walk.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); G.Walk.setMode('look'); return G.Boom.list.length; }; 1`.replace(/\n/g, ' ');
const CAM = '(()=>{ beach(); return aim(16, 13) })()', hold = v => `(()=>{ G.Crash.hold = ${v}; return 1 })()`;
export default {
  start: [...game(SEA, 3), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; return 1 })()', 'wait:6000'],
  shots: [
    { name: 'flood-beach', title: 'A charge on the beach, a few steps from the sea', steps: [CAM, 'put(B[0], B[1], B[2], 3)', 'run(1)', 'wait:9000'] },
    { name: 'flood-running', title: 'Right after the blast the sea runs into the crater, the lowest cells first', steps: ['run(9.4)', 'run(.9)', hold(1), 'wait:9000'] },
    { name: 'flood-full', title: 'The crater is a pool at the level of the sea: never higher, never lower', steps: [hold(0), 'run(8)', 'wait:9000'] },
    { name: 'flood-undo', title: 'One undo step takes the water away together with the crater', steps: ['(()=>{ G.Build.undoLast(); return run(.2) })()', 'wait:9000'] },
  ],
};
