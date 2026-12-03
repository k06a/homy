// v513: rock standing free (31_terrforms.js ROCK_GW). The stones are those of seed 1 nearest to the home that stand whole (found the way
// tools/rocks.test.mjs looks for them); every view is from the side (a first-person camera that looks straight down shows the player).
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town'], biome: 'meadow', town: 1 };
// the camera dx, dz from the place and up over its ground, looking at the place `at` cells over the ground (the ground is asked from the land)
const CAM = (x, z, dx, dz, up, at) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,g=T.at(${x + dx},${z + dz}); W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=[${x + dx},g+${up},${z + dz},${x},g+${at},${z}]; Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:25000', LOAD, 'wait:10000'];
const shot = (name, title, cam, note) => ({ name, title, note, steps: [cam, ...SETTLE] });
export default {
  scenes: [
    { id: 'rocks', start: [...game(P, 1), 'G.Quality.lock = 5; 1'], shots: [
      shot('hoodoos', 'A field of hoodoos: spires of layered rock, each with a thin neck under a cap of hard rock', CAM(1548, 2060, 62, -58, 22, 22), 1),
      shot('hoodoo', 'The same spires from among them: a person stands under the caps', CAM(1552, 2062, 20, -16, 8, 26), 1),
      shot('arch', 'A fin with an arch: a window through the wall of red rock, down to the ground', CAM(-4239, -1498, -14, 62, 14, 12), 2),
      shot('tor', 'A tor: rounded blocks of granite leaning on each other', CAM(-1475, 7760, 34, -30, 16, 6), 3),
      shot('erratic', 'An erratic boulder left on the plain by the ice', CAM(-1609, 374, 22, -20, 10, 4), 4),
    ] },
  ],
};
