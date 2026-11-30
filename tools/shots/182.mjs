// v182: the rebuilt ☰ menu (Walk.menu in src/game/70_walk.js): tiles for actions, settings by owner, the way out at the bottom
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game(TOWN, 20261129), 'size:393,852', 'wait:3000'],
  shots: [
    { name: 'menu-phone', title: 'The menu on a phone: six action tiles, then the world, the controls, sound and picture; Exit alone at the bottom', steps: ['G.Walk.menu(1); 1', 'wait:4000'] },
    { name: 'menu-wide', title: 'The same menu on a tablet', steps: ['size:1180,820', 'G.Walk.menu(1); 1', 'wait:5000'] },
  ],
};
