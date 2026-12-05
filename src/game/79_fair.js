// ---------- fairs and holidays ----------
// The world keeps a calendar: four holidays of the year of the seasons (79_ice.js: ICE.Y game days) for every town, and a town day of its
// own for each town. On such a day the square of the town (79_fest.js: the ring of pitches P.fs.fair round its heart) gets its fair: market
// stalls with their vendors from morning to evening, strings of flags and lights between them, and the crowd: the residents come by their
// own plans (the rows 'fair' and 'fw' of FOLK_DO). On the evenings of the winter and midsummer holidays and of the town day there are
// fireworks over the square, and the residents stand round it to watch. Like the rest of town life it is a pure function of the world,
// the town and the day, nothing is stored; the stalls and the strings come and go only where nobody looks, the shells of the fireworks
// follow the world clock (every device sees the same show), their sparks are the flying cubes of 78_crash.js in glowing colours.
// The look follows the culture of the town: red lanterns in the lands of the East, fanous lanterns in the lands of the desert, flags elsewhere.
const FAIR = { open: [10, 21], up: [9.4, 21.4], deco: [7, 23.2], fw: [22, 22.45], shell: 1.1, H: 120, R: 320, sparks: 44 };
const FAIR_DAYS = [
  { id: 'winter', yd: 0, e: '❄️', n: tr('Зимний праздник', 'Winter festival'), fw: 1, goods: ['#e43b44', '#f4f4f0'] },
  { id: 'spring', yd: 12, e: '🌷', n: tr('Весенняя ярмарка', 'Spring fair'), goods: ['#f77bba', '#63c74d'] },
  { id: 'summer', yd: 24, e: '☀️', n: tr('Праздник середины лета', 'Midsummer festival'), fw: 1, goods: ['#fee761', '#3fa7f5'] },
  { id: 'harvest', yd: 34, e: '🎃', n: tr('Праздник урожая', 'Harvest fair'), goods: ['#f77622', '#c8783a'] },
];
const FAIR_TOWN = { id: 'town', e: '🎉', n: tr('День города', 'Town day'), fw: 1, goods: ['#feae34', '#e43b44'] };
const FAIR_SPARK = ['#ff4a3a', '#ffd84a', '#5aa8ff', '#6ae87a', '#ff7af0', '#fff4e0', '#ffa040'];
(() => {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('fair', '🎡', tr('гуляет по ярмарке', 'is at the fair'), { at: 'fair', per: 1, h: [10, 20.6], d: [.4, .9], kid: 1.6, t: 'soc', pri: 5 });
  A('fw', '🎆', tr('смотрит фейерверк', 'is watching the fireworks'), { at: 'fw', per: 1, h: [21.5, 22.6], d: [.45, .55], kid: 1.6, t: 'soc', pri: 6, late: 1 });
})();

