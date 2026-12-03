// build 488: after a fast flight the land fills in (far tiles thrown away by the ray horizon are asked for again), and where it has not
// come yet the ray horizon paints no streaks. The world of the report, by its code; the flight and the waits draw nothing (lib.mjs)
import { byCode, NODRAW, DRAW, fastFlight, holdNear } from './lib.mjs';
const CODE = '01550971093c00411c700090118149088108000200000000000000009204910180';
const SETTLED = `until:(()=>{ const w = G.Walk.w; return !!window.T1 && (performance.now() - T1 > 120000 || !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && w._idle) })()`;
// higher, over the trees, for the picture
const LOOK = `(()=>{ window.gy += 70; G.Walk.p.pitch = -.3; return 1 })()`;
export default {
  start: byCode(CODE),
  shots: [
    { name: 'after-fast-flight', note: 1, title: 'Where a fast flight ended (830 m in 20 s, the view distance changing six times on the way): the land is all there a few seconds after the stop. Before this build the far tiles that were waiting at such a change were never asked for again, and the place stayed full of holes until the page was loaded anew',
      steps: [NODRAW, fastFlight(), 'until:!!window.T1', SETTLED, LOOK, 'wait:1500', DRAW, 'wait:8000'] },
    { name: 'land-on-its-way', note: 2, title: 'The same place from above with the near levels held back, as if they were still on their way: the far horizon shows the land it has and the haze of the sky in the holes, where it used to paint a fan of streaks from the point under the player',
      steps: [NODRAW, holdNear(140, -.75), 'wait:6000', DRAW, 'wait:8000'] },
  ],
};
