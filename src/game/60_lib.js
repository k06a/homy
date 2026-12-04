// ---------- item library: drawn from the descriptions inside the bundle ----------
// ITEM_DEFS (build/items/*.mjs, put into the bundle by the build) holds the description of every item. A model is drawn
// from its description (bakeItem, 59_dsl.js) at the moment something first needs it: a house on the screen, the hand of
// the player, a thumbnail of the catalog. Drawing takes a millisecond or two, and a drawn model takes memory, so nothing
// is drawn in advance (all the models together are over a hundred megabytes) and models nobody has used for a while are
// freed again when together they take more than their share of the memory budget (Lib.trim).
// the label of an item: its name and, for a variant, a second word (TAGS)
const itemName = (m, id) => trk(m.name, itemEn(id, m)) + (m.tag ? ' · ' + TAGS[m.tag] : '');
// `meta` and `model` of an item are made on first use. Code may keep an item for as long as it likes, but must reach the
// model through it every time (it.model, inst.it.model), never keep the model itself.
const LIB_SLOTS = 16;   // the colour slots an instance draws with (inst.cols, inst.mats)
const ItemProto = {
  get meta() { let m = this._meta; if (!m) { m = this._meta = itemMeta(this.def); itemLabel(this, m); } return m; },
  set meta(m) { this._meta = m; },
  get model() { let m = this._model; if (!m) { if (this.redo) this.redo(); else Lib.bake(this); m = this._model; } if (m) m.t = Lib.clock; return m; },   // redo — an item that is not of the catalog draws itself (a neighbour, see Ppl)
  set model(m) { this._model = m; },
};
const Lib = {
  items: ITEM_DEFS.slice().sort((a, b) => ITEM_CATS.indexOf(a.meta.cat) - ITEM_CATS.indexOf(b.meta.cat))
    .map((d, i) => Object.assign(Object.create(ItemProto), { i, id: d.id, name: itemName(d.meta, d.id), cat: d.meta.cat, top: CAT_TOP[d.meta.cat], cul: d.meta.cul || '', emoji: d.meta.emoji || '', def: d, state: 2, _meta: null, _model: null, thumb: null })),
  byId: {},
  total: ITEM_DEFS.length,
  loaded: ITEM_DEFS.length,   // every description is here from the start, so the library is ready at once (kept for the code and the tests that wait for it)
  done: true,
  clock: 0, live: [], bakes: 0, frees: 0,
  listeners: [],
  onChange(fn) { this.listeners.push(fn); },
  emit(it) { for (const f of this.listeners) f(it); },
  // draw the model of an item from its description
  bake(it) {
    if (it.state !== 2 || it._model) return;
    try {
      const b = bakeItem(it.def), m = it.meta; m.parts = b.meta.parts; if (it.cut) cutChunks(m.parts, b.chunks, m.size, it.cut);
      decodeItem(it, m, b.chunks, true); this.live.push(it); this.bakes++;
    } catch (e) { it.state = 3; console.error('item', it.id, e); }
  },
  // An item of another size (meta.rs; sz = [w, h, d] in voxels): a variant of it with the same drawing code, kept per size. A variant
  // is an item like any other (its model is drawn on first use and freed when unused) plus base — the catalog item, sz — its size,
  // so an instance of it needs no special care anywhere.
  sized(it, sz) {
    it = it.base || it; const m0 = it.def && it.def.meta; if (!sz || !m0 || !m0.rs) return it;
    const s = fitSize(m0, sz), s0 = m0.size; if (s[0] === s0[0] && s[1] === s0[1] && s[2] === s0[2]) return it;
    const key = s.join('x'), V = it.vars || (it.vars = new Map()); let v = V.get(key);
    if (!v) { v = Object.assign(Object.create(ItemProto), { i: it.i, id: it.id, name: it.name, cat: it.cat, top: it.top, cul: it.cul, emoji: it.emoji, def: sizedDef(it.def, s), state: 2, _meta: null, _model: null, thumb: null, base: it, sz: s }); V.set(key, v); }
    return v;
  },
  // A THING IS MATTER (docs/ARCHITECTURE.md): an item some cubes of which were taken or made of another block (cut: see cutChunks, 62_items.js)
  // is a variant of it as one of another size is: the same drawing with those cubes changed, kept per list of changes, an item like any
  // other, so its moving parts move, a tap opens it and it is saved, sent and undone as every thing is. it: the catalog item or a variant
  // of another size. A cube made of a block the item has no colour slot for gets a slot of its own (the instance keeps its colour and
  // material with the others: LIB_SLOTS at most)
  cut(it, cut) {
    if (!cut || !cut.length || !it.def) return it;
    const b = it.base || it, src = it.cut ? b.vars.get(it.src) || b : it, key = (src.sz ? src.sz.join('x') : '') + '#' + cut.join(','), V = b.vars || (b.vars = new Map()); let v = V.get(key);
    if (!v) {
      v = Object.assign(Object.create(ItemProto), { i: b.i, id: b.id, name: b.name, cat: b.cat, top: b.top, cul: b.cul, emoji: b.emoji, def: src.def, state: 2, _meta: null, _model: null, thumb: null, base: b, sz: src.sz, cut: cut.slice(), src: src.sz ? src.sz.join('x') : '' });
      let n = 0; for (let k = 1; k < cut.length; k += 2) if (cut[k] > n) n = cut[k];
      const S = v.meta.slots; while (S.length < Math.min(n, LIB_SLOTS)) S.push([tr('Блок', 'Block'), '#888888', MAT.plain, 1, 'Block']);
      V.set(key, v);
    }
    return v;
  },
  // how much memory drawn models may take: a tenth of the budget of the device
  cap() { return Mem.budget * 1048576 * .1; },
  mem() { let n = 0; for (const it of this.live) { const m = it._model; n += m.bytes + (m._mesh ? m._mesh.bytes : 0); } return n; },
  // Called once a second. Over the cap, the models that were not used for the longest time are freed, oldest first; a
  // model used within the last ten seconds stays whatever the cap says (it would be drawn again at once).
  trim(t) {
    this.clock = t; const L = this.live; let n = this.mem(); const cap = this.cap(); if (n <= cap) return;
    L.sort((a, b) => a._model.t - b._model.t);
    let k = 0; for (; k < L.length && n > cap; k++) { const m = L[k]._model; if (t - m.t < 10) break; n -= m.bytes + (m._mesh ? m._mesh.bytes : 0); m.free(); L[k]._model = null; this.frees++; }
    if (k) L.splice(0, k);
  },
  // an item by its id, or null when there is no such item
  get(id) { const it = this.byId[id]; return it && it.state === 2 ? it : null; },
  text() { return `📦 ${this.total}`; },
  frac() { return 1; },
};
for (const it of Lib.items) Lib.byId[it.id] = it;
