// Build 789: the blades of grass with the second renderer (23_blade_wgsl.js, tools/wgpu.test.mjs): the places of build 786, drawn by WebGPU
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', site: [], biome: 'meadow', trees: 2, town: 1, lot: 5, area: 3 };
const at = (x, z, up, yaw, pitch) => `G => { G.Wx.take(1); G.Quality.lock = 5; return [${x}, ${z}, G.Walk.w.T.at(${x}, ${z}) + ${up}, ${yaw}, ${pitch}]; }`;
const GPU = ['G.Wgpu.set(true); 1', 'until:G.Wgpu.active'];
export default {
  gpu: 1, start: [...game(P, 323441721), ...GPU],
  shots: [
    { name: 'webgpu-meadow', note: 1, title: '🌼 A meadow by the road, drawn by WebGPU', steps: [...view(at(-271, -117, 9, .7, -.3)), LOAD] },
    { name: 'webgpu-wheat', note: 1, title: '🌾 Ripe wheat and its stubble, drawn by WebGPU', steps: [...view(at(140, -256, 9, .7, -.3)), LOAD] },
  ],
};
