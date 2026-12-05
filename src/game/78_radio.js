// ---------- the car radio and the horn ----------
// Radio. A handful of stations, each a genre of its own (a children's station, pop, jazz, rock, classics, the tropics, chill). Nothing is
// recorded and nothing is licensed: every song is composed on the fly, like the background music (16_music.js), and played on the
// instruments of 78_jam.js. What a station plays is a pure function of its frequency and of the time of day in UTC:
//   hour (an hour starts with the station's call sign and ends with the six pips of the time signal) → songs one after another
//   (tempo, key, form and length drawn from the frequency, the hour and the number of the song) → sections (intro, verses, choruses, a
//   bridge or a solo, an ending) → bars (a chord a bar, a drum and a bass pattern of the genre, chords played in its manner, a melody
//   built from two-bar motifs that come back, the way a song repeats its chorus).
// So a radio turned on anywhere, by anybody, lands on the same note of the same song: two players in one car, two cars side by side and
// two devices on two continents hear the same thing at the same moment. Devices of one world even agree on the clock: the owner's clock
// message carries its time and a guest keeps the difference (Radio.skew), so a wrong clock on a phone does not break the chorus.
// Every vehicle with a cabin has a radio tuned to a station of its own (from its seed); 📻 / R switch to the next one, off is one of the stops.
// Inside, the radio plays flat and full; outside, the radio of a car going by is heard from the car itself, muffled by its body.
// The horn. 📯 / H (held as long as the button is) at the wheel: every car has its own pair of notes, buses and fire engines a deep
// chord, scooters a beep, bicycles a bell, horses neigh, dragons roar. Drivers of the traffic use the same horn (Horn.toot).
// Over the network only what a player does travels, as small events stamped with that shared clock: horn on / off ('hn') and the station of
// the car a player sits in ('rd'). The rest is the same function of the time on every device.
Object.assign(JAM_V, {   // voices the instruments of the catalog do not have (see JAM_V for what the numbers mean)
  bass: { p: [1, .5, .22, .1, .05], a: .006, d: .45, s: .35, r: .09, lp: [5, 1.6, .18], v: .55 },
  saw: { p: [1, .5, .33, .25, .2, .17, .14, .12, .11, .1], a: .012, d: .35, s: .55, r: .14, lp: [9, 3, .22], det: 14, v: .12 },
  organ: { p: [1, .8, .45, .1, .3, 0, .05, .22], a: .01, d: .3, s: .95, r: .06, lp: [12, 10, .2], vib: [6.2, 6, .1], v: .11 },
  glock: { p: [1, 0, 0, .25], x: [[2.76, .35], [5.4, .12]], a: .001, d: .9, s: 0, r: .5, lp: [16, 6, .3], v: .2 },
  steel: { p: [1, .55, .3, .12], x: [[2.02, .25], [3.95, .08]], a: .002, d: .55, s: 0, r: .3, lp: [12, 4, .25], det: 4, v: .22 },
  brass: { p: [1, .8, .62, .48, .36, .26, .18, .12], a: .04, d: .3, s: .8, r: .1, lp: [3, 6, .08], vib: [5.5, 9, .3], v: .14 },
});
// the stations: frequency (MHz), sign, name, genre
const RADIO_ST = [
  { f: 88.3, e: '🎠', n: tr('Карусель', 'Carousel'), g: 'kids' },
  { f: 90.4, e: '☁️', n: tr('Облака', 'Clouds'), g: 'chill' },
  { f: 92.7, e: '✨', n: tr('Поп-волна', 'Pop Wave'), g: 'pop' },
  { f: 96.1, e: '🎷', n: tr('Джаз-кафе', 'Jazz Café'), g: 'jazz' },
  { f: 100.5, e: '🎸', n: tr('Рок-гараж', 'Rock Garage'), g: 'rock' },
  { f: 103.8, e: '🎻', n: tr('Классика', 'Classics'), g: 'classic' },
  { f: 107.2, e: '🌴', n: tr('Тропики', 'Tropics'), g: 'trop' },
];
// a genre: bpm range, chance of a minor key and of three beats in a bar, swing (the place of the off-beat eighth, .5 = straight),
// progressions of scale degrees per section (v verse, c chorus, b bridge), drum patterns (16 steps of a bar, a digit = loudness:
// k kick, s snare, h hat, o open hat, r ride, x shaker, p clap, m rim), bass lines (R root, 5 fifth, 3 third, O octave, - hold, . rest,
// W walking), chords (X all, a the next note of an arpeggio), the melody's figures per beat, its steps along the scale, its instruments,
// a pad, how loud each part is [drums, bass, chords, melody, pad], and the form (section letter + bars; i intro, s solo, o ending)
const RADIO_G = {
  kids: { vol: 1.05, bpm: [104, 128], min: 0, m3: .15, sw: .5, cv: 'pluck', bv: 'bass', lv: ['wood', 'glock', 'flute'], reg: 74,
    prog: { v: [[0, 3, 4, 0], [0, 4, 0, 4], [0, 3, 0, 4], [0, 0, 3, 4]], c: [[3, 0, 4, 0], [0, 3, 4, 0], [3, 4, 0, 0]], b: [[5, 3, 4, 4], [3, 3, 0, 4]] },
    dr: [{ k: '7.......5.......', s: '....5.......5...', x: '3.2.3.2.3.2.3.2.' }, { k: '7.......6.......', m: '....5.......5...', x: '2.3.2.3.2.3.2.3.' }],
    bs: ['R-------5-------', 'R---5---R---5---', 'R---3---5---3---'], cp: ['X---X---X---X---', 'X--X--X-X--X--X-', 'X-.XX-.XX-.XX-.X'],
    fig: ['x---', 'x---', 'x-x-', 'x-x-', 'x---', 'xxx-'], mv: [-1, -1, 1, 1, 0, 1, -1, 2, -2], mix: [.8, .8, .7, 1.1, 0],
    form: [['i2', 'v8', 'c8', 'v8', 'c8', 'o2'], ['i4', 'v8', 'c8', 'v8', 'c8', 'c8', 'o2']] },
  chill: { vol: 1.15, bpm: [70, 86], min: .5, m3: 0, sw: .58, cv: 'keys', bv: 'bass', lv: ['keys', 'flute', 'glock'], reg: 72, pad: 'organ', crackle: 1,
    prog: { v: [[0, 5, 3, 4], [1, 4, 0, 5], [3, 2, 1, 0]], c: [[3, 4, 2, 5], [0, 3, 1, 4]], b: [[5, 3, 1, 4]] },
    dr: [{ k: '8.......5.8.....', s: '....7.......7...', h: '4.3.4.3.4.3.4.3.' }, { k: '8.....6...7.....', s: '....7.......7..3', h: '3.3.3.3.3.3.3.3.' }],
    bs: ['R-----R-..5-----', 'R-------..R-5-3-'], cp: ['X-------..X-----', 'X-----X---------'],
    fig: ['x---', 'x--x', '..x-', 'x---', '----', 'x-x-'], mv: [-1, 1, 0, -2, 2, -1], mix: [.75, .85, .7, .85, .35],
    form: [['i4', 'v8', 'c8', 'v8', 'c8', 'o4'], ['i4', 'v8', 'v8', 'c8', 'b8', 'c8', 'o4']] },
  pop: { vol: 0.78, bpm: [100, 124], min: .3, m3: 0, sw: .5, cv: 'saw', bv: 'bass', lv: ['saw', 'keys', 'reed'], reg: 72, pad: 'organ',
    prog: { v: [[0, 4, 5, 3], [5, 3, 0, 4], [0, 5, 3, 4]], c: [[3, 4, 0, 5], [0, 4, 5, 3], [5, 3, 0, 4]], b: [[3, 4, 5, 5], [1, 4, 0, 0]] },
    dr: [{ k: '8...8...8...8...', s: '....8.......8...', h: '4.5.4.5.4.5.4.5.', p: '....6.......6...' }, { k: '8.....5.8.......', s: '....8.......8..4', h: '3434343434343434' }],
    bs: ['R.R.R.R.R.R.R.R.', 'R--R--R-R--R--R-', 'R-.RR-.RR-.R5-O-'], cp: ['..X-..X-..X-..X-', 'X--X--X---X--X--', 'X-.X-.X-X-.X-.X-'],
    fig: ['x-x-', '..x-', 'x--x', 'x---', '.x-x', 'x-x-'], mv: [-1, 1, 0, -2, 2, 1, -1], mix: [.95, .9, .55, 1, .3],
    form: [['i4', 'v8', 'c8', 'v8', 'c8', 'b8', 'c8', 'c8', 'o4'], ['i4', 'v8', 'c8', 'v8', 'c8', 'c8', 'o4']] },
  jazz: { vol: 0.88, bpm: [92, 150], min: 0, m3: .1, sw: .64, cv: 'keys', bv: 'bass', lv: ['brass', 'flute', 'keys'], reg: 70, j7: 1,
    prog: { v: [[1, 4, 0, 0], [0, 5, 1, 4], [2, 5, 1, 4]], c: [[3, 3, 0, 5], [1, 4, 0, 5]], b: [[3, 6, 2, 5], [5, 1, 4, 0]] },
    dr: [{ r: '6...5.4.6...5.4.', h: '....5.......5...', k: '3.......2.......', s: '..........2.....' }, { r: '6...4.5.6...4.5.', h: '....5.......5...', k: '2...........2...', s: '......2.......2.' }],
    bs: ['W'], cp: ['...X-.....X-....', 'X-.....X-.X-....', '..X-....X-....X-'],
    fig: ['x-x-', 'x--x', '..x-', 'x-x-', 'x---', 'xxx-'], mv: [-1, 1, 2, -2, 3, -3, 1, -1], mix: [.7, .9, .6, 1, 0],
    form: [['i4', 'v8', 'v8', 'b8', 'v8', 's8', 's8', 'v8', 'o4'], ['i4', 'v8', 'c8', 's8', 'v8', 'c8', 'o4']] },
  rock: { vol: 0.68, bpm: [112, 148], min: .5, m3: 0, sw: .5, cv: 'twang', bv: 'bass', lv: ['twang', 'saw'], reg: 69, dist: 1, power: 1,
    prog: { v: [[0, 3, 4, 3], [0, 6, 5, 6], [0, 0, 3, 4]], c: [[3, 4, 0, 0], [5, 3, 0, 4], [0, 4, 5, 3]], b: [[5, 4, 3, 4], [3, 3, 4, 4]] },
    dr: [{ k: '9.....7.9.7.....', s: '....9.......9...', h: '6.5.6.5.6.5.6.5.' }, { k: '9.......9.9.....', s: '....9.......9...', o: '6.6.6.6.6.6.6.6.' }],
    bs: ['R.R.R.R.R.R.R.R.', 'R-R-R-R-R-R-5-O-'], cp: ['X.X.X.X.X.X.X.X.', 'X--X--X-X--X--X-', 'X-------X-X-X---'],
    fig: ['x-x-', 'x---', 'x-xx', 'x-x-', 'x---'], mv: [-1, 1, 0, 0, -2, 2], mix: [1, .95, .6, .9, 0],
    form: [['i4', 'v8', 'c8', 'v8', 'c8', 's8', 'c8', 'o2'], ['i2', 'v8', 'c8', 'v8', 'c8', 'c8', 'o2']] },
  classic: { vol: 1.9, bpm: [72, 104], min: .35, m3: .45, sw: .5, cv: 'harp', bv: 'bow', lv: ['flute', 'bow', 'harp'], reg: 74, pad: 'bow', arp: 1,
    prog: { v: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 2]], c: [[3, 0, 4, 0], [5, 3, 4, 0]], b: [[5, 1, 4, 4], [2, 5, 1, 4]] },
    dr: [], bs: ['R-------5-------', 'R---------------'], cp: ['a.a.a.a.a.a.a.a.', 'a-a-a-a-a-a-a-a-'],
    fig: ['x---', 'x-x-', 'x---', 'xxxx', 'x-x-'], mv: [-1, 1, -1, 1, 2, -2, 3, -3], mix: [0, .7, .75, 1, .45],
    form: [['i2', 'v8', 'v8', 'b8', 'v8', 'o4'], ['i2', 'v8', 'c8', 'v8', 'c8', 'o4']] },
  trop: { vol: 0.8, bpm: [92, 118], min: .2, m3: 0, sw: .5, cv: 'organ', bv: 'bass', lv: ['steel', 'wood', 'flute'], reg: 74,
    prog: { v: [[0, 3, 4, 3], [0, 4, 0, 3], [0, 5, 3, 4]], c: [[3, 4, 0, 0], [0, 3, 4, 4]], b: [[5, 3, 4, 4]] },
    dr: [{ k: '........9.......', m: '........7.......', h: '4.4.4.4.4.4.4.4.' }, { k: '9...9...9...9...', m: '...6..6....6..6.', h: '..5...5...5...5.', x: '3.3.3.3.3.3.3.3.' }],
    bs: ['R--.R.5-...O.5..', 'R..R..R.R..R..R.'], cp: ['....X.......X...', '..X...X...X...X.'],
    fig: ['x--x', '..x-', 'x-x-', 'x--x', 'x---'], mv: [-1, 1, 2, -2, 0, 1, -1], mix: [.8, .95, .5, 1, 0],
    form: [['i4', 'v8', 'c8', 'v8', 'c8', 'o4'], ['i4', 'v8', 'c8', 'b8', 'c8', 'c8', 'o4']] },
};
const RA_MAJ = [0, 2, 4, 5, 7, 9, 11], RA_MIN = [0, 2, 3, 5, 7, 8, 10];
const RA_END = 3593, RA_FAR = 48, RA_VOL = .2;   // seconds of an hour after which the pips come; voxels within which a radio outside is heard
const ra_mod = (a, n) => ((a % n) + n) % n;
const Radio = {
  skew: 0, s: new Map(), hr: new Map(), pl: new Map(), nz: null, sel: -2,
  // the shared clock: seconds since 1970 (UTC), as the owner of the world counts them
  now() { return (Date.now() + this.skew) / 1000; },
  stamp() { return Math.round(this.now() * 1000) % 1e9; },
  // which vehicles have a radio: anything with a cabin
  has(u) { const id = u && (u.id || u.kind) || ''; return /^car|^tractor|^golf/.test(id); },
  // the station of a car: chosen by the player, or its own from the seed (outside: about half of the traffic has its radio on)
  stOf(c, inside) { if (c.rd != null) return c.rd; const s = c.seed | 0; return inside || hash2(s, 17, 3) < .55 ? Math.floor(hash2(s, 18, 3) * RADIO_ST.length) : -1; },
  label(i) { const S = RADIO_ST[i]; return S ? '📻 ' + S.f.toFixed(1) + ' FM · ' + S.e + ' ' : ''; },
  // the station the local player listens to in their vehicle, -1 none
  mine() { const u = Walk.ride; if (!u || !this.has(u.car)) return -1; if (u.car.net != null) { const pl = Net.players.get(u.car.net); return pl && pl.rd != null ? pl.rd : -1; } if (u.car.rd == null) u.car.rd = this.stOf(u.car, 1); return u.car.rd; },
  can() { const u = Walk.ride; return !!(u && this.has(u.car) && u.car.net == null); },   // a passenger of another player listens to that player's choice
  // 📻: the next station (or the previous one), off after the last
  next(d) {
    if (!this.can()) return; const c = Walk.ride.car, n = RADIO_ST.length; c.rd = ra_mod(this.mine() + 1 + (d || 1), n + 1) - 1;
    this.tune(); toast(c.rd < 0 ? tr('📻 Радио выключено', '📻 Radio off') : this.label(c.rd) + RADIO_ST[c.rd].n, 1800); Walk.refreshActs();
  },
  // the hiss between two stations
  tune() { if (Sfx.ctx && Sfx.on && Sfx.ctx.state === 'running') Sfx.from(null, 0, () => { Sfx.noise(.28, .05, 3400); Sfx.noise(.18, .03, 900); }); },
  busy() { return this.s.has('in'); },
  // ---- the composer ----
  rng(...k) { let h = 0x51ed27; for (const v of k) h = Math.imul(h ^ Math.round(v * 10), 0x9E3779B1) ^ (h >>> 15); return RNG(h >>> 0); },
  // song j of hour h on station si: tempo, key, form, and every bar with its chord and melody
  plan(si, h, j) {
    const key = si + ':' + h + ':' + j; let P = this.pl.get(key); if (P) return P;
    const S = RADIO_ST[si], G = RADIO_G[S.g], R = this.rng(S.f, h, j), m3 = R.chance(G.m3), bpb = m3 ? 3 : 4, st = bpb * 4, minor = R.chance(G.min);
    const bpm = R.int(G.bpm[0], G.bpm[1]), sc = minor ? RA_MIN : RA_MAJ, tonic = R.int(0, 11), form = R.pick(G.form), bs = 60 / bpm;
    P = { si, h, j, G, bpm, bs, bpb, st, sc, tonic, minor, seed: R.int(1, 1e9), bars: [], dr: R.pick(G.dr.length ? G.dr : [{}]), bl: R.pick(G.bs), cp: R.pick(G.cp), lv: G.lv.slice() };
    R.shuffle(P.lv); const prog = {}; for (const k of 'vcb') prog[k] = R.pick(G.prog[k]); prog.s = prog.v; prog.i = prog.c; prog.o = [0, 0];
    const pitch = i => P.tonic + 60 + 12 * Math.floor(i / 7) + sc[ra_mod(i, 7)];   // a note by its place on the scale (0 = the tonic near middle C)
    // a motif: two bars of note starts and lengths in steps, and the steps it moves along the scale
    const motif = hi => { const n = []; for (let b = 0; b < bpb * 2 - 2; b++) { const f = R.pick(G.fig); for (let i = 0; i < 4; i++) if (f[i] === 'x') { let l = 1; while (i + l < 4 && f[i + l] === '-') l++; n.push([b * 4 + i, l]); } } n.push([(bpb * 2 - 2) * 4, hi ? 8 : R.pick([4, 6, 8])]); return { n, d: n.map(() => R.pick(G.mv)) }; };
    const vary = M => ({ n: M.n, d: M.d.map((x, i) => i >= M.d.length - 2 ? -x : x) }), mot = { v: motif(), c: motif(1), b: motif(), s: motif() };
    // the chord of a bar as places on the scale: a triad, a seventh in jazz
    const chord = d => (G.j7 ? [0, 2, 4, 6] : [0, 2, 4]).map(k => d + k);
    let bar = 0, sec = 0; const reg = Math.round((G.reg - 60 - P.tonic) / 12 * 7);
    for (const f of form) {
      const k = f[0], nb = +f.slice(1), pr = prog[k] || prog.v, plan = k === 'v' ? [0, 1, 0, 2] : k === 'c' ? [0, 1, 0, 1] : [0, 1, 0, 1];
      let ph = null, i0 = reg + (k === 'c' ? 2 : k === 'b' ? -1 : 0);
      for (let b = 0; b < nb; b++) {
        const deg = k === 'o' && b === nb - 1 ? 0 : pr[b % pr.length], B = { k, deg, ch: chord(deg), sec, first: b === 0, last: b === nb - 1, lead: [], lv: P.lv[k === 'b' || k === 's' ? 1 % P.lv.length : 0] };
        P.bars.push(B);
        // the melody, a phrase of two bars at a time: A A' A B in a verse, C C' C C' in a chorus; new every time in a solo
        if (b % 2 === 0 && k !== 'i' && k !== 'o' && b + 1 < nb) {
          const M = k === 's' ? motif() : plan[(b / 2) & 3] === 1 ? vary(mot[k] || mot.v) : plan[(b / 2) & 3] === 2 ? mot.b : mot[k] || mot.v, cad = b + 2 >= nb;
          let i = i0; ph = [];
          M.n.forEach(([s, l], q) => {
            i = clamp(i + M.d[q], reg - 4, reg + 7); const bb = s >= st ? 1 : 0, C = P.bars[bar + bb] ? P.bars[bar + bb].ch : B.ch, strong = s % 8 === 0 || l >= 4;
            if (strong || q === M.n.length - 1) { let best = i, bd = 9; for (const c of (q === M.n.length - 1 && cad ? [C[0]] : C)) for (const o of [-14, -7, 0, 7, 14]) { const dd = Math.abs(c + o - i); if (dd < bd) { bd = dd; best = c + o; } } i = best; }
            ph.push([s, l, pitch(i)]);
          });
          B.ph = ph;
        }
        bar++;
      }
      sec++;
    }
    // the melody goes to the bars its notes start in
    P.bars.forEach((B, b) => { if (B.ph) for (const [s, l, m] of B.ph) P.bars[b + (s >= st ? 1 : 0)].lead.push([s % st, l, m]); });
    P.D = P.bars.length * bpb * bs + 1.2;   // the last chord rings a little
    this.pl.set(key, P); if (this.pl.size > 24) this.pl.delete(this.pl.keys().next().value);
    return P;
  },
  // an hour of a station: where every song starts (seconds from the full hour)
  hour(si, h) {
    const k = si + ':' + h; let L = this.hr.get(k); if (L) return L; L = [];
    for (let t = 3.5, j = 0; t < RA_END - 3; j++) { const P = this.plan(si, h, j); L.push({ t0: t, D: P.D, j }); t += P.D + (j % 3 === 2 ? 4.5 : 1.8); }
    this.hr.set(k, L); if (this.hr.size > 16) this.hr.delete(this.hr.keys().next().value); return L;
  },
  // what plays on station si at the moment T (shared seconds): a bar of a song, a pause with or without the call sign, or the pips
  at(si, T) {
    const h = Math.floor(T / 3600 + 1e-9), H = h * 3600, u = T - H + 1e-6, L = this.hour(si, h);   // (a moment computed as the end of the last piece belongs to the next one)
    if (u >= RA_END) return { k: 'pip', t0: H + RA_END, t1: H + 3600 };
    if (u < L[0].t0) return { k: 'id', t0: H, t1: H + L[0].t0 };
    for (let i = 0; i < L.length; i++) {
      const s = L[i], e = s.t0 + s.D, nx = i + 1 < L.length ? L[i + 1].t0 : RA_END;
      if (u >= nx) continue;
      if (u < e - 1.2) { const P = this.plan(si, h, s.j), b = Math.floor((u - s.t0) / (P.bpb * P.bs) + 1e-6), t0 = H + s.t0 + b * P.bpb * P.bs; return { k: 'bar', P, b, t0, t1: Math.min(t0 + P.bpb * P.bs, H + RA_END) }; }
      return { k: s.j % 3 === 2 ? 'id' : 'gap', t0: H + e - 1.2, t1: H + nx };
    }
    return { k: 'gap', t0: T, t1: H + RA_END };
  },
  // the notes of bar b: [part, voice or drum, pitch, beat, beats long, loudness]
  bar(P, b) {
    const B = P.bars[b], G = P.G, R = this.rng(P.seed, b), ev = [], st = P.st, mx = G.mix, nxt = P.bars[b + 1], end = B.k === 'o' && B.last;
    const pc = i => P.tonic + 12 * Math.floor(i / 7) + P.sc[ra_mod(i, 7)], at = (p, lo) => lo + ra_mod(p - lo, 12), beat = s => { const q = s >> 1, r = s & 1; return (q + (r ? P.G.sw : 0)) / 2; };   // 16 steps a bar of 4: steps in pairs of eighths, swung
    const vel = v => v * (.88 + R() * .24);
    // drums: the pattern, a fill at the end of a section, a crash at the start of a chorus
    if (mx[0] && !end && !(B.k === 'i' && b < 2 && P.bpb === 4 && G.dr.length && R() < .5)) {
      const fill = B.last && nxt && B.k !== 'i';
      for (const d in P.dr) for (let s = 0; s < st; s++) { const c = P.dr[d][s % 16]; if (c && c !== '.' && !(fill && s >= st - 4 && (d === 'h' || d === 's' || d === 'r'))) ev.push(['d', d, 0, beat(s), .25, vel(+c / 9) * mx[0]]); }
      if (fill) for (let s = st - 4; s < st; s++) ev.push(['d', P.G.dist && s > st - 3 ? 't' : 's', s - st + 4, beat(s), .25, (.5 + .12 * (s - st + 4)) * mx[0]]);
      if (B.first && (B.k === 'c' || B.k === 'v' && B.sec === 1 || B.k === 's') && (G.dist || P.G.bpm[0] > 95)) ev.push(['d', 'c', 0, 0, 1, .8 * mx[0]]);
    }
    if (end && mx[0]) ev.push(['d', 'c', 0, 0, 1, .6 * mx[0]]);
    // bass
    const root = at(pc(B.deg), P.G.bv === 'bow' ? 36 : 33), ch = B.ch.map(pc);
    if (P.bl === 'W') {   // walking: root, two notes of the chord or the scale, and a step that leads to the next root
      const nr = nxt ? at(pc(nxt.deg), 33) : root;
      for (let q = 0; q < P.bpb; q++) { const m = q === 0 ? root : q === P.bpb - 1 ? nr + (R() < .5 ? 1 : -1) : at(R.pick(ch), 33 + 5); ev.push(['b', G.bv, m, q, .9, vel(.8) * mx[1]]); }
    } else if (end) ev.push(['b', G.bv, root, 0, P.bpb, .8 * mx[1]]);
    else for (let s = 0; s < st; s++) {
      const c = P.bl[s % 16]; if (c === '.' || c === '-') continue; let l = 1; while (s + l < st && P.bl[(s + l) % 16] === '-') l++;
      const m = c === '5' ? at(ch[2], root) : c === '3' ? at(ch[1], root) : c === 'O' ? root + 12 : root; ev.push(['b', G.bv, m, beat(s), Math.max(.5, l / 4) * .92, vel(.8) * mx[1]]);
    }
    // the chords: struck, held, or broken into an arpeggio; power chords (root, fifth, octave) in rock
    const vc = G.power ? [root + 12, root + 19, root + 24] : G.j7 ? [ch[1], ch[3], ch[0] + 2, ch[2]].map(p => at(p, 55)).sort((a, b) => a - b) : ch.map(p => at(p, 55)).sort((a, b) => a - b);
    if (end) for (const m of vc) ev.push(['c', G.cv, m, 0, P.bpb, .7 * mx[2]]);
    else {
      let ai = 0; const arp = vc.concat(vc.map(m => m + 12));
      for (let s = 0; s < st; s++) {
        const c = P.cp[s % 16]; if (c === '.' || c === '-') continue; let l = 1; while (s + l < st && P.cp[(s + l) % 16] === '-') l++;
        if (c === 'a') { const m = arp[ai++ % arp.length]; ev.push(['c', G.cv, m, beat(s), .9, vel(.55) * mx[2]]); continue; }
        for (const m of vc) ev.push(['c', G.cv, m, beat(s) + (G.cv === 'pluck' ? (m - vc[0]) * .004 : 0), G.power ? Math.min(l, 2) * .22 : l / 4 * .9, vel(.5) * mx[2] * (B.k === 'c' ? 1.1 : 1)]);
      }
    }
    if (G.pad && mx[4] && B.k !== 'i') for (const m of ch.map(p => at(p, 60))) ev.push(['p', G.pad, m, 0, P.bpb * .98, .35 * mx[4]]);
    // the melody, quieter in a bridge; the last note of the song held
    const lv = B.lv; for (const [s, l, m] of B.lead) ev.push(['l', lv, m, beat(s), Math.max(.4, l / 4 * .95), vel(B.k === 'b' ? .7 : .85) * mx[3]]);
    if (end) ev.push(['l', P.lv[0], at(pc(0), 67), 0, P.bpb, .75 * mx[3]]);
    return ev;
  },
  // ---- playing ----
  // the parts of one radio on a context: buses for drums, bass, chords, melody and pad, a squeeze and the little speaker of a car
  graph(c, out, si) {
    const G = () => c.createGain(), mix = G(), comp = c.createDynamicsCompressor(), hp = c.createBiquadFilter(), lo = c.createBiquadFilter();
    comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = .006; comp.release.value = .18;
    hp.type = 'highpass'; hp.frequency.value = 70; lo.type = "peaking"; lo.frequency.value = 110; lo.gain.value = 1.5;
    mix.gain.value = RA_VOL * RADIO_G[RADIO_ST[si].g].vol; mix.connect(comp); comp.connect(hp); hp.connect(lo); lo.connect(out);
    if (!this.nz || this.nz.sampleRate !== c.sampleRate || this.nzC !== c) { this.nzC = c; const n = c.sampleRate, b = this.nz = c.createBuffer(1, n, n), a = b.getChannelData(0), r = mulberry(11); for (let i = 0; i < n; i++) a[i] = r() * 2 - 1; }
    const part = (pan, f) => { let g = G(), h = g; if (f) { h = f(g); } if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; h.connect(p); p.connect(mix); } else h.connect(mix); return { c, out: g, nz: this.nz, w: {}, pb: new Map() }; };
    const dist = g => { const ws = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(x * 4) * .7; } ws.curve = cv; ws.oversample = '2x'; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 4200; g.connect(ws); ws.connect(f); return f; };
    return { c, mix, d: part(0), b: part(0), cp: part(-.3), cpx: part(-.3, dist), l: part(.15), lx: part(.15, dist), p: part(.3) };
  },
  hit(g, d, t, v) {   // a drum of the kit
    const J = Jam;
    switch (d) {
      case 'k': J.thump(g, t, 125, 45, .32, v * .75); break;
      case 's': J.thump(g, t, 200, 160, .12, v * .3, 'triangle'); J.nzz(g, t, .18, v * .45, 2100); break;
      case 'h': J.nzz(g, t, .045, v * .22, 8000, 'highpass'); break;
      case 'o': J.nzz(g, t, .3, v * .2, 7000, 'highpass'); break;
      case 'r': J.nzz(g, t, .5, v * .13, 5200, 'highpass'); J.nzz(g, t, .08, v * .1, 3000); break;
      case 'x': J.nzz(g, t, .06, v * .2, 6000, 'highpass'); break;
      case 'p': J.nzz(g, t, .12, v * .35, 1300); J.nzz(g, t + .012, .1, v * .25, 1500); break;
      case 'm': J.thump(g, t, 900, 700, .05, v * .25, 'triangle'); J.nzz(g, t, .03, v * .2, 2500); break;
      case 't': J.thump(g, t, 170, 95, .3, v * .55); break;
      case 'c': J.nzz(g, t, 1.6, v * .26, 5000, 'highpass'); J.nzz(g, t, .3, v * .18, 900); break;
    }
  },
  // put one bar (or a pause, the call sign, the pips) of station si on the context; times before `from` are left out
  seg(S, q, from) {
    const g = S.g, off = S.off, P = q.P;
    const play = (part, v, m, t, d, vel) => { if (t < from - .001) return; const ct = t - off; if (part === 'd') return this.hit(g.d, v, ct, vel); const J = part === 'c' ? (P && P.G.dist ? g.cpx : g.cp) : part === 'l' ? (P && P.G.dist && v === 'twang' ? g.lx : g.l) : part === 'b' ? g.b : g.p; Jam.note(J, v, m, ct, vel).stop(ct + d); };
    if (q.k === 'bar') {
      const B = P.bars[q.b], bt = P.bs, he = Math.floor(q.t0 / 3600) * 3600 + RA_END;   // the last song of the hour fades out before the pips
      for (const e of this.bar(P, q.b)) { const t = q.t0 + e[3] * bt; if (t < he) play(e[0], e[1], e[2], t, Math.min(e[4] * bt, he - t), e[5] * clamp((he - t) / 6, 0, 1) * (B.k === 'i' ? .85 : 1)); }
      if (P.G.crackle && S.g.c) this.crackle(S, q.t0, q.t1, from);
    } else if (q.k === 'id') {   // the call sign: the station's own three notes on bells over a soft chord
      const R = this.rng(RADIO_ST[S.si].f, 7), k = 60 + R.int(0, 11), m = R.shuffle([0, 4, 7, 12]).slice(0, 3), t = q.t1 - 3;
      m.forEach((x, i) => play('l', 'glock', k + 12 + x, t + i * .28, .9, .8)); for (const x of [0, 4, 7]) play('p', 'organ', k + x, t, 2.2, .25);
    } else if (q.k === 'pip') {   // the time signal: five short pips and a long one on the full hour
      for (let i = 0; i < 6; i++) { const t = q.t1 - 5 + i; if (t >= from - .001) this.pip(S, t - off, i === 5 ? .5 : .1); }
    }
  },
  pip(S, t, d) { const c = S.g.c, o = c.createOscillator(), a = c.createGain(); o.frequency.value = 1000; a.gain.value = 0; a.gain.setValueAtTime(.12, t); a.gain.setValueAtTime(.12, t + d - .01); a.gain.linearRampToValueAtTime(0, t + d); o.connect(a); a.connect(S.g.mix); o.start(t); o.stop(t + d + .02); },
  // the dust of a record on the chill station
  crackle(S, t0, t1, from) { const R = this.rng(t0 * 7, S.si); for (let t = t0; t < t1; t += .05 + R() * .35) if (t >= from) Jam.nzz(S.g.p, t - S.off, .004, .05 + R() * .05, 2500 + R() * 3000, 'highpass'); },
  // ---- the radios that sound now ----
  // the one inside (the vehicle the player sits in) and up to three outside, nearest first: cars of the traffic, vehicles of other players
  want() {
    const W = Walk, out = new Map(), u = W.ride, L = Sfx.L && Sfx.L.ok ? Sfx.L : W.p;
    if (u && this.has(u.car) && !Drive.tr) { const si = this.mine(); if (si >= 0) out.set('in', { si }); }
    if (!L) return out; const near = [];
    for (const c of Town.cars) {
      if (u && c === u.car || c.empty || !(c.mode === 'lane' || c.mode === 'route' || c.mode === 'taxi' || c.mode === 'back') || !this.has(c.units[0])) continue;
      const d = Math.hypot(c.x - L.x, c.z - L.z); if (d > RA_FAR) continue; const si = this.stOf(c); if (si >= 0) near.push([d, 'c' + (c.seed | 0), si, c]);
    }
    if (Net.role) for (const pl of Net.players.values()) { const U = pl.vn ? pl.vu : null; if (!U || u && U.indexOf(u) >= 0 || !(pl.rd >= 0)) continue; const d = Math.hypot(U[0].x - L.x, U[0].z - L.z); if (d < RA_FAR) near.push([d, 'p' + pl.id, pl.rd, U[0]]); }
    near.sort((a, b) => a[0] - b[0]); for (const [, k, si, src] of near.slice(0, 3)) out.set(k, { si, src });
    return out;
  },
  open(k, w) {
    const c = Sfx.ctx, o = c.createGain(); o.gain.value = 0; let head = o, pn = null, f = null;
    if (k === 'in') o.connect(Sfx.bus(c));
    else {   // outside: through the body of the car (highs gone), from where the car is
      f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = .5; pn = c.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 6; pn.rolloffFactor = 1.6; pn.maxDistance = 1e4;
      o.connect(f); f.connect(pn); pn.connect(Sfx.bus(c));
    }
    const S = { k, si: w.si, src: w.src, o, f, pn, T: 0, off: null, g: null, occT: 0, lvl: k === 'in' ? 1 : .55 };
    S.g = this.graph(c, head, w.si); o.gain.setTargetAtTime(S.lvl, c.currentTime, .25); return S;
  },
  close(S) { const c = S.g.c; try { S.o.gain.cancelScheduledValues(c.currentTime); S.o.gain.setTargetAtTime(0, c.currentTime, .12); } catch (e) {} setTimeout(() => { try { S.o.disconnect(); } catch (e) {} }, 2500); },
  tick() {
    const c = Sfx.ctx, on = c && c.state === 'running' && Sfx.on && Game.state === 'walk' && Walk.w && !Jam.on;
    const W = on ? this.want() : new Map();
    for (const [k, S] of this.s) { const w = W.get(k); if (!w || w.si !== S.si || S.g.c !== c) { this.close(S); this.s.delete(k); } }
    if (!on) return;
    const T = this.now(), off = T - c.currentTime;
    for (const [k, w] of W) {
      let S = this.s.get(k); if (!S) { S = this.open(k, w); this.s.set(k, S); }
      if (S.off == null || Math.abs(off - S.off) > .08) S.off = off;   // a shared clock that jumped (the owner's correction) moves the music with it
      if (S.pn) this.place(S, w.src);
      if (S.T < T) S.T = T + .06;
      for (let n = 0; S.T < T + 1.6 && n < 12; n++) { const q = this.at(S.si, S.T); this.seg(S, q, S.T); S.T = Math.max(q.t1, S.T + .02); }
    }
  },
  // a radio outside follows its car; walls between it and the ears take its loudness and highs (Sfx.occ), checked twice a second
  place(S, u) {
    const c = S.g.c, x = u.x, y = u.y + 3, z = u.z, pn = S.pn, t = c.currentTime;
    if (pn.positionX) { pn.positionX.setTargetAtTime(x, t, .1); pn.positionY.setTargetAtTime(y, t, .1); pn.positionZ.setTargetAtTime(z, t, .1); } else pn.setPosition(x, y, z);
    if (now() - S.occT > 500) { S.occT = now(); const o = Sfx.occ(x, y, z); S.o.gain.setTargetAtTime(S.lvl / (1 + o[0] * .35), t, .2); S.f.frequency.setTargetAtTime(Math.max(300, 1500 / (1 + o[1] * .8)), t, .2); }
  },
  // a piece of a station as sound data, for tests and samples: seconds from shared time T (default: now)
  render(si, sec, T) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OC(2, Math.floor(44100 * sec), 44100), S = { si, off: 0, g: null };
    S.g = this.graph(c, c.destination, si); T = T == null ? Math.floor(this.now()) : T; S.off = T - .05;
    for (let t = T; t < T + sec - .1;) { const q = this.at(si, t); this.seg(S, q, t); t = Math.max(q.t1, t + .02); }
    return c.startRendering();
  },
};

