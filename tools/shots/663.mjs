// Build 663: the pattern kin of 33_meet.js (MEET4_GW). Where a wall leaves the crown of a tree no room, a tree of another species of the same land
// stands there with its whole crown; the same city as builds 660 to 662.
import { READY, TOWN, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261202); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE,
  // a planted tree that came in as a kin (in a pit of a paved way first, then the tallest), in the biggest place round the home: window.LT; the place: window.SS
  `(()=>{ const w=G.Walk.w, T=w.T; let b=null, bk=-1, S0=null; for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){ const s=G.Settle.at(T,i*1600+800,j*1600+800); if(!s) continue; if(!S0||s.ord>S0.ord) S0=s; const P=G.Settle.plan(w,s); for(const t of P.trees) if(t.kd&&t.own&&(s.kind>bk||s.kind===bk&&((t.pit|0)>(b.pit|0)||(t.pit|0)===(b.pit|0)&&t.H>b.H))) { b=t; bk=s.kind; } } window.LT=b; window.SS=S0; return b?[b.x,b.z,b.y,b.H,b.he||0,b.sp,bk].join(','):'none' })()`];
const at = (a, d, up, pitch) => view(`G=>{const t=window.LT; return [t.x+Math.sin(${a})*${d}, t.z+Math.cos(${a})*${d}, t.y+${up}, ${a}+Math.PI, ${pitch}]}`, 0, 45000);
export default { scenes: [
  { id: 'kin', start, shots: [
    { name: 'kin-by-the-wall', note: 1, title: 'A tree a town planted between two houses: a species of the same land whose whole crown has room there', steps: at(.8, 45, 14, .15) },
  ] },
] };
