// v317: houses true to the scale of the person. The same options and seed built by the generators of build 316 (gh 5, gl 4, gw 21: rooms ×1.5
// by eye, 3.8 m ceilings) and by the new ones (gh 6, gl 5, gw 22: 3.0 m ceilings, 1.0 × 2.2 m doors, stairs of 40 cm treads): the living room,
// the player in third person at the door of the main bedroom upstairs, the stairs and the house from the street
import { READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: [], outs: ['shed'], yard: ['flowers'], trees: 1, fence: 1, roof: 'gable', style: 'brick', site: [], biome: 'meadow', town: 0, nb: 'none', life: [] };
// a new game of these options; gv — the generator versions to build it with (the old ones for the "before" pictures)
const start = (P, seed, gv) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE, 'G.Wx.mode = 1; 1'];
// the camera on storey f at eye height (dy over the floor): fn(plan) gives [u, v, tu, tv] in plan cells, looking from (u, v) at (tu, tv)
const at = (fn, f = 0, dy = 0, pitch = -.1) => `G=>{const m=G.Walk.w.meta, pl=G.Walk.w.lot.meta.plan, fh=m.fh||15, [u,v,tu,tv]=(${fn})(pl), y=(m.ly||0)+11+${f}*fh+${dy}; return [m.ox+u, m.oz+v, y, Math.atan2(tu-u, tv-v), ${pitch}]}`;
const put = fn => [`(()=>{const W=G.Walk,p=W.p; W.night=false; p.fly=true; const [x,z,y,yaw,pitch]=(${fn})(G); p.x=x; p.z=z; p.y=y; p.vy=0; p.yaw=yaw; p.pitch=pitch; for(let i=0;i<30;i++){ p.x=x; p.z=z; p.y=y; W.update(1/60) } return 1})()`, 'wait:20000'];
// the biggest room of type t on storey f, from just inside its door towards the far wall
const ROOM = (t, f) => at(`pl=>{const fl=pl.floors[${f}], r=fl.rooms.filter(r=>r.type==='${t}').sort((a,b)=>(b.x1-b.x0)*(b.z1-b.z0)-(a.x1-a.x0)*(a.z1-a.z0))[0], near=r.z0===0?r.z1:r.z0, far=r.z0===0?r.z0:r.z1, s=near>far?-1:1, d=fl.doors.find(d=>d.ax==='x'&&d.z===near&&d.x>=r.x0&&d.x<r.x1), x=d?d.x+d.w/2:(r.x0+r.x1)/2; return [x, near+s*1.5, (r.x0+r.x1)/2, far]}`, f);
// the player (third person) inside the biggest room of type t on storey f, beside its door and facing it: the camera behind, in the room
const DOOR = (t, f) => at(`pl=>{const fl=pl.floors[${f}], r=fl.rooms.filter(r=>r.type==='${t}').sort((a,b)=>(b.x1-b.x0)*(b.z1-b.z0)-(a.x1-a.x0)*(a.z1-a.z0))[0], near=r.z0===0?r.z1:r.z0, far=r.z0===0?r.z0:r.z1, s=near>far?-1:1, d=fl.doors.find(d=>d.ax==='x'&&d.z===near&&d.x>=r.x0&&d.x<r.x1), c=d?d.x+d.w/2:(r.x0+r.x1)/2, x=c+(c-r.x0>r.x1-c?-1:1)*(d?d.w/2+1.6:0); return [x, near+s*2.2, x, near]}`, f, 0, .02);
const tp = fn => [`(()=>{const W=G.Walk,p=W.p; W.night=false; if(!W.tp) W.act('tp'); p.fly=false; const [x,z,y,yaw,pitch]=(${fn})(G); p.x=x; p.z=z; p.y=y+.2; p.vy=0; p.yaw=yaw; p.pitch=pitch; for(let i=0;i<60;i++){ p.x=x; p.z=z; W.update(1/60) } return 1})()`, 'wait:20000'];
const fp = `(()=>{const W=G.Walk; if(W.tp) W.act('tp'); return 1})()`;
// up the stairs from the foot of the first flight
const STAIRS = at(`pl=>{const s=pl.stairs, a=s.flip?s.x0+9.5:s.x0+3.5, ze=s.zs||pl.D; return [a, pl.zc+2, a, ze]}`, 0, 0, .25);
// the house from the street, a little above eye height
const FRONT = at(`pl=>[pl.W/2, -42, pl.W/2, pl.D/2]`, 0, 6, -.02);
const pair = (id, title, P, seed) => ['before', 'after'].map(k => ({ id: id + '-' + k, w: 1280, h: 720, dpr: 1, start: start(P, seed, k === 'before' ? { gh: 5, gl: 4, gw: 21 } : { gh: 6, gl: 5, gw: 22 }), shots: [
  { name: `${id}-person-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: ${title}, a person of 1.75 m beside the bedroom door upstairs`, steps: tp(DOOR('bed', 1)) },
  { name: `${id}-living-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: the living room`, steps: [fp, ...put(ROOM('living', 0))] },
  { name: `${id}-bed-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: the main bedroom upstairs`, steps: put(ROOM('bed', 1)) },
  { name: `${id}-stairs-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: the stairs${k === 'after' ? ' (3.0 m ceilings, 20 cm risers on 40 cm treads)' : ' (3.8 m ceilings, 20 cm risers on 20 cm treads)'}`, steps: put(STAIRS) },
  { name: `${id}-front-${k}`, title: `${k === 'before' ? 'Before' : 'After'}: the house from the street`, steps: put(FRONT) }] }));
const VILLA = { ...P, type: 'villa', floors: 2, roof: 'flat', style: 'modern', area: 4, water: ['pool'] };
export default { scenes: [...pair('cottage', 'a two-storey cottage of 160 m²', P, 23), ...pair('villa', 'a two-storey villa of 240 m²', VILLA, 41)] };
