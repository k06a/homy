// Build 307: railways (35_track.js, 79_train.js, GENV gw 21): a train at a station, a level crossing with a car waiting, a ride, the map
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is (unless riding)
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<60*${secs};i++){ W.update(1/60); if(!W.ride){p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt;} } return 1 })()`;
// the station nearest home; its next train is due in 20 s (the timetable of the loop is shifted, it is a pure function of the world clock)
const station = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-9000,-9000,9000,9000,1); let b=null; for(const r of L) for(const q of r.st){ const d=Math.hypot(r.px[q.i],r.pz[q.i]); if(!b||d<b.d) b={r,q,d}; } window._b=b;
  const r=b.r, tt=G.Rail.tt(r), k=r.st.indexOf(b.q), g=tt.seg.find(g=>g.k===k), S=G.Wx.clock(); tt.ph=((g.t0-50-S)%tt.P+tt.P)%tt.P;
  const W=G.Walk, p=W.p, [x,z]=G.Train.pt(r, b.q.i*16+150, b.q.side*20), [x2,z2]=G.Train.pt(r, b.q.i*16-40, b.q.side*6); W.night=false; p.fly=true; p.x=x; p.z=z; p.y=b.q.y+11; p.yaw=Math.atan2(x2-x, z2-z); p.pitch=-0.2; return b.q.name })()`;
// the level crossing of a two-lane road nearest home; a train reaches it in 12 s and a car drives up to it
const crossing = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-12000,-12000,12000,12000,1); let b=null; for(const r of L) for(const j of r.xs){ const O=j.A.rail?j.B:j.A, d=Math.hypot(j.x,j.z)+(O.cls>=2?0:5000); if(!b||d<b.d) b={r,j,d}; }
  const r=b.r, j=b.j, tt=G.Rail.tt(r), S=G.Wx.clock(); tt.ph=((G.Rail.when(r,(j.A.rail?j.iA:j.iB)*16)-12-S)%tt.P+tt.P)%tt.P; window._x=b;
  const tO=j.A.rail?j.tb:j.ta, W=G.Walk, p=W.p; W.night=false; p.fly=true; p.x=j.x-tO[0]*70-tO[1]*4; p.z=j.z-tO[1]*70+tO[0]*4; p.y=j.yA+14; p.yaw=Math.atan2(j.x-p.x, j.z-p.z); p.pitch=-0.18; return 1 })()`;
const car = `(()=>{ const j=window._x.j, O=j.A.rail?j.B:j.A, near=P=>{ let bi=0,bd=1e9; for(let i=0;i<P.n;i++){ const d=Math.hypot(P.x[i]-j.x,P.z[i]-j.z); if(d<bd){bd=d;bi=i;} } return bi; };
  let P=G.Town.rdPath(O,0,0), e=near(P)-90; if(e<0){ P=G.Town.rdPath(O,1,0); e=near(P)-90; } const c=G.Town.addRoute('car', P, Math.max(0,e), [], {solo:true}); if(c) c.rdn=1; return !!c })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true)],
  shots: [
    { name: 'crossing', title: 'A level crossing: the lights flash, the arms are down, a car waits while the train goes by', steps: [crossing, 'wait:12000', LOAD, car, run(18), 'wait:5000'] },
    { name: 'station', title: 'A station: the train of a loco and five carriages stands at the platform, the doors are open, people get off and on', steps: [station, 'wait:12000', LOAD, run(24), 'wait:6000'] },
    { name: 'carriage', title: 'Inside a carriage at the station: two and two seats, the doors in the vestibule open onto the platform', steps: [`(()=>{ const c=G.Town.cars.find(c=>c.kind==='train'); if(!c||!G.Train.open(c)) return 'closed'; const u=c.units[1]; G.Drive.enter({u,n:42,now:1}); return 1 })()`, run(1), `(()=>{ G.Walk.p.yaw+=Math.PI; G.Walk.p.pitch=-0.1; return 1 })()`, 'wait:8000'] },
    { name: 'map', title: 'The big map: the railway loops with their stations run past the towns', steps: ['G.Drive.exit && G.Drive.exit(); 1', `(()=>{ G.BigMap.open && G.BigMap.open(); return 1 })()`, 'wait:8000', `(()=>{ const B=G.BigMap; B.zt=B.z=8; return B.z })()`, 'wait:15000'] },
  ],
};
