// Build 784: a village is a place on the road and not its end: the highway into Montada (-3860, 2820), seed 4242, from above at eight in the
// morning, with the cars of the road on the street that leads them on.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => { G.Walk.dayT = 78; G.Wx.setMode(1); return [-3962, 2828, 175, 0, -1.0]; }`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'through', note: 1, title: '🛣️ The highway goes on through the village', steps: [...view(LOOK, 5), ...view(LOOK, 50, 6000)] }],
};
