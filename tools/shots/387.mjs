// v387: the travelling circus (79_circus.js): a big top on the free ground of a town for its week, wagons and the animals' pen behind
// it, shows in the afternoon and the evening with the ringmaster, a clown juggling and horses round the ring; the residents come to
// their show by their own plans (FOLK_DO row 'circus') and sit round the ring.
import { game, TOWN, LOAD } from './lib.mjs';
import base from './365.mjs';
// the nearest town with ground for a circus; then the next day the circus is there and a show is on
const FIND = `(()=>{ const P=PL(), cs=window.CS=G.Circus.site(P), s=S0; if(!cs) return 'no ground';
 for(let k=0;k<60;k++){ const D=G.Folk.dayN(); const L=G.Circus.shows(P,D); if(L.length&&G.Circus.week(D).d>=1){ setH(L[0]+.35); return s.name+' D'+D+' show '+L[0]; } DAY(1); } return 'no show' })()`.replace(/\n/g, ' ');
// first look away from the ground for a few real frames (the big top comes only where nobody looks), then frame it
const AWAY = (d, h, da) => `(()=>{ const cs=CS,p=G.Walk.p,a=cs.yaw+${da}; p.fly=true; p.x=cs.x+Math.sin(a)*${d}; p.z=cs.z+Math.cos(a)*${d}; p.y=S0.y+${h}; p.vy=0; p.yaw=a; p.pitch=0; return 1 })()`;
const LOOKC = (d, h, da) => `(()=>{ const cs=CS,a=cs.yaw+${da},c=G.Circus.o; STEP(120,()=>LOOK(cs.x,S0.y,cs.z,${d},${h},a)); return 'circus '+(c?c.u.length+' units':'none')+' show '+(G.Circus.o&&G.Circus.o.on) })()`;
export default {
  start: base.start,
  shots: [
    { name: 'circus', title: 'The circus is in town: the big top on the free ground, the wagons and the animals behind it', steps: [FIND, AWAY(90, 50, 0.5), 'wait:5000', LOOKC(90, 50, 0.5), LOAD, 'wait:6000'] },
    { name: 'circus-show', title: 'A show: the ringmaster, a clown juggling and horses round the ring; the townsfolk sit all round', steps: [`(()=>{ const cs=CS,p=G.Walk.p; UP(); STEP(20); p.fly=true; const a=cs.yaw+.35; p.x=cs.x+Math.sin(a)*21; p.z=cs.z+Math.cos(a)*21; p.y=S0.y+11; p.yaw=a+Math.PI; p.pitch=-.42; STEP(60,()=>{p.x=cs.x+Math.sin(a)*21; p.z=cs.z+Math.cos(a)*21; p.y=S0.y+11; p.vy=0;}); return 1 })()`, 'wait:5000'] },
  ],
};
