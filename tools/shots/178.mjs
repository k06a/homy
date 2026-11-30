// v178: the far horizon drawn by a ray (src/game/33_ray.js, ☰ → 🔭): the same view with the mode off and on
import { game, view, LOAD } from './lib.mjs';
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const FLY = [...view('G => [40, -60, 150, 2.6, -.2]', 0, 15000), LOAD, 'wait:20000', LOAD, 'wait:15000'];
export default {
  start: [...game(LAKE, 323441721), '(()=>{ G.Quality.lock=5; G.RayFar.set(false, G.Walk.w); return 1 })()'],
  shots: [
    { name: 'ray-off', title: 'The usual horizon: far tiles are meshes', steps: FLY },
    { name: 'ray-on', title: 'The horizon by a ray: the view reaches twice as far, forests keep their trunks and crowns', steps: ['G.RayFar.set(true, G.Walk.w); 1', 'wait:5000', ...FLY] },
  ],
};
