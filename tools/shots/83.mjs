// the Island location: a house on an island, the street crosses the water on a bridge
import { game, view } from './lib.mjs';
export default {
  start: game({ site: ['island', 'lake', 'forest'], outs: ['hut'], biome: 'meadow' }, 21),
  shots: [
    { name: 'island-from-the-air', title: 'The house on an island in a forest lake, the street crosses the water on a bridge', steps: view(`G=>{const T=G.Walk.w.T; return [T.lx/2-190, -150, 150, .9, -.38]}`, 0, 45000) },
    { name: 'island-bridge', title: 'On the bridge to the island', steps: view(`G=>{const T=G.Walk.w.T; return [T.lx+150, -4, 71, -Math.PI/2-.12, -.08]}`) },
    { name: 'island-jetty-boat', title: 'The jetty behind the garden with a rowing boat and the fishing hut', steps: view(`G=>{const T=G.Walk.w.T,w=T.walk; return [w.x-34, w.z1+16, 78, Math.PI-.75, -.3]}`) },
  ],
};
