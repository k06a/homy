// The readers of single cells after they ask the land's doors (Land.cell / one / topOf, src/game/32_vox.js, docs/VOXTREE.md): the minimap's
// tops and the sea's mask of solids draw the same pictures. (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD, view } from './lib.mjs';
const SEA = { ...TOWN, site: ['sea'], biome: 'tropic', town: 0 };
export default {
  scenes: [
    { id: 'voxmap', w: 1000, h: 640, start: [...game(TOWN, 20261129), LOAD], shots: [
      { name: 'col-minimap', note: 1, title: 'The minimap by the house: the colour of every cell is the highest block of its column, found through the land (bricks of air passed in one step)', steps: ['G.Minimap.zoom(1); 1', 'wait:6000'] },
    ] },
    { id: 'voxsea', w: 1000, h: 640, start: [...game(SEA, 20261129), LOAD], shots: [
      { name: 'col-shore', note: 1, title: 'A house by the sea: the shore, the water and the road on the minimap come from the tops of the columns; the sea reads its solids through the same door', steps: [...view(`G => { const w = G.Walk.w, s = w.meta.spawn; return [s.x, s.z - 60, s.y + 26, 0, -0.5]; }`, 2, 8000), LOAD, 'wait:6000'] },
    ] },
  ],
};
