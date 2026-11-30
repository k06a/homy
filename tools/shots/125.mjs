// The boathouse: a hut on stilts with a covered berth for the rowing boat, on the water nearest to the house
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, lot: 2, biome: 'meadow', town: 1, roof: 'any', style: 'any' };
// a look at the boathouse from the water side: the berth with the boat in front, the hut behind
const CAM = (du, dw, y, pitch) => `G=>{const T=G.Walk.w.T,h=T.hutPlan(),p=T.hutW(h.hx+${du},h.hz+${dw}),t=T.hutW(h.hx+13,h.hz+6); return [p[0], p[1], ${y}, Math.atan2(t[0]-p[0], t[1]-p[1]), ${pitch}]}`;
const BOAT = `(()=>{ const B=G.Boat; for(let i=0;i<120;i++) G.Walk.update(1/60); return B.c ? [B.c.x|0,B.c.z|0] : 'no boat' })()`;
const sc = (id, site, seed, title, cam) => ({ id, w: 1280, h: 720, dpr: 1, start: [...game({ ...P, site }, seed), 'G.Sea.max = 4; G.Quality.lock = 6; 1'], shots: [{ name: id, title, steps: [...view(cam, 2, 70000), BOAT, 'wait:6000'] }] });
export default { scenes: [
  sc('boathouse-sea', ['sea'], 4, 'By the sea: the boathouse stands in the water beside the pier behind the garden, the rowing boat lies in its covered berth', CAM(46, 42, 78, -.3)),
  sc('boathouse-river', ['river'], 1, 'A river past the side fence: a walkway from the bank leads to the boathouse on the river', CAM(46, 42, 78, -.3)),
  sc('boathouse-lake', ['lake', 'forest'], 2, 'A forest lake: the same boathouse on the lake', CAM(46, 42, 78, -.3)),
] };
