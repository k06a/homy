// v500: a fold in a wood. The shepherd and the dog find their way round trunks and windfall (Nav, Flock.walk in 72_flock.js), the sheep go
// round what stands in their way, and the generator gives every fold a drove way from its gate to its pasture (79_pen.js, PEN_WAY_GW).
// The fold deepest in a wood near home: the drove way from above at noon, the dog bringing the flock home along it at dusk, everybody in.
import { game, LOAD } from './lib.mjs';
import { P, HELP, PTS, pen, wake, dusk, dogCam, penned, penCam } from './463.mjs';
// the fold, its drove way and its pasture from straight above, the way across the picture
const wayCam = `(()=>{ if (!ST) return 'no pen'; const q = ST.q, T = G.Walk.w.T, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, mx = (cx + q.px) / 2, mz = (cz + q.pz) / 2, l = Math.hypot(q.px - cx, q.pz - cz), h = Math.max(90, (l + 80) * .58);
  eyeAt(mx + q.nz * 2, T.at(mx, mz) + h, mz - q.nx * 2, mx, q.y, mz); return 'way of ' + Math.round(l) + ' cells from ' + h.toFixed(0) + ' up'; })()`.replace(/\n/g, ' ');
// the gate and the first of the way from low over the pasture side: the trodden earth between the trees
const gateCam = `(()=>{ if (!ST) return 'no pen'; ${PTS} const o = G.Pen.at(P, 0, P.hd + 4, {}), k = .45, tx = o.x + (q.px - o.x) * k, tz = o.z + (q.pz - o.z) * k;
  return clearEye(tx, q.y + 1, tz, Math.atan2(q.px - o.x, q.pz - o.z) + .5, 46, 30, 1.2, [[o.x, q.y + 2, o.z], [tx, q.y + 1, tz]]); })()`.replace(/\n/g, ' ');
export default {
  start: [...game(P, 20261129), HELP, 'wait:3000'],
  shots: [
    { name: 'drove-way', note: 4, title: 'A fold in a wood from above: the trodden drove way runs from its gate to the pasture, and the wood keeps off it', steps: [pen('fold', 50, 12, 5000, 1), LOAD, wake, LOAD, wayCam, LOAD, 'wait:20000'] },
    { name: 'drove-way-gate', note: 4, title: 'The same way from the pasture side: bare earth between the trees, the gate at its end', steps: [gateCam, LOAD, 'wait:20000'] },
    { name: 'wood-dog-at-work', note: 1, title: 'At dusk the dog brings the flock home through the wood, round the trunks', steps: [pen('fold', 50, 18.6, 5000, 1), dusk, dogCam, LOAD, 'wait:20000'] },
    { name: 'wood-penned', note: 1, title: 'Everybody is in and the gate is shut', steps: [pen('fold', 50, 18.7, 5000, 1), penned, penCam, LOAD, 'wait:20000'] },
  ],
};
