// v252: the big map close in is the real world seen from straight above (73_minimap_big.js, draw3d), indoors a floor plan
import { game, TOWN, LOAD } from './lib.mjs';
// open the big map on the player at the scale z (cells per texel)
const Z = z => `(()=>{const B=G.BigMap; if(!B.on) B.open(); B.follow=true; B.zt=${z}; B.setZ(${z}); return 1})()`;
// into the own house, a little east of its middle, on the ground floor
const IN = "(()=>{const W=G.Walk,p=W.p,b=W.w.meta.box; G.BigMap.close(); p.fly=false; p.x=(b.x0+b.x1)/2+4; p.z=(b.z0+b.z1)/2; p.y=66; p.vy=0; for(let i=0;i<60;i++) W.update(1/60); return 1})()";
const NIGHT = "(()=>{const W=G.Walk; W.night=true; for(let i=0;i<240;i++) W.update(1/60); return 1})()";
export default {
  scenes: [
    { id: 'wide', start: [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:15000'], shots: [
      { name: 'map-real-street', title: 'Close in, the big map is the world itself seen from straight above: the street, the garden, the trees and their shadows', steps: [Z(.8), 'wait:15000'] },
      { name: 'map-real-blend', title: 'Zooming out, the real picture fades into the schematic map', steps: [Z(1.8), 'wait:15000'] },
      { name: 'map-floor-plan', title: 'Under a roof the map shows the room: everything above the ceiling around the player is lifted away', steps: [IN, 'wait:3000', Z(.5), 'wait:15000'] },
      { name: 'map-floor-plan-close', title: 'Zoomed in twice as far as before: the furniture of the hall', steps: [Z(.2), 'wait:10000'] },
      { name: 'map-floor-plan-night', title: 'The same plan at night, lit by the lamps of the house', steps: [NIGHT, Z(.5), 'wait:20000'] },
    ] },
    { id: 'phone', w: 430, h: 860, start: [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:15000'], shots: [
      { name: 'map-real-phone', title: 'On a phone: the house and the street from above', steps: [Z(.6), 'wait:15000'] },
    ] },
  ],
};
