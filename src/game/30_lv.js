// ---------- the levels of the world generator v2 (docs/WORLDGEN.md): DAG of chunks, binary records, cone expander ----------
// A level cuts the world into square chunks of its size. A chunk is made from the seed and from chunks of the levels above it, read only
// inside the window it declares (its own rectangle grown by a padding per level read). Every random number of a chunk comes from a hash
// of its key, never from a generator with state shared between chunks.
// Levels, coarse to fine (sizes in cells of 20 cm; LV_G = the settlement cell ST_G of 34_settle.js, 320 m):
//   M macro 20.48 km · R region 5.12 km · D district 1.28 km · B block 320 m · L lot 64 m · C column 3.2 m
// THE BORDERS (Lv.edge): the side two neighbouring chunks share is a record of its own, made before both of them and from the levels
// above only. Both chunks read the same record and build up to it, so the two sides agree by construction.
const LV_G = 1600;
const LV_ORDER = ['M', 'R', 'D', 'B', 'L', 'C'];
const LV_S = { M: LV_G * 64, R: LV_G * 16, D: LV_G * 4, B: LV_G, L: 320, C: 16 };
const LV_MAGIC = 0x4c563201;

// a 32-bit hash of up to five integers and a seed (Squirrel5 constants, GDC 2017): stateless, identical bits in JS and Rust
function lvHash(seed, a, b, c, d, e) {
  let h = Math.imul(a | 0, 0x1b56c4f5) ^ Math.imul(b | 0, 0x2f1c3a5b) ^ Math.imul(c | 0, 0x1d2b4e47) ^ Math.imul(d | 0, 0x3a8f05c5) ^ Math.imul(e | 0x0, 0x0bd4bcb5);
  h = Math.imul(h ^ (seed | 0), 0xd2a80a3f); h ^= h >>> 9;
  h = (h + 0xa884f197) | 0; h ^= h >>> 11; h = Math.imul(h, 0x6c736f4b); h ^= h >>> 13;
  h = (h + 0xb79f3abb) | 0; h ^= h >>> 15; h = Math.imul(h, 0x1b56c4f5); h ^= h >>> 17;
  return h >>> 0;
}
const lvRnd = (seed, a, b, c, d, e) => lvHash(seed, a, b, c, d, e) / 4294967296;

// TypedArray tag table for binary Lv records
const LV_TY = [Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array];

