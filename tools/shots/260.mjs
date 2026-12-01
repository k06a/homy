// v260: the life under the big map: once a person is a few pixels, the people, cars and animals are made around the middle of the map
import { game, TOWN, LOAD } from './lib.mjs';
// the biggest settlement within 4 km, then the map on it at k cells per pixel of the game (life shows from 2 in)
const TO_TOWN = `(()=>{const T=G.Walk.w.T,p=G.Walk.p,o=G.Settle.over(T,p.x-4000,p.z-4000,p.x+4000,p.z+4000,[]); o.sort((a,b)=>b.R-a.R); window._s=o[0]; return 1})()`;
const Z = k => `(()=>{const B=G.BigMap,s=window._s; if(!B.on) B.open(); B.follow=false; B.cx=s.x; B.cz=s.z; const z=${k}*B.k/(G.Render.rt.k/G.Render.dpr); B.zt=z; B.setZ(z); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:10000', TO_TOWN];
export default {
  scenes: [
    { id: 'town', start: START, shots: [
      { name: 'map-life-town', title: 'A town 2.5 km from the player on the map: its residents walk the streets and their cars stand in the car parks, as their day says', steps: [Z(1.4), 'wait:60000'] },
      { name: 'map-life-square', title: 'Closer in: people on the square and the paths, cars in their stalls', steps: [Z(.5), 'wait:40000'] },
    ] },
    { id: 'phone', w: 430, h: 860, start: START, shots: [
      { name: 'map-life-phone', title: 'On a phone: the town centre with its people', steps: [Z(.8), 'wait:60000'] },
    ] },
  ],
};
