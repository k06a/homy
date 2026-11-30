// v131: the catalog is a list of folders that grows out of its button: every folder stays in sight, one is open and scrolls
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [] };
const open = (nav, sub) => `(()=>{ G.Catalog.open(); G.Catalog.go('${nav}','${sub || ''}'); return 1 })()`;
const sc = (id, w, h, shots) => ({ id, w, h, dpr: 2, start: [...game(P, 7), 'G.Quality.lock = 3; 1'], shots: shots.map(([name, title, js, wait]) => ({ name: id + '-' + name, title, steps: [js, 'wait:' + (wait || 12000)] })) });
export default { scenes: [
  sc('phone', 393, 852, [
    ['folders', 'Phone: the list drops out of the catalog button; every folder is in sight, the open one shows its subfolders', open('c:living')],
    ['shelf', 'A subfolder is open: its items scroll between the folders above and below', open('c:living', 'sofa'), 25000],
    ['cultures', 'Cultures of the world is a folder too, each culture is a subfolder', open('w')],
    ['japan', 'Japan is open', open('w', 'jp'), 25000],
    ['favorites', 'Favourites are the first folder; its subfolders are your lists', open('fav')],
  ]),
  sc('phone-wide', 852, 393, [
    ['folders', 'Phone held sideways: the folders stand in two columns on the left, the open folder is on the right', open('c:kitchen', 'kapp'), 25000],
  ]),
  sc('tablet', 1024, 768, [
    ['folders', 'Tablet: one column of folders, the open one next to it', open('c:hobby', 'music'), 30000],
  ]),
] };
