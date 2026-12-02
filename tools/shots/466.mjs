// v466: no steps on roads in new worlds (gw 70): the height of a wide road runs on across its bends (Span.along), a track that leaves a
// road at a fork follows the road's profile where it lies on it (Span.sib), the snow on a ramp is a shaped block (Land.gen SHSNOW_GW), and
// the markings are lines of pixels (Roads.surf with Roads.px). Seed 20261139: the link road climbs to town along x = -643; seed 20261129:
// a bend of a 3+3 road at (3009, 1642), a cable-stayed bridge and a steel truss with a plank deck whose decks are ramps (Span.ramp); seed 4242: a track leaves a 1+1 road at (5951, 1640) heading to (5975, 1700).
import { game, TOWN, LOAD } from './lib.mjs';
// the camera at (x, z) dy cells over the land, looking at (tx, tz) tdy cells over the land, in the morning
const AIM = (x, z, dy, tx, tz, tdy) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; W.night=false; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const y=T.at(${x},${z})+${dy}, ty=T.at(${tx},${tz})+${tdy}; Object.assign(p,{x:${x},y,z:${z},vy:0,yaw:Math.atan2(${tx}-(${x}),${tz}-(${z})),pitch:Math.atan2(ty-y,Math.hypot(${tx}-(${x}),${tz}-(${z})))}); return 1 })()`;
// the camera over the deck of the bridge of kind ty (BRT_NAME) on road key, at the part frac of its length, back cells behind that point
// along the road and up cells over the deck, side cells to its right, looking ahead along the road
const DECK = (key, ty, frac, back, up, side) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,{Roads,Xing,BRT_NAME}=G; W.night=false; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly');
  T._rn||Roads.init(T); const r=Roads.list(T,-4000,-4000,4000,4000,1).find(r=>r.key===${JSON.stringify(key)}), sp=r.sp.find(s=>BRT_NAME[s.ty]===${JSON.stringify(ty)}), f=sp.i0+(sp.i1-sp.i0)*${frac}, f0=Math.max(0,f-${back}/16);
  const [x,z]=Xing.pt(r,f0),[tx,tz]=Xing.tan(r,f0),[ax,az]=Xing.pt(r,f),cx=x-tz*${side},cz=z+tx*${side},y=Xing.hy(r,f0)+${up},ty2=Xing.hy(r,f)+1;
  Object.assign(p,{x:cx,y,z:cz,vy:0,yaw:Math.atan2(ax-cx,az-cz),pitch:Math.atan2(ty2-y,Math.hypot(ax-cx,az-cz))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
export default {
  scenes: [
    { id: 'bend', start: game(TOWN, 20261129), shots: [
      { name: 'deck-stayed', title: 'The deck of a cable-stayed bridge climbs as a smooth slope, its lines are rows of pixels', steps: [DECK('e2147450878:2147581950', 'cable-stayed', .55, 40, 4, 3), ...SETTLE] },
      { name: 'deck-truss', title: 'Over the planks of a steel truss the track rises without steps', steps: [DECK('e2147516416:2147581953', 'steel truss', .35, 30, 3, 2), ...SETTLE] },
      { name: 'bend-lines', title: 'On a bend the lines are even rows of pixels: one cell wide, the median of one width', steps: [AIM(3046, 1606, 30, 2992, 1668, 0), ...SETTLE] },
    ] },
    { id: 'fork', start: game(TOWN, 4242), shots: [
      { name: 'fork', title: 'A track leaves the road at a fork on the level of the road: no step between their asphalts', steps: [AIM(5928, 1606, 18, 5975, 1700, 0), ...SETTLE] },
    ] },
    { id: 'snow', start: game(TOWN, 20261139), shots: [
      { name: 'snow-ramp', title: 'In winter too the road to town is a smooth slope: the snow lies on the ramp', steps: [AIM(-647, -140, 9, -647, -260, 4), ...SETTLE] },
    ] },
  ],
};
