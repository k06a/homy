// Build 699: the resolution of the picture is the player's slider (Quality.pick, tools/fps.test.mjs). A phone-sized screen (440×796 at
// 3 device pixels a point): the ☰ menu on its picture tab with the slider at the default (660×1194, a game pixel of 2×2 screen pixels)
// and at its far end (189×342, 7×7). An automated page keeps one fixed picture (Quality.lock), so the pictures free it first.
import { game, TOWN } from './lib.mjs';
const OPEN = `(()=>{ G.Quality.lock = null; G.Walk.mtab = 'd'; G.Walk.menu(); return 1 })()`;
const FAR = `(()=>{ const r = document.querySelector('[data-rng=res]'); r.value = r.max; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return 1 })()`;
export default {
  scenes: [
    { id: 'slider', w: 440, h: 796, dpr: 3, start: [...game(TOWN, 20261139)], shots: [
      { name: 'resolution-slider', note: 1, title: 'The Resolution ↔ FPS slider in ☰ at its default: half the screen pixels each way', steps: [OPEN, 'wait:4000'] },
      { name: 'resolution-slider-fps-end', note: 1, title: 'The same slider at the FPS end: the coarsest picture, about a fiftieth of the screen pixels to draw', steps: [FAR, 'wait:5000'] },
    ] },
  ],
};
