// v392: the models of items (cars, people, catalog) are meshed by the Rust core (Core.box, mesh_box): the same quads as the JS twin,
// so the pictures are the pictures of before; they show the models that now come out of it.
import { game, TOWN } from './lib.mjs';
// sheet(L, px): models side by side on a plain background (each a thumbnail of the catalog renderer)
const LIB = `window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
const CARS = `(()=>{ const L = G.Lib.items.filter(it => it.cat === 'cars' && it.state === 2).slice(0, 28).map(it => [it, null]); return sheet(L, 160); })()`;
const PPL = `(()=>{ const L = []; for (let k = 0; k < 8; k++) for (let n = 0; n < 3; n++) { const it = G.Ppl.bake(G.Ppl.look(k, n)); L.push([it, null]); } return sheet(L, 160); })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:6000'],
  shots: [
    { name: 'models-cars', note: 1, title: 'Vehicles of the catalog, their models meshed by the Rust core', steps: [CARS, 'wait:5000'] },
    { name: 'models-people', note: 1, title: 'Townsfolk from parts: the same mesher, the same quads as the JS twin', steps: [PPL, 'wait:5000'] },
  ],
};
