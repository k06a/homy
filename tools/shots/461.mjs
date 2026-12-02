// v461: dynamite on a phone reaches every power again (the cap of build 459 taken back, Anton)
import { game, TOWN, LOAD } from './lib.mjs';
const PHONE = `(()=>{ G.Mem.budget = 260; const W = G.Walk; W.setMode('boom'); G.Boom.setPow(1); for (let i = 0; i < 20; i++) W.act('pow+'); return 1 })()`;
export default {
  scenes: [
    { id: 'boomtop', w: 440, h: 796, start: [...game(TOWN, 20261129), LOAD, 'wait:5000'], shots: [
      { name: 'boom-phone-14', note: 1, title: 'A phone (260 MB budget): ➕ reaches power 14 again', steps: [PHONE, 'wait:1200'] },
    ] },
  ],
};
