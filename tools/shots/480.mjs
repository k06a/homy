// Plants lean away from a walker as whole stems, and feet leave a trail that grows back (src/game/79_grass.js, VS_MAIN in 20_gl.js):
//  - field: a meadow world (seed 1): the densest level patch of tall plants within 220 cells of the start is found by the recipe itself
//    (findTall), the player walks 30 cells through it;
//  - crops: sunflowers six cells tall planted on level ground (as tools/shots/fields.mjs): each stalk tilts about its foot as one piece;
//  - snow: footprints across fresh snow.
import { game } from './lib.mjs';
const LIB = `window.groundY = (x, z) => { const L = G.Walk.w, M = G.MAT; for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone, M.plain].includes(L.pm[id])) return y + 1; } return 0; };
window.plants = (x, z) => { const L = G.Walk.w, y0 = groundY(x, z); let n = 0; for (let y = y0; y < y0 + 6; y++) { const id = L.get(x, y, z); if (L.plant[id]) n++; else break; } for (let y = y0 + n; y < y0 + 14; y++) if (L.get(x, y, z)) return -9; return n; };
window.findTall = R => { const s = G.Walk.w.meta.spawn; let best = null, bn = -1; for (let gz = -R; gz <= R; gz += 4) for (let gx = -R; gx <= R; gx += 4) { if (Math.abs(gx) < 50 && Math.abs(gz) < 50) continue; const x = Math.floor(s.x + gx), z0 = Math.floor(s.z + gz); let n = 0, q = null, ok = true; for (let k = -4; k < 34 && ok; k++) for (let d = -5; d <= 5 && ok; d++) { const g = groundY(x + d, z0 + k); if (q != null && Math.abs(g - q) > 1) ok = false; if (!d) q = g; const pl = plants(x + d, z0 + k); if (pl < 0) ok = false; n += Math.min(3, pl); } if (ok && n > bn) { bn = n; best = [x, z0]; } } window.S = best; window.SY = groundY(best[0], best[1]); return JSON.stringify([best, bn]); };
window.grow = k => { G.Life.T += G.GRASS.grow * k; G.Grass.gT = 1; G.Walk.update(1 / 60); return G.Grass.cells.size; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 5; G.Fp.on = false; G.Law.harm = () => false; G.Walk.night = false; G.Wx.setMode(1); return 1 })()';
// the player on foot at (x, z), third person, walks n frames along +z; the trail is written at once
const WALK = (x, z, n) => `(()=>{ const W=G.Walk,p=W.p; if(p.fly) W.act('fly'); Object.assign(p,{x:${x},z:${z},vy:0,yaw:0,pitch:-.42}); p.y=groundY(Math.floor(p.x),Math.floor(p.z)); if(!W.tp) W.act('tp'); W.joy=[0,-1]; for(let i=0;i<${n};i++) W.update(1/60); W.joy=[0,0]; G.Grass.fT=1; W.update(1/60); window.PP=[p.x,p.y,p.z]; return [p.x.toFixed(1),p.z.toFixed(1),G.Grass.cells.size].join(' ') })()`;
// the third person camera swung round the standing player
const TURN = (yaw, pitch) => `(()=>{ const p=G.Walk.p; p.yaw=${yaw}; p.pitch=${pitch}; return 1 })()`;
// a free camera (the player flies off: nobody stands in the plants any more)
const LOOK = (x, y, z, yaw, pitch) => `(()=>{ const W=G.Walk,p=W.p; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); Object.assign(p,{x:${x},y:${y},z:${z},vy:0,yaw:${yaw},pitch:${pitch}}); return 1 })()`;
const MEADOW = { type: 'cottage', floors: 1, site: [], town: 0, biome: 'meadow', fence: 0, trees: 0, pets: 0 };
const PATCH = `(()=>{ const L=G.Walk.w, M=G.MAT, FF=L.ffx(), B0=L.B, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&L.transp[id]!==2&&[M.grass,M.dirt,M.sand,M.stone].includes(L.pm[id])) return y; } return -1; };
  let B=null; for(let r=120;r<400&&!B;r+=6) for(let a=0;a<12&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/12*6.283)*r), z=Math.floor(s0.z+Math.sin(a/12*6.283)*r), g=gr(x,z); if(g<0) continue; let ok=true;
    for(let k=-12;k<=34&&ok;k++) for(let d=-16;d<=16&&ok;d++){ const gg=gr(x+d,z+k); if(gg!==g) ok=false; for(let y=gg+1;y<gg+14&&ok;y++){ const id=L.get(x+d,y,z+k); if(id&&!L.plant[id]||L.occAt(x+d,y,z+k)) ok=false; } } if(ok) B={x,z,g}; }
  for(let z=B.z-1;z<B.z+30;z++) for(let x=B.x-14;x<=B.x+14;x++) for(let y=B.g+1;y<B.g+12;y++) L.put(x,y,z,0);
  for(let z=B.z;z<B.z+30;z++) for(let x=B.x-13;x<=B.x+13;x++){ if(x%3||(z+(x&1))%3) continue; const hh=5+(x+z&1), h=B.g+1; for(let j=0;j<hh;j++) L.put(x,h+j,z,B0.stem); L.put(x,h+hh,z,FF.sun); L.put(x+1,h+2+(z&1),z,B0.tuft); if(Math.abs(Math.sin(x*12.9898+z*78.233))<.5) L.put(x,h+hh,z-1,FF.sunc); }
  for(let cz=(B.z-2)>>4;cz<=(B.z+32)>>4;cz++) for(let cx=(B.x-16)>>4;cx<=(B.x+16)>>4;cx++) for(let q=(B.g-2)>>4;q<=(B.g+14)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
// level open snow 60+ cells from the start
const SNOW = `(()=>{ const L=G.Walk.w, s0=L.meta.spawn; let B=null; for(let r=60;r<400&&!B;r+=6) for(let a=0;a<12&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/12*6.283)*r), z=Math.floor(s0.z+Math.sin(a/12*6.283)*r), g=groundY(x,z); let ok=L.get(x,g-1,z)===L.B.snow; for(let k=-4;k<=40&&ok;k++) for(let d=-8;d<=8&&ok;d++){ const gg=groundY(x+d,z+k); if(gg!==g||L.get(x+d,gg-1,z+k)!==L.B.snow||L.get(x+d,gg,z+k)) ok=false; } if(ok) B=[x,z]; } window.S=B; window.SY=B&&groundY(B[0],B[1]); return JSON.stringify(B); })()`;
export default {
  scenes: [
    { id: 'field', start: [...game(MEADOW, 1), LIB, Q, 'findTall(220)', 'wait:3000'], shots: [
      { name: 'bend-field', note: 1, title: 'Walking through a field: every stem near the legs leans away as a whole, its cubes stay cubes', steps: [WALK('S[0] + .5', 'S[1] + .5', 150), TURN(2.5, -.45), 'wait:20000'] },
      { name: 'trail', note: 2, title: 'The trail the walk left: the plants under the feet lie flat and the ground shows trodden', steps: [LOOK('S[0] + 3.5', 'SY + 12', 'S[1] - 7', '-.2', '-.6'), 'wait:25000'] },
      { name: 'trail-regrow', note: 3, title: 'One minute later by the world clock: one cell is back along the whole trail', steps: ['grow(1.01)', 'wait:20000'] },
      { name: 'trail-gone', note: 3, title: 'A few minutes later the field is exactly as the generator made it', steps: ['grow(13)', 'wait:20000'] },
    ] },
    { id: 'crops', start: [...game(MEADOW, 7), LIB, Q, PATCH, 'wait:3000'], shots: [
      { name: 'bend-sunflowers', note: 1, title: 'Sunflowers six cells tall: each stalk tilts about its foot away from the walker, head and leaves with it', steps: [WALK('S[0] + 1.5', 'S[1] - 3', 70), TURN(1.9, -.25), 'wait:25000'] },
      { name: 'sunflowers-trail', note: 2, title: 'Behind the walker the trampled stalks lie down; they grow back a cell a minute', steps: [WALK('PP[0]', 'PP[2]', 90), TURN(3.3, -.5), 'wait:25000'] },
    ] },
    { id: 'snow', start: [...game({ ...MEADOW, biome: 'snow' }, 7), LIB, Q, SNOW, 'wait:3000'], shots: [
      { name: 'snow-footprints', note: 2, title: 'Footprints across fresh snow; the snow fills them in six minutes', steps: [WALK('S[0] + .5', 'S[1] + .5', 160), TURN(2.6, -.5), 'wait:25000'] },
    ] },
  ],
};
