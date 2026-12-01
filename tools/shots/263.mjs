// v263: the navigator's route follows the real streets inside the towns and the roads between them, on foot and by car
import { game, TOWN, LOAD } from './lib.mjs';
// a mark in the settlement of cell (gx, gz), at (fx, fz) of its radius from its middle; by car or on foot; wait until the route is found
const MARK = (gx, gz, fx, fz, car) => `(()=>{const w=G.Walk.w,s=G.Settle.cell(w.T,${gx},${gz}).s; G.Navi.car=()=>${!!car}; w.marks=[]; w.mark=-1; G.Navi.add(w,s.x+s.R*${fx},s.z+s.R*${fz},0); return 1})()`;
// open the big map at the scale z over the settlement of cell (gx, gz) (f: from the player towards it, 1 = its middle)
const Z = (z, gx, gz, f = 1) => `(()=>{const B=G.BigMap,p=G.Walk.p,s=G.Settle.cell(G.Walk.w.T,${gx},${gz}).s; if(!B.on) B.open(); B.follow=false; B.cx=p.x+(s.x-p.x)*${f}; B.cz=p.z+(s.z-p.z)*${f}; B.zt=${z}; B.setZ(${z}); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:5000'];
const ROUTE = 'until:!!G.Navi.rt && !G.Navi.job';
export default {
  scenes: [
    { id: 'desert', start: START, shots: [
      { name: 'route-desert-town-walk', title: '🚶 On foot to the far side of a desert town 550 m away: along the roads, then across the town along its streets right up to the mark, the corners rounded', steps: [MARK(1, -1, .45, -.35, false), ROUTE, Z(3.5, 1, -1), 'wait:70000'] },
      { name: 'route-desert-town-car', title: '🚗 The same mark by car: the broad streets are taken, the narrow lanes only at the very end', steps: [MARK(1, -1, .45, -.35, true), ROUTE, Z(3.5, 1, -1), 'wait:20000'] },
      { name: 'route-overview', title: '🛣️ The whole way from the house: the home street, the roads between the towns and the streets of the town at the end', steps: [Z(12, 1, -1, .5), 'wait:50000'] },
    ] },
    { id: 'home', start: START, shots: [
      { name: 'route-home-town', title: '🏘️ A mark in the town next to the house: along the road to town and the avenue, round the roundabout and on through the side streets', steps: [MARK(-1, -1, .35, -.4, false), ROUTE, Z(3.5, -1, -1), 'wait:70000'] },
    ] },
  ],
};
