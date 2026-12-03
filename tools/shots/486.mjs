// v486: no steps on roads in new worlds (gw 77): the height of a wide road runs on across its bends (Span.along), a track that leaves a
// road at a fork follows the road's profile where it lies on it (Span.sib), the snow on a ramp is a shaped block (Land.gen SHSNOW_GW), and
// the markings are lines of pixels (Roads.surf with Roads.px). Seed 20261139 (snow biome): the link road to town; seed 20261129:
// a bend of a wide road and the bridges that rise most, one of asphalt and one of planks, whose decks are ramps (Span.ramp); seed 4242: a track leaves a road at a fork.
import { game, TOWN, LOAD } from './lib.mjs';
// Every picture finds its place in the world as it is generated now (roads move with every generator version, fixed coordinates go stale),
// in fair weather by day.
const PRE = rng => `const W=G.Walk,p=W.p,T=W.w.T,{Roads,Xing,RD_CLS}=G; W.night=false; G.Wx.mode=1; G.Wx.dirty=true; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); T._rn||Roads.init(T); const RL=Roads.list(T,-${rng},-${rng},${rng},${rng},1).filter(R=>!R.rail);
  const wild=(x,z)=>{ const o=[]; G.Settle.over(T,x-160,z-160,x+160,z+160,o); return !o.length };
  const cam=(x,y,z,tx,ty,tz)=>{ Object.assign(p,{x,y,z,vy:0,yaw:Math.atan2(tx-x,tz-z),pitch:Math.atan2(ty-y,Math.hypot(tx-x,tz-z))}); return 1 };`;
// the camera over the deck of the bridge that rises most among the roads of classes c0..c1 within 4000 cells of the home (1: a track, its
// deck is planks; 2 and up: asphalt), at the part frac of its length: back cells behind that point along the road, up cells over the
// deck, side cells to its right, looking ahead along the road
const DECK = (c0, c1, frac, back, up, side) => `(()=>{ ${PRE(4000)}
  let r=null,sp=null,best=0; for(const R of RL) if(R.cls>=${c0}&&R.cls<=${c1}) for(const S of R.sp||[]){ const d=Math.abs(Xing.hy(R,S.i1)-Xing.hy(R,S.i0)); if(S.i1-S.i0>=4&&d>best){ best=d; r=R; sp=S; } }
  if(!r) return 1; const up=Xing.hy(r,sp.i1)>Xing.hy(r,sp.i0)?1:-1, f=sp.i0+(sp.i1-sp.i0)*(up>0?${frac}:1-${frac}), f0=Math.max(0,Math.min(r.n-1.01,f-up*${back}/16));
  const [x,z]=Xing.pt(r,f0),[tx,tz]=Xing.tan(r,f0),[ax,az]=Xing.pt(r,f);
  return cam(x-tz*${side},Xing.hy(r,f0)+${up},z+tx*${side},ax,Xing.hy(r,f)+1,az) })()`;
// the camera up cells over a wide road (3+3 or 2+2 lanes), back cells before the bend that turns and climbs most at once, off bridges
// and out of the snow (which hides the lines), away from towns
const BEND = (back, up) => `(()=>{ ${PRE(6000)}
  let r=null,at=0,best=0; for(const R of RL) if(R.cls===3||R.cls===4) for(let i=2;i<R.n-2;i++){ if(R.br&&(R.br[i-2]||R.br[i-1]||R.br[i]||R.br[i+1])) continue; if(T.biome(R.px[i],R.pz[i])===1||!wild(R.px[i],R.pz[i])) continue;
    const ax=R.px[i]-R.px[i-1],az=R.pz[i]-R.pz[i-1],bx=R.px[i+1]-R.px[i],bz=R.pz[i+1]-R.pz[i],la=Math.hypot(ax,az)||1,lb=Math.hypot(bx,bz)||1;
    const turn=Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz)), sl=Math.abs(R.hy[i+1]-R.hy[i-1])/(la+lb), s=Math.min(turn,.7)*Math.min(sl,.07); if(turn>.12&&turn<1&&s>best){ best=s; r=R; at=i; } }
  if(!r) return 1; const ax=r.px[at]-r.px[at-1],az=r.pz[at]-r.pz[at-1],l=Math.hypot(ax,az)||1,x=r.px[at]-ax/l*${back},z=r.pz[at]-az/l*${back};
  return cam(x,Math.max(r.hy[at],T.at(x,z))+${up},z,r.px[at],r.hy[at],r.pz[at]) })()`;
