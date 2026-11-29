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
  yaw0: 0, pit0: 0, ly: 0, lp: 0,                            // tracking space → world turn; what the head set last frame
  eyes: [new EyeCam(), new EyeCam()], G: new Array(9), P: new Float32Array(16), pc: [0, 0],
  session: null, space: null, xf: null, views: null, far: 1200,
  held: false, pt: 0, tapT: 0, padJoy: false, padV: false, btn0: 0, snap: 0, padT: 0,
  prog: null, b: null, ov: null, wl: null,
  // Cardboard v2 viewer: lens to screen 39 mm, lenses 64 mm apart, distortion r' = r(1 + k1 r² + k2 r⁴); a CSS pixel is about 1/160 inch
  LENS: { d: 39, ipd: 64, k1: .34, k2: .55, mm: 25.4 / 160 },
  IPD: .064 * 5,     // between the eyes, in cells (a cell is 20 cm)

  init() {
    if (window.DeviceOrientationEvent && navigator.maxTouchPoints > 0) this.kind = 'gyro';
    try { if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) { this.kind = 'xr'; this.label(); } }, () => {}); } catch (e) {}
  },
  phone() { return Math.min(screen.width, screen.height) <= 500; },
  // the button lives in the top-right row of the HUD; it is created on the first frame of a walk
  ui() {
    if (this.b || !Walk.hud || !this.kind) return;
    const b = this.b = el('<button class="btn" id="vrb">🥽</button>');
    $('#tr', Walk.hud).appendChild(b);
    b.addEventListener('click', () => this.toggle());   // a real click: motion sensors and XR sessions may only be asked for from a user gesture
    const ov = this.ov = el('<div id="vro" class="hidden"><div id="vrh"></div><button class="btn sm" id="vrx">✕</button></div>');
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

  // --- WebXR ---
  async startXR() {
    try {
      const s = await navigator.xr.requestSession('immersive-vr');
      this.session = s;
      s.addEventListener('end', () => {
        this.session = null; this.xf = null; this.views = null; this.have = false; this.set(''); this.report();
        this.raf(frame);   // the headset stops sending frames: back to the page's own loop
      });
      await gl.makeXRCompatible();
      const cam = Walk.cam;
      this.far = Game.state === 'walk' && Walk.w && Walk.w.inf ? Math.max(1200, Walk.w.farR() * 1.15 + 400) : 1200;
      // the default layer (with depth and antialiasing) is the path every headset is tested with; near and far go in metres
      this.layer = new XRWebGLLayer(s, gl);
      s.updateRenderState({ baseLayer: this.layer, depthNear: cam.near / 5, depthFar: this.far / 5 });
      this.dbg = { t: now(), frames: 0, noPose: 0, eyes: 0, err: '', gl: '', fb: '', size: '', vp: '', aa: this.layer.antialias, src: '' };
      this.space = await s.requestReferenceSpace('local');
      // a controller with a stick: the trigger acts; bare hands or a screen tap: tap — act, hold — walk
      const stick = e => e.inputSource && e.inputSource.gamepad && e.inputSource.gamepad.axes.length >= 4;
      s.addEventListener('selectstart', e => { if (stick(e)) this.tap(); else this.press(true); });
      s.addEventListener('selectend', e => { if (!stick(e)) this.press(false); });
      s.addEventListener('squeezestart', () => { Walk.jumpQ = true; });
      this.have = false; this.set('xr');
      Render.present = rt => this.toLayer(rt); this.size();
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
  // the low resolution picture follows the headset's framebuffer (it may change size on the fly)
  size() { const L = this.layer, t = Render.tgt; if (!t || t.w !== L.framebufferWidth || t.h !== L.framebufferHeight) Render.tgt = { w: L.framebufferWidth, h: L.framebufferHeight, px: Render.pixel * 1.6 }; },
  xrPose() {
    this.views = null; const xf = this.xf; if (!xf || !this.space) return;
    this.size();
    const pose = xf.getViewerPose(this.space), D = this.dbg; if (!pose) { if (D) D.noPose++; return; }
    const m = pose.transform.matrix, H = this.H;
    H[0] = m[0]; H[1] = m[1]; H[2] = m[2]; H[3] = m[4]; H[4] = m[5]; H[5] = m[6]; H[6] = m[8]; H[7] = m[9]; H[8] = m[10];
    this.views = pose.views; this.have = true;
  },

  // --- every frame, before the player moves: input and the head ---
  sync(p) {
    this.ui();
    if (!this.mode) return;
    if (this.mode === 'xr') this.xrPose();
    const t = now(), dt = Math.min(.05, (t - this.padT) / 1000); this.padT = t;
    this.pads(p, dt);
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
      this.yaw0 += p.yaw - this.ly; if (this.mode === 'gyro') this.pit0 = clamp(this.pit0 + p.pitch - this.lp, -1.5, 1.5);
    }
    p.yaw = this.ly = hy + this.yaw0; p.pitch = this.lp = clamp(hp + this.pit0, -1.5, 1.5);
  },
  // controllers: XR ones (left stick walks, right stick turns in steps) and ordinary gamepads paired with a phone or a tablet
  pads(p, dt) {
    let mx = 0, mz = 0, tx = 0, ty = 0, btn = 0, xr = false;
    const dz = v => Math.abs(v) < .18 ? 0 : v;
    if (this.session) {
      for (const s of this.session.inputSources) {
        const g = s.gamepad; if (!g || g.axes.length < 4) continue;
        xr = true;
        if (s.handedness === 'left') { mx += dz(g.axes[2]); mz += dz(g.axes[3]); } else { tx += dz(g.axes[2]); ty += dz(g.axes[3]); }
        if (g.buttons[4] && g.buttons[4].pressed) btn |= 1;   // A / X — fly
        if (g.buttons[5] && g.buttons[5].pressed) btn |= 2;   // B / Y — jump
      }
    } else if (navigator.getGamepads) {
      for (const g of navigator.getGamepads()) {
        if (!g || !g.connected || g.axes.length < 2) continue;
        mx += dz(g.axes[0]); mz += dz(g.axes[1]); if (g.axes.length >= 4) { tx += dz(g.axes[2]); ty += dz(g.axes[3]); }
        const B = i => g.buttons[i] && g.buttons[i].pressed;
        if (B(3)) btn |= 1; if (B(0)) btn |= 2; if (B(7) || B(5)) btn |= 4;
      }
    }
    if (mx || mz) { const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } Walk.joy[0] = mx; Walk.joy[1] = mz; this.padJoy = true; }
    else if (this.padJoy) { this.padJoy = false; Walk.joy[0] = Walk.joy[1] = 0; }
    if (xr) {   // turning in 30° steps is easier on the stomach than a smooth spin
      const s = tx > .6 ? 1 : tx < -.6 ? -1 : 0; if (s && s !== this.snap) p.yaw -= s * Math.PI / 6; this.snap = s;
    } else if (tx) p.yaw -= tx * dt * 2.2;
    const k = Walk.keys;
    if (p.fly && Math.abs(ty) > .5) { k.hold_up = ty < 0; k.hold_down = ty > 0; this.padV = true; } else if (this.padV) { this.padV = false; k.hold_up = k.hold_down = false; }
    const hit = btn & ~this.btn0; this.btn0 = btn;
    if (hit & 1) Walk.act('fly'); if (hit & 2) Walk.jumpQ = true; if (hit & 4) this.tap();
  },
  // a tap acts on what is in the middle of the view; two quick taps toggle flying
  tap() { if (Game.state === 'walk') Build.tap(Walk.pick(innerWidth / 2, innerHeight / 2, true)); },
  press(down) {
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
    const rt = Render.rt, k = rt.k, e = cyc.eye, eyes = this.eyes; let n = 0;
    if (this.mode === 'xr') {
      const vs = this.views; if (!vs) return;
      Render.far = this.far;
      const c = Math.cos(this.yaw0), s = Math.sin(this.yaw0), G = this.G;
      for (const v of vs) {
        if (n > 1) break;
        const m = v.transform.matrix, vp = this.layer.getViewport(v), cam = eyes[n++], r = cam.rect; if (!vp || !vp.width) { n--; continue; }
        for (let i = 0; i < 3; i++) { const x = m[i * 4], z = m[i * 4 + 2]; G[i * 3] = x * c + z * s; G[i * 3 + 1] = m[i * 4 + 1]; G[i * 3 + 2] = -x * s + z * c; }
        // the head moves the eyes around the player's own eye point (metres → cells)
        const P = this.P; P.set(v.projectionMatrix); P[14] *= 5;   // the projection is in metres, the world in cells: the same depth for both
        cam.set(P, e[0] + (m[12] * c + m[14] * s) * 5, e[1] + m[13] * 5, e[2] + (-m[12] * s + m[14] * c) * 5, G);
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
    chk('scene');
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
    const txt = this.last = `🥽 v${BUILD.n} · ${D.frames} ${tr('кадров', 'frames')} / ${((now() - D.t) / 1000).toFixed(0)} s · ${D.size || '?'} · ${tr('глаз', 'eyes')} ${D.eyes} [${D.vp}] · fb ${D.fb || '?'} · aa ${D.aa} · ${tr('без позы', 'no pose')} ${D.noPose} · gl ${D.gl || 'ok'}${D.src ? ' · ' + D.src : ''}${D.err ? ' · ⚠️ ' + D.err : ''}`;
    toast(txt, D.err || D.frames < 30 ? 15000 : 6000);
  },
};
VR.init();
