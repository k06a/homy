// ---------- the ride all around: every frame a whole sphere, for a 360° video ----------
// Contract. ?drive&pano (?drive&pano=<side of a face>, &size=<width>x<height>): the film page (98_film.js) shows no view of a camera but everything around
// the eye, unrolled into one picture (equirectangular: across it the longitude, up it the latitude), which is what players of 360° video take.
//   The world is updated once and drawn six times, one view of a quarter turn for each side of a cube round the eye (Pano.set). Every view goes through the
//   whole of the usual pipeline by itself: puddles, bloom, outlines, beams (Render.begin, Render.post), so nothing here knows how the world is drawn.
//   What an effect takes from the neighbouring pixels ends at the edge of a view, and the seams of the cube would show. So a view is wider by
//   PANO.rim of its side all round and the rim is thrown away (overscan, the usual cure in panoramic capture).
//   The eye is the one on the head (CINE_HELD.head): over the roof, at an even height, no cuts. The middle of the picture goes with the vehicle, late and
//   slowly (Pano.follow): a picture that turns by itself makes whoever wears it sick, one that never turns leaves the road behind after a bend.
// Tests: tools/pano.test.mjs.
const PANO = { w: 3840, h: 2160, face: 1080, rim: .06, f: 240, dead: .3, gain: .3, max: .12, acc: .06 };
const FS_PANO = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 vUV; uniform sampler2DArray uF; uniform float uN, uT; out vec4 o;   // uN: the side of a face in texels, uT: the tangent of half its angle
void main(){
  vec2 a = (vUV - .5)*vec2(6.283185307, 3.141592654); vec3 d = vec3(sin(a.x)*cos(a.y), sin(a.y), cos(a.x)*cos(a.y)), m = abs(d);
  vec2 q; int l;   // the side the ray meets and where: Pano.sides
  if (m.z >= m.x && m.z >= m.y) { l = d.z > 0. ? 0 : 1; q = vec2(d.z > 0. ? d.x : -d.x, d.y)/m.z; }
  else if (m.x >= m.y) { l = d.x > 0. ? 2 : 3; q = vec2(d.x > 0. ? -d.z : d.z, d.y)/m.x; }
  else { l = d.y > 0. ? 4 : 5; q = vec2(d.x, d.y > 0. ? -d.z : d.z)/m.y; }
  o = vec4(texelFetch(uF, ivec3(clamp((q/uT*.5 + .5)*uN, vec2(0.), vec2(uN - 1.)), l), 0).rgb, 1.);
}`;
const Pano = {
  on: false, yaw: 0, pitch: 0, vy: 0, w: 0, h: 0, cams: null, tex: null, fbo: null, n: 0, P: new Float32Array(16), G: new Array(9), prog: null,
  // the sides of the cube in the frame of the middle of the picture (x right, y up, z ahead): right, up, ahead of each. The shader knows the same table
  sides: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 1, 0, 0, 0, -1], [0, 0, -1, 0, 1, 0, 1, 0, 0], [0, 0, 1, 0, 1, 0, -1, 0, 0], [1, 0, 0, 0, 0, -1, 0, 1, 0], [1, 0, 0, 0, 0, 1, 0, -1, 0]],
  tan() { return 1 / (1 - 2 * PANO.rim); },   // of half the angle of a view: the quarter turn and its rim
  // the pixels a far cube of the land may cover: as fine as in the usual picture, whose focal length is PANO.f pixels, by the angle and not by the
  // pixel. A sphere has four times the pixels, and land made finer for them costs half the frames and is lost in the video
  err() { return Math.max(2, 2 * this.n / 2 / this.tan() / PANO.f); },
  start(face, w, h) {
    this.w = w || PANO.w; this.h = h || PANO.h; const n = face || PANO.face; Render.tgt = { w: n, h: n, px: n }; this.cams = this.sides.map(() => new EyeCam()); this.on = true; this.vy = 0;
    const u = Walk.ride; this.yaw = u && u.car ? u.car.yaw : Walk.p ? Walk.p.yaw : 0;
    canvas.width = this.w; canvas.height = this.h; const s = canvas.style; s.width = '100%'; s.height = '100%'; s.top = s.left = '0'; s.objectFit = 'contain';
  },
  stop() { this.on = false; Render.tgt = null; Render.rt.w = 0; },
  // the middle of the picture after dt seconds, the vehicle heading for `want`: nothing moves for a small angle (PANO.dead), past it the picture turns
  // after the vehicle, never quicker than PANO.max radians a second and gathering speed by PANO.acc
  follow(want, dt) {
    const d = _wrap(want - this.yaw), v = clamp(Math.sign(d) * Math.max(0, Math.abs(d) - PANO.dead) * PANO.gain, -PANO.max, PANO.max);
    this.vy += clamp(v - this.vy, -PANO.acc * dt, PANO.acc * dt); return this.yaw = _wrap(this.yaw + this.vy * dt);
  },
  // the camera of side k round eye e
  set(k, e, near, far) {
    const S = this.sides[k], G = this.G, P = this.P, s = Math.sin(this.yaw), c = Math.cos(this.yaw), t = this.tan(), cam = this.cams[k];
    // (right of the middle is -x of the world for the heading 0: the world is seen from inside)
    for (let i = 0; i < 3; i++) { const x = S[i * 3], y = S[i * 3 + 1], z = S[i * 3 + 2], q = i === 2 ? -1 : 1; G[i * 3] = q * (-c * x + s * z); G[i * 3 + 1] = q * y; G[i * 3 + 2] = q * (s * x + c * z); }
    P.fill(0); P[0] = P[5] = 1 / t; P[10] = (far + near) / (near - far); P[11] = -1; P[14] = 2 * far * near / (near - far);
    cam.near = near; cam.far = far; cam.of = Walk.cam; cam.set(P, e[0], e[1], e[2], G); cam.sx = cam.sy = 0; return cam;   // (sx: only of a frustum off its centre)
  },
  size(n) {
    if (this.n === n) return; if (this.tex) { gl.deleteTexture(this.tex); gl.deleteFramebuffer(this.fbo); } this.n = n;
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, n, n, 6);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.fbo = gl.createFramebuffer();
  },
  // all six sides, each finished and laid by: Walk.draw, in the place of its one view
  draw(cyc, scene) {
    const rt = Render.rt, n = rt.w, c = Render.cur; this.size(n); c[0] = c[1] = 0; c[2] = c[3] = n;
    for (let k = 0; k < 6; k++) {
      const cam = this.set(k, cyc.eye, cyc.near, cyc.far); Shadow.nv = 0;
      Render.begin(rt); gl.scissor(0, 0, n, n); gl.enable(gl.SCISSOR_TEST); Render.sky(cam); scene(cam); Render.post(rt);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo2); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbo); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, 0, k);
      gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
  },
  // the sphere unrolled on the canvas
  present() {
    if (!this.n) return; const u = (this.prog || (this.prog = compile(VS_VR, FS_PANO))).u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.prog.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
    gl.uniform1i(u.uF, 0); gl.uniform1f(u.uN, this.n); gl.uniform1f(u.uT, this.tan()); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  },
};
