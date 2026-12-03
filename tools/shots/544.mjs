// build 540: one queue of jobs builds the world (src/game/29_jobs.js), shown by the ?perf overlay right after a jump to a fresh region
// 12 km away: under the line of the workers' queues stands the line of the land's own queue (the jobs that wait, the columns to mesh,
// what was made, made late and cancelled, here and at the workers). In headless Chrome the numbers are those of a software renderer.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'jump', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'queue-after-jump', note: 4, title: '?perf right after a jump to a fresh region: the queue line shows the jobs that wait, how many were made and made late, and how many were cancelled here and at the workers (the work of the place left behind)', steps: ["G.Perf.page = 1; G.Perf.live = 1; G.Perf.begin('live'); const p = G.Walk.p; G.Perf.put(p.x + 60000, p.y + 120, p.z, 0, -.6); 1", 'wait:6000'] },
    ] },
  ],
};
