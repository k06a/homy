// The inside of town houses by the codes people build by (ROOMY_GW, docs/ARCHITECTURE.md "A building is as large as what is inside it
// needs"): the same town built by the generators of the build before (gw 110) and by the new ones (gw 111). A narrow house with its
// stairs along a side wall: the foot of the stairs, the room upstairs; and a street of the centre.
import { TOWN, LOAD, READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = (P, seed, gv) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE];
const town = `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; W.dayT=300; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; G.__s=s; return s.name+' gw '+w.T.gw})()`;
// the building nearest to the centre of the nearest towns that passes f(b, d) (d = its plan of rooms and stairs, 49_dwell.js)
const pick = f => `(()=>{const w=G.Walk.w,f=${f},T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s); const bs=P.bld.filter(b=>G.Dwell.lay(P,b)&&f(b,b.dw)).sort((a,b)=>Math.hypot((a.x0+a.x1)/2-s.x,(a.z0+a.z1)/2-s.z)-Math.hypot((b.x0+b.x1)/2-s.x,(b.z0+b.z1)/2-s.z)); if(bs.length){ G.__s=s; G.__b=bs[0]; const d=bs[0].dw; return s.name+' '+bs.length+' len '+d.len+' dep '+d.dep+' SW '+d.st.SW; } } return 0})()`;
// stand at the cell 'u,w' of the stairs' frame on storey i of the picked building, feet dy above the floor, looking at 'u2,w2'
const st = (uw, i, uw2, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,d=G.__b.dw,s=G.__s,st=d.st,ft=st.ft||3; const q=st.pt(${uw}), t=st.pt(${uw2}); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+d.base.y0+${i}*d.fh+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const street = `(()=>{const W=G.Walk,p=W.p,s=G.__s; p.fly=true; p.x=s.x+46; p.z=s.z+46; p.y=s.y+34; p.vy=0; p.yaw=Math.atan2(-1,-1); p.pitch=-.42; return 1})()`;
const NARROW = "(b,d)=>!b.shop&&d.st&&d.st.side&&d.n>=2";
const T = { before: 'Before', after: 'After' };
const pair = (gv0, gv1) => ['before', 'after'].map(k => ({ id: 'town-' + k, w: 1280, h: 720, dpr: 1, start: [...start(TOWN, 20261133, k === 'before' ? gv0 : gv1), town, 'wait:3000'], shots: [
  { name: `stairs-${k}`, title: `${T[k]}: the stairs of a narrow town house${k === 'after' ? ', 1.0 m wide with treads of 0.4 m (they were 0.4 to 0.6 m wide and climbed at 45 degrees)' : ''}`, steps: [pick(NARROW), st('st.u0-ft-1,st.e-(st.SW>>1)', 0, 'st.u0+4,st.e-(st.SW>>1)', 1, .18), LOAD, run(90), 'wait:20000'] },
  { name: `upstairs-${k}`, title: `${T[k]}: the room upstairs in the same house${k === 'after' ? ': at least 2.4 m in every direction, furnished' : ''}`, steps: [st('st.u0-ft-2,st.e-1', 1, '2,2', 1, -.22), LOAD, run(90), 'wait:20000'] },
  { name: `centre-${k}`, title: `${T[k]}: the centre of the town from above${k === 'after' ? ': fewer and larger houses, each as large as its stairs and rooms want' : ''}`, steps: [street, LOAD, run(60), 'wait:25000'] }] }));
export default { scenes: pair({ gh: 10, gl: 11, gw: 110 }, { gh: 10, gl: 11, gw: 111 }) };
