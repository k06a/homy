// ---------- the film page: the game opened as a film (?drive, ?drive=<number of the world>) ----------
// Contract. The same page and the same world with another way in: no start screen, no controls, nothing of the interface. A world is grown
// from its number, the cruise begins (79_cruise.js: an endless ride by the driver of the game), the director holds the camera (79_cine.js) and the music of the game plays.
//   Nothing is kept: the page reads the settings of the device and writes none, and makes no saved world (store.ro, 00_util.js; Save.create).
//   The sky follows a programme (Film.sky): the ride begins on a rainy evening; the weather changes every few minutes, chosen from the number
//   of the world, wet more often in the dark; the clock runs slower at dusk and at night than by day, so most of the film is lights in the rain.
//   Keys: space or an arrow, a click: the next view. The first of them also starts the sound where the browser keeps it off until then.
const FILM = { seed: 4242, hour: 21.2, first: 3, wx: [240, 420], tk: [.3, 1.6], dusk: [18.5, 6], fade: 2.2,
  home: { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 } };
const Film = {
  page: !IN_WORKER && /[?&]drive\b/.test(location.search), t: 0, wxT: 0, wn: 0, el: null,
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
  async open() {
    const say = t => { this.el.textContent = t; }, st = document.createElement('style');
    st.textContent = 'body.ride>#ui{display:none!important}#ride{position:fixed;inset:0;z-index:99999;background:#0b0c14;display:flex;align-items:center;justify-content:center;font-size:48px;transition:opacity ' + FILM.fade + 's;cursor:none}#ride.off{opacity:0}';
    this.el = document.createElement('div'); this.el.id = 'ride'; document.head.append(st); document.body.append(this.el); document.body.classList.add('ride', 'clean');
    // nothing the viewer does reaches the game: no door opens, nobody is let out on the way
    for (const ev of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mousemove', 'click', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu'])
      addEventListener(ev, e => { if (ev === 'keydown' && (e.metaKey || e.ctrlKey || /^F\d/.test(e.key))) return; e.stopImmediatePropagation(); if (/down|end|click/.test(ev)) Sfx.init(); if (ev === 'keydown' && /^(Space|Arrow)/.test(e.code) || ev === 'click') Cine.skip(); }, true);
    say('🚗');
    const until = async f => { while (!f()) await new Promise(r => setTimeout(r, 60)); }, m = /[?&]drive=(\d+)/.exec(location.search);
    await until(() => UIStart.demo && Lib.done && Lib.loaded >= Lib.total);
    Object.assign(P, FILM.home); UIStart.setSeed(m ? +m[1] >>> 0 : FILM.seed); await until(() => UIStart.demo.world); Game.play();
    await until(() => Walk.w && Walk.p && Town.ready()); Walk.dayT = ((FILM.hour + 17) % 24) * HOUR_S; Walk.tk = FILM.tk[0]; this.sky(0); Sfx.init();
    if (!Cruise.start()) return say('🚧');   // (a world with no roads)
    await until(() => Cruise.c && Cruise.c.v > 12 || !Cruise.on); Cine.start(); this.el.classList.add('off');
  },
};
