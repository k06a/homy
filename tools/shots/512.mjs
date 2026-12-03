// One step for everybody on foot (src/game/71_nav.js Nav.feet / Nav.foot / Nav.sink). A pit six cells deep is dug under a cow and a
// sheep on a levelled meadow by the house: the floor fell away under them, the one step finder takes them to the bottom, and they stand there on
// their feet. Falling into a pit was code of the animals alone (Fauna.foot); now it is the step every walker asks.
import { game, TOWN, LOAD } from './lib.mjs';
const PIT = `(()=>{ const W=G.Walk,p=W.p,w=W.w,T=w.T,F=G.Fauna,L=G.Lib.byId; W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); if(window._pit) return 'kept';
  const why={}, no=k=>{ why[k]=(why[k]||0)+1; return null; };
  const flat=(x,z)=>{ const g=G.Ground.at(x+.5,z+.5,T.at(x,z)+4); if(g==null) return no('ground'); if(g<T.wl+2) return no('low'); for(let a=-9;a<=9;a+=3) for(let b=-9;b<=9;b+=3){ if(!G.Town.loaded(x+a,z+b)) return no('unloaded'); const h=G.Ground.at(x+a+.5,z+b+.5,g+4); if(h==null||Math.abs(h-g)>2) return no('slope'); if(T.road(x+a,z+b)) return no('road'); if(w.pm[w.get(x+a,Math.floor(h)-1,z+b)]!==G.MAT.grass) return no('not grass'); if(!G.Ground.clear(w,x+a,z+b,Math.floor(h)+1,Math.floor(h)+14)) return no('roof'); } return Math.floor(g); };
  let S=null; for(let r=24;r<300&&!S;r+=6) for(let k=0;k<32&&!S;k++){ const a=k*Math.PI/16, x=Math.floor(p.x+Math.sin(a)*r), z=Math.floor(p.z+Math.cos(a)*r), g=flat(x,z); if(g!=null) S=[x,g,z]; }
  if(!S) return 'no flat place '+JSON.stringify(why);
  const [x,g,z]=S, soil=w.get(x,g-1,z), D=6;
  for(let X=x-9;X<=x+9;X++) for(let Z=z-9;Z<=z+9;Z++){ for(let Y=g-3;Y<g;Y++) if(!w.solid(X,Y,Z)) w.set(X,Y,Z,soil); for(let Y=g;Y<g+14;Y++) if(w.get(X,Y,Z)) w.set(X,Y,Z,0); }
  for(let X=x-7;X<=x+7;X++) for(let Z=z-5;Z<=z+5;Z++) for(let Y=g-D;Y<g;Y++) w.set(X,Y,Z,0);
  const c=F.make(L.cow,x-3.5,g,z+1.5,2.4,null,true), s=F.make(L.sheep,x+3.5,g,z-1.5,-2.2,null,true); for(const q of [c,s]){ q.hx=q.x; q.hz=q.z; q.wait=1e9; }
  window._pit={x,g,z,c,s,D}; return S.join(' ')+' depth '+D })()`.replace(/\n/g, ' ');
const AIM = `(()=>{ const p=G.Walk.p,q=window._pit; if(!q) return 'no pit'; Object.assign(p,{x:q.x+.5,z:q.z-13.5,y:q.g+13,vy:0,yaw:0,pitch:-.98}); return [q.c.y,q.s.y,q.c.pit||0,q.c.ldg||0].join(' ') })()`;
export default {
  start: game(TOWN, 20261139),
  shots: [
    { name: 'pit-upright', note: 1, title: 'One step for everybody on foot: the ground was dug away under a cow and a sheep; they went down to the bottom of the pit and stand there on their feet. The fall is a part of the step every walker asks now', steps: [LOAD, 'wait:8000', PIT, AIM, 'wait:6000', LOAD, AIM, 'wait:4000'] },
  ],
};
