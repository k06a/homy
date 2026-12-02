// v408: venue floor plans (gw 51, 47_vplan.js VPLAN_GW): shops and cafés get a back of house (a stockroom, a kitchen behind the counter or
// the pass, a bake room, a cold room, a staff toilet, a guests' toilet off the dining room) behind a partition with doorways, the counter by
// the staff door, tables on a grid spaced by the m² a seat of the trade, every place of a person reached by a way round the fittings
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const town = h => `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; ${SETH} setH(${h}); G.__s=s; return s.name})()`;
// the venue of a kind nearest to the centre of the nearest settlements whose plan passes f(pl) (47_vplan.js), the biggest first
const pick = (kind, f) => `(()=>{const w=G.Walk.w,f=${f || '()=>1'},T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s); const vs=P.shops.filter(sh=>sh.kind==='${kind}').map(sh=>({sh,inn:sh.inn||(sh.inn=G.Venue.inner(P,sh))})).filter(o=>o.inn.plan&&f(o.inn.plan)).sort((a,b)=>(b.sh.v.x1-b.sh.v.x0)*(b.sh.v.z1-b.sh.v.z0)-(a.sh.v.x1-a.sh.v.x0)*(a.sh.v.z1-a.sh.v.z0)); if(vs.length){ G.__s=s; G.__v=vs[0]; return s.name+' '+vs.length+' '+JSON.stringify(vs[0].inn.plan.rooms.map(r=>r.t)); } } return 0})()`;
// the camera at the cell (u, w) of the venue's frame (u along the front, w inward), dy over the floor, looking at (u2, w2)
const at = (uw, uw2, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,sh=G.__v.sh,v=sh.v,dir=sh.dir,hz=!(dir&1),len=hz?v.x1-v.x0+1:v.z1-v.z0+1,dep=hz?v.z1-v.z0+1:v.x1-v.x0+1,mid=len>>1,e=dep-2,b=len-2,s=G.__s; const pt=(u,w)=>dir===0?[v.x0+u,v.z0+w]:dir===1?[v.x1-w,v.z0+u]:dir===2?[v.x0+u,v.z1-w]:[v.x0+w,v.z0+u]; const q=pt(${uw}), t=pt(${uw2}); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+v.y0+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const look = [at('mid,1', 'mid,e', 11, -.42), run(90), 'wait:25000'];
export default {
  start: [...game(TOWN, 20261139), town(12), 'wait:3000'],
  shots: [
    { name: 'venue-cafe', title: 'A café: the counter runs along the side wall from the kitchen door, the tables on a grid spaced for 1.5 m² a seat, the kitchen and the toilets behind the partition', steps: [pick('cafe', 'p=>p.rooms.some(r=>r.t==="kitchen")'), ...look] },
    { name: 'venue-grocery', title: 'A grocery: the till by the staff door, the stockroom and the staff toilet behind the partition', steps: [pick('grocery', 'p=>p.rooms.length>=2'), ...look] },
    { name: 'venue-market', title: 'A supermarket: a stockroom and a toilet at the back, a 1.6 m aisle along the chillers', steps: [pick('market'), ...look] },
    { name: 'venue-bakery', title: 'A bakery: the bake room with the oven behind the counter', steps: [pick('bakery', 'p=>p.rooms.some(r=>r.t==="bake")'), ...look] },
  ],
};
