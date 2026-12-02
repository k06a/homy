// build 442: far tiles keep coming on the move (their own hands in the workers, one clock of urgency with the columns); high over the land
// no exact columns are made (Land.aloft)
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town'], biome: 'meadow', town: 1, relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'] };
// straight to the canyon of the home (a fresh region: nothing of it was made yet), hovering over its rim
const GO = `(()=>{ const W = G.Walk, p = W.p, T = W.w.T, C = T.hp; W.night = false; W.dayT = 400; p.fly = true; const x = C.x + 40, z = C.z + 60, y = Math.max(T.at(x, z), T.at(C.x, C.z)) + 70;
  setInterval(() => { p.x = x; p.z = z; p.y = y; p.vy = 0 }, 50); p.yaw = Math.atan2(-1, -1.5); p.pitch = -.3; return 1 })()`;
// high over the land, looking down the way ahead
const HIGH = `(()=>{ const W = G.Walk, p = W.p, T = W.w.T, C = T.hp; const x = C.x - 900, z = C.z + 900, y = T.at(x, z) + 600; setInterval(() => { p.x = x; p.z = z; p.y = y; p.vy = 0 }, 50); p.yaw = Math.atan2(1, -1); p.pitch = -.35; return 1 })()`;
export default {
  start: game(P, 4242),
  shots: [
    { name: 'canyon-arrival-5s', title: 'Five seconds after arriving at a canyon nobody has seen yet: the far levels are already there under the first exact columns (before this build they waited behind the columns, and the sky showed through the dithered borders of the rings)', steps: [GO, 'wait:5500'] },
    { name: 'canyon-arrival-30s', title: 'The same canyon half a minute later', steps: ['wait:25000'] },
    { name: 'high-over-land', title: '120 m over the land: no exact columns are made or drawn up here, the far levels show it all', steps: [HIGH, 'wait:30000'] },
  ],
};
