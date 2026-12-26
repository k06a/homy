// ---------- history of the player's edits: the Command pattern ----------
// A command is { e, n, box, cells, do(w), undo(w) }: e is its icon, n its label (a marked string, see tr), box the cells it touches
// [x0, y0, z0, x1, y1, z1] (the frame of the preview), cells how many cells it changed.
// Undo, redo, the history panel and the preview all walk the same list: Hist.at commands of Hist.list are applied to the world.
// A block command keeps a voxel diff in typed arrays (10 bytes per cell), never a snapshot of the world, and once it is over a packed
// one (well under a byte a cell). The memory of the history is counted in the bytes it really holds.
// ---- a finished step, packed ----
// What a step changed, as bytes: per chunk of 16³ the net change of every cell (what it held before the step, what it holds after it) as
// runs of equal changes along x, over a palette of the changes (id before, id after). Neighbours change alike (a crater is rows of the
// same earth taken away), so a blast is 0.2 to 0.7 bytes a cell instead of 10 (measured: docs/ARCHITECTURE.md, "A finished step").
// Not kept as a difference from the land the seed makes: 72 to 99 % of the ids before are the seed's, but the palette holds them already;
// leaving them out saves 0 to 35 % more and an undo would have to generate the land again in a frame (60 to 180 ms).
// Bytes: the palette (n, then a, b·2 + via), the chunks (n, then each: its step from the last one, its own palette, how many cells, runs).
// A run: one byte (the change and up to 15 cells) while a chunk knows at most 15 changes, else two numbers. Numbers are LEB128 varints.
class CellOut {
  constructor() { this.b = new Uint8Array(512); this.n = 0; this.ids = new Map(); this.pal = []; this.k = 0; this.x = this.y = this.z = 0; }
  u(v) { if (this.n + 8 > this.b.length) { const b = new Uint8Array(this.b.length * 2); b.set(this.b); this.b = b; } while (v > 127) { this.b[this.n++] = v % 128 | 128; v = Math.floor(v / 128); } this.b[this.n++] = v; }
  s(v) { this.u(v < 0 ? -2 * v - 1 : 2 * v); }
  // the number (from 1) of the change a → b; via 1: the cell stood empty between (the block was taken, another came to lie there)
  id(a, b, via) { const k = (a * 65536 + b) * 2 + via; let i = this.ids.get(k); if (!i) { this.pal.push(a, b * 2 + via); this.ids.set(k, i = this.pal.length >> 1); } return i; }
  // a chunk: S — the number of the change of each of its 4096 cells ((y & 15) << 8 | (z & 15) << 4 | (x & 15)), 0: none
  chunk(cx, cy, cz, S) {
    const L = new Map(); let m = 0, last = 0; for (let i = 0; i < 4096; i++) { const v = S[i]; if (!v) continue; m++; if (v !== last && !L.has(last = v)) L.set(v, L.size + 1); }
    if (!m) return;
    this.k++; this.s(cx - this.x); this.s(cy - this.y); this.s(cz - this.z); this.x = cx; this.y = cy; this.z = cz;
    this.u(L.size); for (const v of L.keys()) this.u(v - 1); this.u(m);
    const small = L.size < 16;
    for (let i = 0; m > 0;) {
      const v = S[i]; let j = i + 1; while (j < 4096 && S[j] === v) j++;
      const q = v ? L.get(v) : 0, l = j - i; if (v) m -= l; i = j;
      if (!small) { this.u(q); this.u(l - 1); } else if (l < 16) this.u8(q << 4 | l - 1); else { this.u8(q << 4 | 15); this.u(l - 16); }
    }
  }
  u8(v) { this.u(0); this.b[this.n - 1] = v; }
  end() { const h = new CellOut(); h.u(this.pal.length >> 1); for (const v of this.pal) h.u(v); h.u(this.k); const o = new Uint8Array(h.n + this.n); o.set(h.b.subarray(0, h.n)); o.set(this.b.subarray(0, this.n), h.n); return o; }
}
// … and read back: fn(cx, cy, cz, i, l, a, b, via) for every run of l cells from the cell i of a chunk
function cellRuns(Z, fn) {
  let p = 0; const u = () => { let v = 0, m = 1, c; do { c = Z[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, s = () => { const v = u(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  const P = []; for (let n = u() * 2; n > 0; n--) P.push(u());
  let x = 0, y = 0, z = 0;
  for (let k = u(); k > 0; k--) {
    x += s(); y += s(); z += s(); const L = [0]; for (let n = u(); n > 0; n--) L.push(u() * 2);
    const small = L.length < 17;
    for (let m = u(), i = 0; m > 0;) {
      let q, l; if (small) { const c = Z[p++]; q = c >> 4; l = (c & 15) + 1; if (l === 16) l += u(); } else { q = u(); l = u() + 1; }
      if (q) { const e = L[q], b = P[e + 1]; fn(x, y, z, i, l, P[e], b >> 1, b & 1); m -= l; } i += l;
    }
  }
}

// A growing list of cell changes (x, y, z, old id, new id) in typed arrays: 10 bytes a change. A JS array per change took about 90 bytes
// of the heap and twenty blasts of dynamite remember half a million of them. A change is addressed by its index (what push returns).
// The cells of one command lie near one another: x and z are kept from the first one (ox, oz) and y as it is, in 16 bits while they fit,
// in 32 bits from the first one that does not (tools/recs.test.mjs). Once nothing more is added the list is packed (seal: above); whoever
// asks for a row, or adds one, gets it spread out again (open): the net changes, one a cell, what was taken away first and what came to
// lie after it. The numbers of the rows are new ones then, so a list is packed only when nobody holds a number (Hist.still)
// Several records may grow by turns (two blasts, the rubble of both still coming down): seg tells when each stretch of rows was written, by
// one clock for all of them (Recs.t), so rows of two records have an order (since; Hist.hand)
class Recs {
  static t = 0; static cur = null;
  constructor(m = 64) { this.zip = null; this.n = 0; this.v = 0; this.seg = []; this.shut = 0; this.blank(m); }   // v: goes up with every change of a row
  blank(m) { this.ox = null; this.oz = 0; this.p = new Int16Array(m * 3); this.a = new Uint16Array(m); this.b = new Uint16Array(m); }
  get length() { return this.n; }
  push(x, y, z, a, b) { if (this.zip) this.open(); if (Recs.cur !== this) { Recs.cur = this; this.seg.push(this.n, ++Recs.t); } if (this.n === this.a.length) this.size(Math.max(16, this.n * 2));   /* (a record that was packed while it was empty has no room at all) */ const i = this.n++; this.move(i, x, y, z); this.a[i] = a; this.b[i] = b; return i; }
  size(m) { if (this.zip) this.open(); const p = new this.p.constructor(m * 3), a = new Uint16Array(m), b = new Uint16Array(m), k = Math.min(m, this.n); p.set(this.p.subarray(0, k * 3)); a.set(this.a.subarray(0, k)); b.set(this.b.subarray(0, k)); this.p = p; this.a = a; this.b = b; this.n = k; }
  room(k) { if (this.zip) this.open(); if (this.a.length < this.n + k) this.size(this.n + k); }   // room for k more at once, not doubling on the way
  pack() { if (!this.zip && this.a.length > this.n + 16) this.size(this.n); }   // the slack of the doubling goes once nothing more is added
  x(i) { if (this.zip) this.open(); return this.p[i * 3] + this.ox; } y(i) { if (this.zip) this.open(); return this.p[i * 3 + 1]; } z(i) { if (this.zip) this.open(); return this.p[i * 3 + 2] + this.oz; } was(i) { if (this.zip) this.open(); return this.a[i]; } to(i) { if (this.zip) this.open(); return this.b[i]; }
  move(i, x, y, z) {
    if (this.zip) this.open(); this.v++;
    if (this.ox === null) { this.ox = x; this.oz = z; }
    const j = i * 3, X = x - this.ox, Z = z - this.oz;
    if (this.p.BYTES_PER_ELEMENT === 2 && (X !== X << 16 >> 16 || Z !== Z << 16 >> 16 || y !== y << 16 >> 16)) this.p = Int32Array.from(this.p);   // one far away: 32 bits from now on
    this.p[j] = X; this.p[j + 1] = y; this.p[j + 2] = Z;
  }
  set(i, b) { if (this.zip) this.open(); this.v++; this.b[i] = b; }
  drop(i) { if (this.zip) this.open(); this.v++; this.a[i] = this.b[i] = 0; }   // the row changes nothing any more (another step has it: Hist.hand)
  // the rows written after the time t that change something, fn(i, time). A packed record has one time for all its rows, the moment it was
  // packed (shut): whatever else was at work then had been told apart before (Hist.settle)
  since(t, fn) { if (this.zip) this.open(); const S = this.seg; for (let k = 0; k < S.length; k += 2) if (S[k + 1] > t) for (let i = S[k], e = k + 2 < S.length ? S[k + 2] : this.n; i < e; i++) if (this.a[i] !== this.b[i]) fn(i, S[k + 1]); }
  get last() { return this.seg.length ? this.seg[this.seg.length - 1] : 0; }
  get bytes() { return this.zip ? this.zip.length : this.a.length * (4 + 3 * this.p.BYTES_PER_ELEMENT); }
  row(i) { return [this.x(i), this.y(i), this.z(i), this.a[i], this.b[i]]; }
  rows() { const o = []; for (let i = 0; i < this.n; i++) o.push(this.row(i)); return o; }   // for tests and pictures
  // A change that changes nothing writes nothing: a landing that never happened (set(i, 0): the piece crumbled on a body, went into
  // the water) is such a row, and its cell may be one another row of the command wrote since (a piece of thrown water that came to
  // lie there instead: a redo emptied that cell again, one cell of water short after a blast of power 10 on a beach)
  do(w) { const Z = this.zip; if (Z) this.open(); this.redoRows(w); if (Z) this.close(Z); }   // (packed: spread out for the moment only)
  undo(w) { const Z = this.zip; if (Z) this.open(); this.undoRows(w); if (Z) this.close(Z); }
  redoRows(w) { const p = this.p, a = this.a, b = this.b, X = this.ox, Z = this.oz; for (let i = 0; i < this.n; i++) if (a[i] !== b[i]) w.set(p[i * 3] + X, p[i * 3 + 1], p[i * 3 + 2] + Z, b[i]); }
  undoRows(w) { const p = this.p, a = this.a, b = this.b, X = this.ox, Z = this.oz; for (let i = this.n - 1; i >= 0; i--) if (a[i] !== b[i]) w.set(p[i * 3] + X, p[i * 3 + 1], p[i * 3 + 2] + Z, a[i]); }
  // ---- packed (CellOut) ----
  // the net changes as bytes, and how many rows they are spread out; null when a cell is out of the reach of the chunk key. In pieces: a
  // record of a big blast is some 20 ms of work on a phone
  *zipG() {
    const n = this.n, p = this.p, X0 = this.ox, Z0 = this.oz, at = new Map(), of = new Int32Array(n), cnt = [], ch = []; let lk = NaN, li = 0;
    for (let i = 0; i < n; i++) {
      if (!(i + 1 & 8191)) yield;
      const x = p[i * 3] + X0 >> 4, y = p[i * 3 + 1] >> 4, z = p[i * 3 + 2] + Z0 >> 4; if (x < -2097152 || x > 2097151 || z < -2097152 || z > 2097151 || y < -32 || y > 31) return null;
      const k = ((x + 2097152) * 4194304 + z + 2097152) * 64 + y + 32;
      if (k !== lk) { lk = k; li = at.get(k); if (li === undefined) { at.set(k, li = ch.length); ch.push([x, y, z]); cnt.push(0); } }
      of[i] = li; cnt[li]++;
    }
    let s = 0; const from = cnt.map(c => (s += c) - c), ord = new Int32Array(n), w = from.slice(); for (let i = 0; i < n; i++) ord[w[of[i]]++] = i;
    const A = new Uint16Array(4096), B = new Uint16Array(4096), T = new Uint8Array(4096), S = new Int32Array(4096), O = new CellOut(); let m = 0;
    for (let c = 0; c < ch.length; c++) {
      yield; T.fill(0); S.fill(0);
      for (let q = from[c], e = q + cnt[c]; q < e; q++) {
        const i = ord[q], a = this.a[i], b = this.b[i]; if (a === b) continue;   // (a landing that never happened)
        const g = (p[i * 3 + 1] & 15) << 8 | (p[i * 3 + 2] + Z0 & 15) << 4 | p[i * 3] + X0 & 15;
        if (!T[g]) { T[g] = 1; A[g] = a; } else if (!a && A[g]) T[g] = 2;
        B[g] = b;
      }
      for (let g = 0; g < 4096; g++) if (T[g]) { const via = T[g] === 2 && B[g] ? 1 : 0; if (A[g] === B[g] && !via) continue; S[g] = O.id(A[g], B[g], via); m += 1 + via; }
      O.chunk(...ch[c], S);
    }
    return [O.end(), m];
  }
  zipped() { const g = this.zipG(); let r; do r = g.next(); while (!r.done); return r.value; }
  seal() { if (!this.zip && this.n) this.take(this.zipped()); }
  take(r) { if (r) { this.shut = ++Recs.t; this.n = r[1]; this.close(r[0]); } }
  close(Z) { this.v++; if (Recs.cur === this) Recs.cur = null; this.seg = [0, this.shut]; this.zip = Z; this.p = this.a = this.b = null; }
  open() {
    const Z = this.zip, n = this.n, cur = Recs.cur; this.zip = null; this.n = 0; this.blank(Math.max(1, n)); Recs.cur = this;
    for (let k = 0; k < 2; k++) cellRuns(Z, (cx, cy, cz, i, l, a, b, via) => {   // first what was taken away or changed, then what came to lie
      if (k ? a && !via : !a) return;
      for (const e = i + l; i < e; i++) this.push(cx * 16 + (i & 15), cy * 16 + (i >> 8), cz * 16 + (i >> 4 & 15), k ? 0 : a, k || !via ? b : 0);
    });
    Recs.cur = cur === this ? null : cur;
  }
  // the net change of every cell, fn(x, y, z, id before, id after); the list stays as it is
  net(fn) { const Z = this.zip || this.n && (this.zipped() || [])[0]; if (Z) cellRuns(Z, (cx, cy, cz, i, l, a, b) => { for (const e = i + l; i < e; i++) if (a !== b) fn(cx * 16 + (i & 15), cy * 16 + (i >> 8), cz * 16 + (i >> 4 & 15), a, b); }); }
}

const Cmd = {
  // rec: [[x, y, z, old id, new id], ...]; kind: 'add' | 'del' | 'paint'
  // A block command is a diff that may grow after it was done: what its change brings down (gravity: 78_bear.js, 78_crash.js collapse) and
  // where that lands are added to the same command, so one undo step brings all of it back. The pickaxe, a crash, a blast, the crane
  // make the same kind of command. kind: 'del' (blocks taken away), 'add', 'paint'
  diff(e, kind = 'del') {
    return { e, n: '', kind, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cells: 0, rec: new Recs(), on: true, out: 0, ops: [], tq: 0,
      // ops: the things some cubes of which it changed (Cmd.swap; tq: how many cubes) and whatever else is not a block: done before the blocks, undone after them
      grow(from) { for (const _ of this.growG(from, 1e9)); },
      // … in steps of cut rows (the ball of a blast has 44 000 of them: half a frame's work in one piece)
      *growG(from, cut) {
        const R = this.rec, b = this.box, n = R.length;
        for (let i = from; i < n; i++) { if (i > from && !((i - from) % cut)) yield; const x = R.x(i), y = R.y(i), z = R.z(i); if (x < b[0]) b[0] = x; if (x > b[3]) b[3] = x; if (y < b[1]) b[1] = y; if (y > b[4]) b[4] = y; if (z < b[2]) b[2] = z; if (z > b[5]) b[5] = z; if (!R.to(i)) this.out++; }
        this.cells = n; if (n - from > cut) yield;
        if (this.kind === 'del' && typeof Fix !== 'undefined') yield* Fix.recG(this, from, cut);   // a road or a house of the world broken: the builders will come (79_fix.js)
        this.n = this.kind === 'del' ? tr('Блоки убраны: {0}', 'Blocks removed: {0}', this.out + this.tq) : this.kind === 'paint' ? tr('Блоки покрашены: {0}', 'Blocks painted: {0}', n + this.tq) : tr('Блоки поставлены: {0}', 'Blocks placed: {0}', n);
      },
      do(w) {
        this.on = true; for (const o of this.ops) o.do(w); this.rec.do(w); if (this.late) this.late.do(w);
        if (this.fresh) this.fresh = 0; else if (this.kind === 'del' && typeof Fix !== 'undefined') Fix.rec(this, 0);   /* (done again: the builders hear of it again; the first time grow told them) */ if (typeof Dent !== 'undefined') Dent.redo(this); if (typeof Bear !== 'undefined') Bear.again(this); },
      undo(w) { this.on = false; if (this.late) this.late.undo(w); this.rec.undo(w); if (typeof Crash !== 'undefined') Crash.cancel(this); if (typeof Dent !== 'undefined') Dent.undo(this); for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i].undo(w); },   // (the dents of the vehicle go back with the wall: 78_dent.js)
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
  // at most 300 steps and MAXB bytes are remembered. The newest KEEP steps stay whatever they weigh, up to HARD bytes in all: the budget
  // takes the older ones (as an image editor keeps a least number of undo levels over its undo memory), and packs before it takes. The
  // largest charge is 600 KB as it is made and 10 to 30 KB packed, so in play the number of steps is what ends a history
  list: [], at: 0, MAX: 300, MAXB: 2 << 20, KEEP: 8, HARD: 8 << 20, MS: 2, tt: 0, job: null,
  weight(c) { return 64 + (c.rec ? c.rec.bytes : 0) + (c.wet ? c.wet.bytes : 0) + (c.late ? c.late.bytes : 0); },
  get bytes() { let n = 0; for (const c of this.list) n += this.weight(c); return n; },
  reset() { this.list = []; this.at = 0; this.job = null; if (typeof Flood !== "undefined") Flood.reset(); if (typeof Bear !== "undefined") Bear.reset(); },
  // a command that has just been done: everything that was undone before it is forgotten, the oldest steps leave when the budget is over
  push(c) {
    const prev = this.list[this.at - 1]; if (prev && prev.rec && prev.rec.pack) prev.rec.pack();
    this.list.length = this.at; this.list.push(c); this.at++;
    let n = this.bytes; const L = this.list, over = () => n > (L.length > this.KEEP ? this.MAXB : this.HARD);
    if (over()) { for (const q of L) if (q !== c && this.ready(q)) this.seal(q); n = this.bytes; }
    while (L.length > 1 && (L.length > this.MAX || over())) { n -= this.weight(L.shift()); this.at--; }
  },
  // ---- steps at work together ----
  // Undo takes the newest step back first, so a step must hold every change made to its cells since it touched them, also those an OLDER
  // step made (its rubble came down in the newer crater, gravity took for it what the newer one had left): taken back in the order of
  // the steps, such a change would come last and write what it had found, the air of the crater, over the ground that was there before
  // both. So it becomes the newer step's own (c.late: done after its rows, undone before them) when that one is taken back (hand), or when
  // the older one is over (settle). w: the world now; null: nothing of the older step is in the air any more, its rows tell
  hand(d, w, from) {
    if (!d.rec || !d.rec.length) return; const D = d.rec, t0 = D.zip ? D.shut : D.seg[1], M = new Map(), key = (R, i) => R.x(i) + ',' + R.y(i) + ',' + R.z(i);
    for (const o of from) { const R = o.rec; if (!R || R === D || R.zip || R.last <= t0) continue; R.since(Math.max(t0, R.shut), (i, t) => { const k = key(R, i), l = M.get(k); if (l) l.push([t, R, i]); else M.set(k, [[t, R, i]]); }); }
    if (M.size) {
      const Z = D.zip, T = new Map(); D.since(0, (i, t) => { const k = key(D, i); if (M.has(k) && !T.has(k)) T.set(k, [t, D.was(i)]); }); if (Z) D.close(Z);
      for (const [k, [t1, a0]] of T) for (const [t, R, i] of M.get(k).sort((p, q) => p[0] - q[0])) if (t > t1) {   // (written before the newer step came to the cell: the older one's)
        if (!d.late) { d.late = new Recs(8); d.lt = []; }
        const x = R.x(i), y = R.y(i), z = R.z(i), a = R.was(i), b = R.to(i); if (b !== a0) d.late.push(x, y, z, a0, b); else { d.late.push(x, y, z, a0, a); d.late.push(x, y, z, a, b); d.lt.push(t); }   // (taken back it gives what the newer step found in the cell: its own rows there may cancel out when they are packed)
        d.lt.push(t); R.drop(i);   // (lt: when it was written)
      }
    }
    if (w) this.ends(d, w);
  },
  // the late rows are done last, so they end with what was written last in each of their cells, by whomever; w: with what is there now
  // (a piece still in the air has not come down; water is told apart, c.wet)
  ends(d, w) {
    const L = d.late; if (!L || !L.length) return; const M = new Map(), key = (r, i) => r.x(i) + ',' + r.y(i) + ',' + r.z(i);
    for (let i = 0; i < L.length; i++) {
      const k = key(L, i), t = d.lt[i], b = L.to(i), e = M.get(k);
      if (!e) M.set(k, { a: b, t, b, at: [L.x(i), L.y(i), L.z(i)] }); else { e.a = b; if (t >= e.t) { e.t = t; e.b = b; } }
    }
    if (w) for (const e of M.values()) { const b = w.get(...e.at); e.b = w.pm && w.pm[b] === MAT.water ? 0 : b; }
    else d.rec.since(0, (i, t) => { const e = M.get(key(d.rec, i)); if (e && t > e.t) { e.t = t; e.b = d.rec.to(i); } });
    for (const { a, t, b, at } of M.values()) if (a !== b) { L.push(...at, a, b); d.lt.push(t); }
  },
  // … and are its rows like the others once no older step can add to them
  merge(d) { const L = d.late; if (!L) return; this.ends(d, null); for (let i = 0; i < L.length; i++) d.rec.push(L.x(i), L.y(i), L.z(i), L.was(i), L.to(i)); d.late = d.lt = null; },
  // may the step be packed: it is over, and no older one still at work has written since it was made (pieces in the air hold those rows)
  ready(c) {
    if (!this.still(c)) return false; const t = c.rec && c.rec.seg.length ? c.rec.seg[1] : Infinity;
    for (let i = this.list.indexOf(c) - 1; i >= 0; i--) { const R = this.list[i].rec; if (R && !R.zip && R.last > t) return false; } return true;
  },
  settle(c) { for (let i = this.at - 1, k = this.list.indexOf(c); k >= 0 && i > k; i--) this.hand(this.list[i], null, [c]); },   // the newest first: a change belongs to the last step that had come to the cell
  // nothing works on the step any more: no piece of it flies, no water runs for it, gravity has answered it. Only then may the rows of
  // its record be numbered anew (Recs.seal)
  still(c) {
    if (typeof Crash === 'undefined' || !Crash.quiet) return true;
    const g = c.gv; if (g && (g.q || g.owed || Bear.run === g) || c.wq && c.wq.length || Crash.wait.has(c) || Crash.bat && Crash.bat.cmd === c || !Crash.quiet(c)) return false;
    for (const b of Crash.jobs.values()) if (b.cmd === c) return false;
    return !Flood.uses(c);
  },
  seal(c) {
    if (c.rec && !c.rec.zip) { this.settle(c); this.merge(c); }
    if (c.rec && c.rec.seal) { c.rec.seal(); if (c.rec.zip && c.gv) c.gv.from = c.rec.length; }
    if (c.wet) c.wet.seal();
    for (const d of this.list) if (d.rec && !d.rec.zip) break; else if (d.late) { this.merge(d); break; }   // (the step this one had written into: packed again by and by)
  },   // (gv.from: the rows gravity has answered for, 78_bear.js)
  // twice a second one step that has stood still since the last look is packed: this player's, the water of the other players' (Flood.ext),
  // the log of a guest (Net.logs). MS of a frame at most; a record that changed meanwhile (Recs.v) is left as it is
  tidy(dt) {
    if (this.job) {
      const J = this.job, R = J.c.rec; if (R.v !== J.v || !J.log && !this.ready(J.c)) { this.job = null; return; }
      const t0 = now(); let r; do r = J.g.next(); while (!r.done && now() - t0 < this.MS);
      if (r.done) { this.job = null; R.take(r.value); if (!J.log) this.seal(J.c); } return;
    }
    if ((this.tt += dt) < .5) return; this.tt = 0;
    const start = (c, log) => { if (!log) { this.settle(c); this.merge(c); } this.job = { c, log, g: c.rec.zipG(), v: c.rec.v }; };
    const look = c => {
      const n = (c.rec && !c.rec.zip ? c.rec.length : 0) + (c.wet && !c.wet.zip ? c.wet.length : 0); if (!n) return false;
      if (c.tn !== n) { c.tn = n; return false; } if (!this.ready(c)) return false;
      c.tn = 0; if (c.rec && !c.rec.zip && c.rec.length) start(c, 0); else this.seal(c); return true;
    };
    for (const c of this.list) if (look(c)) return;
    for (const c of Flood.ext.values()) if (look(c)) return;
    if (Net.logs) for (const L of Net.logs.values()) for (const e of L.list) if (!e.rec.zip && e.rec.length && now() - e.t1 > 3000) return start(e, 1);
  },
  exec(w, c) { Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } this.push(c); },
  // c.wet: the water that ran into what the command opened (Flood); it goes first and comes back last. Undo and redo wake no water
  // Playing together the other devices ran their own water for this command (c.nk, 77_flood.js): one 'fu' message tells them to take it
  // back before the blocks come back, or to bring it back after them (Net.fu sends the blocks waiting first)
  undo(w) { if (typeof Boom !== 'undefined') Boom.finish(); if (!this.at) return null; const c = this.list[--this.at]; Flood.mute++; try { Flood.cancel(c); if (c.wet) c.wet.undo(w); if (c.nk) Net.fu(c.nk, 1); this.hand(c, w, this.list.slice(0, this.at)); c.undo(w); } finally { Flood.mute--; } this.out(c); return c; },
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
