// v88: the people of a parked car walk to the shop and back, the shopping goes into the boot
import { game, TOWN } from './lib.mjs';
const at = t => `(()=>{const c=G.__c,R=c.route,W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; R.wait=${t}; for(let i=0;i<2;i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return R.wait|0})()`;
export default {
  start: [...game(TOWN, 20261129), `(()=>{const N=G.Town.net(),p=G.Walk.p; G.Walk.night=false; p.fly=true; p.x=N.a.x; p.z=(N.a.z0+N.a.z1)/2; p.y=N.y+40; return 1})()`, 'wait:25000',
    // a car that came shopping with two people or more, parked for a long stay
    `(()=>{const T=G.Town,N=T.net(),p=G.Walk.p; for(const sp of N.a.spots){ if(sp.car&&!sp.car.empty) continue; if(sp.car){T.cars.splice(T.cars.indexOf(sp.car),1); sp.car=null} for(let s=1;s<80&&!G.__c;s++){const c=T.trip(sp,null,{kind:'car',seed:s*7919}); if(!c) break; const g=T.errand(c); if(g.bag&&c.crew.filter(q=>q.inst.hip).length>1){G.__c=c; c.route.stops[c.route.i].t=300; p.x=c.x-sp.sd*11; p.z=c.z-13; p.y=c.y+9; p.yaw=Math.atan2(c.x+sp.sd*5-p.x,c.z+3-p.z); p.pitch=-.5} else {T.cars.splice(T.cars.indexOf(c),1); sp.car=null}} if(G.__c) break} return !!G.__c})()`],
  shots: [
    { name: 'car-out', title: 'The people of a parked car get out and walk to the shop', steps: [at(1.8), 'wait:2500'] },
    { name: 'car-back', title: 'They come back along the sidewalk with the shopping', steps: [at(293.5), 'wait:2500'] },
    { name: 'car-boot', title: 'The bag goes into the boot before they get in', steps: [at(297.3), 'wait:1500'] },
  ],
};
