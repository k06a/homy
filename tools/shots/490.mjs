// The cars of the roads beyond the circle of the living ones (74_town_far.js: RdFar; the scene of tools/rdfar.test.mjs): the road into
// Königsstadt from above at the morning peak and after dark, and motorcyclists seen with their riders from afar
import { game, TOWN } from './lib.mjs';
// the nearest road that ends at a planned town
const road = `(()=>{const W=G.Walk,p=W.p,T=G.Town,w=W.w,L=[]; for(const r of G.Roads.list(w.T,p.x-4000,p.z-4000,p.x+4000,p.z+4000,1)) if(!r.ring) for(const dir of [0,1]){ const P=T.rdPath(r,dir,0),e=P.n-1; if(P.n<400) continue; const s=G.Settle.at(w.T,P.x[e],P.z[e]); if(!s) continue; const Q=G.Settle.plan(w,s); if(!Q||!Q.zones) continue; L.push({d:Math.hypot(P.x[e]-p.x,P.z[e]-p.z),r,dir}); } L.sort((a,b)=>a.d-b.d); if(!L.length) return 0; const P=window.RP=T.rdPath(L[0].r,L[0].dir,0); window.RS=Math.max(0,P.n-700); return 1})()`;
// the hour h, the camera up cells over the road back cells before the usual place, looking along it; a few seconds of the world;
// the answer: the far cars drawn, their boxes, the living cars of the stream
const at = (h, up, back, pitch, force) => `(()=>{const W=G.Walk,T=G.Town,p=W.p,P=RP,s=Math.max(0,RS-${back}),k=Math.min(P.n-1,s+260); W.dayT=${h}>=7&&${h}<21?(${h}-7)/14*1080:1080+((${h}-21+24)%24)/10*360; G.Wx.hold=0; G.Wx.setMode(1); T.force=${force ? `'${force}'` : 'null'};
  if(T.force){ T.cars=T.cars.filter(c=>c.rj==null); const rr=G.Sim.r(900); for(const r of G.Roads.list(W.w.T,p.x-rr,p.z-rr,p.x+rr,p.z+rr,1)) for(const L of r.tp||[]) if(L){L.made=null; L.on=-9; if(L.fw){L.fw.es=[]; L.fw.at=-1e9;}} }
  p.fly=true; p.x=P.x[s]-(P.z[k]-P.z[s])*.12; p.z=P.z[s]+(P.x[k]-P.x[s])*.12; p.y=T.hAt(P.x[s],P.z[s],P)+${up}; p.vy=0; p.yaw=Math.atan2(P.x[k]-p.x,P.z[k]-p.z); p.pitch=${pitch};
  const x=p.x,y=p.y,z=p.z; for(let f=0;f<30*8;f++){ W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0; } const F=G.RdFar; return JSON.stringify({far:F.n,boxes:F.boxes(),live:T.cars.filter(c=>c.rj!=null).length})})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), road, 'wait:12000', at(8, 220, 500, -.5), 'wait:30000'],   // (the heights of the far roads come from a worker meanwhile)
  shots: [
    { name: 'far-day', note: 1, title: 'The road into the town from above at 8:00: cars along it as far as it is seen, each at its place in the stream of the world clock', steps: [at(8, 95, 260, -.33), 'wait:20000', at(8, 95, 260, -.33), 'wait:8000'] },
    { name: 'far-road', note: 1, title: 'The same road from low over it: the living cars near, their far looks beyond', steps: [at(8, 40, 0, -.22), 'wait:25000', at(8, 40, 0, -.22), 'wait:8000'] },
    { name: 'far-night', note: 2, title: 'After dark: head lamps coming, tail lamps going, along the road into the distance', steps: [at(21.3, 220, 500, -.5), 'wait:15000'] },
    { name: 'far-riders', note: 3, title: 'Motorcycles on the road: the riders are seen as far as their machines', steps: [at(10, 26, 0, -.25, 'moto'), 'wait:15000', `(()=>{G.Town.force=null; return 1})()`] },
  ],
};
