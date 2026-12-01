// v321: the flight to the big map writes its start and end into the crash log (G.Log, ☰ → Screen and sound → 🧾)
import { game, TOWN, LOAD } from './lib.mjs';
export default {
  scenes: [
    { id: 'phone', w: 430, h: 860, start: [...game(TOWN, 20261139), LOAD, 'G.Walk.act("mm"); 1', 'wait:6000'], shots: [
      { name: 'map-open-phone', title: 'On a phone: the map after the flight (its start and end are in the crash log)', steps: ['wait:2000'] },
    ] },
  ],
};
