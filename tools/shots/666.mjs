// Build 666: a tree of the open land and the way beside it (Meet.road of 33_meet.js, MEET5_GW). A tree whose crown would hang over a
// road carries it over the way on a clear stem; the same world as builds 660 to 663.
import { READY, TOWN, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261202); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE,
  // the tree of the land nearest to the home whose crown is lifted over a way (t.rd & 2): window.LT
  `(()=>{ const T=G.Walk.w.T; let b=null, bd=1e9; for(let gz=-70;gz<=70;gz++)for(let gx=-70;gx<=70;gx++){ const t=T.small(gx,gz); if(t&&(t.rd&2)){ const d=Math.hypot(t.x,t.z); if(d<bd){bd=d;b=t;} } } window.LT=b; return b?[b.x,b.z,b.y,b.H,b.he||0,b.sp,b.rd].join(','):'none' })()`];
const at = (a, d, up, pitch) => view(`G=>{const t=window.LT; return [t.x+Math.sin(${a})*${d}, t.z+Math.cos(${a})*${d}, t.y+${up}, ${a}+Math.PI, ${pitch}]}`, 0, 45000);
export default { scenes: [
  { id: 'way', start, shots: [
    { name: 'way-a', note: 1, title: 'x', steps: at(.8, 60, 16, .1) },
    { name: 'way-b', note: 1, title: 'x', steps: at(2.4, 60, 16, .1) },
    { name: 'way-c', note: 1, title: 'x', steps: at(3.9, 60, 16, .1) },
    { name: 'way-d', note: 1, title: 'x', steps: at(5.5, 60, 16, .1) },
  ] },
] };
