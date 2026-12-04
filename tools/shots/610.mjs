// Flats over the shops of a town (SHOPLOT_GW, docs/ARCHITECTURE.md "A building is as large as what is inside it needs"): the same town
// by the generators of the version before (gw 114) and by the new ones (gw 115), its centre from above.
import { TOWN, LOAD, READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = (P, seed, gv) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE];
const town = `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} G.__s=s; W.night=false; W.dayT=300; p.fly=true; p.x=s.x+46; p.z=s.z+46; p.y=s.y+34; p.vy=0; p.yaw=Math.atan2(-1,-1); p.pitch=-.42; return 1})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const T = { before: 'Before', after: 'After' };
export default { scenes: ['before', 'after'].map(k => ({ id: 'shops-' + k, w: 1280, h: 720, dpr: 1, start: [...start(TOWN, 20261133, { gh: 11, gl: 11, gw: k === 'before' ? 114 : 115 }), town, 'wait:3000'],
  shots: [{ name: `shops-${k}`, note: 1, title: `${T[k]}: the centre of a town from above${k === 'after' ? ': more of its shops have flats over them' : ''}`, steps: [LOAD, run(60), 'wait:25000'] }] })) };
