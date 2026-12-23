// ---------- Quality: one controller that spends the frame budget ----------
// The only setting is the frame rate to hold. Everything else follows it: how far exact voxels and every coarser ring
// reach, how far the view goes, how fine the pixels are (on a flat screen and in a headset alike).
//
// The method is the one dynamic-resolution systems of game engines use, adapted to what a browser can measure:
// - the measurement is the frame rate over one-second windows: WebGL has no portable GPU timer (the timer query
//   extension is missing in Safari), and with vsync a frame time says "fits" or "does not fit", not how much is spare;
// - so the spare power is found by probing, as in AIMD congestion control: one step up after two good seconds,
//   one step down after two bad ones, and a level that failed stays closed for a while (30 s, doubling each time),
//   which stops the picture from "breathing" between two levels;
// - a level is judged only when its detail has finished loading, and the second after a change is not counted;
// - one number for all knobs instead of several controllers that could fight each other.
const Quality = {
  // One real number, q, is the whole quality. Everything else is a smooth formula of it, with no table and no top level:
  //   err()  — how many pixels a far cube may cover: always what the eye resolves (fine), never traded for speed. Detail drops only
  //            where it is already too small to see; all the far rings follow from it (Land.lodR): a cube twice as big starts twice as far;
  //   view() — the view distance: 120 m at q = 0, doubles every 2 steps;
  //   px()   — pixels across the short side of the picture, doubles every 3 steps (every 2 in a headset), up to what the display has.
  //            On a flat screen it is counted from the size of the window, not as a fixed number: a game pixel must look the same
  //            size on a phone and on a big monitor (0.45 of the CSS pixels at q = 0, all the device pixels around q = 5 to 7).
  // q stops growing only where both have nothing more to give (native pixels, the far limit). The quality moves the pixels and the
  // distance only: the far cubes are measured in those pixels, so with fewer pixels they grow with them and stay just as invisible.
  QMAX: 16,
  HOLD: 30,   // the rate the frame counter of the menu names as enough; nothing is given up for it on a flat screen (tick)
  min: 30, seen: 0, q: clamp(+store.get('qv', 5) || 0, 0, Mem.died ? 1 : Mem.small() ? 4 : 16), lock: navigator.webdriver ? 3 : null,   // automated runs get one fixed quality: pictures must not depend on the speed of the machine
  own: true,                         // VR.pace() stands down: the pixels of the headset are set from here
  vr: false, t: 0, n: 0, w: 0, best: 0, fps: 0, good: 0, bad: 0, skip: true, cap: 99, capT: 0, wait: 30000, downs: 0, keep: 3,
  mcap: 99, mT: 0,
  // Stop and look: while the camera stands still, the spare time (no new tiles are needed where nothing moves) goes into the
  // distance: the view grows step by step up to twice as far, as long as the frame rate holds. The first move takes it back.
  // Pixels and the sizes of the far cubes are not touched, so the picture keeps its look; only more of the world shows.
  sb: 1, sT: 0, se: [0, 0, 0, 0, 0, 0],                   // the quality the memory of the device allows (found the same way, by trying; it holds until the page is closed)
  cur() { return this.lock != null ? this.lock : this.q; },
  // The finest cubes worth drawing follow from the eye and the screen, not from a tuned number. The error budget is one game
  // pixel or one minute of arc (what a sharp eye resolves), whichever is bigger; a level twice as coarse moves a surface by half
  // a cube at most, so a cube may cover two budgets. Walk.draw measures it every frame (fine); never coarser than 3 pixels.
  fine: 3,
  lodK: 1,   // tests: rings this many times further out (a finer reference picture to compare with)
  acuity(pa) { this.fine = Math.min(3, 2 * Math.max(1, 2.909e-4 / pa)); },   // pa: the angle of one game pixel as the eye sees it, radians
  // THE PIXELS ARE THE PLAYER'S, THE DISTANCE IS THE CONTROLLER'S. The controller used to move both with the one number q, and its
  // judgement of the pixels failed twice on fast devices (a browser that held 30 frames; a phone that drew 60 frames a second in
  // 2 ms of work each and was kept at 264×478). How sharp the picture is against how many frames it leaves is a taste, and a taste
  // is a setting: one slider (☰ → 🔍, Resolution ↔ FPS). The picture is drawn at k screen pixels a game pixel (whole steps: a game
  // pixel that covered a fraction of a screen pixel would shimmer), the slider chooses k from 1 (the screen's own pixels) to
  // the k that leaves RES_MIN pixels across the short side, and every step towards FPS draws fewer pixels. Untouched it stands where
  // a game pixel is about RES_CSS pixels of the page (kd). The controller holds the frame rate with the distance alone (q: view,
  // rb: reach). The picture is exactly the one chosen: no weighing of
  // memory moves it or refuses it (a budget over its line is paid with the distance alone).
  // A headset keeps its own law (its pixels follow q), and so do automated pictures (a fixed small size).
  RES_MIN: 180, RES_CSS: 1.25, bias: 0,
  pk: Math.max(0, +store.get('qk', 0) | 0),
  short() { const S = Render.scr(); return Math.min(S[0], S[1]); },
  kmax() { return Math.max(1, Math.floor(this.short() / this.RES_MIN)); },
  kd() { return Math.max(1, Math.round(Math.min(window.devicePixelRatio || 1, 3) / this.RES_CSS)); },
  k() { return clamp(this.pk || this.kd(), 1, this.kmax()); },
  size(k = this.k()) { const S = Render.scr(), p = Render.plan(S[0], S[1], Math.min(S[0], S[1]) / k); return [p[1], p[2]]; },
  // the player's choice → the k taken: a finer picture only as far as the memory holds it
  // A SETTING THAT ENDED THE PAGE IS NOT KEPT AS IT WAS. The slider is obeyed with no weighing of memory, so a picture too sharp for
  // the device can end the page, and kept as chosen it would end every start after it. After a death a picture sharper than the
  // default comes back one step coarser and says so (as a display mode that failed is taken back): on evidence, not on a guess.
  // (Measured, a one-worker page with a phone's budget of 260 MB in flight: the screen's own pixels cost 84 MB of targets against
  // 21 at the default, and neither the far view (60000 cells to 600: nothing back) nor the near ring (holes under the player)
  // gives that back.)
  after() { if (!Mem.died || !this.pk || this.pk >= this.kd()) return false; this.pk++; store.set('qk', this.pk); return true; },
  near() { return this.mc; },   // the part of the near ring the memory leaves (1 = whole)
  pick(k) { k = clamp(Math.round(k), 1, this.kmax()); this.pk = k; this.skip = true; this.good = this.bad = 0; store.set('qk', k); return k; },
  err() { return this.fine; },
  view() { return Math.min(60000, 600 * Math.pow(2, this.cur() / 2)); },
  px(q = this.cur()) { if (this.lock != null && navigator.webdriver) return 180 * Math.pow(2, q / 4.5);   // automated pictures keep their small fixed size: software rendering is slow
    return this.vr ? 180 * Math.pow(2, q / 2) : this.short() / this.k(); },
  target() { const b = Math.max(this.best, 60);   // every display does 60 or more: a slow device must not pass off its own slowness as the display rate
    return this.vr ? b : Math.min(this.min, this.lim || b, b); },
  // A ceiling the quality does not move: the browser or the system holds the frames at some rate whatever the frame costs (Safari's Low
  // Power Mode and Chrome's Energy Saver hold requestAnimationFrame at 30), or the time goes into work the quality does not scale. A step down
  // that buys no frames (dn: the quality and rate before it) is "deaf"; after two deaf steps in a row the quality goes back to where it was
  // before them and the rate it stood at is the ceiling (lim), the target while it lasts. Under a ceiling the rate says nothing about the room
  // left, so the quality climbs past where it was (qd) only while the frame's own work (ms: CPU, gpu: the GPU where the browser has a timer)
  // stays under 60% of the frame of the rate to hold: the ceiling is not the device's own and may go any moment, and then the same frame must
  // fit the real target. A rate well over it ends it (the power is back).
  // Anton (2026-12-02): why 30 fps and not 60 — 4.3 ms of work at a held 30, and the controller had spent the picture on it (Q5 → Q2).
  lim: 0, dn: null, deaf: 0, qd: 0, DEAF_GAIN: 1.05, ms: 0, gpu: -1,
  limQ() { return Math.max(this.qd, this.ms + Math.max(0, this.gpu) < .6 * 1000 / this.min ? 99 : 0); },
  // how long the world may build per frame: a third of the frame, so loading itself does not break the rate
  loadMs() { return clamp(330 / this.target(), 2.5, 8); },
  // has the camera stood still? (sT: when it last moved; a move ends the far look at once)
  still(t) {
    const c = Walk.cam, e = this.se, m = Math.abs(c.eye[0] - e[0]) + Math.abs(c.eye[1] - e[1]) + Math.abs(c.eye[2] - e[2]) > .05 || Math.abs(c.f[0] - e[3]) + Math.abs(c.f[1] - e[4]) + Math.abs(c.f[2] - e[5]) > .002;
    if (m || VR.mode === 'xr') { if (this.sb > 1) this.skip = true; this.sT = t; this.sb = 1; } e[0] = c.eye[0]; e[1] = c.eye[1]; e[2] = c.eye[2]; e[3] = c.f[0]; e[4] = c.f[1]; e[5] = c.f[2];
  },
  // the windows after a step down: true when the step is undone (the ceiling is found)
  deafCheck(fps) {
    const d = this.dn;
    if (fps > d.f * this.DEAF_GAIN) { this.dn = null; this.deaf = 0; return false; }   // it helped: the frame was heavy
    if (++d.n < 2) return false;
    this.dn = null; if (++this.deaf < 2) return false;
    this.lim = fps; this.deaf = 0; this.cap = 99; this.capT = 0; this.wait = 30000; this.downs = Math.max(0, this.downs - 2); this.bad = 0;
    Log.add('fps', `ceiling ${fps.toFixed(0)} fps: two steps down bought nothing, Q back to ${this.qd.toFixed(1)}`);
    this.set(this.qd); return true;
  },
  // THE DISTANCE IS A SECOND THING THE FRAME BUYS, AND IT IS NOT PAID IN MEMORY. The quality q makes the near rings finer, and those are
  // what the memory of a device holds (measured: the meshes of a view of 1 km at q 1.5 take 22 MB, of 2.9 km at q 4.5 74 MB, and of
  // 2.9 km or 8 km at q 1.5 22 to 23 MB: the far rings and the ray of the horizon weigh next to nothing). Tied to q alone, the view of
  // a device with little memory stopped where its memory did, with most of its frame unused. So the view is that of q times a reach,
  // rb: the frames that are to spare go into the reach first (up to RB0), then into the quality as far as the memory lets it, then
  // into the reach again, as far as the world is ever shown. When the rate falls the reach gives back first (and stays under what
  // failed for a while, as the quality does), and so it does when the memory is over. Unlike the far look of a still camera (sb),
  // the reach stays while the player moves.
  rb: Mem.died ? 1 : clamp(+store.get('qr', 1) || 1, 1, 100), rcap: 1e9, rcapT: 0, RB0: 4, RBS: Math.pow(2, .25), VMAX: 60000,
  reach(r) { this.rb = Math.max(1, r); this.skip = true; this.good = this.bad = 0; store.set('qr', +this.rb.toFixed(2)); },
  far() { return Math.min(this.VMAX, this.view() * this.rb); },   // how far the world is shown at this quality and reach (the far look and the ray horizon come on top)
  QFIT: .85,
  // The distance is cheap in memory (far land is coarse land): on a phone at the bottom of its ladder the whole way from 5700 cells to
  // 60000 added 11 MB, 6% of its budget. The line of 85% was drawn for steps of the picture (47 MB at once), which are not the
  // controller's any more, and it held that phone at 1700 cells with the count at 92%. A flat screen rises up to QRISE.
  QRISE: .96, MWAIT: 27000, MGAIN: .015, mc: 1, mcT: 0, MC_AT: 1.1, MC_STEP: .8, MC_MIN: .5, MC_WAIT: 5000, PK_AT: 1.2, PK_WAIT: 10000, pkT: 0, mDeaf: 0, mdw: 120000, mS: null,
  set(q) { this.q = clamp(q, 0, this.QMAX); this.skip = true; this.good = this.bad = 0; store.set(this.vr ? 'qvvr' : 'qv', +this.q.toFixed(2)); },
  // called once per frame (page frames and headset frames alike)
  tick(t, dt) {
    const vr = VR.mode === 'xr', w = Game.state === 'walk' && Walk.w && Walk.w.inf ? Walk.w : null;
    if (vr !== this.vr) {   // another display: its own best rate and its own remembered quality; a headset starts low for three seconds to show its real rate
      this.vr = vr; this.best = 0; this.w = 0; this.t = t; this.n = 0; this.cap = 99; this.capT = 0; this.wait = 30000;
      this.keep = clamp(+store.get(vr ? 'qvvr' : 'qv', vr ? 4 : 5) || 0, 0, Mem.died ? 1 : Mem.small() ? 4 : this.QMAX); this.q = vr ? Math.min(this.keep, 2) : this.keep; this.skip = true; this.good = this.bad = 0;
    }
    Render.pixel = this.px(); if (vr) VR.q = 0;
    if (w) this.still(t);
    if (w) { const v = this.vT = Math.min(this.VMAX, this.far() * this.sb * (RayFar.on ? RAYFAR : 1)), d = v - w.fogR, s = Math.max(60, Math.abs(d)) * dt; w.fogR = Math.abs(d) < s ? v : w.fogR + Math.sign(d) * s; }   // the view radius moves to its new distance smoothly (on the little planet the horizon follows it)
    this.n++;
    if (t - this.t < 1000) return;
    const fps = this.fps = this.n * 1000 / (t - this.t); this.t = t; this.n = 0; this.w++;
    if (VR.dbg) { const D = VR.dbg; D.fps = Math.round(fps); D.q = +this.q.toFixed(1); D.qmax = Math.max(D.qmax || 0, D.q); D.fmax = Math.round(this.best); D.downs = this.downs; }
    if (!w) { Mem.world = 0; this.mc = 1; }
    if (this.lock != null && !this.memTest || !w || document.hidden) return;
    // Memory comes before the frame rate: a fast phone would otherwise raise the quality until the browser kills the page.
    // Over the budget the quality steps down at once (and again every three seconds while the far tiles are being dropped),
    // and that quality becomes the ceiling. Above 85% of the budget it does not rise.
    Mem.world = w.mem(); const mo = Mem.over();
    // A PICTURE THE DEVICE CANNOT HOLD STEPS BACK BEFORE THE PAGE ENDS. The same step after() takes once the page has died, taken while
    // the visit still lives: past PK_AT of the budget a picture sharper than the default goes one step coarser, is stored and says
    // so; the slider brings it back. Only the sharper steps: at the default the overrun is not the picture's. A step every PK_WAIT.
    if (mo > this.PK_AT && this.lock == null && !vr && this.pk && this.pk < this.kd() && t > this.pkT) { this.pkT = t + this.PK_WAIT; const was = this.size().join('×'); this.pick(this.pk + 1);
      Log.add('mem', `over budget ×${mo.toFixed(2)}: the picture goes from ${was} to ${this.size().join('×')}`);
      if (!IN_WORKER) toast(tr('🔍 Памяти мало: картинка стала на шаг грубее. Ползунок 🔍 в ☰', '🔍 Memory is low: the picture is one step coarser. The 🔍 slider in ☰'), 7000); }
    // A STEP DOWN IS JUDGED WHEN THE WORLD HAS TAKEN IT. The view moves to a shorter distance over seconds and the far tiles are dropped
    // after that, so the count answers late: a guard that looked again every three seconds halved the reach four times for an
    // overrun of 1% (60000 cells to 3750). The next step waits until the view stands at its new distance with the land at rest
    // (at most MWAIT, should the land never rest).
    const took = Math.abs(w.fogR - this.vT) <= .05 * this.vT && w._idle, mgo = t > this.mT && (!this.mP || took || t > this.mT + this.MWAIT);   // mP: a step down is on its way
    // A LARGE OVERRUN IS PAID BY THE NEAR WORLD, WHERE THE MEMORY IS. The ring of voxel columns round the player is as wide as the eye
    // can tell a column from a far tile (Land.extra: lodR(0) = 2·lodC, and lodC follows the height of the picture), so its cost
    // grows with the square of the picture: on a phone at 660×1194 it is 3000 columns, 60-100 MB of them with 80-220 MB of their
    // meshes, and a flight in a town went from 116 MB to 412 of a budget of 260 while the far view, cut to its floor, gave nothing
    // back. Past MC_AT the ring unit is drawn in (near(): Walk.draw multiplies lodC by it), so far tiles, cheaper by far, start
    // nearer: the eye's law yields where the device cannot hold what the eye could see. A step every MC_WAIT down to MC_MIN, kept
    // for the visit of that world: a ring given back would be made again and taken again.
    if (mo > this.MC_AT && this.mc > this.MC_MIN && t > this.mcT) { this.mc = Math.max(this.MC_MIN, this.mc * this.MC_STEP); this.mcT = t + this.MC_WAIT;
      Log.add('mem', `over budget ×${mo.toFixed(2)}: the near world is drawn in to ×${this.mc.toFixed(2)}`); }
    if (mo > 1 && this.sb > 1) { this.sb = 1; return; }   // the far look gives the memory back first
    // A LEVER THAT DOES NOT MOVE THE COUNT IS LET GO. What a phone holds whatever the distance (the code in two threads, the tables of
    // the world, the textures of the picture) can fill its bound by itself: there the view cut from 60000 cells to 10000 gave back
    // 4 MB of 200, and the old guard went on to zero for nothing. A step the world has taken and that gave back less than MGAIN of
    // the budget is undone, and the guard leaves the distance alone for a while (mdw, doubling): that overrun is not the distance's.
    if (this.mS && mgo) { const S = this.mS; this.mS = null;
      if (S.o - mo < this.MGAIN) {
        this.rcap = S.rcap; this.mcap = S.mcap; this.reach(S.rb); if (this.lock == null) this.set(S.q);
        this.mP = 0; this.mDeaf = t + this.mdw; this.mdw = Math.min(this.mdw * 2, 960000);
        Log.add('mem', `over budget ×${mo.toFixed(2)}, and the shorter view gave back ${((S.o - mo) * 100).toFixed(1)}% of it: the distance is given back, the guard waits`); return; } }
    const mlow = mgo && t >= this.mDeaf, keep = { o: mo, rb: this.rb, q: this.q, rcap: this.rcap, mcap: this.mcap };
    const eff = Math.max(1, Math.min(this.rb, this.vT / (this.view() * this.sb * (RayFar.on ? RAYFAR : 1))));   // eff: the reach that is really shown (the view has an end, VMAX)
    if (mo > 1 && this.rb > 1 && mlow) { this.mS = keep; this.mT = t + 3000; this.mP = 1; this.rcap = eff / 2; this.rcapT = Infinity; this.reach(eff / 2); return; }   // then the reach
    if (mo > 1 && mlow && this.cur() > 0) { this.mS = keep; this.mT = t + 3000; this.mP = 1; Log.add('mem', `over budget ×${mo.toFixed(2)}: Q${this.cur().toFixed(1)} lowered`); this.mcap = Math.max(0, this.cur() - (mo > 1.25 ? 1 : .5)); if (this.lock != null) this.lock = this.mcap; this.set(this.mcap); return; }   // (memTest: a test with a fixed quality lets memory lower it)
    if (mo <= 1) this.mP = 0;
    if (this.lock != null || fps > 250) return;
    if (this.skip) { this.skip = false; return; }
    if (fps > this.best) this.best = fps;
    // THE DISTANCE IS NOT A LEVER OF THE FRAME RATE. On a flat screen the world is shown as far as it is ever shown: the quality and
    // the reach rise to their ends a step a second and only the memory holds them lower (mcap, rcap). What a frame costs is the
    // player's to choose with the pixels (pick), and everything that depends on distance is measured in those pixels, so the one
    // slider moves the detail too. Measured: the whole distance against a view of 1700 cells costs a flight 11 ms of a frame's work
    // on a machine 6 to 14 times slower than a phone. A headset keeps the law below: its rate is not a taste.
    const idle0 = w._idle;
    if (!vr) {
      // THE FAR IS ASKED FOR ONLY WHEN THE NEAR IS AT REST. The whole distance on a device with one worker thread left the land under
      // a flying player unmade (0 of the 81 columns round them for 45 s; holes in the ground, cars falling through): the far tiles
      // took the worker. The cure is in the worker's queue (Shares, 29_jobs.js: far work has a quarter of its time while near work
      // waits; 81 of 81 in the same flight), so no device is held short here; the distance still grows only while the land is at rest.
      const one = Mem.small(), m = Math.min(this.mcap, Mem.died ? 1 : one ? 4 : this.QMAX), rn = Math.min(this.rcap, this.VMAX / this.view(), this.rb * this.RBS);
      if (mo < this.QRISE && idle0) { if (this.q < m) this.set(Math.min(m, this.q + 1)); else if (rn > this.rb * 1.01) this.reach(rn); }
      return;
    }
    if (this.lim && fps > this.lim * 1.15) { Log.add('fps', `ceiling ${this.lim.toFixed(0)} gone: ${fps.toFixed(0)} fps`); this.lim = 0; }
    if (this.dn && this.deafCheck(fps)) return;
    if (vr && this.w === 3 && this.q < this.keep - .75) { this.set(this.keep - .75); return; }   // the rate of the headset is known: back near the quality it held last time
    // Probing, as in AIMD: a step up after two good seconds with everything loaded (four while the world still loads: a
    // walking player must not be stuck at a low quality), a bigger step down after two bad ones, and the quality that failed
    // stays out of reach for a while (30 s, doubling), so the picture does not breathe. Until the first failure the steps
    // up are twice as big: the search for the level of the device is quick, the fine tuning afterwards is gentle.
    const T = this.target(), idle = w._idle;
    if (this.sb > 1) { this.sb = fps < T * .85 ? Math.max(1, this.sb - .25) : fps >= T * .93 && idle && t - this.sT > 1000 ? Math.min(2, this.sb + .25) : this.sb; return; }   // looking further: the rate answers to the distance, not to the quality
    if (this.rcap < 1e9 && t > this.rcapT) this.rcap = 1e9;   // time to try the reach again
    const rn = Math.min(this.rcap, this.VMAX / this.view(), this.rb * this.RBS), more = rn > this.rb * 1.01 && (!this.lim || this.limQ() === 99);   // the next step of the reach, and whether there is one
    if (t - this.sT > 1000 && idle && fps >= T * .93 && this.lock == null && mo < this.QFIT && !more && this.q + .25 > Math.min(this.cap, this.mcap, this.QMAX, this.lim ? this.limQ() : 99)) { this.sb = 1.25; return; }   // only once the quality and the reach have nowhere to grow
    if (fps < T * .85) { this.good = 0; this.bad++; } else { this.bad = 0; this.good = fps >= T * .93 ? this.good + (idle ? 2 : 1) : 0; }
    if (this.cap < 99 && t > this.capT) this.cap = 99;   // time to try again
    if (this.bad >= (idle ? 2 : 3) && this.rb > 1) { this.rcap = this.rb / this.RBS; this.rcapT = t + this.wait; this.reach(this.rb / (this.RBS * this.RBS)); }   // the distance gives back first
    else if (this.bad >= (idle ? 2 : 3) && this.q > 0) { if (!this.deaf) this.qd = this.q; this.dn = { q: this.q, f: fps, n: 0 }; this.cap = this.q - .25; this.capT = t + this.wait; this.wait = Math.min(this.wait * 2, 480000); this.downs++; this.set(this.q - Math.max(.5, this.q * .12)); }
    else if (this.good >= 4 && mo < this.QFIT) { const s = this.downs ? .25 : .5, m = Math.min(this.cap, this.mcap, this.QMAX, this.lim ? this.limQ() : 99);
      if (more && this.rb < this.RB0) this.reach(rn); else if (this.q + s <= m) this.set(this.q + s); else if (this.q + .25 <= m) this.set(this.q + .25); else if (more) this.reach(rn); }
  },
};
