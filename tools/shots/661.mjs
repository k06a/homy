// Build 661: a meeting is a search by interests (Meet.seek, MEET2_GW). A tree of the land whose crown would hang over a way of the
// city is not cut by the way's headroom: the crown is carried up on a clear stem (the pattern "lift"). The same city as build 660.
import { READY, TOWN, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261202); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE,
  // the tree of the land with the most lifted crown in the towns and cities round the home (a village when they have none): window.LT
  `(()=>{ const w=G.Walk.w, T=w.T; let b=null, bk=-1; for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){ const s=G.Settle.at(T,i*1600+800,j*1600+800); if(!s) continue; const P=G.Settle.plan(w,s); for(const t of P.trees) if(t.wild&&t.he&&(s.kind>bk||s.kind===bk&&t.H-t.he>b.H-b.he)) { b=t; bk=s.kind; } } window.LT=b; return b?[b.x,b.z,b.y,b.H,b.he,b.sp,bk].join(','):'none' })()`];
// the eye d cells from the tree in the direction a, up cells over its foot, looking at the tree
const at = (a, d, up, pitch) => view(`G=>{const t=window.LT; return [t.x+Math.sin(${a})*${d}, t.z+Math.cos(${a})*${d}, t.y+${up}, ${a}+Math.PI, ${pitch}]}`, 0, 45000);
export default { scenes: [
  { id: 'lift', start, shots: [
    { name: 'crown-over-the-way', note: 1, title: 'A tree of the land beside a way of a town: its crown is lifted over the headroom of the way, not cut by it', steps: at(.6, 42, 12, .22) },
    { name: 'crown-over-the-way-2', note: 1, title: 'The same tree from the other side', steps: at(3.7, 42, 12, .22) },
  ] },
] };
