// Footpaths (35_roads.js, gw 6) and the navigator with marks (73_navi.js)
import { game, TOWN, view } from './lib.mjs';
const ff = `(()=>{ const B=G.BigMap,w=G.Walk.w,p=G.Walk.p,t=performance.now(); for(let i=0;i<900&&performance.now()-t<60000;i++){ B.tk=0; G.Navi.tick(w,p); B.tick(w,p); } return 1 })()`;
const zoom = z => [`G.BigMap.zoom(${z}, null, null, true); 1`, 'wait:500', ff, 'wait:1500', ff, 'wait:1500'];
// a footpath of the given kind (0 between settlements, 1 to a hill top, 2 to the water), seen from above and behind its middle
const path = (k, f = .5, up = 36) => `(G)=>{ const T=G.Walk.w.T, L=G.Roads.paths(T,-6000,-6000,6000,6000), r=L.filter(r=>r.foot===${k}&&r.n>40)[0]||L.filter(r=>r.foot===${k})[0], i=Math.floor(r.n*${f}), dx=r.px[i+3]-r.px[i], dz=r.pz[i+3]-r.pz[i]; return [r.px[i]-dx*1.6, r.pz[i]-dz*1.6, T.nat(r.px[i],r.pz[i])+${up}, Math.atan2(dx,dz), -.55]; }`;
// marks: a few with different signs, the way to the last one along the roads
const marks = `(()=>{ const w=G.Walk.w, N=G.Navi; w.marks=[]; w.mark=-1; N.add(w,2600,-1800,7); N.add(w,-1500,2400,8); N.add(w,5200,3800,4); N.add(w,9000,-7000,1); return 1 })()`;
export default {
  scenes: [
    { id: 'navi', start: [...game(TOWN, 20261139), marks, "G.Walk.act('mm'); 1", 'wait:3000'], shots: [
      { name: 'navi-route', title: 'Four marks with their own signs; the way to the current one 🚩 runs along the roads', steps: ['G.BigMap.follow=false; G.BigMap.cx=4300; G.BigMap.cz=-3300; G.BigMap.moved=true; 1', 'G.BigMap.zoom(100, null, null, true); 1', 'wait:500', ff, 'wait:1500', ff, 'wait:1500'] },
      { name: 'navi-pick', title: 'A tap on a mark opens the picker: another sign, 🧭 the way to it, 🗑️ remove', steps: ['G.BigMap.edit(0); G.BigMap.follow=false; G.BigMap.cx=1300; G.BigMap.cz=-900; G.BigMap.moved=true; 1', ...zoom(24)] },
      { name: 'navi-paths', title: 'Close up: footpaths as thin dashes between the roads', steps: ['G.BigMap.edit(-1); G.BigMap.zoom(9, null, null, true); 1', `(()=>{ const B=G.BigMap, T=G.Walk.w.T, r=G.Roads.paths(T,-3000,-3000,3000,3000).sort((a,b)=>b.n-a.n)[0]; B.follow=false; B.cx=r.px[r.n>>1]; B.cz=r.pz[r.n>>1]; B.moved=true; return 1 })()`, 'wait:500', ff, 'wait:1500', ff, 'wait:1500'] },
      { name: 'map-town', title: 'Zoomed far in: a town with its streets, buildings and shops', steps: ['G.BigMap.edit(-1); 1', `(()=>{ const B=G.BigMap, s=G.Walk.w.T.link.s; B.follow=false; B.cx=s.x; B.cz=s.z; B.moved=true; B.zoom(2.2, null, null, true); return 1 })()`, 'wait:500', ff, 'wait:1500', ff, 'wait:1500'] },
      { name: 'map-street', title: 'Closest: every block, the signs of the shops', steps: [`(()=>{ const B=G.BigMap, P=G.Walk.w.T.link.s.plan, q=P&&P.shops[0]; if (q) { B.cx=q.x; B.cz=q.z; } B.moved=true; B.zoom(.8, null, null, true); return 1 })()`, 'wait:500', ff, 'wait:1500', ff, 'wait:1500'] },
      { name: 'navi-minimap', title: 'Back in the game the minimap draws the way to the mark and the distance along it', steps: ['G.BigMap.close(); 1', 'wait:4000'] },
    ] },
    { id: 'paths', start: game(TOWN, 20261139), shots: [
      { name: 'path-between', title: 'A footpath between two villages winds around the slopes and the water', steps: view(path(0), 0, 40000) },
      { name: 'path-hill', title: 'A footpath up to a hill top', steps: view(path(1, .8, 110), 0, 40000) },
      { name: 'path-water', title: 'A footpath down to the water', steps: view(path(2, .7, 70), 0, 40000) },
    ] },
  ],
};
