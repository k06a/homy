// ---------- the levels of the world generator (docs/WORLDGEN.md): chunks of a fixed size, declared reads, randomness from the key ----------
// A level cuts the world into square chunks of its size. A chunk is made from the seed and from chunks of the levels above it, read only
// inside the window it declares (its own rectangle grown by a padding per level read). Every random number of a chunk comes from a hash
// of its key, never from a generator with state shared between chunks. So:
//  · the first column costs a bounded number of chunks per level (the cone), not whatever a recursion happens to reach;
//  · chunks of one level are independent: any worker makes any chunk in any order and gets the same result;
//  · a chunk's result is a record under a key (Lv.key), which workers can share and the next session can read from disk.
// Levels, coarse to fine (sizes in cells of 20 cm; LV_G = the settlement cell ST_G of 34_settle.js, 320 m):
//   M macro 20.48 km · R region 5.12 km · D district 1.28 km · B block 320 m · L lot 64 m · C column 3.2 m
// A level reads only levels above it, plus its own level inside its padding (one negotiation round). Lv.audit = true makes every read
// outside a declared window a recorded violation (tools/lv.test.mjs).
const LV_G = 1600;
const LV_ORDER = ['M', 'R', 'D', 'B', 'L', 'C'];
const LV_S = { M: LV_G * 64, R: LV_G * 16, D: LV_G * 4, B: LV_G, L: 320, C: 16 };
// a 32-bit hash of up to five integers and a seed (Squirrel Eiserloh's noise-based RNG, "Squirrel5" constants, GDC 2017): no state, so
// the n-th number of stream k of chunk (i, j) is the same whoever asks and whenever. Integers only: the same bits in JS and in Rust.
function lvHash(seed, a, b, c, d, e) {
  let h = Math.imul(a | 0, 0x1b56c4f5) ^ Math.imul(b | 0, 0x2f1c3a5b) ^ Math.imul(c | 0, 0x1d2b4e47) ^ Math.imul(d | 0, 0x3a8f05c5) ^ Math.imul(e | 0, 0x0bd4bcb5);
  h = Math.imul(h ^ (seed | 0), 0xd2a80a3f); h ^= h >>> 9;
  h = (h + 0xa884f197) | 0; h ^= h >>> 11; h = Math.imul(h, 0x6c736f4b); h ^= h >>> 13;
  h = (h + 0xb79f3abb) | 0; h ^= h >>> 15; h = Math.imul(h, 0x1b56c4f5); h ^= h >>> 17;
  return h >>> 0;
}
// [0, 1) from the same key
const lvRnd = (seed, a, b, c, d, e) => lvHash(seed, a, b, c, d, e) / 4294967296;
const Lv = {
  defs: new Map(),
  audit: false, viol: [], stack: [],
  stats: null,   // { id: { n: chunks made, ms } } while counting (Lv.count)
  // def(id, { lv: 'R', reads: { otherId: padding in cells, … }, make(T, i, j, x0, z0, s) → record })
  //   reads may name defs of levels above, or of the same level (a negotiation round; its own id included for neighbours)
  def(id, o) {
    const lv = LV_ORDER.indexOf(o.lv); if (lv < 0) throw new Error('Lv.def ' + id + ': unknown level ' + o.lv);
    const d = { id, lv: o.lv, li: lv, s: o.s || LV_S[o.lv], reads: o.reads || {}, make: o.make };
    for (const r in d.reads) { const p = this.defs.get(r) || (r === id ? d : null); if (!p) throw new Error('Lv.def ' + id + ': reads ' + r + ', defined later or unknown'); if (p.li > lv) throw new Error('Lv.def ' + id + ': reads the finer level ' + p.lv + ' (' + r + ')'); }
    this.defs.set(id, d); return d;
  },
  // the chunk (i, j) of a def: its rectangle [x0, x0 + s) × [z0, z0 + s)
  idx(id, x) { return Math.floor(x / this.defs.get(id).s); },
  rect(id, i, j) { const s = this.defs.get(id).s; return [i * s, j * s, (i + 1) * s, (j + 1) * s]; },
  // the chunks of a def that a rectangle touches (inclusive bounds)
  cover(id, x0, z0, x1, z1, out = []) { const s = this.defs.get(id).s; for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) out.push(i, j); return out; },
  // the key a record is shared and stored under: def, generator version of the world, seed, chunk
  key(T, id, i, j) { return id + ':' + (T.gw | 0) + ':' + (T.s | 0) + ':' + i + ':' + j; },
  // the record of chunk (i, j); made once per world (T) and kept in T._lv
  get(T, id, i, j) {
    const d = this.defs.get(id); if (!d) throw new Error('Lv.get: unknown ' + id);
    if (this.audit && this.stack.length) this.check(this.stack[this.stack.length - 1], d, i, j);
    const M = T._lv || (T._lv = new Map()), k = id + ':' + i + ':' + j; let r = M.get(k);
    if (r === undefined) {
      const s = d.s, st = this.stats, t0 = st ? performance.now() : 0;
      this.stack.push({ d, i, j });
      try { r = d.make(T, i, j, i * s, j * s, s); } finally { this.stack.pop(); }
      if (r === undefined) r = null;
      M.set(k, r);
      if (st) { const e = st[id] || (st[id] = { n: 0, ms: 0 }); e.n++; e.ms += performance.now() - t0; }
    }
    return r;
  },
  // the records of a def over a rectangle, through get (so the reads are audited)
  over(T, id, x0, z0, x1, z1, out = []) { const c = this.cover(id, x0, z0, x1, z1); for (let q = 0; q < c.length; q += 2) out.push(this.get(T, id, c[q], c[q + 1])); return out; },
  // is the read of chunk (i, j) of d inside what the chunk being made (top) declared?
  check(top, d, i, j) {
    const p = top.d, pad = p.reads[d.id];
    if (pad === undefined) { this.viol.push(p.id + ' read ' + d.id + ', which it does not declare'); return; }
    const [ax0, az0, ax1, az1] = this.rect(p.id, top.i, top.j), [bx0, bz0, bx1, bz1] = this.rect(d.id, i, j);
    if (bx1 <= ax0 - pad || bx0 >= ax1 + pad || bz1 <= az0 - pad || bz0 >= az1 + pad) this.viol.push(p.id + ' ' + top.i + ',' + top.j + ' read ' + d.id + ' ' + i + ',' + j + ' outside its padding ' + pad);
  },
  // counts the chunks made per def while fn runs: { id: { n, ms } }
  count(fn) { const o = this.stats; this.stats = {}; try { fn(); return this.stats; } finally { this.stats = o; } },
  // forget the records of a world (Land.free)
  forget(T) { if (T) T._lv = null; },
};
