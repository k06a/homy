// v505: springs and their brooks (31_terrain.js Terr.spring, SPRING_GW): the spring of the next square east of a mountain home (seed 2, T.spring(1, 0)), its brook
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
export default {
  scenes: [
    { id: 'spring', start: [...game(P, 2), 'G.Quality.lock = 5; 1'], shots: [
      shot('spring', 'A spring on the mountain side: water wells up in a basin of stones and leaves as a brook', '(T, w, S) => { const P = S.P, j = Math.min(S.n - 1, 9); return [P[j * 4], w.lp + 9, P[j * 4 + 1], w.x, w.lp - 1, w.z]; }', 1),
      shot('rapids', 'The brook steps down the slope: boulders stand in its rapids', ALONG(22, 36, 7), 2),
      shot('brook', 'The same brook from below: cascades one after another', ALONG(40, 62, 5), 2),
      shot('forest', 'Further down the brook runs through the forest to the water at the foot of the mountain', '(T, w, S) => { const P = S.P, e = S.n - 1, j = Math.max(0, e - 18); return [P[e * 4] + (P[e * 4] - P[j * 4]) * .5, P[e * 4 + 2] + 12, P[e * 4 + 1] + (P[e * 4 + 1] - P[j * 4 + 1]) * .5, P[j * 4], P[j * 4 + 2], P[j * 4 + 1]]; }', 1),
    ] },
  ],
};
