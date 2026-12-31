// ---------- Native WebGPU renderer, @compute culler & WebXR XRGPUBinding (Oculus Quest / Apple Vision Pro) ----------
// Contract: Wgpu renders the full voxel world, items, sky, sea & post-processing natively in WGSL when active,
// and drives zero-copy stereo WebXR via XRGPUBinding with hardware depth24plus reprojection, falling back cleanly
// to the untouched WebGL2 pipeline whenever WebGPU / XRGPUBinding is unavailable or toggled off in settings.

const WGPU_MAX_SCENES = 8, WGPU_SC = 320, WGPU_SCU = 264;   // floats from one scene to the next, and those in use (SceneU, 20_wgpu_vox.js)
const WGPU_MAX_SH = 8;
const WGPU_MAX_Q = 6144;
const WGPU_MAX_M = 12288;
const WGPU_MAX_F = 1024;

const Wgpu = {
  state: 'off', user: 0, want: 0, rec: 0, active: false, err: '',
  ad: null, dev: null, cv: null, ctx: null, shown: false, fmt: 'bgra8unorm', hdr: false,
  pipes: null, fmtPipes: new Map(),
  colTex: null, colView: null, depTex: null, depView: null, rw: 0, rh: 0,
  xrDepTex: null, xrDepView: null, xrW: 0, xrH: 0,
  defOwn: null, defOwnV: null, ownTex: null, ownView: null, ownLand: null, ownTick: -1,
  defLight: null, defLightV: null, lightSmp: null,
  defSh: null, defShV: null, shTex: null, shArrayV: null, shLayerV: [], shSize: 0,
  defWx: null, defWxV: null, wxTex: null, wxView: null,
  qIdxBuf: null, qIdxCap: 0, gIdxBuf: null, cubeVB: null, cubeTriIB: null, cubeLineIB: null,
  scBuf: null, shBuf: null, qDrawBuf: null, qIdxUni: null, mInstBuf: null, flatBuf: null, postBuf: null, skyBuf: null,
  scData: new Float32Array(WGPU_MAX_SCENES * WGPU_SC),
  shData: new Float32Array(WGPU_MAX_SH * 64),
  qData: null, mData: null,   // the draws of a frame on their way to the card, 10 MB: made with its buffers (they were made with the script, on every device that never uses WebGPU)
  fData: new Float32Array(WGPU_MAX_F * 20),
  skyData: new Float32Array(WGPU_MAX_SCENES * 64),
  postData: new Float32Array(96),
  cmds: [], shPasses: [], curShCmds: null, inSh: 0,
  scN: 0, shN: 0, qN: 0, mN: 0, fN: 0, skyN: 0,
  curSc: 0, curBlend: 0, curView: [0, 0, 1, 1],
  curM: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, 0, 0, 1]),
  curBones: new Float32Array(7 * 16), curBoneN: 0,
  curSlots: new Float32Array(64),
  curLod: [0, 1e9, 0, 0, 0], curOwn: [0, 0, 0, 0], curOwnL: null,
  curTint: [0, 0, 0, 0], curAlpha: 1, curShow: 1, curLit: 1, curCov: 0,
  _boxM: new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
  _boxMVP: new Float32Array(16),
  _postU: new Float32Array(8),
  _ltScratch: null,
  _scBG: null, _scOwnV: null, _scLtV: null, _scDev: null,
  qs: null, qResolve: null, qRead: null, qPend: false, gpuMs: -1,
  cullPipe: null, cullU: null, cullBoxes: null, cullVis: null, cullRead: null, cullCap: 0,

  init() {
    if (IN_WORKER || this._inited) return;
    this._inited = true;
    const m = /[?&]wgpu=(\d)/.exec(location.search);
    const glOnly = /[?&]gl=1/.test(location.search);
    this.want = glOnly ? -1 : m ? (+m[1] ? 2 : -1) : 0;
    this.user = store.get('wgpuExp', 0) ? 1 : 0;
    if (this.wanted() && typeof navigator !== 'undefined' && navigator.gpu) {
      this.ensure(!!(navigator.xr)).catch(e => { this.state = 'fail'; this.err = String(e && e.message || e); });
    }
  },
  wanted() { return this.want > 0 || (this.want === 0 && !!this.user && typeof navigator !== 'undefined' && !!navigator.gpu); },
  xrWant() { this.init(); return this.wanted(); },
  lit() { this.init(); return this.wanted() && this.state !== 'fail'; },
  set(on) {
    this.init();
    this.user = on ? 1 : 0;
    if (!on && this.want > 0) this.want = 0;
    if (on && this.want < 0) this.want = 0;
    store.set('wgpuExp', this.user);
    if (on) {
      if (this.state === 'fail') { this.state = 'off'; this.err = ''; }
      this.ensure(false).catch(e => {
        this.state = 'fail'; this.err = String(e && e.message || e);
        toast('⚡ WebGPU: ' + this.err, 4000);
      });
    } else {
      this.hide();
      if (typeof RayFar !== 'undefined' && !RayFar.dead) RayFar.on = true;
    }
  },
  canFrame() {
    this.init();
    if (VR.mode === 'xr' && VR.xrGpu && VR.projLayer && this.state === 'on') return true;
    if (this.state !== 'on' || !this.wanted()) return false;
    if (VR.two || Render.present || Render.tgt || Optic.on || Save.wantThumb || BigMap.on) return false;
    if (typeof Catalog !== 'undefined' && Catalog.det && Catalog.isOpen()) return false;
    return true;
  },
  hide() {
    this.active = false; this.rec = 0;
    if (this.shown && this.cv) { this.cv.style.display = 'none'; this.shown = false; }
  },

  async ensure(xr) {
    if (this.dev && (!xr || this._xrCompat)) return this.dev;
    if (this._opening) return this._opening;
    this._opening = (async () => {
      this.state = 'init';
      if (!navigator.gpu) throw new Error('WebGPU unavailable');
      let ad = null;
      if (xr) { try { ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance', xrCompatible: true }); } catch (e) {} }
      if (!ad) ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!ad) ad = await navigator.gpu.requestAdapter();
      if (!ad) throw new Error('No WebGPU adapter');
      const feats = [];
      if (ad.features && ad.features.has('timestamp-query')) feats.push('timestamp-query');
      const dev = await ad.requestDevice(feats.length ? { requiredFeatures: feats } : {});
      this.ad = ad; this.dev = dev; this._xrCompat = !!xr;
      this.pipes = null; this.fmtPipes.clear();
      this.ownTex = this.ownView = this.colTex = this.colView = this.depTex = this.depView = this.xrDepTex = this.xrDepView = null;
      this.shTex = this.shArrayV = null; this.shLayerV = []; this.shSize = 0;
      this.wxTex = this.wxView = null; this._scBG = null;
      this.qIdxBuf = null; this.qIdxCap = 0; this.cullBoxes = null; this.cullCap = 0; this.postBG = null;
      dev.lost.then(info => {
        if (this.dev !== dev) return;
        this.dev = null; this.pipes = null; this.fmtPipes.clear(); this.state = 'off'; this.hide();
        if (info && info.reason !== 'destroyed') console.warn('WebGPU lost:', info.message || info.reason);
      });
      this.initBuffers(dev);
      this.initCanvas(dev);
      this.initPipes(dev, 'rgba16float');
      if (feats.includes('timestamp-query')) {
        try {
          this.qs = dev.createQuerySet({ type: 'timestamp', count: 2 });
          this.qResolve = dev.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
          this.qRead = dev.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        } catch (e) { this.qs = null; }
      }
      this.state = 'on';
      return dev;
    })();
    try { return await this._opening; } finally { this._opening = null; }
  },

  initCanvas(dev) {
    if (IN_WORKER || typeof document === 'undefined') return;
    if (!this.cv) {
      const cv = this.cv = document.createElement('canvas');
      cv.id = 'wgpu'; cv.width = 2; cv.height = 2;
      cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none;image-rendering:pixelated';
      canvas.after(cv);
    }
    const ctx = this.ctx = this.cv.getContext('webgpu');
    const pref = navigator.gpu.getPreferredCanvasFormat ? navigator.gpu.getPreferredCanvasFormat() : 'bgra8unorm';
    const wantHdr = Hdr.scr && Hdr.scr() && store.get('hdr', 1);
    this.hdr = false; this.fmt = pref;
    if (wantHdr) {
      try {
        ctx.configure({ device: dev, format: 'rgba16float', toneMapping: { mode: 'extended' }, alphaMode: 'opaque' });
        this.fmt = 'rgba16float'; this.hdr = true;
      } catch (e) {}
    }
    if (!this.hdr) ctx.configure({ device: dev, format: pref, alphaMode: 'opaque' });
  },

  initBuffers(dev) {
    const U = GPUBufferUsage;
    this.scBuf = dev.createBuffer({ size: WGPU_MAX_SCENES * WGPU_SC * 4, usage: U.UNIFORM | U.COPY_DST });
    this.shBuf = dev.createBuffer({ size: WGPU_MAX_SH * 256, usage: U.UNIFORM | U.COPY_DST });
    this.skyBuf = dev.createBuffer({ size: WGPU_MAX_SCENES * 256, usage: U.UNIFORM | U.COPY_DST });
    if (!this.mData) { this.qData = new Float32Array(WGPU_MAX_Q * 28); this.mData = new Float32Array(WGPU_MAX_M * 200); }
    this.qDrawBuf = dev.createBuffer({ size: WGPU_MAX_Q * 112, usage: U.STORAGE | U.COPY_DST });
    const qIdxArr = new Uint32Array(WGPU_MAX_Q * 64);
    for (let i = 0; i < WGPU_MAX_Q; i++) qIdxArr[i * 64] = i;
    this.qIdxUni = dev.createBuffer({ size: qIdxArr.byteLength, usage: U.UNIFORM | U.COPY_DST });
    dev.queue.writeBuffer(this.qIdxUni, 0, qIdxArr);
    this.mInstBuf = dev.createBuffer({ size: WGPU_MAX_M * 800, usage: U.STORAGE | U.COPY_DST });
    this.flatBuf = dev.createBuffer({ size: WGPU_MAX_F * 80, usage: U.STORAGE | U.COPY_DST });
    this.postBuf = dev.createBuffer({ size: 512, usage: U.UNIFORM | U.COPY_DST });

    // Default 1x1 ownTex (r8uint), 1x1x1 lightTex (rgba8unorm), 1x1x5 defSh (depth16unorm), 1x1x5 defWx (rgba8unorm)
    this.defOwn = dev.createTexture({ size: [1, 1], format: 'r8uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    dev.queue.writeTexture({ texture: this.defOwn }, new Uint8Array([0]), { bytesPerRow: 1 }, [1, 1]);
    this.defOwnV = this.defOwn.createView();

    this.defLight = dev.createTexture({ size: [1, 1, 1], dimension: '3d', format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    dev.queue.writeTexture({ texture: this.defLight }, new Uint8Array([255, 0, 0, 255]), { bytesPerRow: 4, rowsPerImage: 1 }, [1, 1, 1]);
    this.defLightV = this.defLight.createView();
    this.lightSmp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'clamp-to-edge' });

    this.defSh = dev.createTexture({ size: [4, 4, 5], format: 'depth16unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
    this.defShV = this.defSh.createView({ dimension: '2d-array', arrayLayerCount: 5 });
    {
      const enc = dev.createCommandEncoder();
      for (let i = 0; i < 5; i++) {
        const v = this.defSh.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 });
        enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: v, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end();
      }
      dev.queue.submit([enc.finish()]);
    }

    this.defWx = dev.createTexture({ size: [1, 1, 5], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    dev.queue.writeTexture({ texture: this.defWx }, new Uint8Array(20), { bytesPerRow: 4, rowsPerImage: 1 }, [1, 1, 5]);
    this.defWxV = this.defWx.createView({ dimension: '2d-array', arrayLayerCount: 5 });

    if (typeof Shadow !== 'undefined' && Shadow.size) this.shAlloc(Shadow.size);
    if (typeof Wx !== 'undefined' && Wx.lv) {
      for (let l = 0; l < Wx.lv.length; l++) if (Wx.lv[l] && Wx.lv[l].map) this.putWxLayer(l, Wx.lv[l].map);
    }

    // Shared GridIdx & Unit Cube buffers
    const gn = GRID_N, gv = gn + 1, ga = new Uint16Array(gn * gn * 6);
    for (let k = 0; k < gn; k++) for (let i = 0; i < gn; i++) {
      const o = (k * gn + i) * 6, va = k * gv + i, vb = va + 1, vc = va + gv, vd = vc + 1;
      ga[o] = vb; ga[o + 1] = va; ga[o + 2] = vd; ga[o + 3] = va; ga[o + 4] = vc; ga[o + 5] = vd;
    }
    this.gIdxBuf = dev.createBuffer({ size: (ga.byteLength + 3) & ~3, usage: U.INDEX | U.COPY_DST });
    dev.queue.writeBuffer(this.gIdxBuf, 0, ga);

    const cv = new Float32Array([0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1]);
    const ct = new Uint16Array([0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 3,6,2, 3,7,6, 0,7,3, 0,4,7, 1,2,6, 1,6,5]);
    const cl = new Uint16Array([0,1, 1,2, 2,3, 3,0, 4,5, 5,6, 6,7, 7,4, 0,4, 1,5, 2,6, 3,7]);
    this.cubeVB = dev.createBuffer({ size: cv.byteLength, usage: U.VERTEX | U.COPY_DST });
    dev.queue.writeBuffer(this.cubeVB, 0, cv);
    this.cubeTriIB = dev.createBuffer({ size: (ct.byteLength + 3) & ~3, usage: U.INDEX | U.COPY_DST });
    dev.queue.writeBuffer(this.cubeTriIB, 0, ct);
    this.cubeLineIB = dev.createBuffer({ size: (cl.byteLength + 3) & ~3, usage: U.INDEX | U.COPY_DST });
    dev.queue.writeBuffer(this.cubeLineIB, 0, cl);
  },

  shAlloc(size) {
    const dev = this.dev; if (!dev || !size) return;
    if (this.shTex && this.shSize === size) return;
    this.gone(this.shTex);
    this.shSize = size;
    this.shTex = dev.createTexture({ size: [size, size, 5], format: 'depth16unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.shArrayV = this.shTex.createView({ dimension: '2d-array', arrayLayerCount: 5 });
    this.shLayerV = [];
    const enc = dev.createCommandEncoder();
    for (let i = 0; i < 5; i++) {
      const v = this.shTex.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 });
      this.shLayerV.push(v);
      enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: v, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end();
    }
    dev.queue.submit([enc.finish()]);
    this._scBG = null; this.postBG = null;
  },

  putWxLayer(l, buf) {
    const dev = this.dev; if (!dev || !buf) return;
    if (!this.wxTex) {
      this.wxTex = dev.createTexture({ size: [WX_N, WX_N, WX_LV], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      this.wxView = this.wxTex.createView({ dimension: '2d-array', arrayLayerCount: WX_LV });
      this._scBG = null;
    }
    dev.queue.writeTexture({ texture: this.wxTex, origin: [0, 0, l] }, buf, { bytesPerRow: WX_N * 4, rowsPerImage: WX_N }, [WX_N, WX_N, 1]);
  },

  initPipes(dev, colorFmt) {
    if (this.fmtPipes.has(colorFmt)) return this.fmtPipes.get(colorFmt);
    const ST = GPUShaderStage;
    if (!this.pipes) {
      this.scBGL = dev.createBindGroupLayout({
        entries: [
          { binding: 0, visibility: ST.VERTEX | ST.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: WGPU_SCU * 4 } },
          { binding: 1, visibility: ST.FRAGMENT, texture: { sampleType: 'uint', viewDimension: '2d' } },
          { binding: 2, visibility: ST.FRAGMENT, texture: { sampleType: 'float', viewDimension: '3d' } },
          { binding: 3, visibility: ST.FRAGMENT, sampler: { type: 'filtering' } },
          { binding: 4, visibility: ST.FRAGMENT, texture: { sampleType: 'depth', viewDimension: '2d-array' } },
          { binding: 5, visibility: ST.FRAGMENT, texture: { sampleType: 'float', viewDimension: '2d-array' } },
        ],
      });
      this.shBGL = dev.createBindGroupLayout({
        entries: [{ binding: 0, visibility: ST.VERTEX | ST.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 80 } }],
      });
      this.qStoBGL = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: ST.VERTEX | ST.FRAGMENT, buffer: { type: 'read-only-storage' } }] });
      this.qIdxBGL = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: ST.VERTEX | ST.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 16 } }] });
      this.mStoBGL = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: ST.VERTEX | ST.FRAGMENT, buffer: { type: 'read-only-storage' } }] });
      this.flatBGL = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: ST.VERTEX, buffer: { type: 'read-only-storage' } }] });
      this.skyBGL = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: ST.VERTEX | ST.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 144 } }] });

      this.shBG = dev.createBindGroup({ layout: this.shBGL, entries: [{ binding: 0, resource: { buffer: this.shBuf, size: 80 } }] });
      this.qStoBG = dev.createBindGroup({ layout: this.qStoBGL, entries: [{ binding: 0, resource: { buffer: this.qDrawBuf } }] });
      this.qIdxBG = dev.createBindGroup({ layout: this.qIdxBGL, entries: [{ binding: 0, resource: { buffer: this.qIdxUni, size: 16 } }] });
      this.mStoBG = dev.createBindGroup({ layout: this.mStoBGL, entries: [{ binding: 0, resource: { buffer: this.mInstBuf } }] });
      this.flatBG = dev.createBindGroup({ layout: this.flatBGL, entries: [{ binding: 0, resource: { buffer: this.flatBuf } }] });
      this.skyBG = dev.createBindGroup({ layout: this.skyBGL, entries: [{ binding: 0, resource: { buffer: this.skyBuf, size: 144 } }] });

      this.mSky = dev.createShaderModule({ code: WGSL_SKY });
      this.mQ = dev.createShaderModule({ code: WGSL_VOX_Q });
      this.mBl = dev.createShaderModule({ code: WGSL_BLADE });
      this.mM = dev.createShaderModule({ code: WGSL_VOX_M });
      this.mShQ = dev.createShaderModule({ code: WGSL_SH_Q });
      this.mShM = dev.createShaderModule({ code: WGSL_SH_M });
      this.mFlat = dev.createShaderModule({ code: WGSL_FLAT });
      this.mPost = dev.createShaderModule({ code: WGSL_POST });
      this.mCull = dev.createShaderModule({ code: WGSL_CULL });
      this.cullPipe = dev.createComputePipeline({ layout: 'auto', compute: { module: this.mCull, entryPoint: 'main' } });

      const shDep = { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'less-equal', depthBias: 3, depthBiasSlopeScale: 2.5 };
      const qBuf0 = [{ arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'uint32x4' }] }];
      const mBuf0 = [{
        arrayStride: 16, stepMode: 'vertex',
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'sint16x4' },
          { shaderLocation: 1, offset: 8, format: 'unorm8x4' },
          { shaderLocation: 2, offset: 12, format: 'uint8x4' },
        ],
      }];
      this.pShQ = dev.createRenderPipeline({
        layout: dev.createPipelineLayout({ bindGroupLayouts: [this.shBGL, this.qStoBGL, this.qIdxBGL] }),
        vertex: { module: this.mShQ, entryPoint: 'vs', buffers: qBuf0 },
        fragment: { module: this.mShQ, entryPoint: 'fs', targets: [] },
        primitive: { topology: 'triangle-strip', cullMode: 'back' },
        depthStencil: shDep,
      });
      this.pShM = dev.createRenderPipeline({
        layout: dev.createPipelineLayout({ bindGroupLayouts: [this.shBGL, this.mStoBGL] }),
        vertex: { module: this.mShM, entryPoint: 'vs', buffers: mBuf0 },
        fragment: { module: this.mShM, entryPoint: 'fs', targets: [] },
        primitive: { topology: 'triangle-list', cullMode: 'back' },
        depthStencil: shDep,
      });
      this.pipes = true;
    }

    const blendAlpha = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } };
    const depWrite = { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less-equal' };
    const depRead = { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less-equal' };

    const qLayout = dev.createPipelineLayout({ bindGroupLayouts: [this.scBGL, this.qStoBGL, this.qIdxBGL] });
    const qBuf = [{ arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'uint32x4' }] }];
    const pQOp = dev.createRenderPipeline({
      layout: qLayout,
      vertex: { module: this.mQ, entryPoint: 'vs', buffers: qBuf },
      fragment: { module: this.mQ, entryPoint: 'fs', targets: [{ format: colorFmt }] },
      primitive: { topology: 'triangle-strip', cullMode: 'back' },
      depthStencil: depWrite,
    });
    const pQTr = dev.createRenderPipeline({
      layout: qLayout,
      vertex: { module: this.mQ, entryPoint: 'vs', buffers: qBuf },
      fragment: { module: this.mQ, entryPoint: 'fs', targets: [{ format: colorFmt, blend: blendAlpha }] },
      primitive: { topology: 'triangle-strip', cullMode: 'none' },
      depthStencil: depRead,
    });

    // the grass of the near land (23_blade.js): the same lists of draws, a record of two words an instance, both sides of a blade
    const pBl = dev.createRenderPipeline({
      layout: qLayout,
      vertex: { module: this.mBl, entryPoint: 'vs', buffers: [{ arrayStride: 8, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'uint32x2' }] }] },
      fragment: { module: this.mBl, entryPoint: 'fs', targets: [{ format: colorFmt }] },
      primitive: { topology: 'triangle-strip', cullMode: 'none' },
      depthStencil: depWrite,
    });

    const mLayout = dev.createPipelineLayout({ bindGroupLayouts: [this.scBGL, this.mStoBGL] });
    const mBuf = [{
      arrayStride: 16, stepMode: 'vertex',
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'sint16x4' },
        { shaderLocation: 1, offset: 8, format: 'unorm8x4' },
        { shaderLocation: 2, offset: 12, format: 'uint8x4' },
      ],
    }];
    const pMOp = dev.createRenderPipeline({
      layout: mLayout,
      vertex: { module: this.mM, entryPoint: 'vs', buffers: mBuf },
      fragment: { module: this.mM, entryPoint: 'fs', targets: [{ format: colorFmt }] },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: depWrite,
    });
    const pMTr = dev.createRenderPipeline({
      layout: mLayout,
      vertex: { module: this.mM, entryPoint: 'vs', buffers: mBuf },
      fragment: { module: this.mM, entryPoint: 'fs', targets: [{ format: colorFmt, blend: blendAlpha }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: depRead,
    });

    const skyLayout = dev.createPipelineLayout({ bindGroupLayouts: [this.skyBGL] });
    const pSky = dev.createRenderPipeline({
      layout: skyLayout,
      vertex: { module: this.mSky, entryPoint: 'vs' },
      fragment: { module: this.mSky, entryPoint: 'fs', targets: [{ format: colorFmt }] },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
    });

    const fLayout = dev.createPipelineLayout({ bindGroupLayouts: [this.flatBGL] });
    const fBuf = [{ arrayStride: 12, stepMode: 'vertex', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }];
    const pFlatTri = dev.createRenderPipeline({
      layout: fLayout,
      vertex: { module: this.mFlat, entryPoint: 'vs', buffers: fBuf },
      fragment: { module: this.mFlat, entryPoint: 'fs', targets: [{ format: colorFmt, blend: blendAlpha }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: depRead,
    });
    const pFlatLine = dev.createRenderPipeline({
      layout: fLayout,
      vertex: { module: this.mFlat, entryPoint: 'vs', buffers: fBuf },
      fragment: { module: this.mFlat, entryPoint: 'fs', targets: [{ format: colorFmt, blend: blendAlpha }] },
      primitive: { topology: 'line-list' },
      depthStencil: depRead,
    });

    const pPost = dev.createRenderPipeline({
      layout: 'auto',
      vertex: { module: this.mPost, entryPoint: 'vs' },
      fragment: { module: this.mPost, entryPoint: 'fs', targets: [{ format: this.fmt }] },
      primitive: { topology: 'triangle-list' },
    });

    const set = { pQOp, pQTr, pBl, pMOp, pMTr, pSky, pFlatTri, pFlatLine, pPost };
    this.fmtPipes.set(colorFmt, set);
    return set;
  },

  // GPU @compute batch frustum + curved-planet horizon culler (benchmarkable & usable for bulk AABB queries)
  async benchCull(boxesF32, cam) {
    const dev = await this.ensure(false);
    const n = (boxesF32.length / 8) | 0;
    if (!n) return { n: 0, visible: 0, ms: 0 };
    if (n > this.cullCap) {
      if (this.cullBoxes) { this.cullBoxes.destroy(); this.cullVis.destroy(); this.cullRead.destroy(); }
      this.cullCap = Math.max(1024, n);
      this.cullU = this.cullU || dev.createBuffer({ size: 144, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      this.cullBoxes = dev.createBuffer({ size: this.cullCap * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      this.cullVis = dev.createBuffer({ size: this.cullCap * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      this.cullRead = dev.createBuffer({ size: this.cullCap * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    }
    const u = new Float32Array(36), u32 = new Uint32Array(u.buffer);
    u.set(cam.pl, 0);
    u[24] = cam.eye[0]; u[25] = cam.eye[1]; u[26] = cam.eye[2]; u[27] = cam.far || 0;
    u[28] = cam.bx || 0; u[29] = cam.bz || 0; u[30] = cam.bk || 0; u[31] = cam.bw || 0;
    u32[32] = n;
    dev.queue.writeBuffer(this.cullU, 0, u);
    dev.queue.writeBuffer(this.cullBoxes, 0, boxesF32, 0, n * 8);
    const bg = dev.createBindGroup({
      layout: this.cullPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.cullU } },
        { binding: 1, resource: { buffer: this.cullBoxes } },
        { binding: 2, resource: { buffer: this.cullVis } },
      ],
    });
    const t0 = performance.now();
    const enc = dev.createCommandEncoder();
    const cp = enc.beginComputePass();
    cp.setPipeline(this.cullPipe);
    cp.setBindGroup(0, bg);
    cp.dispatchWorkgroups(Math.ceil(n / 64));
    cp.end();
    enc.copyBufferToBuffer(this.cullVis, 0, this.cullRead, 0, n * 4);
    dev.queue.submit([enc.finish()]);
    await this.cullRead.mapAsync(GPUMapMode.READ, 0, n * 4);
    const out = new Uint32Array(this.cullRead.getMappedRange(0, n * 4));
    let vis = 0; for (let i = 0; i < n; i++) vis += out[i];
    this.cullRead.unmap();
    return { n, visible: vis, ms: +(performance.now() - t0).toFixed(3) };
  },

  // The bytes of a mesh are held by the card alone (RULE "A mesh is held once"): this renderer's buffer is filled from the
  // bytes as they pass through upload (took), by a copy on the card when a tile is joined (joined), and from the card of the
  // first renderer once for a mesh that was made while this one was not there (vbo).
  // A frame is recorded first and sent as a whole. A buffer that grows, a mesh or a picture that goes while it is recorded is still held by
  // what was recorded before: destroyed at once, the card refuses the whole frame. So what goes during a frame is destroyed after the
  // frame is sent (send), between frames at once
  dead: [], open: 0,
  gone(o) { if (!o) return; if (this.open) this.dead.push(o); else try { o.destroy(); } catch (e) {} },
  bury() { this.open = 0; for (const o of this.dead.splice(0)) this.gone(o); },
  send(enc) { try { this.dev.queue.submit([enc.finish()]); } finally { this.bury(); } },
  _fit(m, n) {
    if (m._wb && m._wbDev !== this.dev) { m._wb = null; m._wbSz = 0; }
    if (m._wb && m._wbSz < n) { this.gone(m._wb); m._wb = null; }
    if (!m._wb) { m._wbSz = Math.max(16, (n + 3) & ~3); m._wb = this.dev.createBuffer({ size: m._wbSz, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC }); m._wbDev = this.dev; }
    return m._wb;
  },
  _write(b, off, u) {
    const n = u.byteLength & ~3;
    if (n) this.dev.queue.writeBuffer(b, off, u, 0, n);
    if (u.byteLength & 3) { const tail = new Uint8Array(4); tail.set(u.subarray(n)); this.dev.queue.writeBuffer(b, off + n, tail); }
  },
  // called before the mesh's version steps: m._wbVer === m._wver says the buffer here holds what the mesh held until now
  took(m, buf, off) {
    if (!this.dev || !this.wanted()) return;
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    if (off == null) { this._write(this._fit(m, u.byteLength), 0, u); m._wbVer = (m._wver | 0) + 1; }
    else if (m._wb && m._wbDev === this.dev && m._wbVer === m._wver && !(off & 3) && off + ((u.byteLength + 3) & ~3) <= m._wbSz) { this._write(m._wb, off, u); m._wbVer = m._wver + 1; }
  },
  joined(m, parts, bytes) {
    if (!this.dev || !this.wanted() || !m._wb || m._wbDev !== this.dev || m._wbVer !== m._wver) return;
    for (const p of parts) if (!p.buffer && ((p[0] | p[1]) & 3 || p[0] + p[1] > m._wbSz) || p.buffer && p.byteLength & 3) return;   // read back from the card instead
    const old = m._wb, sz = Math.max(16, (bytes + 3) & ~3), b = this.dev.createBuffer({ size: sz, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
    let o = 0, enc = null;
    for (const p of parts) {
      if (p.buffer) { this._write(b, o, new Uint8Array(p.buffer, p.byteOffset, p.byteLength)); o += p.byteLength; }
      else { if (p[1]) (enc || (enc = this.dev.createCommandEncoder())).copyBufferToBuffer(old, p[0], b, o, p[1]); o += p[1]; }
    }
    if (enc) this.dev.queue.submit([enc.finish()]);
    this.gone(old);
    m._wb = b; m._wbSz = sz; m._wbVer = m._wver + 1;
  },
  vbo(m) {
    const n = m ? m.bytes | 0 : 0; if (!n || !m.vbo) return null;
    if (m._wb && m._wbDev !== this.dev) { m._wb = null; m._wbSz = 0; }
    if (!m._wb || m._wbVer !== m._wver || m._wbSz < n) { this._write(this._fit(m, n), 0, m.read(0, n)); m._wbVer = m._wver; }
    return m._wb;
  },

  quadIdx(nq) {
    if (nq <= this.qIdxCap && this.qIdxBuf) return this.qIdxBuf;
    let c = Math.max(8192, this.qIdxCap); while (c < nq) c *= 2;
    const a = new Uint32Array(c * 6);
    for (let i = 0; i < c; i++) { const o = i * 6, v = i * 4; a[o] = v; a[o + 1] = v + 1; a[o + 2] = v + 2; a[o + 3] = v; a[o + 4] = v + 2; a[o + 5] = v + 3; }
    this.gone(this.qIdxBuf);
    this.qIdxBuf = this.dev.createBuffer({ size: a.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    this.dev.queue.writeBuffer(this.qIdxBuf, 0, a);
    this.qIdxCap = c;
    return this.qIdxBuf;
  },

  putLight3D(lv, x0, y0, z0, x1, y1, z1) {
    const dev = this.dev; if (!dev || !lv || !lv.L) return;
    const sx = lv.sx, sy = lv.sy, sz = lv.sz;
    if (!lv._wtex || lv._wdev !== dev || lv._wsx !== sx || lv._wsy !== sy || lv._wsz !== sz) {
      if (lv._wdev === dev) this.gone(lv._wtex);
      lv._wtex = dev.createTexture({ size: [sx, sz, sy], dimension: '3d', format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      lv._wview = lv._wtex.createView();
      lv._wdev = dev; lv._wsx = sx; lv._wsy = sy; lv._wsz = sz;
    }
    const L = lv.L, ny = y1 - y0;
    const cut = (a, b, o, n) => { const r = []; for (let p = a; p < b;) { const t = lmod(o + p, n), m = Math.min(b - p, n - t); r.push([p, t, m]); p += m; } return r; };
    for (const [zp, zt, zn] of cut(z0, z1, lv.oz, sz)) for (const [xp, xt, xn] of cut(x0, x1, lv.ox, sx)) {
      const need = xn * zn * ny * 4, rs = xn * 4;
      if (!this._ltScratch || this._ltScratch.length < need) this._ltScratch = new Uint8Array(Math.max(need, 65536));
      const C = this._ltScratch;
      for (let y = 0; y < ny; y++) for (let z = 0; z < zn; z++) {
        const i = (((y0 + y) * sz + zp + z) * sx + xp) * 4;
        C.set(L.subarray(i, i + rs), (y * zn + z) * rs);
      }
      dev.queue.writeTexture({ texture: lv._wtex, origin: [xt, zt, y0] }, C, { offset: 0, bytesPerRow: rs, rowsPerImage: zn }, [xn, zn, ny]);
    }
  },

  syncOwnTex(L) {
    if (!L || !L.ownB) return this.defOwnV;
    if (!this.ownTex) {
      this.ownTex = this.dev.createTexture({ size: [OWN_N, OWN_N], format: 'r8uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      this.ownView = this.ownTex.createView();
      this.ownLand = null;
    }
    const ver = L._ownVer | 0;
    if (this.ownLand !== L || this.ownTick !== ver) {
      this.dev.queue.writeTexture({ texture: this.ownTex }, L.ownB, { bytesPerRow: OWN_N }, [OWN_N, OWN_N]);
      this.ownLand = L; this.ownTick = ver;
    }
    return this.ownView;
  },

  // --- RHI command recording state ---
  beginRec(tgtW, tgtH) {
    this.bury(); this.open = 1;   // (a frame that threw was never sent: what it let go goes now)
    this.rec = 1; this.cmds.length = 0; this.shPasses.length = 0; this.curShCmds = null; this.inSh = 0;
    this.scN = 0; this.shN = 0; this.qN = 0; this.mN = 0; this.fN = 0; this.skyN = 0;
    this.curSc = 0; this.curBlend = 0;
    this.curView[0] = 0; this.curView[1] = 0; this.curView[2] = tgtW; this.curView[3] = tgtH;
    this.tgtW = tgtW; this.tgtH = tgtH;
    this.curM.set(M_BLOCK); this.curBoneN = 0;
    this.curLod[0] = 0; this.curLod[1] = 1e9; this.curLod[2] = 0; this.curLod[3] = 0; this.curLod[4] = 0;
    this.curOwn[0] = 0; this.curOwn[1] = 0; this.curOwn[2] = 0; this.curOwn[3] = 0; this.curOwnL = null;
    this.curTint[0] = this.curTint[1] = this.curTint[2] = this.curTint[3] = 0;
    this.curAlpha = 1; this.curShow = 1; this.curLit = 1; this.curCov = 0;
  },

  beginShadow(cam, layer, clear, time) {
    if (this.shN >= WGPU_MAX_SH) { this.inSh = -1; return; }
    const idx = this.shN++, o = idx * 64, d = this.shData;
    d.set(cam.vp, o);
    d[o + 16] = time || 0; d[o + 17] = 0; d[o + 18] = 0; d[o + 19] = 0;
    const cmds = [];
    this.shPasses.push({ layer, clear: !!clear, idx, cmds });
    this.curShCmds = cmds; this.inSh = 1;
    this.curM.set(M_BLOCK); this.curBoneN = 0; this.curShow = 1;
  },
  endShadow() { this.inSh = 0; this.curShCmds = null; },
  clearShadowLayer(layer) { this.shPasses.push({ layer, clear: true, idx: 0, cmds: null }); },
  pushCmd(c) {
    if (this.inSh < 0) return;
    if (this.inSh > 0 && this.curShCmds) this.curShCmds.push(c);
    else this.cmds.push(c);
  },

  setView(x, y, w, h) {
    this.curView[0] = x; this.curView[1] = y; this.curView[2] = w; this.curView[3] = h;
    if (!this.inSh) this.cmds.push({ k: 'view', x, y, w, h });
  },
  setBlend(on) { this.curBlend = on ? 1 : 0; },
  setModel(M) { this.curM.set(M); this.curBoneN = 0; },
  setBone(b, M) {
    if (!b) { this.curM.set(M); return; }
    this.curBones.set(M, (b - 1) * 16);
    if (b > this.curBoneN) this.curBoneN = b;
  },
  setBones(arr, n) {
    const cnt = Math.min(7, n | 0);
    if (cnt > 0) this.curBones.set(arr.subarray(0, cnt * 16), 0);
    this.curBoneN = cnt;
  },
  setSlots(cols, mats) {
    const d = this.curSlots;
    for (let i = 0; i < 16; i++) {
      d[i * 4] = cols[i * 3]; d[i * 4 + 1] = cols[i * 3 + 1]; d[i * 4 + 2] = cols[i * 3 + 2]; d[i * 4 + 3] = mats[i];
    }
  },
  setLod(a, b, qx, qz, qm) { this.curLod[0] = a; this.curLod[1] = b; this.curLod[2] = qx; this.curLod[3] = qz; this.curLod[4] = qm; },
  setOwn(L, r, side, hs, msk) { this.curOwnL = L; this.curOwn[0] = r; this.curOwn[1] = side; this.curOwn[2] = hs; this.curOwn[3] = msk; },
  setTint(r, g, b, a, alpha) { this.curTint[0] = r; this.curTint[1] = g; this.curTint[2] = b; this.curTint[3] = a; this.curAlpha = alpha; },
  setShow(v) { this.curShow = v; },
  setLit(v) { this.curLit = v; },
  setCov(v) { this.curCov = v; },

  drawSky(cam) {
    if (this.skyN >= WGPU_MAX_SCENES) return;
    const idx = this.skyN++, o = idx * 64, d = this.skyData, r = this.curView;
    const t = Math.tan(cam.fov / 2), sx = cam.sx || t * cam.aspect, sy = cam.sy || t;
    const f = cam.sf || cam.f, dy = Render.day, fc = dy * Wx.fog();
    d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; d[o + 3] = r[3];
    d[o + 4] = f[0]; d[o + 5] = f[1]; d[o + 6] = f[2]; d[o + 7] = Art.zoom || 1;
    d[o + 8] = cam.r[0] * sx; d[o + 9] = cam.r[1] * sx; d[o + 10] = cam.r[2] * sx; d[o + 11] = dy;
    d[o + 12] = cam.u[0] * sy; d[o + 14 - 1] = cam.u[1] * sy; d[o + 14] = cam.u[2] * sy; d[o + 15] = Sky.dusk || 0;
    d[o + 16] = Sky.sun[0]; d[o + 17] = Sky.sun[1]; d[o + 18] = Sky.sun[2]; d[o + 19] = Render.time;
    d[o + 20] = Sky.moon[0]; d[o + 21] = Sky.moon[1]; d[o + 22] = Sky.moon[2]; d[o + 23] = 0;
    const mode = Render.ug ? 2 : Render.uw ? 1 : 0;
    d[o + 24] = Sky.disc[0]; d[o + 25] = Sky.disc[1]; d[o + 26] = Sky.disc[2]; d[o + 27] = mode;
    if (Render.uw) { d[o + 28] = Render.uw[2]; d[o + 29] = Render.uw[3]; d[o + 30] = Render.uw[4]; }
    else { d[o + 28] = fc; d[o + 29] = fc; d[o + 30] = fc; }
    d[o + 31] = Wind.cl[0];
    d[o + 32] = Wind.cl[1]; d[o + 33] = Glow.ok ? Glow.expo(dy) : 0; d[o + 34] = Wx.live && Wx.map ? Wx.gloom : 0; d[o + 35] = this.tgtH;
    this.cmds.push({ k: 'sky', idx });
  },

  setScene(cam, o) {
    if (this.scN >= WGPU_MAX_SCENES) return;
    const idx = this.scN++, b = idx * WGPU_SC, d = this.scData;
    const dy = Render.day;
    if (o.planet && o.fogR) {
      cam.bx = o.pc ? o.pc[0] : cam.eye[0]; cam.bz = o.pc ? o.pc[1] : cam.eye[2]; cam.bw = o.pw || o.fogR * .4;
      cam.bk = Render.planetK(o.fogR, cam.eye[1], cam.bw, Math.hypot(cam.eye[0] - cam.bx, cam.eye[2] - cam.bz));
    } else cam.bk = 0;
    if (o.pc && cam.bk > 0) Horizon.setPreview(cam, o.pc, o.fogR, o.light); else Horizon.set(cam, !o.pc, o.light);

    const shOk = !!(o.sh && Shadow.ok && this.shArrayV);
    d.set(cam.vp, b);
    d[b + 16] = cam.eye[0]; d[b + 17] = cam.eye[1]; d[b + 18] = cam.eye[2]; d[b + 19] = dy;
    d[b + 20] = Sky.L[0]; d[b + 21] = Sky.L[1]; d[b + 22] = Sky.L[2]; d[b + 23] = Render.time;
    const amb = Wx.ambient();
    d[b + 24] = amb[0]; d[b + 25] = amb[1]; d[b + 26] = amb[2]; d[b + 27] = Sky.classic ? -1 : shOk ? 1 : 0;
    d[b + 28] = Sky.dc[0]; d[b + 29] = Sky.dc[1]; d[b + 30] = Sky.dc[2]; d[b + 31] = o.clipY == null ? 1e9 : o.clipY;
    d[b + 32] = cam.bk ? cam.bx : 0; d[b + 33] = cam.bk ? cam.bz : 0; d[b + 34] = cam.bk || 0; d[b + 35] = cam.bk ? cam.bw : 0;
    { const hz = skyHz(dy * Wx.fog()); d[b + 36] = hz[0]; d[b + 37] = hz[1]; d[b + 38] = hz[2]; }   // the colour of the sky at the horizon (THE WORLD HAS NO FOG OF WAR, 20_gl.js)
    if (o.planet && o.fogR) { d[b + 39] = 1e9; d[b + 43] = 0; }
    else if (o.fogR) { d[b + 39] = o.fogR; d[b + 43] = 0; }
    else { d[b + 39] = 1e9; d[b + 43] = o.fog == null ? .0012 : o.fog; }
    if (o.pc) { d[b + 40] = o.pc[0]; d[b + 41] = LG; d[b + 42] = o.pc[1]; }
    else { d[b + 40] = cam.eye[0]; d[b + 41] = cam.eye[1]; d[b + 42] = cam.eye[2]; }
    d.set(Wind.u, b + 44);
    Glow.init();
    d[b + 48] = Wind.ph[0]; d[b + 49] = Wind.ph[1]; d[b + 50] = Glow.ok ? 1 / GLOW.gamma : 0; d[b + 51] = Glow.expo(dy);

    const lv = o.light && o.light.lv, lok = !!(lv && lv._wview);
    d[b + 52] = lok ? lv.sx : 1; d[b + 53] = lok ? lv.sy : 1; d[b + 54] = lok ? lv.sz : 1; d[b + 55] = lok ? 1 : 0;
    d[b + 56] = lok ? lv.tx : 0; d[b + 57] = lok ? lv.ty : 0; d[b + 58] = lok ? lv.tz : 0; d[b + 59] = cam.ortho ? 48 : 6;
    d[b + 60] = lok ? lmod(lv.tx, lv.sx) : 0; d[b + 61] = lok ? lmod(lv.tz, lv.sz) : 0;
    d[b + 62] = o.uw ? o.uw[0] : 0; d[b + 63] = o.uw ? 1 : 0;
    if (o.uw) { d[b + 64] = o.uw[2]; d[b + 65] = o.uw[3]; d[b + 66] = o.uw[4]; d[b + 67] = o.uw[1]; }
    else { d[b + 64] = d[b + 65] = d[b + 66] = d[b + 67] = 0; }
    if (o.cut) { d.set(o.cut, b + 68); if (o.cut2) d.set(o.cut2, b + 72); else d.fill(0, b + 72, b + 76); }
    else d.fill(0, b + 68, b + 76);
    if (o.grid) d.set(o.grid, b + 76); else d.fill(0, b + 76, b + 80);

    if (shOk) {
      d.set(Shadow.M, b + 80);
      d.set(Shadow.P, b + 144);
      d.set(Shadow.Lr, b + 160);
      d[b + 164] = Shadow.Nr[0]; d[b + 165] = Shadow.Nr[1]; d[b + 166] = Shadow.Nr[2];
    } else d.fill(0, b + 80, b + 167);
    d[b + 167] = typeof Neon !== 'undefined' ? Neon.clock() : 0;

    const wxOn = !!(Wx.live && Wx.map && this.wxView);
    if (wxOn) {
      d[b + 168] = Wx.nl; d[b + 169] = Wx.r || 0; d[b + 170] = Wx.snow || 0; d[b + 171] = Wx.live;
      const cn = Wx.corners(cam);
      for (let l = 0; l < 5; l++) {
        const lo = b + 172 + l * 4;
        if (l < Wx.nl) { d[lo] = cn[l * 3]; d[lo + 1] = cn[l * 3 + 1]; d[lo + 2] = cn[l * 3 + 2]; d[lo + 3] = 0; }
        else d.fill(0, lo, lo + 4);
      }
    } else d.fill(0, b + 168, b + 192);
    d.set(Wind.gs, b + 192); d.set(Wind.gf, b + 208); d.set(Wind.wv, b + 212); d.set(Grass.part, b + 224);   // the wind and who walks through the plants
    d.set(Blade.lens(cam), b + 256); d.set(Blade.sunB(), b + 260); d[b + 263] = Blade.ground(cam);

    this.curM.set(M_BLOCK); this.curBoneN = 0;
    this.curLod[0] = 0; this.curLod[1] = 1e9; this.curLod[2] = 0; this.curLod[3] = 0; this.curLod[4] = 0;
    this.curOwn[0] = 0; this.curOwn[1] = 0; this.curOwn[2] = 0; this.curOwn[3] = 0;
    this.curTint[0] = this.curTint[1] = this.curTint[2] = this.curTint[3] = 0;
    this.curAlpha = 1; this.curShow = 1; this.curLit = 1; this.curCov = 0;
    this.curSc = idx;
    this.cmds.push({ k: 'scene', idx, light: lok ? lv._wview : null, land: o.light && o.light.inf ? o.light : null });
  },

  drawQMesh(qm, q0) {
    const trans = q0 > 0 || !(qm.nq + qm.ns || qm.gm);
    const nq = trans ? qm.nt : qm.nq;
    if (nq > 0 && this.qN < WGPU_MAX_Q) {
      const vb = this.vbo(qm);
      if (vb) {
        const qi = this.qN++, o = qi * 28, d = this.qData;
        d.set(this.curM, o);
        d[o + 16] = this.curLod[0]; d[o + 17] = this.curLod[1]; d[o + 18] = qm.near ? 1 : 0; d[o + 19] = trans || this.curBlend ? 1 : 0;
        d[o + 20] = this.curLod[2]; d[o + 21] = this.curLod[3]; d[o + 22] = this.curLod[4]; d[o + 23] = 0;
        d[o + 24] = this.curOwn[0]; d[o + 25] = this.curOwn[1]; d[o + 26] = this.curOwn[2]; d[o + 27] = this.curOwn[3];
        this.pushCmd({ k: 'q', vb, q0: trans ? qm.nq : 0, nq, qi, blend: trans || this.curBlend });
        Stats.draws++; Stats.tris += nq * 2;
      }
    }
    if (!trans) {
      if (qm.sm && qm.ns) qm.sm.draw(0, qm.ns);
      if (qm.gm) qm.gm.draw();
    }
  },

  // n records of grass (BladeBuf) from one on, nv vertices each; org: Blade.draw. It ends where the land under it does (setLod, setOwn)
  drawBlade(m, from, n, nv, org) {
    const vb = this.qN < WGPU_MAX_Q && this.vbo(m); if (!vb) return;
    const qi = this.qN++, o = qi * 28, d = this.qData;
    d.set(M_BLOCK, o); d[o + 16] = 0; d[o + 17] = this.curLod[1]; d[o + 18] = 1; d[o + 19] = 0;
    for (let i = 0; i < 4; i++) { d[o + 20 + i] = org[i]; d[o + 24 + i] = this.curOwn[i]; }
    this.pushCmd({ k: 'q', vb, q0: from, nq: n, nv, qi, blend: 0 });
  },

  drawGrid(gm) {
    const vb = this.vbo(gm); if (!vb || this.mN >= WGPU_MAX_M) return;
    const ii = this.mN++, o = ii * 200, d = this.mData;
    for (let b = 0; b < 8; b++) d.set(this.curM, o + b * 16);
    d[o + 192] = 0; d[o + 193] = 0; d[o + 194] = 0; d[o + 195] = 0;
    d[o + 196] = 1; d[o + 197] = 1; d[o + 198] = 1; d[o + 199] = 0;
    this.pushCmd({ k: 'grid', vb, ii });
    Stats.draws++; Stats.tris += GRID_N * GRID_N * 2;
  },

  drawMesh(m, q0, n, mats, count) {
    const vb = this.vbo(m); if (!vb || this.mN + count > WGPU_MAX_M) return;
    this.quadIdx(m.nq);
    const base = this.mN, d = this.mData;
    for (let c = 0; c < count; c++) {
      const ii = this.mN++, o = ii * 200;
      if (mats) {
        const sub = mats.subarray(c * 16, c * 16 + 16);
        for (let b = 0; b < 8; b++) d.set(sub, o + b * 16);
      } else {
        d.set(this.curM, o);
        for (let b = 1; b < 8; b++) {
          if (b <= this.curBoneN) d.set(this.curBones.subarray((b - 1) * 16, b * 16), o + b * 16);
          else d.set(this.curM, o + b * 16);
        }
      }
      d.set(this.curSlots, o + 128);
      d[o + 192] = this.curTint[0]; d[o + 193] = this.curTint[1]; d[o + 194] = this.curTint[2]; d[o + 195] = this.curTint[3];
      d[o + 196] = this.curBlend ? Math.min(this.curAlpha, .78) : this.curAlpha;
      d[o + 197] = this.curShow; d[o + 198] = this.curLit; d[o + 199] = this.curCov;
    }
    this.pushCmd({ k: 'm', vb, q0, n, count, base, blend: this.curBlend || this.curAlpha < .999 });
    Stats.draws++; Stats.tris += n * 2 * count;
  },

  drawBox(cam, x, y, z, w, h, d, rgba, wire) {
    const M = this._boxM, mvp = this._boxMVP;
    M[0] = w; M[5] = h; M[10] = d; M[12] = x; M[13] = y; M[14] = z;
    M4.mul(mvp, cam.vp, M);
    this.drawBoxM(mvp, rgba, wire);
  },

  drawBoxM(mvp, rgba, wire) {
    if (this.inSh || this.fN >= WGPU_MAX_F) return;
    const ii = this.fN++, o = ii * 20, d = this.fData;
    d.set(mvp, o);
    d[o + 16] = rgba[0]; d[o + 17] = rgba[1]; d[o + 18] = rgba[2]; d[o + 19] = rgba[3] ?? 1;
    this.cmds.push({ k: 'box', ii, wire: !!wire });
    Stats.draws++;
  },

  drawSea() {},

  encodeShadowPasses(enc) {
    if (!this.shPasses.length || !this.shLayerV.length) return;
    for (let p = 0; p < this.shPasses.length; p++) {
      const sp = this.shPasses[p], view = this.shLayerV[sp.layer];
      if (!view) continue;
      const pass = enc.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: {
          view, depthClearValue: 1,
          depthLoadOp: sp.clear ? 'clear' : 'load',
          depthStoreOp: 'store',
        },
      });
      const cmds = sp.cmds;
      if (cmds && cmds.length) {
        pass.setViewport(0, 0, this.shSize, this.shSize, 0, 1);
        let curPipe = null;
        const shOff = sp.idx * 256;
        for (let i = 0; i < cmds.length; i++) {
          const c = cmds[i];
          if (c.k === 'q') {
            if (curPipe !== this.pShQ) {
              pass.setPipeline(curPipe = this.pShQ);
              pass.setBindGroup(0, this.shBG, [shOff]);
              pass.setBindGroup(1, this.qStoBG);
            }
            pass.setBindGroup(2, this.qIdxBG, [c.qi * 256]);
            pass.setVertexBuffer(0, c.vb);
            pass.draw(4, c.nq, 0, c.q0);
          } else if (c.k === 'm') {
            if (curPipe !== this.pShM) {
              pass.setPipeline(curPipe = this.pShM);
              pass.setBindGroup(0, this.shBG, [shOff]);
              pass.setBindGroup(1, this.mStoBG);
            }
            pass.setVertexBuffer(0, c.vb);
            pass.setIndexBuffer(this.qIdxBuf, 'uint32');
            pass.drawIndexed(c.n * 6, c.count, c.q0 * 6, 0, c.base);
          } else if (c.k === 'grid') {
            if (curPipe !== this.pShM) {
              pass.setPipeline(curPipe = this.pShM);
              pass.setBindGroup(0, this.shBG, [shOff]);
              pass.setBindGroup(1, this.mStoBG);
            }
            pass.setVertexBuffer(0, c.vb);
            pass.setIndexBuffer(this.gIdxBuf, 'uint16');
            pass.drawIndexed(GRID_N * GRID_N * 6, 1, 0, 0, c.ii);
          }
        }
      }
      pass.end();
    }
  },

  encodeScenePass(pass, pipes, tgtW, tgtH) {
    const dev = this.dev;
    let curPipe = null, scBG = null, scIdx = 0;
    const shV = this.shArrayV || this.defShV, wxV = this.wxView || this.defWxV;
    const applyV = (x, y, w, h) => {
      const wy = Math.max(0, tgtH - y - h);
      const vx = clamp(x, 0, tgtW - 1), vy = clamp(wy, 0, tgtH - 1);
      const vw = clamp(w, 1, tgtW - vx), vh = clamp(h, 1, tgtH - vy);
      pass.setViewport(vx, vy, vw, vh, 0, 1);
      pass.setScissorRect(vx, vy, vw, vh);
    };
    applyV(0, 0, tgtW, tgtH);

    for (let i = 0; i < this.cmds.length; i++) {
      const c = this.cmds[i];
      if (c.k === 'view') { applyV(c.x, c.y, c.w, c.h); continue; }
      if (c.k === 'sky') {
        if (curPipe !== pipes.pSky) { pass.setPipeline(curPipe = pipes.pSky); }
        pass.setBindGroup(0, this.skyBG, [c.idx * 256]);
        pass.draw(3, 1, 0, 0);
        continue;
      }
      if (c.k === 'scene') {
        scIdx = c.idx;
        const ownV = c.land ? this.syncOwnTex(c.land) : this.defOwnV;
        const ltV = c.light || this.defLightV;
        if (this._scBG && this._scDev === dev && this._scOwnV === ownV && this._scLtV === ltV && this._scShV === shV && this._scWxV === wxV) {
          scBG = this._scBG;
        } else {
          scBG = this._scBG = dev.createBindGroup({
            layout: this.scBGL,
            entries: [
              { binding: 0, resource: { buffer: this.scBuf, size: WGPU_SCU * 4 } },
              { binding: 1, resource: ownV },
              { binding: 2, resource: ltV },
              { binding: 3, resource: this.lightSmp },
              { binding: 4, resource: shV },
              { binding: 5, resource: wxV },
            ],
          });
          this._scDev = dev; this._scOwnV = ownV; this._scLtV = ltV; this._scShV = shV; this._scWxV = wxV;
        }
        curPipe = null;
        continue;
      }
      if (!scBG && (c.k === 'q' || c.k === 'm' || c.k === 'grid')) continue;
      if (c.k === 'q') {
        const wantP = c.nv ? pipes.pBl : c.blend ? pipes.pQTr : pipes.pQOp;
        if (curPipe !== wantP) {
          pass.setPipeline(curPipe = wantP);
          pass.setBindGroup(0, scBG, [scIdx * WGPU_SC * 4]);
          pass.setBindGroup(1, this.qStoBG);
        }
        pass.setBindGroup(2, this.qIdxBG, [c.qi * 256]);
        pass.setVertexBuffer(0, c.vb);
        pass.draw(c.nv || 4, c.nq, 0, c.q0);
      } else if (c.k === 'm') {
        const wantP = c.blend ? pipes.pMTr : pipes.pMOp;
        if (curPipe !== wantP) {
          pass.setPipeline(curPipe = wantP);
          pass.setBindGroup(0, scBG, [scIdx * WGPU_SC * 4]);
          pass.setBindGroup(1, this.mStoBG);
        }
        pass.setVertexBuffer(0, c.vb);
        pass.setIndexBuffer(this.qIdxBuf, 'uint32');
        pass.drawIndexed(c.n * 6, c.count, c.q0 * 6, 0, c.base);
      } else if (c.k === 'grid') {
        if (curPipe !== pipes.pMOp) {
          pass.setPipeline(curPipe = pipes.pMOp);
          pass.setBindGroup(0, scBG, [scIdx * WGPU_SC * 4]);
          pass.setBindGroup(1, this.mStoBG);
        }
        pass.setVertexBuffer(0, c.vb);
        pass.setIndexBuffer(this.gIdxBuf, 'uint16');
        pass.drawIndexed(GRID_N * GRID_N * 6, 1, 0, 0, c.ii);
      } else if (c.k === 'box') {
        const wantP = c.wire ? pipes.pFlatLine : pipes.pFlatTri;
        if (curPipe !== wantP) {
          pass.setPipeline(curPipe = wantP);
          pass.setBindGroup(0, this.flatBG);
          pass.setVertexBuffer(0, this.cubeVB);
        }
        pass.setIndexBuffer(c.wire ? this.cubeLineIB : this.cubeTriIB, 'uint16');
        pass.drawIndexed(c.wire ? 24 : 36, 1, 0, 0, c.ii);
      }
    }
  },

  uploadDynamic() {
    const q = this.dev.queue;
    for (let i = 0; i < this.scN; i++) q.writeBuffer(this.scBuf, i * WGPU_SC * 4, this.scData, i * WGPU_SC, WGPU_SCU);
    for (let i = 0; i < this.shN; i++) q.writeBuffer(this.shBuf, i * 256, this.shData, i * 64, 20);
    for (let i = 0; i < this.skyN; i++) q.writeBuffer(this.skyBuf, i * 256, this.skyData, i * 64, 36);
    if (this.qN) q.writeBuffer(this.qDrawBuf, 0, this.qData, 0, this.qN * 28);
    if (this.mN) q.writeBuffer(this.mInstBuf, 0, this.mData, 0, this.mN * 200);
    if (this.fN) q.writeBuffer(this.flatBuf, 0, this.fData, 0, this.fN * 20);
  },

  fillPostU(w, h) {
    const pu = this.postData; pu.fill(0);
    pu[0] = w; pu[1] = h; pu[2] = Render.ortho ? 0 : Render.near; pu[3] = Render.ortho || Render.far;
    pu[4] = Render.outline; pu[5] = 48; pu[6] = Glow.ok ? (this.hdr ? GLOW.bloomHdr : GLOW.bloom) * (Glow.k || 0) : 0; pu[7] = this.hdr ? 1 : 0;
    pu[8] = Render.fogD || 1e9; pu[9] = Render.ortho ? 1 : 0; pu[10] = GLOW.E; pu[11] = 0;
    const nRay = Shadow.ok && this.shArrayV && (Sky.ray[0] + Sky.ray[1] + Sky.ray[2] > .004) ? Shadow.nv : 0;
    pu[12] = Sky.ray[0]; pu[13] = Sky.ray[1]; pu[14] = Sky.ray[2]; pu[15] = nRay;
    if (nRay > 0) {
      pu[16] = Sky.L[0]; pu[17] = Sky.L[1]; pu[18] = Sky.L[2]; pu[19] = Shadow.Lr[0];
      pu[20] = Shadow.Lr[0]; pu[21] = Shadow.Lr[1];
      pu.set(Shadow.M.subarray(0, 32), 24);
      for (let i = 0; i < nRay && i < 2; i++) {
        const v = Shadow.views[i];
        pu.set(v.rect, 56 + i * 4);
        pu[64 + i * 4] = v.e[0]; pu[65 + i * 4] = v.e[1]; pu[66 + i * 4] = v.e[2]; pu[67 + i * 4] = v.z[0];
        pu[72 + i * 4] = v.f[0]; pu[73 + i * 4] = v.f[1]; pu[74 + i * 4] = v.f[2]; pu[75 + i * 4] = v.z[1];
        pu[80 + i * 4] = v.r[0]; pu[81 + i * 4] = v.r[1]; pu[82 + i * 4] = v.r[2];
        pu[88 + i * 4] = v.u[0]; pu[89 + i * 4] = v.u[1]; pu[90 + i * 4] = v.u[2];
      }
    }
    this.dev.queue.writeBuffer(this.postBuf, 0, pu);
  },

  ensureTargets(w, h) {
    if (this.colTex && this.rw === w && this.rh === h) return;
    this.gone(this.colTex); this.gone(this.depTex);
    this.rw = w; this.rh = h;
    this.colTex = this.dev.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.colView = this.colTex.createView();
    this.depTex = this.dev.createTexture({ size: [w, h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.depView = this.depTex.createView();
    this.postBG = null;
  },

  frame(t, dt) {
    const dev = this.dev; if (!dev) return false;
    if (VR.mode === 'xr' && VR.xrGpu && VR.projLayer) return this.frameXR(t, dt);
    if (typeof RayFar !== 'undefined' && RayFar.on) RayFar.on = false;
    const rt = Render.rt, w = rt.w, h = rt.h;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    if (!this.shown) { this.cv.style.display = 'block'; this.shown = true; Hdr.hide(); }
    this.ensureTargets(w, h);
    const pipes = this.initPipes(dev, 'rgba16float');

    Shadow.nv = 0;
    this.beginRec(w, h);
    const fr0 = typeof Land !== 'undefined' ? Land.fr : 0;
    if (typeof Land !== 'undefined') Land.fr = 1;
    try { Game.draw(t, dt); } finally { this.rec = 0; this.inSh = 0; if (typeof Land !== 'undefined') Land.fr = fr0; }

    this.uploadDynamic();
    this.fillPostU(w, h);
    const shV = this.shArrayV || this.defShV;
    if (!this.postBG || this._postShV !== shV) {
      this.postBG = dev.createBindGroup({
        layout: pipes.pPost.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.colView },
          { binding: 1, resource: this.depView },
          { binding: 2, resource: shV },
          { binding: 3, resource: { buffer: this.postBuf } },
        ],
      });
      this._postShV = shV;
    }

    const enc = dev.createCommandEncoder();
    this.encodeShadowPasses(enc);
    const ts = this.qs && !this.qPend ? { querySet: this.qs, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } : undefined;
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: this.colView, clearValue: { r: .102, g: .11, b: .173, a: 1 }, loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: this.depView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
      ...(ts ? { timestampWrites: ts } : {}),
    });
    this.encodeScenePass(pass, pipes, w, h);
    pass.end();

    const outView = this.ctx.getCurrentTexture().createView();
    const ppass = enc.beginRenderPass({
      colorAttachments: [{ view: outView, clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store' }],
    });
    ppass.setPipeline(pipes.pPost);
    ppass.setBindGroup(0, this.postBG);
    ppass.draw(3, 1, 0, 0);
    ppass.end();

    if (ts) { enc.resolveQuerySet(this.qs, 0, 2, this.qResolve, 0); enc.copyBufferToBuffer(this.qResolve, 0, this.qRead, 0, 16); }
    this.send(enc);
    if (ts) {
      this.qPend = true;
      this.qRead.mapAsync(GPUMapMode.READ).then(() => {
        const u32 = new Uint32Array(this.qRead.getMappedRange());
        const ns = (u32[2] - u32[0]) + (u32[3] - u32[1]) * 4294967296;
        if (ns >= 0 && ns < 1e9) this.gpuMs = this.gpuMs < 0 ? ns / 1e6 : this.gpuMs * .85 + (ns / 1e6) * .15;
        this.qRead.unmap(); this.qPend = false;
      }, () => { this.qPend = false; });
    }
    this.active = true;
    return true;
  },

  // Zero-copy stereo WebXR rendering via XRGPUBinding (Meta Quest Browser & Apple Vision Pro Safari)
  frameXR(t, dt) {
    if (this.shown) this.hide();
    if (typeof RayFar !== 'undefined' && RayFar.on) RayFar.on = false;
    Shadow.nv = 0;
    this.beginRec(1, 1);
    const fr0 = typeof Land !== 'undefined' ? Land.fr : 0;
    if (typeof Land !== 'undefined') Land.fr = 1;
    try { Game.draw(t, dt); } finally { this.rec = 0; this.inSh = 0; if (typeof Land !== 'undefined') Land.fr = fr0; }
    this.active = true;
    return true;
  },

  drawXR(vr, cyc, scene) {
    const vs = vr.views, bind = vr.xrGpu, layer = vr.projLayer, dev = this.dev;
    if (!vs || !bind || !layer || !dev) return;
    const fmt = vr.xrFmt || 'bgra8unorm', pipes = this.initPipes(dev, fmt);
    vr.far = Render.far = Math.max(1200, vr.far || 1200);
    const c = Math.cos(vr.yaw0), s = Math.sin(vr.yaw0), G = vr.G, e = cyc.eye, eyes = vr.eyes;
    const hit = Walk.pick(innerWidth / 2, innerHeight / 2), d = clamp(hit && hit.t ? hit.t - .3 : 30, 3, 30), f = cyc.f, ds = d * .008;
    const ro = Walk.ro, pc = vr.pc; pc[0] = e[0]; pc[1] = e[2]; ro.pc = pc;
    const enc = dev.createCommandEncoder();
    const D = vr.dbg; if (D) { D.frames++; D.eyes = vs.length; }
    if (this.shPasses.length) this.encodeShadowPasses(enc);
    const eyeCmds = [];

    for (let i = 0; i < vs.length && i < 2; i++) {
      const v = vs[i], sub = bind.getViewSubImage(layer, v);
      if (!sub || !sub.colorTexture) continue;
      const vp = sub.viewport, cam = eyes[i];
      const m = v.transform.matrix;
      for (let a = 0; a < 3; a++) { const x = m[a * 4], z = m[a * 4 + 2]; G[a * 3] = x * c + z * s; G[a * 3 + 1] = m[a * 4 + 1]; G[a * 3 + 2] = -x * s + z * c; }
      const P = vr.P, M = 5 * vr.scale; P.set(v.projectionMatrix); P[14] *= M;
      cam.set(P, e[0] + (m[12] * c + m[14] * s) * M, e[1] - EYE + (m[13] + vr.yoff) * M, e[2] + (-m[12] * s + m[14] * c) * M, G);

      const tw = sub.colorTexture.width, th = sub.colorTexture.height;
      this.cmds.length = 0; this.tgtW = tw; this.tgtH = th; this.curBlend = 0;
      this.setView(vp.x, th - vp.y - vp.height, vp.width, vp.height);
      Render.cur[0] = vp.x; Render.cur[1] = th - vp.y - vp.height; Render.cur[2] = vp.width; Render.cur[3] = vp.height;
      this.drawSky(cam);
      scene(cam);
      vr.drawHands(cam, e);
      if (!Cine.on) this.drawBox(cam, e[0] + f[0] * d - ds, e[1] + f[1] * d - ds, e[2] + f[2] * d - ds, ds * 2, ds * 2, ds * 2, [1, 1, 1, .9], false);
      eyeCmds.push({ sub, tw, th, cmds: this.cmds.slice() });
      if (D && D.frames <= 3) D.size = tw + '×' + th;
    }
    this.uploadDynamic();
    for (let i = 0; i < eyeCmds.length; i++) {
      const ec = eyeCmds[i], sub = ec.sub, tw = ec.tw, th = ec.th;
      this.cmds = ec.cmds;
      const viewDesc = sub.imageIndex != null && sub.colorTexture.depthOrArrayLayers > 1
        ? { dimension: '2d', baseArrayLayer: sub.imageIndex, arrayLayerCount: 1 }
        : { dimension: '2d' };
      const colV = sub.colorTexture.createView(viewDesc);
      let depV = null;
      if (sub.depthStencilTexture) {
        depV = sub.depthStencilTexture.createView(viewDesc);
      } else {
        if (!this.xrDepTex || this.xrW !== tw || this.xrH !== th) {
          this.gone(this.xrDepTex);
          this.xrW = tw; this.xrH = th;
          this.xrDepTex = dev.createTexture({ size: [tw, th], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
          this.xrDepView = this.xrDepTex.createView();
        }
        depV = this.xrDepView;
      }
      const loadOp = sub.imageIndex === 0 || sub.colorTexture.depthOrArrayLayers > 1 || i === 0 ? 'clear' : 'load';
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: colV, clearValue: { r: .102, g: .11, b: .173, a: 1 }, loadOp, storeOp: 'store' }],
        depthStencilAttachment: { view: depV, depthClearValue: 1, depthLoadOp: loadOp, depthStoreOp: 'store' },
      });
      this.encodeScenePass(pass, pipes, tw, th);
      pass.end();
    }
    this.cmds = [];
    ro.pc = null;
    this.send(enc);
  },
};
