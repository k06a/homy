// ---------- VR: a WebXR headset, split-screen stereo for a phone viewer (Cardboard), gyro look ----------
// The 🥽 button appears only where one of the paths works:
//   'xr'     — navigator.xr immersive-vr (Quest, Vision Pro, Android Chrome): two eyes into the headset's framebuffer;
//   'stereo' — no WebXR (iPhone): the screen is split in two with lens distortion, the head is tracked by the gyroscope;
//   'gyro'   — the same gyroscope turns the usual single view (a "window into the world": tablets, a phone without a viewer).
// The head only ever sets p.yaw / p.pitch, so walking, saving, the minimap and picking work as usual;
// the eyes get full cameras (with roll and off-centre frustums) and the scene is drawn once per eye, see Walk.scene.

// an eye: position + basis (right, up, back) + any projection matrix
class EyeCam extends Camera {
  constructor() { super(); this.sf = [0, 0, 1]; this.sx = 1; this.sy = 1; this.rect = [0, 0, 1, 1]; }
  set(P, ex, ey, ez, R) {
    const v = this.v, r = this.r, u = this.u, f = this.f, e = this.eye, sf = this.sf;
    e[0] = ex; e[1] = ey; e[2] = ez;
    r[0] = R[0]; r[1] = R[1]; r[2] = R[2]; u[0] = R[3]; u[1] = R[4]; u[2] = R[5]; f[0] = -R[6]; f[1] = -R[7]; f[2] = -R[8];
    v[0] = r[0]; v[4] = r[1]; v[8] = r[2]; v[12] = -(r[0] * ex + r[1] * ey + r[2] * ez);
    v[1] = u[0]; v[5] = u[1]; v[9] = u[2]; v[13] = -(u[0] * ex + u[1] * ey + u[2] * ez);
    v[2] = R[6]; v[6] = R[7]; v[10] = R[8]; v[14] = -(R[6] * ex + R[7] * ey + R[8] * ez);
    v[3] = 0; v[7] = 0; v[11] = 0; v[15] = 1;
    this.p.set(P); M4.mul(this.vp, this.p, v);
    // the sky is drawn from rays: the centre ray of an off-centre frustum is not the look vector
    const sx = this.sx = 1 / P[0], sy = this.sy = 1 / P[5], ox = P[8] * sx, oy = P[9] * sy;
    for (let i = 0; i < 3; i++) sf[i] = f[i] + r[i] * ox + u[i] * oy;
    this.fov = 2 * Math.atan(sy); this.aspect = sx / sy;
    const m = this.vp, pl = this.pl || (this.pl = new Float32Array(24));
    for (let i = 0; i < 4; i++) { const w = m[i * 4 + 3], a = m[i * 4], b = m[i * 4 + 1], c = m[i * 4 + 2]; pl[i] = w + a; pl[4 + i] = w - a; pl[8 + i] = w + b; pl[12 + i] = w - b; pl[16 + i] = w + c; pl[20 + i] = w - c; }
  }
}

