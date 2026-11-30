// one owner for every place: no two levels of cubes in one spot (the floor and grass flicker), sharper picture on big screens
import { game, view } from './lib.mjs';
const at = `G=>{const p=G.Walk.p; return [p.x, p.z, p.y+60, p.yaw+2.4, -.12]}`;
export default {
  start: game({ site: ['forest', 'lake'], biome: 'meadow' }, 323441721),
  shots: [
    { name: 'own-ground', title: 'On the ground at the default quality: grass and floor are drawn by exact voxels only', steps: ['G.Quality.lock=5; 1', 'wait:60000'] },
    { name: 'own-far', title: 'From 60 m up at quality 3: every ring is owned by one level of cubes', steps: ['G.Quality.lock=3; 1', ...view(at, 0, 60000)] },
  ],
};
