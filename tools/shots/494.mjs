// Build 488: railway lines from town to town (35_track_net.js): termini where the loco runs round its train, double track, block signals
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// the line nearest home (a double one in this world) and its terminus nearest home
const find = `(()=>{ const T=G.Walk.w.T; let b=null; for(let rz=-1;rz<=1;rz++) for(let rx=-1;rx<=1;rx++){ const r=G.Rail.loop(T,rx,rz); if(!r||!r.ln) continue; G.Rail.prof(T,T._rn,r); for(const e of [0,1]){ const q=r.st[e?r.st.length-1:0], d=Math.hypot(r.px[q.i],r.pz[q.i])+(r.tk===2?0:1e6); if(!b||d<b.d) b={r,e,q,d}; } } window._b=b; return b.q.name+' tk '+b.r.tk })()`;
// the clock of the line moved so that train 0 is at fraction f of the phase picked by pick(g) at terminus e
const phase = (pick, f) => `(()=>{ const b=window._b, r=b.r, tt=G.Rail.tt(r), kk=b.e?r.st.length-1:0, g=tt.ev.find(g=>g.k===kk&&(${pick})(g)); if(!g) return 'no phase'; const S=G.Wx.clock(); tt.ph=((g.t0+(g.t1-g.t0)*${f}-S)%tt.P+tt.P)%tt.P; return g.mv+' '+(g.t1-g.t0).toFixed(0) })()`;
// the camera at u cells along the yard from its buffer stops, a across the line (+: the platform side), dy over the rails, looking at (lu, la, ly)
const fly = (u, a, dy, lu, la, ly) => `(()=>{ const b=window._b, r=b.r, L=(r.n-1)*16, e=b.e, sP=r.sP[e], s=v=>e?L-v:v, [x,z,y]=G.Train.pt(r, s(${u}), sP*(${a})), [x2,z2,y2]=G.Train.pt(r, s(${lu}), sP*(${la})); const W=G.Walk,p=W.p; W.night=false; p.fly=true; p.x=x; p.z=z; p.y=y+${dy}; p.vy=0; p.yaw=Math.atan2(x2-x,z2-z); p.pitch=Math.atan2(y2+${ly}-(y+${dy}), Math.hypot(x2-x,z2-z)); return 1 })()`;
const flyU = (u, a, dy, lu, la, ly) => fly(`window._b.u0+(${u})`, a, dy, `window._b.u0+(${lu})`, la, ly);
const Q = `g=>g.mv==='L'&&g.R.y.includes('Q')`, BACK = `g=>g.mv==='L'&&!g.R.y.includes('Q')&&g.ls1!==g.ls0&&g.t0>tt.ev.find(h=>h.k===kk&&h.mv==='L'&&h.R.y.includes('Q')).t0`;
// an open stretch of the line beyond the yard (no bridge, no tunnel for 600 cells), and the signal nearest the terminus that stands in the open
const open = `(()=>{ const b=window._b, r=b.r, L=(r.n-1)*16, e=b.e, U=r.yd[e]; let u0=0; for(let u=U+200;u<L-U-800&&!u0;u+=16){ let ok=true; for(let v=u;v<u+600&&ok;v+=16){ const i=Math.round((e?L-v:v)/16); if(r.br[i]||r.rtun[i]) ok=false; } if(ok) u0=u; } b.u0=u0; let g=null; for(const q of G.Rail.sigs(r)){ const i=Math.round(q.s/16); if(r.br[i]||r.rtun[i]) continue; const u=e?L-q.s:q.s; if(!g||u<g.u) g={q,u}; } b.g=g; return u0+' sig '+(g&&g.u|0) })()`;
// the clock of the line moved to dt seconds after the first moment from now on when cond(S) turns true (a JS expression of S, r, b)
const when = (cond, dt) => `(()=>{ const b=window._b, r=b.r, L=(r.n-1)*16, tt=G.Rail.tt(r), S0=G.Wx.clock(), f=S=>(${cond}); let p=f(S0); for(let S=S0+1;S<S0+tt.P+2;S++){ const c=f(S); if(c&&!p){ tt.ph=((tt.ph+S-S0+${dt})%tt.P+tt.P)%tt.P; tt.occ=null; return S-S0; } p=c; } return 'never' })()`;
// the camera before the signal, on the track its trains come along, looking at its lights
const flySig = `(()=>{ const b=window._b, r=b.r, g=b.g.q, [x,z,y]=G.Train.pt(r, g.s-g.d*70, g.l*.35), [x2,z2,y2]=G.Train.pt(r, g.s, g.l); const W=G.Walk,p=W.p; W.night=false; p.fly=true; p.x=x; p.z=z; p.y=y+13; p.vy=0; p.yaw=Math.atan2(x2-x,z2-z); p.pitch=Math.atan2(y2+13-(y+13), Math.hypot(x2-x,z2-z)); return G.Rail.aspect(r,g,G.Wx.clock()) })()`;
const START = ['(()=>{ G.Fp.on = false; return 1 })()', find, open, fly(330, 30, 280, 620, 0, 0), run(2), LOAD];
export default { scenes: [
  { id: 'yard', start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), ...START], shots: [
    { name: 'runround', note: 2, title: 'The run round at a terminus: the coaches wait at the platform while the loco passes them on the other track of the loop', steps: [phase(Q, .4), fly(200, -45, 26, 520, -6, 4), run(2), LOAD, 'wait:15000'] },
    { name: 'couple', note: 2, title: 'Back through the points onto the platform track: the loco couples at the far end and hauls the same train back', steps: [phase(BACK, .9), fly(760, 40, 14, 500, 0, 6), run(2), LOAD, 'wait:15000'] },
  ] },
  { id: 'line', start: [...game({ ...TOWN, site: ['town'] }, 123456, true), ...START], shots: [
    { name: 'double', note: 3, title: 'A double line out of town: each way has its own track, a train on the right-hand one', steps: [when(`(()=>{ const s=b.e?L-(b.u0+140):b.u0+140; return G.Rail.occ(r,s-40,s+40,1,S)||G.Rail.occ(r,s-40,s+40,-1,S) })()`, 1), flyU(-70, 0, 30, 420, 0, 6), run(3), LOAD, 'wait:15000'] },
    { name: 'signal', note: 4, title: 'A block signal beside the track: red while the train that has just passed is still in its block', steps: [when(`G.Rail.aspect(r,b.g.q,S)===0`, 4), flySig, run(2), LOAD, flySig, 'wait:12000'] },
    { name: 'map', note: 1, title: 'The big map: the railway is a line from one town to another with stations at the towns on the way, not a loop', steps: [`(()=>{ const b=window._b, r=b.r, L=(r.n-1)*16, [x,z,y]=G.Train.pt(r, L/2, 0), p=G.Walk.p; p.fly=true; p.x=x; p.z=z; p.y=y+60; p.vy=0; G.BigMap.open(); const B=G.BigMap, n=r.n-1; B.zoom(Math.hypot(r.px[n]-r.px[0], r.pz[n]-r.pz[0])*1.3*B.k/Math.max(B.vw,B.vh), null, null, true); return B.zt })()`, 'wait:20000', LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
