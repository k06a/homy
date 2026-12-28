// Build 771: the lanes of the traffic go round the island of a roundabout (Town.rdPath by Navi.isle), not over it. The ring road of a city
// (seed 4242, the crossing at -1848,-577), from above.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => [-1848, -577, 250, 0, -1.5]`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'island', note: 0, title: '🔄 Cars go round the island of a roundabout', steps: view(LOOK, 20) }],
};
