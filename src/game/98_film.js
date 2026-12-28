// ---------- the film page: the game opened as a film (?drive, ?drive=<number of the world>) ----------
// Contract. The same page and the same world with another way in: no start screen, no controls, nothing of the interface. A world is grown
// from its number, the cruise begins (79_cruise.js: an endless ride by the driver of the game), the director holds the camera (79_cine.js) and the music of the game plays.
//   Nothing is kept: the page reads the settings of the device and writes none, and makes no saved world (store.ro, 00_util.js; Save.create).
//   One ride for all (79_tour.js): place, hour and weather follow from the time of the week alone. ?drive&t=<seconds> counts from that moment on instead.
//   The sky follows a programme: the week begins on a rainy evening; the weather changes every few minutes, chosen from the number of the
//   world, wet more often in the dark (Film.part); the clock runs slower at dusk and at night than by day (Film.clock), so most of the film is lights in the rain.
//   ?drive&pano: the ride all around, for a 360° video (79_pano.js); there the viewer's player does the looking around.
//   The viewer: a finger or the mouse turns the camera round the vehicle, two fingers or the wheel bring it nearer (Cine.turn, Cine.zoom); a tap, a click,
//   space or an arrow is the next view. Where the device has a way to look around with the head (VR.kind), 🥽 shows for a moment after a touch or
//   a move of the mouse. The first touch also starts the sound where the browser keeps it off until then.
const FILM = { seed: 4242, hour: 21.2, first: 3, wx: 330, tk: [.3, 1.6], dusk: [18.5, 6], fade: 2.2, see: 3, slip: 8, turn: 3.2,
  home: { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 } };
