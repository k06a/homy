// v391: the models of items (cars, people, catalog) are meshed by the Rust core (Core.box, mesh_box): the same quads as the JS twin,
// so the pictures are the pictures of before; they show the models that now come out of it.
import { game, TOWN } from './lib.mjs';
// sheet(L, px): models side by side on a plain background (each a thumbnail of the catalog renderer)
const LIB = `window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
const CARS = `(()=>{ const C = G.Cars, L = [], K = ['car', 'car_mini', 'car_van', 'car_pickup', 'car_xl', 'car_tri', 'car_monster']; let h = 7;
  for (let i = 0; i < 24; i++) { const k = K[i % K.length], it = C.it(k, (i * 13) % 12); L.push([it, C.slots(it, h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b) >>> 0)]); }
  return sheet(L, 200); })()`.replace(/\n/g, ' ');
const PPL = `(()=>{ const L = []; for (let k = 0; k < 8; k++) for (let n = 0; n < 3; n++) { const it = G.Ppl.bake(G.Ppl.look(k, n)); L.push([it, null]); } return sheet(L, 200); })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:6000'],
  shots: [
    { name: 'models-cars', note: 1, title: 'Car looks put together from parts, each meshed by the Rust core when it first drives into the street', steps: [CARS, 'wait:5000'] },
    { name: 'models-people', note: 1, title: 'Townsfolk from parts: the same mesher, the same quads as the JS twin', steps: [PPL, 'wait:5000'] },
  ],
};
