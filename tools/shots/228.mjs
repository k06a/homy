// The fishing hut always appears: in the preview by the water, in a full garden without water, on the river behind a row of neighbours
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 3, baths: 2, lot: 2, biome: 'meadow', town: 1, roof: 'any', style: 'any', extras: ['furnish'], yard: ['terrace', 'flowers'] };
// a camera aimed at the boathouse on the water (Terr.hutPlan), from the house side
const BOAT = (du, dw, y, pitch) => `G=>{const T=G.Walk.w.T,h=T.hutPlan(),p=T.hutW(h.hx+${du},h.hz+${dw}),t=T.hutW(h.hx+6,h.hz+6); return [p[0], p[1], ${y}, Math.atan2(t[0]-p[0], t[1]-p[1]), ${pitch}]}`;
// a camera aimed at the hut in the garden (w.lot.meta.outs)
const YARD = (dx, dz, y, pitch) => `G=>{const o=G.Walk.w.lot.meta.outs.find(o=>o.k==='hut'),cx=(o.x0+o.x1)/2,cz=(o.z0+o.z1)/2,x=cx+${dx},z=cz+${dz}; return [x, z, ${y}, Math.atan2(cx-x, cz-z), ${pitch}]}`;
const SAY = `(()=>{const m=G.Walk.w.lot.meta; console.log('outs:', (m.outs||[]).map(o=>o.k).join(',')); return 1})()`;
export default { scenes: [
  { id: 'preview-lake', w: 1180, h: 820, dpr: 1, start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify({ ...P, site: ['lake'], outs: [], water: [] })}); G.UIStart.otab = 'l'; G.UIStart.render(); G.UIStart.setSeed(4); 1`, 'wait:15000', 'until:G.UIStart.demo.land && G.UIStart.demo.land._idle'],
    shots: [{ name: 'preview-lake', title: 'The world creation screen by a lake: the fishing hut on the water is seen behind the house, its button lights up by itself and a tap tells where it is', steps: [`document.querySelector('[data-k=outs][data-v=hut]').click(); 1`, 'wait:2500'] }] },
  { id: 'full-garden', w: 1280, h: 720, dpr: 1, start: [...game({ ...P, lot: 0, site: ['town'], nb: 'street', outs: ['shed', 'hut', 'bath'], water: ['pool', 'pond'] }, 7919), SAY],
    shots: [{ name: 'full-garden', title: 'A 200 m² lot with a pool, a pond, a garden house, a bathhouse and the fishing hut: the lot got a little deeper so everything fits', steps: [...view(YARD(-30, -36, 105, -.55), 1, 60000)] }] },
  { id: 'river-street', w: 1280, h: 720, dpr: 1, start: [...game({ ...P, site: ['river'], nb: 'street', outs: ['hut'], water: [] }, 5), 'G.Quality.lock = 6; 1'],
    shots: [{ name: 'river-street', title: 'Neighbours next door and a river: the river runs behind the whole row of houses, and the fishing hut stands on it at the end of the boardwalk', steps: [...view(BOAT(-24, -46, 100, -.4), 2, 70000)] }] },
] };
