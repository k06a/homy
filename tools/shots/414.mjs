// Build 414: station halls, coach windows with passengers, townsfolk who ride the trains, the lit carriages at night (35_track.js hall, 79_train.js plan)
import { game, TOWN, LOAD } from './lib.mjs';
// run the world for secs of game time with the camera held where it is (unless riding)
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); if(!W.ride){p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt;} } return 1 })()`;
// the station with a hall nearest home
const find = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-9000,-9000,9000,9000,1); let b=null; for(const r of L) for(const q of r.st){ if(!q.hall) continue; const d=Math.hypot(r.px[q.i],r.pz[q.i]); if(!b||d<b.d) b={r,q,d}; } window._b=b; return b.q.name })()`;
// the camera at (u along the line from the hall middle, a across it towards the hall, dy over the platform) looking at (lu, la, ly)
const fly = (u, a, dy, lu, la, ly) => `(()=>{ const b=window._b, r=b.r, q=b.q, ss=q.i*16+q.hu, [x,z]=G.Train.pt(r, ss+${u}, q.side*${a}), [x2,z2]=G.Train.pt(r, ss+${lu}, q.side*${la}); const W=G.Walk,p=W.p; p.fly=true; p.x=x; p.z=z; p.y=q.y+${dy}; p.vy=0; p.yaw=Math.atan2(x2-x,z2-z); p.pitch=Math.atan2(${ly}-(${dy}), Math.hypot(x2-x,z2-z)); return 1 })()`;
// the day of the town by the station: the first resident's train out of it, and the hour set 70 s before it leaves
const setH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const trip = `(()=>{ ${setH} const F=G.Folk,P=F.P; if(!P) return 'no town'; const D=F.dayN(); let t=null; for(const ag of F.pop(P,F.s)) for(const v of F.day(P,ag,D).V) if(v.rl&&(!t||v.rl.S0<t.S0)) t=v.rl; if(!t) return 'no trips'; window._t=t; setH(G.Train.hr(D, t.S0-70)); return F.s.name+' S0 '+(t.S0|0)+' clock '+(G.Wx.clock()|0) })()`;
// the player takes a free window seat of the coach nearest the hall middle
const ride = `(()=>{ const c=G.Town.cars.find(c=>c.kind==='train'); if(!c||!G.Train.open(c)) return 'closed'; const b=window._b, q=b.q, r=b.r, [hx,hz]=G.Train.pt(r, q.i*16+q.hu, 0); let best=null; for(const u of c.units){ if(!u.coach) continue; const d=Math.hypot(u.x-hx,u.z-hz); if(!best||d<best.d) best={u,d}; } const u=best.u; let n=-1; for(let j=0;j<u.veh.seats.length;j++) if(!u.occ[j]&&Math.abs(u.veh.seats[j][0])>8){ n=j; break; } if(n<0) return 'full'; G.Drive.enter({u,n,now:1}); return n })()`;
const night = `(()=>{ const W=G.Walk, h=21.6; W.dayT=1080+(h-21)/10*360; G.Life.h=h; G.Sky.t=null; G.Sky.tick(0,W.dayT); const b=window._b, r=b.r, tt=G.Rail.tt(r), k=r.st.indexOf(b.q), g=tt.seg.find(g=>g.k===k), S=G.Wx.clock(); tt.ph=((g.t0-40-S)%tt.P+tt.P)%tt.P; return G.Render.day.toFixed(2) })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), find, fly(0, 140, 30, 0, 0, 0), run(2), trip, LOAD, run(44)],
  shots: [
    { name: 'hall', note: 1, title: 'A station hall beside the platform, seen from the town: tall windows, a clock over the town door, steps down to the forecourt', steps: [fly(-90, 100, 30, 0, 45, 8), 'wait:20000'] },
    { name: 'inside', note: 1, title: 'Inside the hall: benches back to back, ceiling lamps, a ticket office, a departure board over the platform door', steps: [fly(-40, 37, 9, 40, 37, 7), 'wait:10000'] },
    { name: 'train', note: 2, title: 'The train at the station seen across the tracks: passengers at every window', steps: [fly(-30, -60, 24, 10, 42, 10), 'wait:20000'] },
    { name: 'windows', note: 2, title: 'A coach window from the platform: seats and a passenger inside', steps: [fly(-20, 16, 7, 10, 2, 7), 'wait:10000'] },
    { name: 'platform', note: 3, title: 'The platform: townsfolk with a trip in their day get on, others get off into the hall', steps: [fly(-80, 15, 9, 20, 8, 6), 'wait:15000'] },
    { name: 'ride', note: 3, title: 'Riding along with the townsfolk: the camera sits in the coach and follows its motion', steps: [ride, run(1), `(()=>{ G.Walk.p.pitch=-0.08; return 1 })()`, run(40), 'wait:12000'] },
    { name: 'night', note: 4, title: 'At night the saloons are lit: the faces at the windows and pools of light on the platform', steps: ['G.Drive.exit(true); 1', night, fly(-40, -45, 14, 0, 10, 8), run(14), 'wait:20000'] },
  ],
};
