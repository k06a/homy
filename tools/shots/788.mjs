// Build 788: roads are marked where they meet, seed 20261129, from above at noon: the roundabout at (4505, -2983) with the give-way lines of its
// highways, the crossroads at (-3147, -8762), a junction of the city at (4142, -2243), and the highway that closes in to a street at the gate of a town at (579, -9193).
import { game, TOWN, view } from './lib.mjs';
const LOOK = (x, z, up) => `G => { G.Walk.dayT = 300; G.Wx.setMode(1); G.Fp.on = false; const T = G.Walk.w.T; return [${x}, ${z} - ${up} * .3, T.at(${x}, ${z}) + ${up}, 0, -1.28]; }`;
const shot = (name, note, title, x, z, up) => ({ name, note, title, steps: [...view(LOOK(x, z, up), 1), ...view(LOOK(x, z, up), 1, 40000, true)] });
export default {
  start: game(TOWN, 20261129),
  shots: [
    shot('ring', 1, '🛣️ A roundabout: who comes in gives way', 4505, -2983, 150),
    shot('crossroads', 1, '🛣️ The lesser road ends in a give-way line', -3147, -8770, 110),
    shot('town', 2, '🏘️ Streets that join another one end in a line', 4142, -2235, 130),
    shot('gate', 3, '🚜 A highway narrows to a street where it enters a town', 605, -9230, 130),
  ],
};
