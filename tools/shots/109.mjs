// far levels of detail: the same view at two values of the one quality number, and the start screen
import { game, view } from './lib.mjs';
const at = `G=>{const p=G.Walk.p; return [p.x, p.z, p.y+60, p.yaw+2.4, -.12]}`;
export default {
  start: game({ site: ['forest', 'lake'], biome: 'meadow' }, 323441721),
  shots: [
    { name: 'lod-quality-3', title: 'Quality 3 (a slow device): cubes double in size with the distance, ring borders dissolve, view 340 m', steps: ['G.Quality.lock=3; 1', ...view(at, 0, 60000)] },
    { name: 'lod-quality-6', title: 'Quality 6, same place: a far cube covers 3 pixels at most, view 960 m', steps: ['G.Quality.lock=6; 1', 'wait:240000'] },
    { name: 'lod-quality-6-high', title: 'Quality 6 from 60 m higher: seven rings from 0.4 m to 12.8 m cubes without a visible border', steps: ['G.Walk.p.y+=300; G.Walk.p.pitch=-.3; 1', 'wait:60000'] },
  ],
};
