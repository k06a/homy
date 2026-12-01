// ---------- water runs into what is opened next to it ----------
// The water of the world is blocks (the sea, lakes, rivers, waterfalls). When a cell next to water becomes empty (dynamite, the pickaxe, a
// crash, a collapse), the water runs in: every empty cell joined to that water below its surface fills, the lowest first, so a hole by
// the sea fills from the bottom up to the level of the sea, a shaft under a river becomes a waterfall that floods the cave below it, and
// a pit above the level stays dry (water never climbs). A body of water is taken as endless: a pit is small next to the sea or a river.
// One rule and the world as it is: nothing random, the same water everywhere. The water that ran in belongs to the command that opened the
// way (c.wet, a list of changes in typed arrays): one undo step takes it away together with the hole, redo brings both back.
// Playing together the owner of the world lets the water run (a guest gets its blocks like any other edit).
const FLOOD = { rate: 900, cap: 60000, up: 64 };   // cells a second, cells one opening may fill at most, how far above the opening the surface of the water is looked for
const Flood = {
  w: null, n: 0, b: [], h: [], lo: LSY, seen: new Set(), cmds: [], mute: 0, got: 0, cur: null,   // cur: the command being done right now (before it is in the history); 0: a change of nobody's (the builders)
  reset() { this.w = null; this.n = 0; this.b = []; this.h = []; this.lo = LSY; this.seen.clear(); this.cmds.length = 0; this.got = 0; },
  water(w, id) { return id && w.pm[id] === MAT.water; },
  key(x, y, z) { return (y * 65536 + z + 32768) * 65536 + x + 32768; },
  // a cell of the world has become empty (Land.set): water beside it or above it runs in
  near(w, x, y, z) {
    if (this.mute || Net.mute || Net.role === 'guest' || w !== Walk.w || !w.inf) return;
    for (let k = 0; k < 5; k++) {
      const dx = k === 1 ? 1 : k === 2 ? -1 : 0, dz = k === 3 ? 1 : k === 4 ? -1 : 0, dy = k ? 0 : 1, X = x + dx, Y = y + dy, Z = z + dz, id = this.peek(w, X, Y, Z);
      if (!this.water(w, id)) continue;
      let t = Y; while (t < Y + FLOOD.up && this.water(w, this.peek(w, X, t + 1, Z))) t++;   // the surface of that water: everything below it fills
      if (y <= t) { const c = this.cur === 0 ? null : this.cur || (Hist.at ? Hist.list[Hist.at - 1] : null); this.add(w, x, y, z, t + 1, id, c); }
    }
  },
  // a block of a column that is loaded (water never makes the world generate more land)
  live(w, x, z) { const c = w.cols.get(ckey(x >> 4, z >> 4)); return !!c && !c.z; },   // loaded and not packed away (32_cold.js)
  peek(w, x, y, z) { if (y < 0 || y >= LSY) return 0; const c = w.cols.get(ckey(x >> 4, z >> 4)); if (!c || c.z) return 0; const a = c.ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; },
  add(w, x, y, z, L, id, c) {
    if (this.w !== w) { this.reset(); this.w = w; }
    const k = this.key(x, y, z); if (this.seen.has(k)) return; this.seen.add(k);
    let ci = this.cmds.indexOf(c); if (ci < 0) { ci = this.cmds.length; this.cmds.push(c); }
    const B = this.b[y] || (this.b[y] = (this.h[y] = 0, [])); B.push(x, z, L, id, ci); this.n++; if (y < this.lo) this.lo = y;
  },
  // the commands undone take their water along, and what was still to run in for them is forgotten
  cancel(c) {
    const ci = this.cmds.indexOf(c); if (ci < 0 || !this.n) return;
    for (let y = this.lo; y < LSY; y++) { const B = this.b[y]; if (!B || !B.length) continue; let k = 0; for (let i = this.h[y]; i < B.length; i += 5) if (B[i + 4] !== ci) { for (let j = 0; j < 5; j++) B[k + j] = B[i + j]; k += 5; } else this.n--; B.length = k; this.h[y] = 0; }
    if (!this.n) this.reset();
  },
  // the lowest waiting cells fill first (in the order they were reached); a filled cell passes the water on to the empty cells around it
  // that are below the surface: down always, aside and up while under it
  update(dt) {
    if (!this.n) return; const w = this.w; if (w !== Walk.w) return this.reset(); if (Crash.hold) return;
    let left = Math.max(1, Math.round(FLOOD.rate * Math.min(dt, .1)));
    while (left > 0 && this.n) {
      const y = this.lo, B = this.b[y]; if (!B || this.h[y] >= B.length) { if (B) { B.length = 0; this.h[y] = 0; } this.lo++; if (this.lo >= LSY) { this.reset(); break; } continue; }
      const i = this.h[y]; this.h[y] += 5; this.n--;
      const x = B[i], z = B[i + 1], L = B[i + 2], id = B[i + 3], ci = B[i + 4], c = this.cmds[ci];
      if (!this.live(w, x, z) || this.peek(w, x, y, z) || w.occAt(x, y, z)) continue;   // taken meanwhile, furniture, land not loaded
      if (this.got >= FLOOD.cap) continue;
      left--; this.got++; Net.cr = 1; w.set(x, y, z, id);
      const hi = c ? Hist.list.indexOf(c) : -1; if (hi >= 0 && hi < Hist.at) { (c.wet || (c.wet = new Recs())).push(x, y, z, 0, id); c.cells++; Hist.cells++; }
      if (this.peek(w, x, y - 1, z) === 0) this.add(w, x, y - 1, z, L, id, c);
      for (let k = 0; k < 4; k++) { const X = x + (k === 0 ? 1 : k === 1 ? -1 : 0), Z = z + (k === 2 ? 1 : k === 3 ? -1 : 0); if (this.peek(w, X, y, Z) === 0) this.add(w, X, y, Z, L, id, c); }
      if (y + 1 < L && this.peek(w, x, y + 1, z) === 0) this.add(w, x, y + 1, z, L, id, c);
    }
    if (!this.n) { this.seen.clear(); this.got = 0; this.cmds.length = 0; }
  },
};
