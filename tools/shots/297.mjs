// the far horizon is always drawn by the ray (no 🔭 switch), and the big map keeps its real picture at middle and far scales
import { game, view, LOAD } from './lib.mjs';
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const FLY = [...view('G => [40, -60, 150, 2.6, -.12]', 0, 15000), LOAD, 'wait:20000', LOAD, 'wait:15000'];
const MAP = z => [`(()=>{ G.BigMap.open(); G.BigMap.zoom(${z}, null, null, true); return 1 })()`, 'wait:20000', LOAD, 'wait:20000', LOAD, 'wait:10000'];
export default {
  start: [...game(LAKE, 323441721), '(()=>{ G.Quality.lock=5; return 1 })()'],
  shots: [
    { name: 'ray-horizon', title: 'The far horizon by the ray, now the only mode: forests keep trunks and crowns, the view reaches twice as far', steps: FLY },
    { name: 'map-middle', title: 'The big map at a middle scale shows the real picture from above (with the ray it used to fall back to the schematic)', steps: MAP(24) },
    { name: 'map-far', title: 'The big map at a far scale: the real picture, too', steps: ['(()=>{ G.BigMap.zoom(64, null, null, true); return 1 })()', 'wait:20000', LOAD, 'wait:20000', LOAD, 'wait:10000'] },
  ],
};