// the final pass: an XR layer gets the picture as is (k× upscale); a phone viewer gets it bent the opposite way to its lenses
const VS_VR = `#version 300 es
out vec2 vUV;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p*2. - 1., 0., 1.); }`;
const FS_VR = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex; uniform highp sampler2D uDep;
uniform float uK, uHalf, uD, uRX;   // uRX: where the right eye starts in the low resolution picture
uniform vec2 uKK, uCY, uCX;   // distortion coefficients; lens centre y; lens centre x of the left and the right eye
uniform vec4 uTan, uRect;     // left eye: tangents (left, bottom, width, height); its rectangle in the low resolution picture
out vec4 o;
void main(){
  gl_FragDepth = .5;
  if (uD <= 0.) {   // a headset reprojects the picture by its depth (Vision Pro shows nothing without it): hand over the scene's own depth
    // one eye per draw, addressed by the interpolated position inside its viewport: a headset with foveated rendering
    // (Vision Pro) has no uniform pixel grid, so gl_FragCoord says nothing about where a fragment is
    ivec2 p = ivec2(uRect.xy + clamp(vUV, 0., .99999)*uRect.zw);
    o = vec4(texelFetch(uTex, p, 0).rgb, 1.); gl_FragDepth = min(texelFetch(uDep, p, 0).r, .99995); return;
  }
  bool rt = gl_FragCoord.x > uHalf;
  vec2 q = (gl_FragCoord.xy - vec2(rt ? uCX.y : uCX.x, uCY.x))/uD;
  float r2 = dot(q, q);
  q *= 1. + uKK.x*r2 + uKK.y*r2*r2;
  vec2 uv = (q - vec2(rt ? -(uTan.x + uTan.z) : uTan.x, uTan.y))/uTan.zw;   // the right eye is a mirror image of the left one
  if (uv.x < 0. || uv.y < 0. || uv.x >= 1. || uv.y >= 1. || abs(gl_FragCoord.x - uHalf) < 1.) { o = vec4(0., 0., 0., 1.); return; }
  o = vec4(texelFetch(uTex, ivec2(vec2(rt ? uRX : uRect.x, uRect.y) + uv*uRect.zw), 0).rgb, 1.);
}`;

// 3×3 rotations (column-major)
const R3 = {
  x: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; },
  y: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; },
  z: a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; },
  mul(a, b) { const o = new Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; },
};

const VR = {
  kind: '',          // what this device can do: 'xr' | 'gyro' | ''
  mode: '',          // what is on now: 'xr' | 'stereo' | 'gyro' | ''
  two: false,        // two eyes are drawn (xr, stereo)
  H: [1, 0, 0, 0, 1, 0, 0, 0, 1], have: false, cal: false,   // head basis in tracking space (right, up, back: y up, looking down −z, like WebXR)
  yaw0: 0, pit0: 0, ly: 0, lpit: 0,                            // tracking space → world turn; what the head set last frame
  eyes: [new EyeCam(), new EyeCam()], G: new Array(9), P: new Float32Array(16), pc: [0, 0],
  session: null, space: null, xf: null, views: null, far: 1200,
  held: false, pt: 0, tapT: 0, padJoy: false, padV: false, btn0: 0, snap: 0, padT: 0,
  prog: null, b: null, ov: null, wl: null,
  // Cardboard v2 viewer: lens to screen 39 mm, lenses 64 mm apart, distortion r' = r(1 + k1 r² + k2 r⁴); a CSS pixel is about 1/160 inch
  LENS: { d: 39, ipd: 64, k1: .34, k2: .55, mm: 25.4 / 160 },
  IPD: .064 * 5,     // between the eyes, in cells (a cell is 20 cm)
  // a headset: the player's size (1 — an adult, .5 — a child, 2 — a giant): eye height and the distance between the eyes grow together
  scale: clamp(+store.get('vrs', 1) || 1, .5, 2), hands: { left: null, right: null }, s0: 1, floor: false, hy: 0, yCal: null, yoff: 0,
  gest: null, ref: null, q: 0,   // gesture recognizers; how fine the pixels are now (an index into QPX, set by Quality)
  boxes: [], lp: { left: null, right: null }, ctl: { left: null, right: null }, fl: null, hp: null, jp: { left: null, right: null }, selSeen: false, M4a: new Float32Array(16), M4b: { vp: new Float32Array(16) },

  init() {
    if (window.DeviceOrientationEvent && navigator.maxTouchPoints > 0) this.kind = 'gyro';
    this.xrKind = 'immersive-vr';
    try {
      if (navigator.xr && navigator.xr.isSessionSupported) {
        navigator.xr.isSessionSupported('immersive-vr').then(ok => {
          if (ok) { this.kind = 'xr'; this.xrKind = 'immersive-vr'; this.label(); return; }
          return navigator.xr.isSessionSupported('immersive-ar').then(ar => {
            if (ar) { this.kind = 'xr'; this.xrKind = 'immersive-ar'; this.label(); }
          });
        }, () => {});
      }
    } catch (e) {}
  },
  phone() { return Math.min(screen.width, screen.height) <= 500; },
  // the button lives in the top-right row of the HUD; it is created on the first frame of a walk
  ui() {
    if (this.b || !Walk.hud || !this.kind) return;
    const b = this.b = el('<button class="btn" id="vrb">🥽</button>');
    $('#tr', Walk.hud).appendChild(b);
    b.addEventListener('click', () => this.toggle());   // a real click: motion sensors and XR sessions may only be asked for from a user gesture
    const ov = this.ov = el('<div id="vro" class="hidden"><div id="vrh"></div><button class="xb btn sm" id="vrx"><i class="xx"></i></button></div>');
    $('#ui').appendChild(ov);
    $('#vrx', ov).addEventListener('click', e => { e.stopPropagation(); this.stop(); });
    ov.addEventListener('pointerdown', e => { if (!e.target.closest('button')) this.press(true); });
    for (const ev of ['pointerup', 'pointercancel']) ov.addEventListener(ev, () => this.press(false));
    this.label();
  },
  label() { if (this.b) { this.b.classList.toggle('on', !!this.mode); this.b.title = tr('VR режим', 'VR mode'); } },
  toggle() {
    if (this.mode === 'xr') { if (this.session) this.session.end(); return; }
    if (this.kind === 'xr') return this.startXR();
    if (!this.mode) return this.startGyro();
    if (this.mode === 'gyro' && this.phone()) return this.set('stereo');
    this.stop();
  },
  set(mode) {
    const was = this.mode; this.mode = mode; this.two = mode === 'xr' || mode === 'stereo';
    this.cal = false; this.pit0 = 0; this.held = false; this.snap = 0; this.padT = now();
    this.hands.left = this.hands.right = null; this.gestures().reset();
    document.body.classList.toggle('vr', this.two);
    if (this.ov) this.ov.classList.toggle('hidden', mode !== 'stereo');
    Render.tgt = null; Render.present = null;
    if (this.two && Game.state === 'walk') { if (typeof Catalog !== 'undefined') Catalog.close(); $('#menu', Walk.hud).classList.add('hidden'); Walk.setMode('look'); }
    if (mode === 'stereo') {
      Render.tgt = { px: Render.pixel * 1.6 }; Render.present = rt => this.lens(rt);
      const h = $('#vrh', this.ov); h.textContent = tr('📱 Поверни телефон горизонтально и вставь в очки · тап — действие · держи палец — идти · двойной тап — полёт', '📱 Turn the phone sideways and put it into the viewer · tap — act · hold — walk · double tap — fly');
      h.classList.remove('hidden'); clearTimeout(this.hT); this.hT = setTimeout(() => h.classList.add('hidden'), 6000);
      try { const d = document.documentElement; if (d.requestFullscreen) d.requestFullscreen().catch(() => {}); } catch (e) {}
    } else if (was === 'stereo') { try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {} }
    if (mode === 'gyro') toast(this.phone() ? tr('🥽 Гироскоп: смотри, поворачивая телефон. Ещё раз 🥽 — режим для VR-очков', '🥽 Gyro: look around by turning the phone. Tap 🥽 again for a VR viewer') : tr('🥽 Гироскоп: смотри, поворачивая планшет', '🥽 Gyro: look around by turning the tablet'), 4000);
    if (!mode && Game.state === 'walk') { Walk.joy[0] = Walk.joy[1] = 0; Walk.keys.hold_up = Walk.keys.hold_down = false; }
    // keep the screen awake while the hands are off it
    try {
      if (mode && !this.wl && navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { if (this.mode) this.wl = l; else l.release(); }, () => {});
      if (!mode && this.wl) { this.wl.release(); this.wl = null; }
    } catch (e) {}
    this.label();
  },
  stop() {
    if (this.session) { this.session.end(); return; }
    if (this.ori) { removeEventListener('deviceorientation', this.ori); this.ori = null; }
    clearTimeout(this.noT); this.have = false; this.set('');
  },

  // --- gyroscope (iPhone / iPad have no WebXR) ---
  async startGyro() {
    const D = window.DeviceOrientationEvent;
    if (D && D.requestPermission) {   // iOS asks the player once
      let r = 'denied'; try { r = await D.requestPermission(); } catch (e) {}
      if (r !== 'granted') { toast(tr('🥽 Нужен доступ к датчикам движения (Настройки → Safari → Движение и ориентация)', '🥽 Motion sensor access is needed (Settings → Safari → Motion & Orientation)'), 5000); return; }
    }
    this.have = false;
    this.ori = e => this.onOri(e); addEventListener('deviceorientation', this.ori);
    this.noT = setTimeout(() => { if (this.mode && !this.have && !this.session) { toast(tr('🥽 Гироскоп не отвечает', '🥽 The gyroscope does not respond'), 3000); this.stop(); } }, 2500);
    this.set('gyro');
  },
  // device angles → the basis of a camera looking out of the back of the screen (the usual alpha-beta-gamma recipe, then the screen rotation)
  onOri(e) {
    if (e.beta == null || e.gamma == null) return;
    const k = Math.PI / 180, so = screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : +window.orientation || 0;
    this.H = R3.mul(R3.mul(R3.mul(R3.mul(R3.y((e.alpha || 0) * k), R3.x(e.beta * k)), R3.z(-e.gamma * k)), R3.x(-Math.PI / 2)), R3.z(-so * k));
    this.have = true;
  },

  // --- WebXR (WebGPU XRGPUBinding first for Quest & Vision Pro, clean zero-hack fallback to WebGL2 XRWebGLLayer) ---
  async startXR() {
    try {
      const cam = Walk.cam;
      this.far = Game.state === 'walk' && Walk.w && Walk.w.inf ? Math.max(1200, Walk.w.farR() * 1.15 + 400) : 1200;
      let s = null, gpuOk = false;
      this.xrGpu = null; this.projLayer = null; this.layer = null;
      if (typeof Wgpu !== 'undefined' && Wgpu.xrWant() && typeof XRGPUBinding !== 'undefined') {
        try {
          const dev = await Wgpu.ensure(true);
          s = await navigator.xr.requestSession(this.xrKind || 'immersive-vr', {
            requiredFeatures: ['webgpu'],
            optionalFeatures: ['layers', 'local-floor', 'hand-tracking'],
          });
          const bind = new XRGPUBinding(s, dev);
          const fmt = bind.getPreferredColorFormat ? bind.getPreferredColorFormat() : 'bgra8unorm';
          let proj = null;
          try {
            proj = bind.createProjectionLayer({ textureType: 'texture-array', colorFormat: fmt, depthStencilFormat: 'depth24plus' });
          } catch (eArr) {
            proj = bind.createProjectionLayer({ textureType: 'texture', colorFormat: fmt, depthStencilFormat: 'depth24plus' });
          }
          s.updateRenderState({ layers: [proj], depthNear: cam.near / 5 / this.scale, depthFar: this.far / 5 / this.scale });
          this.xrGpu = bind; this.projLayer = proj; this.xrFmt = fmt;
          gpuOk = true;
        } catch (eGpu) {
          if (s) { try { await s.end(); } catch (e2) {} s = null; }
          this.xrGpu = null; this.projLayer = null;
        }
      }
      if (!gpuOk) {
        s = await navigator.xr.requestSession(this.xrKind || 'immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
        await gl.makeXRCompatible();
        this.layer = new XRWebGLLayer(s, gl);
        s.updateRenderState({ baseLayer: this.layer, depthNear: cam.near / 5 / this.scale, depthFar: this.far / 5 / this.scale });
      }
      this.session = s;
      s.addEventListener('end', () => {
        this.session = null; this.xf = null; this.views = null; this.xrGpu = null; this.projLayer = null; this.have = false; this.set(''); this.report();
        this.raf(frame);   // the headset stops sending frames: back to the page's own loop
      });
      this.dbg = {
        t: now(), frames: 0, noPose: 0, eyes: 0, err: '', gl: '', fb: gpuOk ? 'wgpu' : '', size: '', vp: '',
        aa: this.layer ? this.layer.antialias : true, api: gpuOk ? 'webgpu(XRGPUBinding)' : 'webgl2(XRWebGLLayer)', src: '', grabs: 0, hin: '',
      };
      this.floor = true; this.yCal = null; this.hands.left = this.hands.right = null; this.gestures().reset(); this.q = 0;
      try { this.space = await s.requestReferenceSpace('local-floor'); } catch (e) { this.floor = false; this.space = await s.requestReferenceSpace('local'); }
      const stick = e => this.isCtl(e.inputSource);
      const hand = e => { const h = e.inputSource && e.inputSource.handedness; return h === 'left' || h === 'right' ? h : ''; };
      this.selSeen = false; this.boxes.length = 0; this.jp.left = this.jp.right = null;
      s.addEventListener('selectstart', e => { if (stick(e)) return; if (hand(e)) { this.selSeen = true; this.grab(hand(e), e.inputSource, e.frame); } else this.press(true); });
      s.addEventListener('selectend', e => { if (stick(e)) return; if (hand(e)) this.drop(hand(e)); else this.press(false); });
      this.have = false; this.set('xr');
      Render.present = gpuOk ? null : rt => this.toLayer(rt); this.size();
    } catch (e) {
      if (this.session) { try { this.session.end(); } catch (e2) {} }
      toast('🥽 ' + tr('VR не запустился: ', 'VR did not start: ') + (e && e.message || e), 5000);
    }
  },
  // the main loop asks for its next frame here
  // (only the latest request counts, so the loop never doubles when a session starts or ends)
  raf(fn) {
    const s = this.session, id = this.rafId = (this.rafId || 0) + 1;
    if (s && this.mode === 'xr') s.requestAnimationFrame((t, xf) => {
      if (id !== this.rafId) return;
      this.xf = xf;
      try { fn(); } catch (e) { if (this.dbg && !this.dbg.err) this.dbg.err = String(e && e.message || e); try { s.end(); } catch (e2) {} }   // nobody can read an error inside a headset: leave VR and show it
    });
    else requestAnimationFrame(() => { if (id === this.rafId) fn(); });
  },
  // the low resolution picture follows the headset's framebuffer
  // (it may change size on the fly); how fine its pixels are follows the frame rate
  size() {
    const P = this.projLayer, L = this.layer;
    const fw = P ? (P.textureWidth || 2064) * 2 : L ? L.framebufferWidth : 0;
    const fh = P ? (P.textureHeight || 2208) : L ? L.framebufferHeight : 0;
    if (!fw || !fh) return;
    const t = Render.tgt, kMin = Math.ceil(Math.sqrt(fw * fh / 12e6));
    const px = Math.min(Render.pixel * this.QPX[this.q], Math.min(fw, fh) / kMin);
    if (!t || t.w !== fw || t.h !== fh || t.px !== px) Render.tgt = { w: fw, h: fh, px };
  },
  QPX: [1.6, 2, 2.6, 3.3, 4.2, 6.8, 13.6],   // game pixels across the short side of the headset's picture, in units of the flat screen's setting
  xrPose() {
    this.views = null; const xf = this.xf; if (!xf || !this.space) return;
    this.size();
    const pose = xf.getViewerPose(this.space), D = this.dbg; if (!pose) { if (D) D.noPose++; return; }
    const m = pose.transform.matrix, H = this.H, hy = this.hy = m[13]; this.hp = [m[12], m[13], m[14]];
    // eye height: standing — the real one above the floor; seated (or no floor known) — lifted to a standing adult's 1.6 m
    if (this.yCal == null || Math.abs(hy - this.yCal) > .5) { this.yCal = hy; this.yoff = !this.floor ? 1.6 : hy < 1.35 ? 1.6 - hy : 0; }
    H[0] = m[0]; H[1] = m[1]; H[2] = m[2]; H[3] = m[4]; H[4] = m[5]; H[5] = m[6]; H[6] = m[8]; H[7] = m[9]; H[8] = m[10];
    this.views = pose.views; this.have = true;
  },

  // --- every frame, before the player moves: input and the head ---
  sync(p) {
    this.ui();
    if (!this.mode) return;
    if (this.mode === 'xr') this.xrPose();
    const t = now(), dt = Math.min(.05, (t - this.padT) / 1000); this.padT = t;
    if (!Cine.on) this.pads(p, dt);   // (in a film the viewer only looks: no stick, hand or tap acts in the world)
    if (this.mode === 'xr') { this.joints(); if (!Cine.on) { this.handsTick(p, dt); this.steer(p, dt); } }
    if (this.two) {   // a finger (or a pinch) held down walks where the eyes look; while flying, looking up or down climbs or sinks
      const go = this.held && t - this.pt > 300, k = Walk.keys;
      if (go) { Walk.joy[0] = 0; Walk.joy[1] = -1; k.hold_up = p.fly && p.pitch > .45; k.hold_down = p.fly && p.pitch < -.45; this.going = true; }
      else if (this.going) { this.going = false; Walk.joy[0] = Walk.joy[1] = 0; k.hold_up = k.hold_down = false; }
    }
    if (!this.have) return;
    const H = this.H, hy = Math.atan2(-H[6], -H[8]), hp = Math.asin(clamp(-H[7], -1, 1));
    if (!this.cal) {   // the first pose: keep looking where the player looked (a tablet also keeps its comfortable tilt)
      this.cal = true; this.yaw0 = p.yaw - hy; this.pit0 = this.mode === 'gyro' ? p.pitch - hp : 0;
    } else {           // a finger or a stick has turned the player since the last frame: the offset takes it
      this.yaw0 += p.yaw - this.ly; if (this.mode === 'gyro') this.pit0 = clamp(this.pit0 + p.pitch - this.lpit, -1.5, 1.5);
    }
    p.yaw = this.ly = hy + this.yaw0; p.pitch = this.lpit = clamp(hp + this.pit0, -1.5, 1.5);
  },
  // --- flying in a headset: the head steers (the scheme of k06a/shader-xyz's FlightController) ---
  // While the player hangs still, where the head looks is the centre. In flight the head works like a stick: turned away from the centre by
  // some angle, it keeps turning the world towards the gaze at a rate proportional to that angle, until the head comes back to the centre.
  // So a full turn needs no swivel chair: look aside, wait, look ahead again. Looking up or down climbs or sinks along the gaze (climb)
  STEER: 1.6, STEER0: .07,   // turn rate per radian of head turn, 1 / s; the dead zone around the centre, radians
  steer(p, dt) {
    const H = this.H, hy = Math.atan2(-H[6], -H[8]), go = p.fly && !Walk.ride && Game.state === 'walk' && Math.hypot(Walk.joy[0], Walk.joy[1]) > .15;
    if (!go || !this.have || this.ref == null) { this.ref = hy; return; }
    let d = hy - this.ref; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    const a = Math.abs(d) - this.STEER0; if (a > 0) p.yaw += Math.sign(d) * a * Math.min(1, this.STEER * dt);   // sync() folds this turn into yaw0
  },
  // the vertical speed of a flight along the gaze: fwd — the forward speed, cells / s; a few degrees around the horizon fly level
  climb(p, fwd) {
    if (this.mode !== 'xr' || !fwd) return 0;
    const a = Math.abs(p.pitch) - .1; return a > 0 ? Math.sign(p.pitch) * clamp(fwd * Math.tan(Math.min(a, 1.2)), -Math.abs(fwd) * 2, Math.abs(fwd) * 2) : 0;
  },
  // a held controller (a stick and buttons), as opposed to a tracked bare hand
  isCtl(s) { return !!(s && s.gamepad && s.gamepad.axes.length >= 4 && !s.hand); },
  // controllers: XR ones and ordinary gamepads paired with a phone or a tablet. XR controllers carry the full set of actions:
  //   left:  stick — walk (or drive), a click of it — run; trigger — the suggested action (get in / out, otherwise jump); grip — pickaxe size; X — undo; Y — day / night
  //   right: stick — turn in steps, up / down while flying; trigger — act where the controller points; grip — next tool; A — jump; B — fly; a click of the stick — crouch / stand up
  //   both grips held — move the hands apart / together to scale the world
  pads(p, dt) {
    let mx = 0, mz = 0, tx = 0, ty = 0, btn = 0, xr = false;
    const dz = v => Math.abs(v) < .18 ? 0 : v;
    if (this.session) {
      for (const s of this.session.inputSources) {
        if (!this.isCtl(s)) continue;
        const g = s.gamepad, L = s.handedness === 'left', o = L ? 0 : 8, B = i => g.buttons[i] && g.buttons[i].pressed;
        xr = true;
        if (L) { mx += dz(g.axes[2]); mz += dz(g.axes[3]); } else { tx += dz(g.axes[2]); ty += dz(g.axes[3]); }
        if (B(0)) btn |= 1 << o; if (B(1)) btn |= 2 << o; if (B(4)) btn |= 4 << o; if (B(5)) btn |= 8 << o; if (B(3)) btn |= 16 << o;
      }
    } else if (navigator.getGamepads) {
      for (const g of navigator.getGamepads()) {
        if (!g || !g.connected || g.axes.length < 2) continue;
        mx += dz(g.axes[0]); mz += dz(g.axes[1]); if (g.axes.length >= 4) { tx += dz(g.axes[2]); ty += dz(g.axes[3]); }
        const B = i => g.buttons[i] && g.buttons[i].pressed;
        if (B(3)) btn |= 1 << 16; if (B(0)) btn |= 2 << 16; if (B(7) || B(5)) btn |= 4 << 16; if (B(1)) btn |= 8 << 16; if (B(10)) btn |= 16 << 16;
      }
    }
    if (mx || mz) { const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } Walk.joy[0] = mx; Walk.joy[1] = mz; this.padJoy = true; }
    else if (this.padJoy) { this.padJoy = false; Walk.joy[0] = Walk.joy[1] = 0; }
    if (xr) {   // turning in 30° steps is easier on the stomach than a smooth spin
      const s = tx > .6 ? 1 : tx < -.6 ? -1 : 0; if (s && s !== this.snap) p.yaw -= s * Math.PI / 6; this.snap = s;
    } else if (tx) p.yaw -= tx * dt * 2.2;
    const k = Walk.keys;
    if (p.fly && Math.abs(ty) > .5) { k.hold_up = ty < 0; k.hold_down = ty > 0; this.padV = true; } else if (this.padV) { this.padV = false; k.hold_up = k.hold_down = false; }
    const hit = btn & ~this.btn0, rel = this.btn0 & ~btn; this.btn0 = btn;
    if (Game.state !== 'walk') return;
    if (hit & (1 << 16)) Walk.act('fly'); if (hit & (2 << 16)) Walk.jumpQ = true; if (hit & (4 << 16)) this.tap(); if (Walk.ride) Walk.keys.padHorn = !!(btn & (8 << 16) || btn & (16 << 8)); else if (hit & (8 << 16)) Walk.act('duck'); if (hit & (16 << 16)) Walk.runL = !Walk.runL;   // a click of the left stick: run until the stick is let go
    if (!xr && !rel) return;
    const B = Build, C = this.ctl;
    if (hit & 1) this.ctx();
    if (hit & 16) { Walk.runL = !Walk.runL; this.flash(Walk.runL ? '🏃' : '🚶'); }   // a click of the left stick: run until the stick is let go
    if (hit & 4) { B.undoLast(); this.flash('↩️'); }
    if (hit & 8) { if (!Net.admin()) this.flash('🔒'); else { Walk.setNight(!Walk.night); if (Net.role) Net.clockT = 0; this.flash(Walk.night ? '🌙' : '🌞'); } }   // the clock is the owner's (81_net.js admin)
    if (hit & (1 << 8)) { const c = C.right; if (c) this.tap(c.d, c.o); else this.tap(); }
    if (hit & (4 << 8)) Walk.jumpQ = true;
    if (hit & (16 << 8) && !Walk.ride) { Walk.act('duck'); this.flash(Walk.duck ? '⤵️' : '⤴️'); }
    if (hit & (8 << 8)) { Walk.act('fly'); this.flash(p.fly ? '🪽' : '🚶'); }
    // grips: both held scale the world (see handsTick); a short press of one changes the tool or the pickaxe size
    for (const [hd, m] of [['left', 2], ['right', 2 << 8]]) {
      if (hit & m) this.grab(hd, null, null, 'grip');
      if (rel & m && this.hands[hd] && this.hands[hd].ctl) this.drop(hd);
    }
  },
  // the one suggested action of the moment: get into / out of a vehicle that is within reach, otherwise jump
  ctxEmo() {
    if (typeof Drive === 'undefined') return '';
    if (Walk.ride) return '🚪';
    const n = Drive.near; if (!n) return Leash.emo() || Under.emo() || Sit.emo();   // no vehicle: a pet to take on the leash (or to let go), a seat within reach, or standing up from one
    return TOWN_EMO[Drive.what(n)] || '🚗';
  },
  ctx() { if (Game.state !== 'walk') return; const e = this.ctxEmo(); if (e && e === Leash.emo()) Leash.toggle(); else if (e && e === Under.emo()) Under.toggle(); else if (e) Walk.act('ride'); else Walk.jumpQ = true; },
  // a sign floating in front of the player for a moment (nothing of the page's own interface is visible inside a headset)
  flash(e, n) { this.fl = { e, n: n || 0, t: now() }; },
  // --- bare hands in a headset (Vision Pro, Quest without controllers): a pinch is a "select" that lasts while the fingers stay together ---
  //   left hand:  pinch and drag — a joystick in the air (walk and strafe, or drive); dragged farther, about 10 cm — run
  //   right hand: pinch and drag sideways — turn, up / down — climb / sink while flying
  //   either hand: two quick pinches — the one suggested action (get in / out when a vehicle is within reach, otherwise jump)
  //   both hands: pinch and move them apart / together — the world grows / shrinks (the player becomes a child … a giant)
  // Bare hands hold no tools: building and digging in VR need controllers (see pads)
  grab(hd, src, frame, kind) {
    if (Cine.on) return;
    if (this.hands[hd]) this.lose(hd);
    const h = this.hands[hd] = { hand: hd, kind: kind || 'pinch', ctl: kind === 'grip', src }, D = this.dbg;
    this.gestures().down(h);
    if (D && !h.ctl) { D.grabs++; D.hin = src ? src.targetRayMode + '/' + (src.gripSpace ? 'grip' : 'ray') : 'joints'; }
  },
  drop(hd) { const h = this.hands[hd]; if (h) { this.hands[hd] = null; this.gest.up(h); } },
  lose(hd) { const h = this.hands[hd]; if (h) { this.hands[hd] = null; this.gest.drop(h); } },   // tracking lost: not a tap
  // What the hands mean, as gesture recognizers (see 76_gest.js). Pans wait for the double tap to give up on their pinch and stop when
  // the two-hand zoom begins; the zoom waits for the tap as well, so two quick pinches while the other hand walks stay a double tap
  gestures() {
    if (this.gest) return this.gest;
    const k = Walk.keys, tap = new GTap({ kind: 'pinch', taps: 2 }), gtap = new GTap({ kind: 'grip', maxDur: 600, maxMove: .08 }), zoom = new GZoom();
    const walk = new GPan({ kind: 'pinch', hand: 'left' }), turn = new GPan({ kind: 'pinch', hand: 'right' });
    const G = this.gest = new Gestures().add(tap, gtap, zoom, walk, turn);
    for (const g of [walk, turn]) G.requireToFail(g, tap).requireToFail(g, zoom);
    G.requireToFail(zoom, tap).requireToFail(gtap, zoom);
    tap.onEnded = () => this.ctx();
    gtap.onEnded = p => {
      const B = Build; if (Game.state !== 'walk') return;
      if (p.hand === 'right') { const o = ['look', 'add', 'del', 'paint'], n = o[(o.indexOf(B.mode) + 1) % 4]; Walk.setMode(n); this.flash({ look: '👆', add: '🧱', del: '⛏️', paint: '🎨' }[n]); }
      else if (B.mode === 'boom') { Boom.setPow(Boom.pow % BOOM.top + 1); this.flash('🧨', Boom.pow); }
      else { B.setDig(B.dig % 8 + 1); this.flash('⛏️', B.dig); }
    };
    // How far the hand was dragged, sideways and forward, in units of a full deflection (7 cm). A drag is a move of the hand both in the room
    // and against the head: measured in the room alone, turning the whole body carries the hand along and reads as a drag; measured against
    // the head alone, looking around with a still hand does. So both are taken (see handsTick) and the smaller one counts, when they agree in sign
    const ax = p => {
      if (!p.a0) return [0, 0];
      const dx = p.p[0] - p.o[0], dz = p.p[2] - p.o[2], a = p.a0, pick = (u, v) => u * v <= 0 ? 0 : Math.abs(u) < Math.abs(v) ? u : v;
      // forward is simpler: how much farther from the head the hand is now. Neither a turn of the head nor one of the body changes that,
      // so the push holds while the head steers the flight (see steer)
      return [pick(dx * a[0] + dz * a[1], p.l[0] - p.l0[0]) / .07, (p.r - p.r0) / .07];
    };
    // a drag past one and a half full deflections (about 10 cm) runs, kept down to 1.25, like the joystick past the edge of its ring on a screen
    walk.onChanged = p => { let [jx, jf] = ax(p); const l = Math.hypot(jx, jf); Walk.jr = l > (Walk.jr ? 1.25 : 1.5); if (l < .2) jx = jf = 0; else if (l > 1) { jx /= l; jf /= l; } Walk.joy[0] = jx; Walk.joy[1] = -jf; };
    walk.onEnded = walk.onCancelled = () => { Walk.joy[0] = Walk.joy[1] = 0; Walk.jr = false; };
    turn.onChanged = (p, dt) => {
      const tx = clamp(ax(p)[0], -1, 1), vy = p.p[1] - p.o[1], pl = Walk.p;
      if (Math.abs(tx) > .3) pl.yaw -= (tx - Math.sign(tx) * .3) / .7 * dt * 1.7;   // a smooth turn past a 2 cm dead zone, up to about 100° a second
      k.hold_up = pl.fly && vy > .04; k.hold_down = pl.fly && vy < -.04;
    };
    turn.onEnded = turn.onCancelled = () => { k.hold_up = k.hold_down = false; };
    // hands apart — the player shrinks (the world grows), hands together — the player grows
    zoom.onBegan = () => { this.s0 = this.scale; };
    zoom.onChanged = v => this.setScale(this.s0 / v);
    zoom.onEnded = zoom.onCancelled = () => store.set('vrs', +this.scale.toFixed(3));
    return G;
  },
  // --- pixel hands: tracked finger joints become little boxes in the player's own colours ---
  // (needs the "hand-tracking" permission; without it the headset just keeps showing the real hands)
  joints() {
    const B = this.boxes, xf = this.xf, D = this.dbg, T = this.tips || (this.tips = []); B.length = 0; T.length = 0; let nj = 0;
    this.ctl.left = this.ctl.right = null;
    if (!xf || !this.session) return;
    const rc = Math.cos(this.yaw0), rs = Math.sin(this.yaw0), M = 5 * this.scale, e = Walk.cam.eye;
    const W = c => [e[0] + (c[0] * rc + c[2] * rs) * M, e[1] - EYE + (c[1] + this.yoff) * M, e[2] + (-c[0] * rs + c[2] * rc) * M];   // tracking space → world cells
    for (const src of this.session.inputSources) {   // a held controller: a mitten with a sleeve, and a ray of the tool's colour
      const hd = src.handedness; if (!this.isCtl(src) || (hd !== 'left' && hd !== 'right')) continue;
      try {
        const gp = src.gripSpace && xf.getPose(src.gripSpace, this.space), rp = xf.getPose(src.targetRaySpace, this.space);
        const ax = (m, o) => [m[o], m[o + 1], m[o + 2]];
        if (gp) { const m = gp.transform.matrix, x = ax(m, 0), y = ax(m, 4), z = ax(m, 8), c = ax(m, 12);
          this.lp[hd] = [...W(c), now()];   // the hand in the world: a leash is held there (79_leash.js)
          B.push({ c: [c[0] - z[0] * .01, c[1] - z[1] * .01, c[2] - z[2] * .01], x, y, z, s: [.075, .034, .11], sh: .95 });
          B.push({ c: [c[0] + z[0] * .075, c[1] + z[1] * .075, c[2] + z[2] * .075], x, y, z, s: [.068, .05, .07], sh: 1, cuff: 1 }); }
        if (rp) { const m = rp.transform.matrix, x = ax(m, 0), y = ax(m, 4), z = ax(m, 8), c = ax(m, 12), d = [-z[0], -z[1], -z[2]];
          // the ray in world cells, for acting where the controller points
          this.ctl[hd] = { d: [d[0] * rc + d[2] * rs, d[1], -d[0] * rs + d[2] * rc], o: W(c) }; T.push([hd, W([c[0] + d[0] * .05, c[1] + d[1] * .05, c[2] + d[2] * .05])]);   // the tip of a controller plays instruments (78_jam.js)
          const col = { add: [.35, .9, .4], del: [1, .4, .3], paint: [.4, .65, 1] }[Build.mode];
          if (hd === 'right' && col) B.push({ c: [c[0] + d[0] * .45, c[1] + d[1] * .45, c[2] + d[2] * .45], x, y, z, s: [.004, .004, .8], sh: 1, col }); }
      } catch (e2) {}
    }
    if (!xf.getJointPose) return Jam.touch(T);
    const F = [['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']];
    for (const f of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) F.push([f + '-phalanx-proximal', f + '-phalanx-intermediate', f + '-phalanx-distal', f + '-tip']);
    for (const src of this.session.inputSources) {
      const hand = src.hand, hd = src.handedness; if (!hand || this.isCtl(src) || (hd !== 'left' && hd !== 'right')) continue;
      const J = {}, get = n => { if (n in J) return J[n]; let r = null; try { const sp = hand.get(n), po = sp && xf.getJointPose(sp, this.space); if (po) { r = { m: po.transform.matrix, r: po.radius || .008 }; nj++; } } catch (e) {} return J[n] = r; };
      const P = j => [j.m[12], j.m[13], j.m[14]];
      const wr = get('wrist'); if (!wr) { if (!this.selSeen && this.hands[hd] && !this.hands[hd].src && !this.hands[hd].ctl) this.lose(hd); this.jp[hd] = null; continue; }
      // a bone: a box from joint a to joint b, turned like joint b
      const bone = (a, b, k, sh) => {
        const pa = P(a), pb = P(b), d = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], l = Math.hypot(d[0], d[1], d[2]); if (l < 1e-4) return;
        const m = b.m, w = Math.max(.012, b.r * 2.1) * k, z = [d[0] / l, d[1] / l, d[2] / l];
        let x = [m[0], m[1], m[2]]; const xz = x[0] * z[0] + x[1] * z[1] + x[2] * z[2]; x = [x[0] - z[0] * xz, x[1] - z[1] * xz, x[2] - z[2] * xz];   // square the box up along the bone
        const xl = Math.hypot(x[0], x[1], x[2]); if (xl < .05) return; x = [x[0] / xl, x[1] / xl, x[2] / xl];
        const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
        B.push({ c: [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2], x, y, z, s: [w, w * .85, l + w * .25], sh });
      };
      for (let fi = 0; fi < F.length; fi++) for (let i = 0; i < 3; i++) { const a = get(F[fi][i]), b = get(F[fi][i + 1]); if (a && b) bone(a, b, 1, i === 2 ? 1.06 : 1 - i * .04); }
      for (let fi = 0; fi < F.length; fi++) { const j = get(F[fi][3]); if (j) T.push([hd + fi, W(P(j))]); }   // fingertips play instruments
      // the palm: from the wrist to the knuckles, as wide as the knuckle row; and a cuff of the sleeve behind the wrist
      const ip = get('index-finger-phalanx-proximal'), pp = get('pinky-finger-phalanx-proximal'), mp = get('middle-finger-phalanx-proximal');
      if (ip && pp && mp) {
        const a = P(wr), b = P(mp), i = P(ip), q = P(pp), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, z = [d[0] / l, d[1] / l, d[2] / l];
        let x = [i[0] - q[0], i[1] - q[1], i[2] - q[2]]; const xz = x[0] * z[0] + x[1] * z[1] + x[2] * z[2]; x = [x[0] - z[0] * xz, x[1] - z[1] * xz, x[2] - z[2] * xz];
        const wl = Math.hypot(x[0], x[1], x[2]) || 1; x = [x[0] / wl, x[1] / wl, x[2] / wl];
        const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], w = wl + .022;
        const mid = [(i[0] + q[0]) / 2, (i[1] + q[1]) / 2, (i[2] + q[2]) / 2], ox = (mid[0] - b[0]) * x[0] + (mid[1] - b[1]) * x[1] + (mid[2] - b[2]) * x[2];
        B.push({ c: [(a[0] + b[0]) / 2 + x[0] * ox, (a[1] + b[1]) / 2 + x[1] * ox, (a[2] + b[2]) / 2 + x[2] * ox], x, y, z, s: [w, .028, l + .01], sh: .93 });
        B.push({ c: [a[0] - z[0] * .045, a[1] - z[1] * .045, a[2] - z[2] * .045], x, y, z, s: [w * .82, .05, .09], sh: 1, cuff: 1 });
        this.lp[hd] = [...W([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]), now()];   // the middle of the palm: a leash is held there
      }
      // a pinch read from the joints, for headsets that send no "select" for bare hands
      const tt = get('thumb-tip'), it = get('index-finger-tip');
      if (tt && it) {
        const a = P(tt), b = P(it), d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), h = this.hands[hd];
        this.jp[hd] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        if (!this.selSeen) { if (!h && d < .016) this.grab(hd, null, null); else if (h && !h.src && d > .032) this.drop(hd); }
        else if (h && !h.src && !h.ctl) this.lose(hd);
      }
    }
    if (D && nj > (D.joints || 0)) D.joints = nj;
    Jam.touch(T);
  },
  // the colours of the player's own character (third person view): skin and sleeve
  handCols() {
    if (this.hc && this.hcMe === (Walk.me || null)) return this.hc;
    let skin = '#f2c9a0', top = '#3a5fa8';
    try {
      this.hcMe = Walk.me || null; const c = Me.look().c; skin = c[0]; top = c[2];
    } catch (e) {}
    const f = h => hex2rgb(h).map(v => v / 255);
    return this.hc = [f(skin), f(top)];
  },
  drawHands(cam, e) {
    const B = this.boxes; if (!B.length) return;
    const wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
    const c = Math.cos(this.yaw0), s = Math.sin(this.yaw0), M = 5 * this.scale, m = this.M4a, fc = this.M4b, col = this.handCols(), u = PFLAT.u, dy = .35 + .65 * Render.day;
    const rot = (v, k, o) => { m[o] = (v[0] * c + v[2] * s) * k; m[o + 1] = v[1] * k; m[o + 2] = (-v[0] * s + v[2] * c) * k; m[o + 3] = 0; };
    if (!wg) { gl.useProgram(PFLAT.p); gl.disable(gl.CULL_FACE); gl.bindVertexArray(Cube.tris); gl.uniform3f(u.uOff, 0, 0, 0); gl.uniform3f(u.uSize, 1, 1, 1); }
    for (const b of B) {
      const sx = b.s[0] * M, sy = b.s[1] * M, sz = b.s[2] * M;
      rot(b.x, sx, 0); rot(b.y, sy, 4); rot(b.z, sz, 8);
      const wx = e[0] + (b.c[0] * c + b.c[2] * s) * M, wy = e[1] - EYE + (b.c[1] + this.yoff) * M, wz = e[2] + (-b.c[0] * s + b.c[2] * c) * M;
      m[12] = wx - (m[0] + m[4] + m[8]) / 2; m[13] = wy - (m[1] + m[5] + m[9]) / 2; m[14] = wz - (m[2] + m[6] + m[10]) / 2; m[15] = 1;
      M4.mul(fc.vp, cam.vp, m);
      const k = b.col || col[b.cuff ? 1 : 0], sh = b.sh * (b.col ? 1 : dy) * (.86 + .14 * Math.abs(b.y[1]));
      if (wg) Wgpu.drawBoxM(fc.vp, [k[0] * sh, k[1] * sh, k[2] * sh, 1]);
      else {
        gl.uniformMatrix4fv(u.uVP, false, fc.vp); gl.uniform4f(u.uColor, k[0] * sh, k[1] * sh, k[2] * sh, 1);
        gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
      }
    }
    if (!wg) gl.enable(gl.CULL_FACE);
  },
  // the sign: the suggested action of two quick pinches (a vehicle within reach, the door when seated) or the latest change (tool, flying…)
  drawSign(cam, e) {
    if (Cine.on) return;   // (nothing to do in a film, so no sign of it)
    const f = this.fl, t = now(); let em = f && t - f.t < 1600 ? f.e : this.ctxEmo(), n = f && em === f.e ? f.n : 0; if (!em || !this.hp) return;
    const key = em + (n || ''), S = this.signs || (this.signs = new Map()); let tex = S.get(key);
    if (!this.PS) this.PS = compile(`#version 300 es
