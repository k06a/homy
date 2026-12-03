// build 549: the render bench on the view from above, one turn, which ends on the part that draws a quarter of the pixels (Perf.gpu,
// src/game/98_perf.js). The head of the table says the size the picture was measured at, not the quarter one left by the last part,
// and the bench hands the picture back at its own size. In headless Chrome the card is a software one: the table's shape and its
// head are what the shot shows, not its milliseconds.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'gpu', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'gpu-bench-size', note: 1, title: '?perf=gpu, the view from above after a turn that ends on the quarter picture: the head of the table gives the size the frame was measured at',
        steps: ["window.GB = 0; G.Perf.page = 1; G.Perf.run(['gpu'], { gpu: { wall: 1, burst: 2, rep: 1, settle: 2, redo: 6, parts: 5, views: ['above'] } }).then(r => { G.Perf.last = r; window.GB = 1; }, e => { G.Perf.say('error: ' + e); window.GB = 1; }); 1", 'until:window.GB === 1', 'wait:500'] },
    ] },
  ],
};
