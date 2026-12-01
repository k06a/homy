// v280: a car keeps to the highways, roads and dirt tracks: the navigator's way by car never takes a footpath, a path of a park or a sidewalk
import { game, TOWN, LOAD } from './lib.mjs';
// a mark in the settlement of cell (gx, gz), at (fx, fz) of its radius from its middle; by car or on foot; wait until the route is found
const MARK = (gx, gz, fx, fz, car) => `(()=>{const w=G.Walk.w,s=G.Settle.cell(w.T,${gx},${gz}).s; G.Navi.car=()=>${!!car}; w.marks=[]; w.mark=-1; G.Navi.add(w,s.x+s.R*${fx},s.z+s.R*${fz},0); return 1})()`;
// open the big map at the scale z over the settlement of cell (gx, gz) (f: from the player towards it, 1 = its middle)
const Z = (z, gx, gz, f = 1) => `(()=>{const B=G.BigMap,p=G.Walk.p,s=G.Settle.cell(G.Walk.w.T,${gx},${gz}).s; if(!B.on) B.open(); B.follow=false; B.cx=p.x+(s.x-p.x)*${f}; B.cz=p.z+(s.z-p.z)*${f}; B.zt=${z}; B.setZ(${z}); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:5000'];
const ROUTE = 'until:!!G.Navi.rt && !G.Navi.job';
export default {
  scenes: [
    { id: 'elgvik', start: START, shots: [
      { name: 'route-village-walk', title: '🚶 On foot to a village 1 km away: the footpath across the fields is the short way', steps: [MARK(2, -2, 0, 0, false), ROUTE, Z(16, 2, -2, .5), 'wait:50000'] },
      { name: 'route-village-car', title: '🚗 The same mark by car: only highways, roads and dirt tracks, the footpath is left to the walkers', steps: [MARK(2, -2, 0, 0, true), ROUTE, Z(16, 2, -2, .5), 'wait:30000'] },
    ] },
  ],
};
