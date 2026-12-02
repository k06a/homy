// ---------- moving lights that fall on the world: headlights, brake and reversing lamps, beacons, head torches, landing lights ----------
// The light volume (35_light.js) is made in portions around the player and knows only what stands still: street lamps, windows,
// glowing plants. Whatever moves and shines is gathered here every frame instead and handed to the main shader (FS_MAIN, 20_gl.js) as
// a short list: a point light, or a spot light with a cone (a headlight, a torch). Each lights the faces within its reach in whole bands,
// as the rest of the light of this world does, brighter on the faces turned to it.
// Lights are not stopped by walls (no shadow maps for them). So a light that stands under the open sky lights only what is under the
// open sky too (the A channel of the light volume: no roof above), and a beam from the street never fills a room through its wall;
// a light under a roof (a tunnel, a car park) lights everything in its reach.
// Producers: any system calls Beam.add(...) while the list is built (from a producer registered with Beam.on), every frame.
// Of everything offered only the N that matter most for this view are kept (16 on a computer, 8 on a phone or a tablet): those
// in view first, then by priority, then the near and the far reaching ones. Costs: one short loop per pixel of the lit surfaces.
const BEAM_N = 16, BEAM_MAX = 256, BEAM_Q = 17;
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
    const N = Math.min(BEAM_N, Mem.mob ? 8 : BEAM_N), k = this.k, ix = this.ix, s = this.s;
    for (let i = 0; i < k; i++) ix[i] = i;
    // the best N first (a partial selection: N passes at most over a short list)
    const n = Math.min(N, k);
    for (let i = 0; i < n; i++) { let b = i; for (let j = i + 1; j < k; j++) if (s[ix[j]] > s[ix[b]]) b = j; const t = ix[i]; ix[i] = ix[b]; ix[b] = t; }
    const q = this.q, L = this.L, D = this.D, C = this.C, S = this.S;
    for (let i = 0; i < n; i++) { const o = ix[i] * BEAM_Q, j = i * 4; S[j] = q[o + 13]; S[j + 1] = q[o + 14]; S[j + 2] = q[o + 15]; S[j + 3] = q[o + 16]; L[j] = q[o]; L[j + 1] = q[o + 1]; L[j + 2] = q[o + 2]; L[j + 3] = q[o + 3]; D[j] = q[o + 4]; D[j + 1] = q[o + 5]; D[j + 2] = q[o + 6]; D[j + 3] = q[o + 7]; C[j] = q[o + 8]; C[j + 1] = q[o + 9]; C[j + 2] = q[o + 10]; C[j + 3] = q[o + 11]; }
    this.n = n; this.cam = null; this.last = -1;
  },
  // after the views of the walk: the menus, the catalog and the start screen draw without these lights
  end() { this.live = false; },
  // the uniforms of a program that shares the main fragment shader (Render.uni)
  bind(u) { if (!u.uVL) return; const n = this.live ? this.n : 0; gl.uniform1i(u.uVN, n); if (n) { gl.uniform4fv(u.uVL, this.L); gl.uniform4fv(u.uVD, this.D); gl.uniform4fv(u.uVC, this.C); gl.uniform4fv(u.uVS, this.S); } },
};
