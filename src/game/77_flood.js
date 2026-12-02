// ---------- water runs into what is opened next to it ----------
// The water of the world is blocks (the sea, lakes, rivers, waterfalls). When a cell next to water becomes empty (dynamite, the pickaxe, a
// crash, a collapse), the water runs in. Not cell by cell: the water of a voxel world settles to a known end, so the engine works with
// whole volumes, from the coarse to the fine (build 406, Anton: "water runs into pits slowly, it needs a hierarchical engine"):
//   1. the basin: every empty cell joined to the opening below the surface of that water, as a flood fill over chunks of 16³:
//      bit-parallel inside a chunk (128 words, whole-word shifts per axis), FIFO between chunks (a million cells in ~30 ms);
//   2. the source: its surface is walked in 2D (one layer, then columns down). A surface that runs off to land not loaded, that is not
//      flat (a river) or that is wider than the basin twice is endless (the sea): the basin fills up to its level. A lake that is
//      smaller drains into the basin: both end at one level (the lowest cells of the two together hold the water of the lake);
//   3. the pour: the volume that has run through the opening grows by Torricelli, 3 · A · √(2 g Δh) cells a second (A: cells of the
//      opening, Δh: the head between the two levels; Cd 0.6, a cell 20 cm), but never slower than the whole basin in FLOOD.T seconds or
//      FLOOD.min cells a second. A stream runs down from the opening to the bottom at once, then the basin fills layer by layer from the
//      bottom (the surface stays flat), while a draining lake sinks layer by layer from the top. A layer is written chunk by chunk (one
//      bookkeeping and one remesh per chunk whatever the number of cells; a chunk all of water is one number again).
// Water never climbs: a pit above the surface stays dry. One rule and the world as it is: nothing random, the order of the cells is
// the order of the flood fill, the same water everywhere. The water that ran in (and the lake that ran out) belongs to the command that
// opened the way (c.wet, chunk bitsets): one undo step takes it away together with the hole, redo brings both back. Cells where
// flying rubble is about to land (Crash.rc) are left to it.
// Playing together (build 431, Anton: only the player's input travels, every device works out the world itself): no water goes over the
// net. The edits travel as they always did ('b', 81_net.js), each batch with the number of the command that made it (nk: who + number);
// every device, the owner's and the guests', lets the water run into the hole with this same engine and keeps it in a record of that
// command (ext: the commands of the others). An undo or a redo is one 'fu' message: each device takes back or brings back its own water.
const FLOOD = { min: 900, T: 4, cd: 3, max: 1 << 22, up: LSY, ms: 4, path: 400, lake: 1 << 21 };   // cells a second at least, the longest fill in seconds, Torricelli factor (cells), the largest basin, how far above the opening its surface is looked for, ms of scanning a frame, the longest stream, the widest lake surface (cells)
const FBIT = new Uint32Array(128).fill(0xffffffff);   // all the cells of a chunk

// The cells a command changed with the water, as chunks: per chunk of 16³ a bitset of the cells written and the ids before (a) and
// after (b), in the order they were made. Undo (backwards) and redo write only the cells that still hold the other id.
class Wet {
  constructor() { this.cs = []; this.m = new Map(); this.n = 0; this.cc = 0; }
  get length() { return this.n; }
  get bytes() { return this.cs.length * 560; }
  ent(cx, cy, cz, a, b) {
    const k = ckey(cx, cz) * 32 + cy; let l = this.m.get(k); if (!l) this.m.set(k, l = []);
    for (const e of l) if (e.a === a && e.b === b) return e;
    const e = { cx, cy, cz, a, b, bits: new Uint32Array(128) }; l.push(e); this.cs.push(e); return e;
  }
  pack() {}
  do(w) { for (const e of this.cs) Flood.wr(w, e.cx, e.cy, e.cz, e.bits, 0, 128, e.a, e.b, null); }
  undo(w) { for (let i = this.cs.length - 1; i >= 0; i--) { const e = this.cs[i]; Flood.wr(w, e.cx, e.cy, e.cz, e.bits, 0, 128, e.b, e.a, null); } }
  rows() { const o = []; for (const e of this.cs) o.push([e.cx, e.cy, e.cz, e.a, e.b, Flood.pop(e.bits)]); return o; }   // for tests
}

