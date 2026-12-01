// v297: flying out of the body to the big map: the frames of the flight, held still at points of its time curve (BigMap.flHold)
import { game, TOWN, LOAD } from './lib.mjs';
const START = [...game(TOWN, 20261139), LOAD, 'wait:4000', 'G.Walk.p.pitch=0; G.BigMap.flHold=0; G.BigMap.open(); 1', 'wait:3000'];
const K = (k, ms = 8000) => [`G.BigMap.flHold=${k}; 1`, 'wait:' + ms];
export default {
  start: START,
  shots: [
    { name: 'fly-1-out', title: 'A quarter of the way: the camera has left the head and looks down at the body', steps: K(.16) },
    { name: 'fly-2-up', title: 'Half way: straight down over the house, rising', steps: K(.5) },
    { name: 'fly-3-high', title: 'Near the end: the view narrows into the map', steps: K(.9, 20000) },
    { name: 'fly-4-map', title: 'Landed in the map: the same picture, now without perspective', steps: ['G.BigMap.flHold=null; 1', 'wait:20000'] },
  ],
};
