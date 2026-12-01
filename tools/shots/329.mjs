// Build 329: the trains to scale (build/scale.mjs): coaches of 20 × 3.4 × 3.9 m made of two half models back to back, a double-cab loco
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is (unless riding)
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<60*${secs};i++){ W.update(1/60); if(!W.ride){p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt;} } return 1 })()`;
// the station nearest home; its next train is due in 20 s (the timetable of the loop is shifted, it is a pure function of the world clock)
const station = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-9000,-9000,9000,9000,1); let b=null; for(const r of L) for(const q of r.st){ const d=Math.hypot(r.px[q.i],r.pz[q.i]); if(!b||d<b.d) b={r,q,d}; } window._b=b;
  const r=b.r, tt=G.Rail.tt(r), k=r.st.indexOf(b.q), g=tt.seg.find(g=>g.k===k), S=G.Wx.clock(); tt.ph=((g.t0-50-S)%tt.P+tt.P)%tt.P;
  const W=G.Walk, p=W.p, [x,z]=G.Train.pt(r, b.q.i*16+190, b.q.side*44), [x2,z2]=G.Train.pt(r, b.q.i*16-30, 0); W.night=false; p.fly=true; p.x=x; p.z=z; p.y=b.q.y+30; p.yaw=Math.atan2(x2-x, z2-z); p.pitch=-0.3; return b.q.name })()`;
// the level crossing of a two-lane road nearest home; a train reaches it in 12 s and a car drives up to it
const crossing = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-12000,-12000,12000,12000,1); let b=null; for(const r of L) for(const j of r.xs){ const O=j.A.rail?j.B:j.A, d=Math.hypot(j.x,j.z)+(O.cls>=2?0:5000); if(!b||d<b.d) b={r,j,d}; }
  const r=b.r, j=b.j, tt=G.Rail.tt(r), S=G.Wx.clock(); tt.ph=((G.Rail.when(r,(j.A.rail?j.iA:j.iB)*16)-12-S)%tt.P+tt.P)%tt.P; window._x=b;
  const tO=j.A.rail?j.tb:j.ta, W=G.Walk, p=W.p; W.night=false; p.fly=true; p.x=j.x-tO[0]*70-tO[1]*4; p.z=j.z-tO[1]*70+tO[0]*4; p.y=j.yA+14; p.yaw=Math.atan2(j.x-p.x, j.z-p.z); p.pitch=-0.18; return 1 })()`;
const car = `(()=>{ const j=window._x.j, O=j.A.rail?j.B:j.A, near=P=>{ let bi=0,bd=1e9; for(let i=0;i<P.n;i++){ const d=Math.hypot(P.x[i]-j.x,P.z[i]-j.z); if(d<bd){bd=d;bi=i;} } return bi; };
  let P=G.Town.rdPath(O,0,0), e=near(P)-90; if(e<0){ P=G.Town.rdPath(O,1,0); e=near(P)-90; } const c=G.Town.addRoute('car', P, Math.max(0,e), [], {solo:true}); if(c) c.rdn=1; return !!c })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true)],
  shots: [
    { name: 'crossing', title: 'A level crossing: the coaches are now as tall as a house storey and much longer than a car', steps: [crossing, 'wait:12000', LOAD, car, run(12), 'wait:5000'] },
    { name: 'station', title: 'A station: the train to scale, a double-cab loco and three 20 m coaches, stands at the platform', steps: [station, 'wait:12000', LOAD, run(24), 'wait:6000'] },
    { name: 'carriage', title: 'Inside a coach at the station: a 20 m saloon of two and two seats, 80 places, seen from the vestibule', steps: [`(()=>{ const c=G.Town.cars.find(c=>c.kind==='train'); if(!c) return 'none'; const u=c.units[2], [x,z]=G.Drive.world(u, 17, 0), W=G.Walk, p=W.p; p.fly=true; p.x=x; p.z=z; p.y=u.y+4.2; p.yaw=u.yaw+Math.PI; p.pitch=-0.08; return 1 })()`, run(1), 'wait:8000'] },
  ],
};
