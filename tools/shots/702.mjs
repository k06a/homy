// Build 702: the reach of the exact voxels is measured to the matter of a place in three dimensions (Own.d3, Land.aloft, Land.extra;
// tools/reach.test.mjs). The eye hovers beside the top storeys of the tallest building of the town, 48 m over the street: before,
// the whole land was switched to the 0.4 m level there (the eye is "high over the ground") and the tower was a bare box with bands.
import { game, TOWN, LOAD, NODRAW, DRAW } from './lib.mjs';
const FIND = `(()=>{ const W=G.Walk,w=W.w,p=W.p,T=w.T; let best=null;
  for (let gz=-3; gz<=3; gz++) for (let gx=-3; gx<=3; gx++) { const s=G.Settle.cell(T,gx,gz).s; if(!s||s.kind===0) continue; const P=G.Settle.plan(w,s);
    for (const b of P.bld) for (const v of b.vols) { const top=s.y+v.y0+v.h; if(!best||top-s.y>best.h) best={h:top-s.y,top,v}; } }
  const v=best.v, cx=(v.x0+v.x1)/2, cz=(v.z0+v.z1)/2, d=(v.x1-v.x0)/2+45; G.Wx.hold=0; G.Wx.setMode(1); W.night=false; W.dayT=400; p.fly=true;
  window.PUT=()=>{p.x=cx+d; p.z=cz+d*.3; p.y=best.top-6; p.vy=0; p.yaw=Math.atan2(cx-p.x,cz-p.z); p.pitch=-.35;}; PUT(); return 1 })()`.replace(/\n/g, ' ');
const RUN = `(()=>{ const W=G.Walk; for(let i=0;i<40;i++){ PUT(); W.update(1/30); PUT(); } return 1 })()`;
export default {
  scenes: [
    { id: 'tower', start: [...game(TOWN, 20261133)], shots: [
      { name: 'tower-top-storeys', note: 1, title: 'Hovering beside the top storeys of a tower, 48 m over the street: its windows, glass and light stay', steps: [NODRAW, FIND, LOAD, 'wait:8000', RUN, LOAD, 'wait:8000', RUN, LOAD, DRAW, RUN, 'wait:20000'] },
    ] },
  ],
};
