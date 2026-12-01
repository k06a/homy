// v259: playing from above on the big map (🎮): the camera follows the player and rises with the speed, crowns and roofs over the
// player are screened, the floor above stays as a ghost
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const PLAY = `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); return 1 })()`;
// stand at (x, y, z) found by fn(G) on the ground, not flying
const AT = fn => `(()=>{ const W = G.Walk, p = W.p, q = (${fn})(G); if (!q) return 0; p.x = q[0]; p.y = q[1]; p.z = q[2]; p.fly = false; p.vy = 0; return 1 })()`;
// the nearest open spot with a crown over the head, outside the house
const TREE = `G => { const w = G.Walk.w, p = G.Walk.p, b = w.meta.box; let best = null; for (let dz = -60; dz <= 60; dz += 2) for (let dx = -60; dx <= 60; dx += 2) { const x = Math.floor(p.x + dx) + .5, z = Math.floor(p.z + dz) + .5, X = Math.floor(x), Z = Math.floor(z); if (b && x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3) continue; let y = Math.floor(w.T.at(x, z)) + 12; while (y > 0 && !w.solid(X, y - 1, Z)) y--; if (w.solid(X, y, Z) || w.solid(X, y + 8, Z)) continue; const h = w.raycast(x, y + 9, z, 0, 1, 0, 30, 0); if (h && h.t > 2 && h.t < 14) { const d = Math.hypot(dx, dz); if (!best || d < best[3]) best = [x, y, z, d]; } } return best }`;
// a room on the ground floor of the house
const ROOM = `G => { const w = G.Walk.w, b = w.meta.box, x = Math.floor((b.x0 * 2 + b.x1) / 3) + .5, z = Math.floor((b.z0 + b.z1) / 2) + .5, X = Math.floor(x), Z = Math.floor(z); let y = Math.floor(w.T.at(x, z)) - 2; while (y < 200 && (w.solid(X, y, Z) || w.solid(X, y + 1, Z) || !w.solid(X, y - 1, Z))) y++; return [x, y, z] }`;
// at the wheel of the nearest car of the street, the stick pushed along its way
const DRIVE = `(()=>{ const W = G.Walk, p = W.p, c = G.Town.cars.filter(c => c.kind === 'car' && c.mode !== 'cop' && c.units.length === 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return 0; p.x = c.x; p.z = c.z; p.y = c.y; G.Drive.enter({ u: c, n: 0, now: 1 }); W.joy[0] = Math.sin(c.yaw); W.joy[1] = Math.cos(c.yaw); return 1 })()`;
export default {
  scenes: [
    { id: 'play', w: 900, h: 600, start: [...game(P, 20261129), PLAY, 'wait:30000'], shots: [
      { name: 'play-street', title: '🎮 Playing from above: the camera follows the player, the buttons of the walk come over the map', steps: ['wait:10000'] },
      { name: 'play-under-tree', title: 'Under a crown: what rises over the player near them is drawn through a screen door, the body shows', steps: [AT(TREE), 'wait:40000'] },
      { name: 'play-floor-plan', title: 'Indoors: the floor cut, with the floor above left as a faint ghost', steps: [AT(ROOM), 'wait:40000'] },
      { name: 'play-car', title: 'At the wheel: the camera rises with the speed and leads along the way', steps: [DRIVE, 'wait:60000'] },
    ] },
    { id: 'phone', w: 430, h: 860, start: [...game(P, 20261129), PLAY, 'wait:30000'], shots: [
      { name: 'play-phone', title: 'On a phone: a finger anywhere is the joystick, the map buttons move to the top', steps: ['(()=>{ const W = G.Walk, jb = document.querySelector("#joyb"); G.BigMap.stick(1, 140, 640); G.BigMap.stick(1, 140, 600); return 1 })()', 'wait:20000'] },
    ] },
  ],
};
