// Build 589: a house on posts takes its ground in the plan of its settlement (36_arch.js POST_GW): no tree of the yard grows through the
// floor of a kampong house. The village with houses on posts that is nearest home is found by its plan (window._k), so the pictures
// follow the world when it changes.
import { game, TOWN, LOAD } from './lib.mjs';
// the nearest settlement with houses on posts (no volume of the house starts lower than 9 cells up), the house of it nearest its middle
const find = `(()=>{ const w=G.Walk.w, T=w.T, p=G.Walk.p, c=1600; let best=null;
  for (let gz=-2; gz<=2; gz++) for (let gx=-2; gx<=2; gx++) { const s=G.Settle.cell(T, Math.floor(p.x/c)+gx, Math.floor(p.z/c)+gz).s; if (!s) continue; const P=G.Settle.plan(w,s);
    const hs=P.bld.filter(b=>b.vols.length&&b.vols.every(v=>v.y0>=9)); if (hs.length<3) continue; const d=Math.hypot(s.x-p.x,s.z-p.z); if (!best||d<best.d) best={s,P,hs,d}; }
  if (!best) return 0; const b=best; b.h=b.hs.slice().sort((a,c)=>Math.hypot((a.x0+a.x1)/2-b.s.x,(a.z0+a.z1)/2-b.s.z)-Math.hypot((c.x0+c.x1)/2-b.s.x,(c.z0+c.z1)/2-b.s.z))[0];
  b.gy=b.s.y; b.cx=(b.h.x0+b.h.x1)/2; b.cz=(b.h.z0+b.h.z1)/2; b.in=b.hs.reduce((n,h)=>n+b.P.trees.filter(t=>h.vols.some(v=>t.x>=v.x0&&t.x<=v.x1&&t.z>=v.z0&&t.z<=v.z1&&(v.y0|0)<t.H)).length,0);
  window._k=b; console.log('village', b.s.name, Math.round(b.d), 'houses on posts', b.hs.length, 'trees inside them', b.in); return 1 })()`;
// the camera at (x, z), dy over the ground of the settlement, looking at (tx, tz) ty over it
const cam = (x, z, dy, tx, tz, ty) => `(()=>{ const b=window._k, W=G.Walk, p=W.p; W.night=false; W.dayT=400; p.fly=true; const X=${x}, Z=${z}, TX=${tx}, TZ=${tz}; p.x=X; p.z=Z; p.y=b.gy+${dy}; p.vy=0; p.yaw=Math.atan2(TX-X, TZ-Z); p.pitch=Math.atan2(b.gy+${ty}-p.y, Math.hypot(TX-X, TZ-Z)); window._hold=[p.x,p.y,p.z,p.yaw,p.pitch]; return 1 })()`;
const hold = `(()=>{ const W=G.Walk, p=W.p, h=window._hold; for (let i=0;i<60;i++){ W.update(1/30); [p.x,p.y,p.z,p.yaw,p.pitch]=h; p.vy=0; } return 1 })()`;
const settle = [hold, LOAD, 'wait:20000', LOAD, 'wait:10000'];
const over = cam('b.cx - 70', 'b.cz - 90', 90, 'b.cx', 'b.cz', 10), under = cam('b.cx - 22', 'b.cz - 30', 7, 'b.cx', 'b.cz', 9);
export default { scenes: [
  { id: 'posts', start: [...game({ ...TOWN, site: [], biome: 'tropic' }, 31337, true), '(()=>{ G.Fp.on = false; G.Wx.mode = 1; return 1 })()', 'until:' + find, over, ...settle], shots: [
    { name: 'kampong', note: 1, title: 'A village of houses on posts: the trees of the yards stand around the houses, none through a floor', steps: [over, ...settle] },
    { name: 'posts', note: 1, title: 'Under a house on posts: its posts and its stair, no trunk through the floor', steps: [under, ...settle] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
