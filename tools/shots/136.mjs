// any dragon can be mounted from beside or under it; it flies where the rider looks and banks in turns, and the view rides along
import { game, TOWN } from './lib.mjs';
const RUN = `const W=G.Walk,p=W.p,T=G.Town,D=G.Drive,F=G.Fauna,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)},dr=()=>T.cars.find(c=>c.kind==='dragon');`;
export default {
  start: game(TOWN, 20261129, true),
  shots: [
    { name: 'dragon-mount-button', title: 'A dragon hovers over the street: the Mount button is there without taming it first', steps: [
      `(()=>{${RUN} W.night=false; p.fly=false; p.x=60; p.z=-3; p.y=64; p.yaw=0; p.pitch=.3; run(1); const c=F.make(G.Lib.byId.dragon,p.x+2,p.y+12,p.z+9,2.4); c.wait=99; D.nearT=0; run(.3); return !!D.near})()`, 'wait:5000'] },
    { name: 'dragon-turn-first-person', title: 'In the saddle: the dragon banks into the turn and the horizon tilts with it', steps: [
      `(()=>{${RUN} W.act('ride'); run(2.5); W.keys={KeyW:true}; p.pitch=.5; run(3); p.pitch=-.12; W.keys={KeyW:true,KeyA:true}; run(1.5); return [!!W.ride, dr().bank.toFixed(2), dr().y|0]})()`, 'wait:6000'] },
    { name: 'dragon-turn-third-person', title: 'The same turn from outside: the rider leans with the dragon', steps: [
      `(()=>{${RUN} W.act('tp'); p.pitch=-.1; run(.5); return dr().bank.toFixed(2)})()`, 'wait:6000'] },
    { name: 'dragon-look-climb', title: 'Push forward and look up: the dragon climbs along the gaze', steps: [
      `(()=>{${RUN} W.act('tp'); W.keys={KeyW:true}; p.pitch=.45; run(1.5); return [dr().vy.toFixed(1), dr().tilt.toFixed(2)]})()`, 'wait:5000'] },
  ],
};
