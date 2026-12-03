// Build 512: trunk lines that never end (35_track_trunk.js) and crossings decided at a height the road comes to (35_span.js Xing.band)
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
// the crossing of a road and a railway nearest (x, z): window._x = { x, z, y, tx, tz (the road's direction there) }; returns what the
// crossing was decided as and what was built there (level: road and track at one height)
const xfind = (x, z) => `(()=>{ const T=G.Walk.w.T, N=T._rn, RL=G.Rail, X=G.Xing; let b=null; for(const r of RL.list(T, ${x}-800, ${z}-800, ${x}+800, ${z}+800, 1)) for(const o of G.Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) if(!o.rail) for(const j of X.pair(T, N, r, o)){ const d=Math.hypot(j.x-(${x}), j.z-(${z})); if(!b||d<b.d) b={d,j,r,o}; } if(!b) return 'no crossing'; const j=b.j, me=j.A===b.r, ir=me?j.iA:j.iB, io=me?j.iB:j.iA; G.Roads.prof(T,N,b.o); const t=X.tan(b.o, io), hr=X.hy(b.r,ir), ho=X.hy(b.o,io); window._x={x:j.x,z:j.z,y:ho,tx:t[0],tz:t[1]}; return [Math.round(b.d)+' cells off', j.lc?'level':'bridge', 'track '+hr.toFixed(1), 'road '+ho.toFixed(1), 'water '+(T.nat(j.x,j.z)<T.at(j.x,j.z)-3)].join(', ') })()`;
// the camera on the road d cells before the crossing, a aside and dy over it, looking at the crossing
const xview = (d, a, dy) => `(()=>{ const q=window._x, W=G.Walk, p=W.p; W.night=false; p.fly=true; p.x=q.x-q.tx*(${d})-q.tz*(${a}); p.z=q.z-q.tz*(${d})+q.tx*(${a}); p.y=q.y+(${dy}); p.vy=0; p.yaw=Math.atan2(q.x-p.x,q.z-p.z); p.pitch=Math.atan2(q.y+3-p.y, Math.hypot(q.x-p.x,q.z-p.z)); return [p.x,p.y,p.z].map(Math.round).join() })()`;
export default { scenes: [
  { id: 'trunk', start: [...game({ ...TOWN, site: ['town'] }, 99, true), ...START], shots: [
    { name: 'station', note: 1, title: 'A station of a trunk line: the train calls and runs on, the two tracks go on beyond the town both ways', steps: [when(AT, 4), fly(-260, 46, 30, 60, 0, 4), run(2), LOAD, 'wait:15000'] },
    { name: 'onward', note: 1, title: 'Beyond the platform the two tracks of the trunk line run on under a road bridge: a train on one, a block signal at green beside the other', steps: [fly(210, 0, 24, 1100, 0, 4), run(2), LOAD, 'wait:20000', LOAD, 'wait:10000'] },
    { name: 'map', note: 3, title: 'The big map: the dashed line through Rättberg is the trunk line, it comes in over one edge of the map and leaves over the other; the dashed line in the south-east is a railway of a region', steps: [`(()=>{ const b=window._b, r=b.r, [x,z,y]=G.Train.pt(r, b.s, 0), p=G.Walk.p; p.fly=true; p.x=x; p.z=z; p.y=y+60; p.vy=0; G.BigMap.open(); const B=G.BigMap; B.zoom(14000*B.k/Math.max(B.vw,B.vh), null, null, true); return B.zt })()`, 'wait:20000', LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ] },
  { id: 'causeway', start: [...game({ ...TOWN, site: ['town'] }, 4, true), '(()=>{ G.Fp.on = false; return 1 })()', xfind(-2590, -3209), xview(140, 40, 60), run(2), LOAD], shots: [
    { name: 'causeway', note: 4, title: 'A road and the railway cross on the level on the embankment by the lake: the road used to be sent under the track here, below the water level', steps: [xfind(-2590, -3209), xview(90, 26, 26), run(2), LOAD, 'wait:20000', LOAD, 'wait:8000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
