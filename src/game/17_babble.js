// ---------- chibi voices: what a person says is heard as a cartoon babble in the sound of the language on the screen (no samples) ----------
// A formant synthesizer in a few lines. A glottal pulse (a sine with some saw in it, a little breath) runs through three resonators for the
// vowels; noise through one resonator gives s, sh, f, the bursts of p t k; nasals, l, r, j, w are voiced with their own formants.
// Each of the 27 languages has a profile (BAB_L): its vowels and consonants, how a syllable is built, the rhythm (even morae, stress or
// syllable timing), where the stress falls, tones, the pitch accent, vowel harmony, how wide the melody goes and how fast it runs.
// The line on the screen gives the length and the shape: a syllable for each syllable of its words, a breath at a comma, a fall at a full
// stop, a rise at a question, a lift at an exclamation. Which syllables they are is drawn from the person and the line (its key, not its
// translation), so everybody who reads the same language hears the very same babble. The body sets the voice: small and young is high,
// big is low; the mood (Mind.now) moves pitch, range, tempo, loudness and breath; on top a chibi squeak: a raised pitch and a short throat.
// The whole line is rendered into one buffer (a few ms of JS) and played at the speaker through Sfx: direction, walls, the room.
// Only the nearest few speak at once (BAB.n). The 🗣️ switch (store 'vox') is on its own, apart from 🔊 sounds and 🎵 music.
const BAB = { sr: 22050, n: 3, far: 70, ref: 15, max: 3.5, vol: .55 };   // sample rate, voices at once, how far a voice carries (voxels), full-volume radius, longest line (s), level
// vowels of a grown man, F1 F2 F3 (Hz): a e i o u, @ schwa, 1 ɨ, A æ, E ɛ, O ɔ, 2 ø, y ü, M ɯ (Japanese u, Turkish ı, Korean eu, Thai ue)
const BAB_V = { a: [730, 1250, 2500], e: [440, 1950, 2600], i: [290, 2250, 2950], o: [470, 860, 2450], u: [320, 780, 2300], '@': [500, 1450, 2500], 1: [330, 1500, 2400],
  A: [660, 1720, 2450], E: [560, 1800, 2550], O: [580, 920, 2450], 2: [400, 1550, 2250], y: [290, 1800, 2150], M: [340, 1300, 2400] };
// consonants: [kind, voiced, colour, loudness]. kind 0 a stop (colour = its burst, Hz; 0 a glottal stop), 1 a nasal (F2), 2 a fricative (centre of
// the noise; 0 = breath through the vowel's own formants), 3 an approximant (row of BAB_AP), 4 a tapped r, 5 an affricate (a stop into a fricative)
const BAB_C = { p: [0, 0, 900, .5], t: [0, 0, 4000, .5], k: [0, 0, 2000, .6], b: [0, 1, 900, .4], d: [0, 1, 3600, .4], g: [0, 1, 1900, .45], T: [0, 0, 2700, .5], q: [0, 0, 1150, .6], "'": [0, 0, 0, 0],
  m: [1, 1, 1100, 0], n: [1, 1, 1650, 0], N: [1, 1, 2150, 0], s: [2, 0, 6500, .5], z: [2, 1, 6200, .35], S: [2, 0, 3300, .5], Z: [2, 1, 3100, .35], f: [2, 0, 4800, .15], v: [2, 1, 3800, .12],
  h: [2, 0, 0, .4], x: [2, 0, 1700, .32], H: [2, 0, 1250, .3], R: [2, 1, 1100, .22], l: [3, 1, 0, 0], 3: [3, 1, 1, 0], j: [3, 1, 2, 0], w: [3, 1, 3, 0], r: [4, 1, 0, 0],
  c: [5, 0, 6000, .45], C: [5, 0, 3400, .45], D: [5, 1, 3300, .35] };
