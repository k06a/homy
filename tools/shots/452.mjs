// a car of the road between towns comes to the end of its road and drives on into the town: it parks in a stall left to strangers and its
// people walk to the nearest door (Town.roadIn; the same scene as tools/roadin.test.mjs)
import { game, TOWN } from './lib.mjs';
// the nearest road that ends at a planned town; the camera near its end
const road = `(()=>{const W=G.Walk,p=W.p,T=G.Town,w=W.w,L=[]; for(const r of G.Roads.list(w.T,p.x-4000,p.z-4000,p.x+4000,p.z+4000,1)) if(!r.ring) for(const dir of [0,1]){ const P=T.rdPath(r,dir,0),e=P.n-1; if(P.n<400) continue; const s=G.Settle.at(w.T,P.x[e],P.z[e]); if(!s) continue; const Q=G.Settle.plan(w,s); if(!Q||!Q.zones) continue; L.push({d:Math.hypot(P.x[e]-p.x,P.z[e]-p.z),r,dir,town:s.name}); } L.sort((a,b)=>a.d-b.d); if(!L.length) return 0; const P=window.RP=T.rdPath(L[0].r,L[0].dir,0),s=P.n-160; W.night=false; p.fly=true; p.x=P.x[s]+8; p.z=P.z[s]+8; p.y=T.hAt(P.x[s],P.z[s],P)+25; return L[0].town})()`;
const car = `(()=>{const T=G.Town,P=RP,c=window.RC=T.addRoute('car',P,P.n-170,[],{solo:true,seed:0x5eed}); if(!c) return 0; c.rdn=1; return 1})()`;
// run the world, the camera following the car from behind and above, until done(c) or n frames
const follow = (done, n, up, back) => `(()=>{const W=G.Walk,p=W.p,c=RC; for(let f=0;f<${n};f++){ W.update(1/30); const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw); p.x=c.x-fx*${back}; p.z=c.z-fz*${back}; p.y=c.y+${up}; p.vy=0; p.yaw=Math.atan2(fx,fz)+Math.PI; p.pitch=-Math.atan2(${up},${back}); if(${done}) return f } return -1})()`;
const sun = `(()=>{G.Wx.hold=0; G.Wx.setMode(1); return 1})()`;
export default {
  start: [...game(TOWN, 20261129), sun, road, 'wait:12000', car],
  shots: [
    { name: 'road-into-town', note: 1, title: 'At the end of its road the car does not vanish: it turns into the streets of the town', steps: [follow('c.route.visit&&c.route.s>60', 30 * 120, 16, 34), 'wait:15000'] },
    { name: 'parked-visitor', note: 1, title: 'Parked in a stall left to strangers, its people walk to the nearest door', steps: [follow('c.route.visit&&c.route.at&&c.route.wait>4', 30 * 120, 26, 40), 'wait:15000'] },
  ],
};
