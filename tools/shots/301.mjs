// every town building has a way in (gw 20, tools/doors.test.mjs): the stair hall behind a shop up to the flats, stairs into the upper
// parts of a block, stairs along the side wall of a narrow house, the gate of a kindergarten's fence at its door
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const town = h => `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; ${SETH} setH(${h}); G.__s=s; return s.name})()`;
// the building nearest to the centre of the nearest towns that passes f(b, d) (d = its plan of rooms and stairs, 49_dwell.js)
const pick = f => `(()=>{const w=G.Walk.w,f=${f},T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s); const bs=P.bld.filter(b=>G.Dwell.lay(P,b)&&f(b,b.dw)).sort((a,b)=>Math.hypot((a.x0+a.x1)/2-s.x,(a.z0+a.z1)/2-s.z)-Math.hypot((b.x0+b.x1)/2-s.x,(b.z0+b.z1)/2-s.z)); if(bs.length){ G.__s=s; G.__b=bs[0]; return s.name+' '+bs.length; } } return 0})()`;
// stand at the cell (u, w) of the stairs' frame on storey i of the picked building, feet dy above the floor, looking at (u2, w2); the
// cells are given as functions of the stairs (st) so they follow its size
const st = (u, w, i, u2, w2, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,d=G.__b.dw,s=G.__s,st=d.st; const q=st.pt(${u}), t=st.pt(${u2}); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+d.base.y0+${i}*d.fh+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`.replace(/\$U\$/g, '');
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
// outside, in front of the door of the picked building (back cells out, up cells above the street), looking at the door
const front = (back, up, pitch) => `(()=>{const W=G.Walk,p=W.p,s=G.__s,b=G.__b,v=b.dw?b.dw.base:b.vols.find(v=>v.door>=0),d=v.door,hz=!(d&1),len=hz?v.x1-v.x0+1:v.z1-v.z0+1,m=len>>1; const q=d===0?[v.x0+m,v.z0]:d===1?[v.x1,v.z0+m]:d===2?[v.x0+m,v.z1]:[v.x0,v.z0+m], n=[[0,-1],[1,0],[0,1],[-1,0]][d]; p.fly=true; p.x=q[0]+.5+n[0]*${back}; p.z=q[1]+.5+n[1]*${back}; p.y=s.y+v.y0+${up}; p.vy=0; p.yaw=Math.atan2(q[0]-p.x+.5,q[1]-p.z+.5); p.pitch=${pitch}; return 1})()`;
const kinder = `(()=>{const w=G.Walk.w,T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s), b=P.bld.find(b=>b.shop&&b.shop.kind==='kinder'); if(b){ G.__s=s; G.__b=b; return s.name; } } return 0})()`;
// the department store nearest to the centre of the nearest towns
const deptS = `(()=>{const w=G.Walk.w,T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s), b=P.bld.find(b=>b.shop&&b.shop.kind==='dept'); if(b){ G.__s=s; G.__b=b; return s.name; } } return 0})()`;
// in the store's own frame (u along the front, w inwards, as in Venue.inner): stand at (u, w), feet dy over the floor, look at (u2, w2)
const deptAt = (u, w, dy, u2, w2, pitch) => `(()=>{const W=G.Walk,p=W.p,s=G.__s,sh=G.__b.shop,v=sh.v,d=sh.dir,hz=!(d&1),len=hz?v.x1-v.x0+1:v.z1-v.z0+1,dep=hz?v.z1-v.z0+1:v.x1-v.x0+1,mid=len>>1,e=dep-2,fh=v.fh,w0=e-fh-1,w1=w0+fh-2; const pt=(u,w)=>d===0?[v.x0+u,v.z0+w]:d===1?[v.x1-w,v.z0+u]:d===2?[v.x0+u,v.z1-w]:[v.x0+w,v.z0+u]; const q=pt(${u},${w}),t=pt(${u2},${w2}); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+v.y0+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`;
export default {
  start: [...game(TOWN, 20261133), town(12), 'wait:3000'],
  shots: [
    { name: 'shop-hall', title: 'Behind a shop: a doorway into the stair hall, the stairs go up to the flats over the shop', steps: [pick('(b,d)=>b.shop&&d.st&&d.sb<d.s0&&!d.st.side&&d.st.u0>=8'), st('st.u0-11,st.wr-4', 0, 'st.u0,st.e', 7, -.15), LOAD, run(90), 'wait:20000'] },
    { name: 'shop-stairs', title: 'Inside the stair hall: the first flight up from the ground floor', steps: [st('st.u0-4,st.wr', 0, 'st.u0+st.h1,st.e', 8, .25), LOAD, run(60), 'wait:20000'] },
    { name: 'flats', title: 'Up the stairs: the flat over the shop, furnished, the railing round the stairwell', steps: [st('st.u0-3,st.wr-1', 1, 'st.uE,st.wr-6', 9, -.35), LOAD, run(90), 'wait:20000'] },
    { name: 'side', title: 'A narrow row house: the stairs run along a side wall, a way past them from the door', steps: [pick('(b,d)=>d.st&&d.st.side&&!b.shop'), st('2,1', 0, 'st.u0+st.h1,st.e', 8, -.1), LOAD, run(90), 'wait:20000'] },
    { name: 'escalator', title: 'A department store: the escalator now rises through an opening in the floor above', steps: [deptS, deptAt('mid+2', 'w0-12', 0, 'mid', 'w1', .32), LOAD, run(90), 'wait:20000'] },
    { name: 'escalator-up', title: 'Upstairs in the department store: the top of the escalator and the railing round the opening', steps: [deptAt('mid+7', 'w0-5', 'fh+3', 'mid', 'w0+5', -.75), LOAD, run(90), 'wait:20000'] },
    { name: 'kinder', title: 'A kindergarten: a gate in the playground fence at the door, as well as the one at the street', steps: [kinder, front(34, 22, -.45), LOAD, run(30), 'wait:20000'] },
  ],
};
