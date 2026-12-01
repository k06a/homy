// The fishing hut picks its water by the seed: the sea (or the lake) behind the garden, or the river beside the lot
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 3, baths: 2, lot: 2, biome: 'meadow', town: 1, roof: 'any', style: 'any', extras: ['furnish'], yard: ['terrace', 'flowers'], water: [] };
const HUT = `document.querySelector('[data-k=outs][data-v=hut]').click(); 1`;
const SITE = ['sea', 'river'];
// from the lot's side of the hut, a little back and above, looking at it
const AT = (back, y, pitch) => `G=>{const w=G.Walk.w,r=w.T.hutRect(),cx=(r[0]+r[2])/2,cz=(r[1]+r[3])/2,lx=w.lot.sx/2,lz=w.lot.sz/2,d=Math.hypot(cx-lx,cz-lz),x=cx-(cx-lx)/d*${back},z=cz-(cz-lz)/d*${back}; return [x, z, ${y}, Math.atan2(cx-x, cz-z), ${pitch}]}`;
const pv = (id, seed, title, ms = 50000) => ({ id, w: 1180, h: 820, dpr: 1, start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}, { site: ${JSON.stringify(SITE)}, nb: 'any', outs: [] }); G.UIStart.otab = 'l'; G.UIStart.render(); G.UIStart.setSeed(${seed}); 1`, 'wait:15000'],
  shots: [{ name: id, title, steps: [HUT, 'wait:' + ms] }] });
const gm = (id, seed, title) => ({ id, w: 1280, h: 720, dpr: 1, start: [...game({ ...P, site: SITE, nb: 'any', outs: ['hut'] }, seed), 'G.Quality.lock = 6; 1'],
  shots: [{ name: id, title, steps: [...view(AT(70, 100, -.42), 2, 70000)] }] });
export default { scenes: [
  pv('preview-sea', 2, 'Sea and river, seed 2: the seed puts the hut on the sea behind the garden'),
  pv('preview-side-river', 1, 'Sea and river, seed 1: the seed puts the hut on the river beside the lot'),
  pv('preview-far-river', 10, 'Sea and river, seed 10: the river runs into the sea past the neighbours, the hut stands on it upstream of the mouth (the preview reaches out to it in exact voxels)', 150000),
  gm('game-sea', 2, 'In the game, seed 2: the hut at the end of the pier on the sea'),
  gm('game-side-river', 1, 'In the game, seed 1: the hut on the river by the walkway from the bank'),
  gm('game-far-river', 10, 'In the game, seed 10: the hut on the river above its mouth'),
] };
