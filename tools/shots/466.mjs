// v466: no steps on roads in new worlds (gw 70): the height of a wide road runs on across its bends (Span.along), a track that leaves a
// road at a fork follows the road's profile where it lies on it (Span.sib), the snow on a ramp is a shaped block (Land.gen SHSNOW_GW), and
// the markings are lines of pixels (Roads.surf with Roads.px). Seed 20261139: the link road climbs to town along x = -643; seed 20261129:
// a bend of a 3+3 road at (3009, 1642); seed 4242: a track leaves a 1+1 road at (5951, 1640) heading to (5975, 1700).
import { game, TOWN, LOAD } from './lib.mjs';
// the camera at (x, z) dy cells over the land, looking at (tx, tz) tdy cells over the land, in the morning
const AIM = (x, z, dy, tx, tz, tdy) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; W.night=false; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const y=T.at(${x},${z})+${dy}, ty=T.at(${tx},${tz})+${tdy}; Object.assign(p,{x:${x},y,z:${z},vy:0,yaw:Math.atan2(${tx}-(${x}),${tz}-(${z})),pitch:Math.atan2(ty-y,Math.hypot(${tx}-(${x}),${tz}-(${z})))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
export default {
  scenes: [
    { id: 'bend', start: game(TOWN, 20261129), shots: [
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
