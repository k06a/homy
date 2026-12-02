// Tyre prints on bare snow and sand (src/game/79_grass.js, Grass.sv): a snow world (seed 7). On level open snow near the start a van drives
// along one line and a monster truck along another beside it: the van's prints are two cells wide, the monster truck's four (its tread is
// 12 voxels, part meta tw). Then the world clock runs on: snow fills the prints in after GRASS.snow minutes.
import { game } from './lib.mjs';
import G from './grass.mjs';
const LIB = G.start.find(s => s.startsWith('window.groundY'));
const Q = '(()=>{ G.Quality.lock = 5; G.Fp.on = false; G.Law.harm = () => false; G.Walk.night = false; return 1 })()';
// level open ground 40 cells wide and 110 long, 60+ cells from the start; its top made snow where the land left it bare (a snow world
// is mostly snow already: this only evens out rock and earth patches, so both trucks run on snow all the way)
const SPOT = `(()=>{ const L=G.Walk.w, M=G.MAT, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&L.transp[id]!==2) return [M.grass,M.dirt,M.sand,M.stone,M.plain].includes(L.pm[id])?y:-1; } return -1; };
  let B=null; for(let r=60;r<500&&!B;r+=6) for(let a=0;a<16&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/16*6.283)*r), z=Math.floor(s0.z+Math.sin(a/16*6.283)*r), g=gr(x,z); if(g<0) continue; let ok=true;
    for(let k=-30;k<=80&&ok;k+=2) for(let d=-14;d<=26&&ok;d+=2){ const gg=gr(x+d,z+k); if(gg!==g) ok=false; for(let y=gg+1;y<gg+14&&ok;y++){ const id=L.get(x+d,y,z+k); if(id&&!L.plant[id]||L.occAt(x+d,y,z+k)) ok=false; } } if(ok) B={x,z,g}; }
  if(!B) return 'none';
  for(let k=-30;k<=80;k++) for(let d=-14;d<=26;d++){ const x=B.x+d, z=B.z+k; for(let y=B.g+1;y<B.g+14;y++) if(L.get(x,y,z)) L.put(x,y,z,0); if(L.get(x,B.g,z)!==L.B.snow) L.put(x,B.g,z,L.B.snow); }
  for(let cz=(B.z-32)>>4;cz<=(B.z+82)>>4;cz++) for(let cx=(B.x-16)>>4;cx<=(B.x+28)>>4;cx++) for(let q=(B.g-2)>>4;q<=(B.g+15)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
const BUILD = (kind, dx) => `(()=>{ const W=G.Walk; if (W.ride) { HC.v=0; G.Drive.exit(true); G.Drive.end(); } const c=G.Town.build('${kind}', S[0]+${dx}+.5, S[1]-18, 0, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c)<0) G.Town.cars.push(c); c.x=S[0]+${dx}+.5; c.z=S[1]-18; c.y=SY; c.yaw=0; c.mode='park'; c.v=0; G.Town.place(c,0); const p=W.p; if (p.fly) W.act('fly'); Object.assign(p,{x:c.x+3,y:c.y,z:c.z,vy:0,yaw:0,ground:true}); window.HC=c; G.Drive.enter({u:c,n:0,now:1}); G.Drive.end(); p.yaw=0; return c.y; })()`;
const DRIVE = (to, thr) => `(()=>{ const W=G.Walk; W.joy=[0,${thr}]; for(let i=0;i<900&&HC.z<S[1]+${to};i++) W.update(1/60); W.joy=[0,0]; HC.v=0; for(let i=0;i<30;i++) W.update(1/60); G.Grass.fT=1; W.update(1/60); return HC.z.toFixed(1); })()`;
export default {
  scenes: [
    { id: 'prints', start: [...game({ type: 'cottage', floors: 1, site: [], town: 0, biome: 'snow', fence: 0, trees: 0, pets: 0 }, 7), LIB, Q, SPOT, 'wait:3000'], shots: [
      { name: 'snow-prints', title: 'A van and a monster truck drove through snow: the van leaves two prints two cells wide, the monster truck four cells wide', steps: [BUILD('car_van', 0), DRIVE(30, -.6), BUILD('car_monster', 14), DRIVE(40, -.6), 'look(S[0] + 7, SY + 18, S[1] - 26, 0, -.55)', 'wait:20000'] },
      { name: 'snow-prints-above', title: 'The same prints from above', steps: ['look(S[0] + 7, SY + 44, S[1] - 6, 0, -1.2)', 'wait:20000'] },
      { name: 'snow-filled', title: 'Six minutes later by the world clock the snow has filled them in', steps: ['grow(6.02)', 'wait:20000'] },
    ] },
  ],
};
