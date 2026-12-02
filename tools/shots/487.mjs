// Build 487: borders as records (30_lv.js Lv.edge, 39_edge.js) and the endless railway loop of a region with one town (35_track.js Rail.make).
import { game, TOWN, LOAD, view } from './lib.mjs';
// the city alone in its railway region north-west of the home of seed 271828: [x, z, y]
const CITY = `(()=>{ const T = G.Walk.w.T, S = G.Rail.towns(T, -1, -1).S; const s = S[0]; window.CT = [s.x, s.z, s.y, s.R]; return s.name })()`;
export default {
  scenes: [
    { id: 'one-town', start: [...game({ ...TOWN, site: ['town'] }, 271828), LOAD],
      shots: [
        { name: 'one-town-region', note: 2, title: '🧊 Seed 271828: the city alone in its railway region, a kilometre from home, is built now. Before, the railway generator of this region ran for ever and the land around never came',
          steps: [CITY, ...view('G => { const [x, z, y, R] = CT; return [x, z + R + 380, y + 420, Math.PI, -.6] }', 0, 30000, true)] },
      ] },
  ],
};
