// Build 773: a ride that keeps to ways a car can turn along (Cruise.fold), tools/cruise.test.mjs. The place: the town on a hill where the line turned back
// at a fork and the van left the road (ride 217 of the week, from 480 s on), seen from behind and from above.
import { READY, ride } from './lib.mjs';
export default {
  start: ['wait:3000', `setTimeout(() => { location.search = '?drive&t=260880'; }, 50); 1`, 'wait:4000', READY, 'until:!!(G.Cruise.on && G.Cine.shot)', 'wait:10000'],
  shots: [
    { name: 'fork-behind', note: 1, title: '🛣️ The van keeps to the road', steps: ride('chase', 12, 600) },
    { name: 'fork-high', note: 1, title: '🛣️ The fork from above', steps: ride('high', 6, 600) },
  ],
};
