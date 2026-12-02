// v363: the end of the home street's bridge over the river (seed 123) and a van crawling through reeds.
//  - bridge-old / bridge-new: the same seed and options built by the generators of before build 352 (gw 31: the deck 36 cells from the
//    river, the street lowered 44: a strip of bank with reeds across the asphalt) and of now (gw 35), seen from above;
//  - reeds: dense reeds and cattails 8-11 cells tall (the patch is planted on level open ground near the start of a meadow world); a van
//    at a crawl goes through them, they lie down under it, nothing breaks.
import { READY, game } from './lib.mjs';
import G from './grass.mjs';
const LIB = G.start.find(s => s.startsWith('window.groundY'));
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const Q = '(()=>{ G.Quality.lock = 5; G.Fp.on = false; G.Law.harm = () => false; G.Walk.night = false; return 1 })()';
const P = { type: 'cottage', floors: 1, site: ['river'], biome: 'meadow', town: 0, fence: 1, trees: 1, pets: 0, life: [] };
const start = gv => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(123); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:8000', HIDE, LIB, Q];
// the near end of the deck (Terr.brg), the camera over the bank beside it looking along the street at the joint
const END = `(()=>{ const T=G.Walk.w.T; let a=null; for(let x=-600;x<900;x++) if(T.brg(x)){ a=x; break; } window.E=a; return a })()`;
const SHOT = ['look(E - 14, 64 + 22, -52, .62, -.62)', 'wait:20000'];
const REEDS = `(()=>{ const L=G.Walk.w, M=G.MAT, B0=L.B, s0=L.meta.spawn, gr=(x,z)=>{ for(let y=300;y>0;y--){ const id=L.get(x,y,z); if(id&&!L.soft[id]&&L.transp[id]!==2&&[M.grass,M.dirt,M.sand,M.stone].includes(L.pm[id])) return y; } return -1; };
  let B=null; for(let r=80;r<400&&!B;r+=6) for(let a=0;a<12&&!B;a++){ const x=Math.floor(s0.x+Math.cos(a/12*6.283)*r), z=Math.floor(s0.z+Math.sin(a/12*6.283)*r), g=gr(x,z); if(g<0) continue; let ok=true;
    for(let k=-32;k<=44&&ok;k++) for(let d=-8;d<=8&&ok;d++){ const gg=gr(x+d,z+k); if(gg!==g) ok=false; for(let y=gg+1;y<gg+14&&ok;y++){ const id=L.get(x+d,y,z+k); if(id&&!L.plant[id]||L.occAt(x+d,y,z+k)) ok=false; } } if(ok) B={x,z,g}; }
  for(let z=B.z-1;z<B.z+30;z++) for(let x=B.x-14;x<=B.x+14;x++) for(let y=B.g+1;y<B.g+14;y++) L.put(x,y,z,0);
  for(let z=B.z;z<B.z+30;z++) for(let x=B.x-13;x<=B.x+13;x++){ if((x+2*z)%3===0) continue; const hh=8+((x*7+z*13)&3); for(let j=0;j<hh;j++) L.put(x,B.g+1+j,z,B0.reed); if((x+z)&1) L.put(x,B.g+1+hh,z,B0.cat); }
  for(let cz=(B.z-2)>>4;cz<=(B.z+32)>>4;cz++) for(let cx=(B.x-16)>>4;cx<=(B.x+16)>>4;cx++) for(let q=(B.g-2)>>4;q<=(B.g+15)>>4;q++) L.dirty.add(G.ckey(cx,cz)*32+q);
  window.S=[B.x,B.z]; window.SY=B.g+1; return JSON.stringify(B); })()`;
export default {
  scenes: [
    { id: 'bridge-old', w: 1280, h: 720, dpr: 1, start: [...start({ gh: 7, gl: 6, gw: 31 }), END], shots: [
      { name: 'bridge-old', title: 'Before (worlds made before build 352): between the end of the bridge deck and the asphalt a strip of river bank with reeds a car could not pass', steps: SHOT },
    ] },
    { id: 'bridge-new', w: 1280, h: 720, dpr: 1, start: [...start({ gh: 9, gl: 6, gw: 37 }), END], shots: [
      { name: 'bridge-new', title: 'Now: the deck reaches as far as the street dips towards the river, the asphalt runs on without a seam', steps: SHOT },
    ] },
    { id: 'reeds', start: [...game({ type: 'cottage', floors: 1, site: [], town: 0, biome: 'meadow', fence: 0, trees: 0, pets: 0 }, 7), LIB, Q, REEDS, 'wait:3000'], shots: [
      { name: 'reeds-in', title: 'A van crawled through reeds and cattails taller than itself: no wall, they lay down under it and it drove on', steps: ['car(S[0] + .5, S[1] - 16)', 'go(420, -.3)', 'go(60, 0)', 'look(S[0] - 12, SY + 14, S[1] - 6, .9, -.5)', 'wait:20000'] },
      { name: 'reeds-after', title: 'Its way from above: two ruts and a pressed strip through the reeds, nothing broken', steps: ['go(400, -.6)', 'go(60, 0)', 'look(S[0] + .5, SY + 40, S[1] - 6, 0, -1.1)', 'wait:20000'] },
    ] },
  ],
};
