// ---------- motes: the smallest living things of the world, drawn as a few cubes each ----------
// Fireflies, bats, insects over the flowers, chicks in a nest are too small and too many to be items with models of their own:
// the systems that place them (72_night.js, 72_bloom.js, 72_nest.js) put boxes here every frame, and they are drawn in one
// call with the shader of the world (lit like everything else; the glow material shines by itself at night). A box is a position
// in cells, a size in cells (1/16 of a cell is the finest step) and a colour; nothing is kept from one frame to the next.
const MOTE = { max: 1600 };
const Mote = {
  n: 0, mesh: null, buf: null, i16: null, u8: null, up: -1, fr: 0, ox: 0, oy: 0, oz: 0, M: new Float32Array([1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1]),
  // a new frame: the boxes of the last one are forgotten; (x, y, z) — near the eye, the origin of this frame's numbers
  begin(x, y, z) { this.n = 0; this.fr++; this.ox = Math.floor(x); this.oy = Math.floor(y); this.oz = Math.floor(z); },
  // a box from (x, y, z) of w × h × d cells; r, g, b 0…255; m — the material (MAT), 15 glows
  box(x, y, z, w, h, d, r, g, b, m) {
    if (this.n >= MOTE.max) return; if (!this.buf) this.alloc();
    const F = Crash.faces(), i16 = this.i16, u8 = this.u8, X = Math.round((x - this.ox) * 16), Y = Math.round((y - this.oy) * 16), Z = Math.round((z - this.oz) * 16);
    if (Math.abs(X) > 32000 || Math.abs(Y) > 32000 || Math.abs(Z) > 32000) return;
    const W = Math.max(1, Math.round(w * 16)), H = Math.max(1, Math.round(h * 16)), D = Math.max(1, Math.round(d * 16)); let v = this.n * 24;
    for (let f = 0; f < 24; f++, v++) {
      const s = v * 8, q = v * 16, e = f * 3;
      i16[s] = X + F[e] * W; i16[s + 1] = Y + F[e + 1] * H; i16[s + 2] = Z + F[e + 2] * D; i16[s + 3] = 0;
      u8[q + 8] = r; u8[q + 9] = g; u8[q + 10] = b; u8[q + 11] = 255; u8[q + 12] = f >> 2; u8[q + 13] = m || 0; u8[q + 14] = 255; u8[q + 15] = 0;
    }
    this.n++;
  },
  // a cube of side s centred on (x, y, z)
  dot(x, y, z, s, r, g, b, m) { this.box(x - s / 2, y - s / 2, z - s / 2, s, s, s, r, g, b, m); },
  alloc() { this.buf = new ArrayBuffer(MOTE.max * 24 * 16); this.i16 = new Int16Array(this.buf); this.u8 = new Uint8Array(this.buf); },
  // with the other moving things of a view (the camera of the walk, a screen's camera, the eyes of a headset); uploaded once a frame
  draw(cam) {
    if (!this.n || cam.sh) return;
    if (!this.mesh) this.mesh = new Mesh();
    if (this.up !== this.fr) { this.up = this.fr; this.mesh.upload(new Uint8Array(this.buf, 0, this.n * 24 * 16), this.n * 6); }
    const M = this.M; M[12] = this.ox; M[13] = this.oy; M[14] = this.oz;
    gl.uniformMatrix4fv(PM.u.uModel, false, M); gl.uniform1f(PM.u.uLit, 1); this.mesh.draw(0, this.n * 6);
  },
};
