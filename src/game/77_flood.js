// ---------- water runs into what is opened next to it ----------
// The water of the world is blocks (the sea, lakes, rivers, waterfalls). When a cell next to water becomes empty (dynamite, the pickaxe, a
// crash, a collapse, a broken dam), the water runs in. Not cell by cell at the speed of a frame, but the way water finds its way
// (build 406: a hierarchical engine; build 448: no boundary that isn't there, in order, as a front like a stream, not at once):
//   1. the source: its surface is walked in 2D (one layer, then columns down). A surface that runs off to land not loaded, that is not
//      flat (a river) or wider than FLOOD.lake is endless (the sea); else it is a lake with a known area per layer;
//   2. the way (invasion, lowest first): from the opening the water always takes the lowest empty cell next to what it holds (a queue
//      per layer, first come first served within one). A finite lake gives one cell from its top layer for each cell taken, so the two
//      stop at one level. The water runs on (an outlet) when it reaches land not loaded along open ground (a cave edge is a wall),
//      water lower than its source, or more than FLOOD.max cells: then the sea keeps the path it took full and a lake drains down to
//      the lowest lip on that path (the spill). Land not loaded is never a wall: before build 448 the water stood there as a flat sheet
//      with a straight wall;
//   3. the front: the cells taken are written in the order a stream reaches them (from the opening, a step down costs 1 tick, aside or
//      up 2), the ticks run at 2·√(2 g h) of the head h, between FLOOD.v0 and FLOOD.v1 cells a second; the volume that has run through
//      the opening still follows Torricelli, 3 · A · √(2 g Δh) cells a second (A: cells of the opening; Cd 0.6, a cell 20 cm), but never
//      slower than the whole way in FLOOD.T seconds or FLOOD.min cells a second. A lake sinks layer by layer from the top as the water
//      runs out of it. Cells are written chunk by chunk (one bookkeeping and one remesh per chunk; a chunk all of water is one number);
//   4. the stream runs out: a lake that runs off sinks to just below the sill of its way; then the water on the way that does not stand
//      in a hollow (its best way to where the water runs off never climbs above it) is taken away as a front from the opening down.
//   5. drops: a body of at most DRIP.small cells (a few cubes built in the air, a cube whose post was knocked away) is no lake to pour
//      from: each cell falls as itself, runs off ledges and spreads into a puddle; the number of cells never changes (see 5. below).
//   6. spray: water that came down from the air (thrown by a blast) is water again only where the land holds it (holds, see 6. below).
// Water never climbs above its source: a pit above the surface stays dry. One rule and the world as it is: nothing random, the order
// of the cells is the order of the invasion and the front, the same water everywhere and whatever the frame times. The water that ran
// in (and the lake that ran out) belongs to the command that opened the way (c.wet, chunk bitsets): one undo step takes it away
// together with the hole, redo brings both back. Cells where flying rubble is about to land (Crash.rc) are left to it.
// Playing together (build 431, Anton: only the player's input travels, every device works out the world itself): no water goes over the
// net. The edits travel as they always did ('b', 81_net.js), each batch with the number of the command that made it (nk: who + number);
// every device, the owner's and the guests', lets the water run into the hole with this same engine and keeps it in a record of that
// command (ext: the commands of the others). An undo or a redo is one 'fu' message: each device takes back or brings back its own water.
const FLOOD = { min: 900, T: 20, cd: 3, max: 1 << 22, up: LSY, ms: 4, lake: 1 << 21, v0: 8, v1: 40, wide: 1 << 15 };   // cells a second at least, the longest pour in seconds, Torricelli factor (cells), the most cells one pour works out (past it the water runs on), how far above the opening its surface is looked for, ms of work a frame, the widest lake surface (cells), the speed of the front in cells a second (slowest, fastest), the cells of lower water that make it a body the water runs off into
// drops: a body of water of at most `small` cells falls cell by cell; `bfs`: the most cells looked through for a lower place beside the water
// a drop lands on (a bigger body takes the drop in: its level would rise by less than a cell); hz: ticks a second; ms: work per frame
const DRIP = { small: 512, bfs: 4096, hz: 30, max: 1 << 16, ms: 3, g: 49, vt: 90, work: 120000 };   // g: cells/s² (9.8 m/s², a cell is 20 cm); vt: the fastest fall, cells/s; work: the cells one go of a tick looks at, at most
const FBIT = new Uint32Array(128).fill(0xffffffff);   // all the cells of a chunk

// The cells a command changed with the water, as chunks: per chunk of 16³ a bitset of the cells written and the ids before (a) and
// after (b), in the order they were made. Undo (backwards) and redo write only the cells that still hold the other id.
class Wet {
  constructor() { this.cs = []; this.m = new Map(); this.n = 0; this.zip = null; }
  get length() { return this.n; }
  get bytes() { return this.zip ? this.zip.length : this.cs.length * 560; }
  ent(cx, cy, cz, a, b) {
    if (this.zip) this.open();
    const k = ckey(cx, cz) * 32 + cy; let l = this.m.get(k); if (!l) this.m.set(k, l = []);
    for (const e of l) if (e.a === a && e.b === b) return e;
    const e = { cx, cy, cz, a, b, bits: new Uint32Array(128) }; l.push(e); this.cs.push(e); return e;
  }
  // Nothing runs any more: the entries as bytes (CellOut, 68_hist.js), a cell is in one entry, so their order says nothing. Whoever asks
  // for the entries gets them spread out again
  seal() {
    if (this.zip || !this.n) return; const G = new Map(), O = new CellOut(), S = new Int32Array(4096);
    for (const e of this.cs) { const k = ckey(e.cx, e.cz) * 32 + e.cy, l = G.get(k); if (l) l.push(e); else G.set(k, [e]); }
    for (const l of G.values()) {
      S.fill(0);
      for (const e of l) for (let j = 0, v = 0; j < 128; j++) { let m = e.bits[j]; if (!m) continue; v = v || O.id(e.a, e.b, 0); if (m === 0xffffffff) S.fill(v, j * 32, j * 32 + 32); else for (; m; m &= m - 1) S[j * 32 + 31 - Math.clz32(m & -m)] = v; }
      O.chunk(l[0].cx, l[0].cy, l[0].cz, S);
    }
    this.close(O.end());
  }
  close(Z) { this.zip = Z; this.cs = []; this.m = new Map(); }
  open() { const Z = this.zip; if (!Z) return; this.zip = null; cellRuns(Z, (cx, cy, cz, i, l, a, b) => { const B = this.ent(cx, cy, cz, a, b).bits; for (const e = i + l; i < e; i++) if (i & 31 || e - i < 32) B[i >> 5] |= 1 << (i & 31); else { B[i >> 5] = 0xffffffff; i += 31; } }); }
  // The cells in mask D of chunk (cx, cy, cz) went from a to b: the one way into the record. A cell is in one entry, with what it
  // held before the command and what it holds now. A cell another entry had brought to `a` is taken out of that one and written
  // with its first id (nothing when it is back at what it was): thrown water came down in the crater, the sea took the drop in
  // (80 → 0) and then filled its place (0 → 83); as two entries, redo left the cell dry or wet by the order they were made in
  add(cx, cy, cz, a, b, D) {
    if (this.zip) this.open();
    const l = this.m.get(ckey(cx, cz) * 32 + cy), pc = m => { let c = 0; for (; m; m &= m - 1) c++; return c; };
    if (l) for (let q = 0, L = l.length; q < L; q++) {
      const e = l[q]; if (e.b !== a) continue; let t = null;
      for (let j = 0; j < 128; j++) {
        const ov = e.bits[j] & D[j]; if (!ov) continue; e.bits[j] &= ~ov; D[j] &= ~ov; const c = pc(ov); this.n -= c;
        if (e.a !== b) { (t || (t = this.ent(cx, cy, cz, e.a, b))).bits[j] |= ov; this.n += c; }
      }
    }
    let e = null; for (let j = 0; j < 128; j++) if (D[j]) { (e || (e = this.ent(cx, cy, cz, a, b))).bits[j] |= D[j]; this.n += pc(D[j]); }
  }
  do(w) { const Z = this.zip; this.open(); for (const e of this.cs) Flood.wr(w, e.cx, e.cy, e.cz, e.bits, 0, 128, e.a, e.b, null); if (Z) this.close(Z); }
  undo(w) { const Z = this.zip; this.open(); for (let i = this.cs.length - 1; i >= 0; i--) { const e = this.cs[i]; Flood.wr(w, e.cx, e.cy, e.cz, e.bits, 0, 128, e.b, e.a, null); } if (Z) this.close(Z); }
  rows() { this.open(); const o = []; for (const e of this.cs) o.push([e.cx, e.cy, e.cz, e.a, e.b, Flood.pop(e.bits)]); return o; }   // for tests
}

