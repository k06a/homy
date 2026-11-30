// v130: the catalog is a tree (sections → shelves → items) with a "Cultures of the world" entrance; its button sits top left
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [] };
const open = nav => `(()=>{ G.Catalog.open(); G.Catalog.go('${nav}'); return 1 })()`;
const close = `(()=>{ G.Catalog.close(); return 1 })()`;
const sc = (id, w, h, shots) => ({ id, w, h, dpr: 2, start: [...game(P, 7), 'G.Quality.lock = 3; 1'], shots: shots.map(([name, title, js, wait]) => ({ name: id + '-' + name, title, steps: [js, 'wait:' + (wait || 9000)] })) });
export default { scenes: [
  sc('phone', 393, 852, [
    ['button', 'Phone: the catalog button is top left, next to the menu; the map stays top right', close, 20000],
    ['sections', 'The first page of the catalog: favourites, 15 sections and the cultures of the world', open('')],
    ['living-room', 'Inside a section: the strip of shelves on top, items below; the arrow leads back', open('c:living'), 25000],
    ['japan', 'Cultures of the world, Japan: everything Japanese from all the sections', open('w:jp'), 25000],
  ]),
  sc('phone-wide', 852, 393, [
    ['button', 'Phone held sideways: the same corner', close, 20000],
    ['egypt', 'Cultures of the world, Egypt', open('w:eg'), 25000],
  ]),
  sc('tablet', 1024, 768, [
    ['button', 'Tablet: the button next to the menu', close, 20000],
    ['music', 'Hobbies and sport on a tablet: instruments of many cultures on the Music shelf', `(()=>{ G.Catalog.open(); G.Catalog.go('c:hobby','music'); return 1 })()`, 30000],
    ['mexico', 'Cultures of the world, Mexico', open('w:mx'), 25000],
  ]),
] };
