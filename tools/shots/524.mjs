// v524: springs and their brooks (31_terrain.js Terr.spring, SPRING_GW): the spring of the next square east of a mountain home (seed 2, T.spring(1, 0)), its brook
// stepping down the slope with boulders in the rapids. The camera is put from the spring and the traced line, so the pictures follow
// the generator. (A first-person camera that looks straight down shows the player's own body: every view here is from the side.)
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['mount', 'town'], biome: 'meadow', town: 1 };
// fn(T, w, S) → [x, y, z, tx, ty, tz]: the camera and what it looks at; w — the spring, S — its stream ([x, z, level, way] per sample)
const CAM = fn => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,w=T.spring(1,0),S=T.stream(w); W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=(${fn})(T,w,S); Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
const shot = (name, title, fn, note) => ({ name, title, note, steps: [CAM(fn), ...SETTLE] });
// a view along the brook: from over sample j back up (or down) the line to sample i
const ALONG = (i, j, up) => `(T, w, S) => { const P = S.P, i = Math.min(S.n - 1, ${i}), j = Math.min(S.n - 1, ${j}); return [P[j * 4], P[j * 4 + 2] + ${up}, P[j * 4 + 1], P[i * 4], P[i * 4 + 2], P[i * 4 + 1]]; }`;
// The second scene: what rivers leave (31_terrgeo.js RIVF_GW). The places are those of seed 1 nearest to the home with dry banks all
// round (found by scanning the natural land the way tools/riverforms.test.mjs does); the oxbow is asked from the generator (T.oxbow of
// its square). The island and the ford are seen from over the river, along its axis; the oxbow from above the side where it opens.
const PR = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town', 'river'], biome: 'meadow', town: 1 };
const CAMR = (x, z, dx, dz, up) => `(()=>{ const W=G.Walk,p=W.p; W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=[${x + dx},${60 + up},${z + dz},${x},60,${z}]; Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`;
const SETTLER = [LOAD, 'wait:25000', LOAD, 'wait:10000'];
const shotR = (name, title, cam, note) => ({ name, title, note, steps: [cam, ...SETTLER] });
export default {
  scenes: [
    { id: 'spring', start: [...game(P, 2), 'G.Quality.lock = 5; 1'], shots: [
      shot('spring', 'A spring on the mountain side: water wells up in a basin of stones and leaves as a brook', '(T, w, S) => { const P = S.P, j = Math.min(S.n - 1, 9); return [P[j * 4], w.lp + 9, P[j * 4 + 1], w.x, w.lp - 1, w.z]; }', 1),
      shot('rapids', 'The brook steps down the slope: boulders stand in its rapids', ALONG(22, 36, 7), 2),
      shot('brook', 'The same brook from below: cascades one after another', ALONG(40, 62, 5), 2),
      shot('forest', 'Further down the brook runs through the forest to the water at the foot of the mountain', '(T, w, S) => { const P = S.P, e = S.n - 1, j = Math.max(0, e - 18); return [P[e * 4] + (P[e * 4] - P[j * 4]) * .5, P[e * 4 + 2] + 12, P[e * 4 + 1] + (P[e * 4 + 1] - P[j * 4 + 1]) * .5, P[j * 4], P[j * 4 + 2], P[j * 4 + 1]]; }', 1),
    ] },
    { id: 'river', start: [...game(P, 4), 'G.Quality.lock = 5; 1'], shots: [
      shotR('island', 'An island in mid-stream: the river goes round it on both sides', CAMR(-3112, -144, 101, -82, 40), 4),
      shotR('ford', 'A ford: the whole bed is shallow gravel, a person wades across', CAMR(-3040, 200, -69, -98, 46), 5),
      { name: 'oxbow', title: 'An oxbow lake: the loop a meander left when the river cut it off, a horseshoe on its own flood plain', note: 6, steps: [`(()=>{ const W=G.Walk,p=W.p,o=W.w.T.oxbow(3,3); W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=[o.x+150,150,o.z+20,o.x-10,60,o.z]; Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`, ...SETTLER] },
    ] },
  ],
};
