// public institutions: exteriors with their forecourts and the rooms inside
import { game, TOWN } from './lib.mjs';
// stand at the door of the first venue of the kind in the nearest town (kind 1) or city (2): back cells out of the door (negative: inside), side shift, height, yaw offset, pitch
const at = (k, city, back, side, up, yaw, pitch) => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind===${city}&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z)))s=q;} const sh=G.Settle.plan(w,s).shops.find(q=>q.kind==='${k}'),ix=[0,-1,0,1][sh.dir],iz=[1,0,-1,0][sh.dir]; W.night=false; p.fly=true; p.vy=0; p.x=sh.x+.5-ix*${back}+iz*${side}; p.z=sh.z+.5-iz*${back}-ix*${side}; p.y=sh.y+${up}; p.yaw=Math.atan2(ix,iz)+${yaw}; p.pitch=${pitch}; w.fogR=700; return sh.kind})()`, 'wait:45000'];
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'fire-station', title: 'A fire station: red walls, gates, a hose tower and a drive in front', steps: at('fire', 1, 34, 6, 14, 0, -.25) },
    { name: 'hospital', title: 'A city hospital with a canopy over the entrance and parking in front', steps: at('hospital', 2, 44, 6, 14, 0, -.2) },
    { name: 'school', title: 'A school with a paved yard, a flag and benches', steps: at('school', 2, 36, 8, 16, 0, -.3) },
    { name: 'classroom', title: 'A classroom: desks, a blackboard and the teacher', steps: at('school', 2, -18, 0, 3, 1.57, -.3) },
    { name: 'kindergarten', title: 'A kindergarten with a fenced playground: a sandbox, a swing and a slide', steps: at('kinder', 2, 34, 6, 14, 0, -.3) },
    { name: 'playroom', title: 'The play room: carpets, toys and cots for the nap', steps: at('kinder', 2, -3, 0, 3, 0, -.3) },
  ],
};
