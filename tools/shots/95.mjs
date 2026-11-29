// getting into a vehicle and out of it: the door swings open, the player climbs in, the view glides along and nothing around is touched
import { game, TOWN } from './lib.mjs';
const PRE = `const W=G.Walk,p=W.p,T=G.Town,D=G.Drive,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)};`;
// stops the climb at a moment k (0…1) of its way, so that the picture shows it
const HOLD = k => `D.tr.T=1e7; D.tr.t=${k}e7; run(.1);`;
export default {
  start: [...game(TOWN, 20261129), `(()=>{${PRE} W.night=false; p.fly=false; p.x=40; p.z=-4; p.y=64; run(1); for(const c of T.cars.slice()) if(c.mode==='lane') T.cars.splice(T.cars.indexOf(c),1);
    const c=T.spawnCar(p,{seed:5,kind:'car',x:p.x-30,z:-13.5,y:64,yaw:0,v:12,mode:0}); c.dir=1; c.z=-13.5; c.yaw=Math.PI/2; c.mode='lane'; run(.5); T.tap(c.units[0]); run(4); c.hail=1e6;
    const u=c.units[0], q=D.world(u, D.seatAB(u,0)[0], u.wid/2+2.4); p.x=q[0]; p.z=q[1]; p.yaw=Math.atan2(c.x-p.x,c.z-p.z)-1; p.pitch=-.3; W.tp=1; W.syncButtons&&W.syncButtons(); run(.5); return [c.v, W.tpOn()]})()`, 'wait:6000'],
  shots: [
    { name: 'door-opens', title: 'Press Drive: the door swings open and the driver slides over to the next seat', steps: [
      `(()=>{${PRE} D.enter(D.find(p)); ${HOLD(.3)} return D.sit})()`, 'wait:4000'] },
    { name: 'climbing-in', title: 'The player climbs in from where they stood; the camera glides from the walking view to the driving view', steps: [
      `(()=>{${PRE} ${HOLD(.47)} return D.sit})()`, 'wait:4000'] },
    { name: 'seated', title: 'Seated, the door shut; the street around is exactly as it was', steps: [
      `(()=>{${PRE} D.tr.T=.95; D.tr.t=.9; run(.5); return [D.sit, !!D.tr]})()`, 'wait:4000'] },
    { name: 'climbing-out', title: 'Getting out is the same move backwards', steps: [
      `(()=>{${PRE} D.exit(); ${HOLD(.5)} return D.sit})()`, 'wait:4000'] },
    { name: 'first-person', title: 'In the first person the eyes travel through the open door to the seat', steps: [
      `(()=>{${PRE} D.tr.T=.95; D.tr.t=.9; run(.6); W.tp=0; const c=T.cars.find(c=>c.hail>0); p.pitch=-.3; p.yaw=Math.atan2(c.x-6-p.x,c.z-p.z); run(.3); D.enter(D.find(p)); ${HOLD(.33)} return [D.sit, W.tpOn()]})()`, 'wait:4000'] },
  ],
};
