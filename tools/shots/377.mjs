// v377: the insides of village and town houses planned with the plan critic (gw 41, 49_dwell.js DW3_GW, 42_plan.js Grade.dwell): the room
// with the stairs is the L round them (the floor beside the stairs belongs to it), a kitchen-diner where a kitchen and a living room do not
// both fit, a bedroom whose bed stands in the part of the L that holds it, a cottage room in a small house of one room
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const town = h => `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; ${SETH} setH(${h}); G.__s=s; return s.name})()`;
// the building nearest to the centre of the nearest settlements that passes f(b, d) (d = its plan of rooms and stairs, 49_dwell.js)
const pick = f => `(()=>{const w=G.Walk.w,f=${f},T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s); const bs=P.bld.filter(b=>G.Dwell.lay(P,b)&&f(b,b.dw)).sort((a,b)=>Math.hypot((a.x0+a.x1)/2-s.x,(a.z0+a.z1)/2-s.z)-Math.hypot((b.x0+b.x1)/2-s.x,(b.z0+b.z1)/2-s.z)); if(bs.length){ G.__s=s; G.__b=bs[0]; return s.name+' '+bs.length+' '+JSON.stringify(bs[0].dw.rooms.map(r=>r.rs.map(q=>q.t))); } } return 0})()`;
// stand at the cell (u, w) of the building's frame on storey i, feet dy over the floor, looking at (u2, w2); u, w are functions of d
const at = (uw, i, uw2, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,d=G.__b.dw,s=G.__s,st=d.st,len=d.len,e=d.e; const q=d.pt(${uw}), t=d.pt(${uw2}); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+d.base.y0+${i}*d.fh+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const L1 = '(b,d)=>!b.shop&&d.n3&&d.st&&!d.st.side&&d.n===2&&d.rooms[0].rs.length===1&&!!d.rooms[0].rs[0].L&&d.rooms[1].rs[0].t!=="bath"';
export default {
  start: [...game(TOWN, 20261133), town(12), 'wait:3000'],
  shots: [
    { name: 'dwell-l', title: 'A small town house, the ground floor: the room goes round the stairs, the corner beside them is part of it now (before, the room ended at the front of the stairs)', steps: [pick(L1), at('len-3,2', 0, '2,e-1', 2, -.3), LOAD, run(90), 'wait:20000'] },
    { name: 'dwell-l-up', title: 'Up the stairs of the same house: the bed stands in the part of the room that holds it', steps: [at('len-3,2', 1, '2,e-1', 2, -.35), LOAD, run(90), 'wait:20000'] },
    { name: 'dwell-cot', title: 'A small house of one room: a cottage room with a kitchen, its table and a single bed', steps: [pick('(b,d)=>!b.shop&&d.n3&&d.rooms.length===1&&d.rooms[0].rs[0].t==="cot"'), at('len-3,2', 0, '2,e-1', 3, -.4), LOAD, run(90), 'wait:20000'] },
  ],
};
