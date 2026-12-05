// ---------- cold columns ----------
// A column of exact voxels is kept packed: every chunk holds an index into its own short palette instead of the block id, 1 to 8 bits
// a cell instead of 16 (16 ids at most in every chunk of a town measured: a sixth of the bytes). A cell, a chunk and a region are READ
// straight from the packed words (Cold.at, Cold.into: the doors of the land, 32_vox.js), near the player as well as far away. Only what
// writes blocks or makes a mesh spreads a column out again (Land.thaw), and COLD.age frames after the last write it is packed once more.
// The packed chunks live in the memory of the Rust core (wasm/src/store.rs); without it, in JS arrays (coldEnc / coldDec, the twin that
// gives the same words). Packed columns nobody has edited are dropped, oldest first, above COLD.max: the generator makes them again.
const COLD = { age: 120, every: 10, ms: 1.5, max: 24 << 20 };

// The words of a chunk (the format is described in wasm/src/store.rs); map is all zeros on the way in and out (65536 entries).
const _coldIdx = new Uint16Array(4096);
function coldEnc(a, map) {
  const pal = []; let raw = false;
  const idx = _coldIdx;
  for (let i = 0; i < 4096; i++) {
    const v = a[i]; let k = map[v];
    if (!k) { if (pal.length === 256) { raw = true; break; } pal.push(v); k = map[v] = pal.length; }
    idx[i] = k - 1;
  }
  for (const v of pal) map[v] = 0;
  if (raw) {
    const w = new Uint32Array(1 + 2048); w[0] = 16 << 16;
    for (let i = 0; i < 2048; i++) w[1 + i] = a[2 * i] | a[2 * i + 1] << 16;
    return w;
  }
  const n = pal.length, bits = n <= 1 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 16 ? 4 : n <= 256 ? 8 : 16;
  const np = (n + 1) >> 1, o = 1 + np, w = new Uint32Array(o + (bits << 7));
  w[0] = n | bits << 16;
  for (let j = 0; j < np; j++) w[1 + j] = pal[2 * j] | (pal[2 * j + 1] || 0) << 16;
  for (let i = 0; i < 4096 && bits; i++) { const p = i * bits; w[o + (p >> 5)] |= idx[i] << (p & 31); }
  return w;
}
function coldDec(w, out, at = 0) {
  const h = w[at], n = h & 0xffff, bits = h >>> 16;
  if (!n) {
    for (let i = 0; i < 2048; i++) { const v = w[at + 1 + i]; out[2 * i] = v & 0xffff; out[2 * i + 1] = v >>> 16; }
    return out;
  }
  if (!bits) return out.fill(w[at + 1] & 0xffff);
  const o = at + 1 + ((n + 1) >> 1), m = (1 << bits) - 1;
  for (let i = 0; i < 4096; i++) {
    const p = i * bits, k = (w[o + (p >> 5)] >>> (p & 31)) & m, v = w[at + 1 + (k >> 1)];
    out[i] = k & 1 ? v >>> 16 : v & 0xffff;
  }
  return out;
}
// one cell of a packed chunk: the words w from `at`, the cell i = (y & 15) << 8 | (z & 15) << 4 | (x & 15)
function coldAt(w, at, i) {
  const h = w[at], n = h & 0xffff, bits = h >>> 16;
  if (!n) { const v = w[at + 1 + (i >> 1)]; return i & 1 ? v >>> 16 : v & 0xffff; }
  if (!bits) return w[at + 1] & 0xffff;
  const p = i * bits, k = (w[at + 1 + ((n + 1) >> 1) + (p >> 5)] >>> (p & 31)) & ((1 << bits) - 1), v = w[at + 1 + (k >> 1)];
  return k & 1 ? v >>> 16 : v & 0xffff;
}

