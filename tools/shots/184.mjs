// v184: far trees in the cubes of their level (Land.lodTrees) and far woods as part of the ground
import { game, view, LOAD } from './lib.mjs';
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const at = (y, yaw, pitch) => [...view(`G => [40, -60, ${y}, ${yaw}, ${pitch}]`, 0, 15000), LOAD, 'wait:20000', LOAD, 'wait:15000'];
export default {
  start: [...game(LAKE, 323441721), '(()=>{ G.Quality.lock=5; return 1 })()'],
  shots: [
    { name: 'trees-far', title: 'Trees past the near circle keep their crowns and branches', steps: at(110, 2.6, -.05) },
    { name: 'trees-woods', title: 'From above: the far wood is part of the ground', steps: at(190, 2.6, -.3) },
  ],
};
