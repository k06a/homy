// The road network between the settlements (35_roads.js) and the big map that zooms out to the whole country
import { game, TOWN, view } from './lib.mjs';
// run the big map without waiting for frames (a software renderer draws one in seconds)
const ff = `(()=>{ const B=G.BigMap,w=G.Walk.w,p=G.Walk.p,t=performance.now(); for(let i=0;i<900&&performance.now()-t<60000;i++){ B.tk=0; B.tick(w,p); } return 1 })()`;
const zoom = z => [`G.BigMap.follow=true; G.BigMap.zoom(${z}, null, null, true); 1`, 'wait:500', ff, 'wait:1500', ff, 'wait:1500'];
const road = cls => `(G)=>{ const T=G.Walk.w.T, r=G.Roads.list(T,-5000,-5000,5000,5000,1).filter(r=>r.cls===${cls}&&!r.ring&&!r.home)[0], i=Math.floor(r.n*.45), dx=r.px[i+3]-r.px[i], dz=r.pz[i+3]-r.pz[i]; return [r.px[i]-dx*1.2, r.pz[i]-dz*1.2, r.hy[i]+40, Math.atan2(dx,dz), -.45]; }`;
const town = `(G)=>{ const T=G.Walk.w.T, r=G.Roads.list(T,-4000,-4000,4000,4000,1).find(r=>r.cls===2&&r.b&&r.b.kind===1&&!r.home), s=r.b, i=r.n-1, dx=s.x-r.px[i], dz=s.z-r.pz[i], d=Math.hypot(dx,dz); return [r.px[i]-dx/d*130, r.pz[i]-dz/d*130, s.y+70, Math.atan2(dx,dz), -.5]; }`;
const ring = `(G)=>{ const T=G.Walk.w.T, r=G.Roads.list(T,-6000,-6000,6000,6000,1).find(r=>r.cls>=3&&!r.ring), s=r.b, i=r.n-1, dx=s.x-r.px[i], dz=s.z-r.pz[i], d=Math.hypot(dx,dz); return [s.x-dx/d*(s.R+260), s.z-dz/d*(s.R+260), s.y+110, Math.atan2(dx,dz), -.5]; }`;
const bridge = `(G)=>{ const T=G.Walk.w.T; for (const r of G.Roads.list(T,-6000,-6000,6000,6000,1)) for (let i=8;i<r.n-12;i++) if (r.br[i]&&r.br[i+8]&&r.cls===2&&!r.ring) { i+=4; const dx=(r.px[i+3]-r.px[i])/48, dz=(r.pz[i+3]-r.pz[i])/48; return [r.px[i]-dx*110+dz*60, r.pz[i]-dz*110-dx*60, r.hy[i]+32, Math.atan2(dx-dz*.5,dz+dx*.5), -.35]; } }`;
const end = `(G)=>{ const T=G.Walk.w.T, sd=T.se1?1:-1, x=sd>0?T.rdx1:T.rdx0; return [x-sd*90, -20, 64+38, sd*Math.PI/2, -.45]; }`;
export default {
  scenes: [
    { id: 'map', start: [...game(TOWN, 20261139), "G.Walk.act('mm'); 1", 'wait:3000'], shots: [
      { name: 'map-near', title: 'The big map near home: every road along its real line, tracks dashed, towns with their names', steps: zoom(14) },
      { name: 'map-roads', title: 'Further out: roads and motorways between the towns and cities, ring roads around the cities', steps: zoom(60) },
      { name: 'map-motorways', title: 'Further still: the motorway net between the cities', steps: zoom(300) },
      { name: 'map-country', title: 'The whole country, 100 km across: the map zooms out as far as the land goes', steps: zoom(2048) },
    ] },
    { id: 'roads', start: game(TOWN, 20261139), shots: [
      { name: 'street-end', title: 'The home street is no longer endless: where it ends, a road runs on to the next town', steps: view(end, 6, 30000) },
      { name: 'road', title: 'A road with a lane each way', steps: view(road(2), 0, 40000) },
      { name: 'motorway', title: 'A motorway between two cities: two lanes each way and a median', steps: view(road(3), 0, 40000) },
      { name: 'track', title: 'A dirt track to a village', steps: view(road(1), 0, 40000) },
      { name: 'bridge', title: 'A bridge where a road crosses water', steps: view(bridge, 0, 60000) },
      { name: 'town-entry', title: 'A road enters a town and runs on as its street', steps: view(town, 0, 40000) },
      { name: 'ring', title: 'A motorway arrives at the ring road of a city', steps: view(ring, 0, 60000) },
    ] },
  ],
};
