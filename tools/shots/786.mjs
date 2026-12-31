// Build 786: grass as blades (23_blade.js; tools/blade.test.mjs). A new world by the fields: ripe wheat beside its stubble, a meadow by the road,
// lavender in rows, the reeds of a pond, and a trail trodden through young sunflowers.
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', site: [], biome: 'meadow', trees: 2, town: 1, lot: 5, area: 3 };
const at = (x, z, up, yaw, pitch) => `G => { G.Wx.take(1); G.Quality.lock = 5; return [${x}, ${z}, G.Walk.w.T.at(${x}, ${z}) + ${up}, ${yaw}, ${pitch}]; }`;
const TRAIL = `(()=>{ const g = G.Grass, T = G.Walk.w.T; for (let s = 0; s < 100; s += .5) { const x = -275 - s * .6 + Math.sin(s * .1) * 5, z = -122 - s * .7; for (const e of [0, 9]) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) g.mark(x + a + e, Math.floor(T.at(Math.floor(x + a + e), Math.floor(z + b))), z + b, g.T(), 0, 0); } return 1 })()`;
export default {
  start: game(P, 323441721),
  shots: [
    { name: 'ripe-wheat', note: 1, title: '🌾 Ripe wheat stands beside its stubble', steps: [...view(at(140, -256, 9, .7, -.3)), LOAD] },
    { name: 'meadow', note: 1, title: '🌼 A meadow in flower by the road', steps: [...view(at(-271, -117, 9, .7, -.3)), LOAD] },
    { name: 'lavender', note: 1, title: '💜 Lavender in rows', steps: [...view(at(652, -146, 10, .7, -.3)), LOAD] },
    { name: 'reeds', note: 2, title: '🌱 Reeds by the pond, a meadow, stubble: each its own height', steps: [...view(at(160, -290, 9, 3.9, -.2)), LOAD] },
    { name: 'trail', note: 2, title: '👣 A trail trodden through a field', steps: [...view(at(-271, -117, 12, 3.9, -.45)), LOAD, TRAIL, 'until:!G.Grass.pend.length', 'wait:25000'] },
  ],
};
