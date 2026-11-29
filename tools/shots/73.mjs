// the tamed dragon: taming by a touch, a visit, a flight on its back
import { game, TOWN } from './lib.mjs';
const RUN = `const W=G.Walk,p=W.p,T=G.Town,D=G.Drive,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)},dr=()=>T.cars.find(c=>c.kind==='dragon'),look=(c,r,h)=>{const a=c.yaw+Math.PI/2; p.x=c.x+Math.sin(a)*r; p.z=c.z+Math.cos(a)*r; p.y=c.y+h; p.yaw=Math.atan2(c.x-p.x,c.z-p.z);};`;
export default {
  start: game(TOWN, 20261129, true),
  shots: [
    { name: 'dragon-tamed', title: 'Touch a wild dragon and it says you have tamed it', steps: [
      `(()=>{${RUN} W.night=false; p.fly=false; p.x=60; p.z=-3; p.y=64; p.yaw=0; p.pitch=.12; run(1); G.Fauna.make(G.Lib.byId.dragon,p.x+2,p.y+3,p.z+13,2.4); run(.3); return 1})()`, 'wait:6000',
      `(()=>{${RUN} G.Fauna.tap(G.Fauna.list.find(c=>c.it.id==='dragon'&&!c.own),'look'); for(let i=0;i<60&&dr()&&dr().pet!=='visit';i++)run(1); const c=dr(); look(c,13,1.5); p.pitch=-.05; run(.3); look(c,13,1.5); return c.pet})()`, 'wait:3000'] },
    { name: 'dragon-visit', title: 'The tamed dragon flies in, lands next to you and can be mounted', steps: [
      `(()=>{${RUN} for(let i=0;i<60&&dr()&&dr().pet!=='visit';i++)run(1); const c=dr(); look(c,5.6,0); p.pitch=.05; run(.4); look(c,5.6,0); D.nearT=0; run(.1); return c.pet})()`, 'wait:9000'] },
    { name: 'dragon-flight', title: 'Flying on the dragon over the street', steps: [
      `(()=>{${RUN} const c=dr(); D.enter(D.find(p)); W.keys={KeyW:true,Space:true}; run(2.2); W.keys={KeyW:true}; run(1.2); W.keys={}; p.pitch=-.42; return [c.y|0,c.mode]})()`, 'wait:30000'] },
  ],
};
