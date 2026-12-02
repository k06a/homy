// The traffic of the roads as a stream of the world clock, as many cars as a real road carries at that hour (74_town.js: rdTraffic,
// rdPeak, rdShare; the same scene as tools/rdstream.test.mjs): the road into Königsstadt at the morning peak and at three in the night
import { game, TOWN } from './lib.mjs';
// the nearest road that ends at a planned town; the camera over it some way before its end, looking along it
const road = `(()=>{const W=G.Walk,p=W.p,T=G.Town,w=W.w,L=[]; for(const r of G.Roads.list(w.T,p.x-4000,p.z-4000,p.x+4000,p.z+4000,1)) if(!r.ring) for(const dir of [0,1]){ const P=T.rdPath(r,dir,0),e=P.n-1; if(P.n<400) continue; const s=G.Settle.at(w.T,P.x[e],P.z[e]); if(!s) continue; const Q=G.Settle.plan(w,s); if(!Q||!Q.zones) continue; L.push({d:Math.hypot(P.x[e]-p.x,P.z[e]-p.z),r,dir}); } L.sort((a,b)=>a.d-b.d); if(!L.length) return 0; const P=window.RP=T.rdPath(L[0].r,L[0].dir,0); window.RS=Math.max(0,P.n-700); return 1})()`;
// the hour h (00_util.js: DAY_S 1080 for 7:00 … 21:00, NIGHT_S 360), the lanes as a device that has just come (they fill from the
// stream at once), a few seconds of driving, the camera high over the road looking along it towards the town
const at = h => `(()=>{const W=G.Walk,T=G.Town,p=W.p,P=RP,s=RS,k=Math.min(P.n-1,s+260); W.dayT=${h}>=7&&${h}<21?(${h}-7)/14*1080:1080+((${h}-21+24)%24)/10*360; G.Wx.hold=0; G.Wx.setMode(1);
  T.cars=T.cars.filter(c=>c.rj==null); const rr=G.Sim.r(900); for(const r of G.Roads.list(W.w.T,p.x-rr,p.z-rr,p.x+rr,p.z+rr,1)) for(const L of r.tp||[]) if(L){L.made=null; L.on=-9;}
  p.fly=true; p.x=P.x[s]-(P.z[k]-P.z[s])*.12; p.z=P.z[s]+(P.x[k]-P.x[s])*.12; p.y=T.hAt(P.x[s],P.z[s],P)+26; p.vy=0; p.yaw=Math.atan2(P.x[k]-p.x,P.z[k]-p.z); p.pitch=-.3;
  const x=p.x,y=p.y,z=p.z; for(let f=0;f<30*6;f++){ W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0; } return T.cars.filter(c=>c.rj!=null).map(c=>Math.round(Math.hypot(c.x-x,c.z-z))).sort((a,b)=>a-b).join(' ')||'none'})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), road, 'wait:12000'],
  shots: [
    { name: 'road-rush', note: 3, title: 'The road into the town at 8:00, the morning peak: as many cars as a road of one lane each way carries then', steps: [at(8), 'wait:15000'] },
    { name: 'road-night', note: 3, title: 'The same road at 3:00: next to nobody on it', steps: [at(3), 'wait:15000'] },
  ],
};
