// v221: edits are seen from afar: a stone tower built by the house stays on the far tiles
import { game, view } from './lib.mjs';
const TOWER = `(()=>{ const w=G.Walk.w, p=G.Walk.p, X=Math.floor(p.x)+30, Z=Math.floor(p.z)+30, g=w.T.at(X,Z)|0; for (let y=g+1;y<g+160;y++) for (let z=Z;z<Z+30;z++) for (let x=X;x<X+30;x++) w.set(x,y,z,w.B.stone); window._tw=[X+15,Z+15]; G.Quality.lock=5; return 1 })()`;
export default {
  start: [...game({ site: ['lake'] }, 323441721), TOWER, 'wait:5000'],
  shots: [
    { name: 'tower-from-afar', title: 'A 32 m stone tower built by the house, seen from 400 m: the far tiles show it', steps: view('G=>[window._tw[0], window._tw[1]+2000, 260, 3.14, -.08]', 0, 90000) },
  ],
};
