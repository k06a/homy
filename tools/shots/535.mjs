// build 527: the render bench on a device (?perf=gpu, Perf.gpu in src/game/98_perf.js). The street of the home town: a still frame is
// drawn whole, with the draws of one system left out, with the shadows off and at a quarter of the pixels, by turns; the table says what
// each part costs and whose the draw calls and triangles are, the last line is the memory by part. In headless Chrome the card is a
// software one: the milliseconds here are a processor's, the table's shape is what the shot shows.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'gpu', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'gpu-bench', note: 1, title: '?perf=gpu: what the drawing of each system costs on this device, whose the draw calls and triangles are, and the memory by part',
        steps: ["window.GB = 0; G.Perf.page = 1; G.Perf.run(['gpu'], { gpu: { rep: 1, settle: 2, redo: 6, parts: 5, views: ['street'] } }).then(r => { G.Perf.last = r; window.GB = 1; }, e => { G.Perf.say('error: ' + e); window.GB = 1; }); 1", 'until:window.GB === 1', 'wait:500'] },
    ] },
  ],
};
