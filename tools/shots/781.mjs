// Build 781: a viewer of the ride is seated in the street the ride is in, not on the next long straight road (Tour.straight), tools/tour.test.mjs.
// The place: the town near (15334, -18462) (ride 95 of the week, from 530 s on).
import { READY, ride } from './lib.mjs';
export default {
  start: ['wait:3000', `setTimeout(() => { location.search = '?drive&t=114530'; }, 50); 1`, 'wait:4000', READY, 'until:!!(G.Cruise.on && G.Cine.shot)', 'wait:4000'],
  shots: [
    { name: 'town-seat', note: 1, title: '⏱️ The ride joined in the streets of a town', steps: ride('chase', 12, 600) },
  ],
};
