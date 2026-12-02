// v312: the big map stays with the list of places open after 🔍 (the flight to the map had shared its field with the list)
import { game, TOWN, LOAD } from './lib.mjs';
export default {
  scenes: [
    { id: 'phone', w: 430, h: 860, start: [...game(TOWN, 20261139), LOAD, 'G.Walk.act("mm"); 1', 'wait:6000'], shots: [
      { name: 'map-find', title: 'On a phone: the map with 🔍 open, the list of places under it', steps: ['document.querySelector("#bmap [data-bm=find]").click(); 1', 'wait:8000'] },
    ] },
  ],
};
