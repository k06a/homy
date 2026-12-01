// ---------- sounds (WebAudio synthesis, no files) ----------
const Sfx = {
  ctx: null, on: store.get('snd', 1),
  make() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (this.ctx) { try { this.ctx.close(); } catch (e) {} }
    this.ctx = null; this.wn = null; this.rn = null; this.dead = 0; this.born = performance.now();   // the wind loop belongs to the old context and is rebuilt on demand
    try { this.ctx = new AC(); } catch (e) { return; }
    this.ctx.onstatechange = () => { if (!document.hidden) this.wake(); };
  },
  // resume a context the system has put to sleep: 'suspended', or 'interrupted' on iOS after the app was in the background
  wake() {
    const c = this.ctx; if (!c || c.state === 'running' || c.state === 'closed') return;
    try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  },
  // called from a user gesture: create, resume or, if the context no longer comes back to life, replace it
  init() {
    if (!this.ctx || this.ctx.state === 'closed' || (this.dead && performance.now() - this.born > 3000)) this.make();
    const c = this.ctx; if (!c) return;
    this.wake();
    // iOS can leave a context that stays non-running or reports 'running' with a frozen clock: check that time really moves
    const t0 = c.currentTime; clearTimeout(this.chk);
    this.chk = setTimeout(() => { if (this.ctx === c && !document.hidden) this.dead = c.state !== 'running' || c.currentTime === t0 ? 1 : 0; }, 500);
  },
  // everything the game itself plays (sounds, music, instruments) goes through one gain, so that voices can push it down (duck)
  bus(c) { if (c !== this.ctx) return c.destination; if (this.busC !== c) { this.busC = c; this.busG = c.createGain(); this.busG.connect(c.destination); this.busV = 1; } return this.busG; },
  duck(v) { const c = this.ctx; if (!c || c.state !== 'running' || this.bus(c) !== this.busG || this.busV === v) return; this.busV = v; this.busG.gain.setTargetAtTime(v, c.currentTime, v < 1 ? .06 : .35); },
  tone(f0, f1, d, type, vol) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(this.bus(c)); o.start(t); o.stop(t + d + .02);
  },
  noise(d, vol, freq) {
    const c = this.ctx, t = c.currentTime, n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.bus(c)); s.start(t);
  },
  // wind noise: looped noise through a band-pass filter; volume and pitch follow the wind strength (quieter indoors)
  wind(s, indoor) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (!this.wn) {
      const n = c.sampleRate * 3, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0); let v = 0;
      for (let i = 0; i < n; i++) { v = v * .97 + (Math.random() * 2 - 1) * .2; a[i] = v; }
      for (let i = 0; i < 2048; i++) { const k = i / 2048; a[i] = a[i] * k + a[n - 2048 + i] * (1 - k); }   // a seam without a click
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true; src.loopEnd = (n - 2048) / c.sampleRate;
      f.type = 'bandpass'; f.Q.value = .6; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.bus(c)); src.start();
      this.wn = { f, g };
    }
    const t = c.currentTime, k = this.on ? Math.min(1.5, s) : 0;
    this.wn.g.gain.setTargetAtTime(k * k * (indoor ? .05 : .2), t, .25); this.wn.f.frequency.setTargetAtTime(260 + 420 * k, t, .3);
  },
  // rain: looped white noise through a band-pass filter; a hiss in the open, a dull patter on the roof indoors
  rain(k, indoor) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.rn && k < .01) return;
    if (!this.rn) {
      const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
      for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true;
      f.type = 'bandpass'; f.Q.value = .45; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.bus(c)); src.start();
      this.rn = { f, g };
    }
    const t = c.currentTime, v = this.on ? Math.min(1, k) : 0;
    this.rn.g.gain.setTargetAtTime(Math.sqrt(v) * (indoor ? .05 : .11), t, .4); this.rn.f.frequency.setTargetAtTime(indoor ? 520 : 1500 + 1300 * v, t, .4);
  },
  // thunder: k = 1 right overhead (a crack and a boom), small k far away (a long low rumble)
  thunder(k) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    this.noise(4.2 - 2.4 * k, .14 + .5 * k, 120 + 220 * k);
    if (k > .55) { this.noise(.25, .7 * k, 2800); this.tone(95, 36, .8, 'sawtooth', .13 * k); }
  },
  // animal voices: short synthesized sounds
  animal(id) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    if (id === 'pet_cat') { this.tone(620, 880, .12, 'triangle', .08); setTimeout(() => this.on && this.tone(880, 520, .22, 'triangle', .08), 110); }
    else if (id === 'pet_dog' || id === 'wolf' || id === 'fox') { this.tone(300, 170, .09, 'square', .07); this.noise(.08, .12, 700); }
    else if (id === 'dolphin') { this.tone(2600, 3800, .07, 'sine', .06); setTimeout(() => this.on && this.tone(3400, 2400, .09, 'sine', .06), 90); }
    else if (id === 'whale') this.tone(190, 90, 1.1, 'sine', .09);
    else if (id === 'seal' || id === 'otter') { this.tone(420, 260, .14, 'square', .06); this.noise(.1, .1, 900); }
    else if (/sparrow|eagle|seagull|chicken|duck|swan|penguin|heron|cormorant|flamingo/.test(id)) { this.tone(2100, 2700, .05, 'triangle', .06); setTimeout(() => this.on && this.tone(2500, 1900, .07, 'triangle', .06), 80); }
    else if (id === 'ufo' || id === 'alien') { this.tone(500, 1400, .18, 'sine', .07); setTimeout(() => this.on && this.tone(1400, 700, .22, 'sine', .07), 160); }
    else if (id === 'dragon') { this.tone(140, 70, .6, 'sawtooth', .08); this.noise(.5, .1, 400); }
    else if (id === 'fairy') { this.tone(1800, 2600, .1, 'sine', .06); setTimeout(() => this.on && this.tone(2600, 3200, .14, 'sine', .05), 90); }
    else if (/cow|horse|unicorn|bear|camel|deer|sheep|goat|pig/.test(id)) this.tone(190, 130, .45, 'sawtooth', .06);
    else this.tone(1200, 1500, .06, 'triangle', .05);
  },
  // something drops into water: a hiss of spray over a dull thump, both growing with the strength k
  splash(k) { if (!this.on || !this.ctx || this.ctx.state !== 'running' || k <= 0) return; k = Math.min(k, 1.6); this.noise(.16 + .3 * k, .07 + .16 * k, 2400 - 700 * k); this.noise(.1 + .12 * k, .1 + .2 * k, 500); if (k > .4) this.tone(130, 55, .16 + .1 * k, 'sine', .07 * k); },
  // the timer of a charge (the last second sounds higher) and its blast; v: how loud it is at this distance
  beep(v, last) { if (!this.on || !this.ctx || this.ctx.state !== 'running' || v <= .02) return; this.tone(last ? 2400 : 1850, last ? 2400 : 1850, .045, 'square', .07 * v * v); },
  boom(v) { if (!this.on || !this.ctx || this.ctx.state !== 'running' || v <= .02) return; this.noise(1.3, .55 * v, 170); this.noise(.35, .5 * v, 900); this.tone(95, 26, .9, 'sine', .4 * v); this.tone(160, 40, .35, 'triangle', .25 * v); },
  play(k) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    switch (k) {
      case 'place': this.tone(260, 520, .09, 'square', .07); break;
      case 'block': this.noise(.07, .25, 900); this.tone(180, 120, .06, 'triangle', .12); break;
      case 'break': this.noise(.12, .3, 500); break;
      case 'crash': this.noise(.28, .4, 320); this.tone(110, 45, .22, 'triangle', .16); break;
      case 'paint': this.tone(600, 900, .07, 'triangle', .08); break;
      case 'ui': this.tone(880, 880, .03, 'square', .03); break;
      case 'err': this.tone(170, 110, .14, 'square', .06); break;
      case 'step': this.noise(.045, .07, 420 + Math.random() * 200); break;
      case 'honk': this.tone(415, 405, .13, 'square', .05); setTimeout(() => this.on && this.tone(415, 400, .2, 'square', .05), 170); break;
      case 'siren': this.tone(660, 660, .55, 'square', .035); setTimeout(() => this.on && this.tone(495, 495, .55, 'square', .035), 620); break;
      case 'bell': this.tone(1760, 1760, .09, 'triangle', .06); setTimeout(() => this.on && this.tone(1760, 1740, .22, 'triangle', .05), 130); break;
      case 'eek': this.tone(720, 1500, .16, 'sine', .06); setTimeout(() => this.on && this.tone(1500, 1100, .22, 'sine', .05), 150); break;
      case 'click': this.noise(.02, .22, 3200); this.tone(1500, 900, .025, 'square', .03); break;
      case 'swish': this.noise(.22, .07, 2600); break;
      case 'door': this.noise(.05, .2, 300); this.tone(140, 90, .07, 'triangle', .1); break;
      case 'brake': this.noise(.3, .12, 2600); break;
      case 'hi': this.tone(660, 990, .08, 'triangle', .07); setTimeout(() => this.on && this.tone(990, 1320, .1, 'triangle', .06), 90); break;
      case 'ok': this.tone(520, 520, .06, 'square', .05); setTimeout(() => this.on && this.tone(780, 780, .09, 'square', .05), 70); break;
    }
  },
};
// pointerdown alone does not count as a gesture for audio on every iOS version, so listen to the ones that do as well
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, () => Sfx.init(), true);
// back from the background: iOS leaves the context 'interrupted', so try to resume right away (the next gesture retries)
document.addEventListener('visibilitychange', () => {
  const c = Sfx.ctx; if (!c) return;
  if (document.hidden) { clearTimeout(Sfx.chk); if (c.state === 'running') try { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  else Sfx.wake();
});
addEventListener('pageshow', () => Sfx.wake());
addEventListener('focus', () => Sfx.wake());