const Cold = {
  x: null, js: new Map(), jn: 0, jb: 0, map: null, buf: null, st: null, u32: null,
  init() { const x = Core.x; if (x && x.st_pack && store.get('cold', 1)) { this.x = x; this.views(); } },
  // views into the core's memory; a growth of the memory detaches the old ones (the core's own views are taken again too)
  views() {
    const m = this.x.memory.buffer; if (m === this.buf) return;
    this.buf = m; this.st = new Uint16Array(m, this.x.st_stage(), 4096); this.u32 = new Uint32Array(m); Core.views();
  },
  // a chunk (4096 ids) → its handle: a byte address in the core (a multiple of 4) or an odd number for a JS block
  pack(a) {
    if (this.x) { this.views(); this.st.set(a); const h = this.x.st_pack(); this.views(); if (h) return h; }
    const w = coldEnc(a, this.map || (this.map = new Uint16Array(65536))), h = ++this.jn * 2 + 1;
    this.js.set(h, w); this.jb += w.byteLength; return h;
  },
  // word length of an encoded coldEnc chunk starting at w[at]
  wordLen(w, at = 0) {
    const H = w[at], n = H & 0xffff, b = H >>> 16;
    return n ? 1 + ((n + 1) >> 1) + (b << 7) : 2049;
  },
  // remaps palette ids inside coldEnc words in-place when worker palette ids differ from main thread
  remapWords(w, at, map) {
    const H = w[at], n = H & 0xffff;
    if (!n) {
      for (let i = 0; i < 2048; i++) { const v = w[at + 1 + i]; w[at + 1 + i] = map[v & 0xffff] | (map[v >>> 16] << 16); }
      return;
    }
    const np = (n + 1) >> 1;
    for (let j = 0; j < np; j++) {
      const v = w[at + 1 + j], lo = map[v & 0xffff], hi = j * 2 + 1 < n ? map[v >>> 16] : 0;
      w[at + 1 + j] = lo | (hi << 16);
    }
  },
  // stores pre-packed worker chunk words directly into Cold without allocating intermediate 4096-cell arrays
  putWords(w, at = 0) {
    const len = this.wordLen(w, at);
    if (this.x) {
      this.views(); coldDec(w, this.st, at);
      const h = this.x.st_pack(); this.views();
      if (h) return h;
    }
    const cp = w.slice(at, at + len), h = ++this.jn * 2 + 1;
    this.js.set(h, cp); this.jb += cp.byteLength;
    return h;
  },
  // the chunk back as a new array; the handle is freed
  take(h) {
    const a = new Uint16Array(4096);
    if (h & 1) { const w = this.js.get(h); coldDec(w, a); this.js.delete(h); this.jb -= w.byteLength; return a; }
    this.views(); this.x.st_unpack(h); a.set(this.st); this.x.st_free(h); return a;
  },
  // the chunk as a new array; the handle stays
  peek(h) {
    const a = new Uint16Array(4096);
    if (h & 1) return coldDec(this.js.get(h), a);
    this.views(); this.x.st_unpack(h); a.set(this.st); return a;
  },
  // ---- reading without unpacking: the words are read where they lie ----
  mem() { let u = this.u32; if (!u.length) { this.buf = null; this.views(); u = this.u32; } return u; },
  at(h, i) { return h & 1 ? coldAt(this.js.get(h), 0, i) : coldAt(this.mem(), h >> 2, i); },
  into(h, out) { return h & 1 ? coldDec(this.js.get(h), out) : coldDec(this.mem(), out, h >> 2); },
  free(h) {
    if (h & 1) { const w = this.js.get(h); if (w) { this.js.delete(h); this.jb -= w.byteLength; } }
    else this.x.st_free(h);
  },
  // the words of a packed chunk (a copy; for the parity test)
  words(h) {
    if (h & 1) return this.js.get(h).slice();
    this.views(); const i = h >> 2;
    return this.u32.slice(i, i + this.wordLen(this.u32, i));
  },
  bytes() { return (this.x ? this.x.st_used() : 0) + this.jb; },
};
Cold.init();
