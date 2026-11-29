// ---------- item library: streamed from the tail of the bundle ----------
// The resources sit in the HTML after the game code as separate tags calling L(i,"base64") and arrive as the file downloads.
const Lib = {
  items: MANIFEST.map((m, i) => ({ i, id: m[0], name: LI && m[5] ? m[5] : m[1], cat: m[2], emoji: m[3], zsize: m[4], state: 0, meta: null, model: null, thumb: null })),
  byId: {},
  total: MANIFEST.length,
  loaded: 0,
  bytesTotal: MANIFEST.reduce((s, m) => s + m[4], 0),
  bytes: 0,
  done: false,
  queue: [],
  listeners: [],
  onChange(fn) { this.listeners.push(fn); },
  emit(it) { for (const f of this.listeners) f(it); },
  // process the queue a bit per frame, so the loading is visible and there are no freezes
  pump(budgetMs) {
    const t = now();
    let n = 0;
    while (this.queue.length && now() - t < budgetMs && n++ < 2) {
      const [i, b64] = this.queue.shift();
      const it = this.items[i];
      try {
        const raw = inflateRaw(b64bytes(b64));
        if (typeof decodeItem === 'function') decodeItem(it, raw);
        it.state = 2;
      } catch (e) { it.state = 3; console.error('item', it.id, e); }
      this.loaded++; this.bytes += it.zsize;
      this.emit(it);
    }
  },
  text() { return this.total ? `📦 ${this.loaded}/${this.total}` : '📦 —'; },
  frac() { return this.total ? this.loaded / this.total : 1; },
};
for (const it of Lib.items) Lib.byId[it.id] = it;
window.L = (i, b64) => {
  if (i < 0) { Lib.done = true; Lib.emit(null); return; }
  const it = Lib.items[i]; if (!it) return;
  it.state = 1; Lib.queue.push([i, b64]); Lib.emit(it);
};
// temporary loading strip on the top edge of the screen: follows the stream, then fades out and removes itself
{
  const bar = el('<div id="libload"><b></b><span></span></div>');
  $('#ui').appendChild(bar);
  const upd = () => {
    const done = Lib.done && Lib.loaded >= Lib.total;
    $('b', bar).style.width = (done || !Lib.bytesTotal ? 100 : Lib.bytes / Lib.bytesTotal * 100).toFixed(1) + '%';
    $('span', bar).textContent = `${tr('📦 Библиотека', '📦 Library')} ${Lib.loaded}/${Lib.total}`;
    if (done && !bar.classList.contains('done')) { bar.classList.add('done'); setTimeout(() => bar.remove(), 1500); }
  };
  Lib.onChange(upd); upd();
}
