// v193: the slider trades sharpness for distance (Quality.bias): pixels across against the view, far cubes follow the pixels
import { game, view, LOAD } from './lib.mjs';
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const at = b => [`(()=>{ G.Quality.bias=${b}; return 1 })()`, 'wait:8000', ...view('G => [40, -60, 150, 2.6, -.2]', 0, 15000), LOAD, 'wait:20000', LOAD, 'wait:15000'];
export default {
  start: [...game(LAKE, 323441721), '(()=>{ G.Quality.lock=6; return 1 })()'],
  shots: [
    { name: 'bias-sharp', title: 'The slider at "sharpness": more pixels, the view ends sooner', steps: at(-1) },
    { name: 'bias-far', title: 'The slider at "distance": bigger pixels, the same budget reaches a far horizon', steps: at(1) },
  ],
};
