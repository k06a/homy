// Build 776: a driver at a sharp bend does not wait for those behind it (Pilot.cars), tools/pilotcars.test.mjs. The place: the square of the town
// where the vehicle of the ride stood before the bend near (15717, -18218) (ride 95 of the week, from 535 s on).
import { READY, ride } from './lib.mjs';
export default {
  start: ['wait:3000', `setTimeout(() => { location.search = '?drive&t=114505'; }, 50); 1`, 'wait:4000', READY, 'until:!!(G.Cruise.on && G.Cine.shot)', 'wait:8000'],
  shots: [
    { name: 'bend-behind', note: 1, title: '🚗 Through the town, towards the sharp bend', steps: ride('chase', 12, 600) },
    { name: 'bend-high', note: 1, title: '🚗 The square before the bend', steps: ride('high', 6, 600) },
  ],
};
