// v158: memory: catalog models are drawn on demand, every device has a memory budget the quality follows
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game(TOWN, 20261129), 'G.Walk.act("menu"); 1', 'wait:1500'],
  shots: [
    { name: 'menu-memory', title: 'The ☰ menu: the line with the frame counter ends with the memory the game counts and the budget of the device', steps: [] },
    { name: 'catalog-on-demand', title: 'The catalog: models and thumbnails are drawn when a shelf is opened, nothing is drawn in advance', steps: ['G.Walk.act("menu"); 1', 'wait:500', 'G.Catalog.open(); 1', 'wait:6000'] },
  ],
};
