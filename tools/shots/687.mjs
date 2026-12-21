// Build 687: the distance is a second thing the frame buys (Quality.rb, tools/fps.test.mjs). A phone's picture at quality 1.5: the view
// that quality alone gives (1 km), and the same quality with a reach of ×8, which costs the memory next to nothing.
// And the world has no fog of war (tools/nofog.test.mjs): a flat world towards the horizon, where the bank of white billows stood.
import { game, TOWN, LOAD } from './lib.mjs';
const UP = `(()=>{const W=G.Walk,p=W.p; G.Quality.lock=1.5; G.Quality.rb=1; W.night=false; W.dayT=400; p.fly=true; p.y+=120; p.vy=0; p.pitch=-.12; return 1})()`;
export default {
  scenes: [
    { id: 'reach', w: 440, h: 796, dpr: 1, start: [...game(TOWN, 20261129)], shots: [
      { name: 'reach-1', note: 1, title: 'Quality 1.5 with no reach: the view ends a kilometre away', steps: [UP, 'wait:4000', LOAD, 'wait:2500', LOAD, 'wait:1500'] },
      { name: 'reach-8', note: 1, title: 'The same quality with a reach of ×8: the far shore, the town, the mountains', steps: ['G.Quality.rb=8; 1', 'wait:6000', LOAD, 'wait:3000', LOAD, 'wait:3000', LOAD, 'wait:2000'] },
    ] },
    { id: 'nofog', w: 440, h: 796, dpr: 1, start: [...game(TOWN, 20261129)], shots: [
      { name: 'flat-horizon', note: 2, title: 'A flat world towards the horizon: no bank of white billows hides the far shore', steps: [`(()=>{const W=G.Walk,p=W.p; G.Quality.lock=1.5; W.planet=0; W.night=false; W.dayT=400; p.fly=true; p.y+=60; p.vy=0; p.pitch=-.12; return 1})()`, 'wait:5000', LOAD, 'wait:2500', LOAD, 'wait:1500'] },
    ] },
  ],
};
