// People and the player appear by the law of the world and the subject (Spawn.life, src/game/71_spawn.js). The pets of a new home
// are put on its floor at the start of the world: the dog and the chickens of the yard are looked at from the ground the moment the
// world starts. Their level is asked of the same law as every other body's: the floor of the home nearest to its level, free for them.
import { game, TOWN, LOAD } from './lib.mjs';
// the eye, of a few round each pet of the yard, that stands in open air and sees the most of them close by; a pet and an eye with
// no crown over them come first (a crown between hides the yard)
const AIM = `(()=>{ const W=G.Walk,p=W.p,w=W.w; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); G.Fp.on=false;
  const cs=G.Fauna.list.filter(c=>c.own&&c.it.id!=='pet_cat'); if(!cs.length) return 'no pets in the yard';
  const air=(x,y,z)=>!w.solid(Math.floor(x),Math.floor(y),Math.floor(z));
  const open=c=>{ const X=Math.floor(c.x),Z=Math.floor(c.z); for(let Y=Math.floor(c.y)+3;Y<c.y+60;Y++) if(w.solid(X,Y,Z)) return false; return true };
  const sees=(e,c)=>{ const tx=c.x,ty=c.y+2,tz=c.z,n=Math.ceil(Math.hypot(tx-e[0],ty-e[1],tz-e[2])*2); for(let k=0;k<n-3;k++){ const t=k/n; if(!air(e[0]+(tx-e[0])*t,e[1]+(ty-e[1])*t,e[2]+(tz-e[2])*t)) return false; } return true };
  let e=null,n=0,t=null; for(const c of cs) for(const d of [8,11,6,14]) for(let k=0;k<16;k++) for(const up of [3,5]){ const a=k/16*6.283, q=[c.x+Math.sin(a)*d,c.y+up,c.z+Math.cos(a)*d]; let ok=true; for(let y=-3;y<=1&&ok;y++) ok=air(q[0],q[1]+y,q[2]);
    if(!ok||!sees(q,c)) continue; const m=cs.filter(o=>Math.hypot(o.x-c.x,o.z-c.z)<14&&sees(q,o)).length+(open(c)?2:0)+(open({x:q[0],y:q[1],z:q[2]})?1:0); if(m>n){ n=m; e=q; t=c; } }
  if(!e) return 'no open place to look at them from';
  const near=cs.filter(o=>Math.hypot(o.x-t.x,o.z-t.z)<14), mx=near.reduce((a,c)=>a+c.x,0)/near.length, mz=near.reduce((a,c)=>a+c.z,0)/near.length, my=t.y;
  const h=Math.hypot(mx-e[0],mz-e[2]); Object.assign(p,{x:e[0],z:e[2],y:e[1]-8,vy:0,yaw:Math.atan2(mx-e[0],mz-e[2]),pitch:Math.atan2(my+1-e[1],h)});
  return 'aimed at '+near.map(c=>c.it.id).join(', ')+' (score '+n+') of '+cs.length+' in the yard' })()`.replace(/\n/g, ' ');
// the kennel of the dog by the porch and the path from the gate to the door, seen from over the gate: the kennel stands on the lawn
const KEN = `(()=>{ const W=G.Walk,p=W.p,w=W.w,m=w.lot.meta; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); G.Fp.on=false;
  const k=w.insts.filter(i=>i&&i.it.id==='dog_house'&&i.z<40).sort((a,b)=>a.z-b.z)[0]; if(!k) return 'no kennel by the porch';
  const px=m.spawn.x, gy=m.spawn.y+w.ly, tx=(k.x+2.5+px)/2, tz=k.z+2.5, e=[tx,gy+13,Math.max(1,tz-15)], h=Math.hypot(tx-e[0],tz-e[2]);
  Object.assign(p,{x:e[0],z:e[2],y:e[1]-8,vy:0,yaw:Math.atan2(tx-e[0],tz-e[2]),pitch:Math.atan2(gy+1-e[1],h)});
  return 'the kennel at '+[k.x,k.z]+', the path at x '+Math.floor(px)+', '+(m.ways||[]).length+' ways in the record' })()`.replace(/\n/g, ' ');
export default {
  start: game({ ...TOWN, site: ['forest'], biome: 'any', town: 1, garden: 2, pets: 1, life: ['pet', 'wild', 'people'] }, 20261129),
  shots: [
    { name: 'pets-of-a-new-home', note: 3, title: '🐕 The pets of a new home stand on its floor from the first moment of the world: the dog by the porch or the chickens of the garden, each given its place by the one law of appearing', steps: [AIM, LOAD, 'wait:2500', AIM, 'wait:1500'] },
    { name: 'kennel-off-the-path', note: 4, title: '🏡 The kennel of the dog stands on the lawn by the porch, off the path from the gate to the door: the lot keeps a record of its ways, and whatever is set down in the yard asks one rule', steps: [KEN, 'wait:2000', KEN, 'wait:1000'] },
  ],
};
