// Animals appear by the law of the world and the subject (Spawn.life, src/game/71_spawn.js): the residents of a lair in a forest.
// The nearest lair of animals that walk whose residents are out under the crowns is found, and they are looked at from the ground.
// They stand on the ground under the trees. Before, each maker took a level of its own: the top of the column, which under a crown is
// the leaves, or the land of the generator with whatever was built on it.
import { game, TOWN, LOAD } from './lib.mjs';
const FIND = `(async()=>{ const W=G.Walk,p=W.p,w=W.w,T=w.T,F=G.Fauna,nap=()=>new Promise(r=>setTimeout(r,1)); if(window._an) return 'kept'; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); G.Fp.on=false;
  const big=l=>{ const s=G.Lib.byId[l.sp].model; return s&&s.size?s.size[1]:0 };
  const ls=T.lairs(p.x-1200,p.z-1200,p.x+1200,p.z+1200,[]).filter(l=>{ const it=G.Lib.byId[l.sp], a=it&&it.meta.animal; return a&&a.move!=='fly'&&a.move!=='swim'&&l.n>=2 }).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
  const crown=(x,y,z)=>{ const X=Math.floor(x),Z=Math.floor(z); for(let Y=Math.floor(y)+4;Y<y+50;Y++) if(w.solid(X,Y,Z)&&!G.Ground.hard(w,X,Y,Z,1)) return true; return false };
  let best=null; const seen=[];
  for(const l of ls.slice(0,30)){ const put=()=>Object.assign(p,{x:l.x+.5,z:l.z+.5,y:l.y+40,vy:0}); put();
    for(let t=performance.now();performance.now()-t<40000;){ w.update(p.x,p.y,p.z,200,w.fx,w.fz); await nap(); if(w._idle) break; }
    for(let i=0;i<240;i++){ W.update(1/30); put(); if(i%30===29) await nap(); }
    const h=F.homes.get(l.key), cs=h?h.c.filter(c=>c&&!c.in):[], u=cs.filter(c=>crown(c.x,c.y,c.z)); seen.push(l.sp+' '+cs.length+'/'+u.length);
    if(u.length&&cs.length>=2&&(!best||big(l)*u.length>big(best.l)*best.u.length)) best={l,cs,u};
    if(best&&best.u.length>=2&&big(best.l)>=10) break; }
  if(!best) return 'no lair with residents under a crown: '+seen.join(', ');
  window._an=best; return best.l.sp+': '+best.cs.length+' out of the lair at '+[best.l.x,best.l.y,best.l.z]+', '+best.u.length+' under a crown (looked at: '+seen.join(', ')+')' })()`.replace(/\n/g, ' ');
// back over the lair (its land is made again), then down to the ground beside one that stands under a crown: the first eye of a few
// round it that is in open air and sees it and, if it can, another of its home
const OVER = `(()=>{ const b=window._an,p=G.Walk.p; if(!b) return 'none'; Object.assign(p,{x:b.l.x+.5,z:b.l.z+.5,y:b.l.y+40,vy:0}); return 1 })()`;
const AIM = `(()=>{ const W=G.Walk,p=W.p,w=W.w,b=window._an; if(!b) return 'none'; const cs=b.cs.filter(c=>G.Fauna.list.includes(c)); if(!cs.length) return 'they are gone';
  const crown=(x,y,z)=>{ const X=Math.floor(x),Z=Math.floor(z); for(let Y=Math.floor(y)+4;Y<y+50;Y++) if(w.solid(X,Y,Z)&&!G.Ground.hard(w,X,Y,Z,1)) return true; return false };
  const air=(x,y,z)=>!w.solid(Math.floor(x),Math.floor(y),Math.floor(z));
  const sees=(e,c)=>{ const tx=c.x,ty=c.y+2,tz=c.z,n=Math.ceil(Math.hypot(tx-e[0],ty-e[1],tz-e[2])*2); for(let k=0;k<n-3;k++){ const t=k/n; if(!air(e[0]+(tx-e[0])*t,e[1]+(ty-e[1])*t,e[2]+(tz-e[2])*t)) return false; } return true };
  let e=null,n=0,t=null; for(const c of cs.filter(c=>crown(c.x,c.y,c.z)).concat(cs)) for(const d of [14,10,18,24,7]) for(let k=0;k<16;k++) for(const up of [6,9,4]){ const a=k/16*6.283, q=[c.x+Math.sin(a)*d,c.y+up,c.z+Math.cos(a)*d]; let ok=true; for(let y=-3;y<=1&&ok;y++) ok=air(q[0],q[1]+y,q[2]);
    if(!ok||!sees(q,c)) continue; const m=cs.filter(o=>sees(q,o)).length+(crown(c.x,c.y,c.z)?2:0); if(m>n){ n=m; e=q; t=c; } }
  if(!e) return 'no open place to look at them from';
  const h=Math.hypot(t.x-e[0],t.z-e[2]); Object.assign(p,{x:e[0],z:e[2],y:e[1]-8,vy:0,yaw:Math.atan2(t.x-e[0],t.z-e[2]),pitch:Math.atan2(t.y+2-e[1],h)});
  for(const c of cs){ c.vx=c.vz=0; }
  return 'aimed at '+t.it.id+' from '+h.toFixed(0)+' cells: '+(n-(crown(t.x,t.y,t.z)?2:0))+' of its home in sight, a crown over it: '+crown(t.x,t.y,t.z) })()`.replace(/\n/g, ' ');
export default {
  start: game({ ...TOWN, site: ['forest'], biome: 'any', town: 1, life: ['pet', 'wild', 'people'] }, 20261129),
  shots: [
    { name: 'lair-under-crowns', note: 2, title: '🌳 The residents of a lair in a forest stand on the ground under the crowns: where an animal appears follows from the world and from the animal (its body, its water, air or floor), not from the top of the column, which under a tree is the leaves', steps: [LOAD, 'wait:5000', FIND, OVER, LOAD, 'wait:4000', AIM, 'wait:2500', AIM, 'wait:1500'] },
  ],
};
