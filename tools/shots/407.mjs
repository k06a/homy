// build 407: the profiler of the performance pipeline (src/game/98_perf.js): ?perf shows the frame per system, live; ?perf=a,b runs the
// scripted scenarios and shows their report. In headless Chrome the numbers are those of a software renderer.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'perf', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'perf-live', note: 1, title: '?perf: the live overlay, the systems of the frame by their own time (mean and 95th percentile ms), the budgets, the frame rate and the CPU', steps: ["G.Perf.page = 1; G.Perf.live = 1; G.Perf.begin('live'); 1", 'wait:15000'] },
    ] },
  ],
};
