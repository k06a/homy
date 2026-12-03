// One way into the world, and the level of a way where no block is made yet (src/game/71_spawn.js, Ground.way in src/game/71_ground.js).
// A taxi is called across a road bridge high over what is under it, and the land is withheld from it (Town.loaded says no) until it is
// in the middle of the deck: the answer a phone gives while it makes the land slower than a taxi drives. The taxi is stopped there and
// looked at from beside the bridge. It stands on the deck. Until build 517 a level was asked of the blocks alone, and with none
// made it was the land of the column: the taxi came down to the water under the bridge and stood there when the deck appeared.
import { game, TOWN, LOAD } from './lib.mjs';
const FIND = `(()=>{ const W=G.Walk,T=W.w.T,p=W.p; if(window._bs) return 'kept'; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); const out=[],seen=new Set();
  for(let r=40;r<4000&&out.length<5;r+=12){ const n=Math.round(6.283*r/12); for(let i=0;i<n;i++){ const x=Math.round(p.x+Math.cos(i/n*6.283)*r), z=Math.round(p.z+Math.sin(i/n*6.283)*r), h=T.at(x,z), dk=T.dk;
    if(dk) for(const e of dk) if(e.d<=2&&e.r.cls<5&&!e.r.rail&&e.y-Math.max(h,T.wl)>14){ const R=e.r; let i0=e.i,i1=e.i; while(i0>0&&R.br[i0-1]>=.5) i0--; while(i1<R.n-1&&R.br[i1+1]>=.5) i1++; const k=R.key+':'+i0;
      if(i1-i0<6||i1-i0>20||(i1+3>=R.n&&i0<3)||seen.has(k)) continue; seen.add(k); out.push({x,z,y:e.y,low:Math.max(h,T.wl),r:R,i0,i1,im:(i0+i1)>>1}); } } }
  window._bs=out; window._bk=-1; return out.length+' bridges high over what is under them: '+out.map(b=>[b.x,b.z,(b.y-b.low).toFixed(0)].join(' ')).join('; ') })()`.replace(/\n/g, ' ');
// the next bridge, seen from above (its land is made), unless a taxi stands on one already
const NEXT = `(()=>{ const W=G.Walk,p=W.p; if(window._br&&window._br.c) return 'kept'; const b=window._br=window._bs[++window._bk]; if(!b) return 'no more bridges'; if(!p.fly) W.act('fly'); Object.assign(p,{x:b.x+.5,z:b.z+.5,y:b.y+30,vy:0}); return 'over the bridge at '+[b.x,b.z] })()`;
const NEAR = `until:(()=>{ const b=window._br; return !b||!!b.c||[[0,0],[70,0],[-70,0],[0,70],[0,-70],[140,0],[-140,0],[0,140],[0,-140]].every(([a,c])=>G.Town.loaded(b.x+a,b.z+c)) })()`;
// the player behind that end of the bridge to which the way of a called taxi leads over the bridge (a taxi comes from the nearest town),
// the land withheld, the taxi run till it is in the middle of the deck
const RUN = `(async()=>{ const W=G.Walk,p=W.p,T=W.w.T,X=G.Taxi,N=G.Navi,b=window._br; if(!b) return 'no bridge'; if(b.c) return 'kept'; const r=b.r, ld=G.Town.loaded, nap=()=>new Promise(r=>setTimeout(r,1)); let c=null;
  for(const end of [b.i1+3,b.i0-3]){ if(end<0||end>=r.n) continue; G.Town.loaded=ld; if(X.car) X.drop(); if(p.fly) W.act('fly'); Object.assign(p,{x:r.px[end]+.5,z:r.pz[end]+.5,y:r.hy[end]+2,vy:0}); for(let i=0;i<30;i++) W.update(1/60);
    G.Town.loaded=()=>false; const far=end>b.i1?0:r.n-1; if(!X.call(r.px[far],r.pz[far])) continue;
    for(let i=0;i<1200&&X.car&&!(X.car.lg&&X.car.lg.l);i++){ W.update(1/60); if(i%10===0) await nap(); }
    const L=X.car&&X.car.lg; if(!L||!L.l) continue; let at=-1; for(let s=L.s;s<L.l.L;s+=4){ const a=N.at(L.l,s); if(Math.hypot(a.x-r.px[b.im],a.z-r.pz[b.im])<8){ at=s; break; } }
    if(at>=L.s+(b.i1-b.i0)*8+16){ c=X.car; break; } }
  if(!c){ G.Town.loaded=ld; if(X.car) X.drop(); return 'the way of a taxi does not lead over this bridge'; }
  let low=0,n=0,at=-1;
  for(let i=0;i<5400;i++){ W.update(1/60); c=X.car; if(!c) break; if(c.hid){ if(i%20===0) await nap(); continue; } T.at(c.x,c.z); const e=T.dk&&T.dk.find(e=>e.r===r&&e.d<=r.w-4); if(e){ n++; low=Math.max(low,e.y-c.y); }
    if(Math.hypot(c.x-r.px[b.im],c.z-r.pz[b.im])<10){ at=i; break; } }
  G.Town.loaded=ld; if(at<0||!c){ if(X.car) X.drop(); return 'the taxi did not reach the middle of the bridge'; } b.c=c;
  c.v=0; b.keep=[X.tick,X.drive]; X.tick=()=>{}; X.drive=()=>{};
  T.at(c.x,c.z); const e=T.dk.find(e=>e.r===r); return 'the taxi is in the middle of the bridge after '+at+' frames with no land made: at '+c.y.toFixed(1)+', the deck at '+e.y.toFixed(1)+' (at most '+low.toFixed(1)+' under it on the way, '+n+' frames over the deck); under the bridge '+b.low.toFixed(0) })()`.replace(/\n/g, ' ');
