// v327: the roads between settlements are built for the grown cars (worlds since GENV.gw 27, 35_roads.js RDW_GW): a lane is 4 m
// (20 cells, 1.9 cars) with shoulders, a dirt track 4 m whole, a footpath 1.6 m
import { game, TOWN, view } from './lib.mjs';
// a road of class cls: the camera above its lane, looking along it (low: up cells over the road, back cells behind)
const road = (cls, up, back) => `(G)=>{ const T=G.Walk.w.T, r=G.Roads.list(T,-12000,-12000,12000,12000,1).filter(r=>r.cls===${cls}&&!r.ring&&!r.home)[0], i=Math.floor(r.n*.45), dx=r.px[i+3]-r.px[i], dz=r.pz[i+3]-r.pz[i], d=Math.hypot(dx,dz); return [r.px[i]-dx/d*${back}, r.pz[i]-dz/d*${back}, r.hy[i]+${up}, Math.atan2(dx,dz), -Math.atan2(${up}, ${back} + 40)]; }`;
export default {
  scenes: [
    { id: 'roads', start: game(TOWN, 20261139), shots: [
      { name: 'road-wide', title: 'A road with a lane each way: every lane 4 m, almost two cars wide, with a shoulder', steps: view(road(2, 14, 30), 0, 40000) },
      { name: 'track-wide', title: 'A dirt track to a village: 4 m, one car with room to spare', steps: view(road(1, 18, 30), 0, 40000) },
    ] },
  ],
};