const Fair = {
  o: null, dc: null, s: null, fwI: null, pend: [], cheer: 0,
  reset() { this.o = this.dc = this.s = null; this.fwI = null; this.pend = []; },
  // ---- 1. the calendar: the day of the year of the seasons (0 the coldest), the holiday of a town on day D (null: an ordinary day) ----
  yd(D) { const Y = typeof ICE !== 'undefined' ? ICE.Y : 48, s0 = typeof ICE !== 'undefined' ? ICE.s0 : .74; return Math.floor((((D / Y + s0) % 1) + 1) % 1 * Y + 1e-6) % Y; },
  // the town day: a day of the year of its own, three days or more from every holiday
  tday(s) {
    const Y = typeof ICE !== 'undefined' ? ICE.Y : 48; let d = Math.floor(hash2(s.gx, s.gz, 9001) * Y);
    for (let k = 0; k < Y && FAIR_DAYS.some(q => Math.min((d - q.yd + Y) % Y, (q.yd - d + Y) % Y) < 3); k++) d = (d + 1) % Y;
    return d;
  },
  day(s, D) { if (!s) return null; const d = this.yd(D); return FAIR_DAYS.find(q => q.yd === d) || (this.tday(s) === d ? FAIR_TOWN : null); },
  // ---- 2. the residents: in front of a stall, or round the square for the fireworks (from Fest.spot) ----
  spot(P, ag, at, D) {
    const q = this.day(P.s, D), fs = Fest.site(P); if (!q || !fs || fs.fair.length < 3) return null; const h = ag.hh.home;
    if (Math.hypot(fs.cx - h.x, fs.cz - h.z) > P.s.R * 2.2) return null;
    const nv = P.nav, walk = (x, z) => { if (!nv) return true; const q = (Math.floor(z - P.oz) >> 1) * nv.W + (Math.floor(x - P.ox) >> 1); return q >= 0 && q < nv.c.length && nv.c[q] > 0; };
    if (at === 'fair') {
      // in front of the counter (the room there is kept free by the generator of the pitches, 79_fest.js)
      const k = fs.fair[Math.floor(hash2(ag.i, D, 4301) * fs.fair.length) % fs.fair.length], n = ((ag.i * 5 + D) % 3 + 3) % 3, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), sx = Math.cos(k.yaw), sz = -Math.sin(k.yaw), d = 4.8 + n * 1.4, o = (hash2(ag.i, D, 4303) - .5) * 6;
      return { x: k.x + fx * d + sx * o, z: k.z + fz * d + sz * o, nm: q.e + ' ' + loc(q.n), hr: [FAIR.open[0] + .1, FAIR.open[1]], fy: k.yaw + Math.PI, fair: k };
    }
    if (at === 'fw' && q.fw) {
      // round the heart of the square, between the fountain and the stalls, on ground a person can stand on, looking at where the shells go up
      for (let t = 0; t < 8; t++) {
        const a = hash2(ag.i, D + t * 101, 4307) * TAU, r = fs.cr * (.45 + hash2(ag.i, D + t * 101, 4309) * .45), x = fs.cx + Math.sin(a) * r, z = fs.cz + Math.cos(a) * r;
        if (walk(x, z)) return { x, z, nm: '🎆 ' + tr('фейерверк', 'the fireworks'), hr: [FAIR.fw[0] - .25, FAIR.fw[1] + .05], fy: Math.atan2(fs.cx - x, fs.cz - z), fw: 1 };
      }
    }
    return null;
  },
  // the strings between neighbouring stalls (round the square by angle): [x0, z0, x1, z1]
  strings(fs) {
    if (fs.str) return fs.str; const L = fs.fair.slice().sort((a, b) => Math.atan2(a.x - fs.cx, a.z - fs.cz) - Math.atan2(b.x - fs.cx, b.z - fs.cz)), out = [];
    for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if (a === b) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 8 && d < 48) out.push([a.x, a.z, b.x, b.z]); }
    return fs.str = out;
  },
  // ---- 3. the moment, near the player (from Fest.tick) ----
  tick(dt, p, P, D, h, y, out) {
    const fs = Fest.site(P), q = this.day(P.s, D); if (P.s !== this.s) { this.s = P.s; this.o = this.dc = null; }
    if (!fs || fs.fair.length < 3) return;
    const cam = Walk.cam, R = fs.cr + 50, hid = !cam || !cam.boxVisible || !cam.boxVisible(fs.cx - R, y, fs.cz - R, fs.cx + R, y + 14, fs.cz + R);
    const st = !!q && h >= FAIR.up[0] && h < FAIR.up[1], dc = !!q && h >= FAIR.deco[0] && h < FAIR.deco[1];
    if (st !== !!this.o && hid) this.o = st ? this.stalls(P, fs, q, D, y) : null;
    if (dc !== !!this.dc && hid) this.dc = dc ? this.deco(P, fs, y) : null;
    if (this.o) { for (const u of this.o.u) out.push(u); for (const v of this.o.v) { v.inst.arms = (Math.floor(Life.T * HOUR_S / 3 + v.ph) % 4) === 0 ? 1 : 0; v.gait = 0; } }
    if (this.dc) for (const u of this.dc) out.push(u);
    if (q && q.fw) this.fire(dt, p, P, fs, h, y);
  },
  stalls(P, fs, q, D, y) {
    const u = [], v = [];
    for (const k of fs.fair) {
      const c = Fest.prop('market_stall', k.x, y, k.z, k.yaw); if (!c) continue; c.fair = k;
      const sl = c.inst.slots; sl[1][0] = q.goods[k.i % 2]; sl[3][0] = q.goods[(k.i + 1) % 2]; if (sl[4]) sl[4][0] = q.goods[k.i % 2]; instColors(c.inst); u.push(c);
      const seed = (P.s.seed ^ Math.imul(k.i + 31, 0x2545f491)) >>> 0, w = Fest.person(seed, 1 + (k.i % 3), q.goods[k.i % 2], '#3a3a40', q.goods[(k.i + 1) % 2]);
      w.fair = k; w.yaw = k.yaw; w.x = k.x - Math.sin(k.yaw) * 2; w.z = k.z - Math.cos(k.yaw) * 2; w.y = y; v.push(w); u.push(w);
    }
    return { u, v, D };
  },
  // flags by day and lights at night between the stalls, at the height of their roofs; lanterns in the East and in the desert lands
  deco(P, fs, y) {
    const s = P.s, fam = s.style || '', cu = s.cu || '', east = fam === 'asian', desert = fam === 'adobe' || /medina|persian|yemen/.test(cu), out = [];
    for (const [x0, z0, x1, z1] of this.strings(fs)) {
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, yaw = Math.atan2(-uz, ux);
      if (east || desert) { for (let t = 5; t < L - 4; t += 5) { const c = Fest.prop(east ? 'red_lantern' : 'fanous', x0 + ux * t, y + 8, z0 + uz * t, 0); if (c) { c.fair = 1; out.push(c); } } continue; }
      const n = Math.max(1, Math.floor((L - 8) / 14)), o = (L - n * 14) / 2;
      for (let k = 0; k < n; k++) {
        const t = o + 7 + k * 14, x = x0 + ux * t, z = z0 + uz * t;
        const b = Fest.prop('bunting', x, y + 9.4, z, yaw); if (b) { b.fair = 1; out.push(b); }
        const g = Fest.prop('garland', x, y + 8.6, z, yaw); if (g) { g.fair = 1; out.push(g); }
      }
    }
    return out;
  },
  // ---- 4. the fireworks: a shell every FAIR.shell seconds of the world clock while the show is on; it whistles up and bursts ----
  fire(dt, p, P, fs, h, y) {
    const now = Life.T * HOUR_S, on = h >= FAIR.fw[0] && h < FAIR.fw[1] && Math.hypot(fs.cx - p.x, fs.cz - p.z) < FAIR.R;
    const i = Math.floor(now / FAIR.shell);
    if (on && this.fwI !== null && i > this.fwI && i - this.fwI < 4) {
      const w = Walk.w, ids = w._fw || (w._fw = FAIR_SPARK.map(c => w.bid(MAT.glow, c))), H = (k, a) => hash2(i, k, (P.s.seed & 0xffff) + a);
      const x0 = fs.cx + (H(1, 1) - .5) * 10, z0 = fs.cz + (H(2, 1) - .5) * 10, ht = FAIR.H * (.75 + H(3, 1) * .5), g = 20, vy = Math.sqrt(4 * g * ht), ta = vy / (2 * g);
      Crash.dust(x0 - .5, y + 1, z0 - .5, ids[5], 0, vy, 0, ta, .6, g);
      Sfx.from([x0, y + 2, z0], 60, () => Sfx.tone(700, 2200, ta * .9, 'sine', .025));
      this.pend.push({ t: now + ta, x: x0, y: y + 1 + ht, z: z0, k: Math.floor(H(4, 1) * 3), c: ids[Math.floor(H(5, 1) * 5)], c2: ids[Math.floor(H(6, 1) * 7)] });
      this.cheer = 1.2;
    }
    this.fwI = on ? i : null;
    if (this.pend.length) {
      const L = []; for (const b of this.pend) if (b.t <= now) this.burst(b); else L.push(b); this.pend = L;
    }
    // the crowd at the square raise their arms while the sky is lit
    if ((this.cheer -= dt) > 0 && typeof Folk !== 'undefined' && Folk.act) for (const c of Folk.act.values()) if (c.aid === 'fw' && !c.away) c.inst.arms = (c.ph | 0) % 3 ? 15 : 10;
  },
  burst(b) {
    const n = FAIR.sparks, v = 22;
    for (let j = 0; j < n; j++) {
      let dx, dy, dz;
      if (b.k === 1) { const a = j / n * TAU; dx = Math.cos(a); dy = Math.sin(a) * .35; dz = Math.sin(a); }   // a ring
      else { const u = Sim.rnd(b.x | 0, b.z | 0, j, 1) * 2 - 1, a = Sim.rnd(b.x | 0, b.z | 0, j, 2) * TAU, r = Math.sqrt(1 - u * u); dx = r * Math.cos(a); dy = u; dz = r * Math.sin(a); }   // a ball
      const willow = b.k === 2, s = willow ? v * .7 : v * (.85 + Sim.rnd(b.x | 0, b.z | 0, j, 3) * .3);
      Crash.dust(b.x - .5, b.y - .5, b.z - .5, j % 4 ? b.c : b.c2, dx * s, dy * s + 3, dz * s, willow ? 2.6 : 1.7, 1.5, willow ? 9 : 5);
    }
    Sfx.from([b.x, b.y, b.z], 160, () => { Sfx.noise(.4, .5, 420); Sfx.tone(120, 40, .35, 'sine', .3); for (let k = 0; k < 6; k++) Sfx.tone(2400 + k * 300, 1800, .04, 'square', .02, .25 + k * .09); });
  },
  tap(c) {
    const w = Walk.w, s = w && Settle.at(w.T, c.x, c.z), q = s && this.day(s, Folk.dayN()); if (!q) return null;
    Sfx.play('hi', c); return toast(q.e + ' ' + loc(q.n) + ' · ' + tr('ярмарка до {0}:00', 'the fair is on until {0}:00', FAIR.open[1]) + (q.fw ? ' · 🎆 ' + tr('фейерверк в 22:00', 'fireworks at 22:00') : ''), 2600);
  },
};
