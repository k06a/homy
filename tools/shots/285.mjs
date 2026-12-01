// v285: a car's way from the home lot keeps to the roads even when the mark lies far from any road (it was one straight line across the country)
import { game, TOWN, LOAD } from './lib.mjs';
const MARK = (x, z, car) => `(()=>{const w=G.Walk.w; G.Navi.car=()=>${!!car}; w.marks=[]; w.mark=-1; G.Navi.add(w,${x},${z},0); return 1})()`;
// the big map at the scale s, its middle at f of the way from the player to (x, z)
const Z = (s, x, z, f) => `(()=>{const B=G.BigMap,p=G.Walk.p; if(!B.on) B.open(); B.follow=false; B.cx=p.x+(${x}-p.x)*${f}; B.cz=p.z+(${z}-p.z)*${f}; B.zt=${s}; B.setZ(${s}); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:5000'];
const ROUTE = 'until:!!G.Navi.rt && !G.Navi.job';
export default {
  scenes: [
    { id: 'wilds', start: START, shots: [
      { name: 'route-car-to-the-wilds', title: '🚗 By car from home to a mark 1.3 km away in the open, 200 m from the nearest road: along the roads to the point nearest to it, then across the country', steps: [MARK(6234, 1308, true), ROUTE, Z(28, 6234, 1308, .5), 'wait:50000'] },
    ] },
  ],
};
