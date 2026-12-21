// Build 698: a footprint keeps the form of its ground (Grass.trod, tools/trodshape.test.mjs). The player walks up a dirt road where it
// climbs (its surface is earth and grass cut to slopes, 10_shape.js): the grass under the feet darkens and the slope stays smooth, where
// whole cubes stood up before.
import { game, TOWN, LOAD } from './lib.mjs';
// the nearest dirt road that climbs over soft ground cut to a slope: stand over it
const FIND = `(()=>{ const W=G.Walk,p=W.p,L=W.w,T=L.T,R=G.Roads,N=T._rn||R.init(T),C=[]; W.night=false; W.dayT=400; p.fly=true;
  for(let gz=-2;gz<=2;gz++)for(let gx=-2;gx<=2;gx++)for(const r of R.cell(T,N,gx,gz).roads||[]){ if(r.cls!==5)continue;
    let q=0; for(let i=4;i+4<r.n&&q<3;i+=6){ const s=Math.abs(r.hy[i+4]-r.hy[i-4]); if(s<.3||s>2||r.hy[i]<66)continue; q++; i+=40; C.push({d:Math.hypot(r.px[i]-p.x,r.pz[i]-p.z),x:r.px[i],z:r.pz[i],y:r.hy[i],dx:r.px[i+4]-r.px[i-4],dz:r.pz[i+4]-r.pz[i-4]}); } }
  C.sort((a,b)=>a.d-b.d); const M=G.MAT; let k=0; window.SP=null; window.SK=0;
  const soft=(x,z,y0)=>{ for(let Y=Math.floor(y0)+3;Y>y0-4;Y--){ const id=L.get(x,Y,z); if(id&&!L.soft[id]) return L.shp[id]&&(L.pm[id]===M.grass||L.pm[id]===M.dirt)?1:0; } return 0; };
  const next=()=>{ if(k>=Math.min(C.length,70)){ window.SK=1; return; } const c=C[k++]; p.x=c.x; p.z=c.z; p.y=c.y+6; p.vy=0;
    let w=0; const poll=()=>{ if(!L.cols.has(G.ckey(Math.floor(c.x)>>4,Math.floor(c.z)>>4))&&w++<25){ setTimeout(poll,1000); return; }
      setTimeout(()=>{ const l=Math.hypot(c.dx,c.dz),ux=c.dx/l,uz=c.dz/l; let n=0; for(let a=-8;a<=8;a++)for(let b=-1;b<=1;b++) n+=soft(Math.floor(c.x+ux*a-uz*b),Math.floor(c.z+uz*a+ux*b),c.y);
        if(n>=20){ window.SP=c; window.SK=1; } else next(); },2500); }; poll(); };
  next(); return 1 })()`;
// set down on the road below the slope, facing up it (then KeyW walks), and afterwards look down at the trail from above
const WALK = `(()=>{ const W=G.Walk,p=W.p,s=window.SP,l=Math.hypot(s.dx,s.dz),ux=s.dx/l,uz=s.dz/l; p.fly=false; p.x=s.x-ux*7; p.z=s.z-uz*7; p.y=s.y+1.5; p.vy=0; p.yaw=Math.atan2(ux,uz); p.pitch=0; return 1 })()`;
const LOOK = `(()=>{ const W=G.Walk,p=W.p,s=window.SP,l=Math.hypot(s.dx,s.dz),ux=s.dx/l,uz=s.dz/l; p.fly=true; p.x=s.x-ux*10; p.z=s.z-uz*10; p.y=s.y+7; p.vy=0; p.yaw=Math.atan2(ux,uz); p.pitch=-.85; return 1 })()`;
export default {
  scenes: [
    { id: 'trail', w: 900, h: 640, dpr: 1, start: [...game(Object.assign({}, TOWN, { biome: 'tropic' }), 20261139)], shots: [
      { name: 'dirt-road-slope', note: 1, title: 'Footprints on the slope of a dirt road: the ground darkens, no lumps rise under the feet',
        steps: [FIND, 'until:window.SK===1', 'wait:3000', LOAD, 'wait:3000', LOAD, WALK, 'wait:2500', 'key:KeyW,22000', 'wait:2500', LOOK, 'wait:5000', LOAD, 'wait:4000'] },
    ] },
  ],
};
