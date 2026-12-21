// Build 707: what a house holds is drawn by the dither of its shell (Land.inOn, Land.inOff; tools/reach.test.mjs part 6).
// The eye stands in a furnished flat over a lamp while every built column is held half dissolved in (the share of the map of built
// columns set to a half by hand: in the game it passes in under half a second). Before, the walls were half there and the lamp whole.
import { game, TOWN, LOAD, NODRAW, DRAW } from './lib.mjs';
const J = b => `(()=>{ const W=G.Walk,w=W.w,p=W.p,D=G.Dwell; ${b} })()`.replace(/\n/g, ' ');
const FIND = J(`const T=w.T; let best=null;
  for (let gz=-3; gz<=3; gz++) for (let gx=-3; gx<=3; gx++) { const s=G.Settle.cell(T,gx,gz).s; if(!s||s.kind===0) continue; const P=G.Settle.plan(w,s);
    for (const b of P.bld) { const d=D.lay(P,b); if(!d||b.shop) continue; const h=d.n*d.fh, far=Math.hypot(b.x0-s.x,b.z0-s.z); if(h>30&&h<80&&(!best||far<best.far)) best={s,b,d,far}; } }
  window.TB=best; const b=best.b; G.Wx.hold=0; G.Wx.setMode(1); W.night=false; W.dayT=400; p.fly=true;
  window.PUT=()=>{ const cx=(b.x0+b.x1)/2, cz=(b.z0+b.z1)/2; p.x=cx+30; p.z=cz+12; p.y=best.s.y+8; p.vy=0; p.yaw=Math.atan2(cx-p.x,cz-p.z); p.pitch=0; }; PUT(); return 1;`);
const RUN = J(`for(let i=0;i<60;i++){ PUT(); W.update(1/30); PUT(); w.update(p.x,p.y,p.z,60,w.fx,w.fz); D.tick(w,p,20); } return 1;`);
// stand inside, by the second largest thing of the upper floor, where the way to it is free
const IN = J(`const b=TB.b, L=[]; for(const i of w.insts) if(i&&i.inside&&i.x>=b.x0&&i.x<=b.x1&&i.z>=b.z0&&i.z<=b.z1&&i.y>TB.s.y+TB.d.fh) L.push(i); L.sort((a,c)=>c.d[0]*c.d[1]*c.d[2]-a.d[0]*a.d[1]*a.d[2]);
  const t=L[1%Math.max(1,L.length)]; let pick=null;
  for(const [dx,dz] of [[9,9],[-9,9],[9,-9],[-9,-9]]){ const x=t.x+t.d[0]/2+dx, z=t.z+t.d[2]/2+dz, y=t.y+7; let free=1; for(let a=0;a<=10;a++){ const f=a/10; if(w.get(Math.floor(x-dx*f*.8),Math.floor(y),Math.floor(z-dz*f*.8))) free=0; } if(free){ pick=[x,y,z]; break; } }
  window.PUT=()=>{ p.x=pick[0]; p.y=pick[1]-7; p.z=pick[2]; p.vy=0; p.yaw=Math.atan2(t.x+t.d[0]/2-p.x,t.z+t.d[2]/2-p.z); p.pitch=-.25; }; PUT(); for(let i=0;i<20;i++){ W.update(1/30); PUT(); } return 1;`);
const HALF = J(`const B=w.ownB; if(w.ownL) w.ownL.length=0; for(let i=0;i<B.length;i++) if(B[i]) B[i]=128; w.ownR0=0; w.ownR1=255; w._ownVer=(w._ownVer|0)+1; PUT(); return 1;`);
export default {
  scenes: [
    { id: 'flat', start: [...game(TOWN, 20261133)], shots: [
      { name: 'furniture-with-walls', note: 1, title: 'A flat held half dissolved in: the lamp comes in by the same dither as the walls around it', steps: [NODRAW, FIND, LOAD, RUN, LOAD, RUN, RUN, IN, LOAD, DRAW, 'wait:9000', HALF, 'wait:5000', HALF, 'wait:2500'] },
    ] },
  ],
};
