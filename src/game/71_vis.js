// ---------- what the eye makes out: one law of sight by size (docs/ARCHITECTURE.md "One law of sight") ----------
// CONTRACT. A thing s cells across, d cells from the eye, covers s·f / d pixels of the game (f: the focal length of the picture in
// pixels, the height of the picture over 2·tan(fov / 2)). That one number decides what is shown, for the land and for whatever has a
// body alike, and nothing here is tuned for a kind:
//   Vis.px(s, d)   the pixels the thing covers;
//   Vis.far(s)     how far it is worth showing: where it covers half the error the land allows itself (Quality.err(): a far level of
//                  the land ends where its cube covers that much, Land.lodR). = s·Vis.k cells, Vis.k = 2·f / err;
//   Vis.size(c)    the size of a body: the larger of its footprint and its height, in cells.
// NOTHING APPEARS OR GOES IN ONE FRAME. Where the eye could not tell, nothing needs hiding: a body at Vis.far covers a pixel. But a
// device cannot hold every body out to there, so the makers of bodies keep nearer circles of their own (a budget, tools/vis.test.mjs
// counts them and the count only goes down), and there a body is tens of pixels tall when it is made. So whatever draws a body asks
//   Vis.see(c, d, cam, cap)   the share of the body to show, 0..1 (cap: a nearer limit of its maker, cells);
//   Vis.put(share, pass) before it draws and Vis.put(1) after: FS_MAIN keeps that share of the pixels by an ordered dither (uShow)
//   and marks them, so that FS_POST draws no outline round every pixel of the dither,
// and the share is continuous in the distance and in time: it rises over the last VIS.band of the limit, a body that came into being
// inside the limit dissolves in over VIS.born seconds, and one that was taken away while it was shown dissolves out over VIS.gone
// (Vis.ghosts, drawn once a frame after the makers). Its shadow is cast by the same share of it (a ghost casts none). Two frames next to each other never differ by a whole body.
// A body that takes the place of a stand-in already shown (a living car for the far box of the stream) says c.whole = 1 and is whole
// at once; a body that takes the place of another on the same spot (the states of a traffic light) leaves no ghost.
// Under a camera that looks straight down (the map) or shows everything (cam.all) the share is 1: nothing fades in a picture taken on purpose.
const VIS = { band: .15, born: .45, gone: .35, near: 12, K0: 420 };
const Vis = {
  f: 630, k: VIS.K0, fr: 0, t: 0, cur: 1, cam: null, w: null, live: !(typeof navigator !== 'undefined' && navigator.webdriver),   // live: fades in time (off under automation, where pictures are taken right after a thing is made; a test sets it)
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
  // the share shown at distance d of the limit L: all of it up to (1 - band)·L, none from L on
  band(d, L) { return clamp((L - d) / (L * VIS.band), 0, 1); },
  // the share of body c to show from d cells away (see the contract). The view's own camera keeps the books: when the body was first
  // within its limit (c._vb), the frame it was last asked for (c._vf), the share and the distance it had (c._vs, c._vd).
  see(c, d, cam, cap) {
    if (cam.ortho || cam.all) return 1;
    const L = Math.min(cap || 1e9, this.far(this.size(c)));
    if (cam.sh) return d < L ? c._vs || 0 : 0;   // a shadow is cast by what is shown: the same share of it, by the same dither in the map of the light
    if (d >= L) return 0;
    let s = this.band(d, L);
    if (cam === this.cam && c._vf !== this.fr) {
      if (c._vf !== this.fr - 1) c._vb = c.whole || !this.live ? -1 : this.t;   // it was not here a frame ago
      c._vf = this.fr; c._vd = d; this.list.push(c);
    }
    if (c._vb >= 0) { const a = (this.t - c._vb) / VIS.born; if (a < 1) s = Math.min(s, a); else c._vb = -1; }
    if (cam === this.cam) c._vs = s;
    return s;
  },
  put(s, pass) { this.cur = s; gl.uniform1f(PM.u.uShow, s < 1 && pass ? s + 2 : s); },   // pass 1: the see-through parts (their alpha is the blend: no mark for the outlines)
  // after the makers have drawn their bodies (the view's camera, the first pass): whoever was shown a frame ago and was not asked for
  // in this one has been taken away, and dissolves where it stood. fn(c): draws body c as it was (its matrix is still in c.inst.M)
  ghosts(cam, fn) {
    if (cam !== this.cam) return;
    const G = this.gh, fr = this.fr;
    const alive = c => {
      if (!c || !c.inst) return false;
      const it = c.inst.it; if (!it) return true;
      const m = '_model' in it ? it._model : it.model;
      return !m || !!(m._mesh || m.buf);
    };
    if (this.live) for (const c of this.was) {
      if (c._vf === fr || !(c._vs > .5) || c._vd < VIS.near || !alive(c)) continue;
      let put = false; for (const o of this.list) if (Math.abs(o.x - c.x) < 2 && Math.abs(o.z - c.z) < 2 && Math.abs((o.y || 0) - (c.y || 0)) < 4) { put = true; break; }   // another stands in its place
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
