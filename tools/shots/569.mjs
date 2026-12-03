// Build 569: a door opens onto its street (34_settle.js FACE_GW), every yard has its gate and garden buildings are buildings
// (37_estate.js YARD_GW). The estate with rows of plots back to back that is nearest home is found by its records (window._e), so the
// pictures follow the world when it changes.
import { game, TOWN, LOAD } from './lib.mjs';
// the nearest estate whose plots have gates onto a passage behind them, a plot in the middle of it, a shed with a find
const find = `(()=>{ const w=G.Walk.w, T=w.T, p=G.Walk.p, c=1600; let best=null;
  for (let gz=-2; gz<=2; gz++) for (let gx=-2; gx<=2; gx++) { const s=G.Settle.cell(T, Math.floor(p.x/c)+gx, Math.floor(p.z/c)+gz).s; if (!s) continue; const P=G.Settle.plan(w,s);
    if (s.b===1) continue;   // (a settlement under snow shows little of its gardens)
    for (const e of P.est||[]) { const pl=e.plots.filter(q=>q.gate); if (pl.length<6) continue; const two=new Set(pl.map(q=>q.dir)).size>1; const sh=e.outs.filter(o=>o.k==='shed'), fd=sh.filter(o=>G.Estate.find(o.seed)); if (!fd.length) continue; const d=Math.hypot((e.x0+e.x1)/2-p.x,(e.z0+e.z1)/2-p.z)-(two?1e5:0); if (!best||d<best.d) best={s,P,e,pl,sh,fd,d,two}; } }   // (two rows back to back first: their passage has gates on both sides)
  if (!best) return 0; const b=best, hz=!(b.pl[0].dir&1); const by={}; for (const q of b.pl) (by[q.dir]=by[q.dir]||[]).push(q); const row=Object.values(by).sort((a,c)=>c.length-a.length)[0], ax=row[0].dir&1?1:0; row.sort((a,c)=>a.gate[ax]-c.gate[ax]); b.q=row[row.length>>1];   // (the plot in the middle of the longest row)
   b.gy=b.s.y; b.hz=hz; b.top=(x,z)=>{ x=Math.floor(x); z=Math.floor(z); for (let y=b.s.y+40; y>b.s.y-40; y--) if (w.solid(x,y,z)) return y+1; return b.s.y; }; const fd=b.q.dir; b.bx=fd===1?-1:fd===3?1:0; b.bz=fd===2?-1:fd===0?1:0; window._e=b; console.log('estate', b.e.k, b.two ? 'two rows' : 'one row', b.s.name, Math.round(b.d), 'plots', b.pl.length, 'sheds', b.sh.length, 'finds', b.fd.map(o=>G.Estate.find(o.seed)).join(',')); return 1 })()`;
// the camera at (x, z), dy over the ground of the settlement, looking at (tx, tz) ty over it
const cam = (x, z, dy, tx, tz, ty) => `(()=>{ const b=window._e, W=G.Walk, p=W.p; W.night=false; W.dayT=400; p.fly=true; const X=${x}, Z=${z}, TX=${tx}, TZ=${tz}; p.x=X; p.z=Z; p.y=b.gy+${dy}; p.vy=0; p.yaw=Math.atan2(TX-X, TZ-Z); p.pitch=Math.atan2(b.gy+${ty}-8-p.y, Math.hypot(TX-X, TZ-Z)); window._hold=[p.x,p.y,p.z,p.yaw,p.pitch]; return 1 })()`;
const hold = `(()=>{ const W=G.Walk, p=W.p, h=window._hold; for (let i=0;i<60;i++){ W.update(1/30); [p.x,p.y,p.z,p.yaw,p.pitch]=h; p.vy=0; } return 1 })()`;
const settle = [hold, LOAD, 'wait:20000', LOAD, 'wait:10000'];
// in the passage behind the gate of plot q (b.bx, b.bz: from the front of a plot to its back; an estate is graded, so the height is
// that of the ground there, not of the settlement), back cells down it, looking along it over the gates
const along = (back, dy, far) => `(()=>{ const b=window._e, W=G.Walk, p=W.p, g=b.q.gate, ax=b.bz?1:0, az=b.bx?1:0, px=g[0]+b.bx*(b.two?5:3), pz=g[1]+b.bz*(b.two?5:3); W.night=false; W.dayT=400; p.fly=true;
  p.x=px-ax*${back}+.5; p.z=pz-az*${back}+.5; p.y=b.top(p.x,p.z)+${dy}; p.vy=0; p.yaw=Math.atan2(ax,az); p.pitch=Math.atan2(-${dy}-4, ${far}); window._hold=[p.x,p.y,p.z,p.yaw,p.pitch]; return 1 })()`;
