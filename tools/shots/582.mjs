// A way of vehicles is crossed, never lived on (Ground.drive, Fauna.kerb, Spawn.life: docs/ARCHITECTURE.md): the strays of a street
// keep to the sidewalks and the gardens, and there are at most two of a kind on legs around.
import { game, TOWN, LOAD, NODRAW, DRAW } from './lib.mjs';
// the world runs by itself for a minute and a half with the watcher over the place (no pictures drawn meanwhile)
const LIVE = `(()=>{ const W=G.Walk,p=W.p; W.night=false; W.dayT=300; G.Wx.setMode(1); if(W.tp) W.act('tp'); p.fly=true; G.Fp.on=false; const x=p.x,y=p.y,z=p.z; for(let i=0;i<20*90;i++){ W.update(1/20); p.x=x; p.y=y; p.z=z; p.vy=0; } return G.Fauna.list.length+' animals' })()`;
// the camera stands on the carriageway nearest to a stray on legs under the open sky (a dog before a cat before the rest) and looks at it across the kerb
const AIM = `(()=>{ const W=G.Walk,p=W.p,F=G.Fauna,D=G.Ground; let b=null,bd=1e9;
  for(const c of F.list){ if(c.own||c.home||c.hd||c.in||(c.mv!=='walk'&&c.mv!=='hop')) continue; let q=null;
    if(D.sky(Math.floor(c.x),Math.floor(c.z))>c.y+2) continue; for(let r=3;r<=44&&!q;r++) for(let k=0;k<16;k++){ const a=k*Math.PI/8,x=c.x+Math.cos(a)*(r+6),z=c.z+Math.sin(a)*(r+6); if(D.drive(c.x+Math.cos(a)*r,c.z+Math.sin(a)*r)&&D.drive(x,z)){ q=[x,z]; break; } }
    const d=q?Math.hypot(c.x-q[0],c.z-q[1])+(c.it.id==='pet_dog'?0:c.it.id==='pet_cat'?30:60):1e9; if(q&&d<bd){ bd=d; b=[c,q]; } }
  if(!b) return 'no stray near a street';
  const [c,q]=b,h=Math.hypot(c.x-q[0],c.z-q[1]); Object.assign(p,{x:q[0],z:q[1],y:c.y+5,vy:0,yaw:Math.atan2(c.x-q[0],c.z-q[1]),pitch:Math.atan2(-5.5,h)});
  return c.it.id+' at '+[c.x,c.z].map(Math.round)+', on a way: '+F.onWay(c.x,c.y,c.z)+'; strays on legs around: '+F.list.filter(k=>!k.own&&!k.home&&!k.hd&&(k.mv==='walk'||k.mv==='hop')).map(k=>k.it.id).sort().join(' ') })()`.replace(/\n/g, ' ');
// the watcher flies to the middle of the nearest city
const CITY = `(()=>{ const W=G.Walk,T=W.w.T,p=W.p; let b=null; for(let r=400;r<=6000;r+=400) for(let a=0;a<16;a++){ const x=p.x+Math.cos(a/16*6.2832)*r,z=p.z+Math.sin(a/16*6.2832)*r,s=G.Settle.at(T,x,z); if(s&&s.kind!=null&&(!b||s.kind>b.kind)) b=s; }
  if(!b) return 'no settlement'; p.fly=true; p.x=b.x; p.z=b.z; p.y=Math.max(T.at(b.x,b.z),T.wl)+14; p.vy=0; return 'kind '+b.kind+' at '+[b.x,b.z].map(Math.round) })()`.replace(/\n/g, ' ');
export default {
  start: game({ ...TOWN, site: ['town'], biome: 'any', town: 1, pets: 1, life: ['pet', 'wild', 'people'] }, 20261129),
  shots: [
    { name: 'stray-by-the-home-street', note: 1, title: '🐕 A stray of the home street keeps to the sidewalk and the gardens: no animal on legs appears, rests or wanders on a carriageway, it only crosses', steps: [NODRAW, LIVE, DRAW, AIM, 'wait:4000', AIM, 'wait:2500'] },
    { name: 'stray-in-the-city', note: 1, title: '🏙️ The same in the middle of a city, where the strays used to spend most of their time on the streets', steps: [CITY, 'wait:20000', LOAD, NODRAW, LIVE, DRAW, AIM, 'wait:6000', AIM, 'wait:2500'] },
  ],
};
