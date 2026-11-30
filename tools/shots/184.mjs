// v184: the way to the house (the Road row of the World section): none, a track, a street, a highway
import { game, view } from './lib.mjs';
const P = way => ({ type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: [], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: ['forest'], biome: 'meadow', town: 1, life: ['people'], relief: [], way });
const above = view('G => [G.Walk.w.lot.sx / 2, -150, 135, 0, -.5]', 6, 30000, true);
const TITLE = { none: 'No road: the house stands in the wild', track: 'A dirt track through the trees', road: 'A street with sidewalks and neighbours', highway: 'A highway: shoulders, solid edge lines, fast traffic' };
export default {
  scenes: ['none', 'track', 'road', 'highway'].map(way => ({ id: way, start: ['size:1180,820', ...game(P(way), 4242)], shots: [{ name: 'way-' + way, title: TITLE[way], steps: above }] })),
};
