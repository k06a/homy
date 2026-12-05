// ---------- playing musical instruments ----------
// Every instrument of the catalog can be played, through one mechanism:
//   · near an instrument (or with one selected) the action column offers "Play". A keyboard instrument that has a stool in front of it
//     seats the player on it (see 78_sit.js), any other is played standing; the view turns to the instrument;
//   · a row of keys comes up from the bottom of the screen: a real keyboard with black keys for the piano, the grand piano, the synth
//     and the accordion, eight coloured bars of one scale for everything else, eight pads for the drums. Many fingers at once, and a
//     finger that slides over the keys plays them all. On a computer the two rows of letter keys are two octaves (Z X C… and Q W E…,
//     the rows above them are the black keys);
//   · the little pictures are songs: the game plays the song once, lighting the keys, then waits for the player to follow the light.
//     Notes are coloured by pitch, the same on every instrument, so a child who cannot read finds the same note again;
//   · in a headset there is no screen: fingertips and controllers play the keys of the model itself (Jam.touch);
//   · the background music fades out while somebody plays (Music.tick asks Jam.busy) and comes back afterwards;
//   · a neighbour who "is playing the piano" (76_life.js) is heard too: a little tune of their own, made from their seed.
// All sound is synthesized on the context of the sound effects (15_sfx.js): a voice is a line of numbers in JAM_V.
// voice: p — strengths of the harmonics; a — attack, s; d — decay, s (at middle C; low notes ring longer); s — level a held note
// settles at (0: a struck note that dies away); r — release, s; lp — the low-pass filter as [open, closed, time], in multiples of
// the note's pitch; det — cents between two detuned oscillators; vib — [rate, cents, delay]; n — [level, seconds, Hz] of the noise of
// the attack (a hammer, a breath); x — extra partials that are not harmonics [ratio, level] (bells, gongs); v — level
const JAM_V = {
  piano: { pb: 1, s: 0, v: .5 }, grand: { pb: 2, s: 0, v: .5 },   // real strings, computed note by note: see Jam.string
  keys: { p: [1, 0, .34, 0, .18, 0, .08], a: .012, d: .3, s: .55, r: .12, lp: [7, 3.2, .2], det: 7, vib: [5.2, 7, .35], v: .2 },
  pluck: { p: [1, .55, .36, .26, .2, .15, .12, .1], a: .003, d: .75, s: 0, r: .3, lp: [9, 1.6, .16], v: .24 },
  twang: { p: [1, .7, .6, .5, .42, .34, .28, .22, .16, .12], a: .002, d: .6, s: 0, r: .3, lp: [14, 2.6, .2], det: 5, v: .22 },
  harp: { p: [1, .32, .12, .05], a: .003, d: 1.5, s: 0, r: .8, lp: [7, 2.2, .3], v: .2 },
  bow: { p: [1, .52, .36, .26, .2, .15, .12, .09], a: .07, d: .4, s: .8, r: .1, lp: [5.5, 4.2, .3], vib: [5.6, 13, .16], v: .3 },
  reed: { p: [1, .62, .5, .4, .3, .22, .15, .1], a: .03, d: .3, s: .9, r: .07, lp: [7, 6, .2], det: 9, v: .2 },
  flute: { p: [1, .24, .07], a: .045, d: .3, s: .85, r: .09, lp: [6, 5, .2], vib: [5, 8, .25], n: [.12, .5, 2200], v: .26 },
  horn: { p: [1, .72, .5, .34, .2, .1], a: .08, d: .4, s: .9, r: .14, lp: [5, 4, .3], vib: [4.2, 5, .5], n: [.06, .3, 500], v: .2 },
  gong: { p: [1, .3], x: [[1.48, .6], [2.01, .5], [2.74, .4], [3.6, .25], [4.2, .2]], a: .01, d: 3.4, s: 0, r: 1.6, lp: [12, 5, 1.2], v: .06 },
  wood: { p: [1, 0, 0, .35, 0, 0, 0, 0, 0, .1], a: .002, d: .28, s: 0, r: .2, lp: [14, 5, .1], n: [.2, .02, 1800], v: .34 },
};
// item → [voice, the note of the first key (MIDI), the strip of keys of the model: x0, x1, top, z0, z1 in voxels]
const JAM = {
  piano: ['piano', 48, [2, 28, 15, 7, 12]], grand_piano: ['grand', 48, [1, 31, 14, 40, 44]], synth: ['keys', 48, [1, 35, 18, 4, 10]], accordion: ['reed', 48, 1],
  guitar: ['pluck', 48], guitar_stand: ['pluck', 48], ukulele: ['pluck', 60], oud: ['pluck', 48], mandolin: ['twang', 60], balalaika: ['twang', 60], sitar: ['twang', 48],
  bouzouki: ['twang', 48], baglama: ['twang', 48], tar: ['twang', 48], koto: ['twang', 48], kora: ['harp', 48], harp: ['harp', 48], lyre: ['harp', 60],
  violin: ['bow', 60], erhu: ['bow', 60], cello: ['bow', 36], bagpipes: ['reed', 58], pan_flute: ['flute', 72], didgeridoo: ['horn', 36], alphorn: ['horn', 48],
  gong: ['gong', 36], angklung: ['wood', 60], maracas: ['shake', 0], drum_kit: ['kit', 0], dj_deck: ['kit', 0],
  djembe: ['drum', 45], darbuka: ['drum', 52], taiko: ['drum', 33], tabla: ['drum', 57], conga: ['drum', 48], janggu: ['drum', 50],
};
// songs to follow: a digit is a step of the scale (0 — the first key), every '-' makes the note before it longer
const JAM_SONGS = [
  ['⭐', '0044554-3322110-4433221-4433221-0044554-3322110-'],
  ['🐑', '2101222-111-244-2101222211210---'],
  ['🔔', '222-222-24012---3333322221121-4-222-222-24012---3333322244310---'],
  ['🐦', '2020321-44456777-'],
  ['😊', '2234432100122-11-2234432100121-00-'],
];
// the letter keys of a computer → semitones above the first key
const JAM_KEYS = { KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
  KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28 };
