// the fire engine answers a call: it drives from the fire station to the burning trees, stands by and drives back
import { game, TOWN } from './lib.mjs';
const PRE = `const W=G.Walk,p=W.p,T=G.Town,F=G.Fire,w=W.w,run=(s,h)=>{for(let i=0;i<s*60;i++){W.update(1/60); h&&h();}};`;
const CAM = `const f=F.list[0],k=F.park(f),cam=(a,b,h)=>()=>{p.x=k.x+k.uz*a+k.ux*b; p.z=k.z-k.ux*a+k.uz*b; p.y=f.y+h; p.vy=0;};`;
export default {
  start: [...game(TOWN, 20261129, true), `(()=>{${PRE} W.night=false; const ts=w.T.smalls(p.x-300,p.z+40,p.x+300,p.z+400,[]); ts.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)); const t=ts[Math.min(5,ts.length-1)];
    F.tap({x:t.x,z:t.z}); ${CAM} p.fly=true; const h=cam(20,16,12); h(); p.yaw=Math.atan2(k.x-k.ux*4-p.x,k.z-k.uz*4-p.z); p.pitch=-.3; run(14,h); F.call('fire',f.ev,{name:'Anna'}); run(1,h); return F.list.length})()`, 'wait:6000'],
  shots: [
    { name: 'fire-engine-on-the-way', title: 'The fire engine crosses the home street on its way to the fire, beacons flashing', steps: [
      `(()=>{${PRE}${CAM} let c; for(let i=0;i<40&&!(c=T.cars.find(c=>c.mode==='call'));i++) run(.5,cam(20,16,12)); run(Math.max(0,c.cA-c.ct-1.2),cam(20,16,12)); c.mode='park'; c.v=0; const h=cam(9,c.cA>c.ct?(c.cA-c.ct)*70-26:20,5); h(); p.yaw=Math.atan2(c.x-p.x,c.z-p.z); p.pitch=-.08; return c.x|0})()`, 'wait:5000'] },
    { name: 'fire-engine-at-the-fire', title: 'The engine at the fire: the crew keeps the flames from spreading', steps: [
      `(()=>{${PRE}${CAM} T.cars.find(c=>c.call).mode='call'; const h=cam(20,16,12); h(); p.yaw=Math.atan2(k.x-k.ux*4-p.x,k.z-k.uz*4-p.z); p.pitch=-.3; run(4,h); return G.Fire.units.length})()`, 'wait:4000'] },
  ],
};
