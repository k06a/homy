// v177: three seeds (house, lot, world) with a 🎲 per section on the start screen; the catalog tree with guide lines and shelf pictures
import { game, TOWN } from './lib.mjs';
const G0 = game(TOWN, 20261129), DICE = k => `(()=>{ G.UIStart.dice('${k}'); const d = G.UIStart.demo; d.auto = false; d.yaw = 3.75; return 1 })()`;
export default {
  start: [...G0.slice(0, 4), G0[G0.length - 1], `(()=>{ const d = G.UIStart.demo; d.auto = false; d.yaw = 3.75; return 1 })()`],
  shots: [
    { name: 'layers-start', title: 'The creation screen: a 🎲 beside House, Lot and World changes that layer only', steps: ['wait:20000'] },
    { name: 'layers-house', title: 'The 🎲 of the house: another house, the same lot and the same world', steps: [DICE('h'), 'wait:25000'] },
    { name: 'layers-world', title: 'The 🎲 of the world: another world around the same house and lot', steps: [DICE('w'), 'wait:25000'] },
    { name: 'catalog-tree', title: 'The catalog: the shelves of the open folder hang on guide lines, each with its own picture', steps: ['size:393,852', ...G0.slice(4, 7), `G.Walk.act('cat'); 1`, 'wait:9000'] },
  ],
};
