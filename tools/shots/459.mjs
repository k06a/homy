// v459: dynamite on a phone stops at the power the phone's memory can afford (Boom.top, 79_boom.js)
import { game, TOWN, LOAD } from './lib.mjs';
const PHONE = `(()=>{ G.Mem.budget = 260; const W = G.Walk; W.setMode('boom'); G.Boom.setPow(1); for (let i = 0; i < 20; i++) W.act('pow+'); return 1 })()`;
export default {
  scenes: [
    { id: 'boomtop', w: 440, h: 796, start: [...game(TOWN, 20261129), LOAD, 'wait:5000'], shots: [
      { name: 'boom-phone-top', note: 1, title: 'A phone (260 MB): ➕ stops at power 10, a bigger blast would not fit its memory', steps: [PHONE, 'wait:1200'] },
    ] },
  ],
};
