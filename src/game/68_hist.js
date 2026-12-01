// ---------- history of the player's edits: the Command pattern ----------
// A command is { e, n, box, cells, do(w), undo(w) }: e is its icon, n its label (a marked string, see tr), box the cells it touches
// [x0, y0, z0, x1, y1, z1] (the frame of the preview), cells its weight in the memory budget.
// Undo, redo, the history panel and the preview all walk the same list: Hist.at commands of Hist.list are applied to the world.
// A block command keeps a voxel diff in typed arrays (10 bytes per cell), never a snapshot of the world.
const Cmd = {
  // rec: [[x, y, z, old id, new id], ...]; kind: 'add' | 'del' | 'paint'
  blocks(kind, rec) {
    const n = rec.length, pos = new Int32Array(n * 3), was = new Uint16Array(n), to = new Uint16Array(n), box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) {
      const r = rec[i]; was[i] = r[3]; to[i] = r[4];
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = r[k]; if (r[k] < box[k]) box[k] = r[k]; if (r[k] > box[k + 3]) box[k + 3] = r[k]; }
    }
    const put = (w, ids) => { for (let i = 0; i < n; i++) w.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], ids[i]); };
    return {
      e: kind === 'del' ? '⛏️' : kind === 'paint' ? '🎨' : '🧱', box, cells: n,
      n: kind === 'del' ? tr('Блоки убраны: {0}', 'Blocks removed: {0}', n) : kind === 'paint' ? tr('Блоки покрашены: {0}', 'Blocks painted: {0}', n) : tr('Блоки поставлены: {0}', 'Blocks placed: {0}', n),
      do: w => put(w, to), undo: w => put(w, was),
    };
  },
  ibox(i) { const d = instDims(i.it, i.r, i.h); return [i.x, i.y, i.z, i.x + d[0] - 1, i.y + d[1] - 1, i.z + d[2] - 1]; },
  iname(i) { return (i.it.meta.emoji ? i.it.meta.emoji + ' ' : '') + i.it.name; },
  // a piece of furniture put into the world
  add(inst) { return { e: '🛋️', n: tr('Поставлено: {0}', 'Placed: {0}', this.iname(inst)), box: this.ibox(inst), cells: 1, do: w => w.addInst(inst), undo: w => w.removeInst(inst) }; },
  // ... taken away
  del(inst) { return { e: '🗑️', n: tr('Убрано: {0}', 'Removed: {0}', this.iname(inst)), box: this.ibox(inst), cells: 1, do: w => w.removeInst(inst), undo: w => w.addInst(inst) }; },
  // ... moved: old is the instance at the old place, inst the one at the new place
  mov(inst, old) { return { e: '✋', n: tr('Передвинуто: {0}', 'Moved: {0}', this.iname(inst)), box: this.ibox(inst), cells: 1, do: w => { w.removeInst(old); w.addInst(inst); }, undo: w => { w.removeInst(inst); w.addInst(old); } }; },
  // ... made another size (see Build.resize): old is the instance as it was. rz lets the next step of the same resizing join this one
  rsz(inst, old) { return { e: '↔️', n: tr('Изменён размер: {0}', 'Resized: {0}', this.iname(inst)), box: this.ibox(inst), cells: 1, rz: [inst, old], do: w => { w.removeInst(old); w.addInst(inst); }, undo: w => { w.removeInst(inst); w.addInst(old); } }; },
  // ... recoloured: from and to are its colour slots before and after
  col(inst, from, to) {
    const set = (w, s) => { inst.slots = s.map(x => x.slice()); instColors(inst); w.markInst(inst); Net.tint(inst); };
    return { e: '🎨', n: tr('Перекрашено: {0}', 'Recoloured: {0}', this.iname(inst)), box: this.ibox(inst), cells: 1, do: w => set(w, to), undo: w => set(w, from) };
  },
};

