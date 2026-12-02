// Build 424: clear windows of every vehicle (MAT_CLEAR, glass through the wall: tools/windows.test.mjs) and the train at the size of a mainline coach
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
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), find, fly(0, 140, 30, 0, 0, 0), run(2), trip, LOAD, run(44)],
  shots: [
    { name: 'windows', note: 1, title: 'The coach windows from the platform at eye height: clear glass, the passengers and the far side of the saloon show through', steps: [fly(-20, 18, 13, 10, 3, 12), 'wait:12000'] },
    { name: 'scale', note: 2, title: 'The train beside the people on the platform: a coach of 4.3 m over the rail, 22 m long', steps: [fly(-70, 16, 13, 30, 8, 12), 'wait:15000'] },
    { name: 'across', note: 2, title: 'The train at the station seen across the tracks: through one window and out of the other', steps: [fly(-30, -60, 18, 10, 42, 10), 'wait:20000'] },
    { name: 'ride', note: 1, title: 'Riding in a coach: the land goes by behind clear glass', steps: [ride, run(1), `(()=>{ G.Walk.p.pitch=-0.08; return 1 })()`, run(40), 'wait:12000'] },
  ],
};
