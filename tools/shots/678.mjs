// Build 678: one lane, the middle. The home street as a dirt track (two ruts with grass between): a car alone keeps to the middle of it,
// and two that meet move over to the sides and pass (Town.lz, Town.oneLane; the ways of the navigator: Navi.rln).
import { game, TOWN, view, LOAD } from './lib.mjs';
// the camera over the middle of the track, `back` cells behind where the cars were held (window.OLX), looking along the street
const at = (back, dy, pitch) => `(G) => { const s = G.Walk.w.meta.spawn; return [window.OLX - ${back}, G.dbg.ROAD.c, s.y + ${dy}, 1.5708, ${pitch}]; }`;
// cars of the street put on the track ([dir, cells from the home along the street, kind]), driven by the game itself until the first two are
// `gap` cells apart (or for `sec` seconds), then held where they are for the picture
const scene = (list, gap, sec) => `(() => { const T = G.Town, p = G.Walk.p, s = G.Walk.w.meta.spawn, R = G.dbg.ROAD; G.Fp.on = false; T.cars.splice(0);
  const C = ${JSON.stringify(list)}.map((q, i) => { const c = T.build(q[2], s.x + q[1], R.ln[q[0]], q[0] * Math.PI / 2, { solo: 1, seed: 41 + i }); if (T.cars.indexOf(c) < 0) T.cars.push(c); c.y = Math.floor(s.y); c.mode = 'lane'; c.dir = q[0]; c.v = 0; T.place(c, 0); return c; });
  for (let t = 0; t < ${sec}; t += 1 / 30) { T.update(1 / 30, p); for (let i = T.cars.length - 1; i >= 0; i--) if (!C.includes(T.cars[i])) T.cars.splice(i, 1); if (C.length > 1 && Math.abs(C[0].x - C[1].x) < ${gap}) break; }
  for (const c of C) { c.mode = 'park'; c.v = 0; } window.OLX = C.reduce((a, c) => a + c.x, 0) / C.length; return C.map(c => c.kind + ' ' + Math.abs(c.z - R.c).toFixed(1) + ' cells from the middle').join(', '); })()`.replace(/\n/g, ' ');
export default {
  start: ['size:900,560', ...game({ ...TOWN, road: 'track' }, 20261139), LOAD, 'wait:8000'],
  shots: [
    { name: 'onelane-alone', title: 'A dirt track is one lane: a car alone drives along its middle, in the ruts', note: 1, steps: [scene([[1, -330, 'car']], 0, 9), ...view(at(42, 13, -.33), 0, 8000)] },
    { name: 'onelane-meeting', title: 'Two that meet on a track move over to its sides, pass, and come back to the middle', note: 1, steps: [scene([[1, -330, 'car'], [-1, 60, 'car_van']], 34, 40), ...view(at(58, 15, -.3), 0, 8000)] },
    { name: 'onelane-bus', title: 'The same law for every kind: a bus on the track of the home street', note: 2, steps: [scene([[1, -330, 'car_bus']], 0, 9), ...view(at(60, 15, -.3), 0, 8000)] },
  ],
};
