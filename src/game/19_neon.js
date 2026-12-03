// ---------- neon signs: the sign of a venue that lights up after sunset (worlds since GENV.gw NEON_GW) ----------
// A lit sign is the pictogram of its trade drawn in tubes: blocks of MAT.neon in the cells of the 7×7 board (47_venue.js sign). By day a
// tube is dull glass; when the sky gets dark it is struck and shines by its material (GLOW.lum, emit() of 19_glow.js, so the ✨ Glow
// of the player and an HDR screen treat it like every other light).
// Which signs are lit is one rule, Neon.p: a sign is lit because its place trades in the dark and its town is one that lights its
// streets that way.
//   trade    — the share of the evening the venue is open (its opening hours, VENUES.h); a trade whose sign was always lit (VENUES.f:
//              the green cross of a pharmacy, a bar) is lit everywhere;
//   town     — the street furniture of its culture (36_cult.js fur: modern, iron, stone, wood, rustic) says how electric its streets
//              are, a culture may say more itself (neon: Kowloon, Art Deco); a village lights few;
//   district — the leisure quarter and the centre of a planned town light more, the housing quarters fewer (37_urban.js roles).
// What a lit sign does is its program, from the practice of the sign trade (the Neon Museum's collection notes: chasing borders, script
// tubing, outlines; Signs of the Times, "Animated neon": the flasher, the speller, the cascade, the three- and four-channel chaser):
//   steady — most of them;   blink — the whole sign flashes on and off;   chase — three channels, the dark one runs along the tubes;
//   spell  — the rows come on one after another from the top, the whole sign holds, goes dark, and again;
//   fail   — an old tube: steady, with fits of flicker.
// A program is a pure function of the world's clock (Wind.t: the weather's seconds, the same on every device that plays the world,
// counted in whole ticks of 1 / NEON.hz s so that the shader and Neon.lit agree at every tick)
// and of the cell of the tube, so every player sees the same sign in the same state and a reload finds it there. The timings (NEON.t)
// and the level of dusk are choices of this game, not figures from the sources.
// The program rides in the palette: a block '#rrggbb~n' (World.bid) carries n to the shader in the byte the wind of leaves uses
// (Land.wave: the table of that byte every mesher reads, where the kinds of water and the run of lava are too), n = 64 + 32·kind + 8·b + a: a — the row phase (the top row of the sign, mod 8), b — one of four staggers, so
// neighbouring signs neither strike at the same moment nor flash in step. Neon.lit is the program, its GLSL twin is NEON_GLSL.
const NEON_GW = 85;
const NEON = {
  kinds: ['steady', 'blink', 'chase', 'spell', 'fail'],
  // the colours of the trade: neon gas itself (red-orange), argon with mercury (blue), and the phosphor coats over it
  cols: ['#ff3b1f', '#ff4fa3', '#3fa9ff', '#3dff7a', '#ffd23d', '#f4f8ff', '#b06bff', '#3df0e6'],
  fur: { modern: 1, iron: .55, stone: .25, wood: .2, rustic: .08 },   // how electric the streets of a culture are, by its street furniture
  role: { fun: 1.5, core: 1.15, work: .9, res: .7 },                   // the quarters of a planned town
  vil: .35,                                                            // a village
  eve: [18, 24],        // the evening: a venue open to its end trades in the dark all of it
  mix: { blink: .1, chase: .07, spell: .05, fail: .04 },   // the share of each program among the lit signs of an ordinary street (the rest are steady)
  show: 3,              // … and how many times more of the moving ones where the town is at its most electric (p well over 1)
  dusk: .5, spread: .12,   // struck when the sky (Render.day) is darker than dusk ± spread / 2, by the stagger of the sign
  t: { blink: 1.6, on: .625, chase: 4, spell: 2.5, fit: 1.5, flick: 12 },   // s per flash and the share of it lit; steps per second of the chaser and the speller; s per fit of an old tube, its flickers per second
  day: 3600,            // the clock of the programs wraps here (every period above divides it)
  hz: 120,              // … and counts in whole ticks, this many a second: every period above is a whole number of them, so the program
                        // is whole-number arithmetic and the shader agrees with Neon.lit at every tick, not only away from the edges
  dim: .15,             // a flickering tube between its flashes
};
const Neon = {
  on(L) { return (((L && L.opt) || 0).gw | 0) >= NEON_GW; },
  // the share of the evening a venue is open (0..1) by its opening hours [from, to]
  night(h) { const E = NEON.eve; if (!h) return 0; if (h[1] - h[0] >= 24) return 1; return clamp((Math.min(h[1], E[1]) - Math.max(h[0], E[0])) / (E[1] - E[0]), 0, 1); },
  // how electric the streets of a settlement are: A — its grammar (Cult.make / Arch.G: fur, neon), style — its family, kind 0 — a village
  town(A, style, kind) {
    const fur = (A && A.fur) || (typeof PLZ !== 'undefined' && PLZ.FUR[style]) || 'iron';
    return (A && A.neon != null ? A.neon : NEON.fur[fur] != null ? NEON.fur[fur] : NEON.fur.iron) * (kind === 0 ? NEON.vil : 1);
  },
  // how likely the sign of a trade is lit: T — the row of VENUES, town — Neon.town, role — the quarter (or none). May pass 1: a show street
  p(T, town, role) { return T.f ? Math.max(1, town * (NEON.role[role] || 1)) : this.night(T.h) * town * (NEON.role[role] || 1); },
  // the lit sign of a venue, or null for a painted one. o: { seed, town, role, top — the y of the top row of the board }
  sign(T, o) {
    const p = this.p(T, o.town, o.role), sd = o.seed | 0; if (hash2(sd, 911, 5) >= p) return null;
    // the programs: the more electric the street, the more of its signs move; an old tube fails anywhere
    const M = NEON.mix, sh = 1 + (NEON.show - 1) * clamp(p - 1, 0, 1), u = hash2(sd, 912, 5); let kind = 0, a = 0;
    for (const k of ['fail', 'blink', 'chase', 'spell']) { a += M[k] * (k === 'fail' ? 1 : sh); if (u < a) { kind = NEON.kinds.indexOf(k); break; } }
    return { hex: this.col(T, sd), kind, code: this.code(kind, o.top | 0, Math.floor(hash2(sd, 913, 5) * 4)) };
  },
  // the colour of the tubes: the lit colour of the trade if it has one, else one of the trade's colours that stands off its board
  col(T, sd) {
    if (T.f) return T.f; const c = hex2rgb(T.c), d = h => { const q = hex2rgb(h); return Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) + Math.abs(q[2] - c[2]); };
    const ok = NEON.cols.filter(h => d(h) > 200); return ok[Math.floor(hash2(sd, 914, 5) * ok.length)] || NEON.cols[5];
  },
  code(kind, top, b) { return 64 + 32 * kind + 8 * (b & 3) + (top & 7); },
  hex(col, code) { return col + '~' + code; },
  // the clock of the programs: the world's (Wind.t), wrapped, in whole ticks (NEON.hz)
  clock() { const t = typeof Wind !== 'undefined' ? Wind.t || 0 : 0; return Math.floor((((t % NEON.day) + NEON.day) % NEON.day) * NEON.hz); },
  // the periods in ticks: a flash and its lit part, a step of the chaser and of the speller, a fit of an old tube and one flicker
  ticks() { const T = NEON.t, h = NEON.hz; return { P: Math.round(T.blink * h), on: Math.round(T.blink * h * T.on), ch: Math.round(h / T.chase), sp: Math.round(h / T.spell), fit: Math.round(T.fit * h), fl: Math.round(h / T.flick) }; },
  // is a sign with this program struck under a sky of this brightness (Render.day)?
  struck(code, day) { const b = code >= 64 ? (code >> 3) & 3 : 0; return day <= NEON.dusk + NEON.spread * (b / 3 - .5); },
  // The program: how bright the tube in the cell (x, y, z) is at the tick t of the clock under the sky day, 0..1 (the twin of neonLit
  // in NEON_GLSL; whole numbers small enough to be exact in the shader's floats, so the two agree at every tick)
  lit(code, x, y, z, t, day) {
    const p = code >= 64 ? code : 64, a = p & 7, b = (p >> 3) & 3, k = (p >> 5) - 2, K = this.ticks(), md = (v, m) => v - m * Math.floor((v + .5) / m), dv = (v, m) => Math.floor((v + .5) / m);
    if (!this.struck(p, day)) return 0;
    if (k === 1) return md(t + b * K.P / 4, K.P) < K.on - .5 ? 1 : 0;
    if (k === 2) return md(x + y + z - dv(t, K.ch), 3) < 1.5 ? 1 : 0;
    if (k === 3) { const n = md(dv(t, K.sp) + b * 3, 10), r = md(a - y, 8); return n > 8.5 ? 0 : r <= n + .5 ? 1 : 0; }
    if (k === 4) { const F = md(dv(t, K.fit), 60), f = md(dv(t, K.fl), 240); return md(F * F * 3 + F * 5 + b, 17) < 4.5 && md(f * f * 13 + f * 7 + a, 11) < 4.5 ? NEON.dim : 1; }
    return 1;
  },
};
const NEON_GLSL = (() => { const K = Neon.ticks(), f = v => (+v).toFixed(4), n = v => (+v).toFixed(1); return `
uniform float uClock;   // the world's clock for the programs of lights, in whole ticks (19_neon.js)
float nMod(float v, float m) { return v - m*floor((v + .5)/m); }   // whole numbers: half a unit of slack for a GPU whose division is not exact
float nDiv(float v, float m) { return floor((v + .5)/m); }
float neonLit(float p, vec3 q, float t, float day) {
  if (p < 63.5) p = 64.;
  float a = nMod(p, 8.), b = nMod(nDiv(p, 8.), 4.), k = nDiv(p, 32.) - 2.;
  if (day > ${f(NEON.dusk)} + ${f(NEON.spread)}*(b/3. - .5)) return 0.;
  if (k > .5 && k < 1.5) return nMod(t + b*${n(K.P / 4)}, ${n(K.P)}) < ${n(K.on - .5)} ? 1. : 0.;
  if (k > 1.5 && k < 2.5) return nMod(q.x + q.y + q.z - nDiv(t, ${n(K.ch)}), 3.) < 1.5 ? 1. : 0.;
  if (k > 2.5 && k < 3.5) { float n = nMod(nDiv(t, ${n(K.sp)}) + b*3., 10.), r = nMod(a - q.y, 8.); return n > 8.5 ? 0. : r <= n + .5 ? 1. : 0.; }
  if (k > 3.5 && k < 4.5) { float F = nMod(nDiv(t, ${n(K.fit)}), 60.), g = nMod(nDiv(t, ${n(K.fl)}), 240.); return nMod(F*F*3. + F*5. + b, 17.) < 4.5 && nMod(g*g*13. + g*7. + a, 11.) < 4.5 ? ${f(NEON.dim)} : 1.; }
  return 1.;
}
`; })();
