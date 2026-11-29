// ---------- Quality: one controller that spends the frame budget ----------
// The only setting is the frame rate to hold. Everything else follows it: how far exact voxels reach, how far the
// coarser rings and the view go, how fine the pixels are (on a flat screen and in a headset alike).
//
// The method is the one dynamic-resolution systems of game engines use, adapted to what a browser can measure:
// - the measurement is the frame rate over one-second windows: WebGL has no portable GPU timer (the timer query
//   extension is missing in Safari), and with vsync a frame time says "fits" or "does not fit", not how much is spare;
// - so the spare power is found by probing, as in AIMD congestion control: one step up after two good seconds,
//   one step down after two bad ones, and a level that failed stays closed for a while (30 s, doubling each time),
//   which stops the picture from "breathing" between two levels;
// - a level is judged only when its detail has finished loading, and the second after a change is not counted;
// - one ladder for all knobs instead of several controllers that could fight each other.
const Quality = {
  // level → [pixels across the short side (flat screen), VR pixel level, extra tiles of exact voxels (beyond 3×3, up to 7×7),
  //          extra radius of the 0.8 m ring in cells, view distance in cells (5 cells = 1 m)]
  L: [
    [180, 0, 0, 0, 600],
    [240, 1, 0, 0, 1000],
    [300, 2, 4, 32, 1500],
    [300, 2, 9, 64, 2000],
    [360, 3, 16, 128, 2600],
    [420, 3, 24, 192, 3300],
    [480, 4, 32, 256, 4100],
    [540, 4, 40, 288, 5000],
    [630, 5, 40, 288, 5000],
    [720, 6, 40, 288, 5000],
  ],
  STOPS: [0, 30, 45, 60, 90, 120],   // 0 — automatic: 60 on a flat screen (or all the display can do, if less), the headset's own rate in VR
  min: store.get('fpsmin', 0), lvl: clamp(store.get('qlvl', 3), 0, 9), lock: navigator.webdriver ? 2 : null,   // automated runs get one fixed level: pictures must not depend on the speed of the machine
  own: true,                         // VR.pace() stands down: the pixel level of the headset is set from here
  vr: false, t: 0, n: 0, w: 0, best: 0, fps: 0, good: 0, bad: 0, skip: true, cap: 9, capT: 0, wait: 30000, downs: 0,
  cur() { return this.L[this.lock != null ? this.lock : this.lvl]; },
  target() { const b = Math.max(this.best, 60);   // every display does 60 or more: a slow device must not pass off its own slowness as the display rate
    return this.min ? Math.min(this.min, b) : this.vr ? b : Math.min(60, b); },
  // how long the world may build per frame: a third of the frame, so loading itself does not break the rate
  loadMs() { return clamp(330 / this.target(), 2.5, 8); },
  stops() { const b = Math.max(60, this.best + 5); return this.STOPS.filter(s => s <= b); },
  set(n) { this.lvl = n; this.skip = true; this.good = this.bad = 0; store.set(this.vr ? 'qlvlvr' : 'qlvl', n); },
  // called once per frame (page frames and headset frames alike)
  tick(t, dt) {
    const vr = VR.mode === 'xr', w = Game.state === 'walk' && Walk.w && Walk.w.inf ? Walk.w : null;
    if (vr !== this.vr) {   // another display: its own best rate and its own remembered level; a headset starts from the bottom to show its real rate
      this.vr = vr; this.best = 0; this.w = 0; this.t = t; this.n = 0; this.cap = 9; this.capT = 0; this.wait = 30000;
      this.keep = clamp(store.get(vr ? 'qlvlvr' : 'qlvl', 3), 0, 9); this.lvl = vr ? 0 : this.keep; this.skip = true; this.good = this.bad = 0;
    }
    const c = this.cur();
    if (vr) VR.q = Math.min(c[1], VR.QPX.length - 1); else Render.pixel = c[0];
    if (w) { w.xN = c[2]; const d = c[4] - w.fogR, s = Math.max(60, Math.abs(d)) * dt; w.fogR = Math.abs(d) < s ? c[4] : w.fogR + Math.sign(d) * s; }   // the fog moves to its new distance smoothly
    this.n++;
    if (t - this.t < 1000) return;
    const fps = this.fps = this.n * 1000 / (t - this.t); this.t = t; this.n = 0; this.w++;
    if (VR.dbg) { const D = VR.dbg; D.fps = Math.round(fps); D.q = VR.q; D.qmax = Math.max(D.qmax || 0, VR.q); D.fmax = Math.round(this.best); D.downs = this.downs; }
    if (this.lock != null || !w || document.hidden || fps > 250) return;
    if (this.skip) { this.skip = false; return; }
    if (fps > this.best) this.best = fps;
    if (vr && this.w === 3 && this.lvl === 0 && this.keep > 1) { this.set(this.keep - 1); return; }   // the rate of the headset is known: back near the level it held last time
    const T = this.target(), idle = w._idle;
    if (fps < T * .85) { this.good = 0; this.bad++; } else { this.bad = 0; this.good = fps >= T * .93 && idle ? this.good + 1 : 0; }
    if (this.cap < 9 && t > this.capT) this.cap++;   // time to try the closed level again
    if (this.bad >= (idle ? 2 : 3) && this.lvl > 0) { this.cap = this.lvl - 1; this.capT = t + this.wait; this.wait = Math.min(this.wait * 2, 480000); this.downs++; this.set(this.lvl - 1); }
    else if (this.good >= 2 && this.lvl < this.cap) this.set(this.lvl + 1);
  },
};
