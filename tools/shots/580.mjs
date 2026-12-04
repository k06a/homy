// v580: in a land of snow the deck of a bridge lies under the same snow as the road that runs onto it (35_span.js DKSNOW_GW, gw 105).
// Seed 20261129 with a home in the snow: the camera stands on the road a little before the nearest bridges of the wide roads and of the
// tracks and looks along the road onto the deck. The pictures find their places themselves (the roads move with the generator).
import { game, TOWN, LOAD } from './lib.mjs';
// the camera `back` cells before the start of the n-th nearest bridge among the roads of classes c0..c1 whose both ends lie in the snow,
// `up` cells over the road and `side` cells to its right, looking along the road at the deck
const DECK = (c0, c1, n, back, up, side) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,{Roads,Xing}=G; W.night=false; G.Wx.mode=1; G.Wx.dirty=true; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); T._rn||Roads.init(T);
  const L=[]; for(const R of Roads.list(T,-5000,-5000,5000,5000,1)) if(!R.rail&&R.cls>=${c0}&&R.cls<=${c1}) for(const S of R.sp||[]){ if(S.i1-S.i0<3||S.ty===7||S.i0<3) continue; const [ax,az]=Xing.pt(R,S.i0),[bx,bz]=Xing.pt(R,S.i1); if(T.biome(ax,az)!==1||T.biome(bx,bz)!==1) continue; L.push({R,S,d:Math.hypot(ax,az)}); }
  L.sort((a,b)=>a.d-b.d); const o=L[Math.min(${n},L.length-1)]; if(!o) return 1; const r=o.R,f0=Math.max(0,o.S.i0-${back}/16),f1=o.S.i0+2,[x,z]=Xing.pt(r,f0),[tx,tz]=Xing.tan(r,f0),[ax,az]=Xing.pt(r,f1);
  Object.assign(p,{x:x-tz*${side},y:Xing.hy(r,f0)+${up},z:z+tx*${side},vy:0}); p.yaw=Math.atan2(ax-p.x,az-p.z); p.pitch=Math.atan2(Xing.hy(r,f1)+1-p.y,Math.hypot(ax-p.x,az-p.z)); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
export default {
  scenes: [
    { id: 'snow', start: game({ ...TOWN, biome: 'snow' }, 20261129), shots: [
      { name: 'deck-snow-road', title: 'The snow of the road runs on over the bridge: the deck is as white as the road before it', steps: [DECK(2, 4, 0, 70, 16, 4), ...SETTLE] },
      { name: 'deck-snow-wide', title: 'A wide road and its viaduct under one snow', steps: [DECK(3, 4, 0, 90, 22, 0), ...SETTLE] },
      { name: 'deck-snow-track', title: 'A plank bridge of a track in winter', steps: [DECK(1, 1, 0, 50, 10, 3), ...SETTLE] },
    ] },
  ],
};