// the camera over the place where a track leaves a road of asphalt at the shallowest angle on the steepest road: back cells before the
// fork along the road, up cells over it, looking along the track (on dry land, off quays and bridges, away from
// towns: a camera there ends up inside a house)
const FORK = (back, up) => `(()=>{ ${PRE(7000)}
  let o=null,best=0; for(const R of RL) if(R.cls===1&&R.n>3) for(const e of [0,R.n-1]){ const d=e?-1:1,x=R.px[e],z=R.pz[e],ux=R.px[e+d]-x,uz=R.pz[e+d]-z,ul=Math.hypot(ux,uz)||1;
    for(const Q of RL) if(Q.cls>=2&&Q.cls<=4) for(let j=0;j<Q.n-1;j++){ if(Q.br&&(Q.br[j]||Q.br[j+1])) continue; const sx=Q.px[j+1]-Q.px[j],sz=Q.pz[j+1]-Q.pz[j],sl=Math.hypot(sx,sz)||1,t=((x-Q.px[j])*sx+(z-Q.pz[j])*sz)/sl/sl; if(t<0||t>1) continue;
      if(Math.abs((x-Q.px[j])*sz-(z-Q.pz[j])*sx)/sl>RD_CLS[Q.cls].w/2+2) continue; const c=(ux*sx+uz*sz)/ul/sl, g=Math.abs(Q.hy[j+1]-Q.hy[j])/sl, y=Q.hy[j]+(Q.hy[j+1]-Q.hy[j])*t, dry=wild(x,z)&&Math.abs(T.at(x,z)-y)<3&&y>T.wl+3&&!(R.br&&(R.br[e]||R.br[e+d]||R.br[e+2*d])), s=(dry&&Math.abs(c)>.75?1:0)*(g+.01); if(s>best){ best=s; o={x,z,y:Q.hy[j]+(Q.hy[j+1]-Q.hy[j])*t,tx:sx/sl*Math.sign(c),tz:sz/sl*Math.sign(c),R,e,d}; } } }
  if(!o) return 1; const k=Math.min(o.R.n-1,Math.max(0,o.e+o.d*4)),x=o.x-o.tx*${back},z=o.z-o.tz*${back};
  return cam(x,Math.max(o.y,T.at(x,z))+${up},z,o.R.px[k],o.R.hy[k],o.R.pz[k]) })()`;
// the camera on the road from the home to the town where it climbs most, up cells over it, looking back cells ahead along it
const LINK = (back, up) => `(()=>{ ${PRE(2000)}
  let r=null,at=0,best=0; for(const R of Roads.local(T,T._rn)){ if(!R.hy) Roads.prof(T,T._rn,R); if(R.hy) for(let i=1;i<R.n-1;i++){ if(R.br&&(R.br[i-1]||R.br[i])) continue; const g=Math.abs(R.hy[i+1]-R.hy[i-1])/(Math.hypot(R.px[i+1]-R.px[i-1],R.pz[i+1]-R.pz[i-1])||1); if(g>best){ best=g; r=R; at=i; } } }
  if(!r) return 1; const dx=r.px[at+1]-r.px[at-1],dz=r.pz[at+1]-r.pz[at-1],l=Math.hypot(dx,dz)||1,s=r.hy[at+1]>r.hy[at-1]?1:-1,x=r.px[at]-s*dx/l*${back},z=r.pz[at]-s*dz/l*${back};
  return cam(x,Math.max(Xing.hy(r,at)-${back}*best,T.at(x,z))+${up},z,r.px[at]+s*dx/l*${back},r.hy[at]+${back}*best,r.pz[at]+s*dz/l*${back}) })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
export default {
  scenes: [
    { id: 'bend', start: game(TOWN, 20261129), shots: [
      { name: 'deck-stayed', title: 'The deck of a bridge climbs as a smooth slope, its lines are rows of pixels', steps: [DECK(2, 6, .5, 40, 7, 6), ...SETTLE] },
      { name: 'deck-truss', title: 'The plank deck of a track bridge rises without steps too', steps: [DECK(1, 1, .5, 30, 3, 2), ...SETTLE] },
      { name: 'bend-lines', title: 'On a bend the lines are even rows of pixels: one cell wide, the median of one width', steps: [BEND(70, 38), ...SETTLE] },
    ] },
    { id: 'fork', start: game(TOWN, 4242), shots: [
      { name: 'fork', title: 'A track leaves the road at a fork on the level of the road: no step between their asphalts', steps: [FORK(45, 18), ...SETTLE] },
    ] },
    { id: 'snow', start: game({ ...TOWN, biome: 'snow' }, 20261139), shots: [
      { name: 'snow-ramp', title: 'In winter too the road to town is a smooth slope: the snow lies on the ramp', steps: [LINK(50, 9), ...SETTLE] },
    ] },
  ],
};
