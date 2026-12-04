// ---------- gravity for the whole world: whatever loses its support comes down ----------
// One law: gravity acts on the loss of support, never on its absence. A block that was joined to the ground before a change and is
// not after it falls with everything it carried; a block put into the air never lost anything and stands where it was put (so the
// player builds in the air as before); a platform in the air that got a post falls when the post goes.
//
// One door. The world itself tells gravity that a cell which held something has become empty (Land.set, Land.clear), at the place
// where it tells the water that a cell has become empty (Flood.near): the pickaxe, the crane, a fire, whatever takes blocks away is
// heard, and nobody has to remember to call. What does not count as a loss: a step of the history done again or taken back (it
// carries what it brought down), an edit come over the net (the device that made it worked the fall out and sent it), a block the
// builders handle (Flood.cur 0), the fall itself (mute), and a blow that took its own picture before it struck (a crash, a blast:
// Crash.note). The fall is added to the command that took the support away (a diff that grows, Cmd.diff), so one undo step
// brings back the pier and the bridge.
//
// The picture is as small as the question. A tap of the pickaxe looks at a few cells around it; its edge is marked (254) and the
// kernel says whether its answer leans on that edge (Fall.lean): a bridge deck cut off by the edge "holds on" to it, and only a
// larger picture can tell what holds it for real. Then the picture doubles (BEAR.r … BEAR.top) and nothing is taken from the smaller
// answer; an answer that leans on no edge is the answer of the whole world (tools/fall.test.mjs holds that on random worlds). So a cell
// of a hillside costs a picture of a few thousand cells, and a pier of a viaduct one that reaches the next piers.
// The ground of a picture is two cells under the lowest cell taken: what hangs lower than the cut is not asked (a lamp under a
// rope cut above it stays).
const BEAR = { r: 6, top: 96, cells: 5 << 20, ms: 3, wait: .06, on: 1 };   // the first picture reaches r cells round the change, the largest top; cells: the largest picture; ms a frame for taking a picture; seconds after the last cell before the question is asked
const Bear = {
  q: [], run: null, mute: 0, wild: null, asks: 0, grown: 0, last: null,   // q: commands that lost support; run: the one whose picture is being taken or solved
  reset() { this.q.length = 0; this.run = null; this.wild = null; this.mute = 0; },
  // does a block of this id hold anything? (water and what is no block for gravity do not)
  holds(w, id) { if (!id) return false; let v = Crash.cls[id]; if (!v) v = Crash.cls[id] = w.transp[id] === 2 ? 1 : fallCls(w.pm[id]); return v !== 1; },
  // would a loss of support be heard now? (Land asks once for many cells)
  hears(w) {
    if (!BEAR.on || this.mute || Flood.mute || Net.mute || Net.det || w !== Walk.w || !w.inf) return false;
    const c = Flood.cur; return !(c === 0 || c && (!c.rec || !c.grow || Crash.bat && Crash.bat.cmd === c));   // (0: the builders, 79_fix.js; a blow that took its picture before it struck: Crash.note)
  },
  // a cell that held something (o) has become empty or water: Land.set, Land.clear
  lost(w, x, y, z, o) { if (this.hears(w)) this.note(x, y, z, o); },
  note(x, y, z, o) {
    let c = Flood.cur;
    if (!c) { c = this.wild || (this.wild = Cmd.diff('🏚️')); c.rec.push(x, y, z, o, 0); }   // nobody's command: the world took the block itself; its fall, if any, is a step of its own
    this.mark(c);
  },
  mark(c) { let e = c.gv; if (!e) e = c.gv = { c, from: 0, r: BEAR.r, t: 0, T: 0, q: 0, more: 0, owed: 0 }; e.t = 0; if (this.run === e) e.more = 1; else if (!e.q) { e.q = 1; e.T = 0; this.q.push(e); } },
  // the command is taken back (Crash.cancel): a question not answered yet is owed, and asked when the command is done again
  cancel(c) { const e = c.gv; if (!e) return; if (e.q || this.run === e) e.owed = 1; if (e.q) { e.q = 0; const i = this.q.indexOf(e); if (i >= 0) this.q.splice(i, 1); } if (this.run === e) this.run = null; e.sent = 0; e.job = null; if (this.wild === c) this.wild = null; },
  again(c) { const e = c.gv; if (e && e.owed) { e.owed = 0; e.r = BEAR.r; this.mark(c); } },
  busy() { return this.q.length > 0 || !!this.run; },
  // the region of a picture: the box of the cells taken, r cells round it and above it (as Crash.reg: layer 0 and the outer ring stay
  // empty, layer 1 is the ground, the ring next to the outer one is the edge)
  reg(B, r) { const R = r + 2; return { x0: B[0] - R, y0: B[1] - 2, z0: B[2] - R, nx: B[3] - B[0] + 1 + 2 * R, nz: B[5] - B[2] + 1 + 2 * R, y1: Math.min(LSY - 1, B[4] + R), nyA: Math.min(LSY - 1, B[4] + R) - B[1] + 4 }; },
  // all the land of a region is in memory (gravity never makes land: what is not there holds)
  here(w, r) { for (let cz = (r.z0 + 1) >> 4; cz <= (r.z0 + r.nz - 2) >> 4; cz++) for (let cx = (r.x0 + 1) >> 4; cx <= (r.x0 + r.nx - 2) >> 4; cx++) if (!w.cols.has(ckey(cx, cz))) return false; return true; },
  // a row of a command that took support away: a block that held something became air or water
  loss(w, R, i) { const a = R.was(i), b = R.to(i); return a !== b && this.holds(w, a) && !this.holds(w, b); },
  // The picture of the world before the command took its cells: the world as it is now, with the cells taken put back (only where
  // nothing lies now). Taken over a few frames (Crash.snapG gives way after every column of chunks)
  *pic(e) {
    const c = e.c, R = c.rec, w = Walk.w, n = R.length, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; let any = 0;
    for (let i = e.from; i < n; i++) { if (!this.loss(w, R, i)) continue; const x = R.x(i), y = R.y(i), z = R.z(i); any++; if (x < B[0]) B[0] = x; if (x > B[3]) B[3] = x; if (y < B[1]) B[1] = y; if (y > B[4]) B[4] = y; if (z < B[2]) B[2] = z; if (z > B[5]) B[5] = z; }
    if (!any) return null;
    B[1] = Math.max(2, B[1]); B[4] = Math.max(B[1], B[4]);
    let reg = this.reg(B, e.r); while (e.r > BEAR.r && (reg.nx * reg.nz * reg.nyA > BEAR.cells || !this.here(w, reg))) { e.r >>= 1; e.top = 1; reg = this.reg(B, e.r); }   // as large as the land in memory and the budget allow
    if (!this.here(w, reg)) return null;
    const b = yield* Crash.snapG(reg), g0 = b.g, nx = b.nx, nz = b.nz, L = nx * nz; let ny = b.ny;
    // room for the cells taken that lie above everything that is left (the picture ends at the highest chunk with anything in it)
    let top = 0; for (let i = e.from; i < n; i++) if (this.loss(w, R, i)) top = Math.max(top, R.y(i) - b.y0);
    let full = new Uint8Array(g0.buffer, g0.byteOffset, Math.floor((g0.buffer.byteLength - g0.byteOffset) / L) * L); if (full.length < (top + 2) * L) { const f = new Uint8Array((top + 2) * L); f.set(full); full = f; }
    yield;
    // the edge of the picture: the sides, and the top when the world goes on above it
    const topped = ny - 2 >= reg.y1 - reg.y0;
    for (let ly = 2; ly <= ny - 2; ly++) {
      const o = ly * L;
      if (topped && ly === ny - 2) { for (let i = 0; i < L; i++) if (full[o + i] === 255) full[o + i] = 254; continue; }
      for (let lx = 1; lx <= nx - 2; lx++) { const p = o + nx + lx, q = o + (nz - 2) * nx + lx; if (full[p] === 255) full[p] = 254; if (full[q] === 255) full[q] = 254; }
      for (let lz = 1; lz <= nz - 2; lz++) { const p = o + lz * nx + 1, q = o + lz * nx + nx - 2; if (full[p] === 255) full[p] = 254; if (full[q] === 255) full[q] = 254; }
    }
    yield; const hit = [];
    for (let i = e.from; i < n; i++) {
      if (!this.loss(w, R, i)) continue; const lx = R.x(i) - b.x0, ly = R.y(i) - b.y0, lz = R.z(i) - b.z0; if (lx < 2 || lx > nx - 3 || lz < 2 || lz > nz - 3 || ly < 2) continue;
      const k = (ly * nz + lz) * nx + lx; if (full[k]) continue;   // something lies there now (rubble, a block put since)
      full[k] = Crash.cls[R.was(i)]; hit.push(k); if (ly + 2 > ny) ny = ly + 2;
    }
    if (!hit.length) return null;
    b.g = full.subarray(0, nx * ny * nz); b.ny = ny; e.asked = n;
    b.cmd = c; b.c = { units: [] }; b.x = (B[0] + B[3] + 1) / 2; b.z = (B[2] + B[5] + 1) / 2; b.fx = 0; b.fz = 0; b.gv = e;
    return { b, hit: Int32Array.from(hit) };
  },
  // every frame: the command that waits longest is asked; a picture is taken within BEAR.ms of a frame
  update(dt) {
    let e = this.run;
    if (!e) {
      const q = this.q; if (!q.length) return; e = q[0]; e.t += dt; e.T += dt; if (e.t < BEAR.wait && e.T < .4) return;
      q.shift(); e.q = 0; e.more = 0; e.top = 0; e.sent = 0; e.job = this.pic(e); this.run = e;
    }
    if (e.sent) { if (!Crash.jobs.has(e.sent)) this.end(e); return; }   // the kernel is working (the answer comes to heard); a job lost with its worker is asked no more
    const t0 = now(); let r;
    try { do r = e.job.next(); while (!r.done && now() - t0 < BEAR.ms); } catch (err) { this.run = null; throw err; }
    if (!r.done) return;
    const p = r.value; e.job = null; if (!p) { this.end(e); return; }
    this.asks++;
    const b = p.b, g = b.g, m = { g, nx: b.nx, ny: b.ny, nz: b.nz, hit: p.hit }; b.g = null;
    if (!Crash.sync) { const tr = g.buffer === p.hit.buffer ? [g.buffer] : [g.buffer, p.hit.buffer], j = LodPool.fall(m, tr) || MeshW.fall(m, tr); if (j) { e.sent = j; Crash.jobs.set(j, b); return; } }
    e.sent = -1; Crash.answer(b, Fall.solve(g, b.nx, b.ny, b.nz, p.hit));
  },
  // The kernel has answered (Crash.answer). An answer that leans on the edge of its picture is no answer yet: nothing of it comes down
  // (false), a picture twice as large is taken
  heard(b, r) {
    const e = b.gv; if (this.run !== e) return false; this.last = { r: e.r, cells: b.nx * b.ny * b.nz, lean: r.lean, n: r.idx.length };
    if (r.lean && !e.top && e.r < BEAR.top && e.c.on) { e.r = Math.min(BEAR.top, e.r * 2); this.grown++; e.sent = 0; e.job = this.pic(e); return false; }
    // the world took the blocks itself (a fire, lava): what comes down for it is a step of the history of its own
    if (e.c === this.wild) { if (!r.idx.length) return false; this.wild = null; e.c.grow(0); Build.push(e.c); }
    return true;
  },
  done(b) { const e = b.gv; if (this.run === e || e.sent) this.end(e); },
  end(e) {
    if (this.run === e) this.run = null; e.job = null; e.sent = 0; const c = e.c, n = c.rec.length;
    if (c === this.wild) {   // nothing came down for what the world took so far: those cells are settled, the ones taken since are asked as a step of their own
      this.wild = null; if (!e.more) return; const W = Cmd.diff('🏚️'), R = c.rec; for (let i = e.asked | 0; i < n; i++) W.rec.push(R.x(i), R.y(i), R.z(i), R.was(i), R.to(i)); if (W.rec.length) { this.wild = W; this.mark(W); } return;
    }
    if (e.more && c.on) { e.more = 0; e.r = BEAR.r; this.mark(c); } else e.from = n;
  },
};
