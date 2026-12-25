// Build 741: what belongs to a yard keeps its way in, and the corners of a road are arcs (tools/yardway.test.mjs, tools/roadturn.test.mjs).
// All in the critics' world 987654321: the farm of Haardrecht (79_bldg.js FARM_GATE_GW), a house on stilts of Bay Soleil (37_estate.js
// GATE_BACK_GW), the road past the corner of an airfield (35_roads.js RD_TURN_GW).
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['mount'], biome: 'meadow', town: 2, pets: 0 };
const FARM = 'G => [655, -425, G.Terr.prototype.at.call(G.Walk.w.terr, 655, -425) + 32, 0, -.4]', GATE = 'G => [-2867, -2606, G.Walk.w.terr.at(-2867, -2637) + 20, Math.PI, -.35]', ROAD = 'G => [5290, -1400, G.Walk.w.terr.at(5340, -1470) + 130, 2.5, -.95]';
export default {
  start: [...game(P, 987654321), ...view(FARM, 0, 60000), LOAD],
  shots: [
    { name: 'barn-behind-the-gate', note: 0, title: '🚜 The barn of a farm stands inside its fence, its door looks out of the gate', steps: [...view(FARM, 0, 30000), LOAD] },
    { name: 'gate-clear-of-the-stairs', note: 1, title: '🏝️ The gate of a house on stilts folds back from the stairs', steps: [...view(GATE, 0, 60000), LOAD] },
    { name: 'road-round-the-airfield', note: 2, title: '🛣️ A road turns round the corner of an airfield in an arc', steps: [...view(ROAD, 0, 60000), LOAD] },
  ],
};
