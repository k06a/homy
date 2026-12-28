// Build 768: the film of a ride (?drive, 98_film.js) and the puddles (19_puddle.js), tools/cruise.test.mjs. Each picture takes the idiom of
// the director it is named by (ride of lib.mjs).
import { RIDE, ride } from './lib.mjs';
const shot = (name, id, secs, note, title, at) => ({ name, note, title, steps: ride(id, secs, at) });
export default {
  start: RIDE,
  shots: [shot('ride-low', 'low', 4, 1, '🚗 Low at a wheel', 200), shot('ride-side', 'side', 5, 1, '🚗 From the side'), shot('ride-high', 'high', 7, 1, '🚗 From above'), shot('ride-drift', 'drift', 7, 1, '🚗 Round the car'),
    shot('puddle', 'puddle', 42, 2, '💧 A puddle in the rain'), shot('puddle-spray', 'puddle', 24, 2, '💧 Spray from the wheels')],
};
