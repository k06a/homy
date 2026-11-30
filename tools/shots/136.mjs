// water life: the fish, sea animals and water birds that the generator settles in lakes, rivers and the sea (src/game/72_aqua.js)
import { game } from './lib.mjs';
// pictures show the animals undisturbed: nobody flees from the camera (calm)
const Q = `(()=>{ G.Quality.lock=6; G.Sea.max=5; G.Aqua.calm=1; return 1 })()`;
// goes to the nearest group of a species (o.pred — a condition on the group g), runs the world until `when` is true
// (c — its members, wl — the water level, A — Aqua) and stops the clock of the water life at that moment
const find = (id, when, o = {}) => `(()=>{ const W=G.Walk,p=W.p,A=G.Aqua; A.hold=0; clearInterval(G._cam); W.night=${o.night ? 'true' : 'false'}; ${o.day != null ? `W.dayT=${o.day};` : ''} p.fly=true;
  let b=null,bd=1e9; for(const lv of [0,1]){ const S=[48,152][lv],R=lv?1500:${o.R || 500}; for(let gz=Math.floor((p.z-R)/S); gz<=(p.z+R)/S; gz++) for(let gx=Math.floor((p.x-R)/S); gx<=(p.x+R)/S; gx++){ const l=A.cell(lv,gx,gz); if(l) for(const g of l) if(g.it.id==='${id}' && (${o.pred || 1})){ const d=Math.hypot(g.cx-p.x,g.cz-p.z); if(d<bd){bd=d;b=g;} } } }
  if(!b) return 'no ${id}'; const put=()=>{ p.x=b.cx; p.z=b.cz; p.y=W.w.T.wl+30; p.vy=0; }; let n=0;
  for(; n<60*${o.max || 90}; n++){ put(); W.update(1/60); const c=b.mem, wl=W.w.T.wl; if(n>90 && c.length && (${when})) break; }
  A.hold=1; G._g=b; return b.it.id+' x'+b.n+' after '+(n/60).toFixed(1)+' s' })()`.replace(/\n\s*/g, ' ');
// the camera hangs beside member k: dist cells away at the angle side from its heading (side 'w': from over the deepest water around), up cells above it
const cam = (dist, up, side = 1.9, k = 0, settle = 30000) => [`(()=>{ const W=G.Walk,p=W.p,c=G._g&&(G._g.mem[${k}]||G._g.mem[0]); if(!c) return 'nobody'; let a=c.yaw+${side === 'w' ? 0 : side}, y=c.y+c.ht/2; if(${side === 'w' ? 1 : 0}){ let bd=-1e9; for(let i=0;i<16;i++){ const q=i/16*6.2832, o=G.Aqua.probe(c.x-Math.sin(q)*${dist}, c.z-Math.cos(q)*${dist}, {}); if(o.d>bd){ bd=o.d; a=q; } } } G._cam=setInterval(()=>{ p.fly=true; p.x=c.x-Math.sin(a)*${dist}; p.z=c.z-Math.cos(a)*${dist}; p.y=y+${up}-8; p.vy=0; p.yaw=a; p.pitch=-Math.atan2(${up},${dist}); },16); return c.it.id+(c.in?' hidden':'')+' y '+(c.y-W.w.T.wl).toFixed(1) })()`, 'wait:' + settle];
const moving = `Math.hypot(c[0].x-A._mx, c[0].z-A._mz)>.03 | ((A._mx=c[0].x), (A._mz=c[0].z), 0)`;
export default {
  scenes: [
    { id: 'lake', start: [...game({ site: ['lake'], biome: 'meadow' }, 42), Q, 'wait:8000'], shots: [
      { name: 'duck-with-ducklings', title: 'A duck leads her ducklings across the lake: each of them swims the same route a moment later', steps: [find('duck', `${moving} && c.length>3 && Math.hypot(c[0].x-c[c.length-1].x, c[0].z-c[c.length-1].z)>5`), ...cam(9, 4, 1.7, 2)] },
      { name: 'duck-upending', title: 'At a stop the duck up-ends to feed, tail in the air', steps: [find('duck', `c[0].pit<-1`), ...cam(6, 2.5, 1.6, 0)] },
      { name: 'heron-in-the-shallows', title: 'A heron stands in the shallows for a long time and strikes at the minnows', steps: [find('heron', `c[0].pit<-.8`), ...cam(7, 8, 'w', 0)] },
      { name: 'perch-school', title: 'A school of perch in clear shallow water, seen from above', steps: [find('perch', `c.length>3 && ${moving} && A.probe(c[0].x,c[0].z,{}).d<3.4 && A.probe(c[1].x,c[1].z,{}).d<3.4`, { max: 300 }), ...cam(1.5, 7, 1.6, 0)] },
      { name: 'otter', title: 'An otter swims with its head above the water and dives now and then', steps: [find('otter', `${moving} && c[0].pit>-.05 && c[0].y>wl-.7`), ...cam(7, 3, 1.8, 0)] },
      { name: 'dragonflies', title: 'Dragonflies dart over the water by day', steps: [find('dragonfly', `1`), ...cam(4, 5, 'w', 0)] },
    ] },
    { id: 'sea', start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q, 'wait:8000'], shots: [
      { name: 'dolphins-leaping', title: 'A pod of dolphins: they travel just under the surface and leap out of the water', steps: [find('dolphin', `c[0].y-wl>1.5 && c[0].pit>.2`, { max: 200 }), ...cam(15, 8, 1.9, 0)] },
      { name: 'whale-blow', title: 'A whale comes up for air and blows', steps: [find('whale', `(c[0].at%48)<.6 && c[0].at>48`, { max: 300 }), ...cam(32, 13, 2.2, 0)] },
      { name: 'shark-fin', title: 'A shark patrols the open sea: only the fin cuts the surface', steps: [find('shark', `${moving}`), ...cam(16, 8, 2.0, 0)] },
      { name: 'seals-ashore', title: 'At midday the seals haul out on the shore to rest', steps: [find('seal', `c[0].y>=wl-.2 && b.rs>.99`, { day: 135, pred: 'g.sh', max: 200 }), ...cam(10, 5, 'w', 0)] },
      { name: 'seals-swimming', title: 'In the water only the heads of the seals show; they dive for fish', steps: [find('seal', `${moving} && c[0].pit>-.05`, { day: 60 }), ...cam(8, 6, 1.9, 0)] },
      { name: 'jellyfish-at-night', title: 'At night the jellyfish rise to the surface and glow', steps: [find('jellyfish', `A.dark>.99 && wl-c[0].y<4`, { day: 420, night: 1, max: 60 }), ...cam(3, 9, 1.6, 0)] },
    ] },
  ],
};
