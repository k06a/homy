// Build 782: a bend tighter than a car turns is taken in a swing (Kin.sweep): the interchange of seed 4242 near (16485, -16175), where the lane
// turns back round the point of a wedge, seen from above, with one taxi at six moments of the way it drives now.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => { G.Walk.dayT = 500; return [16466, -16252, 160, 0, -1.02]; }`;
const AT = [[16445.9, -16209.3, 1.12], [16469.8, -16209.2, 1.61], [16485.3, -16197.5, .76], [16486.4, -16181.8, 0], [16474.7, -16168.9, -.84], [16448.9, -16165.7, -1.4]];
const CARS = `(()=>{ for (const [x, z, yaw] of ${JSON.stringify(AT)}) { const c = G.Town.build('car_taxi', x, z, yaw, { solo: 1, seed: 7, col: '#f2c230' }); Object.assign(c, { mode: 'park', ghost: false, v: 0 }); c.y = G.Ground.road(c.x, c.z); G.Kin.sync(c, false); G.Town.place(c, 0); G.Town.cars.push(c); } return 1 })()`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'swing', note: 1, title: '↪️ One taxi at six moments of a sharp junction', steps: [...view(LOOK, 20), CARS, 'wait:3000'] }],
};
