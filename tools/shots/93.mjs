// v93: the neighbours of the home street run home from something frightening
import { game, TOWN } from './lib.mjs';
const run = (n, until = '0') => `(()=>{const W=G.Walk,L=G.Life,p=W.p,x=p.x,y=p.y,z=p.z; let i=0; for(;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0; if(${until}) break} return i})()`;
const out = `G.Town.ppl.filter(c=>c.fam&&!L.inHouse(c.fam,c.x,c.z)&&!L.asleep(c))`;
export default {
  start: [...game(TOWN, 20261129), 'wait:10000', `(()=>{const L=G.Life,p=G.Walk.p,f=[...L.fams.values()][0]; if(!f) return 0; G.Walk.night=false; p.fly=true; p.x=f.door.x+18; p.z=6; p.y+=14; p.yaw=Math.atan2(-18,20); p.pitch=-.5; return 1})()`, 'wait:8000'],
  shots: [
    { name: 'neighbours-flee', title: 'Something frightening in the street: the neighbours drop everything and run home', steps: [
      run(12000, out + '.length>=2'), `(()=>{const L=G.Life,O=${out},a=O[0]; if(!a) return 0; G.Evt.emit({k:'monster',x:a.x+7,z:a.z+3,life:25}); G.Who.open(null,a); return a.name})()`, run(45), 'wait:3000'] },
  ],
};
