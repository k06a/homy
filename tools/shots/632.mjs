// Build 613: the stations and the crossings of a railway (35_track_net.js LN_PLAT_GW, 35_track_route.js RL_PAIR_GW, RL_CTL_GW). The terminus
// of the towns' report in the world 987654321 "mount" (Haardrecht): a road passed a storey over the yard where the train stands, a deck over the
// platform and the hall; now no road crosses the yard there. And the crossing of the world 8 where a dirt road held by its junction lay under
// the bank of a track that had no room to come down: the line itself comes to the road, a level crossing.
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// the railway nearest to x, z and its point there: window._r = { r, i }
const find = (x, z) => `(()=>{ const T=G.Walk.w.T, RL=G.Rail; let b=null; for(const r of RL.list(T,${x}-1500,${z}-1500,${x}+1500,${z}+1500,1)) for(let i=0;i<r.n;i++){ const d=Math.hypot(r.px[i]-(${x}),r.pz[i]-(${z})); if(!b||d<b.d) b={r,i,d}; } window._r=b; if(b) RL.pre(T,b.r); return b ? b.r.key+' point '+b.i+' at '+Math.round(b.d) : 'none' })()`;
// the terminus nearest to x, z and the middle of its platform: window._r = { r, i }
const term = (x, z) => `(()=>{ const T=G.Walk.w.T, RL=G.Rail; let b=null; for(const r of RL.list(T,${x}-3000,${z}-3000,${x}+3000,${z}+3000,1)){ if(!r.ln) continue; for(const q of r.st){ if(!q.term) continue; const d=Math.hypot(r.px[q.i]-(${x}),r.pz[q.i]-(${z})); if(!b||d<b.d) b={r,i:q.i,d,name:q.name,e:q.i>r.n/2?1:0}; } } window._r=b; return b ? b.r.key+' '+b.name+' point '+b.i+' end '+b.e+' at '+Math.round(b.d) : 'none' })()`;
// the camera over the yard of that terminus: d points from the middle of the platform towards the line, a cells aside and dy over the land, looking at the platform
const camT = (d, a, dy) => `(()=>{ const o=window._r.r, n=o.n-1, c=window._r.i, s=window._r.e?-1:1, k=Math.max(1,Math.min(n-1,c+s*(${d}))), tx=o.px[k+1]-o.px[k-1], tz=o.pz[k+1]-o.pz[k-1], tl=Math.hypot(tx,tz)||1; const W=G.Walk,p=W.p,T=W.w.T; W.night=false; p.fly=true; p.x=o.px[k]-tz/tl*(${a}); p.z=o.pz[k]+tx/tl*(${a}); p.y=Math.max(T.at(p.x,p.z),T.at(o.px[k],o.pz[k]))+(${dy}); p.vy=0; const ly=T.at(o.px[c],o.pz[c]); p.yaw=Math.atan2(o.px[c]-p.x,o.pz[c]-p.z); p.pitch=Math.atan2(ly-p.y, Math.hypot(o.px[c]-p.x,o.pz[c]-p.z)); return [p.x,p.y,p.z].map(Math.round).join() })()`;
// the camera over the point back points before it along the track, a cells aside and dy over the land, looking at the point ahead points on
const cam = (back, a, dy, ahead) => `(()=>{ const o=window._r.r, n=o.n-1, c=window._r.i, k=Math.max(0,Math.min(n,c-(${back}))), l=Math.max(0,Math.min(n,c+(${ahead}))), k0=Math.max(0,k-1), k1=Math.min(n,k+1), tx=o.px[k1]-o.px[k0], tz=o.pz[k1]-o.pz[k0], tl=Math.hypot(tx,tz)||1; const W=G.Walk,p=W.p,T=W.w.T; W.night=false; p.fly=true; p.x=o.px[k]-tz/tl*(${a}); p.z=o.pz[k]+tx/tl*(${a}); p.y=Math.max(T.at(p.x,p.z),T.at(o.px[k],o.pz[k]))+(${dy}); p.vy=0; const ly=T.at(o.px[l],o.pz[l]); p.yaw=Math.atan2(o.px[l]-p.x,o.pz[l]-p.z); p.pitch=Math.atan2(ly-p.y, Math.hypot(o.px[l]-p.x,o.pz[l]-p.z)); return [p.x,p.y,p.z].map(Math.round).join() })()`;
export default { scenes: [
  { id: 'terminus', start: [...game({ ...TOWN, site: ['mount'] }, 987654321, true), '(()=>{ G.Fp.on = false; return 1 })()', term(325, -1146), camT(22, 70, 130), run(2), LOAD], shots: [
    { name: 'terminus-clear-of-roads', note: 1, title: 'A terminus: no road crosses the yard where its train stands (a road passed a storey over the platform and the hall here, a deck as long as the bed of the tracks)', steps: [term(325, -1146), camT(22, 70, 130), run(2), LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ] },
  { id: 'crossing', start: [...game({ ...TOWN }, 8, true), '(()=>{ G.Fp.on = false; return 1 })()', find(-1744, -2368), cam(6, 40, 60, 2), run(2), LOAD], shots: [
    { name: 'track-comes-to-the-road', note: 3, title: 'A dirt road held by its junction close by: the track comes to it for a level crossing (the bank of the track lay across the road, 7.5 cells over it)', steps: [find(-1744, -2368), cam(6, 40, 60, 2), run(2), LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
