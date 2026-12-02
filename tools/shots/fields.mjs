// Wheels in the crop and in the mushroom forest, and the grass at the legs (src/game/79_grass.js), three worlds:
//  - grass: a phone screen, walking through tall dry grass: each stem bends away from the legs about its own root;
//  - crops: a van drives through sunflowers (a patch planted the way the fields grow them, 32_land.js crop 3, on level open ground near the
//    start of a meadow world): ruts down to the ground, the stalks under the body pressed down to one cell, and a minute later one cell back;
//  - shroom: a car runs into a small mushroom (it falls and grows back) and into a mushroom tree (it breaks for good).
import { game } from './lib.mjs';
import G from './grass.mjs';
const LIB = G.start.find(s => s.startsWith('window.groundY'));
const Q = '(()=>{ G.Quality.lock = 5; G.Fp.on = false; G.Law.harm = () => false; G.Walk.night = false; return 1 })()';
const DENSE = `(()=>{ const s=G.Walk.w.meta.spawn; let b=null,bn=-1; for(let gz=-150;gz<=150;gz+=5) for(let gx=-150;gx<=150;gx+=5){ const x=Math.floor(s.x+gx), z=Math.floor(s.z+gz); let n=0; for(let a=-4;a<=4;a+=2) for(let c=-2;c<=14;c+=2) { const q=plants(x+a,z+c); if(q<0){n-=50} else n+=Math.min(3,q);} if(n>bn){bn=n;b=[x,z];} } window.D=b; return JSON.stringify(b.concat(bn)); })()`;
const STEP = n => `(()=>{const W=G.Walk; W.joy=[0,-1]; for(let i=0;i<${n};i++) W.update(1/60); W.joy=[0,0]; return G.Walk.p.z.toFixed(2)})()`;
// the patch: level open ground 80+ cells from the start, the way of the van and 40 cells after it clear; then the land data is written
// and its chunks drawn again
const PATCH = `(()=>{ const L=G.Walk.w, M=G.MAT, FF=L.ffx(), B0=L.B, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&L.transp[id]!==2&&[M.grass,M.dirt,M.sand,M.stone].includes(L.pm[id])) return y; } return -1; };
  let B=null; for(let r=80;r<400&&!B;r+=6) for(let a=0;a<12&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/12*6.283)*r), z=Math.floor(s0.z+Math.sin(a/12*6.283)*r), g=gr(x,z); if(g<0) continue; let ok=true;
    for(let k=-32;k<=44&&ok;k++) for(let d=-8;d<=8&&ok;d++){ const gg=gr(x+d,z+k); if(gg!==g) ok=false; for(let y=gg+1;y<gg+14&&ok;y++){ const id=L.get(x+d,y,z+k); if(id&&!L.plant[id]||L.occAt(x+d,y,z+k)) ok=false; } } if(ok) B={x,z,g}; }
  for(let z=B.z-1;z<B.z+30;z++) for(let x=B.x-14;x<=B.x+14;x++) for(let y=B.g+1;y<B.g+12;y++) L.put(x,y,z,0);
  for(let z=B.z;z<B.z+30;z++) for(let x=B.x-13;x<=B.x+13;x++){ if(x%3||(z+(x&1))%3) continue; const hh=5+(x+z&1), h=B.g+1; for(let j=0;j<hh;j++) L.put(x,h+j,z,B0.stem); L.put(x,h+hh,z,FF.sun); L.put(x+1,h+2+(z&1),z,B0.tuft); if(Math.abs(Math.sin(x*12.9898+z*78.233))<.5) L.put(x,h+hh,z-1,FF.sunc); }
  for(let cz=(B.z-2)>>4;cz<=(B.z+32)>>4;cz++) for(let cx=(B.x-16)>>4;cx<=(B.x+16)>>4;cx++) for(let q=(B.g-2)>>4;q<=(B.g+14)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
const VAN = `(()=>{ const c=HC, s=Math.sin(c.yaw); return 1 })()`;
// a small mushroom with an open way to it, and a mushroom tree with level land before it (the way to it is cleared in the land data)
const SHROOM = `(()=>{ const L=G.Walk.w, M=G.MAT, Gr=G.Grass, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&!L.shroom[id]&&L.transp[id]!==2&&[M.grass,M.dirt,M.sand,M.stone].includes(L.pm[id])) return y; } return -1; }, hard=(x,y,z)=>{ L.veh=1; const s=L.solid(x,y,z); L.veh=0; return s; };
  let T=null; for(let gz=-160;gz<=160&&!T;gz+=2) for(let gx=-160;gx<=160&&!T;gx+=2){ const x=Math.floor(s0.x+gx), z=Math.floor(s0.z+gz), g=gr(x,z); if(g<0) continue;
    for(let y=g+1;y<=g+3;y++){ if(L.shroom[L.get(x,y,z)]!==1) continue; const m=Gr.comp(L,x,y,z); if(!m||m.cells.length<8) continue; let ok=true;
      for(let k=-32;k<=18&&ok;k++) for(let d=-6;d<=6&&ok;d++){ const gg=gr(x+d,z+k); if(gg<0||Math.abs(gg-g)>1) ok=false; for(let Y=gg+1;Y<gg+7&&ok;Y++) if(hard(x+d,Y,z+k)) ok=false; }
      if(ok){ T={x,z,g}; break; } } }
  window.S=[T.x,T.z]; window.SY=T.g+1; return JSON.stringify(T); })()`;
const TREE = `(()=>{ const L=G.Walk.w, M=G.MAT, Gr=G.Grass, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&!L.shroom[id]&&L.transp[id]!==2&&[M.grass,M.dirt,M.sand,M.stone].includes(L.pm[id])) return y; } return -1; };
  let B=null; for(let gz=-320;gz<=320;gz+=3) for(let gx=-320;gx<=320&&gz<1e9;gx+=3){ const x=Math.floor(s0.x+gx), z=Math.floor(s0.z+gz), g=gr(x,z); if(g<0) continue; let h=0; while(h<12&&L.shroom[L.get(x,g+1+h,z)]===1) h++; if(h<6||Gr.comp(L,x,g+1,z)) continue;
    let dm=0; for(let k=-36;k<=-4&&dm<9;k++) for(let d=-6;d<=6&&dm<9;d++){ const gg=gr(x+d,z+k); dm=Math.max(dm,gg<0?9:Math.abs(gg-g)); } if(!B||dm<B.dm) B={x,z,g,dm}; if(dm<=1) gz=1e9; }
  for(let k=-36;k<=-4;k++) for(let d=-6;d<=6;d++){ const gg=gr(B.x+d,B.z+k); for(let Y=gg+1;Y<gg+14;Y++) L.put(B.x+d,Y,B.z+k,0); }
  for(let cz=(B.z-38)>>4;cz<=(B.z-2)>>4;cz++) for(let cx=(B.x-8)>>4;cx<=(B.x+8)>>4;cx++) for(let q=(B.g-2)>>4;q<=(B.g+15)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
const BUILD = kind => `(()=>{ const W=G.Walk; if (W.ride) { HC.v=0; G.Drive.exit(true); G.Drive.end(); } const c=G.Town.build('${kind}', S[0]+.5, S[1]-18, 0, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c)<0) G.Town.cars.push(c); c.y=SY; c.mode='park'; c.v=0; G.Town.place(c,0); const p=W.p; if (p.fly) W.act('fly'); Object.assign(p,{x:c.x+3,y:c.y,z:c.z,vy:0,yaw:0,ground:true}); window.HC=c; G.Drive.enter({u:c,n:0,now:1}); G.Drive.end(); p.yaw=0; return c.y; })()`;
const DRIVE = (to, thr) => `(()=>{ const W=G.Walk; W.joy=[0,${thr}]; for(let i=0;i<600&&HC.z<S[1]+${to};i++) W.update(1/60); W.joy=[0,0]; HC.v=0; for(let i=0;i<30;i++) W.update(1/60); G.Grass.fT=1; W.update(1/60); return HC.z.toFixed(1); })()`;
export default {
  scenes: [
    { id: 'grass', w: 400, h: 760, dpr: 1, start: [...G.start, DENSE], shots: [
      { name: 'grass-legs', title: 'Walking through tall grass on a phone: each stem bends away from the legs about its own root', steps: ['walk(D[0] + .5, D[1], 8)', STEP(9), 'wait:15000'] },
    ] },
    { id: 'crops', start: [...game({ type: 'cottage', floors: 1, site: [], town: 0, biome: 'meadow', fence: 0, trees: 0, pets: 0 }, 7), LIB, Q, PATCH, 'wait:3000'], shots: [
      { name: 'crop-ruts', title: 'A van drove through sunflowers: two ruts down to the ground, the stalks under its body pressed down to one cell', steps: [BUILD('car_van'), DRIVE(34, -.6), 'look(S[0] - 4, SY + 16, S[1] - 8, .12, -.5)', 'wait:25000'] },
      { name: 'crop-regrow', title: 'Two minutes later by the world clock: two cells of every stalk stand again', steps: ['grow(2.01)', 'wait:20000'] },
    ] },
    { id: 'shroom', start: [...game({ type: 'cottage', floors: 1, site: [], town: 0, biome: 'mushroom', fence: 0, trees: 0, pets: 0 }, 7), LIB, Q, SHROOM, 'wait:3000'], shots: [
      { name: 'shroom-before', title: 'A small mushroom in the way of a car', steps: [BUILD('car'), 'look(S[0] + 9, SY + 6, S[1] - 6, -2.2, -.3)', 'wait:20000'] },
      { name: 'shroom-knocked', title: 'The car went through: the whole mushroom fell, nothing broke for good', steps: [`(()=>{ const W=G.Walk; W.p.fly=false; return 1 })()`, BUILD('car'), DRIVE(16, -.6), 'look(S[0] + 9, SY + 6, S[1] - 6, -2.2, -.3)', 'wait:20000'] },
      { name: 'shroom-regrow', title: 'Two minutes later by the world clock it is two cells high again, from the stem up; in a few minutes it is whole', steps: ['grow(2.01)', 'wait:20000'] },
      { name: 'shroom-tree', title: 'A mushroom tree is no small mushroom: the car breaks into it, and that never grows back', steps: [TREE, BUILD('car'), DRIVE(-2, -1), 'grow(12)', 'look(S[0] - 10, SY + 8, S[1] - 16, .55, -.25)', 'wait:25000'] },
    ] },
  ],
};
