// build 426: the settlements of a region planned once for all the workers (StShare-shot), shown by the ?perf overlay right after a jump
// to a fresh region 12 km away: its last line has the workers' queues (columns and far tiles waiting and out, with their latencies).
// In headless Chrome the numbers are those of a software renderer.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'cold', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'perf-pool', note: 3, title: '?perf right after a jump to a fresh region: the line of the workers\' queues, how many columns and far tiles wait, how many are out and how long they take', steps: ["G.Perf.page = 1; G.Perf.live = 1; G.Perf.begin('live'); const p = G.Walk.p; G.Perf.put(p.x + 60000, p.y + 120, p.z, 0, -.6); 1", 'wait:6000'] },
    ] },
  ],
};
