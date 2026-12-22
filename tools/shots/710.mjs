// Build 710: a tree of a settlement is the same tree on the far levels of cubes as in the exact voxels (Settle.trees,
// Settle.lodTrees; tools/fartree.test.mjs). The eye flies over the streets of the town, too high for the exact voxels of the
// ground: before, every tree of a street or a yard was a trunk under a cube of leaves beside the trees of the wild drawn whole.
import { game, TOWN, LOAD, NODRAW, DRAW } from './lib.mjs';
const FIND = `(()=>{ const W=G.Walk,w=W.w,p=W.p,T=w.T; let best=null;
  for (let gz=-3; gz<=3; gz++) for (let gx=-3; gx<=3; gx++) { const s=G.Settle.cell(T,gx,gz).s; if(!s) continue; const P=G.Settle.plan(w,s);
    for (const g of P.grid.values()) { const n=g.t.filter(t=>!t.palm&&t.H>24).length; if(n>2&&(!best||n>best.n)) best={n,s,t:g.t[0]}; } }
  const t=best.t; G.Wx.hold=0; G.Wx.setMode(1); W.night=false; W.dayT=400; p.fly=true;
  window.PUT=()=>{p.x=t.x+70; p.z=t.z+50; p.y=best.s.y+150; p.vy=0; p.yaw=Math.atan2(t.x-p.x,t.z-p.z); p.pitch=-.95;}; PUT(); return 1 })()`.replace(/\n/g, ' ');
const RUN = `(()=>{ const W=G.Walk; for(let i=0;i<40;i++){ PUT(); W.update(1/30); PUT(); } return 1 })()`;
export default {
  scenes: [
    { id: 'streets', start: [...game(TOWN, 20261133)], shots: [
      { name: 'street-trees-from-the-air', note: 1, title: 'Flying over the streets: the trees of streets and yards keep their crowns on the far level', steps: [NODRAW, FIND, LOAD, 'wait:8000', RUN, LOAD, 'wait:8000', RUN, LOAD, DRAW, RUN, 'wait:20000'] },
    ] },
  ],
};
