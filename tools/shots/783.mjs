// Build 783: every car takes a crossing of a town in an arc its own wheels can turn (Town.legOf): the first crossing behind a gate of the town
// near (-2722, 4931), seed 4242, seen from above. Four moments of a pickup.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => { G.Walk.dayT = 500; return [-2726, 4868, 190, 0, -1.12]; }`;
const LEG = `(()=>{ const T = G.Town, P = G.Settle.soon(G.Walk.w, G.Settle.at(G.Walk.w.T, -2722, 4931)); const c0 = T.build('car_pickup', 0, 0, 0, { solo: 1, seed: 7 });
  const V = [-2790, 4911, -2764, 4918, -2718, 4929, -2706, 4980, -2690, 5012], W = T.legOf(V, { P, raw: 1, r0: null }, c0, 0); let n = 0;
  for (let i = 14; i + 1 < W.n - 6 && n < 4; i += 37, n++) { const yaw = Math.atan2(W.x[i + 1] - W.x[i], W.z[i + 1] - W.z[i]), c = T.build('car_pickup', W.x[i], W.z[i], yaw, { solo: 1, seed: 7, col: '#c8402c' });
    Object.assign(c, { mode: 'park', ghost: false, v: 0 }); c.y = G.Ground.road(c.x, c.z); G.Kin.sync(c, false); T.place(c, 0); T.cars.push(c); } return n })()`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'corner', note: 1, title: '🚦 One pickup at four moments of a corner', steps: [...view(LOOK, 20), LEG, 'wait:3000'] }],
};