const JAM_DEG = [0, 2, 4, 5, 7, 9, 11], JAM_W = [0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6], JAM_R = 3.4;
const Jam = {
  on: null, near: null, lab: '', nearT: 0, g: null, vs: new Map(), ptr: new Map(), kd: {}, root: null, n: 8, lo: 60, oct: 0, sg: null, nb: [], tp: new Map(), tT: 0, vrT: -1e9, npc: null, npcT: 0, V: [0, 0, 0],
  reset() { this.end(); this.near = null; this.lab = ''; this.nearT = 0; this.nb = []; this.npc = null; },
  def(it) { return it && JAM[it.id] || null; },
  // somebody is playing: the background music keeps quiet
  busy() { return !!this.on || now() - this.vrT < 5000 || !!(this.npc && this.npc.d < 16); },
  // ---- geometry: a point of the model (voxels) in the world, and back ----
  out(inst, x, y, z, o) { const M = inst.M; o[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; o[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; o[2] = M[2] * x + M[6] * y + M[10] * z + M[14]; return o; },
  into(inst, x, y, z, o) {
    const M = inst.M; x -= M[12]; y -= M[13]; z -= M[14];
    for (let i = 0; i < 3; i++) { const a = M[i * 4], b = M[i * 4 + 1], c = M[i * 4 + 2]; o[i] = (x * a + y * b + z * c) / (a * a + b * b + c * c); }
    return o;
  },
  // what the player looks at while playing: the middle of the keys, or of the instrument
  aim(inst, o) { const k = JAM[inst.it.id][2], s = inst.it.model.size; return k && k.length ? this.out(inst, (k[0] + k[1]) / 2, k[2], (k[3] + k[4]) / 2, o) : this.out(inst, s[0] / 2, s[1] * .4, s[2] / 2, o); },
  // ---- the instrument within reach: the nearest one, those in front of the player first ----
  find(p) {
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw); let best = null, bs = 1e9; this.nb.length = 0;
    for (const inst of Walk.w.insts) {
      if (!inst || !JAM[inst.it.id]) continue; const d = inst.d, cx = inst.x + d[0] / 2, cz = inst.z + d[2] / 2, dx = cx - p.x, dz = cz - p.z, l = Math.hypot(dx, dz);
      if (l > 40 || Math.abs(inst.y - p.y) > 14) continue; this.nb.push(inst);   // near enough for a hand in a headset
      if (l - Math.max(d[0], d[2]) / 2 > JAM_R || inst.y > p.y + 9 || inst.y + d[1] < p.y - 2) continue;
      const sc = l + (l < .6 ? 0 : 1.5 * (1 - (dx * sy + dz * cy) / l)); if (sc < bs) { bs = sc; best = inst; }
    }
    return best;
  },
  btn(sel) {
    const i = this.on ? null : sel ? (JAM[sel.it.id] ? sel : null) : this.near; if (!i || Walk.ride) return '';
    return `<button class="btn go" data-act="jam">${i.it.meta.emoji || '🎵'} ${tr('Играть', 'Play music')}</button>`;
  },
  // a seat that stands at the instrument (the stool of a piano): the player sits down to play
  seat(inst) {
    const s = inst.it.model.size, F = this.out(inst, s[0] / 2, 0, s[2] + 5, [0, 0, 0]), O = Sit.O; let best = null, bd = 2.8;
    for (const q of Walk.w.insts) {
      const S = q && q !== inst && q.it.meta.sit; if (!S || Math.abs(q.x - F[0]) > 12 || Math.abs(q.z - F[2]) > 12) continue;
      for (let i = 0; i < S.length; i++) {
        const v = { k: 'i', inst: q, s: S[i], a: Sit.part(q.it, i), u: null, yaw: 0 }, f = S[i][3] || 0; Sit.pose(v, O);
        const d = Math.hypot(O.x - F[0], O.z - F[2]); if (d >= bd || Math.abs(O.y - F[1]) > 5 || Sit.taken(O.x, O.y, O.z)) continue;
        if (f < 0 || f > 3) { const C = this.aim(inst, this.V); v.yaw = Math.atan2(C[0] - O.x, C[2] - O.z); if (f === 4) { const a = Math.atan2(q.M[8], q.M[10]); v.yaw = Math.abs(_wrap(v.yaw - a)) < Math.PI / 2 ? a : a + Math.PI; } }
        bd = d; best = v;
      }
    }
    return best;
  },
  // ---- starting and stopping ----
  start(inst) {
    const p = Walk.p, D = inst && JAM[inst.it.id]; if (!D || this.on || Walk.ride) return;
    if (p.fly) Walk.act('fly'); Build.select(null);
    const o = this.on = { inst, D, V: JAM_V[D[0]], kb: !!D[2], dr: D[0] === 'kit' || D[0] === 'drum' || D[0] === 'shake', t: 0, sat: false, from: [p.x, p.y, p.z], to: null };
    if (Sit.on) o.sat = true;
    else { const v = (o.kb || inst.it.id === 'harp' || inst.it.id === 'drum_kit' || inst.it.id === 'cello') && this.seat(inst); if (v) { Sit.sit(v); Sit.dy = Sit.dp = 0; o.sat = true; } }
    if (!o.sat) {   // standing: a step to the front of the instrument when there is room
      const s = inst.it.model.size, F = this.out(inst, s[0] / 2, 0, s[2] + (o.kb ? 6 : 10), [0, 0, 0]);
      if (Math.hypot(F[0] - p.x, F[2] - p.z) < 6 && !Walk.hitTest(F[0], p.y, F[2]) && Walk.hitTest(F[0], p.y - 1, F[2])) o.to = [F[0], p.y, F[2]];
    }
    this.oct = 0; this.sg = null; this.show(); Mouse.unlock(); Walk.refreshActs(); Music.tick();
    if (!Sfx.on) toast(tr('🔇 Звук выключен: включи его в меню ☰', '🔇 Sound is off: turn it on in the ☰ menu'), 3000);
  },
  end() {
    if (!this.on) return; this.on = null; this.song(-1); this.hush(); this.ptr.clear(); this.kd = {};
    if (this.root) { this.root.remove(); this.root = null; } if (Walk.hud) { Walk.hud.classList.remove('jam'); Walk.refreshActs(); }
  },
  act(a) {
    if (a === 'jam') return this.on ? this.end() : this.start(Build.sel && JAM[Build.sel.it.id] ? Build.sel : this.near || this.find(Walk.p));
    if (!this.on) return;
    if (a === 'jam-x') this.end();
    else if (a === 'jam-o-' || a === 'jam-o+') { this.oct = clamp(this.oct + (a === 'jam-o+' ? 1 : -1), -2, 2); this.hush(); this.show(); }
    else if (a.startsWith('jam-s')) this.song(this.sg && this.sg.s === +a.slice(5) ? -1 : +a.slice(5));
  },
  // ---- the keys on the screen ----
  hue(m) { return `hsl(${(((m % 12) + 12) % 12) * 30},85%,58%)`; },
  show() {
    const o = this.on, hud = Walk.hud; if (!o || !hud) return;
    if (this.root) this.root.remove();
    const n = this.n = o.kb ? clamp(Math.floor((innerWidth - 12) / 46), 8, 15) : 8, lo = this.lo = (o.dr ? 60 : o.D[1] + (o.kb && n < 12 ? 12 : 0)) + 12 * this.oct;
    let ks = '';
    for (let i = 0; i < n; i++) {
      const m = lo + 12 * Math.floor(i / 7) + JAM_DEG[i % 7];
      ks += `<div class="k w" data-n="${m}" style="--c:${this.hue(m)};--i:${i}"><i></i></div>`;
      if (o.kb && i < n - 1 && i % 7 !== 2 && i % 7 !== 6) ks += `<div class="k b" data-n="${m + 1}" style="--c:${this.hue(m + 1)};left:${((i + 1) / n * 100).toFixed(2)}%;width:${(62 / n).toFixed(2)}%;margin-left:${(-31 / n).toFixed(2)}%"></div>`;
    }
    const songs = o.dr ? '' : JAM_SONGS.map((s, i) => `<button class="btn sm${this.sg && this.sg.s === i ? ' on' : ''}" data-act="jam-s${i}">${s[0]}</button>`).join('');
    const r = this.root = el(`<div id="jam" class="px${o.kb ? '' : ' pads'}"><div class="jh"><b>${o.inst.it.meta.emoji || '🎵'}</b>${songs}<span class="sp"></span>` +
      (o.dr ? '' : `<button class="btn sm" data-act="jam-o-">◀</button><button class="btn sm" data-act="jam-o+">▶</button>`) + `<button class="xb btn sm red" data-act="jam-x"><i class="xx"></i></button></div><div class="jk">${ks}</div></div>`);
    hud.appendChild(r); hud.classList.add('jam');
    const K = $('.jk', r), at = e => { const t = document.elementFromPoint(e.clientX, e.clientY), k = t && t.closest && t.closest('#jam .k'); return k ? +k.dataset.n : null; };
    const set = (e, m) => { const id = e.pointerId, was = this.ptr.get(id); if (was === m) return; if (was != null) this.up(was); if (m == null) this.ptr.delete(id); else { this.ptr.set(id, m); this.down(m, 1); } };
    K.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.init(); try { K.setPointerCapture(e.pointerId); } catch (x) {} this.ptr.set(e.pointerId, null); set(e, at(e)); });
    K.addEventListener('pointermove', e => { if (this.ptr.has(e.pointerId)) { const m = at(e); if (m != null) set(e, m); } });   // sliding off the keys holds the last one
    for (const ev of ['pointerup', 'pointercancel']) K.addEventListener(ev, e => { if (this.ptr.has(e.pointerId)) { set(e, null); this.ptr.delete(e.pointerId); } });
    K.addEventListener('contextmenu', e => e.preventDefault());
    this.hint(); this.warm();
  },
  key(m) { return this.root ? $(`.k[data-n="${m}"]`, this.root) : null; },
  // a note flies up from its key
  fly(m) {
    const r = this.root, k = this.key(m); if (!r || !k || r.querySelectorAll('.jn').length > 24) return;
    const b = k.getBoundingClientRect(), R = r.getBoundingClientRect(), dx = (Sim.rnd(1, m, this._fn = (this._fn | 0) + 1, 0) * 60 - 30).toFixed(0), e = el(`<span class="jn" style="left:${(b.left + b.width / 2 - R.left - 10).toFixed(0)}px;--c:${this.hue(m)};--dx:${dx}px">${'♪♫♩'[m % 3]}</span>`);
    r.appendChild(e); setTimeout(() => e.remove(), 1100);
  },
  // the letter keys of a computer; true — the key was taken
  kbd(code, down, e) {
    if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
    if (code === 'Escape') { if (down) this.end(); return true; }
    if (e && e.repeat) return /^(Key|Digit|Comma|Period|Semicolon|Slash)/.test(code);
    const s = JAM_KEYS[code]; if (s == null) return /^(Key|Digit)/.test(code);   // the other letters do nothing, so a slip of a finger does not walk the player away
    const m = this.lo + s;
    if (down) { if (this.kd[code] == null && !(e && e.repeat)) { this.kd[code] = m; this.down(m, 1); } } else if (this.kd[code] != null) { this.up(this.kd[code]); this.kd[code] = null; }
    return true;
  },
  // ---- songs: the game plays one once, then the player follows the lit keys ----
  notes(s) { const r = []; for (const ch of JAM_SONGS[s][1]) if (ch === '-') r[r.length - 1][1]++; else r.push([+ch, 1]); return r; },
  songBase() { return this.lo + (this.n >= 15 ? 12 : 0); },
  songNote(d) { return this.songBase() + 12 * Math.floor(d / 7) + JAM_DEG[d % 7]; },
  song(s) {
    const g = this.sg; if (g) { clearTimeout(g.T); if (g.m != null) this.up(g.m); } this.sg = null;
    if (s >= 0 && this.on) { this.sg = { s, N: this.notes(s), i: 0, demo: true, T: 0, m: null }; this.demo(); }
    if (this.root) { for (const b of this.root.querySelectorAll('[data-act^=jam-s]')) b.classList.toggle('on', b.dataset.act === 'jam-s' + s); this.hint(); }
  },
  demo() {
    const g = this.sg; if (!g || !g.demo) return;
    if (g.m != null) { this.up(g.m); g.m = null; }
    if (g.i >= g.N.length) { g.demo = false; g.i = 0; this.hint(); return; }
    const [d, l] = g.N[g.i++], m = g.m = this.songNote(d); this.down(m, 0); this.hint(m);
    g.T = setTimeout(() => this.demo(), l * 330);
  },
  hint(m) {
    const r = this.root, g = this.sg; if (!r) return; for (const k of r.querySelectorAll('.k.hi')) k.classList.remove('hi');
    if (m == null && g && !g.demo) m = this.songNote(g.N[g.i][0]);
    const k = m != null && this.key(m); if (k) k.classList.add('hi');
  },
  follow(m) {
    const g = this.sg; if (!g) return;
    if (g.demo) { clearTimeout(g.T); if (g.m != null && g.m !== m) this.up(g.m); g.m = null; g.demo = false; g.i = 0; }   // the player takes over
    if ((m - this.songNote(g.N[g.i][0])) % 12 === 0 && ++g.i >= g.N.length) { g.i = 0; for (let i = 0; i < 8; i++) setTimeout(() => this.fly(this.lo + JAM_DEG[i % 7] + 12 * (i / 7 | 0)), i * 70); }
    this.hint();
  },
  // ---- sound ----
  graph(c) {
    const out = c.createGain(), comp = c.createDynamicsCompressor(), rev = c.createConvolver(), wet = c.createGain();
    const n = Math.floor(c.sampleRate * 1.3), ir = c.createBuffer(2, n, c.sampleRate), R = RNG(7);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); for (let i = 0; i < n; i++) a[i] = (R() * 2 - 1) * (1 - i / n) ** 3; }
    rev.buffer = ir; wet.gain.value = .16; out.gain.value = .45; comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    out.connect(comp); out.connect(rev); rev.connect(wet); wet.connect(comp); comp.connect(Sfx.bus(c));
    const nz = c.createBuffer(1, c.sampleRate, c.sampleRate), a = nz.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = R() * 2 - 1;
    return { c, out, nz, w: {}, pb: new Map() };
  },
  ready() { const c = Sfx.ctx; if (!Sfx.on || !c || c.state !== 'running') return null; if (!this.g || this.g.c !== c) { this.g = this.graph(c); this.vs.clear(); } return this.g; },
  wave(g, id) { const V = JAM_V[id]; return g.w[id] || (g.w[id] = g.c.createPeriodicWave(new Float32Array(V.p.length + 1), new Float32Array([0, ...V.p]))); },
  // a burst of filtered noise: a hammer, a breath, a drum skin, a cymbal
  nzz(g, t, d, v, f, type, to) {
    const c = g.c, s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(); s.buffer = g.nz; s.loop = true; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = .7;
    a.gain.value = 0; a.gain.setValueAtTime(v, t); a.gain.setTargetAtTime(0, t, d / 3); s.connect(fl); fl.connect(a); a.connect(to || g.out); s.start(t, (t * 7.13) % .9); s.stop(t + d * 2 + .05);
  },
  // a drum: a tone that drops in pitch
  thump(g, t, f0, f1, d, v, type) {
    const c = g.c, o = c.createOscillator(), a = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * .35);
    a.gain.value = 0; a.gain.setValueAtTime(v, t); a.gain.setTargetAtTime(0, t + .01, d / 3); o.connect(a); a.connect(g.out); o.start(t); o.stop(t + d * 2 + .05);
  },
  // the key number i of a drum (0 — the lowest)
  drum(g, kind, base, i, t, v) {
    if (kind === 'shake') return this.nzz(g, t, .05 + .03 * (i % 4), v * .3, 5200 + 500 * i, 'highpass');
    if (kind === 'drum') { const f = 440 * 2 ** ((base + JAM_DEG[i % 7] + 12 * (i / 7 | 0) - 69) / 12); this.thump(g, t, f * 1.5, f, .3, v * .5); return this.nzz(g, t, .05 + .012 * i, v * (.1 + .05 * i), 900 + 500 * i); }
    switch (i & 7) {
      case 0: this.thump(g, t, 130, 46, .3, v * .6); break;                                                  // kick
      case 1: this.thump(g, t, 210, 160, .12, v * .35, 'triangle'); this.nzz(g, t, .2, v * .5, 2200); break;    // snare
      case 2: this.nzz(g, t, .05, v * .28, 7500, 'highpass'); break;                                         // closed hat
      case 3: this.nzz(g, t, .35, v * .25, 7000, 'highpass'); break;                                         // open hat
      case 7: this.nzz(g, t, 1.4, v * .3, 4500, 'highpass'); this.nzz(g, t, .3, v * .2, 900); break;            // crash
      default: { const f = [0, 0, 0, 0, 95, 130, 175][i & 7]; this.thump(g, t, f * 1.6, f, .34, v * .5); }     // toms
    }
  },
  // ---- a piano string, computed as a struck string really sounds (an upright; grand: longer, brighter, purer) ----
  //   · the overtones of a stiff string are not harmonics: each lies a little higher than a multiple of the pitch, more so in the treble;
  //   · the hammer hits the string at an eighth of its length and its felt is soft: which overtones sound, and how bright;
  //   · every overtone dies in two stages (a quick drop, then a long tail) and high ones die sooner; bass rings long, treble short;
  //   · the two or three strings of a key are tuned a hair apart, so the tail slowly beats;
  //   · the knock of the hammer and the answer of the soundboard open the note.
  // The result is one mono buffer per key (32 kHz), kept per sound context and played with a damper on release.
  string(m, grand) {
    const sr = 32000, f0 = 440 * 2 ** ((m - 69) / 12), len = Math.floor(sr * clamp(6.4 - (m - 36) * .075, 1.6, 6.4) * (grand ? 1.2 : 1)), out = new Float32Array(len), R = RNG(m * 977 + 5);
    const B = (grand ? .6 : 1) * Math.max(7e-5 * 2 ** ((m - 45) / 9.5), 7e-5 * 2 ** ((45 - m) / 20)), fc = (grand ? 3600 : 2700) * 2 ** ((m - 60) / 30);
    const s0 = (.5 * 2 ** ((m - 60) / 13) + .2) / (grand ? 1.35 : 1), beta = .118 + .002 * (m % 5), wide = m < 40 ? .35 : m < 52 ? .7 : 1;
    // one decaying sine: a point turning round a circle that shrinks
    const add = (f, amp, rate) => {
      const w = TAU * f / sr, r = Math.exp(-rate / sr), cw = Math.cos(w) * r, sw = Math.sin(w) * r, n = Math.min(len, Math.ceil(Math.log(Math.max(1.01, amp / 4e-5)) / rate * sr));
      let x = amp, y = 0; for (let i = 0; i < n; i++) { out[i] += y; const nx = x * cw - y * sw; y = x * sw + y * cw; x = nx; }
    };
    for (let n = 1; n < 64; n++) {
      const f = n * f0 * Math.sqrt(1 + B * n * n); if (f > 13500) break;
      const a = Math.abs(Math.sin(Math.PI * n * beta)) / n / (1 + (f / fc) ** 2); if (a < 1.5e-4) continue;
      const slow = s0 + .35 * (f / 1000) ** 1.3, c1 = R.range(.5, 1.6) * wide, c2 = R.range(.4, 1.3) * wide;
      add(f, a * .58, slow * 2.6 + 1.8);                                     // the quick drop: the strings move together
      add(f * 2 ** (c1 / 1200), a * .26, slow); add(f * 2 ** (-c2 / 1200), a * .16, slow * 1.25);   // the long tail of strings a hair apart
    }
    for (const [f, a] of [[92, .05], [176, .04], [288, .03], [430, .02]]) add(f * (1 + .03 * R()), a * (m > 72 ? 1.6 : 1), 26);   // the soundboard answers the blow
    { let z = 0; const kn = .05 + .07 * clamp((m - 55) / 40, 0, 1), k = 1 - Math.exp(-TAU * (900 + 25 * (m - 21)) / sr), n = Math.floor(.05 * sr); for (let i = 0; i < n; i++) { z += ((R() * 2 - 1) - z) * k; out[i] += z * kn * Math.exp(-i / (.007 * sr)); } }   // the knock of the felt
    const ta = (m < 48 ? .0026 : .0013) * sr; for (let i = 0; i < ta * 8; i++) out[i] *= 1 - Math.exp(-i / ta);
    let pk = 0; for (let i = 0; i < len; i++) { const v = Math.abs(out[i]); if (v > pk) pk = v; }
    const fd = Math.floor(.3 * sr); for (let i = 0; i < len; i++) out[i] *= (i > len - fd ? (len - i) / fd : 1) / pk;
    return out;
  },
  buf(g, id, m) {
    const k = id + m; let b = g.pb.get(k); if (b) return b;
    const d = this.string(m, id === 'grand'); b = g.c.createBuffer(1, d.length, 32000); b.getChannelData(0).set(d);
    g.pb.set(k, b); if (g.pb.size > 40) { const [k0] = g.pb.keys(); g.pb.delete(k0); } return b;
  },
  // the keys on the screen are computed ahead, one at a time between frames, so the first touch of a key does not wait
  warm() {
    const o = this.on, r = this.root; if (!o || !o.V || !o.V.pb || !r) return; const L = [...r.querySelectorAll('.k')].map(k => +k.dataset.n); clearTimeout(this.wT);
    const step = () => { const g = this.on === o && this.root === r && this.ready(); if (this.on !== o || this.root !== r) return; if (g) { const m = L.find(q => !g.pb.has(o.D[0] + q)); if (m == null) return; this.buf(g, o.D[0], m); } this.wT = setTimeout(step, g ? 30 : 400); };
    this.wT = setTimeout(step, 200);
  },
  // a note of a voice from time t; comes back with stop(t) for the release of the key
  note(g, id, m, t, vel) {
    if (JAM_V[id].pb) {
      const c = g.c, s = c.createBufferSource(), a = c.createGain(), v = vel * JAM_V[id].v * Math.min(1.25, 2 ** ((60 - m) / 40)); s.buffer = this.buf(g, id, m); a.gain.value = v; s.connect(a);
      if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = clamp((m - 62) / 60, -.45, .45); a.connect(pn); pn.connect(g.out); } else a.connect(g.out);   // bass to the left, as the player hears it
      s.start(t);
      return { t, stop(T) { const r = m > 88 ? .8 : .06 + .08 * clamp((62 - m) / 30, 0, 1); try { a.gain.setValueAtTime(v, T); a.gain.setTargetAtTime(0, T, r); s.stop(T + r * 8); } catch (e) {} } };   // the damper comes down; the top strings have none
    }
    const V = JAM_V[id], c = g.c, f = 440 * 2 ** ((m - 69) / 12), kd = 2 ** ((60 - m) / 24), v = vel * V.v * Math.min(1.4, 2 ** ((60 - m) / 36)), a = c.createGain(), lp = c.createBiquadFilter(), os = [];
    a.gain.value = 0; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + V.a); if (V.s < 1) a.gain.setTargetAtTime(v * V.s, t + V.a, V.d * kd);
    lp.type = 'lowpass'; lp.Q.value = .5; lp.frequency.setValueAtTime(Math.min(15000, f * V.lp[0]), t); lp.frequency.setTargetAtTime(Math.min(15000, f * V.lp[1]), t, V.lp[2] * kd);
    lp.connect(a); a.connect(g.out);
    const osc = (fr, det, lv, wave) => { const o = c.createOscillator(); if (wave) o.setPeriodicWave(wave); o.frequency.value = fr; o.detune.value = det; if (lv === 1) o.connect(lp); else { const q = c.createGain(); q.gain.value = lv; o.connect(q); q.connect(lp); } o.start(t); os.push(o); return o; };
    const W = this.wave(g, id); if (V.det) { osc(f, -V.det / 2, .6, W); osc(f, V.det / 2, .6, W); } else osc(f, 0, 1, W);
    if (V.x) for (const [r, lv] of V.x) osc(f * r, 0, lv);
    if (V.vib) { const l = c.createOscillator(), q = c.createGain(); l.frequency.value = V.vib[0]; q.gain.value = 0; q.gain.setTargetAtTime(V.vib[1], t + V.vib[2], .15); l.connect(q); for (const o of os) q.connect(o.detune); l.start(t); os.push(l); }
    if (V.n) this.nzz(g, t, V.n[1], v * V.n[0], Math.max(V.n[2], f * 2), 'bandpass', V.s ? a : g.out);
    const life = V.s ? 30 : Math.min(14, V.a + V.d * kd * 7); for (const o of os) o.stop(t + life);
    return { t, stop(T) {
      const r = V.r * (V.s ? 1 : Math.max(.6, kd)); try { if (a.gain.cancelAndHoldAtTime) a.gain.cancelAndHoldAtTime(T); else a.gain.cancelScheduledValues(T); a.gain.setTargetAtTime(0, T, r); for (const o of os) o.stop(T + r * 7 + .05); } catch (e) {}
    } };
  },
  // a song on an instrument as sound data, for tests and samples (see Music.render)
  render(id, s) {
    const D = JAM[id], OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (Array.isArray(s)) {   // a score: [[note (MIDI), start, length in seconds], …]
      const c = new OC(2, Math.floor(44100 * (Math.max(...s.map(n => n[1] + n[2])) + 3)), 44100), g = this.graph(c);
      for (const [m, t, l] of s) this.note(g, D[0], m, t + .1, 1).stop(t + .1 + l); return c.startRendering();
    }
    const N = this.notes(s || 0), u = .33, sec = N.reduce((a, n) => a + n[1], 0) * u + 2.5, c = new OC(2, Math.floor(44100 * sec), 44100), g = this.graph(c);
    let t = .1; for (const [d, l] of N) { const m = (JAM_V[D[0]] ? D[1] + (D[2] ? 12 : 0) : 60) + 12 * Math.floor(d / 7) + JAM_DEG[d % 7]; if (JAM_V[D[0]]) this.note(g, D[0], m, t, 1).stop(t + l * u * .95); else this.drum(g, D[0], D[1], d, t, 1); t += l * u; }
    return c.startRendering();
  },
  // a key goes down / comes up (by: 1 — the player; 0 — the game showing a song)
  down(m, by) {
    const o = this.on; if (!o) return; const k = this.key(m); if (k) k.classList.add('dn'); this.fly(m);
    this.sound(o.D, m, this.lo); if (by) this.follow(m);
  },
  up(m) { const k = this.key(m); if (k) k.classList.remove('dn'); this.mute(m); },
  // the sound of key m of an instrument whose first key is lo
  sound(D, m, lo, vel) {
    const g = this.ready(); if (!g) return; const t = g.c.currentTime + .004, id = D[0];
    if (!JAM_V[id]) { const s = m - lo, w = JAM_W[((s % 12) + 12) % 12]; return this.drum(g, id, D[1], Math.max(0, 7 * Math.floor(s / 12) + (w < 0 ? JAM_W[(((s - 1) % 12) + 12) % 12] : w)), t, vel || 1); }
    this.mute(m, .03); this.vs.set(m, this.note(g, id, m, t, vel || 1));
    if (this.vs.size > 20) { const [k0] = this.vs.keys(); this.mute(k0, .05); }
  },
  mute(m) { const h = this.vs.get(m), g = this.g; if (h && g) { h.stop(Math.max(g.c.currentTime, h.t + .05)); this.vs.delete(m); } },
  hush() { for (const m of [...this.vs.keys()]) this.mute(m); for (const k of this.root ? this.root.querySelectorAll('.k.dn') : []) k.classList.remove('dn'); },
  // ---- a headset: fingertips and controllers on the instrument itself. pts: [[id, [x, y, z] in the world], …] of this frame ----
  touch(pts) {
    const V = this.V, seen = new Set(); this.tT = now();
    for (const [id, P] of pts) {
      let hit = null;
      for (const inst of this.nb) {
        const d = inst.d; if (P[0] < inst.x - 1 || P[0] > inst.x + d[0] + 1 || P[2] < inst.z - 1 || P[2] > inst.z + d[2] + 1 || P[1] < inst.y - 1 || P[1] > inst.y + d[1] + 1) continue;
        const D = JAM[inst.it.id], k = D[2], s = inst.it.model.size; this.into(inst, P[0], P[1], P[2], V); let i = -1;
        if (k && k.length) { if (V[0] >= k[0] && V[0] < k[1] && V[2] >= k[3] - 1 && V[2] <= k[4] + 2 && V[1] <= k[2] + .6 && V[1] >= k[2] - 3) i = Math.floor((V[0] - k[0]) / 2); }   // a finger pushed into a key
        else if (V[0] >= -1 && V[0] <= s[0] + 1 && V[1] >= -1 && V[1] <= s[1] + 1 && V[2] >= -1 && V[2] <= s[2] + 1) { const ax = s[1] >= s[0] && s[1] >= s[2] ? 1 : s[0] >= s[2] ? 0 : 2; i = clamp(Math.floor(V[ax] / s[ax] * 8), 0, 7); }   // anything else: where it is touched is the note
        if (i >= 0) { hit = [inst, D[1] + 12 * Math.floor(i / 7) + JAM_DEG[i % 7], D]; break; }
      }
      const was = this.tp.get(id); seen.add(id);
      if (hit && (!was || was[0] !== hit[0] || was[1] !== hit[1])) { if (was && was[0] === hit[0]) this.mute(was[1]); this.tp.set(id, hit); this.vrT = now(); this.sound(hit[2], hit[1], hit[2][1]); }
      else if (!hit && was) { this.mute(was[1]); this.tp.delete(id); }
    }
    for (const [id, was] of this.tp) if (!seen.has(id)) { this.mute(was[1]); this.tp.delete(id); }
  },
  // ---- a neighbour at a piano plays a tune of their own: steps along a five-note scale, phrase after phrase ----
  folk(p) {
    let best = null, bd = 34;
    for (const a of Town.ppl) { const s = a.cur; if (!s || s.t !== 'do' || !s.x || s.x.id !== 'piano' || a.hide) continue; const d = Math.hypot(a.x - p.x, a.z - p.z, (a.y - p.y) * 2); if (d < bd) { bd = d; best = a; } }
    if (!best) { this.npc = null; return; }
    let n = this.npc; if (!n || n.a !== best) n = this.npc = { a: best, R: RNG((Math.round(best.x * 31 + best.z * 17) ^ 0x51a7) >>> 0), t: 0, k: 4, i: 0 };
    n.d = bd; const g = !this.on && this.ready(); if (!g) return;
    const t = g.c.currentTime, P = [0, 2, 4, 7, 9]; if (n.t < t) n.t = t + .1;
    while (n.t < t + .9) {
      const R = n.R, l = R.pick([1, 1, 1, 1, 2, 2]) * .26, end = ++n.i % 8 === 0;
      n.k = end ? R.pick([0, 5]) : clamp(n.k + R.pick([-2, -1, -1, 1, 1, 2, 0]), 0, 9);
      if (end || !R.chance(.12)) { const m = 60 + 12 * Math.floor(n.k / 5) + P[n.k % 5], v = .8 * (1 - bd / 34) ** 1.5, h = this.note(g, 'piano', m, n.t, v); h.stop(n.t + l * (end ? 3 : 1.1)); if (end) this.note(g, 'piano', m - 24, n.t, v * .8).stop(n.t + l * 3); }
      n.t += l * (end ? 2 : 1);
    }
  },
  tick(dt, p) {
    if (this.tp.size && now() - this.tT > 300) this.touch([]);
    if ((this.nearT -= dt) <= 0) {
      this.nearT = .2; const v = this.near = this.on || Walk.ride || p.fly || Who.on ? null : this.find(p), lab = v ? v.it.id : '';
      if (lab !== this.lab) { this.lab = lab; Walk.refreshActs(); }
      if ((this.npcT -= .2) <= 0) { this.npcT = .2; this.folk(p); }
    }
    const o = this.on; if (!o) return;
    if (Game.state !== 'walk' || Walk.w.insts.indexOf(o.inst) < 0 || p.fly || Walk.ride || Who.on || Build.mode === 'place' || (o.sat ? !Sit.on || Sit.dir < 0 : Math.hypot(p.x - (o.to || o.from)[0], p.z - (o.to || o.from)[2]) > 2.5 && o.t > .5)) return this.end();
    // the first moments: a step to the instrument, the eyes go to the keys
    if (o.t < .7) {
      o.t += dt; const k = Math.min(1, o.t / .5), e = k * k * (3 - 2 * k), C = this.aim(o.inst, this.V);
      if (o.to) { p.x = o.from[0] + (o.to[0] - o.from[0]) * e; p.z = o.from[2] + (o.to[2] - o.from[2]) * e; }
      const dx = C[0] - p.x, dz = C[2] - p.z, q = Math.min(1, dt * 7);
      p.yaw += _wrap(Math.atan2(dx, dz) - p.yaw) * q; p.pitch += (clamp(Math.atan2(C[1] - p.y - EYE, Math.hypot(dx, dz)) - .1, -.8, .1) - p.pitch) * q;
    }
  },
};
