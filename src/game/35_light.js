// ---------- lighting: daylight through windows and openings + lamps. Computed on a grid in portions, stored in a 3D texture (R — sky, G — lamps, B — glowing plants, seen where it is dark (seen() in 19_glow.js), A — no roof above: a crown is not a roof) ----------
// LightVol is a dense volume of sx×sy×sz cells starting at (ox, oy, oz) in the world. For the lot on the house picker it is the whole world,
// for the endless world it is a window around the player that is recomputed as the player moves.
const SKY_STEP = 8, LAMP_STEP = 12, BIO_STEP = 24, BIO_LV = 168;
const LIGHT_REACH = 32;   // cells the light of the sky spreads sideways at most (255 / SKY_STEP); the lamps (21) and the plants (7) reach less
const LIGHT_VOID = 65535;   // the block of a column that is not there yet (LightVol.blank)
const LIGHT_GAP = 250;   // ms at least between two recomputes for edits (the window moving is not held back)
const LightTex = {
  def: null,
  make(w, h, d, data) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, w, h, d, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);   // x and z go round (LightVol.put): the shaders fade the light out towards the faces of the window, so the far side never shows through
    return t;
  },
  // bind the world light to the main shader (or "everything lit" if there is no light yet)
  bind(w, mix) {
    const u = PM.u, lv = w && w.lv, ok = lv && lv.tex && mix !== 0;
    if (!this.def) this.def = this.make(1, 1, 1, new Uint8Array([255, 0, 0, 255]));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, ok ? lv.tex : this.def); gl.uniform1i(u.uLight, 2);
    if (ok) { gl.uniform3f(u.uLSize, lv.sx, lv.sy, lv.sz); gl.uniform3f(u.uLOrg, lv.tx, lv.ty, lv.tz); gl.uniform2f(u.uLWrap, lmod(lv.tx, lv.sx), lmod(lv.tz, lv.sz)); } else { gl.uniform3f(u.uLSize, 1, 1, 1); gl.uniform3f(u.uLOrg, 0, 0, 0); gl.uniform2f(u.uLWrap, 0, 0); }
    gl.uniform1f(u.uLMix, ok ? 1 : 0); gl.activeTexture(gl.TEXTURE0);
  },
};
// The same light in WebAssembly (wasm/light → wasm/homy_light.wasm, carried as base64 LIGHT_B64): the Land's window is spread there,
// about twice as fast as the JS below and with no garbage (the JS keeps an array per light level). An instance for every volume
// (only the main thread lights); its memory may grow while it works, so the views over it are taken again after each call.
// LightVol stays the reference and the fallback: localStorage hsh.lightw = 0 turns the WebAssembly off, tools/light.test.mjs compares them.
const LightW = {
  mod: undefined,
  // An instance of its own for every volume, let go with it (LightVol.free). A WebAssembly memory never shrinks, and the kernel sizes its
  // arrays with fresh allocations made before the old ones are let go: with the one instance the page used to keep for its whole life,
  // every new world (and the preview of the start screen on the way to it) could leave that memory a whole volume bigger (measured:
  // 26.7 → 45.6 MB after leaving the world and entering it once). The module is compiled once.
  get() {
    try {
      if (this.mod === undefined) {
        this.mod = null;
        if (typeof LIGHT_B64 !== 'string' || !LIGHT_B64 || typeof WebAssembly === 'undefined' || IN_WORKER || !store.get('lightw', 1)) return null;
        this.mod = new WebAssembly.Module(typeof wasmBytes !== 'undefined' ? wasmBytes(LIGHT_B64) : Uint8Array.from(atob(LIGHT_B64), c => c.charCodeAt(0)));
      }
      return this.mod ? new WebAssembly.Instance(this.mod, {}).exports : null;
    } catch (e) { return null; }
  },
};
// The same kernel on a thread of its own (docs/ARCHITECTURE.md "Threads for the kernels: the page is isolated"): on an isolated page the
// instance lives in a worker and its memory is shared, so the page writes the window's blocks and reads the light in place, with no
// copy, and the spreading takes no time of a frame. The module is the same file: only its memory is declared shared (LightT.shared).
// The bytes of the light are the same as on the page (tools/thread.test.mjs); a page that is not isolated, a browser that refuses, or
// a worker that fails leaves the kernel on the page as before (LightVol.ready).
const LightT = {
  PAGES: 1024,   // the most the shared memory may grow to, 64 KB each (a shared memory must name it): three times what the window needs
  ok: undefined, mod: null, url: null,
  // the module with its memory declared shared: the memory section (id 5) gets the flags 3 (a maximum, shared) and the maximum
  shared(b, pages) {
    const leb = (i) => { let v = 0, sh = 0, c; do { c = b[i++]; v |= (c & 127) << sh; sh += 7; } while (c & 128); return [v >>> 0, i]; };
    const enc = v => { const o = []; do { let c = v & 127; v >>>= 7; if (v) c |= 128; o.push(c); } while (v); return o; };
    const out = [...b.subarray(0, 8)]; let i = 8, did = false;
    while (i < b.length) {
      const id = b[i], [n, j] = leb(i + 1), end = j + n;
      if (id === 5) {
        const [cnt, a] = leb(j); if (cnt !== 1) return null;
        const [min, c] = leb(a + 1), body = [1, 3, ...enc(min), ...enc(Math.max(min, pages))];
        if (b[a] & 1 ? leb(c)[1] !== end : c !== end) return null;
        out.push(5, ...enc(body.length), ...body); did = true;
      } else for (let k = i; k < end; k++) out.push(b[k]);
      i = end;
    }
    return did ? new Uint8Array(out) : null;
  },
  SRC: 'let x;const P=()=>[x.blk_ptr(),x.l_ptr(),x.tr_ptr(),x.sf_ptr(),x.glow_ptr()];' +
    'onmessage=e=>{const d=e.data;try{if(d.mod){x=new WebAssembly.Instance(d.mod,{}).exports;x.size(d.sx,d.sy,d.sz);postMessage({mem:x.memory,p:P()});}else if(d.sh){x.shift(d.sh[0],d.sh[1]);postMessage({ok:1,p:P()});}else{' +
    'const p=x.seeds(d.S.length/3),B=d.B,V=d.V;if(V)for(let i=0;i<V.length;i+=4)x.blank(V[i],V[i+1],V[i+2],V[i+3]);new Int32Array(x.memory.buffer,p,d.S.length).set(d.S);if(B)x.begin_box(B[0],B[1],B[2],B[3],B[4],B[5]);else x.begin();while(!x.tick(65536));x.sky(d.F?0:1);' +
    'postMessage({fin:1,p:P(),D:B?Array.from(new Int32Array(x.memory.buffer,x.dirty_ptr(),6)):null});}}catch(err){postMessage({err:String(err)});}};',
  // the bytes of the module the build carries (null: a game loaded without it, as the node tests load it)
  bin() {
    if (typeof LIGHT_B64 !== 'string' || !LIGHT_B64) return null;
    return typeof wasmBytes !== 'undefined' ? wasmBytes(LIGHT_B64) : Uint8Array.from(atob(LIGHT_B64), c => c.charCodeAt(0));
  },
  // a kernel on its thread for a volume of this size: an object with the face of the instance (memory, the pointers), go(seeds) in
  // place of seeds() + begin() + tick(), end() to let the thread go. null: no threads here
  make(sx, sy, sz) {
    try {
      if (this.ok === undefined) {
        this.ok = false;
        if (IN_WORKER || self.crossOriginIsolated !== true || typeof self.SharedArrayBuffer !== 'function' || typeof Worker !== 'function' || !store.get('lightw', 1) || !store.get('lightt', 1)) return null;
        const b = this.bin(), sb = b && this.shared(b, this.PAGES); if (!sb) return null;
        this.mod = new WebAssembly.Module(sb); this.url = URL.createObjectURL(new Blob([this.SRC], { type: 'text/javascript' })); this.ok = true;
      }
      if (!this.ok) return null;
      const w = new Worker(this.url), me = this;
      const x = {
        thread: w, memory: null, p: null, run: 0, fin: 0, bad: 0,
        blk_ptr() { return this.p[0]; }, l_ptr() { return this.p[1]; }, tr_ptr() { return this.p[2]; }, sf_ptr() { return this.p[3]; }, glow_ptr() { return this.p[4]; },
        go(S, B, V, F) { this.run = 1; this.fin = 0; w.postMessage({ S: Int32Array.from(S), B: B || null, V: V && V.length ? Int32Array.from(V) : null, F: F ? 1 : 0 }); },   // V: the rectangles of columns not there yet (blank), F: the texture is whole, so only the box that changed is shown as sky
        shift(dx, dz) { this.run = 1; w.postMessage({ sh: [dx, dz] }); },
        end() { w.onmessage = w.onerror = null; w.terminate(); },
      };
      const fail = e => { x.bad = 1; me.ok = false; me.err = String(e && (e.message || e)); };   // one failure: no more threads on this page, the kernel of the page takes over
      w.onmessage = e => { const d = e.data; if (d.err) return fail(d.err); if (d.mem) x.memory = d.mem; x.p = d.p; if (d.ok) x.run = 0; if (d.fin) { x.run = 0; x.fin = 1; x.D = d.D; } };
      w.onerror = fail;
      w.postMessage({ mod: this.mod, sx, sy, sz });
      return x;
    } catch (e) { this.ok = false; return null; }
  },
};
class LightVol {
  constructor(sx, sy, sz) {
    this.sx = sx; this.sy = sy; this.sz = sz; this.ox = this.oy = this.oz = 0; this.tx = this.ty = this.tz = 0;   // o* — origin of the volume being computed, t* — origin of what is already in the texture
    this.blk = null; this.L = new Uint8Array(sx * sy * sz * 4); this.H = new Int16Array(sx * sz); this.T = new Int16Array(sx * sz); this.tex = null; this.job = null;   // per column: H the roof (the topmost solid cell), T the topmost cell that dims the sky at all (the roof, or water above it)
  }
  free() {
    if (this._wtex) { try { this._wtex.destroy(); } catch (e) {} this._wtex = this._wview = null; }
    if (this.tex) gl.deleteTexture(this.tex); this.tex = null; this.job = null; this.L = this.H = this.T = this.blk = null; if (this.W && this.W.thread) this.W.end(); this.W = null; this.wb = null;
  }
  // the WebAssembly twin holds blk and L in its own memory (LightW); false: no WebAssembly here, the JS arrays stay
  // On an isolated page the twin runs on a thread of its own (LightT) and is not there at once: ready() says when
  useW(page) {
    const t = page ? null : LightT.make(this.sx, this.sy, this.sz); if (t) { this.W = t; this.wb = null; return true; }
    const x = LightW.get(); if (!x) return false;
    try { x.size(this.sx, this.sy, this.sz); } catch (e) { return false; }
    this.W = x; this.wb = null; this.view(); return true;
  }
  // May the volume be touched now? 0: its thread is starting or spreading (the blocks and the light are the thread's until it is
  // through), 1: yes, 2: yes, and the thread has failed, so the kernel of the page (or the JS) has taken over and the light is to be
  // made again
  ready() {
    const x = this.W; if (!x || !x.thread) return 1;
    if (x.bad) {
      x.end(); this.W = null; this.wb = null; this.job = null; this.vd = null; const n = this.sx * this.sy * this.sz;
      if (!this.useW(1)) { this.blk = new Uint16Array(n); this.L = new Uint8Array(n * 4); }
      return 2;
    }
    return x.memory && !x.run ? 1 : 0;
  }
  // blk and L as views over the WebAssembly memory, new ones when it has grown (the old buffer is then detached)
  view() {
    const x = this.W; if (!x || x.memory.buffer === this.wb && x.blk_ptr() === this.wp) return this.blk;
    const M = this.wb = x.memory.buffer, n = this.sx * this.sy * this.sz;
    this.blk = new Uint16Array(M, this.wp = x.blk_ptr(), n); this.L = new Uint8Array(M, x.l_ptr(), n * 4); return this.blk;
  }
  // The contents move by whole cells in x and z (what was at (x + dx, z + dz) is at (x, z) now): the window of the endless world
  // follows the player. The cells that came in hold leftovers until they are filled (Land.lightTick) and lit (begin with their box).
  shift(dx, dz) {
    if (this.W) { this.W.shift(dx, dz); if (!this.W.thread) this.view(); return; }   // (on its thread: a message, ready() says when it is done)
    const d = dx + dz * this.sx, mv = (a, k, n) => { if (d > 0) a.copyWithin(0, d * k, n * k); else a.copyWithin(-d * k, 0, (n + d) * k); }, n = this.sx * this.sy * this.sz;
    mv(this.L, 4, n); mv(this.blk, 1, n); mv(this.H, 1, this.sx * this.sz); mv(this.T, 1, this.sx * this.sz);
  }
  // Blocks into a box of the volume: src is dense, nx × ny × nz, in the order of the volume
  fill(src, x0, y0, z0, nx, ny, nz) { const blk = this.view() || this.blk, sx = this.sx, sxz = sx * this.sz;
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const o = (y * nz + z) * nx, d = (y0 + y) * sxz + (z0 + z) * sx + x0; if (nx < 64) for (let x = 0; x < nx; x++) blk[d + x] = src[o + x]; else blk.set(src.subarray(o, o + nx), d); } }   // (a short row cell by cell: a view made for every row of a slab cost more than the whole reading of it)
  // The columns of a rectangle are not there yet (the endless world makes none just for the light). They stand as a wall from top to
  // bottom that gives no light, and are shown as open sky (done): whatever comes in their place can then only add light around it, so
  // a column that arrives costs its own footprint and no reach (begin), where "air until it comes" made the light around it darker.
  // (The kernel does it where it lives: on its thread the rectangles go with the job, LightT.go; a frame fills nothing.)
  blank(x0, z0, x1, z1) {
    const W = this.W;
    if (W) {
      if (x0 < 0) x0 = 0; if (z0 < 0) z0 = 0; if (x1 > this.sx) x1 = this.sx; if (z1 > this.sz) z1 = this.sz; if (x0 >= x1 || z0 >= z1) return;
      if (W.thread) (this.vd || (this.vd = [])).push(x0, z0, x1, z1); else W.blank(x0, z0, x1, z1);
      return;
    }
    LightVol.pg += (x1 - x0) * (z1 - z0) * this.sy;
    const blk = this.view() || this.blk, sx = this.sx, sxz = sx * this.sz; for (let y = 0; y < this.sy; y++) for (let z = z0; z < z1; z++) blk.fill(LIGHT_VOID, y * sxz + z * sx + x0, y * sxz + z * sx + x1);
  }
  // the WebAssembly job: the tables of the palette and the lamps of the items go in, the spreading runs there
  beginW(w, B) {
    const x = this.W, ox = this.ox, oy = this.oy, oz = this.oz, n = w.pal.length;
    let M = x.memory.buffer; new Uint8Array(M, x.tr_ptr(), 65536).set(w.transp); new Uint8Array(M, x.sf_ptr(), 65536).set(w.soft);
    const g = new Uint8Array(M, x.glow_ptr(), 65536); g.fill(0); for (let id = 1; id < n; id++) { const m = w.pm[id]; if (m === MAT.glow || m === MAT.lava) g[id] = 1; else if (m === MAT.biolum) g[id] = 2; }
    const S = [];
    for (const inst of w.insts) if (inst) {
      const sc = inst.it.model.slotC, A = inst.M;
      for (let s = 0; s < inst.slots.length; s++) if (inst.mats[s] === MAT.glow && sc[s]) {
        const c = sc[s]; S.push(Math.floor(A[0] * c[0] + A[4] * c[1] + A[8] * c[2] + A[12]) - ox, Math.floor(A[1] * c[0] + A[5] * c[1] + A[9] * c[2] + A[13]) - oy, Math.floor(A[2] * c[0] + A[6] * c[1] + A[10] * c[2] + A[14]) - oz);
      }
    }
    this.job = { w: true }; if (x.thread) { const V = this.vd; this.vd = null; return x.go(S, B, V, B && this.full); }
    const p = x.seeds(S.length / 3); new Int32Array(x.memory.buffer, p, S.length).set(S);
    if (B) x.begin_box(B[0], B[1], B[2], B[3], B[4], B[5]); else x.begin();
  }
  // Start recomputing: direct sky light down the columns + seeds for spreading.
  // B = [x0, y0, z0, x1, y1, z1] (cells of the volume, the upper ends not included): only this box is made again. The light in it is
  // cleared, its own sources are found again, and the lit cells around it (one cell out on every side) spread into it at the levels
  // they hold; whatever the box now lights outside itself is raised there. The caller chooses the box so that nothing outside can
  // have grown darker: an edit with the reach of the light around it (LIGHT_REACH), a slab that came into the window with no margin
  // at all (what lay outside the window gave no light, so letting it in can only add light).
  begin(w, B) {
    this.bx = B || null; this.dt = B ? B.slice() : null;
    if (this.W) return this.beginW(w, B);
    const L = this.L, sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, sf = w.soft, H = this.H, T = this.T, bk = [];
    const x0 = B ? B[0] : 0, y0 = B ? B[1] : 0, z0 = B ? B[2] : 0, x1 = B ? B[3] : sx, y1 = B ? B[4] : sy, z1 = B ? B[5] : sz;
    if (!B) L.fill(0); else for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) { const i = (y * sz + z) * sx; L.fill(0, (i + x0) * 4, (i + x1) * 4); }
    for (let i = 0; i < 256; i++) bk.push([]);
    const hasTops = !!(w && w.cols && w.topOf && typeof ckey === 'function'), ox = this.ox, oy = this.oy, oz = this.oz;
    let lcx = 1e9, lcz = 1e9, col = null;
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      // A: 255 down to the first roof (a crown is not a roof): under a roof the shade is a lit room, under a tree it is deep shade
      let v = 255, y = sy - 1, h = -2, d = -1; const c = z * sx + x;
      if (hasTops && blk[(sy - 1) * sxz + c] !== LIGHT_VOID) {
        const cx = (ox + x) >> 4, cz = (oz + z) >> 4;
        if (cx !== lcx || cz !== lcz) { lcx = cx; lcz = cz; col = w.cols.get(ckey(cx, cz)); }
        if (col && col.sumOk && col.top) {
          const topRel = col.top[((oz + z) & 15) << 4 | ((ox + x) & 15)] - oy;
          const airLo = Math.max(y0, topRel + 1), airHi = y1;
          for (let ay = airLo; ay < airHi; ay++) { const qi = (ay * sxz + c) * 4; L[qi] = 255; L[qi + 3] = 255; }
          if (topRel < sy - 1) y = topRel;
        }
      }
      for (; y >= 0; y--) {
        const i = y * sxz + c, id = blk[i];
        if (id) {
          const t = tr[id];
          if (!t) { if (h === -2) h = y; if (d < 0) d = y; v = 0; if (sf[id] !== 2) break; }
          else if (t === 2 && v > 0) { if (d < 0) d = y; v = Math.max(0, v - 30); if (!v && h === -2) h = y - 1; }
        }
        if (y >= y0 && y < y1) { if (v > 0) L[i * 4] = v; L[i * 4 + 3] = 255; }
      }
      H[c] = h === -2 ? -1 : h; T[c] = d;
    }
    const ex = B ? 1 : 0, xa = Math.max(0, x0 - ex), xb = Math.min(sx, x1 + ex), za = Math.max(0, z0 - ex), zb = Math.min(sz, z1 + ex);
    for (let z = za; z < zb; z++) for (let x = xa; x < xb; x++) {
      // A lit cell spreads where a cell beside it or under it got less of the sky: beside it, up to the topmost dimming cell of the four
      // columns around; under it, down from the cell above its own. (With the roofs alone the light under water never evened out with the
      // air beside it: the result was not the one a box made again arrives at.)
      const c = z * sx + x, h = H[c];
      let top = T[c]; if (x > 0 && T[c - 1] > top) top = T[c - 1]; if (x < sx - 1 && T[c + 1] > top) top = T[c + 1]; if (z > 0 && T[c - sx] > top) top = T[c - sx]; if (z < sz - 1 && T[c + sx] > top) top = T[c + sx];
      for (let y = h + 1; y <= top + 1 && y < sy; y++) { const i = y * sxz + c, v = L[i * 4]; if (v > SKY_STEP) bk[v].push(i); }
    }
    this.job = { ch: 0, step: SKY_STEP, lv: 255, i: 0, bk }; if (B) this.ring(0);
  }
  // the lit cells one cell out of the box, on every side of it, start spreading at the levels they hold (channel ch)
  ring(ch) {
    const B = this.bx, L = this.L, sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, bk = this.job.bk, st = this.job.step, blk = this.blk;   // (a column not there yet is shown lit and gives no light: blank)
    const x0 = Math.max(0, B[0] - 1), y0 = Math.max(0, B[1] - 1), z0 = Math.max(0, B[2] - 1), x1 = Math.min(sx, B[3] + 1), y1 = Math.min(sy, B[4] + 1), z1 = Math.min(sz, B[5] + 1);
    for (let y = y0; y < y1; y++) { const iy = y < B[1] || y >= B[4];
      for (let z = z0; z < z1; z++) { const iz = iy || z < B[2] || z >= B[5], r = y * sxz + z * sx;
        if (iz) { for (let x = x0; x < x1; x++) { const v = L[(r + x) * 4 + ch]; if (v > st && blk[r + x] !== LIGHT_VOID) (bk[v] || (bk[v] = [])).push(r + x); } }
        else { if (x0 < B[0]) { const v = L[(r + x0) * 4 + ch]; if (v > st && blk[r + x0] !== LIGHT_VOID) (bk[v] || (bk[v] = [])).push(r + x0); } if (x1 > B[3]) { const v = L[(r + x1 - 1) * 4 + ch]; if (v > st && blk[r + x1 - 1] !== LIGHT_VOID) (bk[v] || (bk[v] = [])).push(r + x1 - 1); } } } }
  }
  // sources: glowing blocks and items with slots made of the "light" material
  lamps(w) {
    const sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, L = this.L, ox = this.ox, oy = this.oy, oz = this.oz, bk = [], B = this.bx;
    for (let i = 0; i < 256; i++) bk.push([]);
    const seed = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return; const i = y * sxz + z * sx + x, id = blk[i]; if (id && !tr[id]) return; if (L[i * 4 + 1] < 255) { L[i * 4 + 1] = 255; bk[255].push(i); } };
    const glow = [], bio = this.bio = []; for (let id = 1; id < w.pal.length; id++) { const m = w.pm[id]; if (m === MAT.glow || m === MAT.lava) glow[id] = 1; else if (m === MAT.biolum) glow[id] = 2; }
    const src = (i, x, y, z) => { if (glow[blk[i]] === 2) { bio.push(i); return; }   // glowing plants are remembered for their own pass
      seed(x - 1, y, z); seed(x + 1, y, z); seed(x, y - 1, z); seed(x, y + 1, z); seed(x, y, z - 1); seed(x, y, z + 1); };
    if (glow.length) {
      if (!B) {
        const ya = this.yMin != null ? Math.max(0, this.yMin) : 0, yb = this.yMax != null ? Math.min(sy, this.yMax + 1) : sy;
        for (let y = ya; y < yb; y++) for (let z = 0; z < sz; z++) for (let x = 0, i = y * sxz + z * sx; x < sx; x++, i++) if (glow[blk[i]]) src(i, x, y, z);
      } else {
        const xa = Math.max(0, B[0] - 1), ya = Math.max(0, B[1] - 1), za = Math.max(0, B[2] - 1);
        const xb = Math.min(sx, B[3] + 1), yb = Math.min(sy, B[4] + 1), zb = Math.min(sz, B[5] + 1);
        for (let y = ya; y < yb; y++) for (let z = za; z < zb; z++) for (let x = xa, i = y * sxz + z * sx + x; x < xb; x++, i++) if (glow[blk[i]]) src(i, x, y, z);
      }
    }
    for (const inst of w.insts) if (inst) {
      const sc = inst.it.model.slotC, M = inst.M;
      for (let s = 0; s < inst.slots.length; s++) if (inst.mats[s] === MAT.glow && sc[s]) {
        const c = sc[s], x = Math.floor(M[0] * c[0] + M[4] * c[1] + M[8] * c[2] + M[12]) - ox, y = Math.floor(M[1] * c[0] + M[5] * c[1] + M[9] * c[2] + M[13]) - oy, z = Math.floor(M[2] * c[0] + M[6] * c[1] + M[10] * c[2] + M[14]) - oz;
        seed(x, y, z); seed(x, y - 1, z);
      }
    }
    this.job = { ch: 1, step: LAMP_STEP, lv: 255, i: 0, bk }; if (B) this.ring(1);
  }
  // glowing plants: a short-range light in the third channel
  glows(w) {
    const sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, L = this.L, bk = [], b = bk[BIO_LV] = [];
    const seed = j => { const id = blk[j]; if (id && !tr[id]) return; if (L[j * 4 + 2] < BIO_LV) { L[j * 4 + 2] = BIO_LV; b.push(j); } };
    for (const i of this.bio) {
      const x = i % sx, r = (i - x) / sx, z = r % sz, y = (r - z) / sz;
      if (x > 0) seed(i - 1); if (x < sx - 1) seed(i + 1); if (z > 0) seed(i - sx); if (z < sz - 1) seed(i + sx); if (y > 0) seed(i - sxz); if (y < sy - 1) seed(i + sxz);
    }
    this.bio = null; this.job = { ch: 2, step: BIO_STEP, lv: BIO_LV, i: 0, bk }; if (this.bx) this.ring(2);
  }
  // one computation step within the time budget; true when the recompute is finished and the texture is updated
  tick(ms, w) {
    if (!this.job) return true;
    if (this.W && this.W.thread) { if (!this.W.fin) return false; this.W.fin = 0; this.view(); if (this.bx) this.dt = this.W.D; return this.done(); }
    if (this.W) { const t0 = now(); while (!this.W.tick(16384)) if (now() - t0 > ms) return false; this.view(); if (this.bx) this.dt = Array.from(new Int32Array(this.W.memory.buffer, this.W.dirty_ptr(), 6)); return this.done(); }
    const t0 = now(), sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, L = this.L, D = this.dt;
    for (;;) {
      const job = this.job, ch = job.ch, step = job.step, bk = job.bk; let cnt = 0;
      while (job.lv > step) {
        const b = bk[job.lv] || [], lv = job.lv, nv = lv - step;
        while (job.i < b.length) {
          const i = b[job.i++]; if (L[i * 4 + ch] !== lv) continue;
          const x = i % sx, r = (i - x) / sx, z = r % sz, y = (r - z) / sz;
          for (let k = 0; k < 6; k++) {
            let j;
            if (k === 0) { if (x === 0) continue; j = i - 1; } else if (k === 1) { if (x === sx - 1) continue; j = i + 1; }
            else if (k === 2) { if (z === 0) continue; j = i - sx; } else if (k === 3) { if (z === sz - 1) continue; j = i + sx; }
            else if (k === 4) { if (y === 0) continue; j = i - sxz; } else { if (y === sy - 1) continue; j = i + sxz; }
            const id = blk[j]; let v = nv;
            if (id) { const t = tr[id]; if (!t) continue; if (t === 2) v -= 20; }
            if (v > 0 && L[j * 4 + ch] < v) { L[j * 4 + ch] = v; (bk[v] || (bk[v] = [])).push(j);
              if (D) { if (k < 2) { const q = k ? x + 1 : x - 1; if (q < D[0]) D[0] = q; else if (q >= D[3]) D[3] = q + 1; } else if (k < 4) { const q = k === 3 ? z + 1 : z - 1; if (q < D[2]) D[2] = q; else if (q >= D[5]) D[5] = q + 1; } else { const q = k === 5 ? y + 1 : y - 1; if (q < D[1]) D[1] = q; else if (q >= D[4]) D[4] = q + 1; } } }   // (the box of what changed: what the texture takes)
          }
          if ((++cnt & 2047) === 0 && now() - t0 > ms) return false;
        }
        bk[lv] = null; job.lv--; job.i = 0;
      }
      if (ch === 0) { this.lamps(w); continue; }
      if (ch === 1 && (this.bx || this.bio && this.bio.length)) { this.glows(w); continue; }
      break;
    }
    return this.done();
  }
  // the job is over: the texture takes the new light (all of it, or the box that changed)
  done() {
    const sx = this.sx, sy = this.sy, sz = this.sz, L = this.L, D = this.dt;
    this.job = null; this.bx = this.dt = null;
    if (!this.tex) this.tex = LightTex.make(sx, sz, sy, null);
    this.tx = this.ox; this.ty = this.oy; this.tz = this.oz;
    if (!this.gone || this.gone.size) this.sky(D && this.full ? D : [0, 0, 0, sx, sy, sz]);   // (gone: the columns its owner knows are missing, Land.lightTick)
    if (D && this.full) { this.up = (D[3] - D[0]) * (D[4] - D[1]) * (D[5] - D[2]) * 4; this.put(D[0], D[1], D[2], D[3], D[4], D[5]); } else { this.up = L.length; this.put(0, 0, 0, sx, sy, sz); this.full = true; }
    return true;
  }
  // the columns of a box that are not there yet are shown as open sky (blank; ring leaves them out, so what is shown gives no light)
  // (the kernel on its thread has done it before it said it was through; the kernel of the page does it in its own memory)
  sky(P) {
    const W = this.W; if (W) { if (!W.thread) W.sky(P[3] - P[0] === this.sx && P[4] - P[1] === this.sy && P[5] - P[2] === this.sz ? 1 : 0); return; }
    LightVol.pg += (P[3] - P[0]) * (P[5] - P[2]);
    const sx = this.sx, sxz = sx * this.sz, L = this.L, blk = this.blk, top = (this.sy - 1) * sxz;
    for (let z = P[2]; z < P[5]; z++) for (let x = P[0]; x < P[3]; x++) if (blk[top + z * sx + x] === LIGHT_VOID) for (let y = P[1]; y < P[4]; y++) { const i = (y * sxz + z * sx + x) * 4; L[i] = 255; L[i + 1] = 0; L[i + 2] = 0; L[i + 3] = 255; }
  }
  // A box of the light into the texture. The texture goes round in x and z: the cell of the world at (X, Z) lies at (X mod sx, Z mod sz)
  // whatever the origin of the window, so a window that moved keeps what it had and takes only its new cells (toroidal addressing,
  // as the clipmaps of terrain do). The box is cut where it passes the end of the texture; the rows are read from L in place.
  put(x0, y0, z0, x1, y1, z1) {
    const sx = this.sx, sz = this.sz, L = this.L, cut = (a, b, o, n) => { const r = []; for (let p = a; p < b;) { const t = lmod(o + p, n), m = Math.min(b - p, n - t); r.push([p, t, m]); p += m; } return r; };
    gl.bindTexture(gl.TEXTURE_3D, this.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, sx); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, sz); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, y0);
    for (const [zp, zt, zn] of cut(z0, z1, this.oz, sz)) for (const [xp, xt, xn] of cut(x0, x1, this.ox, sx)) {
      // (a browser that will not take a texture from a shared memory gets a copy of the piece, from then on)
      for (let k = 0; k < 2; k++) try {
        if (this.cp) {
          const ny = y1 - y0, C = new Uint8Array(xn * zn * ny * 4), rs = xn * 4; for (let y = 0; y < ny; y++) for (let z = 0; z < zn; z++) { const i = (((y0 + y) * sz + zp + z) * sx + xp) * 4; C.set(L.subarray(i, i + rs), (y * zn + z) * rs); }
          gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
          gl.texSubImage3D(gl.TEXTURE_3D, 0, xt, zt, y0, xn, zn, ny, gl.RGBA, gl.UNSIGNED_BYTE, C);
        } else { gl.pixelStorei(gl.UNPACK_SKIP_ROWS, zp); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, xp); gl.texSubImage3D(gl.TEXTURE_3D, 0, xt, zt, y0, xn, zn, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, L); }
        break;
      } catch (e) { if (this.cp || !(this.W && this.W.thread)) throw e; this.cp = 1; }
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    if (typeof Wgpu !== 'undefined' && Wgpu.dev) Wgpu.putLight3D(this, x0, y0, z0, x1, y1, z1);
  }
}
LightVol.pg = 0;   // cells the page itself went over for columns that are not there (0 with a kernel: tools/thread.test.mjs)
// dense lot world: the light volume matches the world itself
World.prototype.lightTick = function (ms) {
  if (!this.lv) { this.lv = new LightVol(this.sx, this.sy, this.sz); this.lv.blk = this.blk; }
  if (this.ltDirty && !this.lv.job) { this.ltDirty = false; this.lv.begin(this); }
  return this.lv.tick(ms, this) && !this.ltDirty;
};
