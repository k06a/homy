// build 406: the frame rate controller no longer spends the picture on a ceiling it cannot move (69_quality.js: deaf steps, Quality.lim);
// the frame counter in ☰ → Screen shows the CPU and the GPU time of a frame (99_main.js GpuT) and 🔒 by the target under a ceiling.
// Headless Chrome runs at a fixed quality (Quality.lock), so the second picture shows the marker with the ceiling the controller would find
// under Safari's Low Power Mode (tools/fps.test.mjs finds it on a simulated 30 fps browser).
import { game, TOWN } from './lib.mjs';
const MENU = `(()=>{ const W=G.Walk, m=document.querySelector('#menu'); W.mtab='d'; if (m && m.classList.contains('hidden')) W.act('menu'); else W.menu(1); return 1 })()`;
export default {
  scenes: [
    { id: 'fps', start: [...game({ ...TOWN }, 20261129)], shots: [
      { name: 'fps-line', note: 2, title: 'The frame counter: the CPU time of a frame, the GPU time where the browser has a timer, the picture size and the target', steps: [MENU, 'wait:4000'] },
      { name: 'fps-ceiling', note: 1, title: 'Under a browser ceiling of 30 fps the target is 30 🔒 and the quality stays where it was', steps: ['G.Quality.lim=30; G.Quality.qd=G.Quality.cur(); 1', MENU, 'wait:4000'] },
    ] },
  ],
};
