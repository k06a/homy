// ---------- puddles: rain that stands on hard ground, and what is mirrored in it ----------
// Contract. A puddle is a look of the ground, never water of the world: no cell is made, nobody swims, nothing is saved (docs/ARCHITECTURE.md: rain puts
// no water into the world). Where it is follows from the place alone: Puddle.at(x, z, wet) says how deep the wet lies there, 0..1, the same number the
// shader paints (PUD_GLSL is its twin, on whole-number hashes, so that both agree to the texel), and it grows and dries with the rain over the place.
//   On hard level ground only (PUD.on: the stuff of roads, sidewalks, squares) and only under the open sky.
//   Two parts of the picture. FS_MAIN (20_gl.js) darkens wet ground and marks it: a finished opaque texel has the alpha 1, one of wet ground 1 + how much
//   it mirrors (the picture is a float target). Then Puddle.run, between the scene and the bloom, goes over the marked texels: it follows the ray
//   mirrored at the water through the depth of the picture (screen space reflections: McGuire and Mara, "Efficient GPU Screen-Space Ray Tracing",
//   JCGT 2014, here marched in the world with growing steps) and lays what it meets over the ground by Fresnel's law (Schlick 1994). So lamps, neon
//   and tail lights stand in the puddles, and what is over white there blooms as it does above. A ray that leaves the picture sees the haze of the sky.
//   Drops: rings run out from points of a grid, each at its own time, and bend the mirror (Tatarchuk, "Artist-Directable Real-Time Rain Rendering", SIGGRAPH 2006).
//   Ground that is wet and holds no puddle mirrors a little and roughly: the long streaks under lamps on a wet road.
const PUD = {
  on: [3, 5, 6, 12],             // MAT tile (sidewalks), stone, concrete (asphalt), dirt
  s1: 23, s2: 7.3, w2: .3,       // the sizes of the noise a puddle is cut from (cells) and the weight of the finer one
  th: [.98, .6], soft: .05,     // the level of the noise a puddle begins at: dry, in full rain; the width of its edge
  sheen: .2, rough: .16,         // what wet ground without a puddle mirrors, and how much each texel of it leans
  spray: 110,                    // how near the camera (cells) wheels are seen to throw water
  far: [170, 300],               // where puddles fade out (cells from the eye): farther a puddle is under a pixel
  f0: .1, dark: .5,              // the share mirrored looking straight down (more than water's .02: a stylised picture), how much of its colour ground under water keeps
  steps: 44, t0: .5, grow: 1.155,
};
const PUD_GLSL = (() => { const f = v => v.toFixed(4), P = PUD; return `
float pudH(ivec2 p){ uint h = uint(p.x)*374761393u + uint(p.y)*668265263u; h = (h ^ (h >> 13u))*1274126177u; h ^= h >> 16u; return float(h & 65535u)/65535.; }
float pudN(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); ivec2 q = ivec2(i);
  return mix(mix(pudH(q), pudH(q + ivec2(1,0)), f.x), mix(pudH(q + ivec2(0,1)), pudH(q + ivec2(1,1)), f.x), f.y); }
float pudAt(vec2 p, float wet){ if (wet < .02) return 0.; p = (floor(p*4.) + .5)*.25;
  float n = pudN(p/${f(P.s1)})*${f(1 - P.w2)} + pudN(p/${f(P.s2)} + 17.)*${f(P.w2)}, th = mix(${f(P.th[0])}, ${f(P.th[1])}, min(wet, 1.)); return smoothstep(th, th + ${f(P.soft)}, n); }
`; })();
const FS_MIRROR = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uTex; uniform highp sampler2D uDep; uniform mat4 uVP; uniform vec3 uE, uF, uR, uU, uSky; uniform vec4 uCur; uniform vec2 uNF; uniform float uTime, uRain;
${PUD_GLSL}
layout(location=0) out vec4 o;
float Z(ivec2 p){ float d = texelFetch(uDep, p, 0).r; return uNF.x*uNF.y/(uNF.y - d*(uNF.y - uNF.x)); }
// the slope of the rings of the drops at p: one drop to a square of a grid, each square in its own time
vec2 rings(vec2 p, float s, float k){ vec2 c = floor(p/s), a = vec2(0.);
  float ph = pudH(ivec2(c) + int(k)*57), t = uTime*.9 + ph*9., n = floor(t); t -= n; ivec2 q = ivec2(c) + ivec2(int(n)*7, int(n)*13 + int(k)*31);
  vec2 d = p - (c + .25 + .5*vec2(pudH(q), pudH(q + 91)))*s; float l = length(d), w = l - t*s*.55; return l > .01 && pudH(q + 33) < uRain ? d/l*sin(clamp(w*9., -3.1416, 3.1416))*(1. - t)*(1. - smoothstep(.0, .35, abs(w))) : a; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 b = texelFetch(uTex, p, 0); if (b.a <= 1.004) discard;
  float k = b.a - 1.; vec2 nd = (gl_FragCoord.xy - uCur.xy)/uCur.zw*2. - 1.; vec3 dir = uF + nd.x*uR + nd.y*uU; float z = Z(p);
  vec3 P = uE + dir*z, V = normalize(dir); vec2 g = floor(P.xz*4.), m = (g + .5)*.25;
  float still = smoothstep(${(PUD.sheen + .05).toFixed(3)}, .7, k);
  vec2 lean = (vec2(pudH(ivec2(g)), pudH(ivec2(g) + 411)) - .5)*${PUD.rough.toFixed(3)}*(1. - still) + (rings(m, 3.1, 1.) + rings(m + 1.7, 4.3, 2.))*.16*still;
  vec3 N = normalize(vec3(lean.x, 1., lean.y)), R = reflect(V, N); R.y = max(R.y, .012); R = normalize(R);
  float t = ${PUD.t0.toFixed(2)}, t0 = 0.; vec3 c = uSky; float got = 0.;
  for (int i = 0; i < ${PUD.steps}; i++) {
    vec4 q = uVP*vec4(P + R*t, 1.); if (q.w < uNF.x) break; vec2 s = q.xy/q.w; if (max(abs(s.x), abs(s.y)) > 1.) break;
    ivec2 e = ivec2(uCur.xy + (s*.5 + .5)*uCur.zw); float zs = Z(e), dz = q.w - zs;
    if (dz > 0. && zs < uNF.y*.98) {
      float th = (t - t0)*1.5 + 1.2; if (dz < th) {
        float a = t0, h = t; for (int j = 0; j < 5; j++) { float x = (a + h)*.5; vec4 y = uVP*vec4(P + R*x, 1.); ivec2 r = ivec2(uCur.xy + (y.xy/y.w*.5 + .5)*uCur.zw); if (y.w > Z(r)) { h = x; e = r; } else a = x; }
        vec2 u = (vec2(e) - uCur.xy)/uCur.zw; got = smoothstep(0., .06, min(min(u.x, 1. - u.x), 1. - u.y)); c = mix(uSky, texelFetch(uTex, e, 0).rgb, got); break; }
    }
    // the sky itself is in the picture: the ray that goes on above everything sees it there
    if (zs >= uNF.y*.98 && i == ${PUD.steps - 1}) c = texelFetch(uTex, e, 0).rgb;
    if (zs >= uNF.y*.98) c = mix(c, texelFetch(uTex, e, 0).rgb, .5);
    t0 = t; t *= ${PUD.grow.toFixed(3)};
  }
  float fr = ${PUD.f0.toFixed(3)} + ${(1 - PUD.f0).toFixed(3)}*pow(1. - max(dot(-V, N), 0.), 5.);
  o = vec4(mix(b.rgb, c, clamp(fr*1.25, 0., .92)*k), 1.);
}`;
const Puddle = {
  P: null, f: null, t: null, m: null, w: 0, h: 0, col: null, rain: 0,
  h2(x, z) { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return (h & 65535) / 65535; },
  n(x, z) {
    const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    return lerp(lerp(this.h2(i, j), this.h2(i + 1, j), a), lerp(this.h2(i, j + 1), this.h2(i + 1, j + 1), a), b);
  },
  // how much of a puddle stands at (x, z) in rain `wet` (0..1), whatever the ground is made of: the asker looks at that (hard)
  at(x, z, wet) {
    if (wet < .02) return 0; const P = PUD; x = (Math.floor(x * 4) + .5) * .25; z = (Math.floor(z * 4) + .5) * .25;
    const n = this.n(x / P.s1, z / P.s1) * (1 - P.w2) + this.n(x / P.s2 + 17, z / P.s2 + 17) * P.w2, th = lerp(P.th[0], P.th[1], Math.min(wet, 1)), k = clamp((n - th) / P.soft, 0, 1); return k * k * (3 - 2 * k);
  },
  hard(m) { return PUD.on.includes(m); },
  // wheels throw the water of a puddle aside: every vehicle on the ground near the camera, by its speed (the drops of 24_splash.js)
  tick(dt) {
    const w = Walk.w, e = Walk.cam && Walk.cam.eye; if (!w || !e || !Wx.on || Wx.r < .1) return;
    for (const c of Town.cars) {
      const v = Math.abs(c.v || 0); if (v < 9 || c.hid || Veh.ship(c) || Math.abs(c.x - e[0]) > PUD.spray || Math.abs(c.z - e[2]) > PUD.spray) continue;
      for (const u of c.units) {
        const s = Math.sin(u.yaw), k = Math.cos(u.yaw), a = (u.len || 16) * .32, b = (u.wid || 8) * .44, ids = Splash.ids(w);
        for (let i = 0; i < 4; i++) {
          const A = i & 1 ? a : -a, B = i & 2 ? b : -b, x = u.x + s * A - k * B, z = u.z + k * A + s * B; if (Math.random() > dt * v * .7 || this.at(x, z, Wx.r) < .5 || !this.hard(Ground.stuff(x, z, u.y))) continue;
          const o = Math.sign(B), f = Math.min(1.5, v / 40); for (let j = 0; j < 3; j++) { const q = (4 + 9 * Math.random()) * f, up = (5 + 8 * Math.random()) * f; Crash.dust(x - .5, u.y - .2, z - .5, ids[j], -k * o * q + s * v * .35, up, s * o * q + k * v * .35, up / 20 + .05, .1 + .12 * Math.random()); }
        }
      }
    }
  },
  live() { return Glow.ok && Wx.on; },
  size(rt) {
    if (this.w === rt.w && this.h === rt.h && this.col === rt.col) return; if (this.t) { gl.deleteTexture(this.t); gl.deleteFramebuffer(this.f); gl.deleteFramebuffer(this.m); }
    this.w = rt.w; this.h = rt.h; this.col = rt.col; const t = this.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, rt.w, rt.h);
    for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    const fb = x => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return f; };
    this.f = fb(t); this.m = fb(rt.col); Mem.setTex('mirror', rt.w * rt.h * 8);
  },
  // over the finished scene (rt.col, rt.dep), before the bloom: the marked texels get their mirror
  run(rt) {
    const cam = Render.lcam; if (!cam || cam.ortho || cam.sx || !this.live()) return; this.size(rt);
    const P = this.P || (this.P = compile(VS_FS, FS_MIRROR)), u = P.u, r = Render.cur, t = Math.tan(cam.fov / 2), sx = t * cam.aspect;
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.f); gl.blitFramebuffer(0, 0, rt.w, rt.h, 0, 0, rt.w, rt.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.m); gl.viewport(0, 0, rt.w, rt.h); gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.uniform1i(u.uTex, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.dep); gl.uniform1i(u.uDep, 1); gl.activeTexture(gl.TEXTURE0);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uE, cam.eye); gl.uniform3fv(u.uF, cam.f); gl.uniform3f(u.uR, cam.r[0] * sx, cam.r[1] * sx, cam.r[2] * sx); gl.uniform3f(u.uU, cam.u[0] * t, cam.u[1] * t, cam.u[2] * t);
    gl.uniform3fv(u.uSky, skyHz(Render.day * Wx.fog())); gl.uniform4f(u.uCur, r[0], r[1], r[2], r[3]); gl.uniform2f(u.uNF, cam.near, cam.far); gl.uniform1f(u.uTime, Render.time % 4096); gl.uniform1f(u.uRain, Wx.r);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  },
};
