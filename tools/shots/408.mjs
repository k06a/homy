// v408: road ramps instead of staircases (10_shape.js, gw 51): the top cell of a road that climbs is a shaped block whose corners follow
// the height of the road in quarters of a cell. The link road from the home street of seed 20261139 climbs 44 cells to the town along
// x = -643 (lanes x -652..-634, from z -45 to -455); a wooden track bridge climbs over x -72..-24 at z -560.
import { game, TOWN, LOAD } from './lib.mjs';
// the camera at (x, z) dy cells over the land, looking at (tx, tz) tdy cells over the land, in the morning
const AIM = (x, z, dy, tx, tz, tdy) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; W.night=false; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const y=T.at(${x},${z})+${dy}, ty=T.at(${tx},${tz})+${tdy}; Object.assign(p,{x:${x},y,z:${z},vy:0,yaw:Math.atan2(${tx}-(${x}),${tz}-(${z})),pitch:Math.atan2(ty-y,Math.hypot(${tx}-(${x}),${tz}-(${z})))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
// the player's car on the right lane of the link road going up, seen from behind (third person)
const CAR = `(()=>{ const W=G.Walk,p=W.p,D=G.Drive,T=W.w.T; G.Town.carT=1e9; if(p.fly) W.act('fly'); const x=-647.5,z=-120,y=G.Town.ground(x,z,T.at(x,z)+2); const c=D.own('car',null,x,y,z,Math.PI,0); c.y=y; Object.assign(p,{x:x+3,y,z,vy:0,ground:true}); D.enter({u:c,n:0,now:1}); D.end(); W.joy=[0,-.5]; for(let i=0;i<60*2.5;i++) W.update(1/60); W.joy=[0,-.25]; if(!W.tp) W.act('tp'); p.yaw=Math.PI; p.pitch=-.12; return 'car at '+c.z.toFixed(0)+' tilt '+(c.tilt*180/Math.PI).toFixed(1) })()`;
// over the west end of the track bridge, looking along its deck as it climbs east
const DECK = `(()=>{ const W=G.Walk,p=W.p; W.night=false; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); for(const c of G.Town.cars.filter(c=>c.own)) G.Town.cars.splice(G.Town.cars.indexOf(c),1); if(!p.fly) W.act('fly'); Object.assign(p,{x:-84,y:86,z:-560.5,vy:0,yaw:Math.atan2(40,0),pitch:-.22}); return 1 })()`;
export default {
  start: game(TOWN, 20261139),
  shots: [
    { name: 'ramp-road', title: 'The road to town climbs as one smooth slope: no more stairs across the lanes', steps: [AIM(-647, -140, 9, -647, -260, 4), ...SETTLE] },
    { name: 'ramp-side', title: 'Close to the ground: the slope is made of small flat facets, a step of 5 cm at most', steps: [AIM(-628, -185, 6, -643, -232, 0), ...SETTLE] },
    { name: 'ramp-car', title: 'A car drives up on the springs without bumping over steps', steps: [CAR, ...SETTLE] },
    { name: 'ramp-bridge', title: 'The deck of a bridge that climbs is a ramp too', steps: [`(()=>{ const W=G.Walk; W.joy=[0,0]; return 1 })()`, DECK, ...SETTLE] },
  ],
};
