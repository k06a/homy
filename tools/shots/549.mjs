// People and the player appear by the law of the world and the subject (Spawn.life, src/game/71_spawn.js). The pets of a new home
// are put on its floor at the start of the world: the dog and the chickens of the yard are looked at from the ground the moment the
// world starts. Their level is asked of the same law as every other body's: the floor of the home nearest to its level, free for them.
import { game, TOWN, LOAD } from './lib.mjs';
// the first eye of a few round the pets of the yard that stands in open air and sees most of them
const AIM = `(()=>{ const W=G.Walk,p=W.p,w=W.w; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); G.Fp.on=false;
  const cs=G.Fauna.list.filter(c=>c.own&&c.it.id!=='pet_cat'); if(!cs.length) return 'no pets in the yard';
  const air=(x,y,z)=>!w.solid(Math.floor(x),Math.floor(y),Math.floor(z));
  const sees=(e,c)=>{ const tx=c.x,ty=c.y+2,tz=c.z,n=Math.ceil(Math.hypot(tx-e[0],ty-e[1],tz-e[2])*2); for(let k=0;k<n-3;k++){ const t=k/n; if(!air(e[0]+(tx-e[0])*t,e[1]+(ty-e[1])*t,e[2]+(tz-e[2])*t)) return false; } return true };
  const mx=cs.reduce((a,c)=>a+c.x,0)/cs.length, mz=cs.reduce((a,c)=>a+c.z,0)/cs.length, my=cs.reduce((a,c)=>a+c.y,0)/cs.length;
  let e=null,n=0; for(const d of [22,16,28,12]) for(let k=0;k<16;k++) for(const up of [9,13,6]){ const a=k/16*6.283, q=[mx+Math.sin(a)*d,my+up,mz+Math.cos(a)*d]; let ok=true; for(let y=-3;y<=1&&ok;y++) ok=air(q[0],q[1]+y,q[2]);
    if(!ok) continue; const m=cs.filter(o=>sees(q,o)).length; if(m>n){ n=m; e=q; } }
  if(!e) return 'no open place to look at them from';
  const h=Math.hypot(mx-e[0],mz-e[2]); Object.assign(p,{x:e[0],z:e[2],y:e[1]-8,vy:0,yaw:Math.atan2(mx-e[0],mz-e[2]),pitch:Math.atan2(my+1-e[1],h)});
  return 'aimed at '+cs.map(c=>c.it.id).join(', ')+': '+n+' of '+cs.length+' in sight' })()`.replace(/\n/g, ' ');
export default {
  start: game({ ...TOWN, site: ['forest'], biome: 'any', town: 1, garden: 2, pets: 1, life: ['pet', 'wild', 'people'] }, 20261129),
  shots: [
    { name: 'pets-of-a-new-home', note: 3, title: '🐕 The pets of a new home stand on its floor from the first moment of the world: the dog by the porch and the chickens of the garden, each given its place by the one law of appearing', steps: [AIM, LOAD, 'wait:2500', AIM, 'wait:1500'] },
  ],
};
