// v141: the catalog's first folder, All: only pictures of every item
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [] };
const sc = (id, w, h, title) => ({ id, w, h, dpr: 2, start: [...game(P, 7), 'G.Quality.lock = 3; 1'], shots: [{ name: id + '-all', title, steps: [`(()=>{ G.Catalog.open(); G.Catalog.go('all'); return 1 })()`, 'wait:40000'] }] });
export default { scenes: [
  sc('phone', 393, 852, 'Phone: the first folder, All, shows only pictures of every item'),
  sc('tablet', 1024, 768, 'Tablet: the same folder next to the list'),
] };
