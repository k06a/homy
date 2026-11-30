// v187: with no road the neighbours near home stay as a hamlet in the wild
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: [], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, life: ['people', 'pet'], relief: [], way: 'none' };
export default {
  start: ['size:1180,820', ...game(P, 4242)],
  shots: [{ name: 'hamlet', title: 'Road: none, neighbours: many. The houses stand as a hamlet with no street between them', steps: view('G => [G.Walk.w.lot.sx / 2, -260, 200, 0, -.55]', 6, 30000, true) }],
};
