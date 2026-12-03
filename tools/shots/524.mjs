// build 524: memory the game did not count. The pictures are charts of soak runs (tools/leak.soak.mjs, PHONE=1, headless Chrome, seed
// 20261129; the numbers are embedded here, tools/leak.chart.mjs draws them) and the Memory row of the menu.
//   1. out to the start screen and into the world again: what the worker and the light kernel held, before (dashed) and now
//   2. 25 minutes of flights between five towns and the far map: the game's own count of the page's data and of the threads beside
//      what the browser says of the same
import { chart } from '../leak.chart.mjs';
import { game, TOWN } from './lib.mjs';
const RE = { before: { reenter: [{"wk":77.2,"wasm":26.7,"js":25.6},{"wk":104.4,"wasm":45.6,"js":25.7},{"wk":108.8,"wasm":45.6,"js":27.2},{"wk":116.2,"wasm":45.6,"js":27.4}] },
  after: { reenter: [{"wk":77.4,"wasm":26.7,"js":26.2},{"wk":53.7,"wasm":26.7,"js":26.2},{"wk":49,"wasm":26.7,"js":27.6},{"wk":46.3,"wasm":26.7,"js":28.1}] } };
const COUNT = { play: [{"pbr":56.5,"pown":64.9,"wbr":73.7,"wown":79.8,"mem":98.3},{"pbr":90.9,"pown":90.4,"wbr":84.1,"wown":83.3,"mem":135.3},{"pbr":102.7,"pown":87,"wbr":83.8,"wown":86.7,"mem":147.1},{"pbr":113.8,"pown":98.6,"wbr":88.8,"wown":89.7,"mem":145.8},{"pbr":111.7,"pown":105.3,"wbr":92.1,"wown":89.4,"mem":100.5},{"pbr":119,"pown":105.4,"wbr":76.2,"wown":75.1,"mem":100.8},{"pbr":123.8,"pown":113.6,"wbr":107.5,"wown":103.1,"mem":99.6}] };
const S_RE = [['wk', 'worker', '#e15759'], ['wasm', 'page kernels', '#f28e2b'], ['js', 'page JS heap', '#4e79a7']];
const S_CNT = [['pbr', 'page: browser', '#4e79a7'], ['pown', 'page: game', '#a0cbe8'], ['wbr', 'threads: browser', '#e15759'], ['wown', 'threads: game', '#ff9d9a']];
const size = svg => svg.match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);
const show = svg => `(()=>{ const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#fff'; d.innerHTML = ${JSON.stringify(svg)}; document.body.appendChild(d); return 1 })()`;
const scene = (id, name, title, note, svg) => { const [w, h] = size(svg); return { id, w, h, dpr: 2, shots: [{ name, title, note, steps: ['wait:3000', show(svg), 'wait:500'] }] }; };
export default { scenes: [
  scene('re', 'mem-reenter', 'Out to the menu and into the world again, three times: the worker kept every former land and the light kernel doubled (dashed); now the worker lets the land go and the kernel goes with its world (solid)', 2,
    chart(RE.before, RE.after, 'Entering the world again: what is held, MB', S_RE, { reenter: 'out to the menu and into the world again' })),
  scene('cnt', 'mem-count', 'The game now counts what JavaScript holds on the page and in the threads: its own count beside what the browser measures, over 25 minutes of flights between towns and the far map', 1,
    chart(COUNT, null, 'What the page and the threads hold: the browser and the game\'s own count, MB', S_CNT, { play: 'flights between five towns (rounds 1-3), the far map (4-6)' })),
  { id: 'phone', w: 430, h: 860, start: game(TOWN, 20261139), shots: [
    { name: 'mem-row', title: 'The Memory row of the System tab: the data of the page and of the threads beside the game count', note: 1,
      steps: ['wait:8000', `(()=>{const W=G.Walk; W.night=false; W.helpOn=false; W.mtab='s'; W.menu(1); return 1})()`, 'wait:3000'] },
  ] },
] };
