// ---------- history of the player's edits: the Command pattern ----------
// A command is { e, n, box, cells, do(w), undo(w) }: e is its icon, n its label (a marked string, see tr), box the cells it touches
// [x0, y0, z0, x1, y1, z1] (the frame of the preview), cells its weight in the memory budget.
// Undo, redo, the history panel and the preview all walk the same list: Hist.at commands of Hist.list are applied to the world.
// A block command keeps a voxel diff in typed arrays (10 bytes per cell), never a snapshot of the world.
// A growing list of cell changes (x, y, z, old id, new id) in typed arrays: 10 bytes a change. A JS array per change took about 90 bytes
// of the heap and twenty blasts of dynamite remember half a million of them. A change is addressed by its index (what push returns).
// The cells of one command lie near one another: x and z are kept from the first one (ox, oz) and y as it is, in 16 bits while they fit,
// in 32 bits from the first one that does not (a blast of the top power changes 1.4 million cells: 14 MB, not 22; tools/recs.test.mjs)
class Recs {
  constructor(m = 64) { this.n = 0; this.ox = null; this.oz = 0; this.p = new Int16Array(m * 3); this.a = new Uint16Array(m); this.b = new Uint16Array(m); }
  get length() { return this.n; }
  push(x, y, z, a, b) { if (this.n === this.a.length) this.size(this.n * 2); const i = this.n++; this.move(i, x, y, z); this.a[i] = a; this.b[i] = b; return i; }
  size(m) { const p = new this.p.constructor(m * 3), a = new Uint16Array(m), b = new Uint16Array(m), k = Math.min(m, this.n); p.set(this.p.subarray(0, k * 3)); a.set(this.a.subarray(0, k)); b.set(this.b.subarray(0, k)); this.p = p; this.a = a; this.b = b; this.n = k; }
  pack() { if (this.a.length > this.n + 16) this.size(this.n); }   // the slack of the doubling goes once nothing more is added
  x(i) { return this.p[i * 3] + this.ox; } y(i) { return this.p[i * 3 + 1]; } z(i) { return this.p[i * 3 + 2] + this.oz; } was(i) { return this.a[i]; } to(i) { return this.b[i]; }
  move(i, x, y, z) {
    if (this.ox === null) { this.ox = x; this.oz = z; }
    const j = i * 3, X = x - this.ox, Z = z - this.oz;
    if (this.p.BYTES_PER_ELEMENT === 2 && (X !== X << 16 >> 16 || Z !== Z << 16 >> 16 || y !== y << 16 >> 16)) this.p = Int32Array.from(this.p);   // one far away: 32 bits from now on
    this.p[j] = X; this.p[j + 1] = y; this.p[j + 2] = Z;
  }
  set(i, b) { this.b[i] = b; }
  get bytes() { return this.a.length * (4 + 3 * this.p.BYTES_PER_ELEMENT); }
  row(i) { return [this.x(i), this.y(i), this.z(i), this.a[i], this.b[i]]; }
  rows() { const o = []; for (let i = 0; i < this.n; i++) o.push(this.row(i)); return o; }   // for tests and pictures
  // A change that changes nothing writes nothing: a landing that never happened (set(i, 0): the piece crumbled on a body, went into
  // the water) is such a row, and its cell may be one another row of the command wrote since (a piece of thrown water that came to
  // lie there instead: a redo emptied that cell again, one cell of water short after a blast of power 10 on a beach)
  do(w) { const p = this.p, a = this.a, b = this.b, X = this.ox, Z = this.oz; for (let i = 0; i < this.n; i++) if (a[i] !== b[i]) w.set(p[i * 3] + X, p[i * 3 + 1], p[i * 3 + 2] + Z, b[i]); }
  undo(w) { const p = this.p, a = this.a, b = this.b, X = this.ox, Z = this.oz; for (let i = this.n - 1; i >= 0; i--) if (a[i] !== b[i]) w.set(p[i * 3] + X, p[i * 3 + 1], p[i * 3 + 2] + Z, a[i]); }
}