// beside the bridge, a little over its deck: the first eye of a few (either side, nearer and further, along the bridge) that stands in
// the open air and sees the taxi with no block between them
const AIM = `(()=>{ const W=G.Walk,p=W.p,w=W.w,b=window._br; if(!b||!b.c) return 'no bridge'; const c=b.c,r=b.r,i=b.im, dx=r.px[i+1]-r.px[i], dz=r.pz[i+1]-r.pz[i], l=Math.hypot(dx,dz)||1, ux=dx/l, uz=dz/l;
  const air=(x,y,z)=>!w.solid(Math.floor(x),Math.floor(y),Math.floor(z)), tx=c.x, ty=c.y+3, tz=c.z;
  const sees=(ex,ey,ez)=>{ const n=Math.ceil(Math.hypot(tx-ex,ty-ey,tz-ez)); for(let k=0;k<n-8;k++){ const t=k/n; if(!air(ex+(tx-ex)*t,ey+(ty-ey)*t,ez+(tz-ez)*t)) return false; } return true; };
  let e=null; for(const up of [10,16,6,24]) for(const d of [70,54,90,40]) for(const al of [34,-34,0,60,-60]) for(const sd of [1,-1]){ if(e) break; const ex=tx-uz*d*sd+ux*al, ez=tz+ux*d*sd+uz*al, ey=c.y+up; let ok=true; for(let q=-9;q<=2&&ok;q++) ok=air(ex,ey+q,ez)&&air(ex+1,ey+q,ez)&&air(ex,ey+q,ez+1); if(ok&&sees(ex,ey,ez)) e=[ex,ey,ez,up,d]; }
  if(!e) return 'no open place to look at the taxi from';
  if(!p.fly) W.act('fly'); G.Fp.on=false; const h=Math.hypot(tx-e[0],tz-e[2]); Object.assign(p,{x:e[0],z:e[2],y:e[1]-8,vy:0,yaw:Math.atan2(tx-e[0],tz-e[2]),pitch:Math.atan2(ty-4-e[1],h)}); return 'aimed from '+e[4]+' cells beside the bridge, '+e[3]+' over the deck' })()`.replace(/\n/g, ' ');
export default {
  start: game({ ...TOWN, site: ['river'], town: 1 }, 20261139),
  shots: [
    { name: 'taxi-on-bridge', note: 2, title: '🌉 A taxi called across a river is in the middle of a bridge that was not made yet when it drove onto it: it kept the level of its own road and stands on the deck. Before, with no block under its wheels a car took the height of the column, which under a bridge is the river', steps: [LOAD, 'wait:6000', FIND, ...[0, 1, 2, 3, 4].flatMap(() => [NEXT, NEAR, LOAD, 'wait:5000', RUN]), AIM, LOAD, 'wait:9000'] },
  ],
};
