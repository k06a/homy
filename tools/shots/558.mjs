// Nothing of a yard stands on a way of its lot (yardWay / yardFree, src/game/45_furnish.js over meta.ways of src/game/40_house.js):
// the kennel of the dog of a new home stands on the lawn by the porch, off the path from the gate to the door.
import { game, TOWN } from './lib.mjs';
// the kennel of the dog by the porch and the path from the gate to the door, seen from over the gate: the kennel stands on the lawn
const KEN = `(()=>{ const W=G.Walk,p=W.p,w=W.w,m=w.lot.meta; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); G.Fp.on=false;
  const k=w.insts.filter(i=>i&&i.it.id==='dog_house'&&i.z<40).sort((a,b)=>a.z-b.z)[0]; if(!k) return 'no kennel by the porch';
  const px=m.spawn.x, gy=m.spawn.y+w.ly, tx=(k.x+2.5+px)/2, tz=k.z+2.5, e=[tx,gy+13,Math.max(1,tz-15)], h=Math.hypot(tx-e[0],tz-e[2]);
  Object.assign(p,{x:e[0],z:e[2],y:e[1]-8,vy:0,yaw:Math.atan2(tx-e[0],tz-e[2]),pitch:Math.atan2(gy+1-e[1],h)});
  return 'the kennel at '+[k.x,k.z]+', the path at x '+Math.floor(px)+', '+(m.ways||[]).length+' ways in the record' })()`.replace(/\n/g, ' ');
export default {
  start: game({ ...TOWN, site: ['forest'], biome: 'any', town: 1, garden: 2, pets: 1, life: ['pet', 'wild', 'people'] }, 20261129),
  shots: [
    { name: 'kennel-off-the-path', note: 1, title: '🏡 The kennel of the dog stands on the lawn by the porch, off the path from the gate to the door: the lot keeps a record of its ways, and whatever is set down in the yard asks one rule', steps: [KEN, 'wait:2500', KEN, 'wait:1500'] },
  ],
};
