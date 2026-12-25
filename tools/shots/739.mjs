// Build 739: the lanes of a village cross the bed of a railway whole (35_track_prof.js Rail.keep, RL_LANE_GW; tools/gatenet.test.mjs).
// The village Mbabé of the critics' world 500902371: the lane to the road from the east crosses the line at 3660,3616.
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['forest'], biome: 'meadow', town: 2, pets: 0 };
const AT = 'G => [3655, 3545, 170, 0, -.98]';
export default {
  start: [...game(P, 500902371), ...view(AT, 0, 60000), LOAD],
  shots: [{ name: 'lane-over-the-railway', note: 1, title: '🛤️ A lane of a village crosses the railway instead of ending at the rails', steps: [...view(AT, 0, 30000), LOAD] }],
};
