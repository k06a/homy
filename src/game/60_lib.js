// ---------- item library: drawn from the descriptions inside the bundle ----------
// ITEM_DEFS (build/items/*.mjs, put into the bundle by the build) holds the description of every item; the models are
// drawn from them (bakeItem, 59_dsl.js) a few per frame, in the order of the catalog.
// the label of an item: its name and, for a variant, a second word (TAGS)
const itemName = (m, id) => trk(m.name, itemEn(id, m)) + (m.tag ? ' · ' + TAGS[m.tag] : '');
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
    it.def = null; this.loaded++;
    this.emit(it);
  },
  // draw a few models per frame, so the loading is visible and there are no freezes
  pump(budgetMs) {
    const t = now();
    while (this.next < this.total && now() - t < budgetMs) this.bake(this.items[this.next++]);
  },
  // an item that is needed right now (the furniture of a house on the screen): drawn out of turn, so nothing waits for the whole library
  get(id) { const it = this.byId[id]; if (!it) return null; if (it.state === 1) this.bake(it); return it.state === 2 ? it : null; },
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
