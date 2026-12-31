// ---------- Shaft: light seen in the air (shafts of the sun, beams of lamps, the glow round a lantern, the mist of a morning) ----------
// Contract. Air holds dust and damp, so light that crosses it is seen from the side. Shaft.run(rt) makes one picture at half the size of the
// frame before the post pass: rgb the light the air sends to the eye, a how much of what is behind it comes through. FS_POST lays it over
// the frame (c·a + rgb). Everything is asked of the light that is already in the game, no lamp and no ray is put into the world for it:
//   the sun and the moon   the shadow maps (21_sun.js: the still maps and the movers' one) and the clouds over the point (19_wx.js);
//   lamps that stand still the light volume (35_light.js: G lamps, B glowing plants), walls and doors are in it already;
//   lamps that move        the list of Beam with the bodies in their way (19_shade.js): a car ahead cuts the beam.
// One pass over the ray for the first two: SHAFT.n steps, close together near the eye and wider far off, each pixel of a 4×4 square starting at a
// step of its own; one draw of boxes for the last, only where a beam is on the picture; then a 4×4 mean that keeps to one depth takes the 16
// starts together, so SHAFT.n steps look like 16·SHAFT.n.
// Built on: N. Vos, "Volumetric Light Effects in Killzone: Shadow Fall" (GPU Pro 5, 2014): half size, interleaved starts, a bilateral blur
// and upscale; C. Kulla and M. Fajardo, "Importance Sampling Techniques for Path Tracing in Participating Media" (EGSR 2012): steps at equal
// angles as seen from the lamp; Henyey and Greenstein 1941 for how much more air throws forward than back; B. Sun et al. 2005 (airlight).
const SHAFT = {
  n: 14, far: 640, k: 4,       // steps; how far the ray goes (cells); how much closer the steps are near the eye
  sun: 1.6, g: .7, side: .15, sky: .4,   // the strength of the sun's light in the air over `far`; how far forward it is thrown; the part thrown evenly; what of it is added before the sky
  dark: 4,                   // a ray mostly in shade is seen by an eye used to the shade: its light counts this much more
  lamp: .007, bio: .004,       // the glow of still lamps and of glowing plants, per cell of air
  beam: .035, core: 9, bg: .5, bn: 5, max: 48,   // moving lamps: strength, how wide the bright heart is (cells), forward share, steps, the most of them
  wet: [.3, .85, 1],           // under water: what of the light the water lets through by colour (how fast it dims is the water's own: Walk.under)
  mist: .0035, top: 16,        // the mist of a calm morning: its density over the water level, per cell, and the height it thins by
};
const _shF = v => (+v).toFixed(6);   // a number as GLSL takes it
const SHAFT_RAY = `
uniform highp sampler2D uDep; uniform vec4 uVw; uniform vec3 uVE, uVF, uVR, uVU; uniform vec2 uVZ, uWet;   // uWet: the eye is under water: its surface, its density; 0 in the air
const float SB[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float hg(float c, float g){ float k = 1. + g*g - 2.*g*c; return (1. - g*g)/(k*sqrt(k)); }
// the ray of a pixel of the half picture: its direction (unit) and how far it goes to what is seen there
vec3 shRay(ivec2 p, out float dist){
  vec2 q = (vec2(p*2) + .5 - uVw.xy)/uVw.zw*2. - 1.; vec3 d = uVF + q.x*uVR + q.y*uVU; float len = length(d);
  float z = texelFetch(uDep, p*2, 0).r; dist = z >= 1. ? 1e6 : uVZ.y/(z*2. - 1. + uVZ.x)*len; if (dist < 0.) dist = 1e6; d /= len;
  if (uWet.y > 0.) dist = min(dist, d.y > 1e-4 ? (uWet.x - uVE.y)/d.y : 1e5);   // the ray ends at the surface: what is over it is seen through it, not lit in the water
  return d; }
`;
const FS_SHAFT = () => `#version 300 es
precision highp float; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DArrayShadow;
${SHAFT_RAY}${WX_GLSL}${GLOW_GLSL}
uniform sampler2DArray uShT; uniform mat4 uShM[4]; uniform vec4 uShL; uniform float uShOn;
uniform sampler3D uLight; uniform vec3 uLSize, uLOrg; uniform vec2 uLWrap; uniform float uLMix;
uniform vec3 uSunL, uSunA, uAmb; uniform vec4 uMist; uniform float uDay;   // uMist: x density, y the level it lies on, z its height
out vec4 o;
float shMap(vec3 p){
  vec3 m = (uShM[3]*vec4(p, 1.)).xyz; if (max(abs(m.x), abs(m.y)) < .97 && m.z < 1. && m.z*.5 + .5 > textureLod(uShT, vec3(m.xy*.5 + .5, uShL.w), 0.).r) return 0.;
  for (int i = 0; i < 3; i++) { vec3 a = (uShM[i]*vec4(p, 1.)).xyz; if (max(abs(a.x), abs(a.y)) < .97 && a.z < 1.) return step(a.z*.5 + .5, textureLod(uShT, vec3(a.xy*.5 + .5, uShL[i]), 0.).r); }
  return 1.; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); float dist; vec3 d = shRay(p, dist); float D = min(dist, ${SHAFT.far.toFixed(1)}), th = (SB[(p.x & 3) + (p.y & 3)*4] + .5)/16.;
  float T = 1., lit = 0., way = 0., K = exp(${SHAFT.k.toFixed(1)}) - 1., ph = ${_shF(SHAFT.side)} + ${(1 - SHAFT.side).toFixed(3)}*hg(dot(d, uSunL), ${_shF(SHAFT.g)})*${((1 - SHAFT.g) ** 2 / (1 + SHAFT.g)).toFixed(4)};
  vec3 S = vec3(0.), sun = vec3(0.); float t0 = 0.;
  // (the steps of a short ray are even, of a long one closer together near the eye)
  float kk = ${SHAFT.k.toFixed(1)}*clamp(D/${SHAFT.far.toFixed(1)}, .02, 1.); K = exp(kk) - 1.;
  for (int i = 0; i < ${SHAFT.n}; i++) {
    float t1 = D*(exp(kk*float(i + 1)/${SHAFT.n}.) - 1.)/K, dt = t1 - t0, t = t0 + dt*th; t0 = t1; vec3 q = uVE + d*t;
    vec4 lg = vec4(1., 0., 0., 1.);
    if (uLMix > .5) { vec3 lp = q - uLOrg, e = min(lp, uLSize - lp); float in_ = clamp(min(e.x, min(e.y, e.z))/10., 0., 1.);
      if (in_ > 0.) lg = mix(lg, textureLod(uLight, vec3((lp.x + uLWrap.x)/uLSize.x, (lp.z + uLWrap.y)/uLSize.z, lp.y/uLSize.y), 0.), in_); }
    float wk = exp(-uWet.y*t), l = uShOn > .5 ? shMap(q)*wxLit(wxMap(q.xz - uVE.xz)).y : 0., ad = seen(uDay, lg.r), m = uMist.x*exp(-max(q.y - uMist.y, 0.)/uMist.z);
    lit += l*dt; sun += T*l*dt*wk; way += dt;
    S += T*dt*ad*wk*(vec3(1.,.72,.4)*lg.g*lg.g*${_shF(SHAFT.lamp)} + vec3(.3,.95,.8)*lg.b*${_shF(SHAFT.bio)});
    float a = exp(-m*dt); S += T*(1. - a)*(uAmb*(.25 + .75*lg.r)*.9 + uSunA*l*(.35 + 1.3*ph)); T *= a;
  }
  float sh = 1. - lit/max(way, .01);
  S += uSunA*(uWet.y > 0. ? vec3(${SHAFT.wet.map(_shF)}) : vec3(1.))*sun*(${(SHAFT.sun / SHAFT.far).toFixed(6)}*ph*(1. + ${_shF(SHAFT.dark)}*sh));
  o = vec4(S*(dist > 1e5 ? ${_shF(SHAFT.sky)} : 1.), T);   // (the sky is painted with the light of its air already)
}`;
const VS_SHAFT = () => `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform highp sampler2D uClL; flat out int vI;
void main(){
  int i = gl_InstanceID; vI = i; vec4 L = texelFetch(uClL, ivec2(0, i), 0), D = texelFetch(uClL, ivec2(1, i), 0), S = texelFetch(uClL, ivec2(3, i), 0); float e = length(S.xyz) + .5, R = L.w;
  vec3 c = aPos*2. - 1.;
  if (D.w < .1) { gl_Position = uVP*vec4(L.xyz + c*(R + e), 1.); return; }   // a point light: a box round its reach; a beam: a box along it
  vec3 X = normalize(abs(D.y) < .9 ? cross(D.xyz, vec3(0., 1., 0.)) : cross(D.xyz, vec3(1., 0., 0.))), Y = cross(D.xyz, X); float r = R*sqrt(max(0., 1. - D.w*D.w)) + e;
  vec3 w = L.xyz + D.xyz*(aPos.x*(R + e) - e) + (X*c.y + Y*c.z)*r; gl_Position = uVP*vec4(w, 1.);
}`;
const FS_SHAFTB = () => `#version 300 es
precision highp float; precision highp int;
${SHAFT_RAY}${GLOW_GLSL}
uniform highp sampler2D uClL; uniform float uDay; flat in int vI; out vec4 o;
${SHADE_GLSL}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); float dist; vec3 d = shRay(p, dist); float th = (SB[(p.x & 3) + (p.y & 3)*4] + .5)/16.;
  vec4 L = texelFetch(uClL, ivec2(0, vI), 0), D = texelFetch(uClL, ivec2(1, vI), 0), C = texelFetch(uClL, ivec2(2, vI), 0), S = texelFetch(uClL, ivec2(3, vI), 0), O0 = texelFetch(uClL, ivec2(4, vI), 0), O1 = texelFetch(uClL, ivec2(5, vI), 0);
  float sw = S.w; bool soft = sw > 3.5; int sm = int((soft ? sw - 4. : sw) + .5); vec3 r = vec3(0.);
  for (int j = 0; j < 2; j++) {
    vec3 P = L.xyz; if (sm == 1) P += j == 0 ? S.xyz : -S.xyz; else if (j == 1) break;
    // the part of the ray within the reach of the lamp and inside its cone
    vec3 v = uVE - P; float b = dot(v, d), h2 = dot(v, v) - b*b, R = L.w; if (h2 >= R*R) continue;
    float w = sqrt(R*R - h2), a0 = max(-b - w, 0.), a1 = min(-b + w, dist); if (a1 <= a0) continue;
    if (D.w > .1) {
      float cc = D.w*D.w, dd = dot(d, D.xyz), vd = dot(v, D.xyz), A = dd*dd - cc, B = dd*vd - cc*b, Q = vd*vd - cc*dot(v, v), E = B*B - A*Q;
      if (E <= 0.) continue;
      if (abs(A) > 1e-6) { E = sqrt(E); float x0 = (-B - E)/A, x1 = (-B + E)/A;
        if (A < 0.) { if (vd + .5*(x0 + x1)*dd < 0.) continue; a0 = max(a0, x1); a1 = min(a1, x0); }   // across the cone: in and out (A < 0: x1 comes first); the mirror of the cone behind the lamp is none
        else if (dd > 0.) a0 = max(a0, x1); else a1 = min(a1, x0); }   // along it: in through its side and on, or from inside out
      if (a1 <= a0) continue; }
    // steps at equal angles as seen from the lamp: the light of a point falls by the square of the distance, and the angle takes that in
    float H = sqrt(h2 + ${(SHAFT.core * SHAFT.core).toFixed(1)}), t0 = atan((a0 + b)/H), t1 = atan((a1 + b)/H), s = 0.;
    for (int i = 0; i < ${SHAFT.bn}; i++) {
      float t = H*tan(mix(t0, t1, (float(i) + th)/${SHAFT.bn}.)) - b; vec3 q = uVE + d*t, l = P - q; float m = length(l); vec3 n = l/max(m, .01); float k = 1. - m/R; if (k <= 0.) continue;
      float a = D.w < -1.5 ? 1. : clamp((dot(-n, D.xyz) - D.w)/max(1. - D.w, .001)*3., 0., 1.); if (a <= 0. || shade(O0, O1, q, n, l) <= 0.) continue;
      s += k*k*a*exp(-uWet.y*t)*(.45 + .55*hg(dot(n, d), ${_shF(SHAFT.bg)})); }
    r += C.rgb*(s/${SHAFT.bn}.*(t1 - t0)/H*${(SHAFT.core * SHAFT.core).toFixed(1)});
  }
  o = vec4(r*${_shF(SHAFT.beam)}*seen(uDay, C.w), 0.);
}`;
const FS_SHAFTM = `#version 300 es
precision highp float;
uniform highp sampler2D uDep; uniform sampler2D uT; uniform vec2 uVZ; out vec4 o;
float sz(ivec2 p){ return 1./max(uVZ.y/(texelFetch(uDep, p*2, 0).r*2. - 1. + uVZ.x), .01); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), hi = textureSize(uT, 0) - 1; float z = sz(p); vec4 s = vec4(0.); float w = 0.;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { ivec2 q = clamp(p + ivec2(x, y), ivec2(0), hi); float k = max(1e-4, 1. - 8.*abs(sz(q) - z)/max(z, .0004)); s += texelFetch(uT, q, 0)*k; w += k; }
  o = s/w; }`;
