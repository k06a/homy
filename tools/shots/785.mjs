// Build 785: the acute corner in Valle Azzurro (-2400, 880), seed 4242, from above at eight in the morning: a car that turns right there swings over
// the middle line, and the one that comes the other way waits before the crossing.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => { G.Walk.dayT = 78; G.Wx.setMode(1); return [-2425, 905, 150, 0, -1.2]; }`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'corner', note: 1, title: '↩️ A van takes the acute corner, the others wait before it', steps: [...view(LOOK, 5), ...view(LOOK, 50, 6000)] }],
};
