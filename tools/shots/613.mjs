// Flats over the shops of a town (SHOPLOT_GW, docs/ARCHITECTURE.md "A building is as large as what is inside it needs"): the same town
// by the generators of the version before (gw 116) and by the new ones (gw 117): one block of the city of that world from above
// (flats over its shops 7 → 19 in the whole city; the towns of that world that have no planned quarter stay as they were).
import { TOWN, LOAD, READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = (P, seed, gv) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, ${JSON.stringify(gv)}); G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE];
const town = `(()=>{const W=G.Walk,p=W.p; G.Wx.hold = 0; G.Wx.setMode(1); W.night=false; W.dayT=300; p.fly=true; p.x=5984+75; p.z=4346+75; p.y=77+150; p.vy=0; p.yaw=Math.atan2(-1,-1); p.pitch=-.95; return 1})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const T = { before: 'Before', after: 'After' };
export default { scenes: ['before', 'after'].map(k => ({ id: 'shops-' + k, w: 1280, h: 720, dpr: 1, start: [...start(TOWN, 20261133, { gh: 11, gl: 11, gw: k === 'before' ? 116 : 117 }), town, 'wait:3000'],
  shots: [{ name: `shops-${k}`, note: 1, title: `${T[k]}: one block of a city from above${k === 'after' ? ': its shops stand on deeper lots and have flats over them' : ''}`, steps: [LOAD, run(60), 'wait:25000'] }] })) };

