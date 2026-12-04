// ---------- moving lights that fall on the world: headlights, brake and reversing lamps, beacons, head torches, landing lights ----------
// The light volume (35_light.js) is made in portions around the player and knows only what stands still: street lamps, windows,
// glowing plants. Whatever moves and shines is gathered here every frame instead and handed to the main shader (FS_MAIN, 20_gl.js) as
// a short list: a point light, or a spot light with a cone (a headlight, a torch). Each lights the faces within its reach in whole bands,
// as the rest of the light of this world does, brighter on the faces turned to it.
// A light stops at the first body in its way (19_shade.js: the boxes of whatever moves, picked per light here and asked per texel).
// Lights are not stopped by walls (no shadow maps for them). So a light that stands under the open sky lights only what is under the
// open sky too (the A channel of the light volume: no roof above), and a beam from the street never fills a room through its wall;
// a light under a roof (a tunnel, a car park) lights everything in its reach.
// The colour of a light is its strength at night (1 = as bright as the sun on a white face). By day the shader weighs what it adds to a
// surface by the eye's adaptation there (seen() in 19_glow.js): all of it in a tunnel, none under the open sky at noon.
// Producers: any system calls Beam.add(...) while the list is built (from a producer registered with Beam.on), every frame.
// Everything offered and in view is kept and binned on tiles of the ground (Beam.tiles, below): a pixel loops over the lights of its tile.
// The old short list (the N that matter most: in view first, then by priority, then near and far reaching; 16 on a computer, 8 on a
// phone) stays as the fallback, Beam.tiled = false.
const BEAM_N = 16, BEAM_MAX = 256, BEAM_Q = 17, BEAM_W = 6;   // BEAM_W: the texels of a light in its row of the texture (L, D, C, S and two of bodies)
const Beam = {
  n: 0, k: 0, last: -1, live: false, prod: new Map(),
  L: new Float32Array(BEAM_N * 4), D: new Float32Array(BEAM_N * 4), C: new Float32Array(BEAM_N * 4), S: new Float32Array(BEAM_N * 4),
  q: new Float32Array(BEAM_MAX * BEAM_Q), s: new Float32Array(BEAM_MAX), ix: new Int32Array(BEAM_MAX), cam: null,
  // a producer: fn(cam) is called while the list of this frame is built (key: one per system, a second on() replaces it)
  on(key, fn) { if (fn) this.prod.set(key, fn); else this.prod.delete(key); },
  // one light for this frame, in world cells: where it is; where it shines (a unit vector, ignored for a point light); its colour
  // (1 = as bright as the sun on a white face); how far it reaches; the half angle of its cone in radians (0: a point light);
  // pri: what wins when there are more lights than room (default 0; the player's own vehicle uses 2); sky: 1 (default) — it stands
  // under the open sky and lights only what is under it too, 0 — under a roof: it lights all around (see the top)
  // Beam.add counts only while the list is built: call it from a producer (Beam.on), not from a draw that comes after Beam.frame
  add(x, y, z, dx, dy, dz, r, g, b, range, cone, pri, sky) {
    this.last = -1; if (this.k >= BEAM_MAX || !(range > 0)) return; const q = this.q, o = this.k * BEAM_Q, cam = this.cam;
    q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = range; q[o + 4] = dx; q[o + 5] = dy; q[o + 6] = dz; q[o + 7] = cone > 0 ? Math.cos(cone) : -2;
    q[o + 8] = r; q[o + 9] = g; q[o + 10] = b; q[o + 11] = sky === 0 ? 0 : 1; q[o + 12] = pri || 0; q[o + 13] = q[o + 14] = q[o + 15] = q[o + 16] = 0;
    // what matters: the light reaches into the view (its sphere, or for a beam the part of the sphere ahead of it), priority, then near
    // and wide; whatever cannot touch anything seen is left out
    let s = -1;
    if (cam) {
      const e = cam.eye, d = Math.hypot(x - e[0], y - e[1], z - e[2]), h = cone > 0 && cone < 1.2 ? range * .5 : 0, mx = x + dx * h, my = y + dy * h, mz = z + dz * h, rr = cone > 0 && cone < 1.2 ? range * .55 : range;
      if (d < range || cam.boxVisible(mx - rr, my - rr, mz - rr, mx + rr, my + rr, mz + rr)) s = (pri || 0) * 1e6 + 1e5 * range / (range + Math.max(0, d - range * .3));
    } else s = (pri || 0) * 1e6;
    if (s < 0) return;
    this.last = this.k; this.s[this.k++] = s;
  },
  // the shape of the light just added (if it was taken): (sx, sy, sz) — half the vector between its two ends, from the middle given to add;
  // kind 1 — a pair: two equal lights at both ends (the two head lights of a car: two pools on the road, one slot); 2 — a bar: the light
  // of the whole segment (a row of tail lights); soft — a smooth glow that fades to nothing (like the glowing plants) instead of bands
  shape(sx, sy, sz, kind, soft) { const i = this.last; if (i < 0) return; const o = i * BEAM_Q + 13; this.q[o] = sx; this.q[o + 1] = sy; this.q[o + 2] = sz; this.q[o + 3] = (kind || 0) + (soft ? 4 : 0); },
  // the list of this frame (Walk.draw, before the views): every producer, then the best N packed for the shader
  frame(cam) {
    this.k = 0; this.last = -1; this.cam = cam; this.live = true;
    for (const fn of this.prod.values()) try { fn(cam); } catch (e) { console.error(e); }
    // the bodies that may stand in the way of a light (19_shade.js), then every light on the tiles with its bodies beside it
    const jet = typeof Jet !== 'undefined' && Jet.light || null, bm = Render.bm || null; if (this.k || jet || bm) { Shade.build(cam); Shade.extra(jet, bm); }
    this.tiles(cam);
    // the short list: the best N, in the order of the rows of the texture (a light of the list finds its bodies in its row)
    const N = Math.min(BEAM_N, Mem.mob ? 8 : BEAM_N), k = this.k, n = Math.min(N, k), o = this.gt.o;
    const q = this.q, L = this.L, D = this.D, C = this.C, S = this.S;
    for (let i = 0; i < n; i++) { const b = o[i] * BEAM_Q, j = i * 4; S[j] = q[b + 13]; S[j + 1] = q[b + 14]; S[j + 2] = q[b + 15]; S[j + 3] = q[b + 16]; L[j] = q[b]; L[j + 1] = q[b + 1]; L[j + 2] = q[b + 2]; L[j + 3] = q[b + 3]; D[j] = q[b + 4]; D[j + 1] = q[b + 5]; D[j + 2] = q[b + 6]; D[j + 3] = q[b + 7]; C[j] = q[b + 8]; C[j + 1] = q[b + 9]; C[j + 2] = q[b + 10]; C[j + 3] = q[b + 11]; }
    this.n = n; this.cam = null; this.last = -1;
  },
  // ---- the tiled way (on by default since build 395): every light offered is kept (up to BEAM_MAX), binned on a grid of tiles over the
  // ground around the eye; a texel looks only at the lights of its own tile, so the cost per pixel follows the lights that reach it, not
  // all of them, and no light is dropped for a lack of room (the short list above dropped all but 16, 8 on a phone: head lights popped
  // in and out). Measured on an M5 Max (tools: ?lbench, 99_zbench.js): 11–26% less GPU at the same lights, 50–200 lights at about the
  // cost of the list's 16. Beam.tiled = false brings the short list back (the bench compares the two) ----
  tiled: true, TS: 8, GN: 128, CAP: 32, gt: null,
  tiles(cam) {
    const k = this.k, q = this.q, s = this.s, ix = this.ix, TS = this.TS, GN = this.GN, CAP = this.CAP, e = cam.eye;
    for (let i = 0; i < k; i++) ix[i] = i;
    const o = Array.prototype.slice.call(ix, 0, k).sort((a, b) => s[b] - s[a]);   // the best first: a full tile keeps those
    const gx = (Math.floor(e[0] / TS) - GN / 2) * TS, gz = (Math.floor(e[2] / TS) - GN / 2) * TS;
    const T = this.gt || (this.gt = { cnt: new Uint16Array(GN * GN), off: new Uint32Array(GN * GN), hd: new Uint32Array(GN * GN), idx: new Uint8Array(1024 * 64), L: new Float32Array(BEAM_MAX * BEAM_W * 4), r: new Int16Array(BEAM_MAX * 4) });
    const cnt = T.cnt, L = T.L, R = T.r; cnt.fill(0);
    // the rectangle of tiles each light can reach (a narrow beam: the part of its sphere ahead of it)
    for (let j = 0; j < k; j++) {
      const i = o[j], b = i * BEAM_Q, rg = q[b + 3], cs = q[b + 7], ext = Math.hypot(q[b + 13], q[b + 14], q[b + 15]);
      const nar = cs > -1.5 && cs > Math.cos(1.2), h = nar ? rg * .5 : 0, rr = (nar ? rg * .55 : rg) + ext, mx = q[b] + q[b + 4] * h, mz = q[b + 2] + q[b + 6] * h;
      const x0 = Math.max(0, Math.floor((mx - rr - gx) / TS)), x1 = Math.min(GN - 1, Math.floor((mx + rr - gx) / TS)), z0 = Math.max(0, Math.floor((mz - rr - gz) / TS)), z1 = Math.min(GN - 1, Math.floor((mz + rr - gz) / TS));
      R[j * 4] = x0; R[j * 4 + 1] = x1; R[j * 4 + 2] = z0; R[j * 4 + 3] = z1;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const t = z * GN + x; if (cnt[t] < CAP) cnt[t]++; }
      const d = j * BEAM_W * 4; Shade.pick(L, d + 16, q[b], q[b + 1], q[b + 2], rg, q[b + 4], q[b + 5], q[b + 6], cs, ext);   // (the bodies that may shade it: texels 4 and 5 of its row)
      L[d] = q[b]; L[d + 1] = q[b + 1]; L[d + 2] = q[b + 2]; L[d + 3] = rg; L[d + 4] = q[b + 4]; L[d + 5] = q[b + 5]; L[d + 6] = q[b + 6]; L[d + 7] = cs;
      L[d + 8] = q[b + 8]; L[d + 9] = q[b + 9]; L[d + 10] = q[b + 10]; L[d + 11] = q[b + 11]; L[d + 12] = q[b + 13]; L[d + 13] = q[b + 14]; L[d + 14] = q[b + 15]; L[d + 15] = q[b + 16];
    }
    let tot = 0; const off = T.off, hd = T.hd; for (let t = 0; t < GN * GN; t++) { off[t] = tot; hd[t] = tot << 8 | cnt[t]; tot += cnt[t]; }
    if (T.idx.length < tot) T.idx = new Uint8Array(Math.ceil(tot / 1024) * 1024 * 2);
    const idx = T.idx; cnt.fill(0);
    for (let j = 0; j < k; j++) { const x0 = R[j * 4], x1 = R[j * 4 + 1], z0 = R[j * 4 + 2], z1 = R[j * 4 + 3]; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const t = z * GN + x; if (cnt[t] < (hd[t] & 255)) idx[off[t] + cnt[t]++] = j; } }
    T.gx = gx; T.gz = gz; T.k = k; T.tot = tot; T.up = true; T.o = o;
  },
  // the textures of the tiled way, sent once per frame on the first program that asks for them
  tex() {
    const T = this.gt, GN = this.GN; if (!T) return;
    const mk = (w, h, f, fmt, ty) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, fmt, ty, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    if (!T.tg) { gl.activeTexture(gl.TEXTURE7); T.tg = mk(GN, GN, gl.R32UI, gl.RED_INTEGER, gl.UNSIGNED_INT); T.tl = mk(BEAM_W + 3, BEAM_MAX, gl.RGBA32F, gl.RGBA, gl.FLOAT); gl.activeTexture(gl.TEXTURE8); T.ih = 0; }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, T.tg); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GN, GN, gl.RED_INTEGER, gl.UNSIGNED_INT, T.hd);
    const rows = Math.max(1, Math.ceil(T.tot / 1024));
    gl.activeTexture(gl.TEXTURE8); if (!T.ti || T.ih < rows) { if (T.ti) gl.deleteTexture(T.ti); T.ih = Math.max(rows, 8); T.ti = mk(1024, T.ih, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE); }
    gl.bindTexture(gl.TEXTURE_2D, T.ti); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, rows, gl.RED_INTEGER, gl.UNSIGNED_BYTE, T.idx.subarray(0, rows * 1024));
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.tl); if (T.k) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BEAM_W, T.k, gl.RGBA, gl.FLOAT, T.L.subarray(0, T.k * BEAM_W * 4));
    if (Shade.n) gl.texSubImage2D(gl.TEXTURE_2D, 0, BEAM_W, 0, 3, Shade.n, gl.RGBA, gl.FLOAT, Shade.B.subarray(0, Shade.n * SHADE_Q));   // the boxes of the bodies, three texels each, beside the lights
    gl.activeTexture(gl.TEXTURE0); T.up = false;
  },
  // after the views of the walk: the menus, the catalog and the start screen draw without these lights
  end() { this.live = false; Shade.end(); },
  // the uniforms of a program that shares the main fragment shader (Render.uni)
  bind(u) {
    if (!u.uVL) return; const n = this.live ? this.n : 0, T = this.gt, has = this.live && T && (T.k > 0 || Shade.n > 0), on = this.tiled && has && T.k > 0;   // no lights: no lookup of the tiles at all
    if (u.uCl) {
      if (has && T.up) this.tex();
      gl.uniform1i(u.uClG, 7); gl.uniform1i(u.uClI, 8); gl.uniform1i(u.uClL, 4);
      if (!on) { this.dummy(); gl.uniform4f(u.uCl, 0, 0, 0, 0); }
      if (has) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.tl); gl.activeTexture(gl.TEXTURE0); }   // the lights with their bodies, and the boxes: read by the list too
      if (on) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, T.tg); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, T.ti); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(u.uCl, T.gx, T.gz, 1 / this.TS, this.GN); }
    }
    if (u.uXO) gl.uniform4fv(u.uXO, has ? Shade.X : Shade.X0);   // the bodies in the way of the flame and of a saucer's beam
    gl.uniform1i(u.uVN, on ? 0 : n); if (n && !on) { gl.uniform4fv(u.uVL, this.L); gl.uniform4fv(u.uVD, this.D); gl.uniform4fv(u.uVC, this.C); gl.uniform4fv(u.uVS, this.S); }
  },
  // the samplers of the tiled way must point at textures of their own kind even while it is off (an integer sampler on a float texture
  // fails the draw on some drivers)
  dummy() {
    let d = this.dm;
    if (!d) { const mk = (f, fmt, ty, a) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, 1, 1, 0, fmt, ty, a); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
      gl.activeTexture(gl.TEXTURE7); d = this.dm = [mk(gl.R32UI, gl.RED_INTEGER, gl.UNSIGNED_INT, new Uint32Array(1)), mk(gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, new Uint8Array(1)), mk(gl.RGBA32F, gl.RGBA, gl.FLOAT, new Float32Array(4))]; }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, d[0]); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, d[1]); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, d[2]); gl.activeTexture(gl.TEXTURE0);
  },
};
