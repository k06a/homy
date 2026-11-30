// plants that glow at night: a glade in the forest, the mushroom forest, the swamp and the reeds of a tropical shore
import { game } from './lib.mjs';
// go(i, d, up, pitch): fly to the i-th richest column of glowing plants (material 24) and look at it from d cells to the north
const FIND = `window.go=(i,d,up,pt)=>{const W=G.Walk,w=W.w,p=W.p,L=[];for(const c of w.cols.values()){let n=0,sy=0;if(!c.ch)continue;for(let cy=0;cy<c.ch.length;cy++){const a=c.ch[cy];if(typeof a==='number')continue;for(let j=0;j<4096;j++)if(w.pm[a[j]]===24){n++;sy+=cy*16+(j>>8)}}if(n)L.push({x:c.cx*16+8,z:c.cz*16+8,y:sy/n,n})}L.sort((a,b)=>b.n-a.n);const q=L[i]||L[0];if(!q)return 1;p.fly=true;p.x=q.x;p.z=q.z-(d||14);p.y=q.y+(up||6);p.yaw=Math.PI;p.pitch=pt==null?-.35:pt;p.vy=0;return 1};1`;
const P = { floors: 1, beds: 2, baths: 1, area: 1, extras: ['furnish'], lot: 2, water: [], outs: [], yard: [], trees: 2, fence: 1, roof: 'any', style: 'any', town: 0, life: ['wild'], type: 'cottage' };
const NIGHT = 'G.Walk.night=true; 1', DAY = 'G.Walk.night=false; 1';
const scene = (id, biome, site, seed, title, far) => ({ id, w: 1180, h: 820, dpr: 2, start: [...game({ ...P, biome, site }, seed), '(()=>{ G.Quality.lock=6; return 1 })()', 'wait:30000', FIND], shots: [
  { name: id + '-night', title, steps: ['go(0)', NIGHT, 'wait:40000'] },
  ...(far ? [{ name: id + '-day', title: 'The same glade by day: the plants are pale and plain', steps: [DAY, 'wait:8000'] },
    { name: id + '-glades', title: far, steps: ['go(2,20,10,-.4)', NIGHT, 'wait:40000'] }] : []),
] });
export default { scenes: [
  scene('glow-forest', 'meadow', ['forest'], 7, 'Foxfire mushrooms and glowing moss in a forest glade at night', 'Glades of light among the giant trees'),
  scene('glow-mushroom', 'mushroom', ['forest'], 11, 'The mushroom forest: a carpet of small lights, glowing gills of the giants'),
  scene('glow-swamp', 'swamp', ['lake'], 12, 'The swamp: glowing moss and pale mushrooms'),
  scene('glow-shore', 'tropic', ['sea'], 13, 'A tropical shore: glowing reeds by the water, orchids on the bank'),
] };