const Film = {
  page: !IN_WORKER && /[?&]drive\b/.test(location.search), wn: -1, up: 0, el: null, b: null, ptr: new Map(), slid: 0, seeT: 0,
  // is hour h in the slow part of the clock (dusk and night)
  dark(h) { return h >= FILM.dusk[0] || h < FILM.dusk[1]; },
  // the weather of part n of the programme, FILM.wx seconds long, that begins at hour h (Wx.setMode): 1 clear, 2 clouds, 3 rain, 4 a thunderstorm
  part(sd, n, h) { const a = hash2(sd, n, 71), wet = this.dark(h) ? .6 : .3; return n === 0 ? FILM.first : a < wet ? 3 : a < wet + .06 ? 4 : a < wet + .06 + (.94 - wet) * .4 ? 2 : 1; },
  // the seconds of the day (Walk.dayT) at hour h, the way back from Life.hourOf
  dayAt(h) { return h >= 7 && h < 21 ? (h - 7) / 14 * DAY_S : DAY_S + (h + 3) % 24 / 10 * NIGHT_S; },
  // the clock of the world t seconds into the programme: { d: seconds of the day, T: hours since the first morning (Life.T), k: how fast it runs }
  clock(t) {
    const a = this.dayAt(FILM.dusk[0]), D = this.dayAt(FILM.dusk[1]) - a, [kn, kd] = FILM.tk, tn = D / kn, all = tn + (CYC_S - D) / kd, u = t + (this.dayAt(FILM.hour) - a) / kn, n = Math.floor(u / all), r = u - n * all;
    const x = a + n * CYC_S + (r < tn ? r * kn : D + (r - tn) * kd), day = Math.floor(x / CYC_S), d = x - day * CYC_S; return { d, T: day * 24 + (d < DAY_S ? d / DAY_S * 14 : 14 + (d - DAY_S) / NIGHT_S * 10), k: r < tn ? kn : kd };
  },
  // the sky by the programme: set outright behind the curtain, else the clock is led to it by its pace
  sky(dt, set) {
    const t = Tour.now(), q = this.clock(t), n = Math.floor(t / FILM.wx); if (set) { Walk.dayT = q.d; Life.T = q.T; Walk.tk = q.k; }
    let e = q.d - (Walk.dayT || 0); if (e > CYC_S / 2) e -= CYC_S; else if (e < -CYC_S / 2) e += CYC_S; Walk.tk = Math.max(0, q.k + clamp(e * .2, -2, 4));
    Life.T = q.T - e * (q.d > DAY_S ? 10 / NIGHT_S : 14 / DAY_S);   // (the hours since the first morning go with the time of day, whatever frames a held up page missed)
    if (n !== this.wn) { this.wn = n; Wx.setMode(this.part(Walk.w.seed | 0, n, Life.hourOf(this.clock(n * FILM.wx).d))); }
  },
  // the curtain falls, the viewer is seated in the ride as it is now, the curtain rises
  async seat() {
    this.up = 0; if (this.el.classList.contains('off')) { this.el.textContent = ''; this.el.classList.remove('off'); await new Promise(r => setTimeout(r, FILM.fade * 1000)); Cine.stop(); }
    this.sky(0, 1); Tour.take(); while (Tour.seat && !Tour.seat.bad) await new Promise(r => setTimeout(r, 60));
    if (!Cruise.c) { this.el.textContent = '🚧'; return; }   // (a world with no roads)
    const pn = /[?&]pano(?:=(\d+))?/.exec(location.search), sz = /[?&]size=(\d+)x(\d+)/.exec(location.search); if (pn) Pano.start(+pn[1] || 0, sz && +sz[1], sz && +sz[2]);
    Cine.start(); this.el.classList.add('off'); this.up = 1;
  },
  tick(dt, p) { if (!this.page) return; Tour.tick(dt, p); if (Tour.hold || Tour.n < 0) return; this.sky(dt); if (this.up && Tour.over()) this.seat(); },
  // the button for the head and the arrow of the mouse show for a moment
  see() {
    const c = document.body.classList; if (this.b) this.b.textContent = VR.kind ? '🥽' : ''; c.add('see'); clearTimeout(this.seeT); this.seeT = setTimeout(() => c.remove('see'), FILM.see * 1000);
  },
  // what the hand does, the same for a finger and a mouse. FILM.slip: pixels before a touch is a drag; FILM.turn: radians for the short side of the screen
  hand(e) {
    if (Pano.on) return;
    const T = this.ptr, a = T.get(e.pointerId), k = FILM.turn / Math.min(innerWidth, innerHeight), gap = () => { const [p, q] = [...T.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; };
    if (/^pointer/.test(e.type)) this.see();
    if (e.type === 'pointerdown') { if (!T.size) this.slid = 0; T.set(e.pointerId, [e.clientX, e.clientY]); }
    else if (e.type === 'pointerup' || e.type === 'pointercancel') T.delete(e.pointerId);
    else if (e.type === 'wheel') { e.preventDefault(); Cine.zoom(Math.exp(clamp(e.deltaY, -200, 200) * (e.ctrlKey ? .01 : .0015))); }
    else if (e.type === 'pointermove' && a) {
      const dx = e.clientX - a[0], dy = e.clientY - a[1], g = T.size === 2 ? gap() : 0; a[0] = e.clientX; a[1] = e.clientY; if ((this.slid += Math.hypot(dx, dy)) < FILM.slip) return;
      if (g) Cine.zoom(g / gap()); else if (T.size === 1) Cine.turn(dx * k, dy * k);
    } else if (e.type === 'click') { if (e.target === this.b && VR.kind) VR.toggle(); else if (this.slid < FILM.slip) Cine.skip(); }
  },
  async open() {
    const say = t => { this.el.textContent = t; }, st = document.createElement('style');
    st.textContent = 'body.ride>#ui{display:none!important}#ride{position:fixed;inset:0;z-index:99999;background:#0b0c14;display:flex;align-items:center;justify-content:center;font-size:48px;transition:opacity ' + FILM.fade + 's;cursor:none;touch-action:none}#ride.off{opacity:0}.see #ride{cursor:grab}'
      + '#rideb{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:100000;font-size:30px;padding:10px;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .4s}.see #rideb:not(:empty){opacity:.85;pointer-events:auto}';
    this.el = document.createElement('div'); this.el.id = 'ride'; this.b = document.createElement('div'); this.b.id = 'rideb'; document.head.append(st); document.body.append(this.el, this.b); document.body.classList.add('ride', 'clean');
    // nothing the viewer does reaches the game: no door opens, nobody is let out on the way
    for (const ev of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointercancel', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'click', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu'])
      addEventListener(ev, e => { if (ev === 'keydown' && (e.metaKey || e.ctrlKey || /^F\d/.test(e.key))) return; e.stopImmediatePropagation(); if (/down|end|click/.test(ev)) Sfx.init(); if (ev === 'keydown' && /^(Space|Arrow)/.test(e.code) ) Cine.skip(); else this.hand(e); }, { capture: true, passive: false });
    say('🚗');
    const until = async f => { while (!f()) await new Promise(r => setTimeout(r, 60)); }, m = /[?&]drive=(\d+)/.exec(location.search), at = /[?&]t=(\d+)/.exec(location.search);
    await until(() => UIStart.demo && Lib.done && Lib.loaded >= Lib.total);
    Object.assign(P, FILM.home); UIStart.setSeed(m ? +m[1] >>> 0 : FILM.seed); await until(() => UIStart.demo.world); Game.play();
    await until(() => Walk.w && Walk.p && Town.ready()); Sfx.init(); if (at) Tour.from(+at[1]); await this.seat();
  },
};
