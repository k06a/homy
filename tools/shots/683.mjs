// Build 683: the sky has a curve of its own (tools/skycurve.test.mjs). A phone's picture at quality 1.5 (a view of 1 km), the little
// planet on: the clouds stand in the sky over the horizon, where they used to come down to it as a white wall.
import { game, TOWN, LOAD } from './lib.mjs';
const UP = `(()=>{const W=G.Walk,p=W.p; G.Quality.lock=1.5; W.night=false; W.dayT=400; p.fly=true; p.y+=120; p.vy=0; p.pitch=-.04; return 1})()`;
export default {
  scenes: [
    { id: 'sky', w: 440, h: 796, dpr: 1, start: [...game(TOWN, 20261129)], shots: [
      { name: 'sky-over-the-sea', note: 1, title: 'A short view on the little planet: the clouds stay high over the horizon of the sea', steps: [UP, 'wait:4000', LOAD, 'wait:2500', LOAD, 'wait:1500'] },
      { name: 'sky-over-the-wood', note: 1, title: 'The same over the wood: no white wall behind the trees', steps: [`(()=>{G.Walk.p.yaw+=2.1; return 1})()`, 'wait:3000', LOAD, 'wait:1500'] },
    ] },
  ],
};