const Flood = {
  w: null, n: 0, ps: [], rq: [], hq: [], dr: [], dk: new Set(), dt: 0, tk: null, big: null, wu: 0, dm: new Uint32Array(128), dn: new Uint32Array(128), wp: null, mute: 0, cur: null, fA: new Uint32Array(128), fB: new Uint32Array(128), fC: new Uint32Array(128),   // ps: the pours running; cur: the command being done right now (before it is in the history); 0: a change of nobody's (the builders)
  ext: new Map(), xw: null, seq: 1, EXT: 1 << 23,   // the commands of the other players (their water on this device) by 'who:number'; the numbers of this device's commands; bytes kept for the others
  reset() { this.w = null; this.ps.length = 0; this.n = 0; this.ext.clear(); this.rq = []; this.hq = []; this.dr = []; this.dk.clear(); this.dt = 0; this.tk = null; this.big = null; },
  busy() { return this.ps.length > 0 || this.hq.length > 0 || this.dr.length > 0 || !!this.tk || this.rq.length > 0 && !(Crash.rc && Crash.rc.size); },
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
      if (!this.water(w, id) || this.dk.has(this.key(X, Y, Z))) continue;   // (a drop on its way is no water to run in from: it has not come to rest, and one crossing the sea would raise the sea by its own height)
      const f = this.fam(w, id); let t = Y; while (t < Y + FLOOD.up && this.same(w, f, this.peek(w, X, t + 1, Z)) && !this.dk.has(this.key(X, t + 1, Z))) t++;   // the surface of that water: everything below it fills
      if (y > t) continue;
      const cc = c === undefined ? this.who() : c;
      // the regime goes by the size of that water: a few cubes are no source to pour from, they move as drops (5.) and keep their number
      if (!this.ps.some(P => P.f === f && P.L === t + 1 && P.c === cc) && !this.more(w, X, Y, Z, DRIP.small)) { for (let v = Y; v <= t && v < Y + DRIP.small; v++) this.drip(X, v, Z, cc); return; }
      return this.open(w, x, y, z, t + 1, f, this.deep(w, f, id), cc, X, Z);
    }
    // the cell above is empty and water stands beside that one: it runs over the edge and down into this cell (down first, then a step
    // aside and down: water never stands on a ledge over a hole)
    if (y + 1 < LSY && this.peek(w, x, y + 1, z) === 0 && !w.occAt(x, y + 1, z)) for (let k = 1; k < 5; k++) {
      const X = x + (k === 1) - (k === 2), Z = z + (k === 3) - (k === 4); if (this.water(w, this.peek(w, X, y + 1, Z))) return this.near(w, x, y + 1, z, c);
    }
    // no water beside it yet, but a basin that is filling right now is: the cell waits for the end of that pour and then runs in as
    // an opening of its own (else a cell opened next to the rising water mid-pour stayed an air bubble under it)
    for (const P of this.ps) { if (P.st < 1 || y >= P.L) continue; for (let k = 0; k < 6; k++) if (this.has(P, x + (k === 0) - (k === 1), y + (k === 2) - (k === 3), z + (k === 4) - (k === 5))) { (P.late || (P.late = [])).push(x, y, z); return; } }
  },
  // many cells have become empty at once (Land.clear; x, y, z, id, … from i0 to i1): the water beside the hole runs in. Looked at
  // when all of the hole is there, so a cell that held water itself, or stood between water, is no opening unless water still
  // stands beside it; a cell the water has reached meanwhile is none either
  holed(w, cells, i0, i1) { if (this.mute || w !== Walk.w || !w.inf) return; for (let i = i0; i < i1; i += 4) if (this.peek(w, cells[i], cells[i + 1], cells[i + 2]) === 0) this.near(w, cells[i], cells[i + 1], cells[i + 2]); },
  // a cell of water was put (Land.set: a block of water built, painted, or come over the net): water never hangs in the air. In the next
  // update, once the whole edit is in, a cell with an empty one under it, or with an empty one beside it and under that, becomes a drop
  // (5. below); the cells over it follow as it leaves (a block of water put cell by cell falls as one body)
  hang(w, x, y, z) {
    if (this.mute || w !== Walk.w || !w.inf) return;
    // put on water with a side open, it stands above the level of the water under it (water thrown by a blast that came down where
    // the sea had run back, a cube built on a lake): a drop at once, on every device the cell comes to, so the water under it takes
    // it in or lets it run off (5.), and it is never a step on the surface of the sea for a pour to rise to
    if (this.water(w, this.peek(w, x, y - 1, z))) for (let k = 0; k < 4; k++) {
      const X = x + (k === 0) - (k === 1), Z = z + (k === 2) - (k === 3);
      if (this.dk.has(this.key(X, y, Z)) || this.peek(w, X, y, Z) === 0 && !w.occAt(X, y, Z) && this.live(w, X, Z)) return this.drip(x, y, z, this.who());
    }
    this.hq.push(x, y, z, this.who());
  },
  fall(w) {
    const q = this.hq; this.hq = []; if (!w || !w.inf) return;
    const free = (X, Y, Z) => Y > 0 && this.live(w, X, Z) && this.peek(w, X, Y, Z) === 0 && !w.occAt(X, Y, Z);
    for (let j = 0; j < q.length; j += 4) {
      const x = q[j], y = q[j + 1], z = q[j + 2], c = q[j + 3]; if (!this.water(w, this.peek(w, x, y, z))) continue;
      if (free(x, y - 1, z)) { this.drip(x, y, z, c); continue; }
      for (let k = 0; k < 4; k++) { const X = x + (k === 0) - (k === 1), Z = z + (k === 2) - (k === 3); if (free(X, y, Z) && free(X, y - 1, Z)) { this.drip(x, y, z, c); break; } }
    }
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
  live(w, x, z) { const c = w.cols.get(ckey(x >> 4, z >> 4)); return !!c; },   // loaded
  peek(w, x, y, z) { if (y < 0 || y >= LSY) return 0; const c = w.cols.get(ckey(x >> 4, z >> 4)); if (!c) return 0; return w.cell(c, (z & 15) << 4 | (x & 15), y); },
  // an opening: one more cell of the breach of a pour that has it (or is about to look for its basin), else a new pour
  open(w, x, y, z, L, f, id, c, wx, wz) {
    if (this.w !== w) { this.ps.length = 0; this.n = 0; this.w = w; }
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const P = this.ps[i]; if (P.f !== f || P.L !== L || P.c !== c) continue;
      if (P.st <= 1 || P.st === 2 && !P.bh) { P.seeds.push(x, y, z); P.A++; return P; }   // its way has not started (invade makes the queue and takes the seeds first; once the way is found the queue is gone again, and a seed would never be read)
      // still finding its way: it goes from here too (even if it was offered when still solid). And it is an opening like the first ones:
      // the front starts from it as well (flow walks from the seeds through the cells of the way; a cell with standing water on every
      // side, told of a frame after the pour began, was on the way and no front ever reached it: an air bubble under the sea on the
      // device whose blast told the water of its hole over several frames, and water on the device that got the hole in one message)
      if (P.st === 2) { P.A++; P.seeds.push(x, y, z); this.push(P, x, y, z, 2); return P; }
      if (this.has(P, x, y, z)) { P.A++; (P.late || (P.late = [])).push(x, y, z); return P; }   // offered once, maybe while a block stood there: looked at again at the end (build 457: dry cells under the water where a falling block had been)
    }
    const P = { w, c, f, id, L, wx, wz, st: 0, seeds: [x, y, z], A: 1, reg: new Map(), lake: null, sArea: null, NS: 0, end: true,
      B: null, bh: null, bl: LSY, n: 0, spill: -1, out: false, lt: L - 1, lr: 0, keep: L - 1, D: 0, top: new Map(),
      fq: null, fh: null, fn: 0, tk: 0, S: FLOOD.v0, y0: y, v: 0, t: 0, wn: 0, dl: L - 1, dc: 0 };
    this.ps.push(P); this.n = this.ps.length; return P;
  },
  // the commands undone take their water along, and what was still to run in for them is forgotten
  cancel(c) { for (let i = this.ps.length - 1; i >= 0; i--) if (this.ps[i].c === c) this.ps.splice(i, 1); if (this.dr.some(d => d.c === c)) { this.fold(); this.dr = this.dr.filter(d => d.c !== c); this.dk = new Set(this.dr.map(d => this.key(d.x, d.y, d.z))); } this.hq = this.hq.filter((v, j, q) => q[j - j % 4 + 3] !== c); this.n = this.ps.length + this.dr.length; if (this.rq.length) { const q = []; for (let j = 0; j < this.rq.length; j += 4) if (this.rq[j + 3] !== c) q.push(this.rq[j], this.rq[j + 1], this.rq[j + 2], this.rq[j + 3]); this.rq = q; } },

  // ---- the cells: per chunk of 16³ the cells the water was offered (bits) and the cells it took (F); word j = y·8 + z/2, bit = (z & 1)·16 + x
  at(P, cx, cy, cz) {
    const k = ckey(cx, cz) * 32 + cy; let e = P.reg.get(k);
    if (!e) { e = { cx, cy, cz, k, bits: new Uint32Array(128), F: null }; P.reg.set(k, e); }
    return e;
  },
  has(P, x, y, z) { if (y < 0 || y >= P.L) return false; const e = P.reg.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (!e) return false; const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); return (e.bits[i >> 5] >>> (i & 31) & 1) === 1; },
  fget(P, x, y, z) { const e = P.reg.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (!e || !e.F) return false; const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), b = 1 << (i & 31); if (!(e.F[i >> 5] & b)) return false; e.F[i >> 5] &= ~b; return true; },   // (and takes it off)

  // ---- 2. the way: the water goes to the lowest place it can reach next ----
  // From the opening the water always takes the lowest empty cell beside what it already holds (a queue per layer, first come first
  // served in a layer: the same order every time). So it falls down a drop, runs down a slope, spreads over a floor, fills a hollow up to
  // its rim and runs over it on down to the next one: the way real water finds through the land, and the end it settles to. It stops when
  //   - the lake it comes from and the water it took stand level (a lake sinks one cell per cell it gives: from its top layer down);
  //   - it reaches land not loaded, or water that stands lower (another lake, a river, the sea further down), or more than FLOOD.max
  //     cells: there it runs off. An endless source keeps the way it found full (a new stream); a lake drains down to the highest
  //     point of that way (its sill), the rest has run off;
  //   - nothing is left it can reach below the surface of its source (a pit by the sea fills up to the level of the sea).
  // (Before build 448 the basin was every empty cell below the source's surface and land not loaded was a wall: a river let out onto a
  // slope stood as a flat sheet over the valley, with a straight wall where the loaded land ended.)
  push(P, x, y, z, o) {
    if (y < 0 || y >= P.L) return;
    if (o !== 1) { const e = this.at(P, x >> 4, y >> 4, z >> 4), i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), b = 1 << (i & 31); if (e.bits[i >> 5] & b && !o) return; e.bits[i >> 5] |= b; o = 0; }   // o 2: again, offered or not
    const B = P.B || (P.B = new Array(LSY).fill(null)); let q = B[y]; if (!q) q = B[y] = []; q.push(x, z, o); if (y < P.bl) P.bl = y;
  },
  // water at (x, y, z) that is not the source: its surface is lower than the source's (it is where the water runs off to)
  lower(P, x, y, z) {
    const k = x * 65536 + z; let t = P.top.get(k);
    if (t === undefined) { t = y; while (t < LSY - 1 && this.water(P.w, this.peek(P.w, x, t + 1, z))) t++; P.top.set(k, t); }
    return t < P.L - 1 && this.wide(P, x, y, z);
  },
  // the cell holds water the command of this pour let in (another pour of it got there first)
  ours(P, x, y, z) {
    const r = P.c && P.c.wet; if (r) r.open(); const l = r && r.m.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (!l) return false;
    const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), b = 1 << (i & 31); for (const e of l) if (e.a === 0 && e.bits[i >> 5] & b) return true; return false;
  },
  // the water at (x, y, z) is a body that takes what runs into it and stays as it is: it goes on past the land loaded or is bigger than
  // FLOOD.wide cells (a river's lower reach, a lake, the sea). A small pool lower down (a pocket of water in a cave the crater cut into,
  // a pond) is no way off: it is filled over like the land around it (build 457: a pocket of cave water by a crater stopped a river
  // pouring in after two cells). Cached per pour for every cell it walks
  wide(P, x, y, z) {
    const W = P.wide || (P.wide = new Map()), k0 = this.key(x, y, z), c = W.get(k0); if (c !== undefined) return c;
    const w = P.w, seen = new Set([k0]), q = [x, y, z]; let big = false;
    for (let h = 0; h < q.length && !big; h += 3) {
      const a = q[h], b = q[h + 1], d = q[h + 2];
      for (let n = 0; n < 6; n++) {
        const X = a + (n === 0) - (n === 1), Y = b + (n === 2) - (n === 3), Z = d + (n === 4) - (n === 5); if (Y < 0 || Y >= LSY) continue;
        if (!this.live(w, X, Z)) { big = true; break; }
        const k = this.key(X, Y, Z); if (seen.has(k)) continue; const u = W.get(k); if (u !== undefined) { if (u) { big = true; break; } continue; }
        if (!this.water(w, this.peek(w, X, Y, Z))) continue; seen.add(k); q.push(X, Y, Z); if (seen.size > FLOOD.wide) { big = true; break; }
      }
    }
    for (const k of seen) W.set(k, big);
    return big;
  },
  // a cell of the lake the pour comes from (a lake that is not endless knows its columns)
  src(P, x, y, z) {
    const C = P.lake && P.lake.cols; if (!C) return false;
    if (!P.lk) { P.lk = new Map(); for (let i = 0; i < C.length; i += 3) P.lk.set(C[i] * 65536 + C[i + 1], C[i + 2]); }
    const b = P.lk.get(x * 65536 + z); return b !== undefined && y >= b;
  },
  // more than n cells of water joined to (x, y, z), or water that goes on into land not loaded (a body that is no puddle of drops)
  more(w, x, y, z, n) {
    const seen = new Set([this.key(x, y, z)]), q = [x, y, z];
    for (let h = 0; h < q.length; h += 3) for (let d = 0; d < 6; d++) {
      const X = q[h] + (d === 0) - (d === 1), Y = q[h + 1] + (d === 2) - (d === 3), Z = q[h + 2] + (d === 4) - (d === 5); if (Y < 0 || Y >= LSY) continue;
      if (!this.live(w, X, Z)) return true;
      const k = this.key(X, Y, Z); if (seen.has(k) || !this.water(w, this.peek(w, X, Y, Z)) || this.dk.has(k)) continue; seen.add(k); q.push(X, Y, Z); if (seen.size > n) return true;
    }
    return false;
  },
  // nothing solid above (x, y, z) in its column, and that ground is as the world made it: the open land goes on past the edge of what is
  // loaded (cached per column: the highest solid cell, -2 when the ground there was dug). A pit, a crater, a trench at the edge is not
  // open land: the ground beyond is as high as this column was before, a wall (build 457: a crater by a big lake at the edge of the land
  // loaded counted as a way off and stayed half dry)
  sky(P, x, y, z) {
    const k = -1 - (x * 65536 + z); let t = P.top.get(k);
    if (t === undefined) {
      t = LSY - 1; while (t >= 0) { const u = this.peek(P.w, x, t, z); if (u && !this.water(P.w, u)) break; t--; }
      const c = P.w.cols.get(ckey(x >> 4, z >> 4)), m = c ? c.mod | 0 : 0; if (m && (m >> (Math.max(t, 0) >> 4) & 3)) t = LSY;   // dug (or built) at the ground or the chunk above it
      P.top.set(k, t);
    }
    return t < y;
  },
  invade(P, end) {
    const w = P.w, B = P.B || (P.B = new Array(LSY).fill(null));
    if (!P.bh) { P.bh = new Int32Array(LSY); for (let i = 0; i < P.seeds.length; i += 3) this.push(P, P.seeds[i], P.seeds[i + 1], P.seeds[i + 2], 0); }
    // the column and the chunk record of the last cell looked at (most neighbours share them)
    let ck = NaN, cc = null, ek = NaN, ee = null, k = 0;
    const run = P.f !== -2;   // the sea is the lowest water there is: nothing it reaches runs off (land not loaded by it is more sea or its shore, a cell of swell is no fall), it fills all below its level
    const col = (X, Z) => { const q = ckey(X >> 4, Z >> 4); if (q !== ck) { ck = q; cc = w.cols.get(q) || null; } return cc; };
    const ent = (X, Y, Z) => { const q = ckey(X >> 4, Z >> 4) * 32 + (Y >> 4); if (q !== ek) { ek = q; ee = P.reg.get(q) || this.at(P, X >> 4, Y >> 4, Z >> 4); } return ee; };
    for (;;) {
      while (P.bl < P.L && (!B[P.bl] || P.bh[P.bl] >= B[P.bl].length)) { B[P.bl] = null; P.bh[P.bl] = 0; P.bl++; }
      if (P.bl >= P.L) break;   // nothing more it can reach below the surface of its source
      const y = P.bl; if (!P.end && (P.lt < 0 || !P.sArea[P.lt] || y >= P.lt)) break;   // the lake and this water stand level (or the lake is gone)
      const q = B[y], h = P.bh[y], x = q[h], z = q[h + 1], o = q[h + 2]; P.bh[y] = h + 3;
      if (o === 1 || P.n >= FLOOD.max) {   // land not loaded, lower water, or further than worked out: it runs off there
        P.out = true; if (o) { P.ox = x; P.oy = y; P.oz = z; const t = P.top.get(x * 65536 + z); P.ot = t === undefined ? -1 : t; }   // (where: the stream runs out there later)
        break;
      }
      const c0 = col(x, z), i0 = (y & 15) << 8 | (z & 15) << 4 | (x & 15); if (!c0) continue;
      if (o !== 3) {   // (3: water this command has let in already, by another pour: the way goes on through it, nothing to take)
        { const o2 = c0.occ && c0.occ[y >> 4]; if (w.cell(c0, i0 & 255, y) !== 0 || (o2 && o2[i0])) continue; }   // filled meanwhile, or furniture
        const e0 = ent(x, y, z); if (e0.F && e0.F[i0 >> 5] & 1 << (i0 & 31)) continue; (e0.F || (e0.F = new Uint32Array(128)))[i0 >> 5] |= 1 << (i0 & 31);   // (taken already: offered twice)
        P.n++; if (y > P.spill) P.spill = y;
        if (!P.end && ++P.lr >= P.sArea[P.lt]) { P.lr = 0; P.lt--; }   // the lake gives this cell from its top layer
      } else { const e0 = ent(x, y, z); (e0.F || (e0.F = new Uint32Array(128)))[i0 >> 5] |= 1 << (i0 & 31); }   // on the way of the front too (the writer finds water there and leaves it)
      for (let d = 0; d < 6; d++) {   // down, the four sides, up
        const X = x + (d === 1) - (d === 2), Y = y - (d === 0) + (d === 5), Z = z + (d === 3) - (d === 4); if (Y < 0 || Y >= P.L) continue;
        const c = col(X, Z);
        if (!c) { if (run && d && this.sky(P, x, y, z)) this.push(P, X, Y, Z, 1); continue; }   // off the land loaded along the open ground (underground it is a wall)
        const e = ent(X, Y, Z), i = (Y & 15) << 8 | (Z & 15) << 4 | (X & 15), b = 1 << (i & 31); if (e.bits[i >> 5] & b) continue;   // offered already
        const u = w.cell(c, i & 255, Y);
        if (u === 0) { e.bits[i >> 5] |= b; let r = B[Y]; if (!r) r = B[Y] = []; r.push(X, Z, 0); if (Y < P.bl) P.bl = Y; }   // (a cell where rubble is about to land is on the way all the same, as it is on every device: the writer leaves it to the rubble)
        else if (this.water(w, u)) {
          if (this.ours(P, X, Y, Z) || !this.wide(P, X, Y, Z) && !this.src(P, X, Y, Z)) { e.bits[i >> 5] |= b; let r = B[Y]; if (!r) r = B[Y] = []; r.push(X, Z, 3); if (Y < P.bl) P.bl = Y; }   // let in by another pour of this command (a cave pocket the crater opened, build 457), or a small water on the way (a puddle, what is left of a pocket: no body to run off into): through it, to the empty cells it closed in
          else if (run && this.lower(P, X, Y, Z)) this.push(P, X, Math.max(Y, P.top.get(X * 65536 + Z) + 1), Z, 1);   // lower water takes it over its surface (by its bed it is full already: there the two just meet)
        }
      }
      if (++k === 256) { k = 0; if (now() > end) return false; }
    }
    P.B = null; P.bh = null; P.top = null;
    if (!P.end) {   // what the lake keeps: up to the sill of the way it ran off by, else down to the layer it stood level at (whole layers)
      P.dry = P.out && P.ox !== undefined;   // it runs off at a place: down to below the sill (the water on the sill runs on), then the way dries
      P.keep = P.dry ? Math.max(P.spill - 1, -1) : P.out ? Math.max(P.spill, -1) : P.lt >= 0 && P.sArea[P.lt] && P.lr * 2 < P.sArea[P.lt] ? P.lt : P.lt - 1;
      if (P.dry) for (const e of P.reg.values()) if (e.F) e.W = e.F.slice();   // the way, kept for the walk of 4.
      for (let t = P.keep + 1; t < P.L; t++) P.D += P.sArea[t];
    }
    P.st = 3; return true;
  },

  // ---- 2. the source: its surface in 2D, then the columns down; endless or a lake that sinks ----
  lake(P, end) {
    const w = P.w, y = P.L - 1, f = P.f, cap = FLOOD.lake;
    if (!P.lake) {
      P.st = 1; P.lake = { seen: new Map(), q: [P.wx, P.wz], qh: 0, cols: [] }; P.sk = null;
      if (P.seeds.length <= 192) { P.sk = new Set(); for (let i = 0; i < P.seeds.length; i += 3) P.sk.add(this.key(P.seeds[i], P.seeds[i + 1], P.seeds[i + 2])); } P.sArea = new Int32Array(LSY + 1); P.end = false;
      if (this.water(w, this.peek(w, P.wx, P.L, P.wz)) && !this.dk.has(this.key(P.wx, P.L, P.wz))) P.end = true;   // water stands over it (it runs from higher up; a drop falling onto it does not)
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
        if (this.dk.size && this.dk.has(this.key(X, y, Z))) continue;   // a drop falling by is no part of it (5.)
        if (this.same(w, f, u)) { if (this.water(w, this.peek(w, X, y + 1, Z)) && !this.dk.has(this.key(X, y + 1, Z))) { P.end = true; break; } if (this.mark(S, X, Z)) S.q.push(X, Z); continue; }   // higher water next to it: a river
        if (this.water(w, u)) { P.end = true; break; }   // another water: taken as endless
        if (u === 0 && P.sk && P.sk.has(this.key(X, y, Z))) continue;   // the opening itself (a cell a drop left) is no step of the surface
        if (u === 0) { let d = y - 1; while (d > y - 8 && d > 0 && this.peek(w, X, d, Z) === 0 && !this.has(P, X, d, Z)) d--; if (this.water(w, this.peek(w, X, d, Z)) && !this.has(P, X, d, Z) && !this.dk.has(this.key(X, d, Z)) && (d < y - 1 ? this.more(w, X, d, Z, DRIP.small) : this.wide(P, X, d, Z))) { P.end = true; break; } }   // (a drop falling by it is no river)   // the surface steps down to water that goes on: it runs on (a river; a top layer only partly full, one cell over the water of the same body, is none, nor are a few drops lying lower)
      }
      if (S.cols.length / 3 > cap) P.end = true;   // so wide that its level would not move
      if (++k === 512) { k = 0; if (now() > end) return false; }
    }
    P.lake.cols = P.end ? null : Int32Array.from(S.cols); P.lake.seen = null; P.lake.q = null;
    P.st = 2; return true;
  },
  mark(S, x, z) { const k = ckey(x >> 4, z >> 4); let m = S.seen.get(k); if (!m) S.seen.set(k, m = new Uint16Array(16)); const b = 1 << (x & 15); if (m[z & 15] & b) return false; m[z & 15] |= b; return true; },

  // the record of the command (also before it reaches the history: a blast is pushed once its rubble has landed); the builders'
  // water is nobody's. An undone command has no pours left (cancel)
  rec(P) { const c = P.c; return c ? c.wet || (c.wet = new Wet()) : null; },
  uses(c) { return this.ps.some(P => P.c === c) || this.dr.some(d => d.c === c); },   // water still runs for the command
  // ---- 3. the flow: the water goes its way as a front ----
  // The cells it took are written in the order the water reaches them: a walk from the opening through them, a step aside 2 ticks, a
  // step down 1 (it falls faster than it runs), a step up 2 (a pool rises); the ticks run at 2·S a second, S the speed of the water from
  // its head (√(2 g h), FLOOD.v0…v1 cells a second). And never more than the volume that has run through the opening: Torricelli,
  // 3 · A · √(2 g Δh) cells a second (A: cells of the opening), at least FLOOD.min, the whole in FLOOD.T seconds at most. A draining
  // lake sinks layer by layer from the top as it gives its water. Cells are gathered into chunk masks and written once per chunk a frame.
  flow(P, dt) {
    const w = P.w, rec = this.rec(P);
    if (!P.fq) {
      P.fq = [[], [], [], []]; P.fh = [0, 0, 0, 0];
      for (let i = 0; i < P.seeds.length; i += 3) { const x = P.seeds[i], y = P.seeds[i + 1], z = P.seeds[i + 2]; if (y < P.y0) P.y0 = y; if (this.fget(P, x, y, z)) { P.fq[0].push(x, y, z); P.fn++; } }
      P.S = Math.max(FLOOD.v0, Math.min(FLOOD.v1, Math.sqrt(2 * 9.8 * .2 * Math.max(1, P.L - P.y0)) / .2));
    }
    const lvl = P.end ? P.L : P.dl + 1, head = Math.max(1, lvl - P.y0);
    P.v += Math.max(FLOOD.min, FLOOD.cd * P.A * Math.sqrt(2 * 9.8 * .2 * head), (P.n + P.D) / FLOOD.T) * dt; P.t += dt;
    const T = Math.floor(P.t * 2 * P.S), M = new Map(); let lk = -1, lm = null;
    while (P.fn && P.tk <= T && P.wn < P.v) {
      const s = P.tk & 3, b = P.fq[s], h = P.fh[s];
      if (h >= b.length) { b.length = 0; P.fh[s] = 0; P.tk++; continue; }
      const x = b[h], y = b[h + 1], z = b[h + 2]; P.fh[s] = h + 3; P.fn--; P.wn++;
      const ck = (ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (ck !== lk) { lk = ck; lm = M.get(ck); if (!lm) M.set(ck, lm = new Uint32Array(128)); }
      const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); lm[i >> 5] |= 1 << (i & 31);
      for (let d = 0; d < 6; d++) {
        const X = x + (d === 1) - (d === 2), Y = y - (d === 0) + (d === 5), Z = z + (d === 3) - (d === 4);
        if (Y >= 0 && Y < P.L && this.fget(P, X, Y, Z)) { P.fq[(P.tk + (d === 0 ? 1 : 2)) & 3].push(X, Y, Z); P.fn++; }
      }
    }
    this.wp = P;
    for (const [k, m] of M) {
      const cy = k % 32, c2 = Math.floor(k / 32), cx = Math.floor(c2 / 65536) - 32768, cz = c2 % 65536 - 32768;
      const D = rec ? this.dn.fill(0) : null; if (this.wr(w, cx, cy, cz, m, 0, 128, 0, P.id, D) && D) rec.add(cx, cy, cz, 0, P.id, D);
    }
    this.wp = null;
    if (!P.end) {   // the lake gives what ran in (and, when the water runs off somewhere, what ran on)
      const give = P.out ? Math.min(P.D, P.v) : P.fn ? P.wn : P.D, b = P.dl;
      while (P.dl > P.keep && P.dc + P.sArea[P.dl] <= give) P.dc += P.sArea[P.dl--];
      if (P.dl < b) this.drain(P, P.dl + 1, b + 1, rec);
    }
    return !P.fn && (P.end || P.dl <= P.keep);
  },
  // layers [y0, y1) of the lake to air: the columns that reach them, gathered into chunk masks
  drain(P, y0, y1, rec) {
    const C = P.lake.cols, M = new Map(), w = P.w;   // per chunk and per shade of the water there (undo gives each cell its own back)
    for (let i = 0; i < C.length; i += 3) {
      const x = C[i], z = C[i + 1], b = Math.max(C[i + 2], y0); if (b >= y1) continue;
      for (let y = b; y < y1; y++) { const id = this.peek(w, x, y, z); if (!this.same(w, P.f, id)) continue; const k = (ckey(x >> 4, z >> 4) * 32 + (y >> 4)) + ':' + id; let m = M.get(k); if (!m) M.set(k, m = { cx: x >> 4, cy: y >> 4, cz: z >> 4, id, bits: new Uint32Array(128) }); const j = (y & 15) << 8 | (z & 15) << 4 | (x & 15); m.bits[j >> 5] |= 1 << (j & 31); }
    }
    for (const m of M.values()) { const D = rec ? this.dn.fill(0) : null; if (this.wr(w, m.cx, m.cy, m.cz, m.bits, 0, 128, m.id, 0, D) && D) rec.add(m.cx, m.cy, m.cz, m.id, 0, D); }
  },
  // The one writer of the flood: the cells of chunk (cx, cy, cz) in mask M, words [j0, j1), that hold `from` (any but `to` when
  // from < 0) take `to`; furniture cells are kept. What changed is or-ed into `done`. The bookkeeping of Land.set (the sea, the grass,
  // the far tiles, the walkers, the meshes around) is done once for the chunk. Returns the cells changed.
  wr(w, cx, cy, cz, M, j0, j1, from, to, done) {
    const col = w.cols.get(ckey(cx, cz)); if (!col) return 0;   // gone meanwhile: it stays as it is
    const occ = col.occ && col.occ[cy], rc = from === 0 && Crash.rc && Crash.rc.size ? Crash.rc : null; let n = 0;   // rc: cells where flying rubble is about to land (78_crash.js): taken
    if (!(col.mod & 1 << cy) && Grass.byCol.size) Grass.lift(w, col, cy);   // flattened grass stands up again first (79_grass.js)
    if (j0 === 0 && j1 === 128 && !occ && !rc && w.one(col, cy) >= 0 && (from < 0 ? w.one(col, cy) !== to : w.one(col, cy) === from) && this.full(M)) {
      w.fillBrick(col, cy, to); n = 4096; if (done) done.set(FBIT);   // the whole chunk is one number again
    } else {
      const A = w.arr(col, cy);
      for (let j = j0; j < j1; j++) {
        let m = M[j] | 0, d = 0; if (!m) continue; const o = j << 5;
        while (m) { const lb = m & -m, i = o + 31 - Math.clz32(lb); m ^= lb; const v = A[i]; if ((from < 0 ? v !== to : v === from) && !(occ && occ[i])) { if (rc && rc.has(this.key(cx * 16 + (i & 15), cy * 16 + (i >> 8), cz * 16 + (i >> 4 & 15)))) { if (this.wp) this.rq.push(cx * 16 + (i & 15), cy * 16 + (i >> 8), cz * 16 + (i >> 4 & 15), this.wp.c); continue; } A[i] = to; d |= lb; n++; } }   // a cell left to rubble is looked at again once the water has settled (the rubble may have gone elsewhere, or turned to dust)
        if (d && done) done[j] |= d;
      }
      if (n && j1 === 128 && !occ) w.fold(col, cy);   // all water (or all air) now: one number again
    }
    if (!n) return 0;
    if (w.twin) w.twin.touch(w);   // (water written a chunk at a time, past Land.set: a copy of the land is staged again, 79_boom.js)
    col.sv = (col.sv | 0) + 1; if (!col.mod) w.modMark(cx, cz); col.mod |= 1 << cy; w.ltAt(cx * 16, cy * 16, cz * 16, cx * 16 + 16, cy * 16 + 16, cz * 16 + 16); w.modEdit(cx * 16 + 8, cz * 16 + 8);
    if (w.ed && w.ed.length < 8192) w.ed.push(cx * 16 + 8, cz * 16 + 8);   // the walkers learn about it (Nav.edits)
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { const k = ckey(x, z); for (let c = cy - 1; c <= cy + 1; c++) if (c >= 0 && c < LNCY) w.dirty.add(k * 32 + c); }
    return n;
  },
  full(M) { if (M === FBIT) return true; for (let j = 0; j < 128; j++) if ((M[j] | 0) !== -1) return false; return true; },
  done(w, P, i) {
    this.ps.splice(i, 1); if (P.late) this.later(w, P);
    // a lake that sank: water standing higher beside its bed (another pour filled a crater it ran into, build 457: a pocket of cave water
    // drained into a crater the river was filling, and its bed stayed dry under the river's water) runs into the bed from the bottom up
    // (once every pour has ended: the water beside is at its level only then)
    const C = !P.end && P.lake && P.lake.cols; if (C && P.dl < P.L - 1) for (let j = 0; j < C.length; j += 3) { const y = Math.max(C[j + 2], P.dl + 1); if (y < P.L) this.rq.push(C[j], y, C[j + 1], P.c); }
  },
  recheck(w) {
    const q = this.rq, rc = Crash.rc && Crash.rc.size ? Crash.rc : null; this.rq = [];
    for (let j = 0; j < q.length; j += 4) { const x = q[j], y = q[j + 1], z = q[j + 2]; if (rc && rc.has(this.key(x, y, z))) { this.rq.push(x, y, z, q[j + 3]); continue; } if (this.peek(w, x, y, z) === 0) this.near(w, x, y, z, q[j + 3]); }   // (rubble still on its way there: later)
  },
  // ---- 4. the stream runs out: a lake that runs off has stopped giving, and the water on the way runs on after it ----
  // What stays is what stands in a hollow: a cell whose best way to where the water runs off (O) never climbs above it drains. The
  // level of each cell (the highest step of its best way to O) comes from a flood out of O, lowest level first; a cell at its own
  // level runs off (not below the surface of the water it runs into). They are taken away as a front again, from the opening down,
  // at the speed of the stream: the tail of the stream runs down the slope after it.
  dry(P, dt) {
    const w = P.w, rec = this.rec(P);
    if (!P.fq) {
      const B = new Array(LSY + 1).fill(null); let bl = LSY;
      const put = (x, y, z, l) => {
        if (y < 0 || y >= P.L) return; const e = P.reg.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (!e || !e.W) return;
        const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), b = 1 << (i & 31); if (!(e.W[i >> 5] & b)) return;
        const V = e.V || (e.V = new Uint32Array(128)); if (V[i >> 5] & b) return; V[i >> 5] |= b; (B[l] || (B[l] = [])).push(x, y, z); if (l < bl) bl = l;
      };
      for (let d = 0; d < 6; d++) { const x = P.ox + (d === 1) - (d === 2), y = P.oy - (d === 0) + (d === 5), z = P.oz + (d === 3) - (d === 4); put(x, y, z, Math.max(y, P.oy)); }
      for (let l = bl; l <= LSY; l++) {
        const q = B[l]; if (!q) continue;
        for (let h = 0; h < q.length; h += 3) {
          const x = q[h], y = q[h + 1], z = q[h + 2];
          if (y === l && y > P.ot) { const e = P.reg.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)), i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); (e.D || (e.D = new Uint32Array(128)))[i >> 5] |= 1 << (i & 31); }
          for (let d = 0; d < 6; d++) { const X = x + (d === 1) - (d === 2), Y = y - (d === 0) + (d === 5), Z = z + (d === 3) - (d === 4); put(X, Y, Z, Math.max(Y, l)); }
        }
        B[l] = null;
      }
      for (const e of P.reg.values()) e.V = null;
      P.fq = [[], [], [], []]; P.fh = [0, 0, 0, 0]; P.tk = 0; P.t = 0; P.fn = 0;
      for (let i = 0; i < P.seeds.length; i += 3) { const x = P.seeds[i], y = P.seeds[i + 1], z = P.seeds[i + 2]; if (this.wget(P, x, y, z)) { P.fq[0].push(x, y, z); P.fn++; } }
    }
    P.t += dt; const T = Math.floor(P.t * 2 * P.S), M = new Map(); let lk = -1, lm = null;
    while (P.fn && P.tk <= T) {   // the same walk as the flow, through the whole way; only the cells that run off are taken
      const s = P.tk & 3, b = P.fq[s], h = P.fh[s];
      if (h >= b.length) { b.length = 0; P.fh[s] = 0; P.tk++; continue; }
      const x = b[h], y = b[h + 1], z = b[h + 2]; P.fh[s] = h + 3; P.fn--;
      const ck = ckey(x >> 4, z >> 4) * 32 + (y >> 4), e = P.reg.get(ck), i = (y & 15) << 8 | (z & 15) << 4 | (x & 15);
      if (e.D && e.D[i >> 5] & 1 << (i & 31)) { if (ck !== lk) { lk = ck; lm = M.get(ck); if (!lm) M.set(ck, lm = new Uint32Array(128)); } lm[i >> 5] |= 1 << (i & 31); }
      for (let d = 0; d < 6; d++) {
        const X = x + (d === 1) - (d === 2), Y = y - (d === 0) + (d === 5), Z = z + (d === 3) - (d === 4);
        if (Y >= 0 && Y < P.L && this.wget(P, X, Y, Z)) { P.fq[(P.tk + (d === 0 ? 1 : 2)) & 3].push(X, Y, Z); P.fn++; }
      }
    }
    for (const [k, m] of M) {
      const cy = k % 32, c2 = Math.floor(k / 32), cx = Math.floor(c2 / 65536) - 32768, cz = c2 % 65536 - 32768;
      const D = rec ? this.dn.fill(0) : null; if (this.wr(w, cx, cy, cz, m, 0, 128, P.id, 0, D) && D) rec.add(cx, cy, cz, P.id, 0, D);
    }
    return !P.fn;
  },
  wget(P, x, y, z) { const e = P.reg.get(ckey(x >> 4, z >> 4) * 32 + (y >> 4)); if (!e || !e.W) return false; const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), b = 1 << (i & 31); if (!(e.W[i >> 5] & b)) return false; e.W[i >> 5] &= ~b; return true; },   // (and takes it off)
  // the cells opened beside the basin while it filled: those still empty run in now, for the same command
  later(w, P) { const L = P.late; P.late = null; for (let i = 0; i < L.length; i += 3) if (this.peek(w, L[i], L[i + 1], L[i + 2]) === 0) this.near(w, L[i], L[i + 1], L[i + 2], P.c); },
  // ---- 5. drops: a small body of water falls cell by cell and keeps its volume ----
  // A body of at most DRIP.small cells (a few cubes built in the air, a cube on a post knocked away, a bucket's worth) is not a lake to
  // pour from: each of its cells is a drop. Every tick, lowest first, a drop falls if it can (as a body falls: 9.8 m/s²), else down aside
  // to one of the 8 cells around and below (a corner only past an open side), else, standing on water, to the lowest empty cell beside
  // that water and below the drop (the water levels: a stack spreads into a puddle, a pit fills from the floor), else it rests. Each move
  // goes strictly down, so it always ends. A drop that lands on a body too big to look through (the sea, a lake) is taken in by it.
  // Whatever stood over a drop that left, or beside it, runs after it (near). Moves are recorded with the command (undo, redo).
  small(P) {
    const C = P.lake.cols, w = P.w, y1 = P.L - 1, q = [];
    for (let i = 0; i < C.length; i += 3) for (let y = C[i + 2]; y <= y1; y++) if (this.same(w, P.f, this.peek(w, C[i], y, C[i + 1]))) q.push(C[i], y, C[i + 1]);
    for (let i = 0; i < q.length; i += 3) this.drip(q[i], q[i + 1], q[i + 2], P.c);
  },
  drip(x, y, z, c) { const k = this.key(x, y, z); if (this.dk.has(k) || this.dr.length >= DRIP.max) return; this.dk.add(k); this.dr.push({ x, y, z, c, a: 0, v: 0, f: 0, w: 0 }); this.n = this.ps.length + this.dr.length; },
  // one cell from `from` to `to`, recorded with the command c (0: nobody's); false when it could not be written (furniture, rubble).
  // The record keeps the net change of a cell (what it held before the command, what it holds now), one entry per cell: a cell a drop
  // only passed through is in no entry, so undo and redo do not depend on the order the entries were made in
  put1(w, x, y, z, from, to, c) {
    const r = c ? c.wet || (c.wet = new Wet()) : null, cx = x >> 4, cy = y >> 4, cz = z >> 4, i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), j = i >> 5, b = 1 << (i & 31), M = this.dm;
    M[j] = b; const wp = this.wp; this.wp = { c };
    const n = this.wr(w, cx, cy, cz, M, 0, 128, from, to, null); this.wp = wp; M[j] = 0; if (!n) return false;   // (the whole mask: a chunk all air again is one number again)
    if (r) { M[j] = b; r.add(cx, cy, cz, from, to, M); M[j] = 0; }
    return true;
  },
  free(w, x, y, z) { return y > 0 && y < LSY && this.live(w, x, z) && this.peek(w, x, y, z) === 0 && !w.occAt(x, y, z) && !(Crash.rc && Crash.rc.size && Crash.rc.has(this.key(x, y, z))); },
  // ---- 6. spray: water that came down from the air stays only where the land holds it ----
  // Water thrown through the air (a blast in a river, later rain) comes down as spray: a cell of it is 20 cm of water, and that much
  // stands only in a hollow. A cell that comes down is water again when something lies under it and each of its four sides is closed:
  // by a block of the world (a plant is none), by water at rest, or by another cell of the same fall that stays. The rest is a film that runs off and soaks away:
  // it writes nothing. The answer is the largest set that holds itself (cells with an open side go, then those they held, to the end),
  // so it depends on no order: a pit covered wall to wall keeps its layer, a pit covered in part, a road, a lawn, a slope and the
  // surface of a lake or the sea keep nothing. C: x, y, z, … of the cells coming down (each once); → a Uint8Array, 1 where water stays
  holds(w, C) {
    const n = C.length / 3, keep = new Uint8Array(n), at = new Map(), q = [];
    for (let i = 0; i < n; i++) { keep[i] = 1; at.set(this.key(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]), i); q.push(i); }
    const shut = (x, y, z) => { const j = at.get(this.key(x, y, z)); if (j !== undefined) return keep[j] === 1; const id = this.peek(w, x, y, z); return id !== 0 && !(w.plant && w.plant[id]) && !this.dk.has(this.key(x, y, z)); };   // (a plant, a thing of the house and land not loaded hold no water)
    for (let h = 0; h < q.length; h++) {
      const i = q[h]; if (!keep[i]) continue; const x = C[i * 3], y = C[i * 3 + 1], z = C[i * 3 + 2];
      if (shut(x, y - 1, z) && shut(x + 1, y, z) && shut(x - 1, y, z) && shut(x, y, z + 1) && shut(x, y, z - 1)) continue;
      keep[i] = 0;   // what leaned on it is looked at again
      for (let d = 0; d < 5; d++) { const j = at.get(this.key(x + (d === 0) - (d === 1), y + (d === 4), z + (d === 2) - (d === 3))); if (j !== undefined && keep[j]) q.push(j); }
    }
    return keep;
  },
  // where a drop at (x, y, z) standing on water goes: the lowest empty cell below y beside the water it stands on (null: none; -1: too big)
  // A body found too big is looked through once, not once for every drop that comes down on it (this.big: its cells looked at, for the
  // drops of this go of the tick; they come lowest first and still water only grows while they move, so what was too big below one
  // drop is too big below the next: the answer is the one the whole look would give). Build 566: a rain of thrown water on the sea
  // looked through 4096 cells of the same sea for each of its drops, 1.5 s of one frame for 1300 drops
  low(w, x, y, z) {
    const big = this.big, k0 = this.key(x, y - 1, z); if (big && big.has(k0)) return -1;
    const seen = new Set(), q = [x, y - 1, z]; seen.add(k0); let best = null;
    const known = () => { this.wu += seen.size; if (big) for (let h = 0; h < q.length; h += 3) big.add(this.key(q[h], q[h + 1], q[h + 2])); return -1; };
    for (let h = 0; h < q.length; h += 3) {
      if (seen.size > DRIP.bfs) return known();
      const X = q[h], Y = q[h + 1], Z = q[h + 2];
      for (let d = 0; d < 6; d++) {
        const a = X + (d === 0) - (d === 1), b = Y + (d === 2) - (d === 3), e = Z + (d === 4) - (d === 5); if (b >= y || b < 1) continue;
        const kk = this.key(a, b, e); if (seen.has(kk)) continue; seen.add(kk);
        if (this.free(w, a, b, e)) { if (!best || b < best[1]) best = [a, b, e]; }
        else if (this.water(w, this.peek(w, a, b, e)) && !this.dk.has(kk)) { if (big && big.has(kk)) return known(); q.push(a, b, e); }
      }
    }
    this.wu += seen.size; return best;
  },
  drips(w, dt) {
    if (!w || !w.inf) { this.dr = []; this.dk.clear(); this.tk = null; this.big = null; return; }
    this.dt = Math.min(this.dt + dt, 4 / DRIP.hz); const end = now() + DRIP.ms;
    while (this.dt >= 1 / DRIP.hz && (this.dr.length || this.tk) && now() < end) { this.dt -= 1 / DRIP.hz; this.tick(w); }
  },
  // a tick in progress is put away (a command is taken back in the middle of it): the drops not looked at yet stay drops, the cells
  // the others left are looked at once the water has settled
  fold() {
    const T = this.tk; if (!T) return; this.tk = null; this.big = null;
    if (!T.ph) this.dr = T.keep.concat(this.dr.slice(T.i));
    for (let j = T.j; j < T.wake.length; j += 4) this.rq.push(T.wake[j], T.wake[j + 1], T.wake[j + 2], T.wake[j + 3]);
  },
  // One tick of the drops, in goes: a go looks at DRIP.work cells at most (this.wu: a drop, the cells of the water it looked
  // through, a cell a drop left) and the tick goes on from the same drop at the next beat of the drops' clock (false: not done yet).
  // A tick has no size of its own (build 566: one tick took all the drops there were, 8 s of one frame). The measure is work and
  // never the clock of the device: a go ends at the same drop on every device, so the water is the same on all of them at every
  // moment of the game, not only at the end (a blast into water still on its way moved 975 cells more on a slower run when the
  // go was cut by the clock). The order of the drops is the order of the tick as it began; drops that come while it is under way
  // (this.dr past T.n) wait for the next tick
  tick(w) {
    let T = this.tk, first = true; if (!T) { this.dr.sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x); T = this.tk = { n: this.dr.length, i: 0, keep: [], wake: [], j: 0, ph: 0 }; }
    const D = this.dr, keep = T.keep, wake = T.wake; this.big = new Set(); this.wu = 0;
    for (; !T.ph && T.i < T.n; T.i++) {
      if (!first && this.wu >= DRIP.work) return false; first = false; this.wu += 4;
      const d = D[T.i]; let { x, y, z } = d; const k0 = this.key(x, y, z), id = this.peek(w, x, y, z);
      if (!this.water(w, id)) { this.dk.delete(k0); continue; }   // taken away meanwhile
      let to = null;
      if (this.free(w, x, y - 1, z)) {   // it falls: 9.8 m/s² (49 cells/s², a cell is 20 cm), at most DRIP.vt
        d.v = Math.min(DRIP.vt, (d.v || 0) + DRIP.g / DRIP.hz); d.f = (d.f || 0) + d.v / DRIP.hz;
        if (d.f < 1) { keep.push(d); continue; }
        let Y = y; while (d.f >= 1 && this.free(w, x, Y - 1, z)) { Y--; d.f--; } to = [x, Y, z];
      } else {
        d.v = 0; d.f = 0; if (d.w) { d.w--; keep.push(d); continue; }   // on the ground it runs at DRIP.hz / 2 cells a second
      }
      if (!to) {
        d.w = 1; const r = (x * 7 + z * 13 + y * 3 + d.a) & 7;
        for (let n = 0; n < 8 && !to; n++) {
          const m = (n + r) & 7, dx = [1, -1, 0, 0, 1, 1, -1, -1][m], dz = [0, 0, 1, -1, 1, -1, 1, -1][m];
          if (!this.free(w, x + dx, y, z + dz) || !this.free(w, x + dx, y - 1, z + dz)) continue;
          if (dx && dz && !this.free(w, x + dx, y, z) && !this.free(w, x, y, z + dz)) continue;   // a corner only past an open side
          to = [x + dx, y - 1, z + dz];
        }
      }
      if (!to && this.water(w, this.peek(w, x, y - 1, z))) {
        if (this.dk.has(this.key(x, y - 1, z))) { d.a++; keep.push(d); continue; }   // the drop under it is still falling: it follows
        const b = this.low(w, x, y, z);
        if (b === -1) { this.dk.delete(k0); if (this.put1(w, x, y, z, id, 0, d.c)) wake.push(x, y, z, d.c); continue; }   // into a big body: taken in
        to = b;
      }
      if (!to) { this.dk.delete(k0); continue; }   // it rests
      if (!this.put1(w, to[0], to[1], to[2], 0, id, d.c)) { this.dk.delete(k0); continue; }
      if (!this.put1(w, x, y, z, id, 0, d.c)) { this.put1(w, to[0], to[1], to[2], id, 0, d.c); this.dk.delete(k0); continue; }   // held where it is (in a plant, a piece of furniture): it stays
      this.dk.delete(k0); wake.push(x, y, z, d.c);
      d.x = to[0]; d.y = to[1]; d.z = to[2]; d.a++; const k1 = this.key(d.x, d.y, d.z); if (!this.dk.has(k1)) { this.dk.add(k1); keep.push(d); }
    }
    if (!T.ph) { T.ph = 1; this.dr = T.n < D.length ? keep.concat(D.slice(T.n)) : keep; }
    // the cells a drop left: the water over it or beside it follows (near: a few cubes as drops, a body as a pour)
    for (; T.j < wake.length; T.j += 4) {
      if (!first && this.wu >= DRIP.work) return false; first = false; this.wu += 32;
      const j = T.j, x = wake[j], y = wake[j + 1], z = wake[j + 2], c = wake[j + 3]; if (this.peek(w, x, y, z) !== 0) continue;
      this.rq.push(x, y, z, c);   // looked at again once all the water has settled (a pour running now may pass it by)
      this.near(w, x, y, z, c);
    }
    this.tk = null; this.big = null; this.n = this.ps.length + this.dr.length; return true;
  },
  update(dt) {
    if (this.hq.length) this.fall(Walk.w);
    if (this.dr.length || this.tk) this.drips(Walk.w, dt); else this.dt = 0;
    if (!this.ps.length && !this.rq.length) { this.n = this.dr.length; return; } const w = this.w || (this.w = Walk.w); if (w !== Walk.w) return this.reset(); if (Crash.hold) return;
    const end = now() + FLOOD.ms;
    for (let i = 0; i < this.ps.length; i++) {
      const P = this.ps[i];
      if (P.st < 2 && (now() > end || !this.lake(P, end))) continue;   // the time of this frame is used up: on in the next one
      if (P.st === 2 && !P.end && P.NS <= DRIP.small && !P.B) { this.small(P); this.ps.splice(i--, 1); continue; }   // a few cubes of water: they fall as drops
      if (P.st === 2 && (now() > end || !this.invade(P, end))) continue;
      if (P.st === 3) { if (!this.flow(P, Math.min(dt, .1))) continue; if (P.dry) { P.st = 4; P.fq = null; } else { this.done(w, P, i--); continue; } }
      if (P.st === 4 && now() <= end && this.dry(P, Math.min(dt, .1))) this.done(w, P, i--);
    }
    if (!this.ps.length && !this.dr.length && !this.tk && this.rq.length) this.recheck(w);   // once the pours and the drops have all settled
    this.n = this.ps.length + this.dr.length;
  },
};
