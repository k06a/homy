// ---------- what is brighter than white: the bloom on an ordinary screen, the light itself on an HDR one ----------
// The picture before the post pass keeps the lights of 19_glow.js over white (a float target). Two ways to show them:
// Glare (bloom) — what is over white spills into its surroundings the way it does in an eye or a lens. Jimenez, "Next Generation Post
//   Processing in Call of Duty: Advanced Warfare" (SIGGRAPH 2014): a chain of half-size targets, each made by a 13-tap filter
//   (four 2×2 boxes around the centre one, weighted .5 / .125), the first with a soft-knee threshold and a Karis average (each box
//   weighted by 1 / (1 + its brightness): one bright pixel cannot flicker the whole halo), then back up with a 3×3 tent, each level
//   added onto the larger one. It runs at the low resolution of the picture, so it costs little and comes out in pixels like
//   everything else (the post pass dithers it into the same 48 levels).
// Hdr — on a screen that can show more than white (matchMedia '(dynamic-range: high)'), a WebGPU canvas over the WebGL one in
//   'extended' tone mapping (rgba16float, Chrome 129+: developer.chrome.com/blog/new-in-webgpu-129) shows the values themselves.
//   The two APIs share no textures, so the post pass also writes the HDR picture into a second target as 8-bit codes (value / E),
//   that is blitted into a corner of the WebGL canvas, copied into a WebGPU texture (copyExternalImageToTexture takes the drawing
//   buffer as it is at that moment), and the ordinary picture is drawn over the corner as before: whatever reads the WebGL canvas
//   (the start screen's small pictures) still finds the usual image. The post pass quantizes to whole steps of 1/48, so the codes
//   (E·48 = 240 of 255) bring each step back exactly. The WebGPU canvas has the size of the low resolution picture and is stretched
//   by CSS with no smoothing, like the blit. Looking through an instrument (Optic), in VR, or with no HDR screen it is hidden.
//   ?hdr=1 turns it on on any screen, ?hdr=0 never. Hdr.dry (tests): the whole way but into a texture of its own instead of a canvas
//   (headless Chrome in software loses its WebGL context as soon as any WebGPU canvas is presented). If the WebGL context is ever lost
//   while the HDR canvas is in use, HDR stays off on that device until the next build, so a GPU that cannot hold both never reloads
//   the page in a loop.
const FS_BDOWN = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 S(vec2 uv){ vec3 c = texture(uT, uv).rgb;
  if (uFirst > .5) { float br = max(c.r, max(c.g, c.b)), rq = clamp(br - ${GLOW.thr.toFixed(2)} + ${GLOW.knee.toFixed(2)}, 0., ${(2 * GLOW.knee).toFixed(2)});
    rq = rq*rq/${(4 * GLOW.knee).toFixed(2)}; c *= max(rq, br - ${GLOW.thr.toFixed(2)})/max(br, 1e-4); }   // only what is over white, with a soft knee
  return c; }
