// ---------- the dwellers of the deep: who lives in the endless caves ----------
// A generator, not a simulation (like the night life of 72_night.js): a cell of the caves (Terr.karst, 31_terrkarst_deep.js) gives from the
// seed alone who lives in which hall and which gallery, and where everybody is at a moment is a function of the clock of the world. Nobody
// is dangerous, nothing is saved, nobody is simulated out of sight. Three manners:
//   walk — up and down a route: the middles of the passages (c.ways), through a hall from one passage to another. Bodies in a hall stand
//          clear of the passages (32_land_hall.js), so a walker never has to go round anything. A family goes in single file with a body's
//          length between two, queues up at the end of its route, and the last to come is the first to go back: none walks through another
//   fly  — loops in the vault of a hall, over whatever stands in it, each kind at a height of its own
//   swim — rounds in the widest bay of a lake, one behind another
// A passage belongs to one family, and one between two halls half to each: two families never share a route, so they never meet on it
// What they make of the player (a shift of the own clock of each, of a family in file as a whole, forgotten when it is out of sight):
//   shy — stands still while somebody is near;  flee — hurries on, away;  stone — does not move while it is looked at;
//   curious — comes to look, and keeps an arm's length
const CAVERN = { G: 832, R: 95, sR: 50, sn: 15, by: 24, tell: .4, end: 9 };
const CAVERN_KIND = {
  lantern_snail: { y: 'walk', v: .9, gap: 7, re: 'shy', r: 6 }, crystal_beetle: { y: 'walk', v: 2.4, gap: 8, re: 'shy', r: 5 },
  glow_train: { y: 'walk', v: 4.5, gap: 20, re: '' }, moss_hare: { y: 'hop', v: 6, gap: 5, re: 'flee', r: 14 },
  lamp_strider: { y: 'walk', v: 3, gap: 16, re: 'shy', r: 7 }, pebbling: { y: 'walk', v: 2, gap: 5, re: 'stone', r: 26 },
  ember_moth: { y: 'fly', v: 1, lo: .18, hi: .5, re: 'curious', r: 26 }, air_jelly: { y: 'fly', v: .3, lo: .24, hi: .42, re: '' },
  cave_ray: { y: 'fly', v: .75, lo: .62, hi: .72, re: '' }, star_olm: { y: 'swim', v: 1.2, re: 'shy', r: 5 },
};
// who lives in a hall of a kind: [who, at least, at most]; and in a gallery: [who, at least, at most, weight]
const CAVERN_HALL = {
  crystal: [['crystal_beetle', 3, 5], ['ember_moth', 1, 3]], bones: [['pebbling', 3, 5], ['ember_moth', 2, 4]], garden: [['moss_hare', 3, 5], ['ember_moth', 3, 6], ['lantern_snail', 1, 2]],
  abyss: [['air_jelly', 3, 6], ['cave_ray', 1, 3]], shroom: [['lamp_strider', 1, 2], ['lantern_snail', 2, 3], ['ember_moth', 2, 4]], ice: [['air_jelly', 2, 3], ['pebbling', 2, 3]],
  tiers: [['lantern_snail', 2, 4], ['cave_ray', 1, 1]], lake: [['star_olm', 3, 5], ['cave_ray', 1, 2], ['air_jelly', 0, 2]], paint: [['lamp_strider', 1, 2], ['pebbling', 2, 3]],
  mine: [['glow_train', 1, 2], ['crystal_beetle', 2, 3]], falls: [['moss_hare', 2, 3], ['cave_ray', 1, 2]], stars: [['ember_moth', 4, 7], ['air_jelly', 1, 2], ['lamp_strider', 1, 1]],
};
const CAVERN_WAY = [['glow_train', 1, 1, 3], ['lantern_snail', 1, 3, 3], ['pebbling', 2, 4, 2], ['crystal_beetle', 1, 3, 2], ['moss_hare', 1, 3, 2], ['lamp_strider', 1, 1, 1]];
const CAVERN_UI = { crystal: ['💎', tr('Хрустальный зал', 'Crystal hall')], bones: ['🦴', tr('Зал костей', 'Hall of bones')], garden: ['🌿', tr('Затерянный сад', 'Lost garden')], abyss: ['🕳️', tr('Бездна', 'The abyss')],
  shroom: ['🍄', tr('Грибной лес', 'Mushroom forest')], ice: ['🧊', tr('Ледяной зал', 'Ice hall')], tiers: ['♨️', tr('Каменные чаши', 'Stone basins')], lake: ['🪷', tr('Подземное озеро', 'Underground lake')],
  paint: ['🖐️', tr('Зал рисунков', 'Hall of paintings')], mine: ['⛏️', tr('Старая шахта', 'Old mine')], falls: ['💧', tr('Подземный водопад', 'Underground waterfall')], stars: ['✨', tr('Зал живых звёзд', 'Hall of living stars')] };
