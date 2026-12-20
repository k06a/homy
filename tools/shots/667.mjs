// Build 667: the houses of a place meet each other (Meet.walls of 33_meet.js and the lot's search of Settle.plan, MEET6_GW). A blind wall
// with open air before it has its windows; two houses that touch share the wall; the same world as builds 660 to 666.
import { READY, TOWN, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261202); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE,
  // the biggest place round the home with a wall opened and a wall shared: window.WO, window.WP = [pattern, x, z, side, ground]
  `(()=>{ const w=G.Walk.w, T=w.T; let o=null, p=null, ok=-1, pk=-1; for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){ const s=G.Settle.at(T,i*1600+800,j*1600+800); if(!s) continue; const P=G.Settle.plan(w,s), ex=P.meet&&P.meet.walls?P.meet.walls.ex:[]; const a=ex.find(e=>e[0]==='open'), b=ex.find(e=>e[0]==='party'); if(a&&s.ord>ok){ ok=s.ord; o=a.concat([s.y]); } if(b&&s.ord>pk){ pk=s.ord; p=b.concat([s.y]); } } window.WO=o; window.WP=p; return JSON.stringify([o,p]) })()`];
const FX = '[0,1,0,-1]', FZ = '[-1,0,1,0]';
// before the wall of e, d cells off it, looking at it
const face = (e, d, up) => view(`G=>{const e=window.${e}, fx=${FX}[e[3]], fz=${FZ}[e[3]]; return [e[1]+fx*${d}, e[2]+fz*${d}, e[4]+${up}, Math.atan2(-fx,-fz), -.15]}`, 0, 45000);
const above = e => view(`G=>{const e=window.${e}; return [e[1]+45, e[2]+45, e[4]+75, Math.PI*1.25, -.85]}`, 0, 45000);
export default { scenes: [
  { id: 'walls', start, shots: [
    { name: 'wall-opened', note: 1, title: 'The end wall of a house with nobody before it: it has its windows now', steps: face('WO', 70, 14) },
    { name: 'wall-shared', note: 1, title: 'Two houses that touch share one wall; their windows look where there is light', steps: above('WP') },
  ] },
] };
