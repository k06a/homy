// forgiving driving: the player's vehicle shoves traffic and animals aside and slides along fences instead of stopping dead
import { game, TOWN } from './lib.mjs';
const PRE = `const W=G.Walk,p=W.p,T=G.Town,D=G.Drive,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)},mk=(kind,x,z)=>{const c=T.spawnCar(p,{seed:5+x,kind,x,z,y:64,yaw:0,v:0,mode:0}); c.dir=1; c.z=z; c.yaw=Math.PI/2; c.mode='lane'; c.v=0; return c;};`;
export default {
  start: [...game(TOWN, 20261129, true), `(()=>{${PRE} W.night=false; W.tp=1; for(const c of T.cars.slice()) if(c.mode==='lane') T.cars.splice(T.cars.indexOf(c),1);
    const me=mk('car_pickup',20,-13.5), u=me.units[0], q=D.world(u,D.seatAB(u,0)[0],u.wid/2+2); p.fly=false; p.x=q[0]; p.z=q[1]; p.y=64; run(.3); D.enter(D.find(p)); p.pitch=-.32; return me.mode})()`, 'wait:6000'],
  shots: [
    { name: 'push-traffic-aside', title: 'The player’s pickup shoves a van out of its way instead of stopping behind it', steps: [
      `(()=>{${PRE} const me=W.ride.car, a=mk('car_van',me.x+34,-13.5); a.hail=60; a.hailT=0; W.keys={KeyW:true}; for(let i=0;i<400&&me.x<a.x-9;i++) run(1/60); W.keys={}; me.v=0; a.v=0; return [a.mode,(a.z+13.5).toFixed(1)]})()`, 'wait:2500'] },
    { name: 'slide-along-fence', title: 'Driven into a fence at an angle, it slides along and straightens out', steps: [
      `(()=>{${PRE} const me=W.ride.car; me.x=60; me.z=-13.5; me.yaw=.55; me.v=12; W.keys={KeyW:true}; run(1.7); W.keys={}; me.v=0; return [me.x|0,me.z.toFixed(1),me.yaw.toFixed(2)]})()`, 'wait:2500'] },
  ],
};
