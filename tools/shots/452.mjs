// a car of the road between towns comes to the end of its road and drives on into the town: it parks in a stall left to strangers and its
// people walk to the nearest door (Town.roadIn; the same scene as tools/roadin.test.mjs: the player rides along in the back, third person)
import { game, TOWN } from './lib.mjs';
// the nearest road that ends at a planned town; the camera near its end
const road = `(()=>{const W=G.Walk,p=W.p,T=G.Town,w=W.w,L=[]; for(const r of G.Roads.list(w.T,p.x-4000,p.z-4000,p.x+4000,p.z+4000,1)) if(!r.ring) for(const dir of [0,1]){ const P=T.rdPath(r,dir,0),e=P.n-1; if(P.n<400) continue; const s=G.Settle.at(w.T,P.x[e],P.z[e]); if(!s) continue; const Q=G.Settle.plan(w,s); if(!Q||!Q.zones) continue; L.push({d:Math.hypot(P.x[e]-p.x,P.z[e]-p.z),r,dir,town:s.name}); } L.sort((a,b)=>a.d-b.d); if(!L.length) return 0; const P=window.RP=T.rdPath(L[0].r,L[0].dir,0),s=P.n-160; W.night=false; p.fly=true; p.x=P.x[s]+8; p.z=P.z[s]+8; p.y=T.hAt(P.x[s],P.z[s],P)+25; return L[0].town})()`;
// the car of the road with nobody but its driver, the player on the seat behind (as in the test)
const car = `(()=>{const W=G.Walk,T=G.Town,D=G.Drive,P=RP,c=window.RC=T.addRoute('car',P,P.n-170,[],{solo:true,seed:0x5eed}); if(!c) return 0; c.rdn=1; const u=c.units[0]; for(let j=1;j<u.occ.length;j++) if(u.occ[j]){ const o=u.occ[j]; u.crew.splice(u.crew.indexOf(o),1); u.occ[j]=null; } D.enter({u,n:1,now:1}); if(!W.tp) W.act('tp'); return W.ride===u?1:0})()`;
// run the world until done(c) or n frames
const run = (done, n) => `(()=>{const W=G.Walk,c=RC; for(let f=0;f<${n};f++){ W.update(1/30); if(${done}) return f } return -1})()`;
// out of the car once it is parked: the camera over the stall, looking at the car and the way of its people to the door
const out = `(()=>{const W=G.Walk,p=W.p,c=RC,g=c.goal; G.Drive.exit(true); for(let f=0;f<150;f++) W.update(1/30); if(W.tp) W.act('tp'); const tx=g&&g.sh?(c.x+g.sh.x)/2:c.x, tz=g&&g.sh?(c.z+g.sh.z)/2:c.z; p.fly=true; p.x=tx+30; p.z=tz+30; p.y=c.y+34; p.vy=0; p.yaw=Math.atan2(tx-p.x,tz-p.z); p.pitch=-.62; for(let f=0;f<6;f++) W.update(1/30); return 1})()`;
const sun = `(()=>{G.Wx.hold=0; G.Wx.setMode(1); return 1})()`;
export default {
  start: [...game(TOWN, 20261129), sun, road, 'wait:12000', car],
  shots: [
    { name: 'road-into-town', note: 1, title: 'At the end of its road the car does not vanish: it turns into the streets of the town (riding along in the back)', steps: [run('c.route.visit&&c.route.s>90', 30 * 120), 'wait:15000'] },
    { name: 'parked-visitor', note: 1, title: 'Parked in a stall left to strangers; its people walk to the nearest door, and the car stays there after you get off', steps: [run('c.route.visit&&c.route.at&&c.route.wait>3', 30 * 120), out, 'wait:15000'] },
  ],
};
