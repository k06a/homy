// Build 768: the film of a ride (?drive, 98_film.js) and the puddles (19_puddle.js), tools/cruise.test.mjs. The page opens itself at ?drive;
// each picture takes the idiom of the director it is named by, at the first place of the way where that shot can be had, and waits a moment.
import { READY } from './lib.mjs';
const SHOT = id => `(async()=>{ const c = G.Taxi.car, C = G.Cine, D = G.CINE_SHOTS['${id}']; for (let n = 0; n < 60; n++) { let S = { id: '${id}', D, a: [1, .4, .6, .5], T: 30 };
  if (D.at) S = C.stand(c, S, .1, C.env(c)); if (S) { C.next = null; C.job = null; C.take(S, c); return '${id} after ' + n; } await new Promise(r => setTimeout(r, 250)); } return 'no place for ${id}'; })()`;
const HOUR = h => `G.Walk.dayT = ${h}; 1`;   // (seconds of the clock of the day: 0 at seven in the morning)
const shot = (name, id, note, title, wait = 2600, at) => ({ name, note, title, steps: [...(at == null ? [] : [HOUR(at)]), 'wait:4000', SHOT(id), 'wait:' + wait] });
export default {
  start: ['wait:3000', `setTimeout(() => { location.search = '?drive'; }, 50); 1`, 'wait:4000', READY, 'until:G.Cruise.on && G.Cine.shot', 'wait:15000'],
  shots: [shot('ride-low', 'low', 1, '🚗 Low at a wheel', 5000), shot('ride-side', 'side', 1, '🚗 From the side', 6000), shot('ride-high', 'high', 1, '🚗 From above', 7000), shot('ride-drift', 'drift', 1, '🚗 Round the car', 6000),
    shot('puddle', 'puddle', 2, '💧 A puddle in the rain', 1700), shot('puddle-spray', 'puddle', 2, '💧 Spray from the wheels', 2900)],
};