const CAVERN_SPARK = { crystal: [150, 220, 255], garden: [190, 255, 120], ice: [170, 220, 255], lake: [120, 255, 220], paint: [255, 190, 110], mine: [255, 210, 120], falls: [120, 235, 255], bones: [255, 235, 150] };

const Cavern = {
  w: null, cells: new Map(), mem: new Map(), seen: new Set(), n: 0, in: 0, name: '', tT: 0, sparks: 0,
  reset(w) { this.w = w; this.cells = new Map(); this.in = 0; this.name = ''; this.tT = 0; this.drop(); },
  drop() { if (this.mem.size) Fauna.list = Fauna.list.filter(c => c.ext !== this); this.mem.clear(); },
  keep(key, id) { return Night.keep.call(this, key, id); },
  // → what lives in a cell: { h, w, m — as told, g — the groups }, null where there are no caves, undefined while the answer is on its way
  cell(gx, gz) {
    const key = ckey(gx, gz); let c = this.cells.get(key); if (c !== undefined) return c;
    const L = this.w, r = L.inf ? Facts.get('deep', gx, gz) : L.T.deepLife(gx, gz); if (r === undefined) return undefined;
    c = r ? { h: r.h, w: r.w, m: r.m, g: this.people(r, L.T.s + 5600, gx, gz) } : null;
    if (this.cells.size > 200) this.cells.clear(); this.cells.set(key, c); return c;
  },
  // the groups of a cell: { id, sp, K, n, hs, h | pts, at (lengths along the route), L, box }
  people(r, s, gx, gz) {
    const out = [], add = (sp, n, hs, o) => { if (n > 0) out.push(Object.assign({ id: 'deep:' + gx + ':' + gz + ':' + out.length, sp, K: CAVERN_KIND[sp], n, hs }, o)); };
    const walk = (pts, from = 0) => { const at = [0]; let L = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < pts.length; i += 3) { if (i) at.push(L += Math.hypot(pts[i] - pts[i - 3], pts[i + 2] - pts[i - 1])); x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 2]); z1 = Math.max(z1, pts[i + 2]); }
      return { pts, at, a0: from + CAVERN.end, L: Math.max(0, L - from - 2 * CAVERN.end), box: [x0, z0, x1, z1] }; };   // (they turn short of the ends: another family may stand beyond)
    const back = w => { const o = []; for (let i = w.length - 3; i >= 0; i -= 3) o.push(w[i], w[i + 1], w[i + 2]); return o; }, taken = new Set(), mid = new Set();
    const file = (sp, n, L) => Math.min(n, 1 + Math.floor(L * .45 / CAVERN_KIND[sp].gap));   // as many as the ends of the route have room for
    // a passage between two halls belongs half to each: the half that begins here
    const len = (w, i) => Math.hypot(w[i] - w[i - 3], w[i + 2] - w[i - 1]), share = w => {
      const e = w.length - 3, o = w.slice(0, 3); if (!r.h.some(k => Math.hypot(w[e] - k.x, w[e + 2] - k.z) < 4)) return w;
      let rest = 0; for (let i = 3; i <= e; i += 3) rest += len(w, i) / 2;
      for (let i = 3; i <= e && rest > 0; i += 3) { const d = len(w, i), f = Math.min(1, rest / (d || 1)); rest -= d; for (let q = 0; q < 3; q++) o.push(lerp(w[i - 3 + q], w[i + q], f)); }
      return o; };
    r.h.forEach((h, i) => {
      // the passages that begin at the middle of the hall, each turned to lead away from it
      const mine = []; r.w.forEach((w, j) => { const e = w.length - 3; if (Math.hypot(w[0] - h.x, w[2] - h.z) < 4) mine.push([j, share(w)]); else if (Math.hypot(w[e] - h.x, w[e + 2] - h.z) < 4) mine.push([j, share(back(w))]); }); const used = new Set();
      const all = CAVERN_HALL[h.k], fam = all.filter(e => /walk|hop/.test(CAVERN_KIND[e[0]].y)); let families = Math.min(fam.length, mine.length); const first = fam[Math.floor(hash2(h.sd, 77, s) * fam.length)];   // (a hall with one passage has one family that walks, any of its kinds)
      all.forEach(([sp, lo, hi], q) => {
        const hs = Math.floor(hash2(h.sd, q, s) * 1e6), n = lo + Math.floor(hash2(hs, 1, 58) * (hi - lo + 1)), K = CAVERN_KIND[sp];
        if (K.y === 'fly') return add(sp, n, hs, { h, box: [h.x - h.r, h.z - h.r, h.x + h.r, h.z + h.r] });
        if (K.y === 'swim') {   // the widest bay between the bridges
          const A = h.a.slice().sort((a, b) => a - b); let g = 0, b = 0; A.forEach((a, j) => { const e = j + 1 < A.length ? A[j + 1] : A[0] + TAU; if (e - a > g) { g = e - a; b = (a + e) / 2; } });
          const d = h.r * .56, x = h.x + Math.cos(b) * d, z = h.z + Math.sin(b) * d, R = Math.min(h.r * .27, d * Math.sin(Math.min(g, Math.PI) / 2) - 7); return R > 2 ? add(sp, n, hs, { h, bay: [x, z, R], box: [x - R, z - R, x + R, z + R] }) : 0; }
        // the first family goes from one passage to another through the hall, a second one has a passage of its own and stops short of the middle
        if (mine.length < fam.length && sp !== first[0]) return;
        const own = mine.filter(m => !used.has(m[0])); if (!own.length) return; const a = Math.floor(hash2(hs, 2, 58) * own.length), b = !mid.has(i) && own.length > families ? (a + 1) % own.length : a; families--;
        for (const k of [own[a][0], own[b][0]]) { taken.add(k); used.add(k); } if (b !== a) mid.add(i); const R = walk(b === a ? own[a][1] : back(own[a][1]).concat(own[b][1].slice(3)), b === a && mine.length > 1 ? h.r * .3 : 0); if (R.L > 8) add(sp, file(sp, n, R.L), hs, R);
      });
    });
    const sum = CAVERN_WAY.reduce((a, e) => a + e[3], 0);
    r.w.forEach((w, i) => { const hs = Math.floor(hash2(gx * 977 + i, gz, s + 7) * 1e6); if (taken.has(i) || hash2(hs, 3, 58) > .42) return; let k = hash2(hs, 4, 58) * sum, e = CAVERN_WAY[0]; for (const f of CAVERN_WAY) { if ((k -= f[3]) < 0) { e = f; break; } } const R = walk(w); if (R.L > 22) add(e[0], file(e[0], e[1] + Math.floor(hash2(hs, 5, 58) * (e[2] - e[1] + 1)), R.L), hs, R); });
    return out;
  },
  // where member i of a group is at moment t → o [x, y (the floor, or the height of a flyer), z, moving]
  at(g, i, t, o) {
    const K = g.K, H = j => hash2(g.hs, i * 8 + j, 59);
    if (g.pts) {
      // out: i starts i gaps behind the first and stops i gaps short of the end; back: the last goes first
      const n = g.n, d = K.gap / K.v, P = 5 + 14 * hash2(g.hs, 9, 59), S = g.L / K.v + (n - 1) * d, T = 2 * (S + P); let u = (t + hash2(g.hs, 8, 59) * T) % T; if (u < 0) u += T;
      const lo = (n - 1 - i) * K.gap, hi = g.L - i * K.gap, s1 = u < S + P ? (u - i * d) * K.v : g.L - (u - S - P - (n - 1 - i) * d) * K.v, go = s1 > lo && s1 < hi, s = g.a0 + clamp(s1, lo, hi), A = g.at; let j = 1; while (j < A.length - 1 && A[j] < s) j++;
      const f = clamp((s - A[j - 1]) / (A[j] - A[j - 1] || 1), 0, 1), q = j * 3, p = g.pts, dx = p[q] - p[q - 3], dz = p[q + 2] - p[q - 1], l = Math.hypot(dx, dz) || 1, e = (H(0) - .5) * 2.4;
      o[0] = lerp(p[q - 3], p[q], f) - dz / l * e; o[1] = lerp(p[q - 2], p[q + 1], f); o[2] = lerp(p[q - 1], p[q + 2], f) + dx / l * e; o[3] = go ? 1 : 0; return o;
    }
    // swimmers and flyers of a kind go round at one pace, each at its own share of the round
    const h = g.h, own = (i + .3 * H(1)) / g.n * TAU + hash2(g.hs, 7, 59) * TAU;
    if (g.bay) { const b = g.bay, w = b[2] * (.8 + .2 * H(2)), a = t * K.v / b[2] + own; o[0] = b[0] + Math.cos(a) * w; o[2] = b[1] + Math.sin(a) * w; o[1] = h.y - 2.5 + .3 * Math.sin(t * .4 + i); o[3] = 1; return o; }
const R = h.r * .62 * (.86 + .14 * Math.sin(t * .11 * K.v + i * 2.4)), a = t * K.v * .16 * (hash2(g.hs, 6, 59) < .5 ? 1 : -1) + own; o[0] = h.x + R * Math.cos(a); o[2] = h.z + R * Math.sin(a); o[1] = h.y + h.H * lerp(K.lo, K.hi, .5 + .5 * Math.sin(t * K.v * .3 + i * 2.4)); o[3] = 1; return o;
  },
  // what a member makes of the player: how its own clock runs (1 — as the world's), or how far it is drawn to them (m.pull)
  mind(m, g, p, o, dt) {
    const K = g.K; if (!K.re) return 1; const dx = p.x - o[0], dz = p.z - o[2], d = Math.hypot(dx, dz, p.y - o[1]);
    if (K.re === 'curious') { m.pull = (m.pull || 0) + ((d < K.r ? .8 * (1 - d / K.r) : 0) - (m.pull || 0)) * Math.min(1, dt * .8); return 1; }
    if (d > K.r) return 1;
    if (K.re === 'stone') { const c = Walk.cam, e = c && c.eye, f = c && c.f; if (!f) return d < 9 ? 0 : 1; const x = o[0] - e[0], y = o[1] + 1 - e[1], z = o[2] - e[2]; return (x * f[0] + y * f[1] + z * f[2]) / (Math.hypot(x, y, z) || 1) > .72 ? 0 : 1.6; }
    if (K.re === 'flee') return 2.4; return 0;
  },
  // is the player (e) under the ground here, and what is the place called
  look(e, near) {
    const w = this.w; if (w.readyAt && !w.readyAt(e.x, e.z, e.x, e.z)) return; const h = Night.probe(e.x, e.z).h; this.under = e.y < h - 5; this.in = this.under ? 1 : 0; this.name = '';
    for (const c of near) { for (const m of c.m) if (Math.hypot(m[0] - e.x, m[1] - e.y, m[2] - e.z) < 60) this.in = 1;
      if (this.under) for (const k of c.h) if (Math.hypot(k.x - e.x, k.z - e.z) < k.R && e.y > k.y - 30 && e.y < k.y + k.H + 4) this.name = CAVERN_UI[k.k].join(' ');
      if (this.under && !this.name) for (const v of c.w) for (let i = 0; i < v.length && !this.name; i += 3) if (Math.abs(v[i] - e.x) < 9 && Math.abs(v[i + 2] - e.z) < 9 && Math.abs(v[i + 1] - e.y) < 12) this.name = RELIEF_UI.cave.join(' '); }
  },
  label() { return this.under ? this.name : ''; },
  // motes of light over a hall: they gather round whoever comes
  motes(h, e, p, t) {
    const d = Math.hypot(h.x - e.x, h.z - e.z); if (d > h.R + CAVERN.sR) return; const c = CAVERN_SPARK[h.k] || [140, 255, 210], n = CAVERN.sn;
    for (let i = 0; i < n; i++) { const H = j => hash2(h.sd, i * 8 + j, 60), a = t * (.05 + .07 * H(0)) + H(1) * TAU, R = h.r * (.25 + .6 * H(2)); let x = h.x + R * Math.cos(a) + 1.5 * Math.sin(t * .7 + i), y = h.y + 3 + h.H * .4 * (.5 + .5 * Math.sin(t * .11 + H(3) * TAU)), z = h.z + R * Math.sin(a * (H(4) < .5 ? 1 : -1)) + 1.5 * Math.cos(t * .6 + i);
      const q = Math.hypot(x - p.x, y - p.y - 5, z - p.z), k = q < 30 ? .6 * (1 - q / 30) : 0; x += (p.x - x) * k; z += (p.z - z) * k; y += (p.y + 6 - y) * k;
      const f = .55 + .45 * Math.sin(t * 1.7 + i * 2.1); Mote.dot(x, y, z, .14 + .1 * f, c[0] * (.5 + .5 * f) | 0, c[1] * (.5 + .5 * f) | 0, c[2] * (.5 + .5 * f) | 0, MAT.glow); this.sparks++; }
  },
  update(dt, p, on) {
    if (!this.w || !(this.w.T.gw >= DEEP_GW)) return; if (!on) { this.drop(); this.in = 0; this.name = ''; this.under = 0; return; }
    const G = CAVERN.G, R = CAVERN.R, e = Sim.eye(p), t = Night.clock(), o = [0, 0, 0, 0], near = []; Facts.begin(); this.sparks = 0;
    for (let gz = Math.floor((e.z - R) / G); gz <= Math.floor((e.z + R) / G); gz++) for (let gx = Math.floor((e.x - R) / G); gx <= Math.floor((e.x + R) / G); gx++) { const c = this.cell(gx, gz); if (c) near.push(c); }
    this.tT -= dt; if (this.tT <= 0) { this.tT = CAVERN.tell; this.look(e, near); }
    if (!this.in) { if (this.mem.size) this.drop(); this.n = 0; return; }
    this.seen.clear(); this.n = 0;
    for (const c of near) {
      for (const h of c.h) this.motes(h, e, p, t);
      for (const g of c.g) {
        const b = g.box; if (Math.hypot(Math.max(b[0] - e.x, 0, e.x - b[2]), Math.max(b[1] - e.z, 0, e.z - b[3])) > R) { g.lag = 0; continue; }
        let pace = 1, near1 = 0; for (let i = 0; i < g.n; i++) {
          const key = g.id + ':' + i, had = this.mem.get(key); this.at(g, i, t + (g.pts ? g.lag || 0 : had && had.lag || 0), o); if (Math.hypot(o[0] - e.x, o[2] - e.z) > R || !Fauna.loaded(o[0], o[2])) continue;
          const m = this.keep(key, g.sp); if (!m) return; const sp = this.mind(m, g, p, o, dt); if (g.pts) { if (Math.abs(sp - 1) > Math.abs(pace - 1)) pace = sp; if (g.pace === 0) o[3] = 0; } else if (sp !== 1) { m.lag = (m.lag || 0) + (sp - 1) * dt; this.at(g, i, t + m.lag, o); if (!sp) o[3] = 0; }
          this.put(m, g, o, p, t, dt, i); this.n++; near1++;
        }
        if (g.pts) { g.pace = pace; g.lag = near1 ? (g.lag || 0) + (pace - 1) * dt : 0; }
      }
    }
    if (this.mem.size > this.seen.size) for (const [k, c] of this.mem) if (!this.seen.has(k)) { this.mem.delete(k); const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); }
  },
  // onto the floor as it was made (a tread, a bridge), or over what stands in the way of a flyer
  put(m, g, o, p, t, dt, i) {
    let y = o[1]; const w = this.w, X = Math.floor(o[0]), Z = Math.floor(o[2]);
    if (g.pts) { const f = Ground.drop(o[0], o[2], y + 5, 14); if (f != null) y = f; m.fy = m.new || m.fy == null ? y : m.fy + (y - m.fy) * Math.min(1, dt * 9); y = m.fy; if (g.K.y === 'hop' && o[3]) y += Math.abs(Math.sin(t * 5.2 + i)) * 1.3; }
    else if (g.K.y === 'fly') { let k = 0; while (k < 16 && w.solid(X, Math.floor(y) + k, Z)) k++; const up = k < 16 ? k + (k ? 1.5 : 0) : 0; m.up = m.new ? up : (m.up || 0) + (up - (m.up || 0)) * Math.min(1, dt * 2.5); y += m.up;
      if (m.pull > .01) { const a = t * .9 + i * 2.4; o[0] = lerp(o[0], p.x + Math.cos(a) * 7, m.pull); o[2] = lerp(o[2], p.z + Math.sin(a) * 7, m.pull); y = lerp(y, p.y + 7 + Math.sin(a * 1.7), m.pull); } }
    Night.place.call(this, m, o[0], y, o[2], dt, o[3]); m.at = t; m.inst.act = m.gait;
  },
};
