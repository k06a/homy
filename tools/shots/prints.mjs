// Tyre prints on bare snow and sand (src/game/79_grass.js, Grass.sv): a snow world (seed 7). On level open snow near the start a monster
// truck drives along +z: its prints are four cells wide (veh.tw; tools/snow.test.mjs checks a van's two).
// Then the world clock runs on: snow fills the prints in after GRASS.snow minutes. Then a meadow world: a van stops in the middle of a
// sunflower field and the whole outline of its body has pressed the crop down (tools/crops.test.mjs counts it).
import { game } from './lib.mjs';
import G from './grass.mjs';
const LIB = G.start.find(s => s.startsWith('window.groundY'));
const Q = '(()=>{ G.Quality.lock = 5; G.Fp.on = false; G.Law.harm = () => false; G.Walk.night = false; return 1 })()';
// ground within three cells of level over 40 cells across and 110 along +z, by the terrain's heights (Terr.at: no water, no street, no
// lot), 60+ cells from the start; made a level clearing of snow there (the bumps cut, the dips filled, pines and drifts taken away: a snow
// world is hilly and wooded, and a step of more than a cell stops a car)
const SPOT = `(()=>{ const L=G.Walk.w, T=L.T, s0=L.meta.spawn;
  let B=null; for(let r=60;r<500&&!B;r+=6) for(let a=0;a<16&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/16*6.283)*r), z=Math.floor(s0.z+Math.sin(a/16*6.283)*r); if(z-30<30&&z+80>-100) continue; const g=Math.floor(T.at(x,z)); let ok=true;
    for(let k=-30;k<=80&&ok;k+=3) for(let d=-14;d<=26&&ok;d+=3){ const h=Math.floor(T.at(x+d,z+k)); if(Math.abs(h-g)>3||h<64||T.flat>0||T.pool) ok=false; } if(ok) B={x,z,g}; }
  if(!B) return 'none';
  for(let k=-30;k<=80;k++) for(let d=-14;d<=26;d++){ const x=B.x+d, z=B.z+k; for(let y=B.g+1;y<B.g+40;y++) if(L.get(x,y,z)) L.put(x,y,z,0); for(let y=B.g-5;y<=B.g;y++) if(L.get(x,y,z)!==L.B.snow) L.put(x,y,z,L.B.snow); }
  for(let cz=(B.z-32)>>4;cz<=(B.z+82)>>4;cz++) for(let cx=(B.x-16)>>4;cx<=(B.x+28)>>4;cx++) for(let q=(B.g-6)>>4;q<=(B.g+40)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
const BUILD = (kind, dx) => `(()=>{ const W=G.Walk; if (W.ride) { HC.v=0; G.Drive.exit(true); G.Drive.end(); } const c=G.Town.build('${kind}', S[0]+${dx}+.5, S[1]-18, 0, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c)<0) G.Town.cars.push(c); c.x=S[0]+${dx}+.5; c.z=S[1]-18; c.y=SY; c.yaw=0; c.mode='park'; c.v=0; G.Town.place(c,0); const p=W.p; if (p.fly) W.act('fly'); Object.assign(p,{x:c.x+3,y:c.y,z:c.z,vy:0,yaw:0,ground:true}); window.HC=c; G.Drive.enter({u:c,n:0,now:1}); G.Drive.end(); p.yaw=0; return c.y; })()`;
const DRIVE = (to, thr) => `(()=>{ const W=G.Walk; W.joy=[0,${thr}]; for(let i=0;i<900&&HC.z<S[1]+${to};i++) W.update(1/60); W.joy=[0,0]; HC.v=0; for(let i=0;i<30;i++) W.update(1/60); G.Grass.fT=1; W.update(1/60); return HC.z.toFixed(1); })()`;
// a sunflower patch 60 cells long the way the fields grow them (as in fields.mjs, 32_land.js crop 3), so that a whole van stops inside it
const FIELD = `(()=>{ const L=G.Walk.w, M=G.MAT, FF=L.ffx(), B0=L.B, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&L.transp[id]!==2&&[M.grass,M.dirt,M.sand,M.stone].includes(L.pm[id])) return y; } return -1; };
  let B=null; for(let r=80;r<400&&!B;r+=6) for(let a=0;a<12&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/12*6.283)*r), z=Math.floor(s0.z+Math.sin(a/12*6.283)*r), g=gr(x,z); if(g<0) continue; let ok=true;
    for(let k=-32;k<=74&&ok;k++) for(let d=-8;d<=8&&ok;d++){ const gg=gr(x+d,z+k); if(gg!==g) ok=false; for(let y=gg+1;y<gg+14&&ok;y++){ const id=L.get(x+d,y,z+k); if(id&&!L.plant[id]||L.occAt(x+d,y,z+k)) ok=false; } } if(ok) B={x,z,g}; }
  for(let z=B.z-1;z<B.z+60;z++) for(let x=B.x-14;x<=B.x+14;x++) for(let y=B.g+1;y<B.g+12;y++) L.put(x,y,z,0);
  for(let z=B.z;z<B.z+60;z++) for(let x=B.x-13;x<=B.x+13;x++){ if(x%3||(z+(x&1))%3) continue; const hh=5+(x+z&1), h=B.g+1; for(let j=0;j<hh;j++) L.put(x,h+j,z,B0.stem); L.put(x,h+hh,z,FF.sun); L.put(x+1,h+2+(z&1),z,B0.tuft); if(Math.abs(Math.sin(x*12.9898+z*78.233))<.5) L.put(x,h+hh,z-1,FF.sunc); }
  for(let cz=(B.z-2)>>4;cz<=(B.z+62)>>4;cz++) for(let cx=(B.x-16)>>4;cx<=(B.x+16)>>4;cx++) for(let q=(B.g-2)>>4;q<=(B.g+14)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
const STOP = `(()=>{ const W=G.Walk; W.joy=[0,-.6]; for(let i=0;i<900&&HC.z<S[1]+42;i++) W.update(1/60); W.joy=[0,0]; HC.v=0; for(let i=0;i<40;i++) W.update(1/60); G.Grass.fT=1; W.update(1/60); return HC.z.toFixed(1); })()`;
export default {
  scenes: [
    { id: 'prints', start: [...game({ type: 'cottage', floors: 1, site: [], town: 0, biome: 'snow', fence: 0, trees: 0, pets: 0 }, 7), LIB, Q, SPOT, 'wait:3000'], shots: [
      { name: 'snow-prints', title: 'A monster truck drove through snow: its prints are four cells wide (a car leaves two cells wide)', steps: [BUILD('car_monster', 7), DRIVE(40, -.6), 'look(S[0] + 7, SY + 18, S[1] - 26, 0, -.55)', 'wait:20000'] },
      { name: 'snow-prints-above', title: 'The same prints from above', steps: ['look(S[0] + 7, SY + 44, S[1] - 6, 0, -1.2)', 'wait:20000'] },
      { name: 'snow-filled', title: 'Six minutes later by the world clock the snow has filled them in', steps: ['grow(6.02)', 'wait:20000'] },
    ] },
    { id: 'field', start: [...game({ type: 'cottage', floors: 1, site: [], town: 0, biome: 'meadow', fence: 0, trees: 0, pets: 0 }, 7), LIB, Q, FIELD, 'wait:3000'], shots: [
      { name: 'field-van', title: 'A van stopped in the middle of a sunflower field: the whole outline of its body pressed the stalks down, none stands up through the bonnet', steps: [BUILD('car_van', 0), STOP, 'look(S[0] + .5, SY + 10, HC.z + 17, Math.PI, -.55)', 'wait:25000'] },
    ] },
  ],
};
