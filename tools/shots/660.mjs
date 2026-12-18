// Build 660: a meeting of two makers is settled by needs and forms (src/game/33_meet.js, MEET_GW). The city of the world 20261202: the
// yards and the open ground between its houses take the ground cover, the undergrowth and the trees of the land the city stands in,
// each where a form of it leaves every need of the place whole. The same places in a world of the version before the law: bare lawns.
import { READY, TOWN, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = gw => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261202); ${gw ? 'G.P.gw = ' + gw + '; ' : ''}1`, 'wait:25000', READY,
  `${gw ? 'G.P.gw = ' + gw + '; if (G.UIStart.PP) G.UIStart.PP.gw = ' + gw + '; ' : ''}G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE,
  // the largest place round the home: window.SS
  `(()=>{ const T=G.Walk.w.T; let b=null; for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){ const s=G.Settle.at(T,i*1600+800,j*1600+800); if(s&&(!b||s.ord>b.ord)) b=s; } window.SS=b; return [b.x,b.z,b.y,b.R,T.gw].join(',') })()`];
const at = (dx, dz, dy, yaw, pitch) => view(`G=>{const s=window.SS; return [s.x+(${dx}), s.z+(${dz}), s.y+(${dy}), ${yaw}, ${pitch}]}`, 0, 45000);
export default { scenes: [
  { id: 'meet', start: start(0), shots: [
    { name: 'yards-with-the-land', note: 1, title: 'The yards of a city take the flowers, ferns and bushes of the land the city stands in', steps: at(40, 40, 70, 2.4, -.75) },
    { name: 'street-with-the-land', note: 1, title: 'A street of the same city: the ground between the houses is the land\'s own', steps: at(70, 10, 30, 2.2, -.45) },
  ] },
  { id: 'before', start: start(123), shots: [
    { name: 'yards-before', title: 'The same yards in a world made before the law: levelled ground took nothing of the land', steps: at(40, 40, 70, 2.4, -.75) },
  ] },
] };