// over one end of that passage, looking down it: the gardens, their back fences, the gates and the walk between them
const over = `(()=>{ const b=window._e, W=G.Walk, p=W.p, g=b.q.gate, ax=b.bz?1:0, az=b.bx?1:0, px=g[0]+b.bx*(b.two?5:3), pz=g[1]+b.bz*(b.two?5:3); W.night=false; W.dayT=400; p.fly=true;
  p.x=px-ax*110+.5; p.z=pz-az*110+.5; p.y=b.top(px,pz)+70; p.vy=0; p.yaw=Math.atan2(ax,az); p.pitch=Math.atan2(-70, 120); window._hold=[p.x,p.y,p.z,p.yaw,p.pitch]; return 1 })()`;
// inside the first shed with a find: from just inside its door (o.dir: the side the door is on), looking at the back wall
const shed = `(()=>{ const b=window._e, o=b.fd[0], W=G.Walk, p=W.p, d=o.dir, cx=(o.x0+o.x1)/2, cz=(o.z0+o.z1)/2; W.night=false; W.dayT=400; p.fly=true;
  const fx=d===1?1:d===3?-1:0, fz=d===2?1:d===0?-1:0, hx=(o.x1-o.x0)/2-3, hz=(o.z1-o.z0)/2-3; p.x=cx+fx*hx+.5; p.z=cz+fz*hz+.5; p.y=Math.min(b.top(cx+fx*(hx+6),cz+fz*(hz+6)),b.top(cx+fx*(hx+7),cz+fz*(hz+7)))+1; p.vy=0; p.yaw=Math.atan2(-fx+(fz?.3:0), -fz+(fx?.3:0)); p.pitch=-.2; window._hold=[p.x,p.y,p.z,p.yaw,p.pitch]; console.log('shed', G.Estate.find(o.seed), o.x0, o.z0, o.x1, o.z1, 'door side', d); return 1 })()`;
// outside the same shed: from the garden before its door
const shedOut = `(()=>{ const b=window._e, o=b.fd[0], W=G.Walk, p=W.p, d=o.dir, cx=(o.x0+o.x1)/2, cz=(o.z0+o.z1)/2; const fx=d===1?1:d===3?-1:0, fz=d===2?1:d===0?-1:0, hx0=(o.x1-o.x0)/2, hz0=(o.z1-o.z0)/2; p.fly=true; p.x=cx+fx*30+(fz?12:0); p.z=cz+fz*30+(fx?12:0); p.y=b.top(cx+fx*(hx0+6),cz+fz*(hz0+6))+5; p.vy=0; p.yaw=Math.atan2(cx-p.x, cz-p.z); p.pitch=-.12; window._hold=[p.x,p.y,p.z,p.yaw,p.pitch]; return 1 })()`;
// over the streets of the settlement the estate is in, a third of the way out from its middle: the houses along a street
const streets = cam('b.s.x + b.s.R * .3 - 90', 'b.s.z + b.s.R * .3 + 110', 120, 'b.s.x + b.s.R * .3', 'b.s.z + b.s.R * .3', 0);
export default { scenes: [
  { id: 'yards', start: [...game({ ...TOWN, site: ['town'] }, 2, true), '(()=>{ G.Fp.on = false; G.Wx.mode = 1; return 1 })()', 'until:' + find, over, ...settle], shots: [
    { name: 'doors', note: 1, title: 'The houses of a town turn their doors to their streets', steps: [streets, ...settle] },
    { name: 'rows', note: 3, title: 'Behind a row of terraced houses: a walk along the back fences, a gate from every garden, the sheds', steps: [over, ...settle] },
    { name: 'passage', note: 3, title: 'In the passage behind the yards: the walk of flags and the gates of the gardens', steps: [along(26, 5, 90), ...settle] },
    { name: 'shed', note: 5, title: 'A garden shed is a building: a door towards the house, windows, a roof', steps: [shedOut, ...settle] },
    { name: 'find', note: 6, title: 'Inside a shed that holds a find', steps: [shed, ...settle, 'wait:20000', hold, 'wait:8000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
