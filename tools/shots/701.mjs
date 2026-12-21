// Build 701: the row of the picture slider names its ends (the size on the left, the measured frames a second on the right) and the
// separate slider of a rate to hold is gone (tools/fps.test.mjs). A phone-sized screen, the ☰ menu on its picture tab.
import { game, TOWN } from './lib.mjs';
const OPEN = `(()=>{ G.Quality.lock = null; G.Walk.mtab = 'd'; G.Walk.menu(); return 1 })()`;
export default {
  scenes: [
    { id: 'slider', w: 440, h: 796, dpr: 3, start: [...game(TOWN, 20261139)], shots: [
      { name: 'picture-slider-row', note: 1, title: 'The picture slider: its size on the left, the frames a second on the right, no second slider', steps: [OPEN, 'wait:4000'] },
    ] },
  ],
};
