// v180: the big map (src/game/73_minimap_big.js): a tap on the minimap opens it, a tap on it sets a point the minimap leads to
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game(TOWN, 20261129), 'size:393,852', 'wait:3000'],
  shots: [
    { name: 'map-phone', title: 'The big map on a phone: north is up, a tap has set a point, the line and the distance lead to it', steps: [, 'wait:12000', 'tap:300,300', 'wait:3000'] },
    { name: 'map-minimap', title: 'Back in the game the minimap shows an arrow to the point and the distance', steps: [, 'wait:4000'] },
    { name: 'map-wide', title: 'A wider scale on a tablet', steps: ['size:1180,820', , 'wait:25000'] },
  ],
};
