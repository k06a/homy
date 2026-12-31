// ---------- what is brighter than white: the bloom on an ordinary screen, the light itself on an HDR one ----------
// The picture before the post pass keeps the lights of 19_glow.js over white (a float target). Two ways to show them:
// Glare (bloom) — what is over white spills into its surroundings the way it does in an eye or a lens. The prefilter of Jimenez,
//   "Next Generation Post Processing in Call of Duty: Advanced Warfare" (SIGGRAPH 2014): one draw to half size with a 13-tap filter
//   (four 2×2 boxes around the centre one, weighted .5 / .125), a soft-knee threshold and a Karis average (each box weighted by
//   1 / (1 + its brightness): one bright pixel cannot flicker the whole halo). The wider levels are the texture's own mip chain
//   (generateMipmap: no draw calls), and the post pass sums them, each read with four bilinear taps half a texel apart (a tent),
//   the "mip bloom" of many engines. One draw in all; it runs at the low resolution of the picture and comes out in pixels like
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
//   Two ways to hand the picture over, and the device chooses between them by what they cost it (Hdr.judge), never by its name:
//   'copy' is the one above; where the browser passes the canvas through the CPU (WebKit read the whole drawing buffer back for
//   every copy: Source/WebCore/Modules/WebGPU/GPUQueue.cpp, getImageBytesFromImageBuffer, so on an iPhone HDR came on and the
//   governor took it away half a second later) there is 'read': the codes are read back from WebGL at their own low resolution
//   without waiting for it (a pixel pack buffer and a fence, collected a frame later: the non-blocking readback of MDN's "WebGL
//   best practices") and written into the WebGPU texture, so the HDR picture is one frame behind and costs two small copies.
//   When both cost more than the hand-over should (Hdr.lim) the cheaper of the two stays: HDR is the player's switch and the game
//   never takes it back for speed (the frame rate controller pays with the distance of the view, as for any other cost). Only what
//   cannot be shown goes off (the screen, the browser's refusal, a picture lost as HDR came on), and then the switch shows it and
//   says why (Hdr.lit, Hdr.why, Hdr.onoff): the switch shows what the screen shows.
const FS_BDOWN = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; out vec4 o;   // uFirst: 1 — what is over white, 2 — the same as light (the square of a picture value), not as the value
vec3 S(vec2 uv){ vec3 c = texture(uT, uv).rgb;
  if (uFirst > 1.5) { float pk = max(c.r, max(c.g, c.b)), l = pk*pk; return c*c*(max(l - 1., 0.)/max(l, 1e-4)); }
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
const Glare = {
  P: null, t: null, f: null, w: 0, h: 0, n: 0, k: 0, black: null, lin: true,   // lin: light adds up as light (squares of the picture values), so a small halo shows in the dark and not on a lit wall
  // the bloom of this frame (half the picture's size, with its mip levels) or a black one
  tex() { return this.live() ? this.t : this.blk(); },
  live() { return Glow.ok && this.k > 0 && this.n > 0; },
  blk() { if (!this.black) { const t = this.black = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } return this.black; },
  size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    if (this.t) { gl.deleteFramebuffer(this.f); gl.deleteTexture(this.t); }
    const bw = Math.ceil(w / 2), bh = Math.ceil(h / 2); let n = 1, bytes = 0;
    while (n < GLOW.mips && Math.min(bw, bh) >> n >= 2) n++;
    const t = this.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, n, gl.RGBA16F, bw, bh);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    const f = this.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    for (let i = 0; i < n; i++) bytes += (bw >> i) * (bh >> i) * 8;
    this.n = n; this.bw = bw; this.bh = bh; Mem.setTex('bloom', bytes);
  },
  // rt.col (the picture before the post pass, linear filtering for this draw only) → what is over white at half size → its mip levels
  run(rt, k) {
    this.k = Glow.k > 0 ? k : 0; if (!Glow.ok || this.k <= 0) return;   // ✨ Glow off: nothing is over white, nothing to bloom
    this.size(rt.w, rt.h);
    const P = this.P || (this.P = compile(VS_FS, FS_BDOWN));
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(P.p); gl.uniform1i(P.u.uT, 0); gl.uniform2f(P.u.uPx, 1 / rt.w, 1 / rt.h); gl.uniform1f(P.u.uFirst, this.lin ? 2 : 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.viewport(0, 0, this.bw, this.bh);
    gl.bindTexture(gl.TEXTURE_2D, rt.col); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, this.t); gl.generateMipmap(gl.TEXTURE_2D);
  },
  // how strong the sum of the levels is laid over the picture, and how many levels
  gain() { return this.live() ? this.k / this.n : 0; },
  levels() { return this.live() ? this.n : 0; },
};

