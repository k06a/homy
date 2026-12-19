// Build 662: the trees a place plants are proposals settled by the search of 33_meet.js (MEET3_GW). A tree of a pocket of a paved way
// stands in a pit with its crown lifted over the walkers; the same city as builds 660 and 661.
import { READY, TOWN, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261202); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE,
  // a planted tree in a pit of a paved way, the one with the most lifted crown, in the biggest place round the home: window.LT; the place: window.SS
  `(()=>{ const w=G.Walk.w, T=w.T; let b=null, bk=-1, S0=null; for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){ const s=G.Settle.at(T,i*1600+800,j*1600+800); if(!s) continue; if(!S0||s.ord>S0.ord) S0=s; const P=G.Settle.plan(w,s); for(const t of P.trees) if(t.own&&t.pit&&(s.kind>bk||s.kind===bk&&(t.he?t.H-t.he:0)>(b.he?b.H-b.he:0))) { b=t; bk=s.kind; } } window.LT=b; window.SS=S0; return b?[b.x,b.z,b.y,b.H,b.he||0,b.sp,bk].join(','):'none' })()`];
const at = (a, d, up, pitch) => view(`G=>{const t=window.LT; return [t.x+Math.sin(${a})*${d}, t.z+Math.cos(${a})*${d}, t.y+${up}, ${a}+Math.PI, ${pitch}]}`, 0, 45000);
export default { scenes: [
  { id: 'own', start, shots: [
    { name: 'tree-in-a-pit', note: 2, title: 'A tree the city planted on a paved way: it stands in a pit, its crown over the walkers', steps: at(.8, 40, 12, .15) },
    { name: 'planted-city', note: 1, title: 'The city from above: its own trees stand where doors, ways and walls are whole', steps: view(`G=>{const s=window.SS; return [s.x+60, s.z+60, s.y+110, Math.PI*1.25, -.8]}`, 0, 45000) },
  ] },
] };
