// v191: the "Detail ↔ distance" slider (Quality.bias): the same quality number spent on fine cubes or on a far view
import { game, view, LOAD } from './lib.mjs';
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const at = b => [`(()=>{ G.Quality.bias=${b}; return 1 })()`, 'wait:8000', ...view('G => [40, -60, 150, 2.6, -.2]', 0, 15000), LOAD, 'wait:20000', LOAD, 'wait:15000'];
export default {
  start: [...game(LAKE, 323441721), '(()=>{ G.Quality.lock=6; return 1 })()'],
  shots: [
    { name: 'bias-detail', title: 'The slider at "detail": fine cubes, the view ends sooner', steps: at(-1) },
    { name: 'bias-distance', title: 'The slider at "distance": the same budget reaches a far horizon', steps: at(1.5) },
  ],
};