const Lv = {
  defs: new Map(),
  audit: false, viol: [], stack: [],
  stats: null,

  // 32-bit FNV-1a digest of a byte view
  fnv(u8) {
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < u8.length; i++) h = Math.imul(h ^ u8[i], 16777619);
    return h >>> 0;
  },

  // Packs a list of TypedArrays into a single 8-byte-aligned immutable ArrayBuffer with header [magic, ver, fnvHash, nSec]
  pack(ver, list) {
    const n = list.length, headBytes = (4 + n * 3) * 4;
    let off = (headBytes + 7) & ~7;
    const offs = new Uint32Array(n), lens = new Uint32Array(n), tags = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      const a = list[i];
      let tag = 0;
      for (let t = 0; t < LV_TY.length; t++) if (a instanceof LV_TY[t]) { tag = t; break; }
      tags[i] = tag; lens[i] = a.length; offs[i] = off;
      off = (off + a.byteLength + 7) & ~7;
    }
    const buf = new ArrayBuffer(off), u32 = new Uint32Array(buf, 0, 4 + n * 3), u8 = new Uint8Array(buf);
    u32[0] = LV_MAGIC; u32[1] = ver >>> 0; u32[2] = 0; u32[3] = n;
    for (let i = 0; i < n; i++) {
      const b = 4 + i * 3;
      u32[b] = tags[i]; u32[b + 1] = offs[i]; u32[b + 2] = lens[i];
      u8.set(new Uint8Array(list[i].buffer, list[i].byteOffset, list[i].byteLength), offs[i]);
    }
    u32[2] = this.fnv(u8.subarray(16));
    return buf;
  },

  // Zero-copy view reconstruction from a packed Lv ArrayBuffer
  unpack(buf) {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength < 16) return null;
    const u32 = new Uint32Array(buf, 0, 4);
    if (u32[0] !== LV_MAGIC) return null;
    const ver = u32[1], hash = u32[2], n = u32[3], meta = new Uint32Array(buf, 16, n * 3), secs = new Array(n);
    for (let i = 0; i < n; i++) {
      const Ctor = LV_TY[meta[i * 3]] || Uint8Array;
      secs[i] = new Ctor(buf, meta[i * 3 + 1], meta[i * 3 + 2]);
    }
    return { ver, hash, secs, buf };
  },

  // def(id, { lv, s?, reads?, pack?, unpack?, make(T, i, j, x0, z0, s) -> record })
  def(id, o) {
    const lv = LV_ORDER.indexOf(o.lv); if (lv < 0) throw new Error('Lv.def ' + id + ': unknown level ' + o.lv);
    const d = { id, lv: o.lv, li: lv, s: o.s || LV_S[o.lv], reads: o.reads || {}, make: o.make, pack: o.pack || null, unpack: o.unpack || null };
    for (const r in d.reads) {
      const p = this.defs.get(r) || (r === id ? d : null);
      if (!p) throw new Error('Lv.def ' + id + ': reads ' + r + ', defined later or unknown');
      if (p.li > lv) throw new Error('Lv.def ' + id + ': reads the finer level ' + p.lv + ' (' + r + ')');
    }
    this.defs.set(id, d); return d;
  },

  idx(id, x) { return Math.floor(x / this.defs.get(id).s); },
  rect(id, i, j) { const s = this.defs.get(id).s; return [i * s, j * s, (i + 1) * s, (j + 1) * s]; },
  cover(id, x0, z0, x1, z1, out = []) {
    const s = this.defs.get(id).s;
    for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++)
      for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) out.push(i, j);
    return out;
  },
  wkey(T) {
    if (!T) return '0';
    if (T._lvk) return T._lvk;
    const fl = (T.street ? 1 : 0) | (T.cliff ? 2 : 0) | (T.wood ? 4 : 0) | (T.wS ? 8 : 0) | (T.wL ? 16 : 0)
      | (T.wR ? 32 : 0) | (T.isl ? 64 : 0) | (T.noRoad ? 128 : 0) | (T.hw ? 256 : 0) | ((T.mt | 0) << 9);
    let rh = 0;
    if (T.rel) for (let i = 0; i < T.rel.length; i++) rh = lvHash(rh, T.rel[i].charCodeAt(0), T.rel[i].length, i, 0, 0);
    const h = lvHash(T.s | 0, T.gw | 0, ((T.lx | 0) << 16) ^ (T.lz | 0), ((T.hb | 0) << 8) ^ (T.town | 0), fl, rh);
    return T._lvk = (T.gw | 0) + ':' + (T.s | 0) + ':' + h.toString(36);
  },
  key(T, id, i, j, ax) {
    const wk = this.wkey(T);
    return ax === undefined ? id + ':' + wk + ':' + i + ':' + j : id + ':' + wk + ':' + ax + ':' + i + ':' + j;
  },

  // Expands a target def + world box [x0, z0, x1, z1] into its DAG dependency cone ordered coarse-to-fine (M -> C)
  cone(id, x0, z0, x1, z1) {
    const seen = new Map(), visit = (did, bx0, bz0, bx1, bz1) => {
      const d = this.defs.get(did); if (!d) return;
      const s = d.s;
      if (d.edge) {
        for (let ax = 0; ax < 2; ax++) {
          const i0 = Math.floor(bx0 / s), i1 = Math.floor(bx1 / s) + (ax === 0 ? 1 : 0);
          const j0 = Math.floor(bz0 / s), j1 = Math.floor(bz1 / s) + (ax === 1 ? 1 : 0);
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const k = did + ':' + ax + ':' + i + ':' + j;
            if (seen.has(k)) continue;
            seen.set(k, { id: did, li: d.li, edge: 1, ax, i, j });
            const [cx0, cz0, cx1, cz1] = this.box(d, i, j, ax);
            const ex = ax === 0 ? 0 : 1, ez = ax === 1 ? 0 : 1;
            for (const r in d.reads) { const p = d.reads[r]; visit(r, cx0 - Math.max(1 - ex, p), cz0 - Math.max(1 - ez, p), cx1 - ex + p, cz1 - ez + p); }
          }
        }
        return;
      }
      for (let j = Math.floor(bz0 / s); j <= Math.floor(bz1 / s); j++) {
        for (let i = Math.floor(bx0 / s); i <= Math.floor(bx1 / s); i++) {
          const k = did + ':' + i + ':' + j;
          if (seen.has(k)) continue;
          seen.set(k, { id: did, li: d.li, edge: 0, ax: undefined, i, j });
          const [cx0, cz0, cx1, cz1] = this.box(d, i, j);
          for (const r in d.reads) {
            if (r === did && seen.size > 4096) continue;
            const p = d.reads[r];
            if (r !== did) visit(r, cx0 - p, cz0 - p, cx1 - 1 + p, cz1 - 1 + p);
          }
        }
      }
    };
    visit(id, x0, z0, x1, z1);
    return [...seen.values()].sort((a, b) => a.li - b.li || b.edge - a.edge);
  },

  get(T, id, i, j) {
    const d = this.defs.get(id); if (!d) throw new Error('Lv.get: unknown ' + id);
    if (d.edge) throw new Error('Lv.get: ' + id + ' is a border (Lv.border, Lv.side)');
    if (this.audit && this.stack.length) this.check(this.stack[this.stack.length - 1], d, i, j);
    const M = T._lv || (T._lv = new Map()), k = id + ':' + i + ':' + j; let r = M.get(k);
    if (r === undefined && typeof GenStore !== 'undefined' && GenStore.on && d.unpack) {
      const gk = this.key(T, id, i, j), buf = GenStore.peek(gk);
      if (buf !== undefined) { r = buf ? d.unpack(buf) : null; M.set(k, r); return r; }
    }
    if (r === undefined) {
      const s = d.s, st = this.stats, t0 = st ? performance.now() : 0;
      this.stack.push({ d, i, j });
      try { r = d.make(T, i, j, i * s, j * s, s); } finally { this.stack.pop(); }
      if (r === undefined) r = null;
      M.set(k, r);
      if (typeof GenStore !== 'undefined' && GenStore.on && d.pack) {
        GenStore.put(this.key(T, id, i, j), r ? d.pack(r) : null, d.lv, i * s + (s >> 1), j * s + (s >> 1));
      }
      if (st) { const e = st[id] || (st[id] = { n: 0, ms: 0 }); e.n++; e.ms += performance.now() - t0; }
    }
    return r;
  },

  over(T, id, x0, z0, x1, z1, out = []) {
    const c = this.cover(id, x0, z0, x1, z1);
    for (let q = 0; q < c.length; q += 2) out.push(this.get(T, id, c[q], c[q + 1]));
    return out;
  },

  edge(id, o) {
    const d = this.def(id, o); d.edge = 1;
    for (const r in d.reads) if (this.defs.get(r).li >= d.li) {
      this.defs.delete(id);
      throw new Error('Lv.edge ' + id + ': reads ' + r + ' of its own level (a border is made before the chunks it parts)');
    }
    return d;
  },

  border(T, id, ax, i, j) {
    const d = this.defs.get(id); if (!d || !d.edge) throw new Error('Lv.border: unknown edge ' + id);
    if (this.audit && this.stack.length) this.check(this.stack[this.stack.length - 1], d, i, j, ax);
    const M = T._lv || (T._lv = new Map()), k = id + ':' + ax + ':' + i + ':' + j; let r = M.get(k);
    if (r === undefined && typeof GenStore !== 'undefined' && GenStore.on && d.unpack) {
      const gk = this.key(T, id, i, j, ax), buf = GenStore.peek(gk);
      if (buf !== undefined) { r = buf ? d.unpack(buf) : null; M.set(k, r); return r; }
    }
    if (r === undefined) {
      const s = d.s, st = this.stats, t0 = st ? performance.now() : 0;
      this.stack.push({ d, i, j, ax });
      try { r = d.make(T, ax, i, j, i * s, j * s, s); } finally { this.stack.pop(); }
      if (r === undefined) r = null;
      M.set(k, r);
      if (typeof GenStore !== 'undefined' && GenStore.on && d.pack) {
        GenStore.put(this.key(T, id, i, j, ax), r ? d.pack(r) : null, d.lv, i * s, j * s);
      }
      if (st) { const e = st[id] || (st[id] = { n: 0, ms: 0 }); e.n++; e.ms += performance.now() - t0; }
    }
    return r;
  },

  side(T, id, i, j, d) { return d < 2 ? this.border(T, id, 0, i + d, j) : this.border(T, id, 1, i, j + d - 2); },

  box(d, i, j, ax) {
    const s = d.s;
    return ax === undefined || !d.edge ? [i * s, j * s, (i + 1) * s, (j + 1) * s]
      : ax ? [i * s, j * s, (i + 1) * s, j * s] : [i * s, j * s, i * s, (j + 1) * s];
  },

  check(top, d, i, j, ax) {
    const p = top.d, pad = p.reads[d.id];
    if (pad === undefined) { this.viol.push(p.id + ' read ' + d.id + ', which it does not declare'); return; }
    const [ax0, az0, ax1, az1] = this.box(p, top.i, top.j, top.ax), [bx0, bz0, bx1, bz1] = this.box(d, i, j, ax);
    const fx = d.edge && ax === 0 || p.edge && top.ax === 0, fz = d.edge && ax === 1 || p.edge && top.ax === 1;
    const out = (fx ? bx1 < ax0 - pad || bx0 > ax1 + pad : bx1 <= ax0 - pad || bx0 >= ax1 + pad)
      || (fz ? bz1 < az0 - pad || bz0 > az1 + pad : bz1 <= az0 - pad || bz0 >= az1 + pad);
    if (out) this.viol.push(p.id + ' ' + top.i + ',' + top.j + ' read ' + d.id + ' ' + i + ',' + j + ' outside its padding ' + pad);
  },

  count(fn) { const o = this.stats; this.stats = {}; try { fn(); return this.stats; } finally { this.stats = o; } },
  forget(T) { if (T) T._lv = null; },
};
