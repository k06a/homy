// v390: dirt tracks and footpaths 1.5 times wider in new worlds (GENV.gw 47, 31_terrain.js TRK_GW, 35_roads.js RD_W2): a track 6 m with the ruts
// under the wheels, a footpath 2.4 m, plank and rope footbridges 3.3 m. Each picture: from above beside a wooden bridge, and along a track.
import { game, TOWN, view, LOAD } from './lib.mjs';
// look at the first bridge of class cls (and kind ty when given) within reach of home: from the side, a little above, d cells away
const bridge = (cls, d, up) => `G => { const T=G.Walk.w.T, h=G.Span.find(T,0,0,2400).filter(h=>h.r.cls===${cls}).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0], r=h.r; let dx=0,dz=0,bd=1e9; for(let k=0;k+1<r.n;k++){const q=Math.hypot(r.px[k]-h.x,r.pz[k]-h.z); if(q<bd){bd=q; dx=r.px[k+1]-r.px[k]; dz=r.pz[k+1]-r.pz[k];}} const L=Math.hypot(dx,dz)||1, nx=-dz/L, nz=dx/L, cx=h.x+nx*${d}-dx/L*${d}*.6, cz=h.z+nz*${d}-dz/L*${d}*.6; return [cx, cz, h.y+${up}, Math.atan2(h.x-cx,h.z-cz), -Math.atan2(${up}, ${d}*1.17)]; }`;
// along a dirt track: the camera above its axis, looking along it
const track = (up, back) => `G => { const T=G.Walk.w.T, r=G.Roads.list(T,-3000,-3000,3000,3000,1).filter(r=>r.cls===1&&!r.ring).sort((a,b)=>Math.hypot(a.px[a.n>>1],a.pz[a.n>>1])-Math.hypot(b.px[b.n>>1],b.pz[b.n>>1]))[0], i=Math.floor(r.n*.3), dx=r.px[i+3]-r.px[i], dz=r.pz[i+3]-r.pz[i], d=Math.hypot(dx,dz); return [r.px[i]-dx/d*${back}, r.pz[i]-dz/d*${back}, r.hy[i]+${up}, Math.atan2(dx,dz), -Math.atan2(${up}, ${back} + 40)]; }`;
const PRE = '(()=>{ G.Fp.on=false; G.Wx.hold=0; G.Wx.setMode(1); G.Walk.night=false; return 1 })()';
export const STEPS = { bridge, track, PRE };
export default {
  scenes: [
    { id: 'track', start: [...game(TOWN, 20261139), PRE], shots: [
      { name: 'track-wide', title: 'A dirt track 6 m wide (was 4 m): two ruts under the wheels of today\'s cars, grass between', steps: [...view(track(16, 30), 0, 30000), LOAD, 'wait:5000'] },
      { name: 'track-bridge', title: 'A wooden bridge on a dirt track, 1.5 times wider with its track', steps: [...view(bridge(1, 60, 30), 0, 30000), LOAD, 'wait:5000'] },
    ] },
    { id: 'foot', start: [...game(TOWN, 5150), PRE], shots: [
      { name: 'footbridge-wide', title: 'A rope footbridge 3.3 m wide (was 2.2 m) on a footpath of 2.4 m', steps: [...view(bridge(5, 40, 22), 0, 30000), LOAD, 'wait:5000'] },
    ] },
  ],
};
