// v190: close crosses drawn in white on a dark disc with a white ring, the same everywhere
import { game, TOWN } from './lib.mjs';
export default {
  start: ['size:393,852', ...game(TOWN, 20261129), 'wait:2000'],
  shots: [
    { name: 'close-map', title: 'The big map: the close cross and the cross of the point', steps: ["G.Walk.act('mm'); 1", 'wait:6000', 'tap:300,300', 'wait:1500'] },
    { name: 'close-friends', title: 'A panel: the same cross', steps: ["G.BigMap.close(); G.Walk.act('net-pals'); 1", 'wait:2500'] },
  ],
};