const Hist = {
  list: [], at: 0, cells: 0, MAX: 300, MAXC: 400000,   // at most 300 steps and 400 000 changed cells (about 4 MB) are remembered
  reset() { this.list = []; this.at = 0; this.cells = 0; },
  // a command that has just been done: everything that was undone before it is forgotten, the oldest steps leave when the budget is over
  push(c) {
    for (let i = this.at; i < this.list.length; i++) this.cells -= this.list[i].cells;
    this.list.length = this.at; this.list.push(c); this.at++; this.cells += c.cells;
    while (this.list.length > 1 && (this.list.length > this.MAX || this.cells > this.MAXC)) { this.cells -= this.list.shift().cells; this.at--; }
  },
  exec(w, c) { c.do(w); this.push(c); },
  undo(w) { if (!this.at) return null; const c = this.list[--this.at]; c.undo(w); return c; },
  redo(w) { if (this.at >= this.list.length) return null; const c = this.list[this.at++]; c.do(w); return c; },
  // the world as it was after k commands
  go(w, k) { k = Math.max(0, Math.min(this.list.length, k | 0)); while (this.at > k) this.undo(w); while (this.at < k) this.redo(w); },
};

// The history panel (hold ↩️): the newest step on top. A tap on a step shows the world as it was right after it and turns the view
// to the place of the change; the look costs nothing, because every step can be done and undone. "Keep this" leaves the world
// there, closing the panel in any other way puts it back to where it was when the panel opened.
const HistPanel = {
  root: null, from: 0,
  isOpen() { return !!this.root && !this.root.classList.contains('hidden'); },
  toggle() { this.isOpen() ? this.close() : this.open(); },
  open() {
    if (!this.root) { this.root = el('<div id="hist" class="px hidden"></div>'); Walk.hud.appendChild(this.root); addEventListener('resize', () => this.render()); }
    if (typeof BlockPal !== 'undefined') BlockPal.close();
    this.from = Hist.at; this.root.classList.remove('hidden'); this.render();
  },
  hide() { if (this.root) this.root.classList.add('hidden'); Walk.histBox = null; },
  close(keep) { if (!this.isOpen()) return; this.hide(); if (!keep && Hist.at !== this.from) Build.travel(this.from); },
  // how far to turn the view away from a point, [yaw, pitch], for it to be seen in the middle of the part of the screen the panel leaves free
  aim() {
    const R = this.root.getBoundingClientRect(), H = Walk.hud.getBoundingClientRect(), side = H.width > H.height, t = Math.tan(Walk.cam.fov / 2);
    return side ? [Math.atan(((R.left - H.left) / H.width - 1) * t * H.width / H.height), 0] : [0, -Math.atan((1 - (R.top - H.top + 80) / H.height) * t)];
  },
  render() {
    if (!this.isOpen()) return;
    const L = Hist.list, at = Hist.at, rows = [], hb = $('#bottom', Walk.hud).getBoundingClientRect(), H = Walk.hud.getBoundingClientRect();
    for (let k = L.length; k >= 1; k--) rows.push(`<button class="btn sm hr${k === at ? ' on' : k > at ? ' un' : ''}" data-act="h-go" data-k="${k}"><span>${L[k - 1].e}</span><span class="ht">${L[k - 1].n}</span></button>`);
    if (L.length) rows.push(`<button class="btn sm hr${at ? '' : ' on'}" data-act="h-go" data-k="0"><span>🌱</span><span class="ht">${tr('До всех этих действий', 'Before all these actions')}</span></button>`);
    // the panel leaves a part of the screen free for the look at the world: upright it takes the lower part above the bottom rows,
    // on a screen lying on its side the right part under the top row
    const side = H.width > H.height, top = side ? $('#tr', Walk.hud).getBoundingClientRect().bottom + 8 : H.top + H.height * .5;
    this.root.classList.toggle('side', side); this.root.style.bottom = Math.round(H.bottom - hb.top + 8) + 'px'; this.root.style.maxHeight = Math.round(Math.max(150, hb.top - 8 - top)) + 'px';
    this.root.innerHTML = `<div class="dhd"><div class="dn">${tr('🕘 История действий', '🕘 Action history')}</div><button class="xb btn sm" data-act="h-back"><i class="xx"></i></button></div>` +
      (L.length ? `<div class="hl scroll">${rows.join('')}</div>` + (at !== this.from ? `<div class="hf"><button class="btn sm go" data-act="h-keep">${tr('✅ Оставить так', '✅ Keep this')}</button><button class="btn sm" data-act="h-back">${tr('↩️ Как было', '↩️ As it was')}</button></div>` : `<div class="hn">${tr('Тапни шаг, чтобы увидеть мир сразу после него', 'Tap a step to see the world right after it')}</div>`)
        : `<div class="hn">${tr('Пока нет действий: поставь или убери блок или мебель', 'No actions yet: place or remove a block or a piece of furniture')}</div>`);
  },
};
