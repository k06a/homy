// Build 549: every station has a road (35_track.js Rail.sroad): from the kerb of the forecourt before its hall to the streets of its town
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// the station nearest home that has a road: window._s = { r (its railway), q (the station), o (its road, heights made) }
const find = `(()=>{ const T=G.Walk.w.T, RL=G.Rail; let b=null; for(const r of RL.list(T,-3000,-3000,3000,3000,1)) for(const q of r.st){ const o=RL.sroad(T,r,q); if(!o) continue; G.Roads.hy(T,o); const d=Math.hypot(o.px[o.n-1],o.pz[o.n-1]); if(!b||d<b.d) b={r,q,o,d}; } window._s=b; return b ? b.q.name+' '+Math.round(b.o.px[b.o.n-1])+','+Math.round(b.o.pz[b.o.n-1])+' road '+b.o.len : 'none' })()`;
// the camera over point i of the road counted from the kerb of the forecourt (0), a cells aside and dy up, looking at point li of the road, ly over it
const cam = (i, a, dy, li, ly) => `(()=>{ const o=window._s.o, n=o.n-1, k=Math.max(0,n-(${i})), l=Math.max(0,n-(${li})), k0=Math.max(0,k-1), k1=Math.min(n,k+1), tx=o.px[k1]-o.px[k0], tz=o.pz[k1]-o.pz[k0], tl=Math.hypot(tx,tz)||1; const W=G.Walk,p=W.p; W.night=false; p.fly=true; p.x=o.px[k]-tz/tl*(${a}); p.z=o.pz[k]+tx/tl*(${a}); p.y=o.hy[k]+(${dy}); p.vy=0; p.yaw=Math.atan2(o.px[l]-p.x,o.pz[l]-p.z); p.pitch=Math.atan2(o.hy[l]+(${ly})-p.y, Math.hypot(o.px[l]-p.x,o.pz[l]-p.z)); return [p.x,p.y,p.z].map(Math.round).join() })()`;
export default { scenes: [
  { id: 'station', start: [...game({ ...TOWN, site: ['town'] }, 987654321, true), '(()=>{ G.Fp.on = false; return 1 })()', find, cam(6, 30, 60, 0, 0), run(2), LOAD], shots: [
    { name: 'forecourt', note: 1, title: 'The road from the town ends at the kerb before the station hall', steps: [cam(5, 26, 34, 0, 6), run(2), LOAD, 'wait:20000', LOAD, 'wait:10000'] },
    { name: 'ring', note: 2, title: 'The same road from over the ring road of the city: it leaves the roundabout and runs to the station hall', steps: [cam(12, 46, 86, 2, 0), run(2), LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
