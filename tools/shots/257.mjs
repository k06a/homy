// v257: the big map is the world seen from above at every scale: the land is made around the middle of the map with the detail of its zoom
import { game, TOWN, LOAD } from './lib.mjs';
// open the big map at the scale z (cells per texel), on the player or dx, dz cells away from them
const Z = (z, dx = 0, dz = 0) => `(()=>{const B=G.BigMap,p=G.Walk.p; if(!B.on) B.open(); B.follow=!${dx || dz}; B.cx=p.x+${dx}; B.cz=p.z+${dz}; B.zt=${z}; B.setZ(${z}); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:10000'];
export default {
  scenes: [
    { id: 'wide', start: START, shots: [
      { name: 'map-there', title: 'Dragged 170 m away close in: the land is made where the map looks, not only around the player', steps: [Z(.6, 700, -500), 'wait:45000'] },
      { name: 'map-street-zoom', title: 'The street from higher up: the same render, the detail follows the zoom', steps: [Z(5), 'wait:45000'] },
      { name: 'map-towns', title: 'Further out: the land with its towns, rivers and mountains, the roads and names drawn over it', steps: [Z(16), 'wait:50000'] },
      { name: 'map-region', title: 'A region 3 km across, in the coarse levels of the land', steps: [Z(64), 'wait:70000'] },
    ] },
    { id: 'phone', w: 430, h: 860, start: START, shots: [
      { name: 'map-towns-phone', title: 'On a phone: the world around the house from above', steps: [Z(12), 'wait:50000'] },
    ] },
  ],
};
