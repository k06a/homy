// ---------- music: an endless, calm and flowing score composed on the fly (WebAudio synthesis, no files) ----------
// The piece is a function of the world seed and the number of the phrase:
//   key block (16 phrases) → section (4 phrases: a chord progression, a motif, a plan of the melody) → phrase (2 bars, a chord a bar) → notes.
// Every level is drawn from its own hash, so the score never repeats and the same world always sings the same piece.
// The mood (home, night, flight, settlement, biome) is read once per phrase and picks the tempo, the layers, the register
// and how often the rising "call" motif sounds. A harp-like ripple of chord notes and a steady bass pulse carry it forward:
// gentler at home and at night, running in sixteenths outdoors, higher and lighter in flight.
const MU_PENT = [0, 2, 4, 7, 9], MU_LYD = [2, 4, 6, 9, 11];
// chords of the key as pitch classes: [bass, tones (triad first, then the colour)]; 7 is the lydian II over the tonic, the "far away" chord
const MU_CH = { 0: [0, [0, 4, 7, 2]], 1: [2, [2, 5, 9, 0]], 2: [4, [4, 7, 11, 2]], 3: [5, [5, 9, 0, 7]], 4: [7, [7, 11, 2, 9]], 5: [9, [9, 0, 4, 7]], 7: [0, [2, 6, 9, 4]] };
// a progression is four chords, one a bar: plain and sure of itself, with a cadence that leads back to the start
const MU_PROG = {
  home: [[0, 4, 5, 3], [0, 3, 0, 4], [0, 5, 3, 4], [0, 3, 5, 4], [0, 2, 3, 4], [3, 0, 3, 4]],
  open: [[0, 4, 5, 3], [3, 4, 5, 0], [0, 2, 3, 4], [0, 7, 3, 4], [3, 0, 4, 5], [0, 3, 1, 4], [0, 4, 3, 4]],
  night: [[0, 5, 3, 4], [5, 3, 0, 4], [0, 3, 0, 4], [3, 0, 5, 4]],
};
// melody shapes in steps of the pentatonic scale: calls rise (sol do re mi…), answers come back home
const MU_CALL = [[-2, 0, 1, 2], [0, 2, 3], [-2, 0, 2, 1], [0, 3, 4, 5], [-2, 0, 1, 3], [0, 1, 2, 4]];
const MU_ANS = [[2, 1, 0], [4, 3, 2, 0], [1, 0, -2, 0], [3, 2, 1, 0], [2, 0, 1, 0], [4, 2, 1, 0]];
// what the melody does in the four phrases of a section: c call, a answer, w wandering, e echo of the call, . silence
const MU_PLAN = ['caca', 'cawa', 'cwca', 'cewa', 'wcwa', 'ca.a', 'ceca', 'cawc'];
// grooves: a rhythm lives for six sections (two to three minutes), then the piece takes a breath and another one comes in.
// Per bar of four beats: r ripple steps [beat, accent], b bass beats, then soft percussion [beat, loudness]: s shaker, k thump, c click
const MU_ST = (n, f) => Array.from({ length: n }, (_, i) => [i * 4 / n, f(i)]);
const MU_GROOVE = [
  { r: MU_ST(16, i => i % 4 ? i % 2 ? .5 : .72 : 1), b: [0, 2], s: MU_ST(8, i => i % 2 ? 1 : .5), k: [[0, 1], [2.5, .6]], c: [[1, .7], [3, 1]] },                      // straight: running sixteenths
  { r: MU_ST(8, i => i === 0 || i === 3 || i === 6 ? 1 : .5), b: [0, 1.5, 3], s: MU_ST(8, i => i === 3 || i === 6 ? 1 : .55), k: [[0, 1], [1.5, .7]], c: [[3, 1]] },       // three, three, two
  { r: MU_ST(12, i => i % 3 ? .55 : 1), b: [0, 2, 3.667], s: MU_ST(12, i => i % 3 ? i % 3 === 2 ? .75 : .4 : 1), k: [[0, 1]], c: [[2, 1]] },                          // a lilt in triplets
  { r: MU_ST(8, i => i % 2 ? 1 : .5), b: [0, 2, 3.5], s: MU_ST(16, i => i % 4 === 2 ? 1 : .4), k: [[0, 1], [2, .7]], c: [[1.5, .8], [3.5, 1]] },                      // a bounce on the off-beats
  { r: MU_ST(8, i => i % 4 ? i % 2 ? .6 : .75 : 1), b: [0, 2], s: MU_ST(4, () => 1).map(x => [x[0] + .5, 1]), k: [[0, 1]], c: [[3, 1]], fig: [0, 3, 1, 3, 0, 4, 2, 4] },   // low, high, middle, high
];
const MU_WAVE = { snow: 'bell', tropic: 'kal', savanna: 'kal', desert: 'kal', sakura: 'kal' };
const mod = (a, n) => ((a % n) + n) % n;
const Music = {
  on: store.get('mus', 1), g: null, n: 0, t: 0, seed: 1, w: null, vol: .6, at: [],
  m: { home: 1, night: 0, fly: 0, town: 0, sanct: 0, glow: 0, storm: 0, bio: 'meadow' },
  rng(level, i) { return RNG((this.seed ^ Math.imul(level + 1, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA6B)) >>> 0); },
  // phrase n in mood m as a list of notes: { l: layer (0 pad, 1 melody, 2 ripple, 3 bass, 4 sparkles, 5 percussion with p = its kind), b: bar, p: midi pitch, t: beat, v: loudness, d: length }
  phrase(n, m) {
    const sec = Math.floor(n / 4), k = n & 3, S = this.rng(1, sec), R = this.rng(3, n), d = [S(), S(), S(), S(), S()];
    const sanct = clamp(m.sanct || m.park || 0, 0, 1), glow = clamp(m.glow || 0, 0, 1), storm = clamp(m.storm || 0, 0, 1);
    const key = 55 + mod([0, 2, 3, 5, 7, 9, 10][this.rng(9, 0).int(0, 6)] + [0, 0, 5, 7, 2, 9][this.rng(0, sec >> 2).int(0, 5)], 12);   // the tonic, G3…F#4
    const night = m.night > .5, pool = MU_PROG[night || (storm > .55 && !m.home) ? 'night' : m.home ? 'home' : 'open'], prog = pool[Math.floor(d[0] * pool.length)];
    const chs = [prog[(2 * k) & 3], prog[(2 * k + 1) & 3]];   // a chord a bar: the progression goes round twice in a section
    const arc = [.5, .7, .95, .7][sec & 3] + (d[1] - .5) * .2;   // how full this section sounds: the piece breathes in and out
    let bpm = 84 - 10 * m.night + 6 * m.fly - 4 * m.home + 2 * m.town - (m.bio === 'snow' ? 3 : 0) - 3 * sanct - 2 * glow + 4 * storm, ev = [];
    const at = (pc, lo) => lo + mod(key + pc - lo, 12);   // the lowest pitch of a pitch class from lo up
    // the groove of these six sections; five grooves go round in a shuffled order, so two in a row are never the same
    const gi = Math.floor(sec / 6), gc = Math.floor(gi / 5), ord = c => { const o = this.rng(4, c).shuffle([0, 1, 2, 3, 4]); return o; }, o = ord(gc);
    if (gc > 0 && o[0] === ord(gc - 1)[4]) { o[0] = o[1]; o[1] = ord(gc - 1)[4]; }
    const Gr = this.rng(5, gi), gv = MU_GROOVE[o[gi % 5]], rest = sec % 6 === 5, entry = sec % 6 === 0 && k === 0, calm = night || m.home || sanct > .5;   // rest: the breath before the next groove
    const rw = Gr.pick(['felt', 'kal', 'felt', 'bell']), dbpm = Gr.pick([-6, -3, 0, 3, 6]);
    const wav = gv.fig || [[0, 1, 2, 3, 4, 3, 2, 1], [0, 1, 2, 3, 2, 1], [0, 2, 1, 3, 2, 4, 3, 5], [0, 1, 2, 3, 4, 5, 4, 3, 2, 1]][Gr.int(0, 3)];
    for (let b = 0; b < 2; b++) {
      const ch = MU_CH[chs[b]], t0 = b * 4;
      // pad: a quiet glue under everything, the chord in close position (deeper swell under storm or sanctuary canopy)
      for (const pc of ch[1]) ev.push({ l: 0, b, p: at(pc, 56 + (m.fly ? 5 : 0)), t: t0, v: .0045 * (1 + .45 * storm + .2 * sanct), d: 4 });
      // bass: the pulse of the groove, the root on one and lighter notes after it; an octave higher and lighter in flight
      const lo = m.fly ? 48 : 36;
      (rest ? [0] : gv.b).forEach((q, i) => ev.push({ l: 3, b, p: at(i && d[3] > .5 ? ch[1][2] : ch[0], lo + (i && d[3] <= .5 ? 12 : 0)), t: t0 + q, v: (i ? .017 : .03) * (m.fly ? .65 : 1) * (1 + .22 * storm - .12 * sanct), d: i ? .8 : 1 }));
      // the ripple: the notes of the chord run up and down like a harp in the rhythm of the groove (every other step at home, at night and in a breath)
      const base = (m.fly ? 67 : m.home ? 57 : 60) + (m.bio === 'snow' || glow > .5 ? 5 : 0), lad = ch[1].flatMap(pc => [at(pc, base), at(pc, base + 12)]).sort((x, y) => x - y);
      const thin = rest || (calm && gv.r.length > 8 && arc < .8) ? gv.r.length === 12 ? 3 : 2 : 1;
      gv.r.forEach(([q, acc], i) => {
        if (thin === 3 ? i % 3 === 1 : i % thin) return;
        ev.push({ l: 2, b, p: i ? lad[wav[(i + (b ? 3 : 0)) % wav.length]] : lad[0], t: t0 + q + (i ? (R() - .5) * .02 : 0), v: .032 * acc * (.75 + arc * .35) * (.9 + R() * .2) * (night ? .8 : 1) * (thin > 1 ? 1.2 : 1), d: thin > 1 ? .6 : .4 });
      });
      // soft percussion: a shaker, a low thump and a wooden click; gentler in sanctuaries, tauter in a storm
      if (!rest && !entry) {
        const pv = (m.home ? .5 : 1) * (night ? .6 : 1) * (1 - .4 * sanct) * (1 + .15 * storm);
        for (const [q, v] of gv.s) ev.push({ l: 5, b, p: 1, t: t0 + q, v: Math.min(.055, .03 * v * pv * (.85 + R() * .3)), d: 0 });
        if (arc > .6 && !m.fly && !night) for (const [q, v] of gv.k) ev.push({ l: 5, b, p: 0, t: t0 + q, v: Math.min(.055, .045 * v * pv), d: 0 });
        if (arc > .6 && !m.home) for (const [q, v] of gv.c) ev.push({ l: 5, b, p: 2, t: t0 + q, v: Math.min(.055, .022 * v * pv), d: 0 });
      }
    }
    bpm = clamp(bpm + (rest ? -4 : dbpm), 60, 98);
    // melody: the section has one call and one answer; phrases state them, vary them and echo them, and seldom stay silent
    const M = this.rng(2, sec), call = M.pick(MU_CALL), ans = M.pick(MU_ANS), gaps = [0, 1, 2, 3, 4].map(() => M.pick([2, 2, 1, 1, 3, 2])), s0 = M.pick([0, 0, 2, 4]);
    let what = (rest ? '.c.a' : arc < .47 ? 'c..a' : MU_PLAN[Math.floor(d[4] * MU_PLAN.length)])[k];
    if (what === 'c' && R() > (m.home ? .75 : night ? .6 : .92)) what = 'w';   // outdoors the call sounds more often
    const pit = (i, b) => key + 12 * Math.floor(i / 5) + (chs[b] === 7 ? MU_LYD : MU_PENT)[mod(i, 5)];
    const reg = (m.fly ? 77 : night ? 68 : m.home ? 71 : 73) + (m.bio === 'snow' || glow > .5 ? 3 : 0);
    let shape = what === 'c' || what === 'e' ? call : what === 'a' ? ans : null;
    if (what === 'w') { shape = [R.int(0, 2)]; for (let i = R.int(3, 5); i--;) shape.push(clamp(shape[shape.length - 1] + R.pick([-1, -1, 1, 1, 1, -2, 2]), -3, 4)); }
    if (shape) {
      let i0 = 0; for (let i = -10; i < 30; i++) if (Math.abs(pit(i, 0) - reg) < Math.abs(pit(i0, 0) - reg)) i0 = i;
      const echo = what === 'e', ns = echo ? shape.slice(-2) : shape, g = what === 'a' ? gaps.slice().reverse() : gaps, slots = [];
      let slot = echo ? 3 : what === 'a' ? Math.min(4, s0 + 2) : s0;
      ns.forEach((o, j) => { slots.push(slot); slot += Math.min(g[j % 5], Math.max(1, Math.floor((13 - slot) / (ns.length - j)))); });
      // slide the shape along the scale so that it ends on a note of the chord that sounds there (a firm landing)
      const lb = slots[ns.length - 1] >> 3, tri = MU_CH[chs[lb]][1].slice(0, 3), last = shape[shape.length - 1]; let sh = 0;
      for (const s of [0, 1, -1, 2, -2]) if (tri.includes(mod(pit(i0 + s + last, lb) - key, 12))) { sh = s; break; }
      ns.forEach((o, j) => {
        const end = j === ns.length - 1, b = slots[j] >> 3;
        ev.push({ l: echo ? 4 : 1, b, p: pit(i0 + sh + o + (echo && !m.fly ? 5 : 0), b), t: slots[j] / 2 + (R() - .5) * .03, v: (echo ? .022 : .06) * (.85 + R() * .25) * (night ? .8 : 1), d: end ? 1.8 : .9 });
      });
    }
    // sparkles: stars at night, bioluminescent glades, sanctuaries, and glints of light in flight (dimmed in storms)
    const q0 = m.fly ? .22 : night && !m.home ? .08 : !m.home && arc > .7 ? .1 : 0;
    const q = clamp((q0 + .16 * glow + .08 * sanct) * (1 - .7 * storm), 0, .28);
    if (q) for (let i = 0; i < 16; i++) if (R() < q) ev.push({ l: 4, b: i >> 3, p: 76 + mod(pit(R.int(0, 4), i >> 3) - 76, 12) + 12 * R.int(0, 1), t: i / 2 + (R() - .5) * .05, v: .012 + R() * .012, d: .5 });
    const wave = glow > .45 ? 'bell' : sanct > .5 && !MU_WAVE[m.bio] ? 'kal' : MU_WAVE[m.bio] || 'felt';
    const wet = clamp((m.fly ? .5 : m.home ? .25 : .36) + .12 * sanct + .14 * glow - .06 * storm, .18, .62);
    return { bpm, ev, key, chs, groove: o[gi % 5], rw: glow > .5 ? 'bell' : rw, wave, wet };
  },
  // the instruments: per layer a bus with a soft low-pass and a send to one shared reverb, then a gentle compressor
  graph(c) {
    const G = () => c.createGain(), out = G(), comp = c.createDynamicsCompressor(), rev = c.createConvolver(), wet = G();
    const sr = c.sampleRate, n = Math.floor(sr * 2.6), ir = c.createBuffer(2, n, sr), r = mulberry(7);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); let v = 0; for (let i = 0; i < n; i++) { v = v * .6 + (r() * 2 - 1) * .4; a[i] = v * Math.pow(1 - i / n, 2.4) * Math.min(1, i / (sr * .015)); } }   // a room: dull noise dying away
    rev.buffer = ir; comp.threshold.value = -22; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .4;
    out.gain.value = 0; wet.gain.value = .4; rev.connect(wet); wet.connect(comp); comp.connect(out);
    out.connect(typeof Sfx !== 'undefined' && Sfx.bus ? Sfx.bus(c) : c.destination);
    const bus = (lp, send) => { const g = G(), f = c.createBiquadFilter(), s = G(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .4; s.gain.value = send; g.connect(f); f.connect(comp); f.connect(s); s.connect(rev); g.f = f; return g; };
    const wave = h => c.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h]));
    const g = { c, out, wet, want: 0, bus: [bus(1000, .5), bus(3400, .45), bus(1700, .3), bus(420, .05), bus(9000, .7)],
      w: { felt: wave([1, .42, .16, .08, .03, .015]), kal: wave([1, .08, .3, 0, .07, .02]), bell: wave([1, .02, .28, 0, 0, .14, 0, 0, .05]) } };
    const nb = c.createBuffer(1, sr, sr), na = nb.getChannelData(0); for (let i = 0; i < sr; i++) na[i] = r() * 2 - 1;
    const sh = c.createBiquadFilter(), ss = G(); sh.type = 'bandpass'; sh.frequency.value = 6500; sh.Q.value = .9; ss.gain.value = .25; sh.connect(comp); sh.connect(ss); ss.connect(rev); g.nb = nb; g.sh = sh;
    // the pad breathes: a very slow wave opens and closes its filter
    const lfo = c.createOscillator(), la = G(); lfo.frequency.value = .045; la.gain.value = 260; lfo.connect(la); la.connect(g.bus[0].f.frequency); lfo.start();
    return g;
  },
  // a struck or plucked note: instant attack, then it rings out; high notes die sooner and sound softer, as on real strings
  hit(g, l, wave, p, t, v, d) {
    const c = g.c, o = c.createOscillator(), a = c.createGain(), f = 440 * Math.pow(2, (p - 69) / 12), k = Math.pow(262 / f, .35), dec = d * Math.min(1.6, k);
    a.gain.value = 0;
    o.setPeriodicWave(wave); o.frequency.value = f;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v * Math.min(1.2, k), t + (l === 3 ? .06 : .012)); a.gain.setTargetAtTime(0, t + .07, dec);
    o.connect(a); a.connect(g.bus[l]); o.onended = () => { try { o.disconnect(); a.disconnect(); } catch (e) {} }; o.start(t); o.stop(t + .1 + dec * 6);
  },
  // percussion: 0 a low thump (a sine that drops), 1 a shaker (a grain of noise), 2 a wooden click
  perc(g, k, t, v) {
    const c = g.c, a = c.createGain(); let o; a.gain.value = 0;   // silent until its envelope starts: a sample at full gain would be a click
    if (k === 1) {
      o = c.createBufferSource(); o.buffer = g.nb; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .002); a.gain.setTargetAtTime(0, t + .005, .028);
      o.connect(a); a.connect(g.sh); o.onended = () => { try { o.disconnect(); a.disconnect(); } catch (e) {} }; o.start(t, (t * 7.3) % .7); o.stop(t + .25); return;
    }
    o = c.createOscillator();
    if (k) { o.frequency.value = 1180; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .002); a.gain.setTargetAtTime(0, t + .003, .018); a.connect(g.bus[4]); }
    else { o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(48, t + .11); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .008); a.gain.setTargetAtTime(0, t + .03, .07); a.connect(g.bus[3]); }
    o.connect(a); o.onended = () => { try { o.disconnect(); a.disconnect(); } catch (e) {} }; o.start(t); o.stop(t + .5);
  },
  // a pad voice: two slightly detuned triangles that swell in and melt into the next chord
  pad(g, p, t, dur, v) {
    const c = g.c, a = c.createGain(), f = 440 * Math.pow(2, (p - 69) / 12); let left = 2;
    a.gain.value = 0;
    a.gain.setValueAtTime(0, t); a.gain.setTargetAtTime(v, t, .8); a.gain.setTargetAtTime(0, t + dur - .4, 1.1); a.connect(g.bus[0]);
    for (const ct of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = ct;
      o.connect(a); o.onended = () => { try { o.disconnect(); if (!--left) a.disconnect(); } catch (e) {} }; o.start(t); o.stop(t + dur + 6);
    }
  },
  // schedule phrase n at time t0; returns its length in seconds
  play(g, n, t0, m) {
    const P = this.phrase(n, m), b = 60 / P.bpm;
    g.wet.gain.setTargetAtTime(P.wet, t0, 2);
    for (const e of P.ev) {
      const t = Math.max(t0, t0 + e.t * b);
      if (!e.l) this.pad(g, e.p, t, e.d * b, e.v); else if (e.l === 5) this.perc(g, e.p, t, e.v); else this.hit(g, e.l, g.w[e.l === 1 ? P.wave : e.l === 4 ? 'bell' : e.l === 2 ? P.rw : 'felt'], e.p, t, e.v, e.d);
    }
    return 8 * b;
  },
  // where the player is, what time it is, and whether they stand in a biophilic park/sanctuary, glowing night glade, or storm
  sense() {
    const W = Walk, w = W.w, p = W.p, m = this.m; if (!w || !p) return m;
    const bx = w.meta.box, ly = w.meta.ly || 0, h = Life.hourOf(W.dayT || 0), T = w.T;
    m.home = bx && p.x > bx.x0 && p.x < bx.x1 && p.z > bx.z0 && p.z < bx.z1 && p.y < ly + GY + bx.h ? 1 : 0;
    m.night = h >= 21 || h < 7 ? 1 : h > 19 ? (h - 19) / 2 : h < 8 ? 8 - h : 0;
    m.fly = p.fly ? 1 : 0; m.town = 0; m.bio = BIOMES[T && T.hb || 0];
    let pk = 0;
    if (T && w.inf && !m.home) {
      const s = Settle.at(T, p.x, p.z);
      if (s && Math.hypot(s.x - p.x, s.z - p.z) < s.R + 20) {
        m.town = 1; const P = s.plan;
        if (P && P.parks) for (const q of P.parks) if (!q.sp && Math.abs(p.x - q.x) < q.w / 2 + 18 && Math.abs(p.z - q.z) < q.d / 2 + 18) { pk = 1; break; }
        if (!pk && P && P.jets) for (const j of P.jets) if (Math.hypot(p.x - j.x, p.z - j.z) < 36) { pk = .8; break; }
      }
    }
    const wxS = typeof Wx !== 'undefined' ? clamp(Math.max(Wx.storm || 0, Wx.on ? Math.max(Wx.s || 0, (Wx.r || 0) * .45) : 0), 0, 1) : 0;
    const gl = T && T.glow ? T.glow(p.x, p.z) : 0, bioC = typeof Sfx !== 'undefined' && Sfx.L.bio > 2 ? .65 : 0;
    const wantGlow = clamp(gl * Math.max(.2, m.night) + bioC, 0, 1);
    const wantSanct = clamp(Math.max(pk, !m.home && !m.town && !m.fly && gl > .35 ? .65 : 0) * (1 - wxS * .8), 0, 1);
    m.storm = lerp(m.storm || 0, wxS, .45); m.glow = lerp(m.glow || 0, wantGlow, .4); m.sanct = lerp(m.sanct || 0, wantSanct, .4);
    return m;
  },
  // the conductor (a slow timer): keeps a second or so of music scheduled ahead on the context of the sound effects.
  // A context put to sleep in the background keeps what is scheduled and goes on from the same note; a recreated one gets new instruments
  tick() {
    const c = Sfx.ctx; if (!c || c.state !== 'running') return;
    if (!this.g || this.g.c !== c) { this.g = this.graph(c); this.t = 0; }
    const g = this.g, t = c.currentTime, W = Walk.w, want = this.on && Game.state === 'walk' && W && !Jam.busy() && !Radio.busy() ? 1 : 0;   // somebody plays an instrument, or the car radio plays: the music waits
    if (want !== g.want) { g.want = want; g.out.gain.setTargetAtTime(want * this.vol, t, want ? .8 : .3); }
    if (!want) return;
    if (this.w !== W) { this.w = W; this.seed = W.seed | 0; this.n = 4 * (Math.floor((Life.T || 0) * 2) & 0xffff); this.t = 0; }   // the piece goes on with the clock of the world
    if (this.t < t + .05) this.t = t + .15;
    while (this.t - t < 1.2) { this.at.push(this.t); if (this.at.length > 4) this.at.shift(); this.t += this.play(g, this.n++, this.t, this.sense()); }
  },
  toggle() { this.on = this.on ? 0 : 1; store.set('mus', this.on); this.tick(); },
  // a piece of the score as sound data, for tests and samples: seconds, a mood or a function phrase → mood, seed, first phrase
  render(sec, m, seed, from) {
    const AC = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : window.webkitOfflineAudioContext;
    const c = new AC(2, Math.max(1, Math.floor(44100 * sec)), 44100), g = this.graph(c), s0 = this.seed;
    g.out.gain.value = this.vol; this.seed = seed | 0;
    try { for (let t = .1, n = from || 0; t < sec; n++) t += this.play(g, n, t, typeof m === 'function' ? m(n) : m || this.m); }
    finally { this.seed = s0; }
    return c.startRendering();
  },
};
setInterval(() => Music.tick(), 300);
