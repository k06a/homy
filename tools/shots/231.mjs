// The fishing hut is a switch again: on, it stands on the water (preview, world, far view, minimap); off, it is not there
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 3, baths: 2, lot: 2, biome: 'meadow', town: 1, roof: 'any', style: 'any', extras: ['furnish'], yard: ['terrace', 'flowers'], water: [] };
const HUT = `document.querySelector('[data-k=outs][data-v=hut]').click(); 1`;
// from above the back of the lot, looking at where the hut stands (switched off: where it would stand)
const AT = (back, y, pitch) => `G=>{const w=G.Walk.w,T=w.T,r=T.hutRect()||new G.dbg.Terr(w.seed,w.lot.sx,w.lot.sz,Object.assign({},w.opt,{hut:1})).hutRect(),cx=(r[0]+r[2])/2,cz=(r[1]+r[3])/2,lx=w.lot.sx/2,lz=w.lot.sz/2,d=Math.hypot(cx-lx,cz-lz),x=cx-(cx-lx)/d*${back},z=cz-(cz-lz)/d*${back}; return [x, z, ${y}, Math.atan2(cx-x, cz-z), ${pitch}]}`;
const pv = (id, site, nb, seed, title) => ({ id, w: 1180, h: 820, dpr: 1, start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}, { site: ${JSON.stringify(site)}, nb: '${nb}', outs: [] }); G.UIStart.otab = 'l'; G.UIStart.render(); G.UIStart.setSeed(${seed}); 1`, 'wait:15000'],
  shots: [{ name: id + '-on', title: title + ': 🎣 on, the preview turns to the hut on the water', steps: [HUT, 'wait:50000'] }, { name: id + '-off', title: title + ': 🎣 off, no hut', steps: [HUT, 'wait:40000'] }] });
const gm = (id, site, nb, seed, on, title) => ({ id, w: 1280, h: 720, dpr: 1, start: [...game({ ...P, site, nb, outs: on ? ['hut'] : [] }, seed), 'G.Quality.lock = 6; 1'],
  shots: [{ name: id, title, steps: [...view(AT(70, 100, -.42), 2, 70000)] }] });
export default { scenes: [
  pv('preview-river', ['river'], 'street', 13, 'Preview, a river with neighbours'),
  pv('preview-sea', ['sea'], 'any', 11, 'Preview, on the beach'),
  gm('game-sea-on', ['sea'], 'any', 11, true, 'In the game by the sea, 🎣 on: the hut on stilts at the end of the pier, its roof on the minimap'),
  gm('game-sea-off', ['sea'], 'any', 11, false, 'The same world with 🎣 off: only the pier'),
  gm('game-river-on', ['river'], 'street', 13, true, 'In the game, a river with neighbours, 🎣 on: the hut on the river by the walkway from the bank'),
] };
