// ---------- Flare: lights as the eye sees them (runway and approach lights, PAPI, beacons, strobes, navigation lights, far lamps) ----------
// One shared system with Beam (57_beam.js: the light that falls on surfaces). A flare is a point of light drawn after the scene, added on top
// (the depth test still hides it behind a wall): at least one pixel of the picture, so a lamp is seen from far away at night, with a soft
// halo when it is close. Its brightness fades by day to `day` (0 — only at night, 1 — as bright by day).
// Any system adds its flares every frame, either straight from its draw with Flare.add, or through a producer: Flare.on(key, fn), fn(F, cam, t)
// is called once per drawn view. A flare may shine one way only (dir + cone: the light is seen only from in front of it, like a car's tail light
// or a runway end light, red from the runway, green from the approach) and may blink (period, phase, the share of the period it is on).
// Flare.add(x, y, z, r, g, b, size, o): x, y, z in world cells; r, g, b 0..1 (more than 1 is brighter); size of the lamp in cells; o optional:
//   { dx, dy, dz, cone }  a unit direction it shines to and the half angle (radians) of its beam (cone 0 or missing: all round)
//   { per, ph, on }       blinking: period (s), phase (0..1), the share of the period it is lit (a strobe: per 1.2, on .06)
//   { day }               brightness by day (default .15: lamps are on by day too, only weak against the sky)
const FLARE_MAX = 6144;
const Flare = {
  a: new Float32Array(FLARE_MAX * 8), n: 0, prods: new Map(), P: null, vao: null, buf: null, t: 0, cam: null, night: 0,
  on(key, fn) { this.prods.set(key, fn); },
  off(key) { this.prods.delete(key); },
  add(x, y, z, r, g, b, size, o) {
    if (this.n >= FLARE_MAX || !(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) return;
    const c = this.cam; let k = 1, day = .15;
    if (o) {
      if (o.day != null) day = o.day;
      if (o.per) { const f = ((this.t / o.per + (o.ph || 0)) % 1 + 1) % 1; if (f >= (o.on || .5)) return; }
      if (o.cone) {   // seen from in front only: full inside the cone, fading over a fifth of it
        const ex = c.eye[0] - x, ey = c.eye[1] - y, ez = c.eye[2] - z, d = Math.hypot(ex, ey, ez) || 1, cs = (ex * o.dx + ey * o.dy + ez * o.dz) / d, a = Math.acos(Math.max(-1, Math.min(1, cs)));
        if (a >= o.cone * 1.2) return; if (a > o.cone) k = (o.cone * 1.2 - a) / (o.cone * .2);
      }
    }
    k *= day + (1 - day) * this.night; if (k < .02) return;
    const A = this.a, i = this.n++ * 8; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = size; A[i + 4] = r * k; A[i + 5] = g * k; A[i + 6] = b * k; A[i + 7] = 0;
  },
  prog() {
    if (this.P) return this.P;
    const P = this.P = compile(`#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform vec4 uPlanet; uniform vec3 uEye; uniform float uPx; out vec3 vC; out float vK;
${HZ_GLSL}void main(){
  if (hzHid(aP.xyz, uEye)) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; return; }   // a lamp behind the horizon: the globe hides it (19_horizon.js)
  vec3 w = aP.xyz; if (uPlanet.z > 0.) { float pd = max(0., length(w.xz - uPlanet.xy) - uPlanet.w); w.y -= pd*pd*uPlanet.z; }
  gl_Position = uVP*vec4(w, 1.); gl_Position.z -= .002*gl_Position.w;   // a lamp sits on its fixture: a hair closer, so its own housing does not hide it
  float core = aP.w*uPx/max(gl_Position.w, .05), s = max(core*3., 3.); gl_PointSize = min(s, 32.); vK = clamp(core, .4, s)/s; vC = aC.rgb*1.3;
  if (core < 1.) vC *= max(.7, sqrt(core));   // a far lamp is one bright pixel with a faint ring, a little dimmer the farther it is
}`, `#version 300 es
precision mediump float; in vec3 vC; in float vK; out vec4 o;
${GLOW_GLSL}
void main(){
  float d = length(gl_PointCoord - .5)*2.; if (d > 1.) discard;
  float a = d < vK ? 1. : .7*pow(1. - (d - vK)/(1. - vK + 1e-3), 1.5);
  a = floor(a*4. + .5)/4.;   // the halo in steps, as the rest of the picture
  o = vec4(emit(vC, 1. + (LUM_FLARE - 1.)*a*a)*a, 1.);   // the core is a light of its own (19_glow.js), the halo fades to plain
}`);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.a.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);
    return P;
  },
  // after the translucent pass of a view (blending is on, the depth mask off)
  draw(cam) {
    if (cam.ortho || cam.sh || !this.prods.size && !this.n) { this.n = 0; return; }
    this.cam = cam; this.t = performance.now() / 1000; this.night = Math.max(0, Math.min(1, 1 - Render.day));
    for (const fn of this.prods.values()) fn(this, cam, this.t);
    const n = this.n; this.n = 0; if (!n) return;
    const P = this.prog(), u = P.u, vh = Render.cur[3];   // the height of the view in pixels (no gl.getParameter: it would stall the pipeline every frame)
    gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform4f(u.uPlanet, cam.bx, cam.bz, cam.bk, cam.bw); gl.uniform3fv(u.uEye, cam.eye); Horizon.uni(u, cam); gl.uniform1f(u.uPx, cam.p[5] * vh / 2); Glow.uni(u, Render.day);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.a, 0, n * 8);
    gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, n); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(null); gl.useProgram(PM.p); Stats.draws++;
  },
};
