// a tap on passing traffic makes it stop and wait, so the player can get in or take the wheel
import { game, TOWN } from './lib.mjs';
const PRE = `const W=G.Walk,p=W.p,T=G.Town,D=G.Drive,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)};`;
export default {
  start: [...game(TOWN, 20261129, true), `(()=>{${PRE} W.night=false; p.fly=false; p.x=40; p.z=-4; p.y=64; p.yaw=2.2; p.pitch=-.1; run(1); return 1})()`, 'wait:8000'],
  shots: [
    { name: 'hail-a-car', title: 'Tap a passing car: the driver pulls up and waits for you', steps: [
      `(()=>{${PRE} for(const c of T.cars.slice()) if(c.mode==='lane') T.cars.splice(T.cars.indexOf(c),1); const c=T.spawnCar(p,{seed:5,kind:'car_pickup',x:p.x-40,z:-13.5,y:64,yaw:0,v:12,mode:0}); c.dir=1; c.z=-13.5; c.yaw=Math.PI/2; c.mode='lane'; run(1.2); T.tap(c.units[0]); run(2.5); p.yaw=Math.atan2(c.x-p.x,c.z-p.z); return c.v})()`, 'wait:1500'] },
    { name: 'take-the-wheel', title: 'Walk up to the driver’s door and press Drive: the driver moves over', steps: [
      `(()=>{${PRE} const c=T.cars.find(c=>c.hail>0), u=c.units[0], q=D.world(u, D.seatAB(u,0)[0], u.wid/2+2.2); p.x=q[0]; p.z=q[1]; p.yaw=Math.atan2(c.x-p.x,c.z-p.z)+.5; p.pitch=-.25; run(.4); D.nearT=0; run(.1); return D.btn().replace(/<[^>]+>/g,'')})()`, 'wait:1500'] },
    { name: 'driving', title: 'At the wheel: the joystick steers, the driver rides along as a passenger', steps: [
      `(()=>{${PRE} D.enter(D.find(p)); W.keys={KeyW:true}; run(2.5); W.keys={}; p.pitch=-.12; return [W.seat, W.ride&&W.ride.car.mode]})()`, 'wait:5000'] },
  ],
};