const Shaft = {
  on: true, live: 0, nb: 0, uw: [0, 0], ug: 0, wl: 0, P: null, w: 0, h: 0, t: [null, null], f: [null, null], mist: 0, white: null,
  // how much mist lies in the valleys: it gathers before the sunrise and the sun takes it away; none in wind and rain
  damp() { if (Sky.t == null) return 0; const t = Sky.t, s = sstep(CYC_S - 150, CYC_S - 20, t) + (t < DAY_S ? 1 - sstep(40, 190, t) : 0); return clamp(s, 0, 1) * (1 - Math.min(1, Wx.r * 2)) * (1 - .6 * Math.min(1, Wx.s + Wx.c * .5)); },
  size(rt) {
    const w = rt.w + 1 >> 1, h = rt.h + 1 >> 1; if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    for (let i = 0; i < 2; i++) {
      if (this.t[i]) { gl.deleteTexture(this.t[i]); gl.deleteFramebuffer(this.f[i]); }
      const t = this.t[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      const f = this.f[i] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    }
    Mem.setTex('shaft', w * h * 16);
  },
  progs() { return this.P || (this.P = { a: compile(VS_FS, FS_SHAFT()), b: compile(VS_SHAFT(), FS_SHAFTB()), m: compile(VS_FS, FS_SHAFTM) }); },
  ray(u, v) { gl.uniform1i(u.uDep, 1); gl.uniform4fv(u.uVw, v.rect); gl.uniform3fv(u.uVE, v.e); gl.uniform3fv(u.uVF, v.f); gl.uniform3fv(u.uVR, v.r); gl.uniform3fv(u.uVU, v.u); gl.uniform2fv(u.uVZ, v.z); gl.uniform2fv(u.uWet, this.uw); },
  // is there air to light: a walk with its views, not the old lighting, not under the ground or a map from above
  can() { return this.on && Shadow.nv > 0 && Glow.ok && !Sky.classic && !this.ug && !Render.ortho; },
  fog() { return this.uw[1] ? 0 : SHAFT.mist * this.damp(); },
  // the light in the air of every view of this frame (Shadow.views), before the post pass. False: nothing to lay over the picture
  run(rt) {
    this.live = 0; const n = Shadow.nv; if (!this.can()) return 0;
    this.size(rt); const P = this.progs(), T = Beam.gt, nb = this.nb || 0;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.dep); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f[0]);
    const box = r => { const x = r[0] >> 1, y = r[1] >> 1, w = (r[0] + r[2] + 1 >> 1) - x, h = (r[1] + r[3] + 1 >> 1) - y; gl.viewport(0, 0, this.w, this.h); gl.scissor(x, y, w, h); };
    for (let i = 0; i < n; i++) {
      const v = Shadow.views[i]; box(v.rect); gl.bindVertexArray(null);
      { const u = P.a.u; gl.useProgram(P.a.p); this.ray(u, v); Wx.live = this.wl; Wx.bind(u, { eye: v.e }); Wx.live = 0; Glow.uni(u, Render.day); LightTex.bind(Walk.w, Walk.w ? 1 : 0, u);
        const ok = Shadow.bind(u, true); gl.uniform1f(u.uShOn, ok ? 1 : 0); gl.uniformMatrix4fv(u.uShM, false, Shadow.M); gl.uniform3fv(u.uSunL, Sky.L); gl.uniform3fv(u.uSunA, Sky.dc); gl.uniform3fv(u.uAmb, Sky.amb); gl.uniform1f(u.uDay, Render.day);
        gl.uniform4f(u.uMist, this.fog(), WL0, SHAFT.top, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (nb && T && T.tl) { const u = P.b.u; gl.useProgram(P.b.p); this.ray(u, v); Glow.uni(u, Render.day); gl.uniform1f(u.uDay, Render.day); gl.uniformMatrix4fv(u.uVP, false, v.vp); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.tl); gl.uniform1i(u.uClL, 4);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.bindVertexArray(this.box()); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, Math.min(nb, SHAFT.max)); gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(null); }
    }
    gl.useProgram(P.m.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t[0]); gl.uniform1i(P.m.u.uT, 0); gl.uniform1i(P.m.u.uDep, 1);
    for (let i = 0; i < n; i++) { const v = Shadow.views[i]; box(v.rect); gl.uniform2fv(P.m.u.uVZ, v.z); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.SCISSOR_TEST); return this.live = 1;
  },
  // what the frame knows only while the walk draws: how many lamps move, the share of the weather, the eye under water or under the ground
  // (Walk.draw, after Beam.frame; all of it is put back before the post pass)
  take() { this.nb = Beam.k; this.wl = Wx.live; const w = Render.uw; this.uw[0] = w ? w[0] : 0; this.uw[1] = w ? w[1] : 0; this.ug = Render.ug ? 1 : 0; },
  box() {
    if (this.va) return this.va; const va = this.va = gl.createVertexArray(); gl.bindVertexArray(va); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 3,6,2, 3,7,6, 0,4,7, 0,7,3, 1,2,6, 1,6,5]), gl.STATIC_DRAW); return va;
  },
  tex() { return this.live ? this.t[1] : Glare.blk(); },
};
