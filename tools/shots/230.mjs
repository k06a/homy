// v230: nobody walks through walls. A wall is built right across the way of a resident of a town: they leave their schedule, walk round
// it and go on; a block put inside somebody pushes them out to the nearest free spot
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest town at hour h, the player flying over it
const town = h => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+12; p.z=s.z+12; p.y=s.y+30; ${SETH} setH(${h}); G.__s=s; return s.name})()`, 'wait:16000'];
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
// a resident who walks straight along a free stretch; a wall (11 wide, 9 high) is built across it 5 cells ahead
const wall = `(()=>{const W=G.Walk,w=W.w,Nv=G.Nav,M=Nv.MAN; const L=G.Folk.list.filter(c=>c.ag&&c.mob&&!c.on&&c.inst.legs!==1&&!c.hide);
  let c=null; for(const o of L){ const fx=Math.sin(o.yaw),fz=Math.cos(o.yaw); if(Nv.pass(o.x,o.z,Math.round(o.y),o.x+fx*14,o.z+fz*14,M)>=0){c=o;break} } if(!c) return 0;
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),cx=c.x+fx*5,cz=c.z+fz*5,y=Math.round(c.y),b=w.B.brick||w.B.stone; G.__c=c; G.__w=[cx,y,cz,fx,fz];
  for(let s=-5;s<=5;s++){const X=Math.floor(cx+fz*s),Z=Math.floor(cz-fx*s); for(let k=0;k<9;k++) if(!w.get(X,y+k,Z)) w.set(X,y+k,Z,b);} return c.name})()`;
// the camera behind the wall, high, looking at the wall and the person beside it
const look = (back, side, up) => `(()=>{const p=G.Walk.p,[x,y,z,fx,fz]=G.__w; const cx=x+fx*${back}+fz*${side},cz=z+fz*${back}-fx*${side}; p.x=cx; p.z=cz; p.y=y+${up}; p.yaw=Math.atan2(x-fx*2-cx,z-fz*2-cz); p.pitch=-Math.atan2(${up}-2,Math.hypot(x-fx*2-cx,z-fz*2-cz)); return 1})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261133), ...town(12.5), run(60)],
  shots: [
    { name: 'wall-across-the-way', title: 'A wall is built right across the way of a townswoman or townsman: they do not walk through it, they turn off and go round it', steps: [wall, run(45), look(14, -12, 16), 'wait:20000'] },
    { name: 'round-the-wall', title: 'A few seconds later: round the end of the wall, and back on the way of their day', steps: [run(120), look(14, -12, 16), 'wait:20000'] },
    { name: 'block-inside', title: 'A pillar built right where somebody stands pushes them out to the nearest free spot; nobody is ever inside the blocks', steps: [
      `(()=>{const w=G.Walk.w,c=G.__c,X=Math.floor(c.x),Z=Math.floor(c.z),y=Math.round(c.y),b=w.B.stone||w.B.brick; for(let a=0;a<2;a++)for(let d=0;d<2;d++)for(let k=0;k<5;k++) if(!w.get(X+a,y+k,Z+d)) w.set(X+a,y+k,Z+d,b); G.__w=[X+1,y,Z+1,Math.sin(c.yaw),Math.cos(c.yaw)]; return 1})()`, run(2), look(-12, 8, 12), 'wait:20000'] },
  ],
};
