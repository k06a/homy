// Build 775: the taxi slows down before a bend (Taxi.drive0 by Pilot.bend) and keeps to its lane round the double corner of a town (seed 4242
// at 15345,-18470), seen from above where its street turns twice.
import { game, TOWN, view } from './lib.mjs';
const LOOK = `G => [15338, -18470, 190, 0, -1.5]`;
export default {
  start: game(TOWN, 4242),
  shots: [{ name: 'corner', note: 1, title: '↪️ The double corner the taxi now takes on its lane', steps: view(LOOK, 20) }],
};
