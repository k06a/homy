// v394: the circus caravan (79_caravan.js): on the Wednesday morning of the circus week trucks towing circus wagons come in at the end of
// the town, drive the streets and pull up side by side on the ground of the circus; on the Monday morning they leave the same way.
import { game, TOWN, LOAD } from './lib.mjs';
import base from './365.mjs';
// the town's circus week: day d of it (0 Wednesday, 5 Monday) at hour h; the camera in the sky meanwhile (the rigs come where nobody looks)
const WEEK = (d, h) => `(()=>{ const P=PL(), cs=window.CS=G.Circus.site(P), s=S0, p=G.Walk.p; if(!cs) return 'no ground'; if(!G.Caravan.plan(P)) return 'no way: '+G.Caravan.no;
 for(let k=0;k<70;k++){ const D=G.Folk.dayN(); const q=G.Circus.here(P,D); if(q&&q.d===${d}){ setH(${h}); p.fly=true; p.x=cs.x+30; p.z=cs.z+30; p.y=S0.y+70; p.vy=0; UP(); return s.name+' D'+D; } DAY(1); } return 'no week' })()`.replace(/\n/g, ' ');
// of the towns around, the one whose caravan has the longest way in (the rigs on the streets the longest)
const PICK = `(()=>{ const w=G.Walk.w; let b=null,bl=0; for(let gz=-3;gz<=3;gz++)for(let gx=-3;gx<=3;gx++){const s=G.Settle.cell(w.T,gx,gz).s; if(!s||s.kind<1) continue; const P=G.Settle.plan(w,s); if(!G.Circus.site(P)) continue; const cv=G.Caravan.plan(P); if(!cv) continue; const q=cv.A[2].p; let L=0; for(let i=2;i<q.length;i+=2) L+=Math.hypot(q[i]-q[i-2],q[i+1]-q[i-1]); if(L>bl){bl=L;b=s;}}
 if(!b) return 'none'; window.S0=b; window.PL=()=>G.Settle.plan(w,b); const p=G.Walk.p; p.x=b.x; p.z=b.z; p.y=b.y+60; return b.name+' way '+Math.round(bl) })()`.replace(/\n/g, ' ');
// the hour rig k is half way along its way in (the timetable of Caravan.at)
const MID = k => `(()=>{ const P=PL(), w=P.cv.A[${k}]; G.Caravan.path(w); const h=G.CARAVAN.arr+${k}*G.CARAVAN.gap/(1080/14)+Math.max(.004,(w.s*.4-60)/((1080/14)*G.CARAVAN.v)); setH(h); return 'h '+h.toFixed(2)+' of '+w.s })()`;
// let the world run a little with the camera up, then follow rig k from behind and above (or frame the ground)
const RUN = n => `(()=>{ const p=G.Walk.p,c=G.Walk.cam,bv=c.boxVisible; c.boxVisible=()=>false; STEP(${n},()=>{UP(); p.vy=0;}); c.boxVisible=bv; return 'rigs '+G.Caravan.car.filter(c=>c&&G.Town.cars.includes(c)).length })()`;
const FOLLOW = (k, d, h, da) => `(()=>{ const c=G.Caravan.car[${k}]; if(!c) return 'no rig'; STEP(24,()=>LOOK(c.x,S0.y,c.z,${d},${h},c.yaw+Math.PI+${da})); return 'rig at '+Math.round(c.x-CS.x)+','+Math.round(c.z-CS.z)+' v '+c.v.toFixed(1) })()`;
const GROUND = (d, h, da) => `(()=>{ const cs=CS,u=PL().cv.u,a=Math.atan2(u[0],u[1])+${da}; STEP(60,()=>LOOK(cs.x,S0.y,cs.z,${d},${h},a)); return 'rigs '+G.Caravan.car.filter(c=>c&&c.v<.3).length+' standing' })()`;
export default {
  start: base.start,
  shots: [
    { name: 'caravan-in', title: 'Wednesday morning: the circus comes to town, a truck towing a wagon on its way to the ground', steps: [PICK, LOAD, WEEK(0, 8.5), MID(2), RUN(20), 'wait:4000', FOLLOW(2, 34, 16, .5), LOAD, 'wait:5000'] },
    { name: 'caravan-ground', title: 'Before noon the rigs stand side by side on the ground; the big top goes up in their place', steps: [WEEK(0, 10.9), RUN(200), 'wait:4000', GROUND(70, 40, .6), LOAD, 'wait:5000'] },
    { name: 'caravan-out', title: 'Monday morning: the big top is down and the caravan leaves for the next town', steps: [WEEK(5, 10.33), RUN(90), 'wait:4000', FOLLOW(1, 36, 18, -.5), LOAD, 'wait:5000'] },
  ],
};
