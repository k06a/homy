// far districts: a car park within reach fills with cars a few per frame (37_garage.js, Garage.pend) instead of stalling one frame
import { game, TOWN, LOAD } from './lib.mjs';
// over the roof deck of the car park nearest to the centre of the nearest town that has one, looking down at it across the corner
const over = (up, back) => `(()=>{const W=G.Walk,w=W.w,p=W.p,T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
  for(const s of T){ const P=G.Settle.plan(w,s); if(!P.garages||!P.garages.length) continue; const g=P.garages.slice().sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z))[0];
    W.night=false; p.fly=true; p.x=g.x0-${back}; p.z=g.z0-${back}; p.y=s.y+g.K*13+${up}; p.vy=0; p.yaw=Math.atan2(g.x-p.x,g.z-p.z); p.pitch=-Math.atan2(${up}+8,Math.hypot(g.x-p.x,g.z-p.z)); G.__g=g; return s.name+' '+g.K; } return 0})()`;
// the frames of the walk until the car park is filled (the cars come over several frames now)
const fill = `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; let n=0; for(;n<400&&(G.Garage.pend||!G.__g.seen);n++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return n})()`;
export default {
  start: [...game(TOWN, 20261133), `(()=>{const L=G.Life; L.T+=13-L.h; L.h=13; return 1})()`, 'wait:3000'],
  shots: [
    { name: 'carpark', title: 'A car park of a town just reached: its decks fill with parked cars a few per frame, with no stall on arrival', steps: [over(40, 30), LOAD, fill, LOAD, 'wait:20000'] },
  ],
};
