// ---------- sounds (WebAudio synthesis, no files) ----------
const Sfx = {
  ctx: null, on: store.get('snd', 1),
  init() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) try { this.ctx = new AC(); } catch (e) {} }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(f0, f1, d, type, vol) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .02);
  },
  noise(d, vol, freq) {
    const c = this.ctx, t = c.currentTime, n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
  },
  // wind noise: looped noise through a band-pass filter; volume and pitch follow the wind strength (quieter indoors)
  wind(s, indoor) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (!this.wn) {
      const n = c.sampleRate * 3, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0); let v = 0;
      for (let i = 0; i < n; i++) { v = v * .97 + (Math.random() * 2 - 1) * .2; a[i] = v; }
      for (let i = 0; i < 2048; i++) { const k = i / 2048; a[i] = a[i] * k + a[n - 2048 + i] * (1 - k); }   // a seam without a click
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true; src.loopEnd = (n - 2048) / c.sampleRate;
      f.type = 'bandpass'; f.Q.value = .6; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(c.destination); src.start();
      this.wn = { f, g };
    }
    const t = c.currentTime, k = this.on ? Math.min(1.5, s) : 0;
    this.wn.g.gain.setTargetAtTime(k * k * (indoor ? .05 : .2), t, .25); this.wn.f.frequency.setTargetAtTime(260 + 420 * k, t, .3);
  },
  // animal voices: short synthesized sounds
  animal(id) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    if (id === 'pet_cat') { this.tone(620, 880, .12, 'triangle', .08); setTimeout(() => this.on && this.tone(880, 520, .22, 'triangle', .08), 110); }
    else if (id === 'pet_dog' || id === 'wolf' || id === 'fox') { this.tone(300, 170, .09, 'square', .07); this.noise(.08, .12, 700); }
    else if (/sparrow|eagle|seagull|chicken|duck|swan|penguin/.test(id)) { this.tone(2100, 2700, .05, 'triangle', .06); setTimeout(() => this.on && this.tone(2500, 1900, .07, 'triangle', .06), 80); }
    else if (id === 'ufo' || id === 'alien') { this.tone(500, 1400, .18, 'sine', .07); setTimeout(() => this.on && this.tone(1400, 700, .22, 'sine', .07), 160); }
    else if (id === 'dragon') { this.tone(140, 70, .6, 'sawtooth', .08); this.noise(.5, .1, 400); }
    else if (id === 'fairy') { this.tone(1800, 2600, .1, 'sine', .06); setTimeout(() => this.on && this.tone(2600, 3200, .14, 'sine', .05), 90); }
    else if (/cow|horse|unicorn|bear|camel|deer|sheep|goat|pig/.test(id)) this.tone(190, 130, .45, 'sawtooth', .06);
    else this.tone(1200, 1500, .06, 'triangle', .05);
  },
  play(k) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    switch (k) {
      case 'place': this.tone(260, 520, .09, 'square', .07); break;
      case 'block': this.noise(.07, .25, 900); this.tone(180, 120, .06, 'triangle', .12); break;
      case 'break': this.noise(.12, .3, 500); break;
      case 'paint': this.tone(600, 900, .07, 'triangle', .08); break;
      case 'ui': this.tone(880, 880, .03, 'square', .03); break;
      case 'err': this.tone(170, 110, .14, 'square', .06); break;
      case 'step': this.noise(.045, .07, 420 + Math.random() * 200); break;
      case 'honk': this.tone(415, 405, .13, 'square', .05); setTimeout(() => this.on && this.tone(415, 400, .2, 'square', .05), 170); break;
      case 'bell': this.tone(1760, 1760, .09, 'triangle', .06); setTimeout(() => this.on && this.tone(1760, 1740, .22, 'triangle', .05), 130); break;
      case 'eek': this.tone(720, 1500, .16, 'sine', .06); setTimeout(() => this.on && this.tone(1500, 1100, .22, 'sine', .05), 150); break;
      case 'door': this.noise(.05, .2, 300); this.tone(140, 90, .07, 'triangle', .1); break;
      case 'brake': this.noise(.3, .12, 2600); break;
      case 'hi': this.tone(660, 990, .08, 'triangle', .07); setTimeout(() => this.on && this.tone(990, 1320, .1, 'triangle', .06), 90); break;
      case 'ok': this.tone(520, 520, .06, 'square', .05); setTimeout(() => this.on && this.tone(780, 780, .09, 'square', .05), 70); break;
    }
  },
};
addEventListener('pointerdown', () => Sfx.init(), true);
