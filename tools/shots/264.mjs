// v264: the big map is lighter while it moves: one level of the land over the whole screen (no rings), no exact voxels or light
// chasing it, the road lines moved instead of drawn again, the light volume in WebAssembly
import { game, TOWN, LOAD } from './lib.mjs';
// open the big map at the scale z (cells per texel), on the player or dx, dz cells away from them
const Z = (z, dx = 0, dz = 0) => `(()=>{const B=G.BigMap,p=G.Walk.p; if(!B.on) B.open(); B.follow=!${dx || dz}; B.cx=p.x+${dx}; B.cz=p.z+${dz}; B.zt=${z}; B.setZ(${z}); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:10000'];
export default {
  scenes: [
    { id: 'wide', start: START, shots: [
      { name: 'map-town-even', title: 'The town from above: the same cube size in the middle and at the edges of the screen', steps: [Z(8), 'wait:45000'] },
      { name: 'map-region-even', title: 'A region 3 km across: one level of the land over the whole screen, sharp up to the corners', steps: [Z(64), 'wait:60000'] },
      { name: 'map-after-drag', title: 'Dragged 2 km away: the picture there a few seconds later', steps: [Z(16, 9000, 4000), 'wait:30000'] },
    ] },
  ],
};
