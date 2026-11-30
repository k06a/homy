// ---------- item library: drawn from the descriptions inside the bundle ----------
// ITEM_DEFS (build/items/*.mjs, put into the bundle by the build) holds the description of every item; the models are
// drawn from them (bakeItem, 59_dsl.js) a few per frame, in the order of the catalog.
// the label of an item: its name and, for a variant, a second word (TAGS)
const itemName = (m, id) => trk(m.name, itemEn(id, m)) + (m.tag ? ' · ' + TAGS[m.tag] : '');
const VAR_GPU = 24;   // size variants that keep a mesh of their own on the GPU
const Lib = {
  items: ITEM_DEFS.slice().sort((a, b) => ITEM_CATS.indexOf(a.meta.cat) - ITEM_CATS.indexOf(b.meta.cat))
    .map((d, i) => ({ i, id: d.id, name: itemName(d.meta, d.id), cat: d.meta.cat, top: CAT_TOP[d.meta.cat], cul: d.meta.cul || '', emoji: d.meta.emoji || '', def: d, state: 1, meta: null, model: null, thumb: null })),
  byId: {},
  total: ITEM_DEFS.length,
  loaded: 0,
  done: true,   // every description is here from the start; `loaded` counts the models that are drawn
  next: 0,
  listeners: [],
  onChange(fn) { this.listeners.push(fn); },
  emit(it) { for (const f of this.listeners) f(it); },
  // draw one model from its description
  bake(it) {
    if (it.state !== 1) return;
    try {
      const b = bakeItem(it.def);
      if (typeof decodeItem === 'function') decodeItem(it, b.meta, b.chunks);
      it.state = 2;
    } catch (e) { it.state = 3; console.error('item', it.id, e); }
    if (!it.meta || !it.meta.rs) it.def = null;   // the description is kept only for an item that can be drawn at other sizes
    this.loaded++;
    this.emit(it);
  },
  // draw a few models per frame, so the loading is visible and there are no freezes
  pump(budgetMs) {
    const t = now();
    while (this.next < this.total && now() - t < budgetMs) this.bake(this.items[this.next++]);
  },
  // an item that is needed right now (the furniture of a house on the screen): drawn out of turn, so nothing waits for the whole library
  get(id) { const it = this.byId[id]; if (!it) return null; if (it.state === 1) this.bake(it); return it.state === 2 ? it : null; },
  // An item of another size (meta.rs; sz = [w, h, d] in voxels): a variant of it, drawn from the same description and kept per size.
  // A variant is an item like any other ({ meta, model, … } plus base — the catalog item, sz — its size), so an instance of it
  // needs no special care anywhere. Its vertices stay in memory (the furniture batches are built from them); its own mesh on the
  // GPU is made only when it is drawn on its own (a ghost, a moving part, a preview) and let go again when it is not (need, trim).
  vs: [],
  sized(it, sz) {
    it = it.base || it; if (!sz || !it.def || !it.meta || !it.meta.rs) return it;
    const s = fitSize(it.meta, sz), s0 = it.meta.size; if (s[0] === s0[0] && s[1] === s0[1] && s[2] === s0[2]) return it;
    const key = s.join('x'), V = it.vars || (it.vars = new Map()); let v = V.get(key);
    if (!v) {
      v = { i: it.i, id: it.id, base: it, sz: s, name: it.name, cat: it.cat, top: it.top, cul: it.cul, emoji: it.emoji, state: 2, meta: null, model: null, thumb: null, t: 0 };
      try { const b = bakeItem(it.def, s); decodeItem(v, b.meta, b.chunks); } catch (e) { console.error('item', it.id, key, e); return it; }
      V.set(key, v);
    }
    return v;
  },
  need(v) { const m = v.model; if (!m.mesh) { m.mesh = new Mesh(); m.mesh.upload(m.i16.buffer, m.nq); this.vs.push(v); this.trim(); } v.t = now(); },
  trim() {
    const L = this.vs; if (L.length <= VAR_GPU) return; const t = now() - 2000;
    L.sort((a, b) => b.t - a.t); while (L.length > VAR_GPU && L[L.length - 1].t < t) { const v = L.pop(); v.model.mesh.free(); v.model.mesh = null; }
  },
  // a new world: the sizes tried in the old one are forgotten (an instance that is still around keeps its own variant)
  forget() { for (const v of this.vs) { v.model.mesh.free(); v.model.mesh = null; } this.vs = []; for (const it of this.items) if (it.vars) it.vars.clear(); },
  text() { return this.total ? `📦 ${this.loaded}/${this.total}` : '📦 —'; },
  frac() { return this.total ? this.loaded / this.total : 1; },
};
for (const it of Lib.items) Lib.byId[it.id] = it;
// temporary loading strip on the top edge of the screen: follows the drawing of the models, then fades out and removes itself
{
  const bar = el('<div id="libload"><b></b><span></span></div>');
  $('#ui').appendChild(bar);
  const upd = () => {
    const done = Lib.done && Lib.loaded >= Lib.total;
    $('b', bar).style.width = (done ? 100 : Lib.frac() * 100).toFixed(1) + '%';
    $('span', bar).textContent = `${tr('📦 Библиотека', '📦 Library')} ${Lib.loaded}/${Lib.total}`;
    if (done && !bar.classList.contains('done')) { bar.classList.add('done'); setTimeout(() => bar.remove(), 1500); }
  };
  Lib.onChange(upd); upd();
}
