// build 539: the render bench by the wall clock, as on an iPhone (no timer of the graphics card there: Perf.gpu, src/game/98_perf.js).
// A timed frame starts on an idle card and is the mean of a few in a row; the table ends with the land's draws and triangles by level
// of detail. In headless Chrome the card is a software one: the table's shape is what the shot shows, not its milliseconds.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'gpu', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'gpu-bench-wall', note: 1, title: '?perf=gpu on a device without the card\'s timer: the wall time of a frame on an idle card, the parts of the frame, and the land by level of detail',
        steps: ["window.GB = 0; G.Perf.page = 1; G.Perf.run(['gpu'], { gpu: { wall: 1, burst: 2, rep: 1, settle: 2, redo: 6, parts: 5, views: ['street'] } }).then(r => { G.Perf.last = r; window.GB = 1; }, e => { G.Perf.say('error: ' + e); window.GB = 1; }); 1", 'until:window.GB === 1', 'wait:500'] },
    ] },
  ],
};
