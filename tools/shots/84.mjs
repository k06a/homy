// automatic quality: the same view at a low and at a high level of the quality ladder, and the one setting left in the menu
import { game, view } from './lib.mjs';
const at = `G=>{const p=G.Walk.p; return [p.x+40, p.z-30, p.y+34, p.yaw+2.4, -.2]}`;
export default {
  start: game({ site: ['forest', 'lake'], biome: 'autumn' }, 323441721),
  shots: [
    { name: 'quality-low', title: 'A slow device (level 3 of 10): exact voxels near the player, bigger cubes soon after', steps: ['G.Quality.lock=2; 1', ...view(at, 0, 40000)] },
    { name: 'quality-high', title: 'A fast device (level 8 of 10), same place: exact voxels reach three times further, the view goes to 1 km', steps: ['G.Quality.lock=7; 1', 'wait:90000'] },
    { name: 'quality-menu', title: 'One setting instead of two sliders: the frame rate to hold', steps: ["G.Walk.act('menu'); 1", 'wait:1500'] },
  ],
};
