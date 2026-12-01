// v238: nobody walks through walls. A wall is built right across the way of a resident of a town: they leave their schedule, walk round
// it and go on; a block put inside somebody pushes them out to the nearest free spot
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest town at hour h, the player flying over it
const town = h => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+12; p.z=s.z+12; p.y=s.y+30; ${SETH} setH(${h}); G.__s=s; return s.name})()`, 'wait:16000'];
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
// a resident who walks straight along a free stretch; a wall (11 wide, 9 high) is built across it 5 cells ahead
// a resident who walks along open ground (free ahead and to both sides); a light wall (11 wide, 9 high) is built across the way 5 cells ahead
const wall = `(()=>{const W=G.Walk,w=W.w,p=W.p,Nv=G.Nav,M=Nv.MAN,px=p.x,py=p.y,pz=p.z; let c=null,best=0; G.Wx.setMode(1);
  const open=o=>{const fx=Math.sin(o.yaw),fz=Math.cos(o.yaw),y=Math.round(o.y); if(Nv.pass(o.x,o.z,y,o.x+fx*12,o.z+fz*12,M)<0) return 0; for(const s of [-12,12]) if(Nv.pass(o.x+fx*5,o.z+fz*5,y,o.x+fx*5+fz*s,o.z+fz*5-fx*s,M)<0) return 0;
    let n=0; for(let a=-12;a<=12;a+=2) for(let b=-12;b<=12;b+=2) if(Nv.stand(Math.floor(o.x)+a,Math.floor(o.z)+b,y,M,1)===y) n++; return n};
  for(let f=0;f<900;f++){ W.update(1/30); p.x=px; p.y=py; p.z=pz; p.vy=0; if(f%15) continue;
    for(const o of G.Folk.list){ if(!o.ag||!o.mob||o.on||o.inst.legs===1||o.hide||o.bike&&o.bike.on) continue; const n=open(o); if(n>best){best=n;c=o} }
    if(c&&f>300) break; }
  if(!c) return 0;
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),cx=c.x+fx*5,cz=c.z+fz*5,y=Math.round(c.y),b=w.B.wall; G.__c=c; G.__w=[cx,y,cz,fx,fz];
  for(let s=-5;s<=5;s++){const X=Math.floor(cx+fz*s),Z=Math.floor(cz-fx*s); for(let k=0;k<9;k++) if(!w.get(X,y+k,Z)) w.set(X,y+k,Z,b);} return c.name+' '+best})()`;
// the camera high above the middle between the wall and the person, moved back along the way until nothing hangs over it
const look = up => `(()=>{const w=G.Walk.w,p=G.Walk.p,[x,y,z,fx,fz]=G.__w,c=G.__c,tx=(x+c.x)/2,tz=(z+c.z)/2,d=Math.hypot(x-c.x,z-c.z),H=y+${up}+d; let b=3;
  const clear=(cx,cz)=>{for(let Y=y+3;Y<H+2;Y++) for(let a=-2;a<=2;a++) for(let e=-2;e<=2;e++) if(w.get(Math.floor(cx)+a,Y,Math.floor(cz)+e)) return false; return true};
  while(b<14&&!clear(tx-fx*b,tz-fz*b)) b++; p.fly=true; p.x=tx-fx*b; p.z=tz-fz*b; p.y=H; p.yaw=Math.atan2(fx,fz); p.pitch=-Math.atan2(H-y,b); return 1})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261133), ...town(12.5), run(60)],
  shots: [
    { name: 'wall-across-the-way', title: 'A wall is built right across the way of a townswoman or townsman: they do not walk through it, they turn off and go round it', steps: [wall, run(45), look(18), 'wait:20000'] },
    { name: 'round-the-wall', title: 'A few seconds later: round the end of the wall, and back on the way of their day', steps: [run(120), look(18), 'wait:20000'] },
    { name: 'block-inside', title: 'A pillar built right where somebody stands pushes them out to the nearest free spot; nobody is ever inside the blocks', steps: [
      `(()=>{const w=G.Walk.w,c=G.__c,X=Math.floor(c.x),Z=Math.floor(c.z),y=Math.round(c.y),b=w.B.stone; for(let a=0;a<2;a++)for(let d=0;d<2;d++)for(let k=0;k<7;k++) if(!w.get(X+a,y+k,Z+d)) w.set(X+a,y+k,Z+d,b); G.__w=[X+1,y,Z+1,Math.sin(c.yaw),Math.cos(c.yaw)]; return 1})()`, run(2), look(16), 'wait:20000'] },
  ],
};
