// Build 777: the driver steers the body of its car past a wall (Pilot.wall, PILOT_CUT): the bend of a town with a lamp post on its outer side
// (seed 20261139 at 2386,830), seen from above, with the taxi past the post.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => [2392, 836, 118, 0, -1.5]`;
export default {
  start: game(TOWN, 20261139),
  shots: [{ name: 'lamp', note: 1, title: '🚕 The bend with the lamp post every taxi ran into', steps: view(LOOK, 20) }],
};
