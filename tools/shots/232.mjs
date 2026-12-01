// v232: roomier houses. The same options and seed built by the old generators (gh 1, gl 1, gw 6) and by the new ones (gh 2, gl 2, gw 7):
// the hallway, the doors and the rooms seen at eye height and from behind the player
import { READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: [], outs: ['shed'], yard: ['flowers'], trees: 1, fence: 1, roof: 'gable', style: 'brick', site: [], biome: 'meadow', town: 0, nb: 'none', life: [] };
// a new game of these options; gv — the generator versions to build it with (the old ones for the "before" pictures)
const start = (P, seed, gv) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE, 'G.Wx.mode = 1; 1'];
// the camera at eye height on the ground floor: (u, v) in plan cells of the house, looking at (tu, tv)
// c — the longest hallway of the ground floor
const at = (fn) => `G=>{const m=G.Walk.w.meta, pl=G.Walk.w.lot.meta.plan, F=pl.floors[0].rooms, L=r=>Math.max(r.x1-r.x0,r.z1-r.z0), c=F.filter(r=>r.type==='corr').sort((a,b)=>L(b)-L(a))[0], [u,v,tu,tv]=(${fn})(pl,c,F), y=(m.ly||0)+11; return [m.ox+u, m.oz+v, y, Math.atan2(tu-u, tv-v), -.08]}`;
const put = fn => [`(()=>{const W=G.Walk,p=W.p; W.night=false; p.fly=true; const [x,z,y,yaw,pitch]=(${fn})(G); p.x=x; p.z=z; p.y=y; p.vy=0; p.yaw=yaw; p.pitch=pitch; for(let i=0;i<30;i++){ p.x=x; p.z=z; p.y=y; W.update(1/60) } return 1})()`, 'wait:20000'];
// along the hallway from its end; through the door of a front room from the far side of the hallway; the entrance hall from the front door
// along the hallway from the end away from the stairs (k = 0) or from its middle (k = .5, for the camera behind the player)
const ALONG = k => at(`(pl,c)=>{const ax=c.x1-c.x0>=c.z1-c.z0, a0=ax?c.x0:c.z0, a1=ax?c.x1:c.z1, s=pl.stairs?pl.stairs.x0+6:0, far=ax&&pl.stairs&&Math.abs(s-a1)>Math.abs(s-a0)?-1:1, m=(ax?c.z0+c.z1:c.x0+c.x1)/2+.5, a=far>0?a0+2.5+(a1-a0-5)*${k}:a1-2.5-(a1-a0-5)*${k}, b=far>0?a1:a0; return ax?[a,m,b,m]:[m,a,m,b]}`);
const HALLWAY = ALONG(0), MID = ALONG(.35);
// a door on a long wall of the hallway, seen from the other side of the hallway
const DOOR = at(`(pl,c,F)=>{const ax=c.x1-c.x0>=c.z1-c.z0, ds=pl.floors[0].doors.filter(d=>d.h<13&&(ax?d.ax==='x'&&(d.z===c.z0||d.z===c.z1)&&d.x>c.x0&&d.x<c.x1:d.ax==='z'&&(d.x===c.x0||d.x===c.x1)&&d.z>c.z0&&d.z<c.z1)), d=ds[ds.length>>1], a=(ax?d.x:d.z)+d.w/2, near=ax?d.z:d.x, far=ax?(d.z===c.z0?c.z1:c.z0):(d.x===c.x0?c.x1:c.x0), o=far+(near>far?1.5:-1.5); return ax?[a,o,a,near]:[o,a,near,a]}`);
const ENTRY = at(`(pl,c,F)=>{const d=pl.door; return [d.x+d.w/2, 2.5, d.x+d.w/2, pl.zf+4]}`);
const TP = `(()=>{const W=G.Walk; if(!W.tp) W.act('tp'); return 1})()`;
const pair = (id, title, P, seed) => [
  { id: id + '-before', w: 1280, h: 720, dpr: 1, start: start(P, seed, { gh: 1, gl: 1, gw: 6 }), shots: [
    { name: id + '-hallway-before', title: `Before: ${title}, along the hallway (1.2 m)`, steps: put(HALLWAY) },
    { name: id + '-door-before', title: `Before: a door of 1.0 × 2.2 m`, steps: put(DOOR) },
    { name: id + '-entry-before', title: 'Before: the entrance hall from the front door', steps: put(ENTRY) },
    { name: id + '-third-before', title: 'Before: the hallway behind the player in third person', steps: [...put(MID), TP, 'wait:15000'] }] },
  { id: id + '-after', w: 1280, h: 720, dpr: 1, start: start(P, seed, { gh: 2, gl: 2, gw: 7 }), shots: [
    { name: id + '-hallway-after', title: `After: the same house roomier, along the hallway (1.6 m)`, steps: put(HALLWAY) },
    { name: id + '-door-after', title: 'After: a door of 1.2 × 2.4 m', steps: put(DOOR) },
    { name: id + '-entry-after', title: 'After: the entrance hall from the front door', steps: put(ENTRY) },
    { name: id + '-third-after', title: 'After: the hallway behind the player in third person', steps: [...put(MID), TP, 'wait:15000'] }] },
];
const VILLA = { ...P, type: 'villa', floors: 1, roof: 'flat', style: 'modern', area: 4, water: ['pool'] };
export default { scenes: [...pair('cottage', 'a two-storey cottage of 160 m²', P, 23), ...pair('villa', 'a one-storey villa of 240 m²', VILLA, 41)] };