float kw(vec3 c){ return uFirst > .5 ? 1./(1. + max(c.r, max(c.g, c.b))) : 1.; }
void main(){
  vec2 uv = gl_FragCoord.xy*2.*uPx, d = uPx;
  vec3 a = S(uv + d*vec2(-2., -2.)), b = S(uv + d*vec2(0., -2.)), c = S(uv + d*vec2(2., -2.));
  vec3 e = S(uv + d*vec2(-1., -1.)), f = S(uv + d*vec2(1., -1.)), g = S(uv + d*vec2(-2., 0.)), h = S(uv), i = S(uv + d*vec2(2., 0.));
  vec3 j = S(uv + d*vec2(-1., 1.)), k = S(uv + d*vec2(1., 1.)), l = S(uv + d*vec2(-2., 2.)), m = S(uv + d*vec2(0., 2.)), n = S(uv + d*vec2(2., 2.));
  vec3 b0 = (e + f + j + k)*.25, b1 = (a + b + g + h)*.25, b2 = (b + c + h + i)*.25, b3 = (g + h + l + m)*.25, b4 = (h + i + m + n)*.25;
  float w0 = .5*kw(b0), w1 = .125*kw(b1), w2 = .125*kw(b2), w3 = .125*kw(b3), w4 = .125*kw(b4);
  o = vec4((b0*w0 + b1*w1 + b2*w2 + b3*w3 + b4*w4)/(w0 + w1 + w2 + w3 + w4), 1.);
}`;
const FS_BUP = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uPx, uDst; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy/uDst, d = uPx;
  vec3 s = texture(uT, uv).rgb*4.
    + (texture(uT, uv + vec2(-d.x, 0.)).rgb + texture(uT, uv + vec2(d.x, 0.)).rgb + texture(uT, uv + vec2(0., -d.y)).rgb + texture(uT, uv + vec2(0., d.y)).rgb)*2.
    + texture(uT, uv - d).rgb + texture(uT, uv + d).rgb + texture(uT, uv + vec2(d.x, -d.y)).rgb + texture(uT, uv + vec2(-d.x, d.y)).rgb;
  o = vec4(s/16., 1.);
}`;
const Glare = {
  P: null, U: null, mips: [], w: 0, h: 0, k: 0, black: null,
  // the bloom of this frame (a texture of half the picture's size) or a black one
  tex() { return this.live() ? this.mips[0].t : this.blk(); },
  live() { return Glow.ok && this.k > 0 && this.mips.length > 0; },
  blk() { if (!this.black) { const t = this.black = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } return this.black; },
  size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    for (const m of this.mips) { gl.deleteFramebuffer(m.f); gl.deleteTexture(m.t); } this.mips = [];
    let mw = w, mh = h, bytes = 0;
    for (let i = 0; i < GLOW.mips; i++) {
      mw = Math.ceil(mw / 2); mh = Math.ceil(mh / 2); if (mw < 2 || mh < 2) break;
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, mw, mh, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      this.mips.push({ t, f, w: mw, h: mh }); bytes += mw * mh * 8;
    }
    Mem.setTex('bloom', bytes);
  },
  // src — the picture before the post pass (rt.col: linear filtering is used, so it is switched on for these draws only)
  run(rt, k) {
    this.k = k; if (!Glow.ok || k <= 0) return;
    this.size(rt.w, rt.h); const M = this.mips; if (!M.length) return;
    const P = this.P || (this.P = compile(VS_FS, FS_BDOWN)), U = this.U || (this.U = compile(VS_FS, FS_BUP));
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(P.p); gl.uniform1i(P.u.uT, 0);
    let src = rt.col, sw = rt.w, sh = rt.h;
    gl.bindTexture(gl.TEXTURE_2D, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (let i = 0; i < M.length; i++) {
      const m = M[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h);
      gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(P.u.uPx, 1 / sw, 1 / sh); gl.uniform1f(P.u.uFirst, i ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!i) { gl.bindTexture(gl.TEXTURE_2D, rt.col); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
      src = m.t; sw = m.w; sh = m.h;
    }
    gl.useProgram(U.p); gl.uniform1i(U.u.uT, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = M.length - 1; i > 0; i--) {
      const s = M[i], d = M[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h);
      gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(U.u.uPx, 1 / s.w, 1 / s.h); gl.uniform2f(U.u.uDst, d.w, d.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  },
  // how strong the sum of the levels is laid over the picture
  gain() { return this.live() ? this.k / this.mips.length : 0; },
};

const HDR_WGSL = `
@group(0) @binding(0) var t: texture_2d<f32>;
struct U { k: vec4f };   // x: E, y: levels
@group(0) @binding(1) var<uniform> u: U;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(p*2. - 1., 0., 1.);
}
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let c = textureLoad(t, vec2i(p.xy), 0).rgb;
  return vec4f(round(c*u.k.x*u.k.y)/u.k.y, 1.);
}`;
const Hdr = {
  state: 'off', want: 0, dry: false, sink: null, mq: null, dev: null, ctx: null, cv: null, tex: null, tw: 0, th: 0, pipe: null, bind: null, ubuf: null, shown: false, frames: 0, ms: 0, ema: 0, last: 0, grab: 0, got: null, err: '',
  // ?hdr=1 always, ?hdr=0 never, else the screen says whether it shows more than white
  init() {
    if (IN_WORKER || this.mq) return;
    const m = /[?&]hdr=(\d)/.exec(location.search); this.want = m ? (+m[1] ? 2 : -1) : 0;
    canvas.addEventListener('webglcontextlost', () => { if (this.state === 'on' || this.state === 'init') store.set('hdrLost', BUILD.n); });
    this.mq = matchMedia('(dynamic-range: high)'); const ch = () => this.check(); if (this.mq.addEventListener) this.mq.addEventListener('change', ch); this.check();
  },
  wanted() { Glow.init(); return Glow.ok && (this.want > 0 || this.want === 0 && this.mq && this.mq.matches && store.get('hdrLost', 0) !== BUILD.n); },
  check() { if (this.wanted() && this.state === 'off' && navigator.gpu) this.start().catch(e => { this.err = String(e && e.message || e); this.state = 'fail'; console.warn('HDR off:', this.err); }); },
  async start() {
    this.state = 'init';
    const ad = await navigator.gpu.requestAdapter(); if (!ad) throw new Error('no WebGPU adapter');
    const dev = this.dev = await ad.requestDevice();
    dev.lost.then(i => { if (this.dev !== dev) return; this.dev = null; this.state = 'off'; this.hide(); if (i.reason !== 'destroyed') setTimeout(() => this.check(), 2000); });
    if (!this.dry) {
    const cv = this.cv = document.createElement('canvas'); cv.id = 'hdr'; cv.width = 2; cv.height = 2;
    cv.style.cssText = 'position:fixed;left:0;bottom:0;display:none;pointer-events:none;image-rendering:pixelated';
    canvas.after(cv);
    const ctx = this.ctx = cv.getContext('webgpu');
    ctx.configure({ device: dev, format: 'rgba16float', toneMapping: { mode: 'extended' }, alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const cf = ctx.getConfiguration && ctx.getConfiguration(); if (cf && (!cf.toneMapping || cf.toneMapping.mode !== 'extended')) throw new Error('no extended tone mapping');
    }
    const mod = dev.createShaderModule({ code: HDR_WGSL });
    this.pipe = dev.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] }, primitive: { topology: 'triangle-list' } });
    this.ubuf = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.state = 'on';
  },
  // this frame goes to the screen through the HDR canvas
  live() { return this.state === 'on' && this.wanted() && !Render.present && !Render.tgt && !Optic.on && !VR.two; },
  hide() { if (this.shown) { if (this.cv) this.cv.style.display = 'none'; this.shown = false; } },
  // rt.hdr (the codes) → a corner of the WebGL canvas → a WebGPU texture → the HDR canvas
  present(rt) {
    const t0 = performance.now(), dev = this.dev, w = rt.w, h = rt.h, cv = this.cv;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo3); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    if (w !== this.tw || h !== this.th) {
      if (this.tex) this.tex.destroy(); this.tw = w; this.th = h;
      this.tex = dev.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
      this.bind = dev.createBindGroup({ layout: this.pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.tex.createView() }, { binding: 1, resource: { buffer: this.ubuf } }] });
      if (cv) { cv.width = w; cv.height = h; } else { if (this.sink) this.sink.destroy(); this.sink = dev.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); }
      Mem.setTex('hdr', w * h * 12);
    }
    if (cv) { const css = rt.k / Render.dpr, sw = w * css + 'px', sh = h * css + 'px'; if (cv.style.width !== sw) cv.style.width = sw; if (cv.style.height !== sh) cv.style.height = sh; }
    dev.queue.copyExternalImageToTexture({ source: canvas, origin: { x: 0, y: canvas.height - h } }, { texture: this.tex }, [w, h]);
    dev.queue.writeBuffer(this.ubuf, 0, new Float32Array([GLOW.E, 48, 0, 0]));
    const cur = cv ? this.ctx.getCurrentTexture() : this.sink, e = dev.createCommandEncoder();
    const ps = e.beginRenderPass({ colorAttachments: [{ view: cur.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
    ps.setPipeline(this.pipe); ps.setBindGroup(0, this.bind); ps.draw(3); ps.end();
    let rb = null; if (this.grab) { rb = dev.createBuffer({ size: Math.ceil(w * 8 / 256) * 256 * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); e.copyTextureToBuffer({ texture: cur }, { buffer: rb, bytesPerRow: Math.ceil(w * 8 / 256) * 256 }, [w, h]); this.grab = 0; }
    dev.queue.submit([e.finish()]);
    if (rb) rb.mapAsync(GPUMapMode.READ).then(() => { this.got = { w, h, row: Math.ceil(w * 8 / 256) * 128, px: new Uint16Array(rb.getMappedRange().slice(0)) }; rb.unmap(); rb.destroy(); });
    if (!this.shown) { if (cv) cv.style.display = 'block'; this.shown = true; }
    const dt = performance.now() - t0; this.frames++; this.ms += dt; this.last = dt;
    // a GPU pair that cannot hand the picture over on the GPU (the copy goes through the CPU) stalls every frame: then the ordinary
    // picture with its bloom is the better of the two, for the rest of this visit
    this.ema = this.frames < 2 ? dt : this.ema + (dt - this.ema) * .1;
    if (!this.dry && this.frames > 30 && this.ema > GLOW.hdrMs) { this.state = 'slow'; this.err = 'copy ' + this.ema.toFixed(1) + ' ms'; this.hide(); console.warn('HDR off: ' + this.err); }
  },
  // a pixel of the last grab (x, y from the bottom left like GL), as floats
  px(x, y) { const g = this.got; if (!g) return null; const o = (g.h - 1 - y) * g.row + x * 4; return [0, 1, 2].map(i => f16(g.px[o + i])); },
};
// IEEE half → number
function f16(h) { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15); }
