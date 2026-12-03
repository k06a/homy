// ---------- lighting: daylight through windows and openings + lamps. Computed on a grid in portions, stored in a 3D texture (R — sky, G — lamps, B — glowing plants, seen where it is dark (seen() in 19_glow.js), A — no roof above: a crown is not a roof) ----------
// LightVol is a dense volume of sx×sy×sz cells starting at (ox, oy, oz) in the world. For the lot on the house picker it is the whole world,
// for the endless world it is a window around the player that is recomputed as the player moves.
const SKY_STEP = 8, LAMP_STEP = 12, BIO_STEP = 24, BIO_LV = 168;
const LIGHT_GAP = 250;   // ms at least between two recomputes for edits (the window moving is not held back)
const LightTex = {
  def: null,
  make(w, h, d, data) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, w, h, d, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    return t;
  },
  // bind the world light to the main shader (or "everything lit" if there is no light yet)
  bind(w, mix) {
    const u = PM.u, lv = w && w.lv, ok = lv && lv.tex && mix !== 0;
    if (!this.def) this.def = this.make(1, 1, 1, new Uint8Array([255, 0, 0, 255]));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, ok ? lv.tex : this.def); gl.uniform1i(u.uLight, 2);
    if (ok) { gl.uniform3f(u.uLSize, lv.sx, lv.sy, lv.sz); gl.uniform3f(u.uLOrg, lv.tx, lv.ty, lv.tz); } else { gl.uniform3f(u.uLSize, 1, 1, 1); gl.uniform3f(u.uLOrg, 0, 0, 0); }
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
        const s = atob(LIGHT_B64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
        this.mod = new WebAssembly.Module(b);
      }
      return this.mod ? new WebAssembly.Instance(this.mod, {}).exports : null;
    } catch (e) { return null; }
  },
};
class LightVol {
  constructor(sx, sy, sz) {
    this.sx = sx; this.sy = sy; this.sz = sz; this.ox = this.oy = this.oz = 0; this.tx = this.ty = this.tz = 0;   // o* — origin of the volume being computed, t* — origin of what is already in the texture
    this.blk = null; this.L = new Uint8Array(sx * sy * sz * 4); this.H = new Int16Array(sx * sz); this.tex = null; this.job = null;
  }
  free() { if (this.tex) gl.deleteTexture(this.tex); this.tex = null; this.job = null; this.L = this.H = this.blk = null; this.W = null; this.wb = null; }
  // the WebAssembly twin holds blk and L in its own memory (LightW); false: no WebAssembly here, the JS arrays stay
  useW() {
    const x = LightW.get(); if (!x) return false;
    try { x.size(this.sx, this.sy, this.sz); } catch (e) { return false; }
    this.W = x; this.wb = null; this.view(); return true;
  }
  // blk and L as views over the WebAssembly memory, new ones when it has grown (the old buffer is then detached)
  view() {
    const x = this.W; if (!x || x.memory.buffer === this.wb && x.blk_ptr() === this.wp) return this.blk;
    const M = this.wb = x.memory.buffer, n = this.sx * this.sy * this.sz;
    this.blk = new Uint16Array(M, this.wp = x.blk_ptr(), n); this.L = new Uint8Array(M, x.l_ptr(), n * 4); return this.blk;
  }
  // the WebAssembly job: the tables of the palette and the lamps of the items go in, the spreading runs there
  beginW(w) {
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
    const p = x.seeds(S.length / 3); new Int32Array(x.memory.buffer, p, S.length).set(S);
    x.begin(); this.job = { w: true };
  }
  // start recomputing: direct sky light down the columns + seeds for spreading
  begin(w) {
    if (this.W) return this.beginW(w);
    const L = this.L, sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, sf = w.soft, H = this.H, bk = [];
    L.fill(0); for (let i = 0; i < 256; i++) bk.push([]);
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      // A: 255 down to the first roof (a crown is not a roof): under a roof the shade is a lit room, under a tree it is deep shade
      let v = 255, y = sy - 1, h = -2; const c = z * sx + x;
      for (; y >= 0; y--) {
        const i = y * sxz + c, id = blk[i];
        if (id) { const t = tr[id]; if (!t) { if (h === -2) h = y; v = 0; if (sf[id] !== 2) break; } else if (t === 2 && v > 0) { v = Math.max(0, v - 30); if (!v && h === -2) h = y - 1; } }
        if (v > 0) L[i * 4] = v; L[i * 4 + 3] = 255;
      }
      H[c] = h === -2 ? -1 : h;
    }
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      const c = z * sx + x, h = H[c];
      let top = h; if (x > 0 && H[c - 1] > top) top = H[c - 1]; if (x < sx - 1 && H[c + 1] > top) top = H[c + 1]; if (z > 0 && H[c - sx] > top) top = H[c - sx]; if (z < sz - 1 && H[c + sx] > top) top = H[c + sx];
      for (let y = h + 1; y <= top + 1 && y < sy; y++) { const i = y * sxz + c, v = L[i * 4]; if (v > SKY_STEP) bk[v].push(i); }
    }
    this.job = { ch: 0, step: SKY_STEP, lv: 255, i: 0, bk };
  }
  // sources: glowing blocks and items with slots made of the "light" material
  lamps(w) {
    const sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, L = this.L, ox = this.ox, oy = this.oy, oz = this.oz, bk = [];
    for (let i = 0; i < 256; i++) bk.push([]);
    const seed = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return; const i = y * sxz + z * sx + x, id = blk[i]; if (id && !tr[id]) return; if (L[i * 4 + 1] < 255) { L[i * 4 + 1] = 255; bk[255].push(i); } };
    const glow = [], bio = this.bio = []; for (let id = 1; id < w.pal.length; id++) { const m = w.pm[id]; if (m === MAT.glow || m === MAT.lava) glow[id] = 1; else if (m === MAT.biolum) glow[id] = 2; }
    if (glow.length) for (let i = 0, n = blk.length; i < n; i++) if (glow[blk[i]]) {
      if (glow[blk[i]] === 2) { bio.push(i); continue; }   // glowing plants are remembered for their own pass
      const x = i % sx, r = (i - x) / sx, z = r % sz, y = (r - z) / sz;
      seed(x - 1, y, z); seed(x + 1, y, z); seed(x, y - 1, z); seed(x, y + 1, z); seed(x, y, z - 1); seed(x, y, z + 1);
    }
    for (const inst of w.insts) if (inst) {
      const sc = inst.it.model.slotC, M = inst.M;
      for (let s = 0; s < inst.slots.length; s++) if (inst.mats[s] === MAT.glow && sc[s]) {
        const c = sc[s], x = Math.floor(M[0] * c[0] + M[4] * c[1] + M[8] * c[2] + M[12]) - ox, y = Math.floor(M[1] * c[0] + M[5] * c[1] + M[9] * c[2] + M[13]) - oy, z = Math.floor(M[2] * c[0] + M[6] * c[1] + M[10] * c[2] + M[14]) - oz;
        seed(x, y, z); seed(x, y - 1, z);
      }
    }
    this.job = { ch: 1, step: LAMP_STEP, lv: 255, i: 0, bk };
  }
  // glowing plants: a short-range light in the third channel
  glows(w) {
    const sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, L = this.L, bk = [], b = bk[BIO_LV] = [];
    const seed = j => { const id = blk[j]; if (id && !tr[id]) return; if (L[j * 4 + 2] < BIO_LV) { L[j * 4 + 2] = BIO_LV; b.push(j); } };
    for (const i of this.bio) {
      const x = i % sx, r = (i - x) / sx, z = r % sz, y = (r - z) / sz;
      if (x > 0) seed(i - 1); if (x < sx - 1) seed(i + 1); if (z > 0) seed(i - sx); if (z < sz - 1) seed(i + sx); if (y > 0) seed(i - sxz); if (y < sy - 1) seed(i + sxz);
    }
    this.bio = null; this.job = { ch: 2, step: BIO_STEP, lv: BIO_LV, i: 0, bk };
  }
  // one computation step within the time budget; true when the recompute is finished and the texture is updated
  tick(ms, w) {
    if (!this.job) return true;
    if (this.W) { const t0 = now(); while (!this.W.tick(16384)) if (now() - t0 > ms) return false; this.view(); return this.done(); }
    const t0 = now(), sx = this.sx, sy = this.sy, sz = this.sz, sxz = sx * sz, blk = this.blk, tr = w.transp, L = this.L;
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
            if (v > 0 && L[j * 4 + ch] < v) { L[j * 4 + ch] = v; (bk[v] || (bk[v] = [])).push(j); }
          }
          if ((++cnt & 2047) === 0 && now() - t0 > ms) return false;
        }
        bk[lv] = null; job.lv--; job.i = 0;
      }
      if (ch === 0) { this.lamps(w); continue; }
      if (ch === 1 && this.bio && this.bio.length) { this.glows(w); continue; }
      break;
    }
    return this.done();
  }
  // the job is over: the texture takes the new light
  done() {
    const sx = this.sx, sy = this.sy, sz = this.sz, L = this.L;
    this.job = null;
    if (!this.tex) this.tex = LightTex.make(sx, sz, sy, L);
    else { gl.bindTexture(gl.TEXTURE_3D, this.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, sx, sz, sy, gl.RGBA, gl.UNSIGNED_BYTE, L); }
    this.tx = this.ox; this.ty = this.oy; this.tz = this.oz;
    return true;
  }
}
// dense lot world: the light volume matches the world itself
World.prototype.lightTick = function (ms) {
  if (!this.lv) { this.lv = new LightVol(this.sx, this.sy, this.sz); this.lv.blk = this.blk; }
  if (this.ltDirty && !this.lv.job) { this.ltDirty = false; this.lv.begin(this); }
  return this.lv.tick(ms, this) && !this.ltDirty;
};
