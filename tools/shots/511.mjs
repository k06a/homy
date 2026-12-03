// v511: what rivers leave (31_terrgeo.js RIVF_GW): an island in mid-stream, a ford, an oxbow lake. The places are those of seed 1 nearest
// to the home with dry banks all round (found by scanning the natural land the way tools/riverforms.test.mjs does); the oxbow is asked
// from the generator (T.oxbow of its square). The island and the ford are seen from over the river's own water, along its axis, so no
// tree stands in the way; the oxbow from above the river side, where the horseshoe opens.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town', 'river'], biome: 'meadow', town: 1 };
const CAM = (x, z, dx, dz, up) => `(()=>{ const W=G.Walk,p=W.p; W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=[${x + dx},${60 + up},${z + dz},${x},60,${z}]; Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:25000', LOAD, 'wait:10000'];
const shot = (name, title, cam, note) => ({ name, title, note, steps: [cam, ...SETTLE] });
export default {
  scenes: [
    { id: 'river', start: [...game(P, 1), 'G.Quality.lock = 5; 1'], shots: [
      shot('island', 'An island in mid-stream: the river goes round it on both sides', CAM(-3112, -144, 101, -82, 40), 1),
      shot('ford', 'A ford: the whole bed is shallow gravel, a person wades across', CAM(-3040, 200, -69, -98, 46), 2),
      { name: 'oxbow', title: 'An oxbow lake: the loop a meander left when the river cut it off, a horseshoe on its own flood plain', note: 3, steps: [`(()=>{ const W=G.Walk,p=W.p,o=W.w.T.oxbow(3,3); W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=[o.x+150,150,o.z+20,o.x-10,60,o.z]; Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`, ...SETTLE] },
    ] },
  ],
};