const Cmd = {
  // rec: [[x, y, z, old id, new id], ...]; kind: 'add' | 'del' | 'paint'
  // A block command is a diff that may grow after it was done: what its change brings down (gravity: 78_bear.js, 78_crash.js collapse) and
  // where that lands are added to the same command, so one undo step brings all of it back. The pickaxe, a crash, a blast, the crane
  // make the same kind of command. kind: 'del' (blocks taken away), 'add', 'paint'
  diff(e, kind = 'del') {
    return { e, n: '', kind, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cells: 0, rec: new Recs(), on: true, out: 0, ops: [], tq: 0,
      // ops: the things some cubes of which it changed (Cmd.swap; tq: how many cubes) and whatever else is not a block: done before the blocks, undone after them
      grow(from) {
        const R = this.rec, b = this.box, n = R.length;
        for (let i = from; i < n; i++) { const x = R.x(i), y = R.y(i), z = R.z(i); if (x < b[0]) b[0] = x; if (x > b[3]) b[3] = x; if (y < b[1]) b[1] = y; if (y > b[4]) b[4] = y; if (z < b[2]) b[2] = z; if (z > b[5]) b[5] = z; if (!R.to(i)) this.out++; }
        const add = n - this.cells; this.cells = n; if (Hist.list.indexOf(this) >= 0) Hist.cells += add;
        if (this.kind === 'del' && typeof Fix !== 'undefined') Fix.rec(this, from);   // a road or a house of the world broken: the builders will come (79_fix.js)
        this.n = this.kind === 'del' ? tr('Блоки убраны: {0}', 'Blocks removed: {0}', this.out + this.tq) : this.kind === 'paint' ? tr('Блоки покрашены: {0}', 'Blocks painted: {0}', n + this.tq) : tr('Блоки поставлены: {0}', 'Blocks placed: {0}', n);
      },
      do(w) { this.on = true; for (const o of this.ops) o.do(w); this.rec.do(w); if (this.fresh) this.fresh = 0; else if (this.kind === 'del' && typeof Fix !== 'undefined') Fix.rec(this, 0);   /* (done again: the builders hear of it again; the first time grow told them) */ if (typeof Dent !== 'undefined') Dent.redo(this); if (typeof Bear !== 'undefined') Bear.again(this); },
      undo(w) { this.on = false; this.rec.undo(w); if (typeof Crash !== 'undefined') Crash.cancel(this); if (typeof Dent !== 'undefined') Dent.undo(this); for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i].undo(w); },   // (the dents of the vehicle go back with the wall: 78_dent.js)
    };
  },
  // A THING IS MATTER (docs/ARCHITECTURE.md). The cubes of a thing as blocks of the world, each in the colour and the material of the
  // part of the model it belongs to, its moving parts as they stand at rest: → out (x, y, z, id, …); Q, when given, gets the number of
  // each cube in the model (what Lib.cut speaks of)
  cells(w, i, out = [], Q) {
    const ids = i.slots.map(s => w.bid(s[1] === MAT.glass || s[1] === MAT.water ? MAT.glass : s[1] || MAT.plain, s[0]));
    maskCells(i.it, i.r, (a, b, k, v, q) => { out.push(i.x + a, i.y + b, i.z + k, ids[Math.max(0, (v || 1) - 1)] || ids[0]); if (Q) Q.push(q); }, i.h, 1); return out;
  },
  // The thing with some of its cubes changed: Q — their numbers in the model, sl — null: they are taken, [colour, material]: they are made
  // of that block. → the instance that stands for it then (the same thing at the same place, open or shut as it was), null when no cube
  // of it is left, i itself when nothing changed
  recut(i, Q, sl) {
    const it = i.it, m = it.model, B = m.body, M = new Map(), c0 = it.cut || []; for (let k = 0; k < c0.length; k += 2) M.set(c0[k], c0[k + 1]);
    let slots = i.slots, v = 0, n = 0;
    if (sl) { let k = slots.findIndex(s => s[0] === sl[0] && s[1] === sl[1]); if (k < 0) { if (slots.length >= LIB_SLOTS) return i; slots = slots.concat([sl.slice()]); k = slots.length - 1; } v = k + 1; }
    for (const q of Q) if (B[q] && B[q] !== v) { M.set(q, v); n++; }
    if (!n) return i;
    if (!sl) { let left = 0; for (let q = 0; q < B.length; q++) if (B[q] && M.get(q) !== 0) left++; if (!left) return null; }
    const cut = []; for (const q of [...M.keys()].sort((a, b) => a - b)) cut.push(q, M.get(q));
    const nit = Lib.cut(it, cut); if (nit === it) return i;   // (not an item of the library: it has no drawing to change)
    const o = makeInst(nit, i.x, i.y, i.z, i.r, slots, i.vo, i.h); o.open = i.open; if (i.on) o.on = i.on; if (i.use) o.use = i.use; instColors(o); return o;
  },
  // … and the step of a command that puts it in the place of the thing as it was (b null: the thing is gone); now: the world is changed
  // here (a blast in the middle of its work), otherwise when the command is done
  swap(c, w, a, b, now, n) {
    c.ops.push({ do: W => { W.removeInst(a); if (b) W.addInst(b); }, undo: W => { if (b) W.removeInst(b); W.addInst(a); } }); c.tq += n | 0;
    const q = this.ibox(a), B = c.box; for (let k = 0; k < 3; k++) { if (q[k] < B[k]) B[k] = q[k]; if (q[k + 3] > B[k + 3]) B[k + 3] = q[k + 3]; }
    if (now) { w.removeInst(a); if (b) w.addInst(b); }
  },
  blocks(kind, rec) {   // rec: [[x, y, z, old id, new id], ...]; kind: 'add' | 'del' | 'paint'
    const C = this.diff(kind === 'del' ? '⛏️' : kind === 'paint' ? '🎨' : '🧱', kind);
    for (let i = 0; i < rec.length; i++) { const r = rec[i]; C.rec.push(r[0], r[1], r[2], r[3], r[4]); }
    C.grow(0); C.fresh = 1; return C;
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
  // at most 300 steps and 400 000 changed cells (about 4 MB) are remembered. The newest KEEP steps stay whatever they weigh, up to HARD
  // cells in all (16 MB): the budget takes the older ones (as an image editor keeps a least number of undo levels over its undo memory).
  // A blast of the top power is 1.4 million cells: alone it stayed, but the next step, be it four blocks of a fence that a car bumped
  // after the blast, pushed it out and the blast could not be taken back
  list: [], at: 0, cells: 0, MAX: 300, MAXC: 400000, KEEP: 8, HARD: 1600000,
  reset() { this.list = []; this.at = 0; this.cells = 0; if (typeof Flood !== "undefined") Flood.reset(); if (typeof Bear !== "undefined") Bear.reset(); },
  // a command that has just been done: everything that was undone before it is forgotten, the oldest steps leave when the budget is over
  push(c) {
    for (let i = this.at; i < this.list.length; i++) this.cells -= this.list[i].cells;
    const prev = this.list[this.at - 1]; if (prev && prev.rec && prev.rec.pack) prev.rec.pack();
    this.list.length = this.at; this.list.push(c); this.at++; this.cells += c.cells;
    while (this.list.length > 1 && (this.list.length > this.MAX || this.cells > (this.list.length > this.KEEP ? this.MAXC : this.HARD))) { this.cells -= this.list.shift().cells; this.at--; }
  },
  exec(w, c) { Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } this.push(c); },
  // c.wet: the water that ran into what the command opened (Flood); it goes first and comes back last. Undo and redo wake no water
  // Playing together the other devices ran their own water for this command (c.nk, 77_flood.js): one 'fu' message tells them to take it
  // back before the blocks come back, or to bring it back after them (Net.fu sends the blocks waiting first)
  undo(w) { if (typeof Boom !== 'undefined') Boom.finish(); if (!this.at) return null; const c = this.list[--this.at]; Flood.mute++; try { Flood.cancel(c); if (c.wet) c.wet.undo(w); if (c.nk) Net.fu(c.nk, 1); c.undo(w); } finally { Flood.mute--; } this.out(c); return c; },
  redo(w) { if (typeof Boom !== 'undefined') Boom.finish(); if (this.at >= this.list.length) return null; const c = this.list[this.at++]; Flood.mute++; try { c.do(w); if (c.wet) c.wet.do(w); if (c.nk) Net.fu(c.nk, 0); } finally { Flood.mute--; } this.out(c); return c; },
  // the blocks of a whole command came at once: whoever stands where they came is put out of them before taking a step inside (71_occ.js).
  // (The undo of a blast puts the ground back into its crater, and the truck that had come for the wreck was left under the ground: next
  // frame it broke its way out: a crash, which is a step of the history of its own, and a new step cuts off the blast that was taken back)
  out(c) { if (c.box && typeof Occ !== 'undefined' && typeof Town !== 'undefined') Occ.out(c.box); },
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
    for (let k = L.length; k >= 1; k--) rows.push(`<button class="btn sm hr${k === at ? ' on' : k > at ? ' un' : ''}" data-act="h-go" data-i="${k}"><span>${L[k - 1].e}</span><span class="ht">${L[k - 1].n}</span></button>`);
    if (L.length) rows.push(`<button class="btn sm hr${at ? '' : ' on'}" data-act="h-go" data-i="0"><span>🌱</span><span class="ht">${tr('До всех этих действий', 'Before all these actions')}</span></button>`);
    // the panel leaves a part of the screen free for the look at the world: upright it takes the lower part above the bottom rows,
    // on a screen lying on its side the right part under the top row
    const side = H.width > H.height, top = side ? $('#tr', Walk.hud).getBoundingClientRect().bottom + 8 : H.top + H.height * .5;
    this.root.classList.toggle('side', side); this.root.style.bottom = Math.round(H.bottom - hb.top + 8) + 'px'; this.root.style.maxHeight = Math.round(Math.max(150, hb.top - 8 - top)) + 'px';
    this.root.innerHTML = `<div class="dhd"><div class="dn">${tr('🕘 История действий', '🕘 Action history')}</div><button class="xb btn sm" data-act="h-back"><i class="xx"></i></button></div>` +
      (L.length ? `<div class="hl scroll">${rows.join('')}</div>` + (at !== this.from ? `<div class="hf"><button class="btn sm go" data-act="h-keep">${tr('✅ Оставить так', '✅ Keep this')}</button><button class="btn sm" data-act="h-back">${tr('↩️ Как было', '↩️ As it was')}</button></div>` : `<div class="hn">${tr('Тапни шаг, чтобы увидеть мир сразу после него', 'Tap a step to see the world right after it')}</div>`)
        : `<div class="hn">${tr('Пока нет действий: поставь или убери блок или мебель', 'No actions yet: place or remove a block or a piece of furniture')}</div>`);
  },
};
