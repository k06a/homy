// v143: people climb and jump where they cannot walk: the fire crew makes its way to the fire through the forest
import { game, TOWN } from './lib.mjs';
const PRE = `const W=G.Walk,p=W.p,T=G.Town,F=G.Fire,w=W.w,f=F.list[0],k=f&&F.park(f);`;
// the camera stays where it is while the world runs (at most n frames, until the condition holds)
const run = (n, until = '0') => `(()=>{${PRE} const x=p.x,y=p.y,z=p.z; let i=0; for(;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0; if(${until}) break} return i})()`;
export default {
  // a tree in the forest next to the town is set on fire and the brigade is called; a fallen trunk (3 blocks high, built for the picture)
  // lies across the way from the engine to the fire, too long to walk round
  start: [...game({ ...TOWN, site: ['town', 'forest'] }, 20261129, true), `(()=>{const W=G.Walk,p=W.p,F=G.Fire,w=W.w; W.night=false; F.tap({x:-136,z:-537}); const f=F.list[0]; for(let i=0;i<30;i++) W.update(1/30); F.call('fire',f.ev,{name:'Anna'}); const k=F.park(f);
    p.fly=true; p.x=k.x-k.ux*8+k.uz*16; p.z=k.z-k.uz*8-k.ux*16; p.y=f.y+12; p.vy=0; p.yaw=Math.atan2(k.x-k.ux*12-p.x,k.z-k.uz*12-p.z); p.pitch=-.45; return F.list.length})()`, 'wait:9000',
    `(()=>{${PRE} const bark=w.B.bark, seen=new Set(); let n=0;
      for(let s=23;s<=24.51;s+=.5) for(let a=-34;a<=34;a+=.5){ const X=Math.floor(k.x-k.ux*s+k.uz*a), Z=Math.floor(k.z-k.uz*s-k.ux*a), q=X+'_'+Z; if(seen.has(q)) continue; seen.add(q); const g=G.Ground.at(X+.5,Z+.5,Math.floor(w.T.at(X,Z))+1); if(g==null) continue; for(let y=g;y<g+3;y++) w.set(X,y,Z,bark); n++; }
      const e=T.cars.find(c=>c.call); return n+' '+bark+' len '+(e&&e.len)+' wid '+(e&&e.wid)})()`, 'wait:6000', 'G.Quality.lock=8; 1'],
  shots: [
    { name: 'firefighters-jump-the-trunk', title: 'A fallen trunk three blocks high lies across the way to the fire: the firefighters jump onto it instead of standing in front of it', steps: [
      run(900, `f.a>f.cA+1&&(f.crew||[]).some(c=>c.hop>.16&&c.hop<.26&&(k.x-c.x)*k.ux+(k.z-c.z)*k.uz>20&&(window.J=c))`),
      `(()=>{${PRE} const c=window.J||f.crew[0]; const sd=(c.x-k.x)*k.uz-(c.z-k.z)*k.ux<0?-10:10; p.x=c.x+k.ux*3+k.uz*sd; p.z=c.z+k.uz*3-k.ux*sd; p.y=c.y+5; p.yaw=Math.atan2(c.x-p.x,c.z-p.z); p.pitch=-.3; return [c.hop,c.jy,c.y].join(' ')})()`, 'wait:25000'] },
    { name: 'firefighters-at-the-fire', title: 'Both are over the trunk and stand at the burning tree; when the fire is out they climb back the same way to the engine', steps: [
      `(()=>{${PRE} p.x=k.x-k.ux*40+k.uz*22; p.z=k.z-k.uz*40-k.ux*22; p.y=f.y+14; p.yaw=Math.atan2(k.x-k.ux*22-p.x,k.z-k.uz*22-p.z); p.pitch=-.45; return 1})()`,
      run(300, `f.crew.every(c=>c.at===1)`), run(20), 'wait:25000'] },
  ],
};
