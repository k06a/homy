// ---------- what the eye makes out: one law of sight by size (docs/ARCHITECTURE.md "One law of sight") ----------
// CONTRACT. A thing s cells across, d cells from the eye, covers s·f / d pixels of the game (f: the focal length of the picture in
// pixels, the height of the picture over 2·tan(fov / 2)). That one number decides what is shown, for the land and for whatever has a
// body alike, and nothing here is tuned for a kind:
//   Vis.px(s, d)      the pixels the thing covers;
//   Vis.far(s)        how far it is worth showing: where it covers half the error the land allows itself (= s·Vis.k cells);
//   Vis.size(c)       the size of a body: the larger of its footprint and its height, in cells;
//   Vis.spawnR(size)  the spawn/hold circle radius for entities of physical size `size` cells (scaled by screen & device budget);
//   Vis.capOf(unit)   the draw distance cap for `unit` derived from its physical dimensions.
const VIS = { band: .15, born: .45, gone: .35, near: 12, K0: 420 };
const Vis = {
  f: 630, k: VIS.K0, fr: 0, t: 0, cur: 1, cam: null, w: null,
  live: !(typeof navigator !== 'undefined' && navigator.webdriver),
  list: [], was: [], gh: [],
  // visits every body still shown or dissolving as a ghost so model caches (Cars, Ships, Dent) do not free its mesh mid-fade
  held(fn) {
    for (let i = 0; i < this.list.length; i++) fn(this.list[i]);
    for (let i = 0; i < this.was.length; i++) fn(this.was[i]);
    for (let i = 0; i < this.gh.length; i++) fn(this.gh[i].c);
  },
  // once a frame, before the scene: cam — the camera of the view, f — its focal length in pixels, err — the pixels of error the land allows
  set(cam, f, err, dt, w) {
    if (w !== this.w) { this.w = w; this.list.length = this.was.length = this.gh.length = 0; }
    this.cam = cam; this.f = f; this.k = 2 * f / Math.max(.5, err); this.fr++; this.t += Math.min(.1, Math.max(0, dt || 0));
    const l = this.was; this.was = this.list; this.list = l; l.length = 0;
  },
  px(s, d) { return s * this.f / Math.max(d, 1e-6); },
  far(s) { return s * this.k; },
  size(c) { return Math.max(2 * (c.rad || 0), c.ht || 0, .5); },
  // device memory scaling factor (0.45 on tight mobile budgets .. 1 on desktop)
  budget() {
    const mb = typeof Mem !== 'undefined' && Mem.budget ? Mem.budget : 1024;
    return clamp(Math.sqrt(mb / 1024), .45, 1);
  },
  // spawn / simulation circle radius for any entity spawner from physical size alone
  spawnR(size) {
    const s = Math.max(.5, +size || .5), lo = VIS.near * 3;
    const hi = this.w && this.w.farR ? this.w.farR() * 1.05 : VIS.K0 * 6;
    const r = clamp(this.far(s) * this.budget(), lo, Math.max(lo, hi));
    return typeof Sim !== 'undefined' && Sim.r ? Sim.r(r) : r;
  },
  // draw distance cap of a unit/body derived from its physical dimensions (honoring any tighter unit cap)
  capOf(u) {
    if (!u) return this.spawnR(.5);
    if (u.far > 0) return u.far;
    const m = u.it && u.it.model;
    const s = Math.max(this.size(u), u.size || 0, u.len || 0, m ? Math.max(m.cw || 0, m.ch || 0, m.cd || 0) : 0);
    return Math.min(u.vis || Infinity, this.spawnR(s));
  },
  // the share shown at distance d of the limit L: all of it up to (1 - band)·L, none from L on
  band(d, L) { return clamp((L - d) / (L * VIS.band), 0, 1); },
  // the share of body c to show from d cells away
  see(c, d, cam, cap) {
    if (cam.ortho || cam.all) return 1;
    const L = Math.min(cap || 1e9, this.far(this.size(c)));
    if (cam.sh) return d < L ? c._vs || 0 : 0;
    if (d >= L) return 0;
    let s = this.band(d, L);
    const own = cam === this.cam || cam.of === this.cam;   // (of: one of the views the picture is made of: an eye, a side of the panorama)
    if (own && c._vf !== this.fr) {
      if (c._vf !== this.fr - 1) c._vb = c.whole || !this.live ? -1 : this.t;
      c._vf = this.fr; c._vd = d; this.list.push(c);
    }
    if (c._vb >= 0) { const a = (this.t - c._vb) / VIS.born; if (a < 1) s = Math.min(s, a); else c._vb = -1; }
    if (own) c._vs = s;
    return s;
  },
  put(s, pass) {
    this.cur = s;
    const v = s < 1 && pass ? s + 2 : s;
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) Wgpu.setShow(v);
    else gl.uniform1f(PM.u.uShow, v);
  },
  // after the makers have drawn their bodies: whoever was shown a frame ago and was not asked for dissolves where it stood
  ghosts(cam, fn) {
    if (cam !== this.cam && cam.of !== this.cam) return;
    const G = this.gh, fr = this.fr, first = this.gf !== fr; this.gf = fr;
    const alive = c => {
      if (!c || !c.inst) return false;
      const it = c.inst.it; if (!it) return true;
      const m = '_model' in it ? it._model : it.model;
      return !m || !!(m._mesh || m.buf);
    };
    if (this.live && first) for (const c of this.was) {
      if (c._vf === fr || !(c._vs > .5) || c._vd < VIS.near || !alive(c)) continue;
      let put = false;
      for (const o of this.list) {
        if (Math.abs(o.x - c.x) < 2 && Math.abs(o.z - c.z) < 2 && Math.abs((o.y || 0) - (c.y || 0)) < 4) { put = true; break; }
      }
      if (!put) G.push({ c, t: this.t, s: c._vs });
    }
    for (let i = G.length - 1; i >= 0; i--) {
      const g = G[i], s = g.s * (1 - (this.t - g.t) / VIS.gone);
      if (s <= 0 || g.c._vf === fr || !alive(g.c)) { G.splice(i, 1); continue; }
      this.put(s); fn(g.c);
    }
    this.put(1);
  },
};
