// Build 524: trunk lines that never end (35_track_trunk.js)
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// the station of a trunk line nearest home that is not a terminus: window._b = { r (its piece), q (the station), s (cells along the piece) }
const find = `(()=>{ const T=G.Walk.w.T, RL=G.Rail; let b=null; for(const bb of [-1,0]) for(let i=-4;i<=4;i++){ const r=RL.trPiece(T,bb,i); if(!r) continue; RL.prof(T,T._rn,r); for(const q of r.st){ if(q.term) continue; const d=Math.hypot(r.px[q.i],r.pz[q.i]); if(!b||d<b.d) b={r,q,d,s:q.i*16}; } } window._b=b; return b?b.q.name+' '+Math.round(b.d)+' band '+b.r.trb+' piece '+b.r.tri:'none' })()`;
// the clocks of the trains of the piece moved to dt seconds after the first moment from now on when cond(S) turns true (a JS expression of S, r, b)
const when = (cond, dt) => `(()=>{ const b=window._b, r=b.r, tt=G.Rail.tt(r), S0=G.Wx.clock(), f=S=>(${cond}); let p=f(S0); for(let S=S0+1;S<S0+tt.P+2;S++){ const c=f(S); if(c&&!p){ for(const o of tt.tr) o.ph+=S-S0+${dt}; return S-S0; } p=c; } return 'never' })()`;
// the camera at u cells along the piece from the station, a across the line (+: the side of the town), dy over the rails, looking at (lu, la, ly)
const fly = (u, a, dy, lu, la, ly) => `(()=>{ const b=window._b, r=b.r, sd=b.q.side||1, [x,z,y]=G.Train.pt(r, b.s+(${u}), sd*(${a})), [x2,z2,y2]=G.Train.pt(r, b.s+(${lu}), sd*(${la})); const W=G.Walk,p=W.p; W.night=false; p.fly=true; p.x=x; p.z=z; p.y=y+(${dy}); p.vy=0; p.yaw=Math.atan2(x2-x,z2-z); p.pitch=Math.atan2(y2+(${ly})-p.y, Math.hypot(x2-x,z2-z)); return [x,y,z].map(Math.round).join() })()`;
const AT = `(()=>{ for(let j=0;j<2;j++){ const o=G.Rail.at(r,j,S); if(o&&!o.off&&o.v<.01&&Math.abs(o.s-b.s)<260) return true; } return false })()`;
const START = ['(()=>{ G.Fp.on = false; return 1 })()', find, fly(-300, 60, 200, 0, 0, 0), run(2), LOAD];
export default { scenes: [
  { id: 'trunk', start: [...game({ ...TOWN, site: ['town'] }, 99, true), ...START], shots: [
    { name: 'station', note: 1, title: 'A station of a trunk line: the train calls and runs on, the two tracks go on beyond the town both ways', steps: [when(AT, 4), fly(-260, 46, 30, 60, 0, 4), run(2), LOAD, 'wait:15000'] },
    { name: 'onward', note: 1, title: 'Beyond the platform the two tracks of the trunk line run on, a block signal at green beside them', steps: [fly(210, 0, 24, 1100, 0, 4), run(2), LOAD, 'wait:20000', LOAD, 'wait:10000'] },
    { name: 'map', note: 3, title: 'The big map: the dashed line through Rättberg is the trunk line, it comes in over one edge of the map and leaves over the other', steps: [`(()=>{ const b=window._b, r=b.r, [x,z,y]=G.Train.pt(r, b.s, 0), p=G.Walk.p; p.fly=true; p.x=x; p.z=z; p.y=y+60; p.vy=0; G.BigMap.open(); const B=G.BigMap; B.zoom(14000*B.k/Math.max(B.vw,B.vh), null, null, true); return B.zt })()`, 'wait:20000', LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
