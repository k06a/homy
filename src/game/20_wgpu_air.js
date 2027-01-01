// ---------- the light in the air and the bloom, as WebGPU draws them ----------
// Contract. The twin of Shaft (58_shaft.js) and Glare (20_hdr.js) for the WebGPU renderer: the same numbers (SHAFT, GLOW), the same steps, the same
// order (air, bloom, tone). ready(w, h) once a frame before the uniforms of the post pass: the targets and whether there is air to light; encode(enc)
// after the scene: air[1] — the light in the air at half the size (rgb is added, a is what is left of the picture), blm — the bloom with its mip
// levels. The post pass (WGSL_POST) lays both over the picture. The march reads the uniforms and textures of the scene its view was drawn with
// (Shadow.view keeps the number: v.sc), so the shadow maps, the light volume and the clouds are the ones of that picture.
// The moving lamps of Beam have no cones here: this renderer does not draw their light on the ground either.
const WGSL_AIR = () => WGSL_SCENE_HEAD + `
struct AirU {
  res: vec4f,              // w, h of the whole picture, the density of the mist, the level it lies on
  amb: vec4f,              // the light of the sky, the height the mist thins by
  vw: array<vec4f, 2>,     // the rectangles of the views (from the bottom, as GL has them)
  ve: array<vec4f, 2>,     // the eye, p[10]
  vf: array<vec4f, 2>,     // forward, p[14]
  vr: array<vec4f, 2>,
  vu: array<vec4f, 2>,
  wet: vec4f,              // the eye is under water: its surface, its density (0 in the air)
};
@group(1) @binding(0) var tDep: texture_depth_2d;
@group(1) @binding(1) var<uniform> au: AirU;
struct AirV { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) v: u32 };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> AirV {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)); return AirV(vec4f(p * 2.0 - 1.0, 0.0, 1.0), ii);
}
fn hgA(c: f32, g: f32) -> f32 { let k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (k * sqrt(k)); }
fn mapA(p: vec3f, i: i32) -> f32 {   // 1 lit, 0 in shade, -1 outside the box of this map
  let a = (sc.shM[i] * vec4f(p, 1.0)).xyz; if (max(abs(a.x), abs(a.y)) >= 0.97 || a.z >= 1.0) { return -1.0; }
  let n = f32(textureDimensions(shTex).x); let d = textureLoad(shTex, vec2i(vec2f(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5) * n), i32(sc.shL[i] + 0.5), 0);
  return select(0.0, 1.0, a.z * 0.5 + 0.5 <= d);
}
fn litA(p: vec3f) -> f32 {
  if (mapA(p, 3) == 0.0) { return 0.0; }
  for (var i = 0; i < 3; i++) { let l = mapA(p, i); if (l >= 0.0) { return l; } }
  return 1.0;
}
@fragment fn fs(in: AirV) -> @location(0) vec4f {
  let p = vec2i(in.pos.xy); let v = in.v; let px = min(p * 2, vec2i(au.res.xy) - vec2i(1));
  let q0 = (vec2f(f32(px.x) + 0.5, au.res.y - (f32(px.y) + 0.5)) - au.vw[v].xy) / max(au.vw[v].zw, vec2f(1.0)) * 2.0 - 1.0;
  let dir = au.vf[v].xyz + q0.x * au.vr[v].xyz + q0.y * au.vu[v].xyz; let len = length(dir); let d = dir / len;
  let z = textureLoad(tDep, px, 0); var dist = 1e6;
  if (z < 1.0) { dist = au.vf[v].w / (z * 2.0 - 1.0 + au.ve[v].w) * len; if (dist < 0.0) { dist = 1e6; } }
  if (au.wet.y > 0.0) { dist = min(dist, select(1e5, (au.wet.x - au.ve[v].y) / d.y, d.y > 1e-4)); }
  let far = ${SHAFT.far.toFixed(1)}; let D = min(dist, far); let th = (FOGB[(p.x & 3) + (p.y & 3) * 4] + 0.5) / 16.0;
  let ph = ${_shF(SHAFT.side)} + ${_shF(1 - SHAFT.side)} * hgA(dot(d, sc.sun.xyz), ${_shF(SHAFT.g)}) * ${_shF((1 - SHAFT.g) ** 2 / (1 + SHAFT.g))};
  let kk = ${SHAFT.k.toFixed(1)} * clamp(D / far, 0.02, 1.0); let K = exp(kk) - 1.0; let eye = au.ve[v].xyz;
  var T = 1.0; var lit = 0.0; var way = 0.0; var sun = 0.0; var t0 = 0.0; var S = vec3f(0.0);
  for (var i = 0; i < ${SHAFT.n}; i++) {
    let t1 = D * (exp(kk * f32(i + 1) / ${SHAFT.n}.0) - 1.0) / K; let dt = t1 - t0; let t = t0 + dt * th; let q = eye + d * t; let wk = exp(-au.wet.y * t); t0 = t1;
    var lg = vec4f(1.0, 0.0, 0.0, 1.0);
    if (sc.lSize.w > 0.5) {
      let lp = q - sc.lOrg.xyz; let e = min(lp, sc.lSize.xyz - lp); let fade = clamp(min(e.x, min(e.y, e.z)) / 10.0, 0.0, 1.0);
      if (fade > 0.0) { lg = mix(lg, textureSampleLevel(lightTex, lightSmp, vec3f(fract((lp.x + sc.lWrap.x) / sc.lSize.x), fract((lp.z + sc.lWrap.y) / sc.lSize.z), clamp(lp.y / sc.lSize.y, 0.002, 0.998)), 0.0), fade); }
    }
    var l = 0.0; if (sc.amb.w > 0.5) { l = litA(q) * wxLitW(wxMapW(q.xz - sc.eye.xz)).y; }
    let ad = seenW(sc.eye.w, lg.r);
    lit += l * dt; sun += T * l * dt * wk; way += dt;
    S += T * dt * ad * wk * (vec3f(1.0, 0.72, 0.4) * lg.g * lg.g * ${_shF(SHAFT.lamp)} + vec3f(0.3, 0.95, 0.8) * lg.b * ${_shF(SHAFT.bio)});
    let a = exp(-au.res.z * exp(-max(q.y - au.res.w, 0.0) / au.amb.w) * dt);
    S += T * (1.0 - a) * (au.amb.rgb * (0.25 + 0.75 * lg.r) * 0.9 + sc.sunC.rgb * l * (0.35 + 1.3 * ph)); T *= a;
  }
  S += sc.sunC.rgb * select(vec3f(1.0), vec3f(${SHAFT.wet.map(_shF)}), au.wet.y > 0.0) * sun * (${(SHAFT.sun / SHAFT.far).toFixed(6)} * ph * (1.0 + ${_shF(SHAFT.dark)} * (1.0 - lit / max(way, 0.01))));
  return vec4f(S * select(1.0, ${_shF(SHAFT.sky)}, dist > 1e5), T);
}`;
// the mean of 4×4 texels at the same depth (FS_SHAFTM): it takes the pattern of the steps away
const WGSL_AIRM = `
@group(0) @binding(0) var tA: texture_2d<f32>;
@group(0) @binding(1) var tDep: texture_depth_2d;
@group(0) @binding(2) var<uniform> z: vec4f;   // p[10], p[14]
@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f { let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)); return vec4f(p * 2.0 - 1.0, 0.0, 1.0); }
fn sz(p: vec2i) -> f32 { let hi = vec2i(textureDimensions(tDep)) - vec2i(1); return 1.0 / max(z.y / (textureLoad(tDep, min(p * 2, hi), 0) * 2.0 - 1.0 + z.x), 0.01); }
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy); let hi = vec2i(textureDimensions(tA)) - vec2i(1); let z0 = sz(p); var s = vec4f(0.0); var w = 0.0;
  for (var y = -2; y < 2; y++) { for (var x = -2; x < 2; x++) {
    let q = clamp(p + vec2i(x, y), vec2i(0), hi); let k = max(1e-4, 1.0 - 8.0 * abs(sz(q) - z0) / max(z0, 0.0004)); s += textureLoad(tA, q, 0) * k; w += k;
  } }
  return s / w;
}`;
// the bloom (FS_BDOWN): first — what is over white, as light, at half the size; down — the next level, half of the last
const WGSL_BLOOM = `
@group(0) @binding(0) var tA: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
struct BV { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) vi: u32) -> BV { let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)); return BV(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
fn S(uv: vec2f) -> vec3f { let c = textureSampleLevel(tA, smp, uv, 0.0).rgb; let pk = max(c.r, max(c.g, c.b)); let l = pk * pk; return c * c * (max(l - 1.0, 0.0) / max(l, 1e-4)); }
fn kw(c: vec3f) -> f32 { return 1.0 / (1.0 + max(c.r, max(c.g, c.b))); }
@fragment fn first(in: BV) -> @location(0) vec4f {
  let d = 1.0 / vec2f(textureDimensions(tA)); let uv = in.uv;
  let a = S(uv + d * vec2f(-2.0, -2.0)); let b = S(uv + d * vec2f(0.0, -2.0)); let c = S(uv + d * vec2f(2.0, -2.0));
  let e = S(uv - d); let f = S(uv + d * vec2f(1.0, -1.0)); let g = S(uv + d * vec2f(-2.0, 0.0)); let h = S(uv); let i = S(uv + d * vec2f(2.0, 0.0));
  let j = S(uv + d * vec2f(-1.0, 1.0)); let k = S(uv + d); let l = S(uv + d * vec2f(-2.0, 2.0)); let m = S(uv + d * vec2f(0.0, 2.0)); let n = S(uv + d * 2.0);
  let b0 = (e + f + j + k) * 0.25; let b1 = (a + b + g + h) * 0.25; let b2 = (b + c + h + i) * 0.25; let b3 = (g + h + l + m) * 0.25; let b4 = (h + i + m + n) * 0.25;
  let w0 = 0.5 * kw(b0); let w1 = 0.125 * kw(b1); let w2 = 0.125 * kw(b2); let w3 = 0.125 * kw(b3); let w4 = 0.125 * kw(b4);
  return vec4f((b0 * w0 + b1 * w1 + b2 * w2 + b3 * w3 + b4 * w4) / (w0 + w1 + w2 + w3 + w4), 1.0);
}
@fragment fn down(in: BV) -> @location(0) vec4f { return vec4f(textureSampleLevel(tA, smp, in.uv, 0.0).rgb, 1.0); }`;
const WgpuAir = {
  dev: null, w: 0, h: 0, bw: 0, bh: 0, live: 0, n: 0, tA: [null, null], air: [null, null], tB: null, blm: null, lv: [], smp: null, col: null, u: new Float32Array(52), zu: new Float32Array(4),
  gain() { return this.n ? (Wgpu.hdr ? GLOW.bloomHdr : GLOW.bloom) / this.n : 0; },
  // the targets of this frame and what of it there is to draw
  ready(w, h) {
    const dev = Wgpu.dev; if (this.dev !== dev) { this.dev = dev; this.w = 0; this.P = null; this.tA = [null, null]; this.tB = null; }
    if (!this.P) this.make(dev);
    if (w !== this.w || h !== this.h) {
      for (const t of [...this.tA, this.tB]) Wgpu.gone(t);
      this.w = w; this.h = h; const bw = this.bw = w + 1 >> 1, bh = this.bh = h + 1 >> 1, U = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING; let n = 1; while (n < GLOW.mips && Math.min(bw, bh) >> n >= 2) n++;
      for (let i = 0; i < 2; i++) { this.tA[i] = dev.createTexture({ size: [bw, bh], format: 'rgba16float', usage: U }); this.air[i] = this.tA[i].createView(); }
      this.tB = dev.createTexture({ size: [bw, bh], format: 'rgba16float', usage: U, mipLevelCount: n }); this.blm = this.tB.createView(); this.lv = [];
      for (let i = 0; i < n; i++) this.lv.push(this.tB.createView({ baseMipLevel: i, mipLevelCount: 1 }));
      this.bg = null; Wgpu.postBG = null;
    }
    if (this.col !== Wgpu.colView) this.bg = null;
    this.live = Shaft.can() && Wgpu.cmds.some(c => c.k === 'scene' && c.idx === Shadow.views[0].sc) ? 1 : 0; this.n = Glare.on && Glow.ok && Glow.k > 0 ? this.lv.length : 0;
  },
  make(dev) {
    const f = [{ format: 'rgba16float' }], mk = (code, layout, fs) => { const m = typeof code === 'string' ? dev.createShaderModule({ code }) : code; return dev.createRenderPipeline({ layout, vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: fs, targets: f }, primitive: { topology: 'triangle-list' } }); };
    const F = GPUShaderStage.FRAGMENT, L = this.L = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: F, texture: { sampleType: 'depth' } }, { binding: 1, visibility: F, buffer: { type: 'uniform' } }] }), mb = dev.createShaderModule({ code: WGSL_BLOOM });
    this.P = { a: mk(WGSL_AIR(), dev.createPipelineLayout({ bindGroupLayouts: [Wgpu.scBGL, L] }), 'fs'), m: mk(WGSL_AIRM, 'auto', 'fs'), f: mk(mb, 'auto', 'first'), d: mk(mb, 'auto', 'down') };
    const U = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST; this.ub = dev.createBuffer({ size: this.u.byteLength, usage: U }); this.zb = dev.createBuffer({ size: 16, usage: U });
    this.smp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'nearest' }); this.bg = null; this.w = 0;
  },
  groups() {
    const dev = this.dev, P = this.P, g = (p, r) => dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: r.map((resource, binding) => ({ binding, resource })) }), dep = Wgpu.depView; this.col = Wgpu.colView;
    this.bg = { a: dev.createBindGroup({ layout: this.L, entries: [{ binding: 0, resource: dep }, { binding: 1, resource: { buffer: this.ub } }] }), m: g(P.m, [this.air[0], dep, { buffer: this.zb }]), f: g(P.f, [Wgpu.colView, this.smp]), d: this.lv.slice(1).map((_, i) => g(P.d, [this.lv[i], this.smp])) };
  },
  encode(enc) {
    const q = this.dev.queue, P = this.P; if (!this.bg) this.groups(); const B = this.bg;
    const pass = view => enc.beginRenderPass({ colorAttachments: [{ view, clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store' }] });
    if (this.live) {
      const u = this.u, nv = Shadow.nv; u.fill(0); u[0] = this.w; u[1] = this.h; u[2] = Shaft.fog(); u[3] = WL0; u.set(Sky.amb, 4); u[7] = SHAFT.top; u.set(Shaft.uw, 48);
      for (let i = 0; i < nv; i++) { const v = Shadow.views[i]; u.set(v.rect, 8 + i * 4); u.set(v.e, 16 + i * 4); u[19 + i * 4] = v.z[0]; u.set(v.f, 24 + i * 4); u[27 + i * 4] = v.z[1]; u.set(v.r, 32 + i * 4); u.set(v.u, 40 + i * 4); }
      q.writeBuffer(this.ub, 0, u); this.zu.set(Shadow.views[0].z); q.writeBuffer(this.zb, 0, this.zu);
      let r = pass(this.air[0]); r.setPipeline(P.a); r.setBindGroup(1, B.a);
      for (let i = 0; i < nv; i++) {
        const v = Shadow.views[i], c = Wgpu.cmds.find(c => c.k === 'scene' && c.idx === v.sc); if (!c) continue; const x = v.rect[0] >> 1, y = this.h - v.rect[1] - v.rect[3] >> 1;
        r.setScissorRect(x, y, Math.min(this.bw, v.rect[0] + v.rect[2] + 1 >> 1) - x, Math.min(this.bh, this.h - v.rect[1] + 1 >> 1) - y); r.setBindGroup(0, Wgpu.sceneBG(c), [c.idx * WGPU_SC * 4]); r.draw(3, 1, 0, i);
      }
      r.end(); r = pass(this.air[1]); r.setPipeline(P.m); r.setBindGroup(0, B.m); r.draw(3); r.end();
    }
    for (let i = 0; i < this.n; i++) { const r = pass(this.lv[i]); r.setPipeline(i ? P.d : P.f); r.setBindGroup(0, i ? B.d[i - 1] : B.f); r.draw(3); r.end(); }
  },
};