const HDR_WGSL = `
@group(0) @binding(0) var t: texture_2d<f32>;
struct U { k: vec4f };   // x: E, y: levels, z: the height of a picture read back from GL (its rows come bottom first), else 0
@group(0) @binding(1) var<uniform> u: U;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(p*2. - 1., 0., 1.);
}
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let y = i32(p.y);
  let c = textureLoad(t, vec2i(i32(p.x), select(y, i32(u.k.z) - 1 - y, u.k.z > 0.)), 0).rgb;
  return vec4f(round(c*u.k.x*u.k.y)/u.k.y, 1.);
}`;
const Hdr = {
  state: 'off', want: 0, dry: false, sink: null, mq: null, dev: null, ctx: null, cv: null, tex: null, tw: 0, th: 0, pipe: null, bind: null, ubuf: null, shown: false, frames: 0, ms: 0, ema: 0, last: 0, grab: 0, got: null, err: '',
  way: 'copy', cost: {}, mem: 0, born: 0, lo: 1e9, judged: 0, cap: null, lost: 0, fresh: 0, onoff: null, pb: null, pn: 0, pi: 0, pend: null, cpu: null,
  user: 1,   // the player's HDR switch (store 'hdr', 🌈 in ☰ → Screen and sound): on by default, it only ever matters on an HDR screen
  // ?hdr=1 always, ?hdr=0 never, else the player's switch and the screen, which says whether it shows more than white
  init() {
    if (IN_WORKER || this.mq) return;
    const m = /[?&]hdr=(\d)/.exec(location.search); this.want = m ? (+m[1] ? 2 : -1) : 0; this.user = store.get('hdr', 1) ? 1 : 0;
    const hw = store.get('hdrWay', 0); if (hw && hw[0] === BUILD.n && hw[1] === 'read') this.way = 'read';   // what this device chose in this build: not measured again on every visit
    canvas.addEventListener('webglcontextlost', () => { if (this.blame()) store.set('hdrLost', this.lostTag()); });
    this.mq = matchMedia('(dynamic-range: high)'); const ch = () => this.check(); if (this.mq.addEventListener) this.mq.addEventListener('change', ch); this.check();
  },
  lostTag() { return BUILD.n || -2; },
  wasLost() { const v = store.get('hdrLost', 0); return v !== 0 && v === this.lostTag(); },
  wanted() { Glow.init(); return Glow.ok && Glow.k > 0 && (this.want > 0 || this.want === 0 && this.user && this.can() && !this.wasLost()); },
  now() { return performance.now(); },
  // Is a lost picture HDR's doing? Only with the HDR canvas in use, on a page in view (a phone takes the picture of a page in the
  // background for reasons of its own), and as HDR came on: a GPU that cannot hold both canvases must not reload the page in a loop.
  blame() {
    if (this.state !== 'on' && this.state !== 'init' || typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
    return this.state === 'init' || performance.now() - this.born < GLOW.hdrLost * 1000;
  },
  // what the hand-over should take of the main thread per frame at most (an average): a share of the frame of the rate to hold.
  // Over it the other way is tried; it never switches HDR off
  lim() { return this.cap != null ? this.cap : this.dry ? Infinity : Math.max(GLOW.hdrMs, GLOW.hdrShare * 1000 / Quality.min); },
  // the screen can show light over white, and the browser has WebGPU to send it there
  scr() { return this.want > 0 || !!(this.mq && this.mq.matches); },
  can() { return this.want > 0 || this.scr() && typeof navigator !== 'undefined' && !!navigator.gpu; },
  // the 🌈 switch: the player's choice outweighs the guards of earlier tries (a lost context, a failure), so they try again
  set(on) {
    this.init(); this.user = on ? 1 : 0; store.set('hdr', this.user);
    if (on) {
      store.set('hdrLost', 0); this.lost = 0;
      if (this.state === 'fail') { this.dev = null; this.tex = null; this.tw = 0; }   // a refused start is made again from the beginning
      if (this.state === 'fail') { this.state = 'off'; this.err = ''; }
      this.check();
    } else this.hide();
  },
  // what the 🌈 switch shows: the picture goes (or is about to go) to the screen in HDR. Never "on" over an ordinary picture.
  lit() { return (this.want > 0 || !!this.user) && this.wanted() && this.state !== 'fail'; },
  // why nothing is shown in HDR ('' when it is): 'screen' shows nothing over white, 'gpu' the browser has no way to send it there,
  // 'glow' the ✨ slider is at zero (or the GPU has no float picture), 'lost' the picture was lost as HDR came on in this build,
  // 'fail' the browser refused (Hdr.err has its words), 'url' the address says ?hdr=0. Speed is never a reason.
  why() {
    if (this.lit()) return '';
    if (this.want < 0) return 'url';
    if (!this.scr()) return 'screen';
    if (!this.can()) return 'gpu';
    if (!Glow.ok || !(Glow.k > 0)) return 'glow';
    if (this.state === 'fail') return 'fail';
    return this.want === 0 && this.wasLost() ? 'lost' : '';
  },
  // HDR cannot be shown after all: the switch must show it at once and say why (70_walk.js listens)
  fall(state, err) { this.state = state; this.err = err; this.hide(); console.warn('HDR off: ' + err); if (this.onoff) this.onoff(); },
  check() { if (this.wanted() && this.state === 'off' && navigator.gpu) this.start().catch(e => this.fall('fail', String(e && e.message || e))); },
  async start() {
    this.state = 'init';
    const ad = await navigator.gpu.requestAdapter(); if (!ad) throw new Error('no WebGPU adapter');
    const dev = this.dev = await ad.requestDevice();
    // a lost device is asked for again, but not for ever: lost three times running, each soon after its start, is a refusal
    dev.lost.then(i => { if (this.dev !== dev) return; this.dev = null; this.tex = null; this.tw = 0; this.state = 'off'; this.hide(); if (i.reason === 'destroyed') return;
      this.lost = performance.now() - this.born < GLOW.hdrLost * 1000 ? this.lost + 1 : 0;
      if (this.lost >= 3) this.fall('fail', 'WebGPU device lost: ' + (i.message || i.reason)); else setTimeout(() => this.check(), 2000); });
    if (!this.dry) {
    if (this.cv) this.cv.remove();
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
    this.frames = 0; this.ema = 0; this.lo = 1e9;
    this.state = 'on'; this.born = performance.now();
  },
  // this frame goes to the screen through the HDR canvas (when WebGL2 is the active renderer; native WebGPU handles HDR directly on #wgpu)
  live() { return this.state === 'on' && this.wanted() && !(typeof Wgpu !== 'undefined' && Wgpu.active) && !Render.present && !Render.tgt && !Optic.on && !VR.two; },
  // (a picture asked for before the pause is dropped with it: the canvas comes back with a new one, never with what it showed then)
  hide() { if (this.shown) { if (this.cv) this.cv.style.display = 'none'; this.shown = false; } if (this.pend) { gl.deleteSync(this.pend.sync); this.pend = null; } this.fresh = 0; },
  // the other way from now on (a new measure of its cost), remembered for this build
  go(way) { if (way !== this.way) { this.way = way; this.unread(); store.set('hdrWay', [BUILD.n, way]); } this.frames = 0; this.ema = 0; this.lo = 1e9; },
  // After 30 frames of a way its cost is known (after 8 when even its best frame took twice the limit: a second of stalls is not
  // needed to see that). Over the limit: the other way if it was not tried, else the cheaper of the two, and that is settled.
  judge() {
    const lim = this.lim(); if (this.judged || !(this.frames > 30 && this.ema > lim || this.frames >= 8 && this.lo > 2 * lim && this.lo < 1e9)) return;
    this.cost[this.way] = this.ema; const o = this.way === 'copy' ? 'read' : 'copy';
    if (this.cost[o] == null) return this.go(o);
    this.judged = 1; this.go(this.cost.read <= this.cost.copy ? 'read' : 'copy');
  },
  // 'read': the codes of the frame before (asked then, ready now) → the WebGPU texture; this frame's are asked for. true when a new
  // picture went over. A request older than two frames is waited for rather than shown later still.
  read(rt, w, h) {
    const n = w * h * 4; let got = false;
    if (this.pn !== n) { this.unread(); this.pb = [0, 1].map(() => { const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ); return b; }); this.pn = n; this.cpu = new Uint8Array(n); }
    const q = this.pend;
    if (q) { const st = gl.clientWaitSync(q.sync, 0, 0);
      if (st === gl.ALREADY_SIGNALED || st === gl.CONDITION_SATISFIED || ++q.age > 2) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, q.buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.cpu); gl.deleteSync(q.sync); this.pend = null;
        this.dev.queue.writeTexture({ texture: this.tex }, this.cpu, { bytesPerRow: w * 4, rowsPerImage: h }, [w, h]); got = true; } }
    if (!this.pend) { const b = this.pb[this.pi ^= 1]; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo3); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      this.pend = { buf: b, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), age: 0 }; gl.flush(); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return got;
  },
  unread() { if (this.pend) gl.deleteSync(this.pend.sync); if (this.pb) for (const b of this.pb) gl.deleteBuffer(b); this.pend = this.pb = this.cpu = null; this.pn = 0; },
  // rt.hdr (the codes) → a WebGPU texture (by the way of this device: through a corner of the WebGL canvas, or read back) → the HDR canvas
  present(rt) {
    const t0 = this.now(), dev = this.dev, w = rt.w, h = rt.h, cv = this.cv, rd = this.way === 'read';
    if (w !== this.tw || h !== this.th || !this.tex) {
      if (this.tex) this.tex.destroy(); this.tw = w; this.th = h; this.unread(); this.fresh = 0;
      this.tex = dev.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
      this.bind = dev.createBindGroup({ layout: this.pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.tex.createView() }, { binding: 1, resource: { buffer: this.ubuf } }] });
      if (cv) { cv.width = w; cv.height = h; } else { if (this.sink) this.sink.destroy(); this.sink = dev.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); }
    }
    const mb = w * h * (rd ? 24 : 12); if (mb !== this.mem) Mem.setTex('hdr', this.mem = mb);
    if (cv) { const css = rt.k / Render.dpr, sw = w * css + 'px', sh = h * css + 'px'; if (cv.style.width !== sw) cv.style.width = sw; if (cv.style.height !== sh) cv.style.height = sh; }
    let got = true;
    if (rd) got = this.read(rt, w, h);
    else {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo3); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      dev.queue.copyExternalImageToTexture({ source: canvas, origin: { x: 0, y: canvas.height - h } }, { texture: this.tex }, [w, h]);
    }
    if (got) {
      dev.queue.writeBuffer(this.ubuf, 0, new Float32Array([GLOW.E, 48, rd ? h : 0, 0]));
      const cur = cv ? this.ctx.getCurrentTexture() : this.sink, e = dev.createCommandEncoder();
      const ps = e.beginRenderPass({ colorAttachments: [{ view: cur.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      ps.setPipeline(this.pipe); ps.setBindGroup(0, this.bind); ps.draw(3); ps.end();
      let rb = null; if (this.grab) { rb = dev.createBuffer({ size: Math.ceil(w * 8 / 256) * 256 * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); e.copyTextureToBuffer({ texture: cur }, { buffer: rb, bytesPerRow: Math.ceil(w * 8 / 256) * 256 }, [w, h]); this.grab = 0; }
      dev.queue.submit([e.finish()]); this.fresh = 1;
      if (rb) rb.mapAsync(GPUMapMode.READ).then(() => { this.got = { w, h, row: Math.ceil(w * 8 / 256) * 128, px: new Uint16Array(rb.getMappedRange().slice(0)) }; rb.unmap(); rb.destroy(); });
    }
    if (!this.shown && this.fresh) { if (cv) cv.style.display = 'block'; this.shown = true; }   // not before its first picture is there
    const dt = this.now() - t0; this.frames++; this.ms += dt; this.last = dt;
    // a GPU pair that cannot hand the picture over on the GPU (the copy goes through the CPU) stalls every frame: judge() then tries
    // the other way and keeps the cheaper
    this.ema = this.frames < 2 ? dt : this.ema + (dt - this.ema) * .1; if (this.frames > 1 && (!rd || got)) this.lo = Math.min(this.lo, dt);
    this.judge();
  },
  // a pixel of the last grab (x, y from the bottom left like GL), as floats
  px(x, y) { const g = this.got; if (!g) return null; const o = (g.h - 1 - y) * g.row + x * 4; return [0, 1, 2].map(i => f16(g.px[o + i])); },
};
// IEEE half → number
function f16(h) { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15); }
