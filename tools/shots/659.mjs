// build 659: a point set on the big map by the end of the home street (35_roads.js Roads.nodes, tools/rdends.test.mjs). The world of
// the report: the cells of the road net round the player came from a worker, the road that runs on from the home street among them.
// The way to the point is found and the taxi tells its time (the picker under the mark).
import { byCode } from './lib.mjs';
const CODE = '015b87b3c27400407c0000a019114a0c0100001f00000000000000009a66070080';
const PUT = `(()=>{ const p = G.Walk.p; p.x = 1419; p.z = -33; p.y = 70; p.vy = 0; return 1 })()`;
const map = { id: 'route-point', w: 787, h: 964, start: [...byCode(CODE), PUT, 'wait:25000', 'G.BigMap.open(); 1', 'wait:8000', 'G.BigMap.point(1900, -400); 1', 'wait:6000', 'G.Navi.pick(G.Walk.w, 0); 1'], shots: [
  { name: 'route-on-map', title: 'A point set on the big map near the end of the home street: the way is drawn and the taxi tells its time (this threw an error before)', steps: ['wait:10000'] },
] };
export default { scenes: [map] };
