// the minimap with the home arrow in the top-left corner
import { game, TOWN } from './lib.mjs';
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'minimap-top-left', title: 'The minimap sits in the top-left corner, with ☰ and the place label to the right of it', steps: [
      `(()=>{const p=G.Walk.p; p.x+=60; p.z-=40; p.yaw+=2; return 1})()`, 'wait:15000'] },
    { name: 'minimap-home-arrow', title: 'Far from home the arrow on the rim points to the house and the distance is shown under the map', steps: [
      `(()=>{const p=G.Walk.p; p.x+=420; p.z+=30; p.yaw-=1.2; return 1})()`, 'wait:25000'] },
  ],
};
