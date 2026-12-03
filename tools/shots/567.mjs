// Build 566: the finish of every building of a settlement (src/game/36_detail.js): gutters, downpipes, chimneys with pots, roof windows,
// what stands on flat roofs, the landing and the canopy of a door
import { game, TOWN, LOAD } from './lib.mjs';
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// The building of the settlement of the home that fits `pick` (a JS arrow over (b, v, n): the building, its lowest volume with a door, the
// boxes of its finish) and has the most boxes, seen from dist cells before the corner of its front, side cells along it, dy over the ground
const cam = (pick, dist, dy, side) => `(()=>{ const w=G.Walk.w,T=w.T,S=G.Settle,D=G.Detail; let s=null; for(const q of S.over(T,-900,-900,900,900,[])){ const d=Math.hypot(q.x,q.z); if(!s||d<s.d) s=Object.assign(q,{d}); } if(!s) return 'no settlement';
  const P=S.plan(w,s); let best=null; for(const b of P.bld){ const v=b.vols.find(v=>v.door>=0&&v.y0<=3&&!(v.F&&v.F.pr)); if(!v) continue; const n=D.plan(P,s,b).length/7; if(!(${pick})(b,v,n)) continue; if(!best||n>best.n) best={b,v,n}; } if(!best) return 'no such building';
  const v=best.v, d=v.door, nx=[0,1,0,-1][d], nz=[-1,0,1,0][d], cx=(v.x0+v.x1)/2, cz=(v.z0+v.z1)/2, hw=(d&1?v.x1-v.x0:v.z1-v.z0)/2, W=G.Walk, p=W.p; W.night=false; W.dayT=400; p.fly=true;
  p.x=cx+nx*(hw+${dist})-nz*(${side}); p.z=cz+nz*(hw+${dist})+nx*(${side}); p.y=s.y+${dy}; p.vy=0; p.yaw=Math.atan2(p.x-cx,p.z-cz); p.pitch=Math.atan2(s.y+v.y0+v.h*.7-p.y, Math.hypot(cx-p.x,cz-p.z)); return s.name+' '+s.style+' boxes '+best.n+' at '+[cx,cz].map(Math.round) })()`.replace(/\n/g, ' ');
const shot = (name, note, title, pick, dist, dy, side) => ({ name, note, title, steps: [cam(pick, dist, dy, side), run(2), LOAD, 'wait:15000', LOAD, 'wait:8000'] });
const scene = (id, seed, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, seed, true), '(()=>{ G.Fp.on = false; return 1 })()', cam('()=>1', 40, 30, 20), run(2), LOAD], shots });
export default { scenes: [
  scene('gable', 20261139, [
    shot('gutters', 1, 'Gutters along the eaves and downpipes at the corners of a house with a gable roof', '(b,v)=>v.rt==="gable"&&v.h<60', 56, 30, 30),
    shot('chimney', 2, 'A chimney on the ridge near the end wall, a metre over it, under a crown with clay pots', '(b,v)=>!!v.ch', 62, 62, 34),
    shot('door', 3, 'The door of a home: a paved landing, a canopy, a lamp', '(b,v)=>!v.gf&&v.rt!=="flat"', 34, 14, 10),
  ]),
  scene('flat', 20261140, [
    shot('roof', 1, 'On a flat roof: vent pipes, air conditioners, a dish, a roof light; a downpipe down the back wall', '(b,v)=>v.rt==="flat"&&v.par>0&&v.h<80', 60, 84, 40),
  ]),
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
