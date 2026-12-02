// v370: the insides of village and town houses to the person (49_dwell.js DW2_GW). The same village house built by the generators of
// build 369 (gw 38) and by the new ones (gw 39): its stairs from the room below, straight in through the front door, the bedroom upstairs
import { TOWN, LOAD, READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a new game of these options built by the generators gv (the old ones for the "before" pictures)
const start = (P, seed, gv) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE];
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const town = h => `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind===0&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; ${SETH} setH(${h}); G.__s=s; return s.name})()`;
// the building nearest to the centre of the nearest towns that passes f(b, d) (d = its plan of rooms and stairs, 49_dwell.js)
const pick = f => `(()=>{const w=G.Walk.w,f=${f},T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind===0) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s); const bs=P.bld.filter(b=>G.Dwell.lay(P,b)&&f(b,b.dw)).sort((a,b)=>Math.hypot((a.x0+a.x1)/2-s.x,(a.z0+a.z1)/2-s.z)-Math.hypot((b.x0+b.x1)/2-s.x,(b.z0+b.z1)/2-s.z)); if(bs.length){ G.__s=s; G.__b=bs[0]; return s.name+' '+bs.length; } } return 0})()`;
// stand at the cell 'u,w' of the stairs' frame on storey i of the picked building, feet dy above the floor (a head in a slab would
// push the player up a storey), looking at 'u2,w2'; the
// cells are given as functions of the stairs (st) so they follow its size
const st = (uw, i, uw2, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,d=G.__b.dw,s=G.__s,st=d.st; const q=st.pt(${uw}), t=st.pt(${uw2}); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+d.base.y0+${i}*d.fh+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`.replace(/\$U\$/g, '');
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
// outside, in front of the door of the picked building (back cells out, up cells above the street), looking at the door
const front = (back, up, pitch) => `(()=>{const W=G.Walk,p=W.p,s=G.__s,b=G.__b,v=b.dw?b.dw.base:b.vols.find(v=>v.door>=0),d=v.door,hz=!(d&1),len=hz?v.x1-v.x0+1:v.z1-v.z0+1,m=len>>1; const q=d===0?[v.x0+m,v.z0]:d===1?[v.x1,v.z0+m]:d===2?[v.x0+m,v.z1]:[v.x0,v.z0+m], n=[[0,-1],[1,0],[0,1],[-1,0]][d]; p.fly=true; p.x=q[0]+.5+n[0]*${back}; p.z=q[1]+.5+n[1]*${back}; p.y=s.y+v.y0+${up}; p.vy=0; p.yaw=Math.atan2(q[0]-p.x+.5,q[1]-p.z+.5); p.pitch=${pitch}; return 1})()`;
// the door of the picked house in the frame of its plan (mirrored or not)
const DM = '(d.mr?d.len-1-d.mid:d.mid)';
// stand in a room of type t (else a bedroom of any kind) of the picked house, on the storey that has it (a corner at the front), feet dy over the floor, looking at the far corner
const room = (t, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,d=G.__b.dw,s=G.__s,r=d.rooms.find(r=>r.rs.some(q=>q.t===${JSON.stringify(t)}))||d.rooms.find(r=>r.rs.some(q=>/^b/.test(q.t)))||d.rooms[0],q=r.rs.find(q=>q.t===${JSON.stringify(t)})||r.rs.find(q=>/^b/.test(q.t))||r.rs[0],R=q.r,I=r.i; const a=d.pt(0,0),c=[(R[0]+R[2])/2,(R[1]+R[3])/2],x=Math.abs(a[0]-R[0])<Math.abs(a[0]-R[2])?R[0]+1:R[2]-1,z=Math.abs(a[1]-R[1])<Math.abs(a[1]-R[3])?R[1]+1:R[3]-1; p.fly=true; p.x=x+.5; p.z=z+.5; p.y=s.y+d.base.y0+I*d.fh+${dy}; p.vy=0; p.yaw=Math.atan2(c[0]-x,c[1]-z); p.pitch=${pitch}; return q.t+' '+(R[2]-R[0]+1)+'x'+(R[3]-R[1]+1)+' storey '+I})()`;
// a village house of two storeys with stairs along its back wall and room in front of them
const HOUSE = "(b,d)=>!b.shop&&d.st&&!d.st.side&&!d.st.ins&&d.n===2&&d.st.wr>=12";   // (the same house in both worlds)
const pair = (gv0, gv1) => ['before', 'after'].map(k => ({ id: 'house-' + k, w: 1280, h: 720, dpr: 1, start: [...start(TOWN, 20261133, k === 'before' ? gv0 : gv1), town(12), 'wait:3000'], shots: [
  { name: `stairs-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: the stairs of a village house from its ground floor room`, steps: [pick(HOUSE), st('Math.max(1,st.u0-5),1', 0, 'st.u0+5,st.wr+2', 3, .12), LOAD, run(90), 'wait:20000'] },
  { name: `door-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: straight in through the front door`, steps: [st(DM + ',1', 0, DM + ',12', 1, -.05), LOAD, run(90), 'wait:20000'] },
  { name: `bedroom-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: the bedroom`, steps: [room('bed', 7, -.5), LOAD, run(90), 'wait:20000'] }] }));
export default { scenes: pair({ gh: 9, gl: 6, gw: 38 }, { gh: 9, gl: 6, gw: 39 }) };
