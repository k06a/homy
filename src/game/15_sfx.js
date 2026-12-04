// ---------- sounds (WebAudio synthesis, no files) ----------
// What a voxel of each material does to sound, three numbers per material (index = MAT id + 1, 0 is air, SFX_FURN is furniture):
//   block: how much quieter a sound gets through it, muffle: how much of its highs it takes away (both: 1 = a voxel of a plain wall),
//   absorb: the share of a sound it does not give back as an echo (0 a mirror, 1 open sky). Stone, glass and metal ring,
//   wood is warmer, cloth, books, leaves and earth swallow; glass and thin things let sound through, earth and stone do not.
const SFX_IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent || '') || /Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);   // iPhone, iPad (also as a Mac)
const SFX_FURN = 31, SFX_AC = new Float32Array(32 * 3);
{
  const T = { plain: [.8, 1, .08], brick: [1.1, 1.2, .04], wood: [.6, .9, .12], tile: [1, 1.1, .02], grass: [1, 1.4, .3], stone: [1.2, 1.3, .05], concrete: [1.2, 1.3, .03], metal: [.9, .7, .04], glass: [.3, .45, .04], water: [.15, .9, .2],
    fabric: [.22, 1.1, .6], roof: [.7, 1, .1], dirt: [1, 1.5, .35], sand: [.9, 1.5, .5], leaves: [.05, .14, .45], glow: [.3, .45, .05], marble: [1.2, 1.2, .015], leather: [.3, 1, .4], screen: [.3, .45, .05], siding: [.55, .85, .14],
    books: [.6, 1.3, .5], flame: [0, 0, 0], checker: [1, 1.1, .02], petal: [.04, .12, .4], biolum: [.05, .14, .45], lava: [1, 1.3, .15], neon: [.3, .45, .04], gmoss: [.3, .5, .3] };
  for (const k in T) SFX_AC.set(T[k], (MAT[k] + 1) * 3);
  SFX_AC.set([.3, .5, .4], SFX_FURN * 3);
}
// rays: samples per occlusion ray (one a voxel up to 128 voxels, so that a thin wall is not stepped over), reach of the room probe (voxels), what going round a corner costs; distance: roll-off, the gain below which a sound is not played
const SFX_RAY = 128, SFX_ROOM = 130, SFX_BEND = 2.5, SFX_ROLL = 2, SFX_CUT = .03, SFX_RT = [.35, 1, 2.6], SFX_WET = .55;
// the distance (voxels, 5 to a metre) within which a sound is at full volume: quiet things are heard near, loud ones far
const SFX_REF = {
  yeti: 40, bigfoot: 34, stone_troll: 40, lake_monster: 50, sea_serpent: 50, kraken: 50, thunderbird: 80, witch: 30,
  step: 14, run: 17, click: 8, swish: 8, pop: 10, door: 12, place: 12, block: 12, break: 12, paint: 10, hi: 14, eek: 16,
  bell: 16, honk: 24, brake: 22, crash: 30, siren: 34, rotor: 70, turbine: 65, waterfall: 55, cave: 22, biolum: 18,
  dragon: 45, jet: 160, horn: 140, xbell: 26, clack: 30, whale: 60, wolf: 22, pet_dog: 18, horse: 18, cow: 18,
  dolphin: 20, kick: 22, pock: 16, thud: 12, whistle: 40,
};
const Sfx = {
  ctx: null, on: store.get('snd', 1),
  ios: SFX_IOS,
  make() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    for (const lp of [this.wn, this.rn, this.jn]) if (lp && lp.src) { try { lp.src.stop(); lp.src.disconnect(); lp.f.disconnect(); lp.g.disconnect(); } catch (e) {} }
    if (this.ctx) { try { this.ctx.close(); } catch (e) {} }
    this.ctx = this.wn = this.rn = this.jn = this.busC = this.busG = this.busF = this.spC = this.spIn = this.spOut = this.spG = null;
    this.dead = 0; this.born = performance.now();   // loops and buses belong to the old context and are rebuilt on demand
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx; c.onstatechange = () => { if (!document.hidden && this.ctx === c) this.back(); };   // an interruption while in front (a call, Siri)
  },
  // resume a context the system has put to sleep: 'suspended', or 'interrupted' on iOS after the app was in the background
  wake() {
    const c = this.ctx; if (!c || c.state === 'running' || c.state === 'closed') return;
    try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  },
  // back in front (visibilitychange, pageshow, focus): resume, then check that the clock really moves; a context that stays asleep or
  // frozen is replaced at once, and everything that plays builds its nodes again on the new one (they all compare the context).
  // iOS may refuse to start the new one without a touch: then the next gesture starts it (init).
  back() {
    const c = this.ctx; if (!c || document.hidden || c.state === 'closed') return;
    this.wake(); const t0 = c.currentTime; clearTimeout(this.bk);
    this.bk = setTimeout(() => {
      if (this.ctx !== c || document.hidden) return;
      if (c.state === 'running' && c.currentTime > t0) return;
      if (performance.now() - this.born > 1000) { this.make(); this.wake(); this.n = (this.n || 0) + 1; }
    }, 600);
  },
  // called from a user gesture: create, resume or, if the context no longer comes back to life, replace it. On iOS the first touch
  // after the background always starts a new context: an old one there can say 'running' with a moving clock and still be silent
  init() {
    const away = this.away && this.ios; this.away = 0;
    if (!this.ctx || this.ctx.state === 'closed' || away || (this.dead && performance.now() - this.born > 1000)) { if (this.ctx) this.n = (this.n || 0) + 1; this.make(); }
    const c = this.ctx; if (!c) return;
    this.wake();
    // iOS can leave a context that stays non-running or reports 'running' with a frozen clock: check that time really moves
    const t0 = c.currentTime; clearTimeout(this.chk);
    this.chk = setTimeout(() => { if (this.ctx === c && !document.hidden) this.dead = c.state !== 'running' || c.currentTime === t0 ? 1 : 0; }, 500);
  },
  // everything the game itself plays (sounds, music, instruments) goes through one gain, so that voices can push it down (duck)
  bus(c) {
    if (c !== this.ctx) return c.destination;
    if (this.busC !== c) {
      this.busC = c; this.busG = c.createGain(); const f = this.busF = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 22000; f.Q.value = .5;
      this.busG.connect(f); f.connect(c.destination); this.busV = 1; this.busW = 0;
    }
    return this.busG;
  },
  duck(v) {
    const c = this.ctx; if (!c || this.bus(c) !== this.busG || this.busV === v) return;
    this.busV = v; const t = c.currentTime;
    if (this.busG.gain.cancelScheduledValues) this.busG.gain.cancelScheduledValues(t);
    if (c.state === 'running') this.busG.gain.setTargetAtTime(v, t, v < 1 ? .06 : .28);
    else { this.busG.gain.setValueAtTime(v, t); this.busG.gain.value = v; }
  },
  // track transient nodes on a placed spot chain so everything disconnects cleanly once the last source finishes
  link(src, own) {
    const sp = !this.off && this.dst && this.dst._sp; if (sp) sp.n++;
    src.onended = () => {
      for (const n of own) try { n.disconnect(); } catch (e) {}
      if (sp && --sp.n <= 0) for (const n of sp.nodes) try { n.disconnect(); } catch (e) {}
    };
  },
  tone(f0, f1, d, type, vol, dl) {
    const c = this.ctx; if (!c) return;
    f0 = isFinite(f0) && f0 > 20 ? f0 : 440; f1 = isFinite(f1) && f1 > 20 ? f1 : f0;
    d = isFinite(d) && d > .01 ? d : .05; vol = clamp(vol || 0, 0, .95);
    const t = c.currentTime + this.t0 + (dl || 0), atk = Math.min(.004, d * .25);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + d);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(.0008, t + d); g.gain.linearRampToValueAtTime(0, t + d + .012);
    o.connect(g); g.connect(this.dst || this.bus(c)); this.link(o, [o, g]); o.start(t); o.stop(t + d + .04);
  },
  noise(d, vol, freq) {
    const c = this.ctx; if (!c) return;
    d = isFinite(d) && d > .01 ? d : .05; vol = clamp(vol || 0, 0, .95); freq = clamp(freq || 1200, 40, 20000);
    const t = c.currentTime + this.t0, n = Math.max(16, Math.floor(c.sampleRate * d)), pad = Math.ceil(c.sampleRate * .03);
    const buf = c.createBuffer(1, n + pad, c.sampleRate), a = buf.getChannelData(0), atk = Math.max(1, Math.min(n >> 2, Math.floor(c.sampleRate * .003)));
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) * Math.min(1, i / atk);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.dst || this.bus(c)); this.link(s, [s, f, g]); s.start(t);
  },
  // ---------- sound in the space of the world ----------
  // Every sound that belongs to the world has a place: Sfx.play(kind, at), Sfx.animal(id, at), Sfx.splash(k, at), Sfx.from(at, ref, fn);
  // `at` is [x, y, z] or anything with x, z (and y). Without a place a sound is flat: the interface and the music are not in the world.
  //   · direction and distance: an HRTF panner per sound, the listener is the camera (the head in a headset), set every frame (hear);
  //   · what stands in between: three voxel rays from the ear to the source (occ) sum what the materials on the way do to the
  //     loudness and to the high frequencies (SFX_AC), the easiest of the three wins (plus a quarter of the straight one): sound finds its way round a corner;
  //   · the room: one ray a frame out of 24 from the ear (probe) measures how far the walls are and how much they absorb; Eyring's
  //     formula turns that into a reverberation time and a level, three ready impulse responses are mixed to match (space).
  // Nothing is stored in the world and nothing is computed while it is silent, except that one ray a frame.
  t0: 0, off: 0,
  L: { ok: 0, x: 0, y: 0, z: 0, f: [0, 0, 1], u: [0, 1, 0], w: null, i: 0, d: new Float32Array(24), a: new Float32Array(24).fill(1), rt: 0, wet: 0, open: 1, len: 0, abs: 1, bio: 0, bc: 0 },
  oc: [0, 0],
  pos(o) {
    const P = this.P || (this.P = [0, 0, 0]);
    if (!o) { P[0] = P[1] = P[2] = NaN; return P; }
    if (o.length) { P[0] = o[0]; P[1] = o[1]; P[2] = o[2]; } else { P[0] = o.x; P[1] = o.y == null ? this.L.y : o.y + 4; P[2] = o.z; }
    return P;
  },   // a creature or a car sounds from a little above its feet
  // one ray: what the cells between two points do to a sound, summed into oc = [loudness, highs]. Each cell counts by the length of the
  // line inside it (a walk from cell to cell), so a wall weighs the same wherever the two points stand within their voxels; the first and
  // last 1.6 cells (the ear's own head, the source's own body) are left out. A very long line is sampled instead (SFX_RAY points).
  ray(w, ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz), A = SFX_AC; let g = 0, m = 0;
    if (!isFinite(d)) { this.oc[0] = this.oc[1] = 0; return; }
    if (d > SFX_RAY) {
      const n = SFX_RAY, st = d / n;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n; if (t * d < 1.6 || (1 - t) * d < 1.6) continue;
        const k = w.ac(Math.floor(ax + dx * t), Math.floor(ay + dy * t), Math.floor(az + dz * t));
        if (k > 0 && k < 32) { g += A[k * 3] * st; m += A[k * 3 + 1] * st; }
      }
    } else if (d > 3.2) {
      let t = 1.6 / d; const t1 = 1 - t;
      const sx = Math.abs(dx) > 1e-6 ? Math.sign(dx) : 0, sy = Math.abs(dy) > 1e-6 ? Math.sign(dy) : 0, sz = Math.abs(dz) > 1e-6 ? Math.sign(dz) : 0;
      let X = Math.floor(ax + dx * t), Y = Math.floor(ay + dy * t), Z = Math.floor(az + dz * t);
      const ix = sx ? sx / dx : Infinity, iy = sy ? sy / dy : Infinity, iz = sz ? sz / dz : Infinity;
      let tx = sx ? ((sx > 0 ? X + 1 : X) - ax) / dx : Infinity, ty = sy ? ((sy > 0 ? Y + 1 : Y) - ay) / dy : Infinity, tz = sz ? ((sz > 0 ? Z + 1 : Z) - az) / dz : Infinity;
      for (let n = 0; t < t1 && n < SFX_RAY * 3; n++) {
        const tn = Math.min(tx, ty, tz, t1), k = w.ac(X, Y, Z);
        if (k > 0 && k < 32) { const l = (tn - t) * d; g += A[k * 3] * l; m += A[k * 3 + 1] * l; }
        t = tn; if (tx <= ty && tx <= tz) { X += sx; tx += ix; } else if (ty <= tz) { Y += sy; ty += iy; } else { Z += sz; tz += iz; }
      }
    }
    this.oc[0] = g; this.oc[1] = m;
  },
  // from the listener to a point: [loudness loss, loss of highs] in voxels of a stone wall
  occ(x, y, z) {
    const L = this.L, w = L.w, o = this.oc;
    if (!w || !w.ac || !isFinite(x + y + z + L.x + L.y + L.z)) { o[0] = o[1] = 0; return o; }
    this.ray(w, L.x, L.y, L.z, x, y, z); const g = o[0], m = o[1]; if (!g && !m) return o;
    // two more rays that leave the ear sideways and upwards: an open door or a window next to the straight line lets the sound through
    const dx = x - L.x, dz = z - L.z, h = Math.hypot(dx, dz), sx = h > 1e-6 ? -dz / h * 5 : 5, sz = h > 1e-6 ? dx / h * 5 : 0; let g2 = g, m2 = m;
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1; this.ray(w, L.x + sx * s, L.y + (i ? 3 : 0), L.z + sz * s, x, y, z);
      const pg = o[0] + SFX_BEND, pm = o[1] + SFX_BEND; if (pg < g2) { g2 = pg; m2 = pm; }
    }
    o[0] = g2 + (g - g2) * .25; o[1] = m2 + (m - m2) * .25; return o;   // the easiest way wins, the straight line still counts a little
  },
  // a place for a sound: the node to play into (dst), or null when it is too far to be heard
  spot(at, ref) {
    const c = this.ctx, L = this.L; if (!L.ok || !c.createPanner) return this.bus(c);
    ref = isFinite(ref) && ref > 0 ? ref : 10;
    const P = this.pos(at), x = P[0], y = P[1], z = P[2];
    if (!isFinite(x + y + z + L.x + L.y + L.z)) return this.bus(c);   // a place that is not a place: play it flat
    const d = Math.hypot(x - L.x, y - L.y, z - L.z), far = d > ref ? ref / (ref + SFX_ROLL * (d - ref)) : 1;
    if (far < SFX_CUT) return null;
    const o = this.occ(x, y, z), g = c.createGain(), pn = c.createPanner(), nodes = [g, pn]; let head = g;
    g.gain.value = 1 / (1 + o[0] * .35);   // three voxels of stone (60 cm) take about 7 dB, the rest is the lost highs
    if (o[1] > .05) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5;
      f.frequency.value = Math.max(350, 20000 / (1 + o[1] * 1.2)); f.connect(g); head = f; nodes.push(f);
    }
    pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.rolloffFactor = SFX_ROLL; pn.maxDistance = 1e5;
    // avoid a zero-length listener-to-source vector when the source sits at the exact ear position
    const px = d < 1e-3 ? L.x + L.f[0] * .01 : x, py = d < 1e-3 ? L.y + L.f[1] * .01 : y, pz = d < 1e-3 ? L.z + L.f[2] * .01 : z;
    if (pn.positionX) { pn.positionX.value = px; pn.positionY.value = py; pn.positionZ.value = pz; } else pn.setPosition(px, py, pz);
    g.connect(pn); pn.connect(this.bus(c));
    if (L.wet > .02) { const s = c.createGain(); s.gain.value = far; g.connect(s); s.connect(this.space(c)); nodes.push(s); }
    if (!this.off) head._sp = { n: 0, nodes };
    this.last = { x, y, z, d, far, g: g.gain.value, cut: head === g ? 20000 : head.frequency.value, wall: o[0], muf: o[1] };   // for the tests
    return head;
  },
  // a ready buffer of samples (a voice line of 17_babble.js) into the same place; gives the source, so that it can be cut off cleanly
  buf(a, sr, vol) {
    const c = this.ctx, t = c.currentTime + this.t0, b = c.createBuffer(1, a.length, sr), s = c.createBufferSource(), g = c.createGain();
    b.getChannelData(0).set(a); s.buffer = b; vol = clamp(vol || 0, 0, 1);
    g.gain.value = vol; g.gain.setValueAtTime(vol, t); s._g = g; s._c = c;
    s.connect(g); g.connect(this.dst || this.bus(c)); this.link(s, [s, g]); s.start(t); return s;
  },
  // fade out a buffer source over 12 ms instead of a hard step cutoff
  cut(s) {
    if (!s) return;
    try {
      const c = s._c, g = s._g;
      if (c && g && c.state === 'running') { const t = c.currentTime; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .012); s.stop(t + .016); }
      else s.stop();
    } catch (e) {}
  },
  // run fn with every tone and noise it makes placed at `at`; ref = the distance (in voxels) within which the sound is at full volume;
  // own: it has a switch of its own (the voices), so the 🔊 switch does not silence it
  from(at, ref, fn, own) {
    if (!(this.on || own) || !this.ctx || (this.ctx.state !== 'running' && !this.off)) return;
    const d = at ? this.spot(at, ref) : this.bus(this.ctx); if (!d) return;
    this.dst = d;
    try { fn(); } finally {
      this.dst = null;
      if (d._sp && !d._sp.n) for (const n of d._sp.nodes) try { n.disconnect(); } catch (e) {}
    }
  },
  // the reverberation: three impulse responses (a room, a hall, a cave), the mix follows the measured reverberation time
  space(c) {
    if (this.spC === c) return this.spIn; this.spC = c; const I = this.spIn = c.createGain(), O = this.spOut = c.createGain(); O.gain.value = 0; O.connect(this.bus(c)); this.spG = [];
    const R = RNG(0x5e7a11);
    for (const T of SFX_RT) {
      const n = Math.floor(c.sampleRate * T * 1.15), b = c.createBuffer(2, n, c.sampleRate), pre = Math.floor(c.sampleRate * .004);
      for (let ch = 0; ch < 2; ch++) { const a = b.getChannelData(ch); let v = 0; for (let i = pre; i < n; i++) { const t = i / c.sampleRate, k = Math.min(.8, .15 + t / T * .55); v = v * k + (R() * 2 - 1) * (1 - k); a[i] = v * Math.pow(10, -3 * t / T); } }   // -60 dB at T, the highs die first
      const g = c.createGain(), cv = c.createConvolver(); g.gain.value = 0; cv.normalize = true; cv.buffer = b; I.connect(g); g.connect(cv); cv.connect(O); this.spG.push(g);
    }
    this.tune(1); return I;
  },
  tune(hard) {
    const c = this.ctx, L = this.L; if (!c || this.spC !== c) return; const T = c.currentTime + this.t0, set = (p, v) => { if (this.off) p.setValueAtTime(v, T); else if (hard) p.value = v; else p.setTargetAtTime(v, T, .25); };
    set(this.spOut.gain, L.wet * SFX_WET);
    const x = Math.log(Math.max(.05, L.rt)); for (let i = 0; i < 3; i++) { const a = Math.log(SFX_RT[i]), lo = i ? Math.log(SFX_RT[i - 1]) : -9, hi = i < 2 ? Math.log(SFX_RT[i + 1]) : 9; set(this.spG[i].gain, x <= a ? i ? clamp((x - lo) / (a - lo), 0, 1) : 1 : i < 2 ? clamp((hi - x) / (hi - a), 0, 1) : 1); }
  },
  // one ray of the room probe (all of them when `all`): how far the nearest wall is in this direction and how much it absorbs
  probe(all) {
    const L = this.L, w = L.w; if (!w || !w.ac || !isFinite(L.x + L.y + L.z)) return;
    const N = 24, A = SFX_AC, b1 = MAT.biolum + 1, b2 = MAT.gmoss + 1;
    if (all) { L.i = N - 1; L.bc = 0; }   // a whole round from the first ray, so that the summary is of this place only
    for (let q = all ? N : 1; q > 0; q--) {
      const i = L.i = (L.i + 1) % N; if (!i) L.bc = 0;
      const y = 1 - (i + .5) * 2 / N, r = Math.sqrt(1 - y * y), ph = i * 2.399963, dx = Math.cos(ph) * r, dz = Math.sin(ph) * r;
      let t = 1, soft = 0, hit = 0, ab = 1, bio = 0;
      for (; t < SFX_ROOM; t++) {
        const k = w.ac(Math.floor(L.x + dx * t), Math.floor(L.y + y * t), Math.floor(L.z + dz * t));
        if (!(k > 0 && k < 32)) continue;
        if (k === b1 || k === b2) bio = 1;
        if (A[k * 3] < .2) { soft += A[k * 3 + 2] * .12; continue; }   // leaves, biolum and cloth let the ray on and take a little
        hit = t; ab = A[k * 3 + 2]; break;
      }
      L.d[i] = hit; L.a[i] = Math.min(1, (hit ? ab : 1) + soft); L.bc += bio;
      if (i === N - 1) {
        let sa = 0, sd = 0, nh = 0; for (let j = 0; j < N; j++) { sa += L.a[j]; if (L.d[j]) { sd += L.d[j]; nh++; } }
        // Eyring: .161 V / (-S ln(1 - a)) = .04 l / -ln(1 - a) with the mean free path l; .025 instead of .04: a lived-in room is never bare
        const a = clamp(sa / N, .02, .999), len = nh ? sd / nh / 5 * 1.33 : 0;   // mean free path in metres: 4V/S of a ball is 4/3 of its radius
        L.abs = a; L.len = len; L.open = 1 - nh / N; L.bio = L.bc;
        L.rt = clamp(.025 * len / -Math.log(1 - a), 0, 3.2);
        L.wet = clamp((1 - a - .3) / .55, 0, 1) * clamp((.5 - L.open) / .3, 0, 1) * (L.rt > .08 ? 1 : 0);
        this.tune();   // the ground alone is not a room: half of the rays must find something
      }
    }
  },
  // every frame: where the ears are and where they look (the camera, which is the head in a headset), the room around them, water over them
  hear(cam, w, uw) {
    const c = this.ctx, L = this.L, e = cam.eye, f = cam.f, u = cam.u; if (this.off) return;
    // The browser throws on a pose that is not a number, and this runs in the frame's own draw (build 484: a camera without a height
    // stopped every frame there, 1192 times). The ears keep the last place they had (their own copy of it), the frame goes on, and the
    // pose is told once by name: the cause is whoever made the camera so
    const ok = isFinite(e[0] + e[1] + e[2] + f[0] + f[1] + f[2] + u[0] + u[1] + u[2]) && Math.hypot(f[0], f[1], f[2]) > 1e-6 && Math.hypot(u[0], u[1], u[2]) > 1e-6;
    if (ok) { L.x = e[0]; L.y = e[1]; L.z = e[2]; const F = L.f, U = L.u; F[0] = f[0]; F[1] = f[1]; F[2] = f[2]; U[0] = u[0]; U[1] = u[1]; U[2] = u[2]; }
    else Guard.fail('Sfx.hear', new Error('the ears got a pose that is not a number: eye ' + [e[0], e[1], e[2]] + ', forward ' + [f[0], f[1], f[2]] + ', up ' + [u[0], u[1], u[2]]));
    if (L.w !== w) { L.w = w; L.a.fill(1); L.d.fill(0); L.rt = L.wet = L.bio = L.bc = 0; L.open = 1; } L.ok = 1;
    this.probe();
    if (!c || c.state !== 'running') return; this.ears(c);
    if (typeof Voice !== 'undefined') Voice.frame();   // the voices of other players keep their places while the head turns
    uw = uw ? 1 : 0; if (this.bus(c) === this.busG && this.busW !== uw) { this.busW = uw; this.busF.frequency.setTargetAtTime(uw ? 520 : 22000, c.currentTime, .08); }   // a head under water hears everything dull
    if (this.on && !uw && c.currentTime > (this.ambT || 0)) {
      this.ambT = c.currentTime + .75;
      if (typeof Mill !== 'undefined' && Mill.Q && Mill.Q.size) for (const tb of Mill.Q.values()) {
        const q = tb.mill; if (!q || q.r.kind !== 'turbine' || !tb.run || tb.rot.v < 6) continue;
        const m = q.m, K = q.K, hy = m.y + K.hub * .45;
        if (Math.hypot(m.x - L.x, hy - L.y, m.z - L.z) < 220) { this.play('turbine', [m.x, hy, m.z]); break; }
      }
      if (L.open < .18 && L.wet > .45 && L.bio > 1 && Math.random() < .28) {
        const an = Math.random() * TAU; this.play('cave', [L.x + Math.cos(an) * 9, L.y + 2, L.z + Math.sin(an) * 9]);
      }
    }
  },
  ears(c) {
    const l = c.listener, L = this.L, f = L.f, u = L.u, T = c.currentTime + this.t0;
    if (this.off) { for (const [k, v] of [['positionX', L.x], ['positionY', L.y], ['positionZ', L.z], ['forwardX', f[0]], ['forwardY', f[1]], ['forwardZ', f[2]], ['upX', u[0]], ['upY', u[1]], ['upZ', u[2]]]) l[k].setValueAtTime(v, T); }
    else if (l.positionX) { l.positionX.value = L.x; l.positionY.value = L.y; l.positionZ.value = L.z; l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2]; l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2]; }
    else { l.setPosition(L.x, L.y, L.z); l.setOrientation(f[0], f[1], f[2], u[0], u[1], u[2]); }
  },
  // For the tests and the sound samples: what fn plays, rendered offline through the same ears, walls and room. fn gets at(sec, [x, y, z, fx, fy, fz]):
  // what follows starts at that second, heard from that place and looking that way, in the room measured there. Gives a Promise of an AudioBuffer
  render(sec, fn) {
    const sr = 44100, AC = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : window.webkitOfflineAudioContext;
    const c = new AC(2, Math.max(1, Math.ceil(sr * sec)), sr), keep = {}, L = this.L, kl = { ...L, d: L.d.slice(), a: L.a.slice() };
    for (const k of ['ctx', 'on', 'busC', 'busG', 'busF', 'busV', 'busW', 'spC', 'spIn', 'spOut', 'spG', 'last']) keep[k] = this[k];
    this.ctx = c; this.on = 1; this.busC = this.spC = null; this.off = 1; L.w = typeof Walk !== 'undefined' ? Walk.w : L.w; L.ok = 1;
    try {
      fn((t, e) => {
        this.t0 = t;
        if (e) {
          L.x = isFinite(e[0]) ? e[0] : 0; L.y = isFinite(e[1]) ? e[1] : 0; L.z = isFinite(e[2]) ? e[2] : 0;
          const fh = Math.hypot(e[3], e[4], e[5]), fx = fh > 1e-6 ? e[3] / fh : 0, fy = fh > 1e-6 ? e[4] / fh : 0, fz = fh > 1e-6 ? e[5] / fh : 1;
          L.f = [fx, fy, fz]; const h = Math.hypot(fx, fz);
          L.u = h > 1e-6 ? [-fx / h * fy, h, -fz / h * fy] : [0, 0, fy > 0 ? -1 : 1];
        }
        this.ears(c); this.probe(1); this.space(c); this.tune();
      });
      this.t0 = sec; this.ears(c);   // Chrome silences panners played well after the listener's last automation event: one more at the end
    } finally {
      this.heard = { rt: L.rt, wet: L.wet, open: L.open, abs: L.abs, len: L.len, bio: L.bio };
      Object.assign(this, keep); this.t0 = 0; this.off = 0; L.d.set(kl.d); L.a.set(kl.a); delete kl.d; delete kl.a; Object.assign(L, kl, { d: L.d, a: L.a });
    }
    return c.startRendering();
  },
  // the world is gone (back to the start screen): everything is flat again
  deaf() {
    const L = this.L, c = this.ctx; L.ok = 0; L.w = null; L.rt = L.wet = L.bio = L.bc = 0; L.open = 1;
    if (c && this.busC === c && this.busW) { this.busW = 0; this.busF.frequency.setTargetAtTime(22000, c.currentTime, .08); }
    if (typeof Net === 'undefined' || !Net.role) this.duck(1);
    this.tune();
  },
  // wind noise: looped noise through a band-pass filter; volume and pitch follow the wind strength; the more closed the place around the ears (the room probe), the quieter and duller
  wind(s) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (!this.wn) {
      const n = c.sampleRate * 3, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0); let v = 0;
      for (let i = 0; i < n; i++) { v = v * .97 + (Math.random() * 2 - 1) * .2; a[i] = v; }
      for (let i = 0; i < 2048; i++) { const k = i / 2048; a[i] = a[i] * k + a[n - 2048 + i] * (1 - k); }   // a seam without a click
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true; src.loopEnd = (n - 2048) / c.sampleRate;
      f.type = 'bandpass'; f.Q.value = .6; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.bus(c)); src.start();
      this.wn = { src, f, g };
    }
    const t = c.currentTime, k = this.on ? clamp(s || 0, 0, 1.5) : 0, o = clamp(this.L.open * 2.2 - .15, 0, 1);
    this.wn.g.gain.setTargetAtTime(k * k * (.035 + .165 * o), t, .25); this.wn.f.frequency.setTargetAtTime((260 + 420 * k) * (.6 + .4 * o), t, .3);
  },
  // rain: looped white noise through a band-pass filter; a hiss in the open, a dull patter on the roof in a closed place (the room probe)
  rain(k) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.rn && !(k >= .01)) return;
    if (!this.rn) {
      const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
      for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true;
      f.type = 'bandpass'; f.Q.value = .45; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.bus(c)); src.start();
      this.rn = { src, f, g };
    }
    const t = c.currentTime, v = this.on ? clamp(k || 0, 0, 1) : 0, o = clamp(this.L.open * 2.2 - .15, 0, 1);
    this.rn.g.gain.setTargetAtTime(Math.sqrt(v) * (.05 + .06 * o), t, .4); this.rn.f.frequency.setTargetAtTime(520 + (980 + 1300 * v) * o, t, .4);
  },
  // the jet of the tool in hand (79_jet.js), from the player's own hands, so not placed: k 'flame' — a deep roar with crackles,
  // 'water' — a hiss; null — it fades out. start: the whoosh of the fire catching, the slap of the water leaving the nozzle
  jet(k, v = 1, start) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.jn && !k) return;
    if (!this.jn) {
      const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0); let b = 0;
      for (let i = 0; i < n; i++) { b = b * .6 + (Math.random() * 2 - 1) * .4; a[i] = clamp(b * (Math.random() < .002 ? 2.4 : 1), -.95, .95); }   // rumbling noise with rare cracks, clamped
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true;
      f.type = 'lowpass'; f.Q.value = .8; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.bus(c)); src.start();
      this.jn = { src, f, g };
    }
    const t = c.currentTime, on = this.on && k, fl = k === 'flame';
    this.jn.g.gain.setTargetAtTime(on ? (fl ? .3 : .16) * clamp(v, 0, 1.5) : 0, t, on ? .05 : .12);
    if (k) { this.jn.f.type = fl ? 'lowpass' : 'bandpass'; this.jn.f.frequency.setTargetAtTime(fl ? 750 : 2600, t, .03); this.jn.f.Q.value = fl ? .8 : .7; }
    if (on && start) { if (fl) { this.noise(.55, .32, 900); this.tone(70, 140, .4, 'sawtooth', .05); } else this.noise(.25, .18, 3200); }
  },
  // waterfall: a misty veil over the plunge pool's low roar, scaled cleanly without clipping
  waterfall(k, at) { k = clamp(k == null ? 1 : k, .1, 1.5); this.from(at, 40 + 20 * k, () => { this.noise(.75, .12 * k, 1750); this.noise(.85, .14 * k, 340); }); },
  // thunder: k = 1 right overhead (a crack and a boom), small k far away (a long low rumble)
  thunder(k) {   // from the whole sky: flat on purpose
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    this.noise(4.2 - 2.4 * k, .14 + .5 * k, 120 + 220 * k);
    if (k > .55) { this.noise(.25, .7 * k, 2800); this.tone(95, 36, .8, 'sawtooth', .13 * k); }
  },
  // animal voices: short synthesized sounds
  animal(id, at) { this.from(at, SFX_REF[id] || 14, () => this.voice(id)); },
  voice(id) {
    if (id === 'pet_cat') { this.tone(620, 880, .12, 'triangle', .08); this.tone(880, 520, .22, 'triangle', .08, .11); }
    else if (id === 'pet_dog' || id === 'wolf' || id === 'fox') { this.tone(300, 170, .09, 'square', .07); this.noise(.08, .12, 700); }
    else if (id === 'dolphin') { this.tone(2600, 3800, .07, 'sine', .06); this.tone(3400, 2400, .09, 'sine', .06, .09); }
    else if (id === 'whale') this.tone(190, 90, 1.1, 'sine', .09);
    else if (id === 'seal' || id === 'otter') { this.tone(420, 260, .14, 'square', .06); this.noise(.1, .1, 900); }
    else if (/sparrow|eagle|seagull|chicken|duck|swan|penguin|heron|cormorant|flamingo/.test(id)) { this.tone(2100, 2700, .05, 'triangle', .06); this.tone(2500, 1900, .07, 'triangle', .06, .08); }
    else if (id === 'owl') { this.tone(400, 370, .32, 'sine', .07); this.tone(380, 340, .55, 'sine', .06, .55); }   // a tawny owl: hoo… hoo-oo
    else if (id === 'ufo' || id === 'alien') { this.tone(500, 1400, .18, 'sine', .07); this.tone(1400, 700, .22, 'sine', .07, .16); }
    else if (id === 'dragon') { this.tone(140, 70, .6, 'sawtooth', .08); this.noise(.5, .1, 400); }
    else if (id === 'fairy') { this.tone(1800, 2600, .1, 'sine', .06); this.tone(2600, 3200, .14, 'sine', .05, .09); }
    else if (/cow|horse|unicorn|bear|camel|deer|sheep|goat|pig/.test(id)) this.tone(190, 130, .45, 'sawtooth', .06);
    // the legends (72_legend.js)
    else if (id === 'yeti' || id === 'bigfoot' || id === 'stone_troll') { this.tone(id === 'stone_troll' ? 70 : 150, 60, .9, 'sawtooth', .08); this.noise(.7, .1, 300); if (id === 'yeti') this.tone(330, 180, 1.2, 'triangle', .05, .5); }
    else if (id === 'ghost') { this.tone(420, 520, .7, 'sine', .05); this.tone(520, 300, 1.1, 'sine', .05, .65); }
    else if (id === 'wisp' || id === 'frost_stag' || id === 'spirit_fox') { this.tone(2200, 2200, .25, 'sine', .04); this.tone(2930, 2930, .3, 'sine', .035, .12); this.tone(3520, 3520, .4, 'sine', .03, .24); }
    else if (id === 'wizard' || id === 'tortoise_sage') { this.tone(id === 'wizard' ? 230 : 120, id === 'wizard' ? 200 : 100, .25, 'triangle', .07); this.tone(id === 'wizard' ? 260 : 110, id === 'wizard' ? 220 : 95, .3, 'triangle', .07, .28); }
    else if (id === 'witch') for (let i = 0; i < 5; i++) this.tone(980 - i * 40, 760 - i * 40, .09, 'square', .04, i * .12);
    else if (id === 'djinn') { this.tone(300, 900, .5, 'sine', .05); this.noise(.6, .06, 1800); }
    else if (id === 'mushroom_folk' || id === 'jackalope') this.tone(1500, 2100, .07, 'triangle', .06);
    else if (id === 'forest_spirit') { this.tone(180, 140, .7, 'triangle', .06); this.noise(.5, .05, 900); }
    else if (id === 'thunderbird') { this.noise(1.4, .4, 180); this.tone(900, 600, .4, 'sawtooth', .05); }
    else if (id === 'firebird') { this.tone(1800, 2600, .12, 'sine', .06); this.tone(2400, 3400, .16, 'sine', .06, .14); this.noise(.3, .04, 2500); }
    else if (id === 'mermaid') { this.tone(660, 660, .3, 'sine', .05); this.tone(880, 880, .3, 'sine', .05, .3); this.tone(740, 740, .5, 'sine', .05, .6); }
    else if (id === 'lake_monster' || id === 'sea_serpent' || id === 'kraken') { this.tone(120, 60, 1.2, 'sine', .09); this.noise(.5, .08, 500); }
    else this.tone(1200, 1500, .06, 'triangle', .05);
  },
  // something drops into water: a hiss of spray over a dull thump, both growing with the strength k
  splash(k, at) { if (k > 0) this.from(at, 12 + 10 * Math.min(k, 1.6), () => this.splat(Math.min(k, 1.6))); },
  splat(k) { this.noise(.16 + .3 * k, .07 + .16 * k, 2400 - 700 * k); this.noise(.1 + .12 * k, .1 + .2 * k, 500); if (k > .4) this.tone(130, 55, .16 + .1 * k, 'sine', .07 * k); },
  // the timer of a charge (the last second sounds higher) and its blast, from where the charge is; v: the size of the blast
  // lake ice (79_ice.js): a crack runs through the sheet, a sharp tick and the falling "pew" of the ice ringing; k 0…1
  ice(k, at) { this.from(at, 24 + 16 * k, () => { this.noise(.035, .2 + .2 * k, 4200); this.tone(1700 + 1100 * Math.random(), 220 + 120 * Math.random(), .22 + .25 * k, 'sine', .05 + .08 * k); }); },
  beep(last, at) { this.from(at, 16, () => this.tone(last ? 2400 : 1850, last ? 2400 : 1850, .045, 'square', .07)); },
  boom(v, at) { this.from(at, 70, () => { this.noise(1.3, .55 * v, 170); this.noise(.35, .5 * v, 900); this.tone(95, 26, .9, 'sine', .4 * v); this.tone(160, 40, .35, 'triangle', .25 * v); }); },
  play(k, at) { this.from(at, SFX_REF[k] || 10, () => this.kind(k)); },
  kind(k) {
    switch (k) {
      case 'place': this.tone(260, 520, .09, 'square', .07); break;
      case 'block': this.noise(.07, .25, 900); this.tone(180, 120, .06, 'triangle', .12); break;
      case 'break': this.noise(.12, .3, 500); break;
      case 'crash': this.noise(.28, .4, 320); this.tone(110, 45, .22, 'triangle', .16); break;
      case 'jet': this.noise(1.9, .2, 520); this.noise(1.2, .05, 2400); this.tone(2100, 1900, 1.6, 'sawtooth', .006); break;   // a jet engine: a deep roar and its whine
      case 'paint': this.tone(600, 900, .07, 'triangle', .08); break;
      case 'ui': this.tone(880, 880, .03, 'square', .03); break;
      case 'err': this.tone(170, 110, .14, 'square', .06); break;
      case 'step': this.noise(.045, .07, 420 + Math.random() * 200); break;
      case 'run': this.noise(.035, .11, 520 + Math.random() * 260); this.tone(95, 60, .05, 'sine', .05); break;   // a running footfall: shorter, harder, with a thud
      case 'honk': this.tone(415, 405, .13, 'square', .05); this.tone(415, 400, .2, 'square', .05, .17); break;
      case 'siren': this.tone(660, 660, .55, 'square', .035); this.tone(495, 495, .55, 'square', .035, .62); break;
      case 'rotor': for (let i = 0; i < 4; i++) this.tone(88, 52, .08, 'triangle', .2, i * .2); this.noise(.8, .05, 260); break;   // the blades of a helicopter: whop whop whop
      case 'turbine': this.noise(.52, .08, 320); this.tone(72, 54, .44, 'sine', .045); break;   // a wind turbine: soft blade whoosh and nacelle hum
      case 'waterfall': this.noise(.75, .12, 1750); this.noise(.85, .14, 340); break;   // falling water and plunge pool
      case 'cave': case 'biolum': this.tone(1320, 1980, .14, 'sine', .035); this.tone(1980, 1760, .24, 'sine', .028, .09); break;   // cave drop / bioluminescent chime
      case 'pop': this.tone(920, 1680, .035, 'sine', .06); this.noise(.018, .08, 3800); break;   // a soap bubble popping
      case 'horn': for (const f of [311, 370, 466]) this.tone(f, f - 3, 1.1, 'sawtooth', .022); break;   // a train horn: a chord of three reeds
      case 'xbell': this.tone(1320, 1310, .07, 'triangle', .07); this.tone(990, 985, .16, 'triangle', .05, .02); break;   // the bell of a level crossing, one stroke
      case 'clack': this.noise(.05, .22, 420); this.noise(.05, .18, 380); break;   // wheels over a rail joint
      case 'kick': this.noise(.04, .3, 700); this.tone(150, 70, .07, 'sine', .16); break;   // a foot or a bat on a ball (78_ball.js)
      case 'pock': this.tone(1300, 1100, .03, 'triangle', .08); this.noise(.02, .12, 3000); break;   // a racket, a ping-pong ball, a light bounce
      case 'thud': this.noise(.05, .12, 380); this.tone(110, 70, .05, 'sine', .08); break;   // a ball bounces on the ground
      case 'bell': this.tone(1760, 1760, .09, 'triangle', .06); this.tone(1760, 1740, .22, 'triangle', .05, .13); break;
      case 'eek': this.tone(720, 1500, .16, 'sine', .06); this.tone(1500, 1100, .22, 'sine', .05, .15); break;
      case 'click': this.noise(.02, .22, 3200); this.tone(1500, 900, .025, 'square', .03); break;
      case 'swish': this.noise(.22, .07, 2600); break;
      case 'whistle': this.tone(1700, 2700, .2, 'sine', .08); this.tone(2700, 1600, .3, 'sine', .07, .26); break;   // a shepherd's two-note whistle to the dog
      case 'door': this.noise(.05, .2, 300); this.tone(140, 90, .07, 'triangle', .1); break;
      case 'brake': this.noise(.3, .12, 2600); break;
      case 'hi': this.tone(660, 990, .08, 'triangle', .07); this.tone(990, 1320, .1, 'triangle', .06, .09); break;
      case 'ok': this.tone(520, 520, .06, 'square', .05); this.tone(780, 780, .09, 'square', .05, .07); break;
    }
  },
};
// pointerdown alone does not count as a gesture for audio on every iOS version, so listen to the ones that do as well
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, () => Sfx.init(), true);
// back from the background: iOS leaves the context 'interrupted', so try to resume right away (the next gesture retries)
document.addEventListener('visibilitychange', () => {
  const c = Sfx.ctx; if (!c) return;
  if (!document.hidden) return Sfx.back();
  Sfx.away = 1; clearTimeout(Sfx.chk); clearTimeout(Sfx.bk);
  if (Net.role && (Voice.ears.size || Voice.mic)) return;   // playing together with voices: the friends stay heard and the microphone open, like a call
  if (c.state === 'running') try { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
});
addEventListener('pageshow', () => Sfx.back());
addEventListener('focus', () => Sfx.back());