const BAB_AP = [[360, 1150, 2700], [360, 1100, 1550], [280, 2200, 2950], [300, 680, 2300]];   // l, English r, j, w
// tones as [start, end] in semitones from the voice's line
const BAB_T = { zh: [[3, 3], [-1, 3], [-3, -4], [4, -4]], vi: [[1, 1], [-1, -4], [0, 4], [-2, -1], [-1, 5], [0, -5]], th: [[0, 0], [-2, -4], [3, -3], [2, 5], [-4, 1]], pa: [[0, 0], [0, 0], [0, 0], [3, -3], [-2, 2]] };
// The languages. v vowels (a letter twice = twice as often), c onsets, o codas, cd share of syllables closed by a coda, cl share of stops
// followed by l / r, e share of syllables without an onset, r rhythm (s stress-timed: stressed long, the rest short and reduced to schwa;
// y syllable-timed; m mora-timed: all even), st where the stress falls in a word (0 first, 1 second, -1 last, -2 one before last; absent:
// none), t tones, a aspiration after p t k, g pitch range (semitones), sp syllables a second, h vowel harmony (front and back groups),
// j pitch accent (a word rises after its first mora and drops after the accented one), u a rise at the end of a phrase
const BAB_L = {
  en: { v: 'aaeiouAE@@O', c: 'ptkbdgmnslwjhfvzS3CDtk', o: 'ntkdmslNz3pt', cd: .5, cl: .2, e: .15, r: 's', st: 0, a: .3, g: 8, sp: 6 },
  zh: { v: 'aaeiouy@1', c: 'ptkbdgmnlhxsScCjwfT3', o: 'nN', cd: .35, cl: 0, e: .1, r: 'y', t: 1, a: .4, g: 4, sp: 6.5 },
  hi: { v: 'aaa@eiouE', c: 'ptkbdgTmnlrsShjvCDk', o: 'nmtkrl', cd: .3, cl: .05, e: .1, r: 'y', st: -2, a: .35, g: 6, sp: 6.5 },
  es: { v: 'aaeeiioou', c: 'ptkbdgmnlrsfxCjll', o: 'nslr', cd: .25, cl: .15, e: .12, r: 'y', st: -2, g: 6, sp: 7.5 },
  ar: { v: 'aaaaiiuu', c: "bdtkqmnlrsSzfhHxRj'wtk", o: 'nmlrbdtks', cd: .4, cl: 0, e: 0, r: 's', st: -2, g: 6, sp: 6 },
  fr: { v: 'aaeiouy2E@O', c: 'ptkbdgmnlRsSzZfvjl', o: 'Rl', cd: .15, cl: .2, e: .15, r: 'y', st: -1, g: 5, sp: 7.5 },
  bn: { v: 'aaeiouO', c: 'ptkbdgTmnNlrsShjCDk', o: 'nmlrkt', cd: .3, cl: .05, e: .1, r: 'y', st: 0, a: .35, g: 6, sp: 6.5 },
  pt: { v: 'aaeiouE@O', c: 'ptkbdgmnlrsSZzfvR', o: 'Srl', cd: .3, cl: .15, e: .12, r: 's', st: -2, g: 6, sp: 7 },
  ru: { v: 'aaaeiiouu1', c: 'ptkbdgmnlrsSzZfvxjcCtnp', o: 'tkmnlrsSj', cd: .35, cl: .25, e: .08, r: 's', st: -2, g: 7, sp: 6.5 },
  uk: { v: 'aaeiiouu1', c: 'ptkbdgmnlrsSzZfvhjcCtn', o: 'tkmnlrsSjw', cd: .35, cl: .2, e: .08, r: 's', st: -2, g: 7, sp: 6.5 },
  be: { v: 'aaaeiou1', c: 'ptkbdgmnlrsSzZfvhjcCDwt', o: 'tkmnlrsSwc', cd: .35, cl: .2, e: .08, r: 's', st: -2, g: 7, sp: 6.5 },
  id: { v: 'aaaeiou@', c: 'ptkbdgmnNlrsCDjwhk', o: 'nNmhkrl', cd: .35, cl: .02, e: .12, r: 'y', st: -2, g: 4, sp: 7 },
  ur: { v: 'aaa@eiouE', c: 'ptkbdgTmnlrsShjzfxqCk', o: 'nmtkrl', cd: .3, cl: .05, e: .1, r: 'y', st: -2, a: .3, g: 6, sp: 6.5 },
  de: { v: 'aaeiouy2E@', c: "ptkbdgmnlRsSzfvxcjh'", o: 'ntsxlkRmc', cd: .5, cl: .25, e: .1, r: 's', st: 0, a: .3, g: 5, sp: 6 },
  ja: { v: 'aaiMeo', c: 'kkgsztdnhbpmrjwSCcn', o: 'N', cd: .12, cl: 0, e: .12, r: 'm', j: 1, g: 5, sp: 8 },
  mr: { v: 'aaa@eiou', c: 'ptkbdgTmnlrsShjvcDk', o: 'nmtkrl', cd: .25, cl: .05, e: .1, r: 'y', st: 0, a: .3, g: 6, sp: 6.5 },
  te: { v: 'aaaeiou', c: 'ptkbdgTmnlrsSjvCDk', o: 'mn', cd: .08, cl: 0, e: .08, r: 'y', st: 0, a: .2, g: 6, sp: 7 },
  tr: { v: 'aeiouy2M', c: 'ptkbdgmnlrsSzfvhjCDk', o: 'nrlkmstS', cd: .4, cl: 0, e: .1, r: 'y', st: -1, h: ['ei2y', 'aMou'], g: 5, sp: 7 },
  ta: { v: 'aaaeiou', c: 'ptkmnNlrjvTsCk', o: 'mnlr', cd: .3, cl: 0, e: .12, r: 'y', st: 0, g: 5, sp: 6.5 },
  vi: { v: 'aaeiou@1O', c: 'ptkbdmnNlxsjvhzCTk', o: 'mnNptk', cd: .45, cl: 0, e: .05, r: 'y', t: 1, g: 5, sp: 6 },
  ko: { v: 'aaeiouM@O', c: 'ptkbgdmnsShjCcl', o: 'kmnNlp', cd: .4, cl: 0, e: .15, r: 'y', a: .35, u: 1, g: 5, sp: 7.5 },
  fa: { v: 'aaeiouA', c: "ptkbdgmnlrsSzZfvxhjC'", o: 'nmrstd', cd: .4, cl: 0, e: .05, r: 'y', st: -1, g: 5, sp: 6.5 },
  it: { v: 'aaeeiioouEO', c: 'ptkbdgmnlrsfvCDczl', o: 'nlr', cd: .15, cl: .15, e: .12, r: 'y', st: -2, g: 9, sp: 7.5 },
  sw: { v: 'aaaeiou', c: 'ptkbdgmnNlrsSfvhjwCDk', o: '', cd: 0, cl: 0, e: .1, r: 'y', st: -2, g: 6, sp: 7 },
  pa: { v: 'aaa@eiouE', c: 'ptkbdgTmnlrsShjvCDk', o: 'nmtkrl', cd: .3, cl: .05, e: .1, r: 'y', st: -2, t: 1, a: .3, g: 7, sp: 6.5 },
  th: { v: 'aaeiouM@O', c: 'ptkbdmnNlrsChjwk', o: 'nmNptkw', cd: .45, cl: .05, e: .05, r: 'y', t: 1, a: .35, g: 4, sp: 6 },
  fil: { v: 'aaaeiou', c: "ptkbdgmnNlrsh'jwk", o: 'nNmkstl', cd: .3, cl: .03, e: .1, r: 'y', st: -2, g: 6, sp: 7.5 },
};
// the moods of 79_mind.js: pitch, range, tempo, loudness, breath, tremor, edge (more saw)
const BAB_MOOD = { h: [1.1, 1.3, 1.08, 1, 0, 0, .1], c: [1, 1, 1, .85, 0, 0, 0], r: [.95, .75, .86, .65, .06, 0, -.1], t: [.9, .55, .8, .6, .1, 0, -.1], a: [1.04, 1.25, 1.14, 1.3, 0, 0, .35], f: [1.24, 1.45, 1.28, 1.05, .04, .035, .05] };
const BAB_VW = /[aeiouyæøåœəаеёиоуыэюяіїєў]+/giu;
const Babble = {
  on: store.get('vox', 1), live: [],
  // how many syllables a word has: kana, Chinese characters and hangul blocks count one each, letter scripts by their vowel groups,
  // scripts that do not write every vowel (Arabic, Indic, Thai) about one for a letter and a half
  count(w) {
    let n = 0, o = 0;
    for (const ch of w) {
      const k = ch.codePointAt(0);
      if (k >= 0x3040 && k <= 0x30ff) { if (!'ゃゅょャュョっッーぁぃぅぇぉァィゥェォ'.includes(ch)) n++; } else if (k >= 0x3400 && k <= 0x9fff || k >= 0xac00 && k <= 0xd7af) n++;
      else if (/\p{L}/u.test(ch)) o++;
    }
    if (n) return n;
    const m = w.normalize('NFD').match(BAB_VW); return m ? m.length : Math.max(1, Math.round(o / 1.6));
  },
  // the plan of a line: syllables with their sounds, stress, tone and the mark that ends their phrase (c comma, . full stop, q question, x exclamation, e trailing off)
  plan(text, lang, seed, cap) {
    const P = BAB_L[lang] || BAB_L.en, R = RNG(seed >>> 0), S = [], pick = s => s[Math.floor(R() * s.length)], TL = P.t && BAB_T[lang];
    const str = String(text ?? '').normalize('NFC');
    const toks = str.match(/[\p{L}\p{M}\p{N}'’]+|[.!?…,;:、。！？，؟؛،—।۔⋯]/gu) || [];
    let wn = 0;
    for (const tk of toks) {
      if (!/[\p{L}\p{N}]/u.test(tk)) {
        const m = /[?？؟]/.test(tk) ? 'q' : /[!！]/.test(tk) ? 'x' : tk === '…' || tk === '⋯' ? 'e' : /[.。।۔]/.test(tk) ? '.' : 'c';
        if (S.length && (!S[S.length - 1].p || m !== 'c')) S[S.length - 1].p = m;
        continue;
      }
      // a long run without spaces (Chinese, Japanese, Thai) is cut into words of two to four syllables
      for (let all = this.count(tk); all > 0 && S.length < cap;) {
        let n = all > 6 ? Math.min(all, 2 + Math.floor(R() * 3)) : all; all -= n; if (S.length + n > cap) n = cap - S.length;
        const sp = P.st == null ? -1 : clamp(P.st < 0 ? n + P.st : P.st, 0, n - 1), hv = P.h ? P.h[R() < .5 ? 0 : 1] : null, acc = P.j ? Math.floor(R() * (n + 1)) : 0;
        for (let i = 0; i < n; i++) {
          const st = n > 1 ? i === sp : P.st != null && R() < .55;
          let on = R() < P.e ? '' : pick(P.c); if (on && BAB_C[on][0] === 0 && R() < P.cl) on += lang === 'en' || lang === 'zh' ? '3' : R() < .5 ? 'l' : 'r';
          let v = pick(hv || P.v); if (P.r === 's' && !st && R() < (lang === 'en' ? .45 : .3)) v = '@';
          const co = P.cd && R() < P.cd ? pick(P.o) : '';
          S.push({ on, v, co, st, w: wn, i, n, tn: TL ? Math.floor(R() * TL.length) : -1, hi: P.j ? (i === 0 ? acc === 1 : acc === 0 || i < acc) : 0, p: '' });
        }
        wn++;
      }
      if (S.length >= cap) break;
    }
    // pure emoji or symbol interjection (e.g. "😊👋"): utter a brief expressive chibi interjection in the language's own sounds
    if (!S.length && cap > 0 && str.trim()) {
      const n = Math.min(cap, /[\p{Extended_Pictographic}]/u.test(str) ? 2 : 1), hv = P.h ? P.h[R() < .5 ? 0 : 1] : null;
      for (let i = 0; i < n; i++) {
        const on = R() < .35 ? '' : pick(P.c), v = pick(hv || P.v), co = P.cd && R() < P.cd * .5 ? pick(P.o) : '';
        S.push({ on, v, co, st: i === 0, w: 0, i, n, tn: TL ? Math.floor(R() * TL.length) : -1, hi: P.j ? i === 0 : 0, p: '' });
      }
      S[S.length - 1].p = /[?？؟❓]/.test(str) ? 'q' : /[!！❗]/.test(str) ? 'x' : '.';
    }
    if (S.length && !S[S.length - 1].p) S[S.length - 1].p = '.';
    return S;
  },
  // a voice from a body: o = { k seed, sex 'm'|'f', age, role 'k'|'a'|'o', mood, spiral 1..8, stress 0..1, calm 0..1 }
  voice(o) {
    o = o || {};
    const R = RNG(((o.k >>> 0) ^ 0x51ab7e) >>> 0), age = o.age || (o.role === 'k' ? 9 : o.role === 'o' ? 72 : 35), f = o.sex === 'f', M = BAB_MOOD[o.mood] || BAB_MOOD.c;
    let f0, fs;
    if (age < 14) { f0 = 285 + (13 - age) * 9; fs = 1.27 + (13 - age) * .012; }
    else if (age < 18 && !f) { const t = (age - 13) / 5; f0 = 270 - t * 140; fs = 1.24 - t * .2; }   // a boy's voice breaks
    else { f0 = f ? 210 : 118; fs = f ? 1.16 : 1; if (age > 60) { f0 *= f ? .88 : .94; fs *= .98; } }
    f0 *= 1.42 * (.88 + R() * .24) * M[0]; fs *= 1.12 * (.95 + R() * .1);
    let g = M[1] * (.85 + R() * .3), sp = M[2] * (.9 + R() * .2) * (age > 64 ? .88 : age < 10 ? 1.08 : 1);
    let br = .03 + M[4] + (age > 64 ? .05 : 0) + R() * .03, tr = M[5] + (age > 70 ? .012 : 0);
    let ed = clamp(.28 + R() * .25 + M[6], 0, .9); const sq = age < 14 || R() < .35 ? 1 : 0;
    // Diagonal Spiral Dynamics: stress regression (Beige/Purple/Red or stress > 0.4) vs calm elevation (Green/Yellow/Turquoise or calm > 0.5)
    let ur = 0, el = 0, jt = 0;
    if (o.spiral != null || o.vMeme != null || o.stress != null || o.calm != null) {
      const lv = clamp(o.spiral ?? o.vMeme ?? 5, 1, 8), st = clamp(o.stress || 0, 0, 1), cm = clamp(o.calm || 0, 0, 1);
      ur = clamp(Math.max(lv <= 3 ? (4 - lv) * .28 : 0, st > .4 ? (st - .25) * 1.1 : st * .45) + (lv <= 3 && st > .4 ? .22 : 0), 0, 1);
      el = clamp((Math.max(lv >= 6 ? (lv - 5) * .3 : 0, cm > .5 ? (cm - .25) * 1.05 : cm * .4) + (lv >= 6 && cm > .5 ? .2 : 0)) * (1 - ur * .85), 0, 1);
      f0 *= 1 + ur * .16 - el * .07;
      sp *= 1 + ur * .26 - el * .16;
      g *= 1 + ur * .12 + el * .08;
      br = clamp(br + ur * .075 - el * .015, .01, .22);
      tr += ur * .022; jt = ur * .018;
      ed = clamp(ed + ur * .18 - el * .14, .05, .9);
    } else br = clamp(br, .01, .24);
    return { f0: Math.min(540, f0), fs, g, sp, vol: M[3], br, tr, ed, sq, ur, el, jt };
  },
  // the plan as segments: [seconds, pitch at start and end (semitones), F1 F2 F3, voicing, noise, noise centre, noise into the formants]
  segs(S, lang, V) {
    const P = BAB_L[lang] || BAB_L.en, G = [], u = 1 / (P.sp * V.sp), fs = V.fs, last = S.length - 1, g = P.g * V.g / 7;
    const ur = V.ur || 0, el = V.el || 0, TL = BAB_T[lang];
    const f1k = fs * (1 + el * .04), f2k = fs * (1 - el * .065 + ur * .04), f3k = fs * (1 - el * .05 + ur * .035);
    const seg = (d, p0, p1, F, av, an, nf, ah) => G.push([d, p0, p1, F[0] * f1k, F[1] * f2k, F[2] * f3k, av, an, nf * fs, ah]);
    let ph = 0;   // where we are in the phrase (0 … 1), for the declination
    for (let i = 0, k0 = 0; i <= last; i++) {
      const s = S[i]; if (i && S[i - 1].p) k0 = i; let k1 = i; while (k1 < last && !S[k1].p) k1++;
      ph = k1 > k0 ? (i - k0) / (k1 - k0) : 1;
      const F = BAB_V[s.v] || BAB_V.a, end = s.p;
      // the pitch of the syllable: declination across the phrase, stress, tone, pitch accent, the end of the phrase, a chibi bounce
      let p = g * (.6 - ph * .9) + el * 1.1 * Math.sin(Math.PI * ph), q = p - .6;
      if (s.st) { p += g * .45 + ur * 1.1; q += g * .3; }
      if (s.tn >= 0 && TL && TL[s.tn]) { const T = TL[s.tn]; p += T[0] * .8; q = p - T[0] * .8 + T[1] * .8; }
      if (P.j) { const h = s.hi ? g * .5 : -g * .2; p += h; q += h; }
      if (end === 'q') { q += 5 + g * .3; }
      else if (end === '.' || end === 'e') { q -= 2.5 + g * .2 + el * 1.6; }
      else if (end === 'x') { p += 2.5; q += V.sq ? 4 : 1; }
      else if (end === 'c') { q += (P.u ? 2 : .8) - el * .6; }
      if (P.u && end === '.') q += 3;   // a Korean statement often ends a little up
      if (V.sq && s.st && end !== '.') q += 1.2;   // the squeak: stressed syllables glide up a little
      // durations: stressed long, the rest short in stress timing, all even in mora timing; a phrase end is drawn out (more gently when calm)
      let d = u * (P.r === 's' ? (s.st ? 1.45 : .78) : P.r === 'm' ? 1 : s.st ? 1.18 : .95) * (end && end !== 'c' ? 1.35 * (1 + el * .12) : 1);
      // the onset
      const on = s.on, C = on && BAB_C[on[0]];
      if (C) {
        const [kd, vc, col, ld] = C, bld = ld * (1 + ur * .18 - el * .08);
        if (kd === 0 || kd === 5) {   // closure, burst, maybe a puff of breath
          const cl = u * .2 * (1 - ur * .12); seg(cl, p, p, F, vc ? .14 : 0, 0, 1000, 0); d -= cl;
          if (kd === 0) {
            if (col) { seg(u * .05, p, p, F, vc ? .3 : 0, bld * 1.4, col, 0); d -= u * .05; }
            if (!vc && P.a && R2(s, 3) < P.a + ur * .15) { seg(u * .1, p, p, F, 0, 0, 1000, .5 + ur * .12); d -= u * .1; }
          } else { seg(u * .16, p, p, F, vc ? .25 : 0, bld, col, 0); d -= u * .16; }
        } else if (kd === 1) { const t = u * .22; seg(t, p, p, [270, col, 2500], .55, 0, 1000, 0); d -= t; }
        else if (kd === 2) { const t = u * (col ? .26 : .2); seg(t, p, p, F, vc ? .3 : 0, col ? bld : 0, col || 1000, col ? 0 : bld); d -= t; }
        else if (kd === 3) { const t = u * .18; seg(t, p, p, BAB_AP[col], .7, 0, 1000, 0); d -= t; }
        else { const t = u * .07; seg(t, p, p, [400, 1600, 2600], .18, 0, 1000, 0); d -= t; }   // a tap
        if (on.length > 1 && BAB_C[on[1]]) { const t = u * .1; seg(t, p, p, on[1] === 'r' ? [400, 1600, 2600] : BAB_AP[BAB_C[on[1]][2]], on[1] === 'r' ? .2 : .65, 0, 1000, 0); d -= t; }
      }
      // the coda takes its share from the vowel
      const co = s.co && BAB_C[s.co], cd = co ? u * (P.r === 'm' ? .9 : .24) : 0;
      seg(Math.max(.042, d - cd), p, q, F, 1, 0, 1000, V.br);
      if (co) {
        const [kd, vc, col, ld] = co;
        if (kd === 1) seg(cd, q, q, [270, col, 2500], .5, 0, 1000, 0);
        else if (kd === 2) seg(cd, q, q, F, vc ? .25 : 0, col ? ld * .8 : 0, col || 1000, col ? 0 : ld * .6);
        else if (kd === 3) seg(cd, q, q, BAB_AP[col], .6, 0, 1000, 0);
        else if (kd === 4) seg(cd, q, q, [400, 1600, 2600], .2, 0, 1000, 0);
        else seg(cd, q, q, F, 0, 0, 1000, 0);   // an unreleased stop: the voice just stops
      }
      const pw = 1 - ur * .25 + el * .2;
      if (end === 'c') seg(u * .9 * pw, q, q, F, 0, 0, 1000, 0); else if (end && i < last) seg(u * 1.8 * pw, q, q, F, 0, 0, 1000, 0);
    }
    return G;
    function R2(s, k) { return ((s.w * 73 + s.i * 31 + k * 17 + s.v.charCodeAt(0)) % 97) / 97; }
  },
  // the segments as sound: one Float32Array at BAB.sr, its peak at the voice's loudness
  synth(G, V, seed) {
    const sr = BAB.sr; let n = 0; for (const s of G) n += Math.round(s[0] * sr);
    const out = new Float32Array(n + Math.round(sr * .04)); if (!G.length) return out;
    let ms = (seed ^ 0x9e3779b9) >>> 0;
    const B0 = 90 * V.fs, B1 = 110 * V.fs, B2 = 160 * V.fs;
    const kF = 1 - Math.exp(-1 / (sr * .014)), kA = 1 - Math.exp(-1 / (sr * .005)), kP = 1 - Math.exp(-1 / (sr * .03));
    const fMax = sr * .45, ed = V.ed, ed1 = 1 - ed, ed2 = ed * .7, br = V.br, vGain = 1 - br * 3, br6 = br * .6, tr = V.tr, jt = V.jt || 0, f0 = V.f0;
    const r0 = Math.exp(-Math.PI * B0 / sr), c0 = -r0 * r0, r1 = Math.exp(-Math.PI * B1 / sr), c1 = -r1 * r1, r2 = Math.exp(-Math.PI * B2 / sr), c2 = -r2 * r2;
    let [, pit, , c3, c4, c5, c6, c7, c8, c9] = G[0];
    let a0 = 0, b0 = 0, a1 = 0, b1 = 0, a2 = 0, b2 = 0, y0 = 0, y1 = 0, y2 = 0, y3 = 0, y4 = 0, y5 = 0;
    let ny0 = 0, ny1 = 0, ny2 = 0, ny3 = 0, nb0 = 0, na1 = 0, na2 = 0, ph = 0, i = 0, inc = 0;
    for (const s of G) {
      const N = Math.round(s[0] * sr); if (N <= 0) continue;
      const p0 = s[1], dp = (s[2] - p0) / N, s3 = s[3], s4 = s[4], s5 = s[5], s6 = s[6], s7 = s[7], s8 = s[8], s9 = s[9];
      for (let j = 0; j < N; j++, i++) {
        c3 += (s3 - c3) * kF; c4 += (s4 - c4) * kF; c5 += (s5 - c5) * kF;
        c6 += (s6 - c6) * kA; c7 += (s7 - c7) * kA; c8 += (s8 - c8) * kA; c9 += (s9 - c9) * kA;
        if ((i & 31) === 0) {
          const F0 = c3 < 120 ? 120 : c3 > fMax ? fMax : c3; b0 = 2 * r0 * Math.cos(TAU * F0 / sr); a0 = 1 - b0 - c0;
          const F1 = c4 < 120 ? 120 : c4 > fMax ? fMax : c4; b1 = 2 * r1 * Math.cos(TAU * F1 / sr); a1 = 1 - b1 - c1;
          const F2 = c5 < 120 ? 120 : c5 > fMax ? fMax : c5; b2 = 2 * r2 * Math.cos(TAU * F2 / sr); a2 = 1 - b2 - c2;
          const w = TAU * (c8 < 80 ? 80 : c8 > fMax ? fMax : c8) / sr, al = Math.sin(w) / 9, ia = 1 / (1 + al);
          nb0 = al * ia; na1 = -2 * Math.cos(w) * ia; na2 = (1 - al) * ia;
        }
        pit += (p0 + dp * j - pit) * kP;
        if ((i & 7) === 0) {
          const t = i / sr, vib = tr * Math.sin(TAU * 6.3 * t) + .006 * Math.sin(TAU * 5.1 * t) + (jt ? jt * Math.sin(TAU * 14.7 * t) : 0);
          inc = f0 * Math.pow(2, pit / 12) * (1 + vib) / sr;
        }   // the pitch with vibrato and urgent micro-jitter under stress
        ph += inc; if (ph >= 1) ph -= 1;
        ms = (ms + 0x6D2B79F5) | 0; let mt = Math.imul(ms ^ (ms >>> 15), 1 | ms); mt = (mt + Math.imul(mt ^ (mt >>> 7), 61 | mt)) ^ mt;
        const wn = ((mt ^ (mt >>> 14)) >>> 0) / 2147483648 - 1, gl = Math.sin(TAU * ph) * ed1 + (1 - 2 * ph) * ed2;
        let x = c6 * gl * vGain + (c9 + c6 * br6) * wn * .5;
        let v = a0 * x + b0 * y0 + c0 * y1; y1 = y0; y0 = v;
        v = a1 * v + b1 * y2 + c1 * y3; y3 = y2; y2 = v;
        v = a2 * v + b2 * y4 + c2 * y5; y5 = y4; y4 = v;
        const nz = nb0 * (wn - ny1) - na1 * ny2 - na2 * ny3; ny1 = ny0; ny0 = wn; ny3 = ny2; ny2 = nz;
        out[i] = v * .35 + nz * c7 * .7;   // a hiss stays about 10 dB under the vowels
      }
    }
    let pk = 0; for (let k = 0; k < out.length; k++) { const a = Math.abs(out[k]); if (a > pk) pk = a; }
    const sc = pk > 1e-6 ? .9 * Math.min(1.2, V.vol) / pk : 0, fe = Math.round(sr * .006);
    for (let k = 0; k < out.length; k++) out[k] *= sc * Math.min(1, k / fe, (out.length - k) / fe);
    return out;
  },
  // a line into sound: text as shown, the language, the speaker (see voice), the key of the line (its untranslated form)
  line(text, lang, o, key) {
    o = o || {};
    const V = this.voice(o), P = BAB_L[lang] || BAB_L.en, seed = (Math.imul((o.k >>> 0) + 1, 0x9e3779b1) ^ this.hash(key == null ? text : key)) >>> 0;
    const S = this.plan(text, lang, seed, Math.max(2, Math.floor(BAB.max * P.sp * V.sp * .82))), G = this.segs(S, lang, V);
    return { a: this.synth(G, V, seed), sr: BAB.sr, S, G, V };
  },
  hash(s) { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x1000193); return h >>> 0; },
  // ---- in the game ----
  // a person (c: x, y, z) says s (a marked string, shown in their bubble); o = the speaker as voice() wants it; key = the line before translation
  say(c, s, o, key) {
    if (!this.on || typeof Sfx === 'undefined' || !Sfx.ctx || (Sfx.ctx.state !== 'running' && !Sfx.off)) return null;
    const L = Sfx.L, d = L.ok ? Math.hypot(c.x - L.x, (c.y || L.y) - L.y, c.z - L.z) : 0, T = Sfx.ctx.currentTime; if (d > BAB.far) return null;
    const stop = e => { if (Sfx.cut) Sfx.cut(e.src); else try { e.src.stop(); } catch (er) {} };
    const live = this.live; for (let j = live.length - 1; j >= 0; j--) if (live[j].end <= T || live[j].c === c) { if (live[j].c === c) stop(live[j]); live.splice(j, 1); }
    // only the nearest few: a nearer voice cuts the farthest one off, a farther one stays silent
    if (live.length >= BAB.n) {
      let f = null, fd = -1;
      for (const e of live) { const ed = L.ok ? Math.hypot(e.c.x - L.x, e.c.z - L.z) : 0; if (ed > fd) { fd = ed; f = e; } }
      if (fd <= d) return null; stop(f); live.splice(live.indexOf(f), 1);
    }
    const txt = loc(s).replace(/[\p{Extended_Pictographic}‍️]/gu, '').trim(); if (!txt) return null;
    o = o || {}; const ag = c && c.ag, sp = o.spiral ?? o.vMeme ?? (c && (c.spiral ?? c.vMeme)) ?? (ag && (ag.spiral ?? ag.vMeme));
    const st = o.stress ?? (c && c.stress) ?? (ag && ag.stress), cm = o.calm ?? (c && c.calm) ?? (ag && ag.calm);
    const vo = sp != null || st != null || cm != null ? { ...o, spiral: sp, stress: st, calm: cm } : o;
    const b = this.line(txt, I18N.lang, vo, key); let src = null;
    Sfx.from(c, BAB.ref, () => { src = Sfx.buf(b.a, b.sr, BAB.vol); }, 1); if (!src) return null;
    const e = { c, end: T + Sfx.t0 + b.a.length / b.sr, src, d, n: b.S.length }; live.push(e); this.last = e; return e;
  },
  toggle() {
    this.on = this.on ? 0 : 1; store.set('vox', this.on);
    if (!this.on) { for (const e of this.live) { if (typeof Sfx !== 'undefined' && Sfx.cut) Sfx.cut(e.src); else try { e.src.stop(); } catch (er) {} } this.live.length = 0; }
  },
};
