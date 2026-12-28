// ---------- the film page: the game opened as a film (?drive, ?drive=<number of the world>) ----------
// Contract. The same page and the same world with another way in: no start screen, no controls, nothing of the interface. A world is grown
// from its number, the cruise begins (79_cruise.js: an endless ride by the driver of the game), the director holds the camera (79_cine.js) and the music of the game plays.
//   Nothing is kept: the page reads the settings of the device and writes none, and makes no saved world (store.ro, 00_util.js; Save.create).
//   The sky follows a programme (Film.sky): the ride begins on a rainy evening; the weather changes every few minutes, chosen from the number
//   of the world, wet more often in the dark; the clock runs slower at dusk and at night than by day, so most of the film is lights in the rain.
//   The viewer: a finger or the mouse turns the camera round the vehicle, two fingers or the wheel bring it nearer (Cine.turn, Cine.zoom); a tap, a click,
//   space or an arrow is the next view. Where the device has a way to look around with the head (VR.kind), 🥽 shows for a moment after a touch or
//   a move of the mouse. The first touch also starts the sound where the browser keeps it off until then.
const FILM = { seed: 4242, hour: 21.2, first: 3, wx: [240, 420], tk: [.3, 1.6], dusk: [18.5, 6], fade: 2.2, see: 3, slip: 8, turn: 3.2,
  home: { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 } };
const Film = {
  page: !IN_WORKER && /[?&]drive\b/.test(location.search), t: 0, wxT: 0, wn: 0, el: null, b: null, ptr: new Map(), slid: 0, seeT: 0,
  // is hour h in the slow part of the clock (dusk and night)
  dark(h) { return h >= FILM.dusk[0] || h < FILM.dusk[1]; },
  // the weather of part n of the programme (Wx.setMode): 1 clear, 2 clouds, 3 rain, 4 a thunderstorm; [mode, seconds]
  part(sd, n, h) {
    const a = hash2(sd, n, 71), t = FILM.wx[0] + (FILM.wx[1] - FILM.wx[0]) * hash2(sd, n, 72), wet = this.dark(h) ? .6 : .3;
    return [n === 0 ? FILM.first : a < wet ? 3 : a < wet + .06 ? 4 : a < wet + .06 + (.94 - wet) * .4 ? 2 : 1, t];
  },
  sky(dt) {
    const h = Life.hourOf(Walk.dayT || 0), to = FILM.tk[this.dark(h) ? 0 : 1]; Walk.tk += (to - Walk.tk) * Math.min(1, dt * .2);
    if ((this.wxT -= dt) > 0) return; const [m, t] = this.part(Cruise.sd, this.wn++, h); Wx.setMode(m); this.wxT = t;
  },
  tick(dt) { if (this.page && Cruise.on && Cruise.c) this.sky(dt); },
  // the button for the head and the arrow of the mouse show for a moment
  see() {
    const c = document.body.classList; if (this.b) this.b.textContent = VR.kind ? '🥽' : ''; c.add('see'); clearTimeout(this.seeT); this.seeT = setTimeout(() => c.remove('see'), FILM.see * 1000);
  },
  // what the hand does, the same for a finger and a mouse. FILM.slip: pixels before a touch is a drag; FILM.turn: radians for the short side of the screen
  hand(e) {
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
    const until = async f => { while (!f()) await new Promise(r => setTimeout(r, 60)); }, m = /[?&]drive=(\d+)/.exec(location.search);
    await until(() => UIStart.demo && Lib.done && Lib.loaded >= Lib.total);
    Object.assign(P, FILM.home); UIStart.setSeed(m ? +m[1] >>> 0 : FILM.seed); await until(() => UIStart.demo.world); Game.play();
    await until(() => Walk.w && Walk.p && Town.ready()); Walk.dayT = ((FILM.hour + 17) % 24) * HOUR_S; Walk.tk = FILM.tk[0]; this.sky(0); Sfx.init();
    if (!Cruise.start()) return say('🚧');   // (a world with no roads)
    await until(() => Cruise.c && Cruise.c.v > 12 || !Cruise.on); Cine.start(); this.el.classList.add('off');
  },
};