const Flood = {
  w: null, n: 0, ps: [], mute: 0, cur: null, fA: new Uint32Array(128), fB: new Uint32Array(128), fC: new Uint32Array(128),   // ps: the pours running; cur: the command being done right now (before it is in the history); 0: a change of nobody's (the builders)
  ext: new Map(), xw: null, seq: Date.now() % 1e9, EXT: 1 << 23,   // the commands of the other players (their water on this device) by 'who:number'; the numbers of this device's commands; bytes kept for the others
  reset() { this.w = null; this.ps.length = 0; this.n = 0; this.ext.clear(); },
  busy() { return this.ps.length > 0; },
  water(w, id) { return id && w.pm[id] === MAT.water; },
  // one body of water: the shades of the sea (by depth) are one family, so are those of lakes (Land.B.sea / B.lake, w.wave 12..15 /
  // 8..11); any other water is its own. The water poured is the deep shade of its family (a pit has steep sides, no shallow band)
  fam(w, id) { const v = w.wave ? w.wave[id] : 0; return v >= 12 ? -2 : v >= 8 ? -1 : id; },
  same(w, f, id) { return id !== 0 && this.fam(w, id) === f && this.water(w, id); },
  deep(w, f, id) { return f < 0 && w.B ? (f === -2 ? w.B.sea : w.B.lake)[3] : id; },
  key(x, y, z) { return (y * 65536 + z + 32768) * 65536 + x + 32768; },
  pop(M) { let n = 0; for (let j = 0; j < 128; j++) { let m = M[j]; m -= (m >>> 1) & 0x55555555; m = (m & 0x33333333) + ((m >>> 2) & 0x33333333); n += (((m + (m >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; } return n; },
  // a cell of the world has become empty (Land.set): water beside it or above it runs in
  near(w, x, y, z, c) {
    if (this.mute || w !== Walk.w || !w.inf) return;
    for (let k = 0; k < 5; k++) {
      const dx = k === 1 ? 1 : k === 2 ? -1 : 0, dz = k === 3 ? 1 : k === 4 ? -1 : 0, dy = k ? 0 : 1, X = x + dx, Y = y + dy, Z = z + dz, id = this.peek(w, X, Y, Z);
      if (!this.water(w, id)) continue;
      const f = this.fam(w, id); let t = Y; while (t < Y + FLOOD.up && this.same(w, f, this.peek(w, X, t + 1, Z))) t++;   // the surface of that water: everything below it fills
      if (y > t) continue;
      return this.open(w, x, y, z, t + 1, f, this.deep(w, f, id), c === undefined ? this.who() : c, X, Z);
    }
    // no water beside it yet, but a basin that is filling right now is: the cell waits for the end of that pour and then runs in as
    // an opening of its own (else a cell opened next to the rising water mid-pour stayed an air bubble under it)
    for (const P of this.ps) { if (P.st < 1 || y >= P.L) continue; for (let k = 0; k < 6; k++) if (this.has(P, x + (k === 0) - (k === 1), y + (k === 2) - (k === 3), z + (k === 4) - (k === 5))) { (P.late || (P.late = [])).push(x, y, z); return; } }
  },
  // the command a change belongs to: the one being done, else the last of the history (0: nobody's)
  who() { return this.cur === 0 ? null : this.cur || (Hist.at ? Hist.list[Hist.at - 1] : null); },
  // ---- playing together: the edits carry the number of their command, each device runs the water itself ----
  tag(c) { return c.nk || (c.nk = ++this.seq); },
  // the key of a cell edit going over the net (Net.blk): -1 an undo or a redo (no water runs for it), else the command's number (0: nobody's)
  nk() { if (this.mute) return -1; const c = this.who(); return c && !c.ext ? this.tag(c) : 0; },
  // the record of another player's command f:k on this device; the oldest are forgotten past EXT bytes (as Hist forgets its own)
  of(f, k) {
    if (this.xw !== Walk.w) { this.ext.clear(); this.xw = Walk.w; }   // another world: the records of the last one go
    const key = f + ':' + k; let h = this.ext.get(key); if (h) return h;
    this.ext.set(key, h = { ext: key, wet: null });
    let b = 0; for (const e of this.ext.values()) b += e.wet ? e.wet.bytes : 0;
    for (const [q, e] of this.ext) { if (b <= this.EXT || e === h) break; b -= e.wet ? e.wet.bytes : 0; this.cancel(e); this.ext.delete(q); }
    return h;
  },
  // the cells of another player's edit are put by fn (Net.blocksIn): the water runs into them here as it did there (k as nk gives it)
  remote(f, k, fn) {
    if (k < 0) { this.mute++; try { return fn(); } finally { this.mute--; } }
    const c0 = this.cur; this.cur = k > 0 ? this.of(f, k) : 0;
    try { return fn(); } finally { this.cur = c0; }
  },
  // another player undid (u = 1) or redid their command f:k: the water this device ran for it goes back or comes back
  fu(f, k, u) {
    const h = this.ext.get(f + ':' + k), w = Walk.w; if (!h || !w || w !== this.xw) return;
    this.mute++; try { if (u) { this.cancel(h); if (h.wet) h.wet.undo(w); } else if (h.wet) h.wet.do(w); } finally { this.mute--; }
  },
  // a block of a column that is loaded (water never makes the world generate more land)
  live(w, x, z) { const c = w.cols.get(ckey(x >> 4, z >> 4)); return !!c && !c.z; },   // loaded and not packed away (32_cold.js)
  peek(w, x, y, z) { if (y < 0 || y >= LSY) return 0; const c = w.cols.get(ckey(x >> 4, z >> 4)); if (!c || c.z) return 0; const a = c.ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; },
  // an opening: one more cell of the breach of a pour that has it (or is about to look for its basin), else a new pour
  open(w, x, y, z, L, f, id, c, wx, wz) {
    if (this.w !== w) { this.ps.length = 0; this.n = 0; this.w = w; }
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const P = this.ps[i]; if (P.f !== f || P.L !== L || P.c !== c) continue;
      if (P.st === 0) { P.seeds.push(x, y, z); P.A++; return P; }
      if (P.st === 1) { P.A++; this.visit(P, x, y, z); return P; }   // still looking: the basin grows from here too
      if (this.has(P, x, y, z)) { P.A++; return P; }
    }
    const P = { w, c, f, id, L, wx, wz, st: 0, seeds: [x, y, z], A: 1, reg: new Map(), cq: [], ch: 0, skm: new Map(), byCy: null, area: new Int32Array(LSY + 1), N: 0,
      lake: null, sArea: null, NS: 0, end: true, h: L, V: 0, D: 0, v: 0, rl: 0, rc: 0, dl: L - 1, dc: 0, lo: LSY, hi: -1, t: 0 };
    this.ps.push(P); this.n = this.ps.length; return P;
  },
  // the commands undone take their water along, and what was still to run in for them is forgotten
  cancel(c) { for (let i = this.ps.length - 1; i >= 0; i--) if (this.ps[i].c === c) this.ps.splice(i, 1); this.n = this.ps.length; },

  // ---- 1. the basin: a flood fill, chunk by chunk, bit-parallel inside a chunk ----
  // A chunk of 16³ is 128 words of 32 bits: word j = y·8 + z/2, bit = (z & 1)·16 + x. Its empty cells below the surface (E) are read
  // once; the region (bits) grows from the seeds by whole-word shifts (x: <<1 >>1 inside a row of 16, z: the other half or the next
  // word, y: ±8 words) until it stops, about as many rounds as the longest way inside the chunk; what reached a face seeds the
  // chunk next to it, which waits in a queue (FIFO: the same order every time). Hundreds of cells a round instead of one a step.
  at(P, cx, cy, cz) {
    const k = ckey(cx, cz) * 32 + cy; let e = P.reg.get(k);
    if (!e) { e = { cx, cy, cz, k, bits: new Uint32Array(128), E: null, S: null, q: false, n: 0, dead: false }; P.reg.set(k, e); }
    return e;
  },
  has(P, x, y, z) { if (y < 0 || y >= P.L) return false; const e = P.reg.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (!e || e.dead) return false; const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); return (e.bits[i >> 5] >>> (i & 31) & 1) === 1; },
  // a cell to grow the basin from (an opening): a seed bit of its chunk, the chunk to the queue
  visit(P, x, y, z) {
    if (y < 0 || y >= P.L) return; const e = this.at(P, x >> 4, y >> 4, z >> 4), i = (y & 15) << 8 | (z & 15) << 4 | (x & 15);
    (e.S || (e.S = new Uint32Array(128)))[i >> 5] |= 1 << (i & 31); if (!e.q) { e.q = true; P.cq.push(e); }
  },
  // the cells water may take: empty (or the pour's own stream), no furniture, below the surface
  mkE(P, e) {
    const col = P.w.cols.get(ckey(e.cx, e.cz)); if (!col || col.z) { e.dead = true; return null; }   // not loaded or packed: a wall for this pour
    const a = col.ch[e.cy], occ = col.occ && col.occ[e.cy], E = new Uint32Array(128), top = Math.max(0, Math.min(16, P.L - e.cy * 16)) * 8;
    if (typeof a === 'number') { if (a === 0) E.fill(0xffffffff, 0, top); }
    else for (let j = 0; j < top; j++) { const o = j << 5; let m = 0; for (let b = 0; b < 32; b++) if (a[o + b] === 0) m |= 1 << b; E[j] = m; }
    if (occ) for (let i = 0; i < 4096; i++) if (occ[i]) E[i >> 5] &= ~(1 << (i & 31));
    const s = P.skm.get(e.k); if (s) for (let j = 0; j < top; j++) E[j] |= s[j];
    return e.E = E;
  },
  grow(P, e) {
    e.q = false; const S = e.S; e.S = null; if (e.dead || !S) return; const E = e.E || this.mkE(P, e); if (!E) return;
    const R = e.bits, F = this.fA, N = this.fB, A = this.fC; let any = 0;
    for (let j = 0; j < 128; j++) { const f = S[j] & E[j] & ~R[j]; F[j] = f; A[j] = f; R[j] |= f; any |= f; }
    while (any) {
      any = 0;
      for (let j = 0; j < 128; j++) {
        const m = F[j], jz = j & 7;
        let d = (m << 1 & 0xfffefffe) | (m >>> 1 & 0x7fff7fff) | (m << 16) | (m >>> 16);
        if (jz > 0) d |= F[j - 1] >>> 16; if (jz < 7) d |= F[j + 1] << 16;
        if (j >= 8) d |= F[j - 8]; if (j < 120) d |= F[j + 8];
        const n = d & E[j] & ~R[j]; N[j] = n; any |= n;
      }
      for (let j = 0; j < 128; j++) { const n = N[j]; R[j] |= n; A[j] |= n; F[j] = n; }
    }
    let c = 0; for (let j = 0; j < 128; j++) if (A[j]) { let m = A[j]; m -= (m >>> 1) & 0x55555555; m = (m & 0x33333333) + ((m >>> 2) & 0x33333333); c += (((m + (m >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
    if (!c) return; e.n += c; P.N += c;
    // what reached the faces seeds the neighbours
    const T = this.fB, cx = e.cx, cy = e.cy, cz = e.cz;
    const give = (X, Y, Z) => {   // only the bits it has not got yet (and may take, once its cells were read): else it is not woken
      if (Y < 0 || Y * 16 >= P.L) return; let any = 0; for (let j = 0; j < 128; j++) any |= T[j]; if (!any) return; const nb = this.at(P, X, Y, Z); if (nb.dead) return;
      const R = nb.bits, E = nb.E; any = 0; for (let j = 0; j < 128; j++) { const t = T[j] & ~R[j] & (E ? E[j] : -1); T[j] = t; any |= t; } if (!any) return;
      const s = nb.S || (nb.S = new Uint32Array(128)); for (let j = 0; j < 128; j++) s[j] |= T[j]; if (!nb.q) { nb.q = true; P.cq.push(nb); } };
    for (let j = 0; j < 128; j++) T[j] = A[j] >>> 15 & 0x00010001; give(cx + 1, cy, cz);
    for (let j = 0; j < 128; j++) T[j] = A[j] << 15 & 0x80008000; give(cx - 1, cy, cz);
    T.fill(0); for (let y = 0; y < 16; y++) T[y * 8] = A[y * 8 + 7] >>> 16; give(cx, cy, cz + 1);
    T.fill(0); for (let y = 0; y < 16; y++) T[y * 8 + 7] = A[y * 8] << 16; give(cx, cy, cz - 1);
    T.fill(0); for (let j = 0; j < 8; j++) T[j] = A[120 + j]; give(cx, cy + 1, cz);
    T.fill(0); for (let j = 0; j < 8; j++) T[120 + j] = A[j]; give(cx, cy - 1, cz);
  },
  scan(P, end) {
    if (P.st === 0) { P.st = 1; this.stream(P); for (let i = 0; i < P.seeds.length; i += 3) this.visit(P, P.seeds[i], P.seeds[i + 1], P.seeds[i + 2]); }
    while (P.cq.length && P.N < FLOOD.max) {
      { const e = P.cq[P.ch]; P.cq[P.ch++] = null; if (P.ch === P.cq.length) { P.cq.length = 0; P.ch = 0; } this.grow(P, e); }
      if (P.ch > 4096) { P.cq.splice(0, P.ch); P.ch = 0; }
      if (now() > end) return false;
    }
    P.cq = null; P.byCy = Array.from({ length: LNCY }, () => []);
    for (const e of P.reg.values()) if (!e.dead && e.n) {
      e.E = null; P.byCy[e.cy].push(e);
      for (let l = 0; l < 16; l++) { let c = 0; for (let j = l * 8; j < l * 8 + 8; j++) { let m = e.bits[j]; if (!m) continue; m -= (m >>> 1) & 0x55555555; m = (m & 0x33333333) + ((m >>> 2) & 0x33333333); c += (((m + (m >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; } P.area[e.cy * 16 + l] += c; }
    }
    for (let y = 0; y < P.L; y++) if (P.area[y]) { if (y < P.lo) P.lo = y; P.hi = y; }
    P.st = 2; return true;
  },

  // ---- 2. the source: its surface in 2D, then the columns down; endless or a lake that sinks ----
  lake(P, end) {
    const w = P.w, y = P.L - 1, f = P.f, cap = Math.min(FLOOD.lake, Math.max(4096, 2 * P.N));
    if (!P.lake) {
      P.lake = { seen: new Map(), q: [P.wx, P.wz], qh: 0, cols: [] }; P.sArea = new Int32Array(LSY + 1); P.end = false;
      if (P.N === 0 || this.water(w, this.peek(w, P.wx, P.L, P.wz))) P.end = true;   // nothing to fill, or water stands over it (it runs from higher up)
      else this.mark(P.lake, P.wx, P.wz);
    }
    const S = P.lake; let k = 0;
    while (!P.end && S.qh < S.q.length) {
      const x = S.q[S.qh++], z = S.q[S.qh++]; let b = y; while (b > 0 && this.same(w, f, this.peek(w, x, b - 1, z))) b--;
      S.cols.push(x, z, b); for (let t = b; t <= y; t++) P.sArea[t]++; P.NS += y - b + 1;
      for (let d = 0; d < 4; d++) {
        const X = x + (d === 0 ? 1 : d === 1 ? -1 : 0), Z = z + (d === 2 ? 1 : d === 3 ? -1 : 0);
        if (!this.live(w, X, Z)) { P.end = true; break; }   // it goes on into land not loaded: the sea
        if (this.has(P, X, y, Z)) continue;   // the basin itself (with its stream)
        const u = this.peek(w, X, y, Z);
        if (this.same(w, f, u)) { if (this.water(w, this.peek(w, X, y + 1, Z))) { P.end = true; break; } if (this.mark(S, X, Z)) S.q.push(X, Z); continue; }   // higher water next to it: a river
        if (this.water(w, u)) { P.end = true; break; }   // another water: taken as endless
        if (u === 0) { let d = y - 1; while (d > y - 8 && d > 0 && this.peek(w, X, d, Z) === 0 && !this.has(P, X, d, Z)) d--; if (this.water(w, this.peek(w, X, d, Z)) && !this.has(P, X, d, Z)) { P.end = true; break; } }   // the surface steps down: it runs on (a river)
      }
      if (S.cols.length / 3 > cap) P.end = true;   // wider than twice the basin: the level would not move by a layer
      if (++k === 512) { k = 0; if (now() > end) return false; }
    }
    if (P.end) { P.h = P.L; P.lake.cols = null; }
    else {   // the level both end at: the lowest cells of the two together that hold the lake's water (the nearest whole layer)
      let C = 0, best = 1e18; P.h = P.L;
      for (let t = 0; t <= P.L; t++) { const d = Math.abs(C - P.NS); if (d <= best) { best = d; P.h = t; } C += P.area[t] + P.sArea[t]; }
      P.lake.cols = Int32Array.from(S.cols);
    }
    P.lake.seen = null; P.lake.q = null;
    for (let t = 0; t < P.h; t++) P.V += P.area[t];
    for (let t = P.h; t < P.L; t++) P.D += P.sArea[t];
    P.rl = P.lo; P.dl = P.L - 1; P.st = 3;
    if (P.h < P.L) this.unstream(P);
    return true;
  },
  mark(S, x, z) { const k = ckey(x >> 4, z >> 4); let m = S.seen.get(k); if (!m) S.seen.set(k, m = new Uint16Array(16)); const b = 1 << (x & 15); if (m[z & 15] & b) return false; m[z & 15] |= b; return true; },

  // ---- 3. the pour: a stream down from the opening, then the basin fills from the bottom and the lake sinks from the top ----
  // the stream, at once, before the basin is known: the cells of the breach and the way down from the first one (down while it can,
  // else aside where it can go down next, else aside), FLOOD.path cells at most. Its cells are gathered into chunk masks (P.skm) and
  // written as chunks; the flood fill goes through them. A lake that ends lower takes back those above its end level (unstream)
  stream(P) {
    const w = P.w, rc = Crash.rc && Crash.rc.size ? Crash.rc : null; let lk = -1, lc = null, mk = -1, lm = null;
    const free = (X, Y, Z) => {   // empty, loaded, no furniture, not yet in the stream, no rubble on its way there
      if (Y < 0 || Y >= P.L) return false; const ck = ckey(X >> 4, Z >> 4); if (ck !== lk) { lk = ck; lc = w.cols.get(ck); } if (!lc || lc.z) return false;
      const cy = Y >> 4, a = lc.ch[cy], i = (Y & 15) << 8 | (Z & 15) << 4 | (X & 15); if ((typeof a === 'number' ? a : a[i]) !== 0) return false; const o = lc.occ && lc.occ[cy]; if (o && o[i]) return false;
      const k = ck * 32 + cy; if (k !== mk) { mk = k; lm = P.skm.get(k) || null; } if (lm && lm[i >> 5] >>> (i & 31) & 1) return false;
      return !(rc && rc.has(this.key(X, Y, Z)));
    };
    const put = (x, y, z) => { if (!free(x, y, z)) return; const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); if (!lm) { P.skm.set(mk, lm = new Uint32Array(128)); } lm[i >> 5] |= 1 << (i & 31); };
    for (let i = 0; i < P.seeds.length; i += 3) put(P.seeds[i], P.seeds[i + 1], P.seeds[i + 2]);
    let x = P.seeds[0], y = P.seeds[1], z = P.seeds[2];
    for (let s = 0; s < FLOOD.path && y > 0; s++) {
      if (free(x, y - 1, z)) { y--; put(x, y, z); continue; }
      let nx = 0, nz = 0, got = 0;
      for (let d = 0; d < 4 && got < 2; d++) { const X = x + (d === 0 ? 1 : d === 1 ? -1 : 0), Z = z + (d === 2 ? 1 : d === 3 ? -1 : 0); if (!free(X, y, Z)) continue; const dn = free(X, y - 1, Z) ? 2 : 1; if (dn > got) { got = dn; nx = X; nz = Z; } }
      if (!got) break; x = nx; z = nz; put(x, y, z);
    }
    this.skw(P, 0, P.id, 0);
  },
  unstream(P) { this.skw(P, P.id, 0, P.h); },   // (the stream is all of the pour's id)
  // the stream's chunks, cells at y >= y0: from → to (recorded)
  skw(P, from, to, y0) {
    const rec = this.rec(P), M = this.fA;
    for (const [k, m] of P.skm) {
      const cy = k % 32, ck = Math.floor(k / 32), cx = Math.floor(ck / 65536) - 32768, cz = ck % 65536 - 32768, j0 = Math.max(0, Math.min(128, (y0 - cy * 16) * 8)); if (j0 >= 128) continue;
      M.fill(0); for (let j = j0; j < 128; j++) M[j] = m[j];
      const r = rec ? rec.ent(cx, cy, cz, from, to) : null, n = this.wr(P.w, cx, cy, cz, M, j0, 128, from, to, r ? r.bits : null); if (r) rec.n += n;
    }
    this.cost(P);
  },
  // the record of the command (also before it reaches the history: a blast is pushed once its rubble has landed); the builders'
  // water is nobody's. An undone command has no pours left (cancel)
  rec(P) { const c = P.c; return c ? c.wet || (c.wet = new Wet()) : null; },
  cost(P) { const c = P.c, r = c && c.wet; if (!r) return; const nb = Math.ceil(r.bytes / 10), d = nb - r.cc; if (!d) return; r.cc = nb; c.cells = (c.cells | 0) + d; if (Hist.list.indexOf(c) >= 0) Hist.cells += d; },
  // the volume that has run in so far, and the layers it fills (whole layers only: the surface stays flat)
  pour(P, dt) {
    const w = P.w, rec = this.rec(P);
    const lvl = P.end ? P.L : Math.max(P.h, P.dl + 1), head = Math.max(1, lvl - P.rl), q = Math.max(FLOOD.min, FLOOD.cd * P.A * Math.sqrt(2 * 9.8 * .2 * head), Math.max(P.V, P.D) / FLOOD.T);
    P.v += q * dt; P.t += dt;
    const a = P.rl; while (P.rl < P.h && P.rc + P.area[P.rl] <= P.v) P.rc += P.area[P.rl++];
    if (P.rl > a) this.fill(P, a, P.rl, rec);
    const b = P.dl; while (P.dl >= P.h && P.dc + P.sArea[P.dl] <= P.v) P.dc += P.sArea[P.dl--];
    if (P.dl < b) this.drain(P, P.dl + 1, b + 1, rec);
    this.cost(P);
    return P.rl >= P.h && (P.end || P.dl < P.h);
  },
  // layers [y0, y1) of the basin: chunk by chunk, the bits of those layers
  fill(P, y0, y1, rec) {
    for (let cy = y0 >> 4; cy <= (y1 - 1) >> 4; cy++) {
      const j0 = (Math.max(y0, cy * 16) & 15) * 8, j1 = ((Math.min(y1, cy * 16 + 16) - 1) & 15) * 8 + 8;
      for (const e of P.byCy[cy]) { const r = rec ? rec.ent(e.cx, e.cy, e.cz, 0, P.id) : null, n = this.wr(P.w, e.cx, e.cy, e.cz, e.bits, j0, j1, 0, P.id, r ? r.bits : null); if (r) rec.n += n; }
    }
  },
  // layers [y0, y1) of the lake to air: the columns that reach them, gathered into chunk masks
  drain(P, y0, y1, rec) {
    const C = P.lake.cols, M = new Map(), w = P.w;   // per chunk and per shade of the water there (undo gives each cell its own back)
    for (let i = 0; i < C.length; i += 3) {
      const x = C[i], z = C[i + 1], b = Math.max(C[i + 2], y0); if (b >= y1) continue;
      for (let y = b; y < y1; y++) { const id = this.peek(w, x, y, z); if (!this.same(w, P.f, id)) continue; const k = (ckey(x >> 4, z >> 4) * 32 + (y >> 4)) + ':' + id; let m = M.get(k); if (!m) M.set(k, m = { cx: x >> 4, cy: y >> 4, cz: z >> 4, id, bits: new Uint32Array(128) }); const j = (y & 15) << 8 | (z & 15) << 4 | (x & 15); m.bits[j >> 5] |= 1 << (j & 31); }
    }
    for (const m of M.values()) { const r = rec ? rec.ent(m.cx, m.cy, m.cz, m.id, 0) : null, n = this.wr(w, m.cx, m.cy, m.cz, m.bits, 0, 128, m.id, 0, r ? r.bits : null); if (r) rec.n += n; }
  },
  // The one writer of the flood: the cells of chunk (cx, cy, cz) in mask M, words [j0, j1), that hold `from` (any but `to` when
  // from < 0) take `to`; furniture cells are kept. What changed is or-ed into `done`. The bookkeeping of Land.set (the sea, the grass,
  // the far tiles, the walkers, the meshes around) is done once for the chunk. Returns the cells changed.
  wr(w, cx, cy, cz, M, j0, j1, from, to, done) {
    const col = w.cols.get(ckey(cx, cz)); if (!col || col.z) return 0;   // gone or packed meanwhile: it stays as it is
    const occ = col.occ && col.occ[cy], rc = from === 0 && Crash.rc && Crash.rc.size ? Crash.rc : null; let n = 0;   // rc: cells where flying rubble is about to land (78_crash.js): taken
    if (!(col.mod & 1 << cy) && Grass.byCol.size) Grass.lift(w, col, cy);   // flattened grass stands up again first (79_grass.js)
    if (j0 === 0 && j1 === 128 && !occ && !rc && typeof col.ch[cy] === 'number' && (from < 0 ? col.ch[cy] !== to : col.ch[cy] === from) && this.full(M)) {
      col.ch[cy] = to; n = 4096; if (done) done.set(FBIT);   // the whole chunk is one number again
    } else {
      const A = w.arr(col, cy);
      for (let j = j0; j < j1; j++) {
        let m = M[j] | 0, d = 0; if (!m) continue; const o = j << 5;
        while (m) { const lb = m & -m, i = o + 31 - Math.clz32(lb); m ^= lb; const v = A[i]; if ((from < 0 ? v !== to : v === from) && !(occ && occ[i]) && !(rc && rc.has(this.key(cx * 16 + (i & 15), cy * 16 + (i >> 8), cz * 16 + (i >> 4 & 15))))) { A[i] = to; d |= lb; n++; } }
        if (d && done) done[j] |= d;
      }
      if (n && j1 === 128 && !occ) { let u = true; for (let i = 0; i < 4096; i++) if (A[i] !== to) { u = false; break; } if (u) col.ch[cy] = to; }   // all water (or all air) now: one number again
    }
    if (!n) return 0;
    col.sv = (col.sv | 0) + 1; if (!col.mod) w.modMark(cx, cz); col.mod |= 1 << cy; w.ltDirty = true; w.modEdit(cx * 16 + 8, cz * 16 + 8);
    if (w.ed && w.ed.length < 8192) w.ed.push(cx * 16 + 8, cz * 16 + 8);   // the walkers learn about it (Nav.edits)
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { const k = ckey(x, z); for (let c = cy - 1; c <= cy + 1; c++) if (c >= 0 && c < LNCY) w.dirty.add(k * 32 + c); }
    return n;
  },
  full(M) { if (M === FBIT) return true; for (let j = 0; j < 128; j++) if ((M[j] | 0) !== -1) return false; return true; },
  // the cells opened beside the basin while it filled: those still empty run in now, for the same command
  later(w, P) { const L = P.late; P.late = null; for (let i = 0; i < L.length; i += 3) if (this.peek(w, L[i], L[i + 1], L[i + 2]) === 0) this.near(w, L[i], L[i + 1], L[i + 2], P.c); },
  update(dt) {
    if (!this.ps.length) return; const w = this.w; if (w !== Walk.w) return this.reset(); if (Crash.hold) return;
    const end = now() + FLOOD.ms;
    for (let i = 0; i < this.ps.length; i++) {
      const P = this.ps[i];
      if (P.st < 2 && (now() > end || !this.scan(P, end))) continue;   // the time of this frame is used up: on in the next one
      if (P.st === 2 && (now() > end || !this.lake(P, end))) continue;
      if (P.st === 3 && this.pour(P, Math.min(dt, .1))) { const r = P.c && P.c.wet; if (r) r.pack(); this.ps.splice(i--, 1); if (P.late) this.later(w, P); }
    }
    this.n = this.ps.length;
  },
};
