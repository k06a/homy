// ---------- motes: the smallest living things of the world, drawn as a few cubes each ----------
// Fireflies, bats, insects over the flowers, chicks in a nest are too small and too many to be items with models of their own:
// the systems that place them (72_night.js, 72_bloom.js, 72_nest.js) put boxes here every frame, and they are drawn in one
// call with the shader of the world (lit like everything else; the glow material shines by itself at night). A box is a position
// in cells, a size in cells (1/16 of a cell is the finest step) and a colour; nothing is kept from one frame to the next.
// Motes(k, max) makes such a set of boxes with a step of 1/k cell (reaching 32000/k cells from its origin), at most max boxes: the motes
// themselves (1/16), the contrails high up (1/4, 77_airway.js), the far look of an airliner (a set of its own, drawn with a matrix).
// part: a set kept from frame to frame and cut back now and then (cut): it takes its whole size on the graphics card once, and only
// the boxes from the cut on are uploaded again.
const Motes = (k, max, part) => ({
  k, max, part, dl: 0, n: 0, mesh: null, buf: null, i16: null, u8: null, up: -1, fr: 0, ox: 0, oy: 0, oz: 0, M: new Float32Array([1 / k, 0, 0, 0, 0, 1 / k, 0, 0, 0, 0, 1 / k, 0, 0, 0, 0, 1]),
  // a new frame: the boxes of the last one are forgotten; (x, y, z) — near the eye, the origin of this frame's numbers
  begin(x, y, z) { this.n = this.dl = 0; this.fr++; this.ox = Math.floor(x); this.oy = Math.floor(y); this.oz = Math.floor(z); },
  // a box from (x, y, z) of w × h × d cells; r, g, b 0…255; m — the material (MAT), 15 glows
  box(x, y, z, w, h, d, r, g, b, m) {
    if (this.n >= this.max) return; if (!this.buf) this.alloc();
    const F = Crash.faces(), i16 = this.i16, u8 = this.u8, k = this.k, X = Math.round((x - this.ox) * k), Y = Math.round((y - this.oy) * k), Z = Math.round((z - this.oz) * k);
    if (Math.abs(X) > 32000 || Math.abs(Y) > 32000 || Math.abs(Z) > 32000) return;
    const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), D = Math.max(1, Math.round(d * k)); let v = this.n * 24;
    for (let f = 0; f < 24; f++, v++) {
      const s = v * 8, q = v * 16, e = f * 3;
      i16[s] = X + F[e] * W; i16[s + 1] = Y + F[e + 1] * H; i16[s + 2] = Z + F[e + 2] * D; i16[s + 3] = 0;
      u8[q + 8] = r; u8[q + 9] = g; u8[q + 10] = b; u8[q + 11] = 255; u8[q + 12] = f >> 2; u8[q + 13] = m || 0; u8[q + 14] = 255; u8[q + 15] = 0;
    }
    this.n++;
  },
  // a box turned about the vertical: its middle at (x, z), its bottom at y; w across, h high, d along the way it heads (cs, sn: the cosine
  // and the sine of its yaw). The light of the world is worked out per face of a cube: every side takes the face nearest to where it looks
  obox(x, y, z, w, h, d, cs, sn, r, g, b, m) {
    if (this.n >= this.max) return; if (!this.buf) this.alloc();
    const F = Crash.faces(), i16 = this.i16, u8 = this.u8, k = this.k, X = (x - this.ox) * k, Y = Math.round((y - this.oy) * k), Z = (z - this.oz) * k;
    if (Math.abs(X) > 32000 || Math.abs(Y) > 32000 || Math.abs(Z) > 32000) return;
    const W = Math.max(1, w * k), H = Math.max(1, Math.round(h * k)), D = Math.max(1, d * k), ax = (a, c) => Math.abs(a) >= Math.abs(c) ? (a > 0 ? 0 : 1) : c > 0 ? 4 : 5;
    const N = this._on || (this._on = [0, 1, 2, 3, 4, 5]); N[0] = ax(cs, -sn); N[1] = ax(-cs, sn); N[4] = ax(sn, cs); N[5] = ax(-sn, -cs); let v = this.n * 24;
    for (let f = 0; f < 24; f++, v++) {
      const s = v * 8, q = v * 16, e = f * 3, lx = (F[e] - .5) * W, lz = (F[e + 2] - .5) * D;
      i16[s] = Math.round(X + lx * cs + lz * sn); i16[s + 1] = Y + F[e + 1] * H; i16[s + 2] = Math.round(Z - lx * sn + lz * cs); i16[s + 3] = 0;
      u8[q + 8] = r; u8[q + 9] = g; u8[q + 10] = b; u8[q + 11] = 255; u8[q + 12] = N[f >> 2]; u8[q + 13] = m || 0; u8[q + 14] = 255; u8[q + 15] = 0;
    }
    this.n++;
  },
  // the boxes from i on are forgotten; the earlier ones stay (part), with the origin they were put with
  cut(i) { this.n = Math.min(this.n, i); this.dl = Math.min(this.dl, this.n); this.fr++; },
  // a cube of side s centred on (x, y, z)
  dot(x, y, z, s, r, g, b, m) { this.box(x - s / 2, y - s / 2, z - s / 2, s, s, s, r, g, b, m); },
  alloc() { this.buf = new ArrayBuffer(this.max * 24 * 16); this.i16 = new Int16Array(this.buf); this.u8 = new Uint8Array(this.buf); },
  // with the other moving things of a view (the camera of the walk, a screen's camera, the eyes of a headset); uploaded once a frame
  // (M: a matrix of its own, from the numbers of the boxes to the world; a set filled once and drawn at many places)
  draw(cam, M) {
    if (!this.n || cam.sh) return;
    if (!this.mesh) this.mesh = new Mesh();
    if (this.up !== this.fr) {
      this.up = this.fr; const B = this.mesh, b = 24 * 16;
      if (!this.part) B.upload(new Uint8Array(this.buf, 0, this.n * b), this.n * 6);
      else { if (!B.nq) B.upload(new Uint8Array(this.buf), this.max * 6); else if (this.n > this.dl) B.sub(this.dl * b, new Uint8Array(this.buf, this.dl * b, (this.n - this.dl) * b)); this.dl = this.n; }
    }
    if (!M) { M = this.M; M[12] = this.ox; M[13] = this.oy; M[14] = this.oz; }
    gl.uniformMatrix4fv(PM.u.uModel, false, M); gl.uniform1f(PM.u.uLit, 1); this.mesh.draw(0, this.n * 6);
  },
});
const Mote = Motes(16, 1600);
