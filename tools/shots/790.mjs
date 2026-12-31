// Build 790: the blades of grass with the second renderer (23_blade_wgsl.js, tools/wgpu.test.mjs): the places of build 786, drawn by WebGPU;
// and a bush that bends from its foot up (tools/sway.test.mjs): flowering bushes, the clock held at the crest of a gust front
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', site: [], biome: 'meadow', trees: 2, town: 1, lot: 5, area: 3 };
const at = (x, z, up, yaw, pitch) => `G => { G.Wx.take(1); G.Quality.lock = 5; return [${x}, ${z}, G.Walk.w.T.at(${x}, ${z}) + ${up}, ${yaw}, ${pitch}]; }`;
const GPU = ['G.Wgpu.set(true); 1', 'until:G.Wgpu.active'];
// the strongest wind of the next hours at a place: the clock of the wind stands still there
const FRONT = (x, z) => `(()=>{ const W = G.Wind, t0 = G.Wx.clock(); let b = 0, T = t0; for (let t = t0; t < t0 + 20000; t++) { const g = W.gust(${x}, ${z}, t); if (g > b) { b = g; T = t; } } G.Wx.clock = () => T; return b })()`;
export default { scenes: [
  { id: 'webgpu', gpu: 1, start: [...game(P, 323441721), ...GPU], shots: [
    { name: 'webgpu-meadow', note: 1, title: '🌼 A meadow by the road, drawn by WebGPU', steps: [...view(at(-271, -117, 9, .7, -.3)), LOAD] },
    { name: 'webgpu-wheat', note: 1, title: '🌾 Ripe wheat and its stubble, drawn by WebGPU', steps: [...view(at(140, -256, 9, .7, -.3)), LOAD] },
  ] },
  { id: 'gust', start: game(P, 323441721), shots: [
    { name: 'bush-in-a-gust', note: 2, title: '🌬️ Flowering bushes in a strong gust', steps: [...view(at(-344, -104, 7, 0, -.35)), FRONT(-344, -88), LOAD, 'wait:4000'] },
  ] },
] };