// ---- the horn ----
const Horn = {
  on: null, live: new Map(), key: false,
  // what a vehicle sounds like: kind and notes (Hz)
  spec(c) {
    const id = c.id || c.kind || '', s = (c.seed | 0) || 7;
    if (/bicycle|bike|kick_scooter|escooter|scoot/.test(id)) return { k: 'bell' };
    if (/horse|unicorn|rider|wagon|cart_hay/.test(id)) return { k: 'horse' };
    if (id === 'dragon') return { k: 'dragon' };
    if (/ferry|boat_police/.test(id)) return { k: 'tone', f: [110, 139], v: .22, ref: 120 };
    if (/bus|fire|tractor|police|ambul/.test(id)) return { k: 'tone', f: [196, 247, 294].slice(0, /fire|police/.test(id) ? 3 : 2).map(f => f * (.94 + .12 * hash2(s, 3, 9))), v: .14, ref: 40 };
    if (/moto|moped|scooter|quad|golf/.test(id)) return { k: 'tone', f: [520 + 120 * hash2(s, 4, 9)], v: .08, ref: 22, sq: 1 };
    const f = 360 + 110 * hash2(s, 5, 9); return { k: 'tone', f: [f, f * (1.19 + .08 * hash2(s, 6, 9))], v: .11, ref: 30 };
  },
  // the sound of a horn from time t until stop(t): two or three detuned saws, squeezed like a reed, through a horn-shaped band
  voice(sp, dst, t) {
    const c = dst.context, a = c.createGain(), ws = c.createWaveShaper(), bp = c.createBiquadFilter(), lp = c.createBiquadFilter(), os = [];
    const cv = this.cv || (this.cv = (() => { const k = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; k[i] = Math.tanh(x * 2.6); } return k; })());
    ws.curve = cv; bp.type = 'peaking'; bp.frequency.value = sp.f[0] * 3; bp.gain.value = 5; bp.Q.value = 1.2; lp.type = 'lowpass'; lp.frequency.value = 3800;
    a.gain.value = 0; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(sp.v, t + .015);
    const pre = c.createGain(); pre.gain.value = .55; pre.connect(ws); ws.connect(bp); bp.connect(lp); lp.connect(a); a.connect(dst);
    for (const f of sp.f) { const o = c.createOscillator(); o.type = sp.sq ? 'square' : 'sawtooth'; o.frequency.value = f; o.detune.setValueAtTime(-25, t); o.detune.linearRampToValueAtTime(0, t + .05); o.connect(pre); o.start(t); os.push(o); }
    return { stop(T) { T = Math.max(T, t + .06); try { a.gain.setValueAtTime(sp.v, T); a.gain.setTargetAtTime(0, T, .025); for (const o of os) o.stop(T + .3); } catch (e) {} } };
  },
  // a short honk of a driver of the traffic (or the player's tap): n toots
  toot(c, n, at, len) {
    if (typeof Etho !== 'undefined') c.tootT = Etho.t;   // (heard by the animals near it: they get out of its way, 72_etho.js)
    const sp = this.spec(c); n = n || 2; if (sp.k === 'bell') return Sfx.play('bell', at || c); if (sp.k === 'horse') return Sfx.animal('horse', at || c); if (sp.k === 'dragon') return Sfx.animal('dragon', at || c);
    Sfx.from(at || c, sp.ref, () => { const t = Sfx.ctx.currentTime + (Sfx.t0 || 0); for (let i = 0; i < n; i++) this.voice(sp, Sfx.dst || Sfx.bus(Sfx.ctx), t + i * .3).stop(t + i * .3 + (len || (i === n - 1 ? .26 : .14))); });
  },
  // a held horn from a vehicle: the node it plays into follows it (see frame); returns the handle
  hold(c, src) {
    const sp = this.spec(c), S = Sfx; if (!S.on || !S.ctx || S.ctx.state !== 'running') return null;
    if (sp.k !== 'tone') { this.toot(c, 1, src); return { one: 1, stop() {} }; }
    const x = S.ctx, g = x.createGain(), pn = x.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = sp.ref; pn.rolloffFactor = 2; pn.maxDistance = 1e5;
    g.connect(pn); pn.connect(S.bus(x)); const h = { src, pn, g, sp, t: x.currentTime, v: this.voice(sp, g, x.currentTime), occT: 0, stop(T) { this.v.stop(T); } }; this.move(h); return h;
  },
  move(h) {
    const u = h.src, x = Sfx.ctx; if (!u || !x) return; const f = (u.len || 8) * .45, X = u.x + Math.sin(u.yaw || 0) * f, Y = u.y + 3, Z = u.z + Math.cos(u.yaw || 0) * f, pn = h.pn, t = x.currentTime;
    if (pn.positionX) { pn.positionX.setTargetAtTime(X, t, .05); pn.positionY.setTargetAtTime(Y, t, .05); pn.positionZ.setTargetAtTime(Z, t, .05); } else pn.setPosition(X, Y, Z);
    if (now() - h.occT > 400) { h.occT = now(); const o = Sfx.occ(X, Y, Z); h.g.gain.setTargetAtTime(1 / (1 + o[0] * .35), t, .05); }
  },
  // the local player: H / 📯 / a gamepad button held at the wheel
  frame() {
    const W = Walk, u = W.ride, k = W.keys, at = u && W.seat === 0 && u.car.net == null && Veh.body(u.car) !== 'hull' && !u.car.veh.glide && !u.car.veh.pax && !Drive.tr && !(typeof Law !== 'undefined' && Law.held && Law.held());
    const want = !!(at && (k.horn || k.KeyH || k.padHorn || k.Space && W.hornJump() && !(u.car.units && Vcls.get(u.car).nos)));   // Space too where the jump button is the horn
    if (want && !this.on) {
      const c = u.car; this.on = this.hold(c, u) || { stop() {} }; Net.horn(1);
      if (typeof Mind !== 'undefined' && Mind.horn) Mind.horn(c.x, c.z, c.yaw); else Evt.emit({ k: 'noise', x: c.x, z: c.z });
    } else if (!want && this.on) { const x = Sfx.ctx; this.on.stop(x ? x.currentTime : 0); this.on = null; Net.horn(0); }
    if (this.on && this.on.pn) this.move(this.on);
    for (const [id, h] of this.live) { if (h.pn) this.move(h); if (h.end && Sfx.ctx && Sfx.ctx.currentTime > h.end + .5) this.live.delete(id); }
  },
  // another player's horn ('hn' messages): on starts it now, off ends it as long after the start as it was held there
  net(id, on, k) {
    const pl = Net.players.get(id), u = pl && pl.vn ? pl.vu[0] : null, h = this.live.get(id), x = Sfx.ctx;
    if (on) this.got = (this.got || 0) + 1; else this.gotD = ra_mod((+k || 0) - (this.gotK || 0), 1e9) / 1000; if (on) { this.gotK = +k || 0; this.gotD = null; }   // (for the tests: horns heard, how long the last one was held)
    if (on) { if (h && !h.end) h.v.stop(x.currentTime); if (!u) return; const n = this.hold(u, u); if (n && !n.one) { n.k = +k || 0; this.live.set(id, n); setTimeout(() => { const q = this.live.get(id); if (q === n && !n.end) this.net(id, 0, n.k + 8000); }, 8000); } return; }
    if (!h || h.end || !x) return; const held = ra_mod((+k || 0) - h.k, 1e9) / 1000, T = Math.max(x.currentTime, h.t + Math.min(held, 8)); h.end = T; h.v.stop(T);
  },
  // horns as sound data, for samples: [[vehicle, seconds held], …] one after another
  render(L) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sec = L.reduce((a, q) => a + q[1] + .6, .5), c = new OC(2, Math.floor(44100 * sec), 44100); let t = .2;
    for (const [v, d] of L) { const sp = this.spec(v); if (sp.k === 'tone') this.voice(sp, c.destination, t).stop(t + d); t += d + .6; }
    return c.startRendering();
  },
  reset() { if (this.on) { this.on.stop(Sfx.ctx ? Sfx.ctx.currentTime : 0); this.on = null; } for (const h of this.live.values()) if (h.v && !h.end) h.v.stop(Sfx.ctx ? Sfx.ctx.currentTime : 0); this.live.clear(); },
};
if (!IN_WORKER) setInterval(() => Radio.tick(), 250);