uniform mat4 uVP; uniform vec3 uC, uR, uU; out vec2 vUV;
void main(){ vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); vUV = vec2(q.x, 1. - q.y); gl_Position = uVP*vec4(uC + uR*(q.x*2. - 1.) + uU*(q.y*2. - 1.), 1.); }`, `#version 300 es
precision highp float; uniform sampler2D uTex; in vec2 vUV; out vec4 o;
void main(){ vec4 c = texture(uTex, vUV); if (c.a < .5) discard; o = vec4(c.rgb, 1.); }`);
    gl.activeTexture(gl.TEXTURE5);
    if (!tex) {   // an emoji (and a small number next to it) drawn once into a little texture; coarse on purpose, to sit well in a pixel world
      const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d');
      g.fillStyle = '#1c2230'; g.beginPath(); g.arc(24, 24, 23, 0, 7); g.fill(); g.fillStyle = '#fff';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '28px sans-serif'; g.fillText(em, 24, 26);
      if (n) { g.font = 'bold 22px sans-serif'; g.lineWidth = 5; g.strokeStyle = '#000'; g.fillStyle = '#fff'; g.strokeText(n, 36, 34); g.fillText(n, 36, 34); }
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); S.set(key, tex);
    } else gl.bindTexture(gl.TEXTURE_2D, tex);
    // 60 cm ahead of the head and a little below the line of sight, upright, facing the player
    const H = this.H, hp = this.hp, c = Math.cos(this.yaw0), s = Math.sin(this.yaw0), M = 5 * this.scale, u = this.PS.u;
    let fx = -H[6], fz = -H[8]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const x = hp[0] + fx * .6, y = hp[1] - .2, z = hp[2] + fz * .6, r = .05 * M, rx = -fz, rz = fx;
    gl.useProgram(this.PS.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform1i(u.uTex, 5);
    gl.uniform3f(u.uC, e[0] + (x * c + z * s) * M, e[1] - EYE + (y + this.yoff) * M, e[2] + (-x * s + z * c) * M);
    gl.uniform3f(u.uR, (rx * c + rz * s) * r, 0, (-rx * s + rz * c) * r); gl.uniform3f(u.uU, 0, r, 0);
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0);
  },
  // where the pinching hands (or the squeezed controllers) are now; the recognizers do the rest
  handsTick(p, dt) {
    const xf = this.xf, G = this.gestures();
    for (const hd of ['left', 'right']) {
      const h = this.hands[hd]; if (!h) continue; let ps = null;
      if (h.ctl) { for (const s of this.session.inputSources) if (this.isCtl(s) && s.handedness === hd) try { const po = xf && xf.getPose(s.gripSpace || s.targetRaySpace, this.space); if (po) ps = po.transform.position; } catch (e) {} }
      else if (!h.src) { const j = this.jp[hd]; if (j) ps = { x: j[0], y: j[1], z: j[2] }; }   // a pinch seen in the finger joints
      else try { const sp = h.src.gripSpace || h.src.targetRaySpace, po = sp && xf && xf.getPose(sp, this.space); if (po) ps = po.transform.position; } catch (e) {}
      if (!ps) continue;
      G.move(h, [ps.x, ps.y, ps.z]);
      // the head's level left-right / forward axes: those of the moment the pinch began (a0), and the hand against the head in today's ones (l)
      const H = this.H, hp = this.hp || [0, 0, 0], rl = Math.hypot(H[0], H[2]) || 1, fl = Math.hypot(H[6], H[8]) || 1, rx = H[0] / rl, rz = H[2] / rl, fx = -H[6] / fl, fz = -H[8] / fl;
      const dx = ps.x - hp[0], dz = ps.z - hp[2];
      h.l = [dx * rx + dz * rz, dx * fx + dz * fz]; h.r = Math.hypot(dx, dz); if (!h.a0) { h.a0 = [rx, rz, fx, fz]; h.l0 = h.l; h.r0 = h.r; }
    }
    G.tick(dt);
  },
  setScale(v) {
    v = clamp(v, .5, 2); if (v === this.scale) return; this.scale = v;
    try { if (this.session) this.session.updateRenderState({ depthNear: Walk.cam.near / 5 / v, depthFar: this.far / 5 / v }); } catch (e) {}
  },
  // a tap acts on what is in the middle of the view, or on what a ray from a controller (direction and origin in world cells) hits
  tap(d, o) {
    if (Game.state !== 'walk') return;
    if (!d) return Build.tap(Walk.pick(innerWidth / 2, innerHeight / 2, true));
    const c0 = Walk.cam, c = Object.create(c0); c.eye = o; c.ray = () => d;
    Walk.cam = c; try { Build.tap(Walk.pick(innerWidth / 2, innerHeight / 2, true)); } finally { Walk.cam = c0; }
  },
  press(down) {
    if (Cine.on) return;
    const t = now();
    if (down) { this.pt = t; this.held = true; return; }
    if (!this.held) return; this.held = false;
    if (t - this.pt >= 300 || Game.state !== 'walk') return;
    if (t - this.tapT < 400) { this.tapT = 0; Walk.act('fly'); } else { this.tapT = t; this.tap(); }
  },

  // --- two eyes ---
  // tracking space → world: a turn around the vertical axis by yaw0
  toWorld() {
    const c = Math.cos(this.yaw0), s = Math.sin(this.yaw0), H = this.H, G = this.G;
    for (let i = 0; i < 9; i += 3) { G[i] = H[i] * c + H[i + 2] * s; G[i + 1] = H[i + 1]; G[i + 2] = -H[i] * s + H[i + 2] * c; }
    return G;
  },
  draw(cyc, scene) {
    if (this.mode === 'xr' && this.xrGpu && this.projLayer && typeof Wgpu !== 'undefined' && Wgpu.rec) {
      Wgpu.drawXR(this, cyc, scene);
      return;
    }
    const rt = Render.rt, k = rt.k, e = cyc.eye, eyes = this.eyes; let n = 0; eyes[0].of = eyes[1].of = cyc;
    if (this.mode === 'xr') {
      const vs = this.views; if (!vs) return;
      Render.far = this.far;
      const c = Math.cos(this.yaw0), s = Math.sin(this.yaw0), G = this.G;
      for (const v of vs) {
        if (n > 1) break;
        const m = v.transform.matrix, vp = this.layer.getViewport(v), cam = eyes[n++], r = cam.rect; if (!vp || !vp.width) { n--; continue; }
        for (let i = 0; i < 3; i++) { const x = m[i * 4], z = m[i * 4 + 2]; G[i * 3] = x * c + z * s; G[i * 3 + 1] = m[i * 4 + 1]; G[i * 3 + 2] = -x * s + z * c; }
        // the head moves the eyes around the player's own eye point (metres → cells)
        // metres → cells: 5 for an adult; a giant's metre covers more cells, a child's fewer (eye height and eye distance scale together)
        const P = this.P, M = 5 * this.scale; P.set(v.projectionMatrix); P[14] *= M;   // the projection is in metres, the world in cells: the same depth for both
        cam.set(P, e[0] + (m[12] * c + m[14] * s) * M, e[1] - EYE + (m[13] + this.yoff) * M, e[2] + (-m[12] * s + m[14] * c) * M, G);
        cam.xv = vp;
        r[0] = Math.round(vp.x / k); r[1] = Math.round(vp.y / k); r[2] = Math.max(1, Math.round(vp.width / k)); r[3] = Math.max(1, Math.round(vp.height / k));
      }
    } else {
      const G = this.have ? this.toWorld() : ([cyc.r[0], cyc.r[1], cyc.r[2], cyc.u[0], cyc.u[1], cyc.u[2], -cyc.f[0], -cyc.f[1], -cyc.f[2]]);   // no pose yet: the usual camera
      const g = this.geom(), P = this.P, nr = cyc.near, fr = cyc.far, w2 = Math.floor(rt.w / 2);
      for (let i = 0; i < 2; i++) {
        const cam = eyes[n++], r = cam.rect, sg = i ? 1 : -1, l = i ? -(g.l + g.w) : g.l, o = sg * this.IPD / 2;
        P.fill(0); P[0] = 2 / g.w; P[5] = 2 / g.h; P[8] = (2 * l + g.w) / g.w; P[9] = (2 * g.b + g.h) / g.h; P[10] = (fr + nr) / (nr - fr); P[11] = -1; P[14] = 2 * fr * nr / (nr - fr);
        cam.set(P, e[0] + G[0] * o, e[1] + G[1] * o, e[2] + G[2] * o, G);
        r[0] = i ? rt.w - w2 : 0; r[1] = 0; r[2] = w2; r[3] = rt.h;
      }
    }
    // the dot in the middle of the view sits on whatever the player looks at
    const hit = Walk.pick(innerWidth / 2, innerHeight / 2), d = clamp(hit && hit.t ? hit.t - .3 : 30, 3, 30), f = cyc.f, ds = d * .008;
    const ro = Walk.ro, pc = this.pc; pc[0] = e[0]; pc[1] = e[2]; ro.pc = pc;   // both eyes bend the horizon around the same point
    for (let i = 0; i < n; i++) {
      const cam = eyes[i], r = cam.rect, c = Render.cur; c[0] = r[0]; c[1] = r[1]; c[2] = r[2]; c[3] = r[3];
      gl.viewport(r[0], r[1], r[2], r[3]); gl.scissor(r[0], r[1], r[2], r[3]); gl.enable(gl.SCISSOR_TEST);
      Render.sky(cam); scene(cam);
      if (this.mode === 'xr') { this.drawHands(cam, e); this.drawSign(cam, e); }
      if (Cine.on) continue;
      gl.disable(gl.DEPTH_TEST); Render.box(cam, e[0] + f[0] * d - ds, e[1] + f[1] * d - ds, e[2] + f[2] * d - ds, ds * 2, ds * 2, ds * 2, [1, 1, 1, .9]); gl.enable(gl.DEPTH_TEST);
    }
    ro.pc = null;
  },
  // phone viewer geometry in screen pixels and the tangents of the left eye's frustum
  geom() {
    const L = this.LENS, W = canvas.width, Hh = canvas.height, px = W / Math.max(1, innerWidth) / L.mm;   // screen pixels per mm
    const d = L.d * px, half = W / 2, off = Math.min(L.ipd / 2 * px, half * .8), cx = half - off, cy = Hh / 2;
    const D = r => r * (1 + L.k1 * r * r + L.k2 * r * r * r * r);
    const l = -D(cx / d), r = D(off / d), t = D(cy / d);
    return { d, half, cx, cy, l, b: -t, w: r - l, h: 2 * t };
  },
  program() {
    if (!this.prog) this.prog = compile(VS_VR, FS_VR);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(this.prog.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, Render.rt.out); gl.uniform1i(this.prog.u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, Render.rt.dep); gl.uniform1i(this.prog.u.uDep, 1);
    return this.prog.u;
  },
  lens(rt) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    const u = this.program(), g = this.geom(), L = this.LENS, r = this.eyes[0].rect;
    gl.uniform1f(u.uK, rt.k); gl.uniform1f(u.uHalf, g.half); gl.uniform1f(u.uD, g.d); gl.uniform2f(u.uKK, L.k1, L.k2);
    gl.uniform2f(u.uCX, g.cx, canvas.width - g.cx); gl.uniform2f(u.uCY, g.cy, 0); gl.uniform4f(u.uTan, g.l, g.b, g.w, g.h); gl.uniform4f(u.uRect, r[0], r[1], r[2], r[3]); gl.uniform1f(u.uRX, this.eyes[1].rect[0]);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
  },
  toLayer(rt) {
    const L = this.layer, D = this.dbg; if (!L || !this.session) return;
    const log = D && D.frames++ < 3, chk = tag => { if (log) { const er = gl.getError(); if (er && !D.gl) D.gl = tag + ' 0x' + er.toString(16); } };   // the first frames leave a trace for the report shown after leaving VR
    chk('scene'); if (D) { D.rw = rt.w; D.rh = rt.h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.framebuffer); gl.viewport(0, 0, L.framebufferWidth, L.framebufferHeight);
    const u = this.program(); chk('bind');
    gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); chk('clear');
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.disable(gl.CULL_FACE);   // colour and depth both go to the headset
    gl.uniform1f(u.uK, rt.k); gl.uniform1f(u.uD, 0);
    gl.bindVertexArray(null);
    const n = this.views ? Math.min(2, this.views.length) : 0;
    for (let i = 0; i < n; i++) {
      const cam = this.eyes[i], v = cam.xv, r = cam.rect; if (!v) continue;
      gl.viewport(v.x, v.y, v.width, v.height); gl.uniform4f(u.uRect, r[0], r[1], r[2], r[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    chk('draw');
    gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE);
    if (log) {
      const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER), vs = this.views || [];
      D.fb = st === gl.FRAMEBUFFER_COMPLETE ? 'ok' : '0x' + st.toString(16);
      D.size = L.framebufferWidth + '×' + L.framebufferHeight + '→' + rt.w + '×' + rt.h; D.eyes = vs.length;
      D.vp = vs.map(v => { const p = L.getViewport(v); return p ? [p.x, p.y, p.width, p.height].join(',') : '-'; }).join(' | ');
      D.src = [...this.session.inputSources].map(s => s.targetRayMode + (s.gamepad ? '+pad' : '')).join(',');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  // after leaving VR: a short technical line (it stays in the ☰ menu too), so a problem seen only inside a headset can be reported
  report() {
    const D = this.dbg; if (!D) return;
    const txt = this.last = `🥽 v${BUILD.n} · ${D.api || 'webgl2'} · ${D.frames} ${tr('кадров', 'frames')} / ${((now() - D.t) / 1000).toFixed(0)} s · ${D.size || '?'}${D.rw ? ' … ' + D.rw + '×' + D.rh : ''} · ${tr('глаз', 'eyes')} ${D.eyes} [${D.vp}] · fb ${D.fb || '?'} · aa ${D.aa} · ${tr('без позы', 'no pose')} ${D.noPose} · gl ${D.gl || 'ok'}${D.src ? ' · ' + D.src : ''} · ${this.floor ? 'floor' : 'local'} ${this.hy.toFixed(2)}+${this.yoff.toFixed(2)} m ×${this.scale.toFixed(2)} · ${tr('щипков', 'pinches')} ${D.grabs}${D.hin ? ' ' + D.hin : ''} · ${tr('суставов', 'joints')} ${D.joints || 0}${tr(' · качество ', ' · quality ')}${D.q || 0}/${this.QPX.length - 1} (max ${D.qmax || 0}, ↓${D.downs || 0}) · fps ${D.fps || '?'}/${D.fmax || '?'}${D.err ? ' · ⚠️ ' + D.err : ''}`;
    toast(txt, D.err || D.frames < 30 ? 15000 : 6000);
  },
};
VR.init();
