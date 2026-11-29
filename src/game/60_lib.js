// ---------- библиотека предметов: потоковая загрузка из хвоста бандла ----------
// Ресурсы лежат в HTML после кода игры отдельными тегами с вызовом L(i,"base64") и приходят по мере скачивания файла.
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
  // обработка очереди — по кусочку за кадр, чтобы было видно, как грузится, и не было фризов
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
