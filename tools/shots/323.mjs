// v323 (gw 25): street furniture on the scale of the 1.75 m person and the 11.8 m bus: street lamps 3.6 to 8.2 m tall, the kerb kept free
// 36 cells each way of a bus stop, multistorey car parks with 2.8 m stalls, 5.2 m rows, a 4.4 m aisle and a 3.2 m ramp lane.
import { game, TOWN, view } from './lib.mjs';
// FIND: the nearest settlements of the world; GAR: the first of them with a car park, STOP: the first with a bus stop
const FIND = `(()=>{ const w=G.Walk.w, T=w.T, S=G.Settle; const L=S.over(T,-5000,-5000,5000,5000,[]).filter(s=>s.kind>0).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)).slice(0,6);
  window.GAR=null; window.STOP=null; for (const s of L) { const P=S.plan(w,s); if (!GAR && P.garages && P.garages.length) GAR={ g:P.garages[0], y:s.y }; if (!STOP && P.stops && P.stops.length) STOP={ q:P.stops[0], y:s.y }; }
  return (GAR?1:0)+(STOP?2:0) })()`.replace(/\n/g, ' ');
const AT_GAR = `G=>{ if(!GAR) return [0,-60,80,0,-.3]; const g=GAR.g, cx=(g.x0+g.x1)/2, cz=(g.z0+g.z1)/2, FX=[0,1,0,-1][g.dir], FZ=[-1,0,1,0][g.dir], d=Math.max(g.x1-g.x0,g.z1-g.z0)/2+55, x=cx+FX*d-FZ*40, z=cz+FZ*d+FX*40; return [x,z,GAR.y+28,Math.atan2(cx-x,cz-z),-.28] }`;
const AT_STOP = `G=>{ if(!STOP) return [0,-60,80,0,-.3]; const q=STOP.q, x=q.hz?q.x-26:q.x-q.sg*34, z=q.hz?q.z-q.sg*34:q.z-26; return [x,z,STOP.y+5,Math.atan2(q.x-x,q.z-z),.05] }`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), '(()=>{ G.Quality.lock = 3; G.Fp.on = false; G.Law.harm = () => false; G.Walk.dayT = 420; return 1 })()', FIND],
  shots: [
    { name: 'carpark', title: 'A multistorey car park for the 2.1 m wide cars: stalls 2.8 m wide and 5.2 m deep, a 4.4 m aisle, a ramp lane of 3.2 m', steps: view(AT_GAR, 0, 30000, true) },
    { name: 'stop-lamps', title: 'A bus stop with the kerb kept free for the 11.8 m bus, and street lamps of 4.6 to 8 m instead of 2 to 5 m', steps: view(AT_STOP, 0, 30000, true) },
  ],
};
