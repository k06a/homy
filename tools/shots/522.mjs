// One fall for every body (src/game/71_drop.js). A photo finish: a parked car, a cow and a sheep stand in a row on a deck 12 cells over
// a levelled meadow, the deck is taken away under all of them at once, and 0.4 s later the world is stopped. They hang at one height:
// the same gravity took them the same 5 cells down. (Before this build the animals came down at 22 cells a second and would be 8.8
// cells down, the car fell under a gravity of 45 and would be 3.6 cells down.) In the second picture they stand on the meadow.
import { game, TOWN, LOAD } from './lib.mjs';
const D = 12, T = .4;
const SET = `(()=>{ const W=G.Walk,p=W.p,w=W.w,T=w.T,F=G.Fauna,B=G.Boom,L=G.Lib.byId; W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); if(window._pf) return 'kept';
  const why={}, no=k=>{ why[k]=(why[k]||0)+1; return null; };
  const flat=(x,z)=>{ const g=G.Ground.at(x+.5,z+.5,T.at(x,z)+4); if(g==null) return no('ground'); if(g<T.wl+2) return no('low'); if(w.pm[w.get(x,Math.floor(g)-1,z)]!==G.MAT.grass) return no('not grass'); for(let a=-24;a<=18;a+=6) for(let b=-33;b<=9;b+=6){ if(!G.Town.loaded(x+a,z+b)) return no('unloaded'); const h=G.Ground.at(x+a+.5,z+b+.5,g+8); if(h==null||Math.abs(h-g)>6) return no('slope'); if(T.road(x+a,z+b)) return no('road'); if(!G.Ground.clear(w,x+a,z+b,Math.floor(h)+1,Math.floor(h)+14)) return no('roof'); } return Math.floor(g); };
  let S=null; for(let r=36;r<170&&!S;r+=6) for(let k=0;k<32&&!S;k++){ const a=k*Math.PI/16, x=Math.floor(p.x+Math.sin(a)*r), z=Math.floor(p.z+Math.cos(a)*r), g=flat(x,z); if(g!=null) S=[x,g,z]; }
  if(!S) return 'no flat place '+JSON.stringify(why);
  const [x,g,z]=S, soil=w.get(x,g-1,z), d=g+${D};
  for(let X=x-26;X<=x+20;X++) for(let Z=z-35;Z<=z+10;Z++){ for(let Y=g-8;Y<g-1;Y++) if(!w.solid(X,Y,Z)) w.set(X,Y,Z,soil); w.set(X,g-1,Z,soil); for(let Y=g;Y<g+${D}+16;Y++) if(w.get(X,Y,Z)) w.set(X,Y,Z,0); }
  for(let X=x-24;X<=x+17;X++) for(let Z=z-4;Z<=z+4;Z++) w.set(X,d-1,Z,soil);
  const car=G.Town.build('car',x-11.5,z+.5,Math.PI/2,{solo:1,seed:7}); if(G.Town.cars.indexOf(car)<0) G.Town.cars.push(car); car.y=d; Object.assign(car,{edge:false,mode:'park',dir:1,v:0,empty:true,still:1}); G.Town.place(car,0);
  const cow=F.make(L.cow,x+6.5,d,z+.5,Math.PI/2,null,true), sheep=F.make(L.sheep,x+13.5,d,z+.5,Math.PI/2,null,true); for(const q of [cow,sheep]){ q.hx=q.x; q.hz=q.z; q.wait=1e9; }
  window._pf={x,g,z,d,car,cow,sheep}; return S.join(' ')+' car len '+car.len })()`.replace(/\n/g, ' ');
// the deck goes from under all three at once, the world runs T s in steps of 1/60 s and is stopped there
const DROP = `(()=>{ const W=G.Walk,p=W.p,w=W.w,F=G.Fauna,B=G.Boom,q=window._pf; if(!q) return 'no place'; if(q.done) return 'kept';
  const {x,g,z,d,car,cow,sheep}=q;
  const was=[car,cow,sheep].map(q=>(d-q.y).toFixed(2)).join(' ');
  for(let X=x-24;X<=x+17;X++) for(let Z=z-4;Z<=z+4;Z++) w.set(X,d-1,Z,0);
  B.pass({x:x+.5,z:z+.5,r:30,cmd:null,held:[]},w);
  const n=Math.round(${T}*60); for(let i=0;i<n;i++){ F.update(1/60,p); B.after(1/60); }
  q.keep={fu:F.update,ba:B.after,nk:G.Nav.keep}; F.update=()=>{}; B.after=()=>{}; G.Nav.keep=()=>{}; q.done=1;
  return ['before',was,'down after ${T} s: car',(d-car.y).toFixed(2),'cow',(d-cow.y).toFixed(2),'sheep',(d-sheep.y).toFixed(2),'the law',(${T}*${T}*G.GRAV/2).toFixed(2),'falls',B.falls.length].join(' ') })()`.replace(/\n/g, ' ');
const AIM = `(()=>{ const p=G.Walk.p,q=window._pf; if(!q) return 'no place'; Object.assign(p,{x:q.x-2.5,z:q.z-29.5,y:q.g+2,vy:0,yaw:0,pitch:.02}); return 'aimed' })()`;
const LAND = `(()=>{ const q=window._pf,F=G.Fauna,B=G.Boom,p=G.Walk.p; if(!q||!q.keep) return 'no place'; F.update=q.keep.fu; B.after=q.keep.ba; G.Nav.keep=q.keep.nk; q.keep=null;
  for(let i=0;i<120;i++){ F.update(1/60,p); B.after(1/60); } return ['down: car',(q.d-q.car.y).toFixed(2),'cow',(q.d-q.cow.y).toFixed(2),'sheep',(q.d-q.sheep.y).toFixed(2)].join(' ') })()`.replace(/\n/g, ' ');
export default {
  start: game(TOWN, 20261139),
  shots: [
    { name: 'fall-together', note: 1, title: 'One fall for every body: a deck went from under a parked car, a cow and a sheep at the same moment, and the world is stopped 0.4 s later. All three are the same 5 cells down. Before, the animals would be 8.8 cells down and the car 3.6: each kind of body fell by a rule of its own', steps: [LOAD, 'wait:8000', SET, AIM, 'wait:5000', LOAD, DROP, AIM, 'wait:6000'] },
    { name: 'fall-landed', note: 1, title: 'The same three a moment later: on the meadow, 12 cells down, on their feet and wheels', steps: [LAND, AIM, 'wait:6000'] },
  ],
};
