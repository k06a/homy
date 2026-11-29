// lane traffic turns around where the street ends (a turning circle or a ring)
import { game, TOWN } from './lib.mjs';
const CAM = `const W=G.Walk,p=W.p,T=G.Town,rc=W.w.T.rdc,put=()=>{p.x=rc.x-rc.side*26; p.z=-58; p.y=88; p.vy=0;};`;
const turn = (kind, secs) => `(()=>{${CAM} for(const c of T.cars.slice()) if(c.mode==='lane'||c.mode==='park') T.cars.splice(T.cars.indexOf(c),1);
  const c=T.spawnCar(p,{seed:7,kind:'${kind}',x:rc.x-rc.side*60,z:-13.5,y:64,yaw:0,v:10,mode:0}); c.dir=rc.side; c.z=c.dir>0?-13.5:-27.5; c.yaw=c.dir*Math.PI/2; c.mode='lane';
  for(let i=0;i<1800&&c.mode!=='back';i++){W.update(1/60);put();} for(let i=0;i<60*${secs};i++){W.update(1/60);put();} c.mode='park'; c.v=0; return c.mode})()`;
export default {
  start: [...game({ ...TOWN, road: 'dead' }, 20261129), `(()=>{${CAM} W.night=false; p.fly=true; put(); p.yaw=0; p.pitch=-.62; return W.w.T.rdk})()`, 'wait:25000'],
  shots: [
    { name: 'dead-end-u-turn', title: 'A car turns around where the street ends in a turning circle', steps: [turn('car', 1.5), 'wait:2500'] },
    { name: 'dead-end-wagon', title: 'A horse wagon does the same', steps: [turn('wagon', 1.6), 'wait:2500'] },
  ],
};
