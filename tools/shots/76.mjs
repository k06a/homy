// a forest fire: the lighter, the spread, the neighbour's call, the brigade, the charred trees
import { game, TOWN } from './lib.mjs';
const RUN = `const W=G.Walk,p=W.p,F=G.Fire,run=s=>{for(let i=0;i<s*30;i++)W.update(1/30)},f=()=>F.list[0],cam=(x,z,y,tx,tz,pitch)=>{p.fly=true;p.vy=0;p.x=x;p.z=z;p.y=y;p.yaw=Math.atan2(tx-x,tz-z);p.pitch=pitch};`;
export default {
  start: game(TOWN, 20261129, true),
  shots: [
    { name: 'forest-fire', title: 'A tree set on fire with the lighter: the fire spreads to the trees around it', steps: [
      `(()=>{${RUN} W.night=false; const w=W.w; let b=null,bd=1e9; for(const t of w.T.smalls(p.x-500,p.z-500,p.x+500,p.z+500,[])){const d=Math.hypot(t.x-p.x,t.z-p.z),n=w.T.smalls(t.x-60,t.z-60,t.x+60,t.z+60,[]).length; if(n>=6&&d>120&&d<bd){bd=d;b=t;}} window.TT=b; cam(b.x-45,b.z-45,b.y+30,b.x,b.z,-.35); run(1); F.tap({x:b.x,y:b.y,z:b.z}); for(let i=0;i<60&&!(f().cA&&f().live>3);i++){run(1);cam(b.x-45,b.z-45,b.y+30,b.x,b.z,-.35);} return [f().a|0,f().live,f().who]})()`, 'wait:25000'] },
    { name: 'fire-brigade', title: 'A neighbour saw it and phoned: the brigade from the nearest town is on the spot', steps: [
      `(()=>{${RUN} const q=f(); for(let i=0;i<90&&q.a<q.cA+3;i++)run(1); const k=F.park(q); cam(k.x+k.ux*34+k.uz*30,k.z+k.uz*34-k.ux*30,q.y+16,(k.x+q.x)/2,(k.z+q.z)/2,-.3); run(.2); return [q.a|0,q.live,F.units.length]})()`, 'wait:20000'] },
    { name: 'burnt-forest', title: 'The fire is out: charred trunks stand until the forest grows back', steps: [
      `(()=>{${RUN} const q=f(),b=TT; for(let i=0;i<90&&q.live;i++)run(1); cam(b.x-45,b.z-45,b.y+30,b.x,b.z,-.35); run(2); return [q.a|0,q.live]})()`, 'wait:25000'] },
  ],
};
