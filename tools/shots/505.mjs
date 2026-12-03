// One step for everybody on foot (src/game/71_nav.js Nav.feet / Nav.foot / Nav.sink). A pit ten cells deep is dug under a cow and a sheep
// on a flat meadow by the house: the floor fell away under them, the one step finder takes them to the bottom, and they stand there on
// their feet. Falling into a pit was code of the animals alone (Fauna.foot); now it is the step every walker asks.
import { game, TOWN, LOAD } from './lib.mjs';
const PIT = `(()=>{ const W=G.Walk,p=W.p,w=W.w,T=w.T,F=G.Fauna,L=G.Lib.byId; W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); if(window._pit) return 'kept';
  const flat=(x,z)=>{ const g=G.Ground.at(x+.5,z+.5,T.at(x,z)+4); if(g==null) return null; for(let a=-8;a<=8;a+=4) for(let b=-8;b<=8;b+=4){ const h=G.Ground.at(x+a+.5,z+b+.5,g+3); if(h==null||Math.abs(h-g)>1||T.road(x+a,z+b)||!G.Ground.clear(w,x+a,z+b,Math.floor(h)+1,Math.floor(h)+14)||!G.Town.loaded(x+a,z+b)) return null; } return g; };
  let S=null; for(let r=30;r<160&&!S;r+=6) for(let k=0;k<24&&!S;k++){ const a=k*Math.PI/12, x=Math.floor(p.x+Math.sin(a)*r), z=Math.floor(p.z+Math.cos(a)*r), g=flat(x,z); if(g!=null&&g>T.wl+12) S=[x,g,z]; }
  if(!S) return 'no flat place';
  const [x,g,z]=S; for(let X=x-5;X<=x+5;X++) for(let Z=z-4;Z<=z+4;Z++) for(let Y=g-10;Y<g+6;Y++) w.set(X,Y,Z,0);
  const c=F.make(L.cow,x-2.5,g,z+.5,1.9,null,true), s=F.make(L.sheep,x+2.5,g,z-.5,-.7,null,true); for(const q of [c,s]){ q.hx=q.x; q.hz=q.z; q.wait=1e9; }
  window._pit={x,g,z,c,s}; return S.join(' ') })()`.replace(/\n/g, ' ');
const AIM = `(()=>{ const p=G.Walk.p,q=window._pit; if(!q) return 'no pit'; Object.assign(p,{x:q.x+.5,z:q.z-13.5,y:q.g+7,vy:0,yaw:0,pitch:-.86}); return [q.c.y,q.s.y,q.c.pit||0,q.c.ldg||0].join(' ') })()`;
export default {
  start: game(TOWN, 20261139),
  shots: [
    { name: 'pit-upright', note: 1, title: 'One step for everybody on foot: the ground was dug away under a cow and a sheep; they went down to the bottom of the pit and stand there on their feet. The fall is a part of the step every walker asks now', steps: [LOAD, 'wait:8000', PIT, AIM, 'wait:6000', LOAD, AIM, 'wait:4000'] },
  ],
};
