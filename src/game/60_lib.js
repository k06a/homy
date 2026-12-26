// ---------- item library: drawn from the descriptions inside the bundle ----------
// ITEM_DEFS (build/items/*.mjs, put into the bundle by the build) holds the description of every item. A model is drawn
// from its description (bakeItem, 59_dsl.js) at the moment something first needs it: a house on the screen, the hand of
// the player, a thumbnail of the catalog. Drawing takes a millisecond or two, and a drawn model takes memory, so nothing
// is drawn in advance (all the models together are over a hundred megabytes) and models nobody has used for a while are
// freed again when together they take more than their share of the memory budget (Lib.trim).
// A BIG MODEL IS MADE BY A WORKER (docs/ARCHITECTURE.md). Drawing and meshing a model takes a millisecond or two for a chair and
// a second for an airliner; a second is a frozen picture. A model too big for a frame is asked of a worker of the pool
// (LodPool.bake), which draws it from its description (bakeItem), meshes it (decodeItem) and moves the buffers here; the page
// only makes the ItemModel of them. Whoever puts such a thing into the world on its own clock asks first and comes again
// (Lib.warm, Mill.it); who must have it this instant (a tap of the player) still makes it here.
// kinds: kind → key → { def — the description bakeItem draws, x — what else the asker wants back as it is } (null: not known here)
const Bake = {
  kinds: {}, jobs: new Map(), wait: 20000,   // ms an asker waits for a worker (one that was renewed or died never answers): then the model is made here
  late(t) { return now() - t > this.wait; },
  // A MAKER THAT COMES AGAIN (docs/ARCHITECTURE.md, "No model is drawn in a frame that can wait for it"): while fn runs, a model
  // that is not there and that a worker can draw is asked of the worker (by whoever owns the kind: Ppl.it) and another of its kind
  // stands in, so one pass asks for all of them at once; what fn made of stand-ins is dropped (null) and the maker comes again.
  // fn puts nothing into the world: only what it returns exists. who — the name of the thing being made: a pass that lacked something
  // is not made again while the workers are still drawing (a pass is work too: a train with its people takes some milliseconds).
  // Where nothing can stand in (a vehicle: its seats follow from its model) the pass ends there: Bake.lack().
  on: 0, miss: 0, lacked: false, held: new Map(), again: 1000, NOT: { lack: 1 },
  lack() { this.miss++; throw this.NOT; },
  soft(fn, who) {
    const h = who == null ? undefined : this.held.get(who); this.lacked = true; if (h !== undefined && this.jobs.size && now() - h < this.again) return null;
    const m = this.miss; this.on++; let r; try { r = fn(); } catch (e) { if (e !== this.NOT) throw e; } finally { this.on--; }
    this.lacked = this.miss > m; if (who != null) { if (this.lacked) this.held.set(who, now()); else this.held.delete(who); }
    return this.lacked ? null : r;   // (lacked: the pass, or the one it waits for, asked a worker for something)
  },
  // page: ask a worker; done(r) gets what make returns, or null when no worker made it (the asker makes it here). 0: no worker to ask
  ask(k, key, done) { const j = typeof LodPool !== 'undefined' ? LodPool.bake(k, key) : 0; if (j) this.jobs.set(j, { k, key, done }); return j; },
  got(m) {
    const J = this.jobs.get(m.j); if (!J) return; this.jobs.delete(m.j);
    if (m.err) Log.add('worker', 'bake ' + J.k + ' ' + J.key + ': ' + m.err);
    J.done(m.err || !m.r ? null : m.r);
  },
  // draw and mesh (in a worker, or here): { meta, x, o — the fields of the ItemModel, buf, nq }
  make(k, key) {
    const d = this.kinds[k] && this.kinds[k](key); if (!d) return null;
    const b = bakeItem(d.def), t = {}; decodeItem(t, b.meta, b.chunks, 1); const M = t.model, o = {};
    for (const f in M) if (!BAKE_OWN[f]) o[f] = M[f];
    M.free(); return { meta: b.meta, x: d.x || null, o, buf: M.buf, nq: M.nq };
  },
  // the answer of a worker: the buffers are moved, not copied
  serve(m) { const r = this.make(m.k, m.key); if (!r) return { j: m.j, bake: 1, r: null }; const tr = [r.buf, r.o.mask.buffer, r.o.hmap.buffer]; if (r.o.body !== r.o.mask) tr.push(r.o.body.buffer); return { j: m.j, bake: 1, r, tr }; },
  model(id, r) { const o = r.o; o.id = id; o.i16 = new Int16Array(r.buf); o.u8 = new Uint8Array(r.buf); return new ItemModel(r.buf, r.nq, o); },
};
// the look of a person (q: Ppl.look): one description for the page and for a worker (PPL, pplDraw: build/items/96_town.mjs)
Bake.kinds.ppl = q => { const mk = PPL.make(q); return { def: { id: 'npc_short', meta: { name: 'Сосед', cat: 'town', emoji: '🧍', size: mk.size, slots: PPL.slots }, fn: m => pplDraw(m, mk.size, mk.o) }, x: { hip: mk.hip } }; };
// a car put together from parts (key: kind~number, Cars.it): CAR of build/items/71_cars.mjs
Bake.kinds.car = key => { const j = key.lastIndexOf('~'), k = key.slice(0, j), mk = CAR.make(CAR.look(k, +key.slice(j + 1))); return { def: { id: k, meta: { name: 'Автомобиль', cat: 'cars', emoji: typeof TOWN_EMO !== 'undefined' && TOWN_EMO[k] || '🚗', size: mk.size, slots: mk.slots }, fn: mk.draw } }; };
const BAKE_OWN = { buf: 1, nq: 1, i16: 1, u8: 1, _mesh: 1, t: 1, bytes: 1, bsC: 1, bsR: 1, id: 1 };   // what an ItemModel makes of the rest itself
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
  // NO MODEL IS DRAWN IN A FRAME THAT CAN WAIT FOR IT (Bake). true: the model of `it` can be had now (it is drawn, or no worker can
  // make it); false while a worker draws it (asked here, once). A variant (another size, cubes taken) and an item that draws itself
  // are made here as before. No size is asked: what a drawing costs does not follow from the box of the model.
  warm(it) {
    if (!it || it._model || it.state !== 2 || it.redo || it.cut || it.base || !it.def || it.wk === 2) return true;
    if (it.wk === 1 && Bake.late(it.wkT)) it.wk = 2;
    if (!it.wk) it.wkT = now(), it.wk = Bake.ask('lib', it.id, r => {
      if (it.wk !== 1) return; it.wk = r ? 0 : 2; if (!r || it._model || it.state !== 2) return;
      it.meta.parts = r.meta.parts; it.model = Bake.model(it.id, r); this.live.push(it); this.bakes++;
    }) ? 1 : 2;
    return it.wk === 2;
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
// WHAT TOOK THE PLACE OF WHAT: a kind that left the game (docs/ARCHITECTURE.md, "The world has no religion") stays in saves, in the books of
// finds, in favourites and in what a guest sends; its old name leads to the kind that stands in its place (the same shelf, size and slots).
const OLD_ID = { angel: 'stone_owl', tulsi: 'basil', easter_eggs: 'painted_eggs', menorah: 'sparklers', xmas_pyramid: 'candle_carousel', ofrenda: 'flower_tiers', christmas_tree: 'new_year_tree',
  torii: 'garden_gate', daruma: 'kokeshi', pagoda: 'tea_pavilion', spirit_house: 'bird_table', chedi: 'stone_pineapple',
  'odd.torii': 'odd.moongate', 'venue.chapel': 'venue.commons' };
for (const k in OLD_ID) if (Lib.byId[OLD_ID[k]]) Lib.byId[k] = Lib.byId[OLD_ID[k]];

// the description of a catalog item by its id: a worker has them as the notes of the files (ITEM_WK, build/build.mjs)
Bake.kinds.lib = id => {
  let d = null; for (const F of ITEM_WK) if (F) for (const e of F) if (e.id === id) d = e;
  if (!d && Lib.byId[id]) d = Lib.byId[id].def;
  return d ? { def: d } : null;
};
