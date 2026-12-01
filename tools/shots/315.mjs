// v315: vehicles on the scale of the 1.75 m people: a 11.8 m bus with 2+1 seats, a 8.4 m fire engine, a bigger tractor, longer vans and pickups.
import { game, TOWN } from './lib.mjs';
const PLACE = `(()=>{ const m=G.Walk.w.meta; const d={x:m.spawn.x, z:m.oz}; const y=m.spawn.y; window.D={x:d.x,z:d.z,y};
 const S=G.Ppl.show; S.length=0; const mk=(id,x,z,yaw)=>{ const it=G.Town.it(id); if(!it) return; const o=G.Town.make(it, it.meta.slots.map(s=>[s[1],G.MAT[s[2]]]), x, y, z, yaw); S.push(o); return o; };
 const P=(x,z)=>{ const it=G.Ppl.it(4, 3); const o=G.Town.make(it, ['#f2c9a0','#5a3a22','#3a5fa8','#2a2a30','#3a2a22','#1b1b1f','#d8443c','#1b1b1f','#feae34'].map((c,i)=>[c,G.MAT[G.PPL.slots[i][2]]]), x, y, z, Math.PI); o.inst.hip=it.hip; o.inst.legs=0; o.inst.arms=0; S.push(o); };
 const z=d.z-14; window.L1=()=>{S.length=0; mk('car_bus', d.x-35, z, Math.PI/2); P(d.x-1, z); mk('car_fire', d.x+26, z, Math.PI/2); return S.length}; window.L2=()=>{S.length=0; mk('car_pickup', d.x-30, z, Math.PI/2); P(d.x-12, z); mk('car_van', d.x+6, z, Math.PI/2); mk('tractor', d.x+30, z, Math.PI/2); P(d.x+44, z); return S.length};
 return S.length })()`.replace(/\n/g, ' ');
const CAM = `(()=>{ const W=G.Walk,p=W.p; W.night=false; if(!p.fly) W.act('fly'); Object.assign(p,{x:D.x-6,z:D.z-75,y:D.y+1,vy:0,yaw:0,pitch:0}); W.dayT=420; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: [], town: 0, fence: 0, trees: 0, pets: 0 }, 20261129), '(()=>{ G.Quality.lock = 3; G.Fp.on = false; G.Law.harm = () => false; return 1 })()', PLACE],
  shots: [
    { name: 'bus-fire', title: 'A 11.8 m bus and a 8.4 m fire engine next to a 1.75 m person', steps: ['L1()', CAM, 'wait:25000'] },
    { name: 'pickup-van-tractor', title: 'A pickup, a van and a tractor next to people 1.75 m tall', steps: ['L2()', CAM, 'wait:20000'] },
  ],
};
