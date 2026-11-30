// far tiles built by worker threads: the picture is the same as before, it only arrives faster
import { game, view } from './lib.mjs';
const at = `G=>{const p=G.Walk.p; return [p.x, p.z, p.y+60, p.yaw+2.4, -.12]}`;
export default {
  start: game({ site: ['forest', 'lake'], biome: 'meadow' }, 323441721),
  shots: [
    { name: 'workers-far', title: 'The distance built by worker threads (quality 3)', steps: ['G.Quality.lock=3; 1', ...view(at, 0, 60000)] },
  ],
};
