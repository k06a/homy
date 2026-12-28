// Build 780: drivers see the thinnest trunk and steer past it (Pilot.into, Pilot.past): the square of seed 4242 at (15346, -18457), where a tree
// at the edge of the bend held cars, with a taxi on the line it takes past the trunk now.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => [15343, -18490, 98, 0, -.7]`;
const TAXI = `(()=>{ const c = G.Town.build('car_taxi', 15346, -18466.1, 1.44, { solo: 1, seed: 7, col: '#f2c230' }); Object.assign(c, { mode: 'park', ghost: false, v: 0 }); c.y = G.Ground.road(c.x, c.z); G.Kin.sync(c, false); G.Town.place(c, 0); G.Town.cars.push(c); return 1 })()`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'trunk', note: 1, title: '🌳 A taxi passes the tree at the edge of the square', steps: [...view(LOOK, 20), TAXI, 'wait:3000'] }],
};
