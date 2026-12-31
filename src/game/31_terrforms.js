// ---------- landforms: table lands cut by canyons, rifts, sinkholes, volcanoes and caves ----------
// Each landform is a small rule over the height function of Terr (see Terr.nat), so every scale of the world gets it for free: the exact
// voxels, the far cubes, the minimap. Noise fields give what runs on for kilometres (plateaus and the canyons that cut them); what has a place
// and a size (a rift, a sinkhole, a volcano) comes from a sparse grid, one roll of the dice per cell; caves are lists of spheres strung on a
// wandering line (flat-floored, tall enough to walk), found per cell from the slopes around, and carved by Land.gen (the only landform that is not a height).
// Around the home nothing of this appears by itself: the "Relief" option of a new world puts the chosen landforms in sight of the house.
// What a landform tells the rest of the generator about a point (set by Terr.form, read after Terr.nat / Terr.at):
//   lf — the ground: 0 as usual, 1 red rock of the table lands, 2 basalt, 3 ash, 4 a lava flow; lq — how far down the flow the point is
//   (0..1; the lava reaches as far as the volcano is awake, see Volc.reach), vq — that volcano, cl — the level of a crater lake.
//   lq = 2 is lava that never runs: the black stone a flow froze into where it met water (dl, dw — how deep inside that fan the point is and
//   the level of the water there). Water and lava find their way down the land by one rule, see "liquids that run downhill" below.
const RELIEF = ['canyon', 'cave', 'volcano', 'rift', 'sink'];
const RELIEF_UI = { canyon: ['🏜️', tr('каньон', 'canyon')], cave: ['🦇', tr('пещеры', 'caves')], volcano: ['🌋', tr('вулкан', 'volcano')], rift: ['⚡', tr('разлом', 'rift')], sink: ['🕳️', tr('провал', 'sinkhole')] };
const FORM_G = 1200, CAVE_G = 192, CAVE_R = 230;
const CRAG_GW = 155;   // worlds with crags: lone mountains on calm plains, slabs of tilted rock standing out of the ground (31_terrcrag.js)
// the profile of a volcano from its axis (0) to its foot (1): a broad body that steepens towards the top
const vcone = rr => .5 * Math.pow(1 - rr, 1.3) + .5 * (Math.exp(-3.4 * rr) - .03337) / .96663;
Object.assign(Terr.prototype, {
  // before the road to town is laid out: nothing is forced yet, so the road and the settlements see the land as the seed made it
  formInit(rel) {
    this.rel = Array.isArray(rel) ? rel.filter(k => RELIEF.includes(k)) : [];
    this.fc = new Map(); this.fl0 = null; this.cvc = new Map(); this.crc = null; this.hp = null; this.hfm = []; this.hcv = 0;
    this.lf = 0; this.lq = 0; this.vq = null; this.cl = 0; this.dry = 0; this.vo = 0; this.snk = 0;
  },
  // The landforms of the "Relief" option, in sight of the house. They are placed once the road to town is known and keep clear of it:
  // a volcano behind the garden on the side away from the home mountain (an island when the sea lies there), a sinkhole in the forest
  // across the road, a rift beyond it, a table land with its canyon further on.
  formHome() {
    const R = this.rel; if (!R.length) return;
    const v = k => hash2(this.s, k, 1977), hx = this.lx / 2, ms = this.ms, k = this.link, D = this.isl ? this.iw + 330 : 0;
    const off = (x, m) => k && Math.abs(x - k.x) < m ? k.x + (x >= k.x ? m : -m) : x;   // step aside from the road to town
    if (R.includes('volcano')) this.hfm.push(this.mkVolc(Math.round(hx - ms * (390 + v(1) * 80 + D)), Math.round(this.lz + 530 + v(2) * 80 + D), 1, v(3), 1));
    if (R.includes('sink')) {
      // on dry land when there is some near: the first of a few spots whose whole knoll stands above the water
      const r = 30 + v(4) * 12, x0 = Math.round(off(this.fx, r + 150)), z0 = Math.round(Math.min(this.fz, -230) - D);
      const dry = (x, z) => {
        for (let i = 0; i < 5; i++) {
          const px = x + [0, 2, -2, 0, 0][i] * r, pz = z + [0, 0, 0, 2, -2][i] * r, h = this.natC(px, pz);
          if (h < this.wl + 2 || this.cl || this.flatAt(px, pz) > 0) return false;
        }
        return true;
      };
      let x = x0, z = z0;
      find: for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) { const cx = Math.round(off(x0 + (i & 1 ? -1 : 1) * ((i + 1) >> 1) * 85, r + 150)), cz = z0 - j * 70; if (dry(cx, cz)) { x = cx; z = cz; break find; } }
      this.hfm.push({ t: 1, x, z, R: r, kind: 0, sd: (v(5) * 1e6) | 0, home: 1 });
    }
    if (R.includes('rift')) { const a = (v(6) - .5) * .7; this.hfm.push({ t: 2, x: Math.round(hx - ms * 420), z: Math.round(-640 - v(7) * 80 - D), ax: Math.cos(a), az: Math.sin(a), L: 360 + v(8) * 80, up: 8 + v(9) * 8, hot: R.includes('volcano') || v(10) < .5 ? 1 : 0, sd: (v(11) * 1e6) | 0, home: 1 }); }
    if (R.includes('canyon')) { const x = Math.round(hx + ms * (560 + v(12) * 120)), z = Math.round(-1050 - v(13) * 120 - D); this.hp = { x, z, r: 640, o: .5 - fbm(x / 1500, z / 1500, this.s + 112, 3) }; }
    this.hcv = R.includes('cave') ? 1 : 0;
    for (const f of this.hfm) f.lp = null;   // flows traced while the other landforms were being placed
    this.fc.clear(); this.fl0 = null; this.cvc.clear(); this.crc = null;
  },
  mkVolc(x, z, act, r, home) {
    const sd = (hash2(x, z, this.s + 131) * 1e6) | 0, h = i => hash2(sd, i, 7);
    const vtype = Math.floor(h(6) * 3); // 0: stratovolcano, 1: caldera, 2: shield volcano
    let R = home ? 400 + r * 40 : 430 + r * 130, H = home ? 235 + h(1) * 30 : 225 + h(1) * 60, rc = 34 + h(2) * 14;
    if (vtype === 1) { // Caldera: collapsed crater (deeply breached on active cones so lava spills through the canyon)
      R = Math.round(R * 1.05); rc = Math.round(rc * (act ? 1.55 : 2.0)); H = Math.round(H * .94);
    } else if (vtype === 2) { // Shield volcano: broad basalt dome with sustained flank slope
      R = Math.round(R * 1.08); H = Math.round(H * .92); rc = Math.round(rc * 1.25);
    }
    const a0 = home ? Math.atan2(this.lz / 2 - z, this.lx / 2 - x) + (h(3) - .5) * 1.2 : h(3) * TAU, n = act ? 2 + Math.floor(h(4) * 3) : 0, fl = [];
    for (let i = 0; i < n; i++) fl.push({ a: a0 + (i ? (i * TAU / n) + (h(10 + i) - .5) * .9 : 0), len: R * (i ? .45 + h(20 + i) * .5 : .8 + h(20) * .25), w: 3 + h(30 + i) * 2.5 });
    const rim = LG + 6 + H * vcone(rc / R);
    return { t: 0, x, z, R, H, rc, act, a0, fl, sd, rim, lv: Math.round(rim - (vtype === 1 && !act ? 26 : 15)), h0: Math.floor(h(5) * 24), home: home ? 1 : 0, y: Math.round(rim), vtype };
  },
  // the nature of a place asked aside (Terr.biome keeps the climate of the point in hand in this.b, this._c: they stay as they were)
  biomeOf(x, z) { const b = this.b, sw = this.sw, ds = this.ds, c = this._c, c0 = c[0], c1 = c[1], c2 = c[2], c3 = c[3], c4 = c[4], r = this.biome(x, z); this.b = b; this.sw = sw; this.ds = ds; c[0] = c0; c[1] = c1; c[2] = c2; c[3] = c3; c[4] = c4; return r; },
  // Rock standing free at (x, z) by the nature of the place (or null: jungle, swamp and mushroom land keep their ground):
  //  · dry lands (desert, savanna): a field of hoodoos — spires of soft rock under caps of hard rock, or a fin — a thin wall with an arch;
  //  · the cold: erratic boulders the ice carried here and left on the plain;
  //  · the temperate lands: a tor — a pile of rounded blocks of granite, or a few erratics.
  // t 3: stones S = [x, z, radius, height, …], k — 0 hoodoos, 1 a tor, 2 erratics; t 4: a fin along (ax, az), L long, th thick, H high.
  mkRocks(x, z, r, sd) {
    const bi = this.biomeOf(x, z), R = i => hash2(sd, i, 11), dry = bi === 2 || bi === 6; if (bi === 3 || bi === 7 || bi === 8) return null;
    if (dry && r >= .62) { const an = R(1) * Math.PI, L = 70 + R(2) * 50; return { t: 4, x, z, ax: Math.cos(an), az: Math.sin(an), L, th: 9 + R(3) * 4, H: 44 + R(4) * 26, R: L / 2 + 8, sd, red: 1 }; }
    const k = dry ? 0 : bi === 1 || r >= .5 ? 2 : 1, n = k === 0 ? 6 + Math.floor(R(1) * 8) : k === 1 ? 4 + Math.floor(R(1) * 4) : 2 + Math.floor(R(1) * 4), FR = k === 0 ? 55 + R(2) * 45 : k === 1 ? 22 : 90 + R(2) * 60, S = [];
    for (let i = 0, tr = 0; i < n && tr < 60; tr++) { const a = R(20 + tr * 3) * TAU, d = Math.sqrt(R(21 + tr * 3)) * FR, sx = Math.round(x + Math.cos(a) * d), sz = Math.round(z + Math.sin(a) * d), u = R(22 + tr * 3);
      const sr = k === 0 ? 4 + u * 2.6 : k === 1 ? 6 + u * 5 : 5 + u * 4.5, sh = k === 0 ? 26 + R(200 + tr) * 32 : k === 1 ? sr * (1.1 + R(200 + tr) * .9) * (1 - .5 * d / FR) : sr * (1.1 + R(200 + tr) * .5);
      let ok = 1; for (let j = 0; j < S.length && ok; j += 4) if (Math.hypot(S[j] - sx, S[j + 1] - sz) < (k === 1 ? (S[j + 2] + sr) * .55 : (S[j + 2] + sr) * 1.5 + 6)) ok = 0;   // the blocks of a tor lean on each other, other stones stand apart
      if (ok) { S.push(sx, sz, sr, sh); i++; } }
    return { t: 3, k, x, z, R: FR + 12, S, sd, red: dry ? 1 : 0 };
  },
  // What is cut out of the rock forms that reach into a rectangle, as caves for Land.gen (a cave: { n: spheres, its box }):
  //  · a hoodoo: upright hollows around the spire from the ground up to the cap (c.cy: the top of each), so the cap of hard rock overhangs a thinner neck
  //    (the core is never cut through: the cap stands on rock);
  //    Land.gen cuts these exactly (c.rock: no roughness of the wall), so no cell of rock is left in the air;
  //  · a fin: a window through the wall at the ground, under a lintel of rock — an arch a person walks through.
  rockCaves(x0, z0, x1, z1, out) {
    const G = FORM_G;
    for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (const f of this.forms(gx, gz)) {
      if (f.t < 3 || f.t > 4 || (f.t === 3 && f.k) || f.x + f.R < x0 || f.x - f.R > x1 || f.z + f.R < z0 || f.z - f.R > z1) continue;
      const key = 'r' + f.x + ',' + f.z; let c = this.cvc.get(key);
      if (c === undefined) { const q = this.q; this.q = 0; c = this.rockCave(f); this.q = q; this.cvc.set(key, c); }
      if (c && c.x1 >= x0 && c.x0 <= x1 && c.z1 >= z0 && c.z0 <= z1 && !out.includes(c)) out.push(c);
    }
    return out;
  },
  rockCave(f) {
    const c = { n: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, wet: 0, hot: 0, ex: f.x, ey: 0, ez: f.z, sd: f.sd, rock: 1, cy: [] }, R = i => hash2(f.sd, i, 13);
    const put = (x, y, z, r) => { c.n.push(x, y, z, r); if (x - r < c.x0) c.x0 = x - r; if (x + r > c.x1) c.x1 = x + r; if (z - r < c.z0) c.z0 = z - r; if (z + r > c.z1) c.z1 = z + r; };
    // the ground beside a stone: the lowest of the points around it (another stone may stand at one of them)
    const foot = (x, z, d) => { let g = 1e9; for (let i = 0; i < 6; i++) { const h = this.at(x + Math.cos(i * TAU / 6) * d, z + Math.sin(i * TAU / 6) * d); if (this.flat > 0 || this.pool) return -1; if (h < g) g = h; } return g; };
    if (f.t === 4) {
      // the window stands where the ground is level on both sides of the wall (the first of a few places along it): its floor is the ground
      for (let t = 0; t < 5; t++) { const u0 = (R(1 + t) - .5) * f.L * .45, px = f.x + f.ax * u0, pz = f.z + f.az * u0, top = this.at(px, pz); if (!this.rk || this.flat > 0) continue;
        const d = f.th * .5 + 4, ga = this.at(px - f.az * d, pz + f.ax * d), oa = this.flat > 0 || this.pool || this.rk, gb = this.at(px + f.az * d, pz - f.ax * d); if (oa || this.flat > 0 || this.pool || this.rk || Math.abs(ga - gb) > 2) continue;
        const g = Math.max(ga, gb); let r = Math.min((top - g) * .42, 12 + R(9) * 7);
        // rock over the whole window: the wall is lower towards its ends, so a window too wide for its place is made smaller
        for (let k = 0; k < 4 && r >= 8; k++) { let ok = 1; for (const e of [-1.57, -.85, .85, 1.57]) if (this.at(px + f.ax * e * r, pz + f.az * e * r) < g + r * (Math.abs(e) > 1 ? .5 : 1.2) + 5) ok = 0; if (ok) break; r *= .8; }
        if (r < 8) continue;
        put(px, g + r * .55, pz, r); for (const sg of [-1, 1]) { const r2 = r * .72; put(px + f.ax * sg * r * .85, g + r2 * .55, pz + f.az * sg * r * .85, r2); }
        c.ey = g; return c; }
      return null;
    }
    const S = f.S;
    for (let j = 0; j < S.length; j += 4) { const sx = S[j], sz = S[j + 1], sr = S[j + 2], top = this.at(sx, sz); if (!this.rk || this.flat > 0) continue;
      const g = foot(sx, sz, sr * 1.9); if (g < 0 || top - g < 18) continue;
      // two or three storeys of upright hollows around the spire, each storey with its own depth of cut: in every layer what is left
      // is the spire less a few discs that stand outside it, so every cell left is joined to the core or stands on the ground
      const cap = 5 + R(j + 5) * 3, y1 = top - cap, ns = top - g > 36 ? 3 : 2, rd = sr * 1.15, a0 = R(j * 7) * TAU; let y = g;
      for (let k = 0; k < ns; k++) { const yn = k === ns - 1 ? y1 : Math.round(y + (y1 - y) / (ns - k) * (.75 + .5 * R(j * 7 + k + 1))), rs = sr * (.5 + .16 * R(j * 13 + k));
        for (let i = 0; i < 8; i++) if (R(j * 31 + k * 9 + i) > .12) { put(sx + Math.cos(a0 + i * TAU / 8) * rd, y, sz + Math.sin(a0 + i * TAU / 8) * rd, rs); c.cy[c.n.length / 4 - 1] = yn; }   // (a hollow left out: a rib up the spire)
        y = yn; }
    }
    return c.n.length ? c : null;
  },
  // the landforms that reach into a cell of the sparse grid (its own and those of the cells around), cached
  forms(gx, gz) {
    const c = this.fl0; if (c && c.gx === gx && c.gz === gz) return c.a;
    const key = (gx + 32768) * 65536 + (gz + 32768); let a = this.fc.get(key);
    if (!a) {
      a = []; const G = FORM_G, x0 = gx * G, z0 = gz * G, hx = this.lx / 2, hz = this.lz / 2;
      const add = (f, r) => { if (f.x + r >= x0 && f.x - r < x0 + G && f.z + r >= z0 && f.z - r < z0 + G) a.push(f); };
      for (const f of this.hfm) add(f, f.t === 0 ? f.R : f.t === 1 ? f.R * 2.7 : f.L + 300);
      for (let j = gz - 1; j <= gz + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
        const h = k => hash2(i, j, this.s + 120 + k), x = Math.round((i + .2 + h(1) * .6) * G), z = Math.round((j + .2 + h(2) * .6) * G), d = Math.hypot(x - hx, z - hz);
        if (h(0) < .035) { const k = this.link; if (d > 1700 && Math.abs(z + 20) > 900 && !(k && Math.abs(x - k.x) < 900 && z < k.z0 + 900 && z > k.z1 - 900)) add(this.mkVolc(x, z, h(3) < .62 ? 1 : 0, h(4), 0), 570); continue; }   // a volcano has the cell to itself
        if (this.gw >= CRAG_GW) { const f = this.crag(i, j); if (f) { add(f, f.R + CRAG.WOOD); continue; } }   // and so has a crag
        if (h(5) < .26) { const kind = h(6) < .6 ? 0 : 1, R = kind ? 150 + h(7) * 130 : 26 + h(7) * 30; if (d > 1050 + R) add({ t: 1, x, z, R, kind, sd: (h(8) * 1e6) | 0 }, R + 12); }
        if (h(9) < .2) { const an = h(10) * Math.PI, L = 330 + h(11) * 200, x2 = Math.round((i + .25 + h(12) * .5) * G), z2 = Math.round((j + .25 + h(13) * .5) * G); if (Math.hypot(x2 - hx, z2 - hz) > 1050 + L) add({ t: 2, x: x2, z: z2, ax: Math.cos(an), az: Math.sin(an), L, up: 6 + h(14) * 12, hot: h(15) < .3 ? 1 : 0, sd: (h(16) * 1e6) | 0 }, L + 260); }
        if (h(20) < .55) { const x3 = Math.round((i + .2 + h(21) * .6) * G), z3 = Math.round((j + .2 + h(22) * .6) * G); if (Math.hypot(x3 - hx, z3 - hz) > 1200) { const f = this.mkRocks(x3, z3, h(23), (h(24) * 1e6) | 0); if (f) add(f, f.R + 12); } }
      }
      if (this.fc.size > 600) this.fc.clear(); this.fc.set(key, a);
    }
    this.fl0 = { gx, gz, a }; return a;
  },
  // Terr.nat hook: the height with the landforms on it. m — "mountainness" so far (the result goes to this.fm), wl — the water level here
  form(x, z, h, m, wl) {
    this.lf = 0; this.lq = 0; this.vq = null; this.cl = 0; this.dry = 0; this.fm = m; this.fk = 0; this.vo = 0; this.snk = 0; this.dl = 0; this.sf = 0; this.so = null; this.cr = ''; this.bare = 0;
    const s = this.s, hx = this.lx / 2, dh = Math.hypot(x - hx, z - this.lz / 2); if (dh < 180 || this.q >= 1024) return h;   // q >= 1024: the map of continents (73_minimap_big.js), where a landform is less than a texel
    // the endless street and the road to town keep their own level: the landforms stop short of them
    let mk = sstep(110, 330, Math.abs(z + 20)); const k = this.link;
    if (this.igf >= 0) return h; mk *= sstep(-.012, .002, this.gco);   // nothing out in the open sea, and the islands have their own shapes (31_terrgeo.js)
    if (k && z < k.z0 + 260 && z > k.z1 - 260) mk *= sstep(90, 300, Math.abs(x - k.x));
    if (mk <= 0) return h;
    const far = sstep(1000, 1600, dh), H = this.hp;
    // ---- table lands: the land rises in two steps to a level top, and winding canyons cut it down to a river ----
    let pl = far > 0 ? sstep(.62, .68, this._c[4]) * far : 0, hb = 0;   // _c[4]: a slow noise kept with the climate (Terr.cnode)
    if (H) { hb = this.bump(x, z, H.x, H.z, H.r); if (hb > 0) pl = Math.max(pl, sstep(0, .3, hb)); }
    if (pl > 0) {
      const e = pl * mk + (vnoise(x / 60, z / 60, s + 114) - .5) * .1 * sstep(0, .2, pl), top = 58 + 50 * vnoise(x / 900, z / 900, s + 113);
      const st = e < .5 ? .45 * sstep(.08, .17, e) : .45 + .55 * sstep(.5, .59, e);
      if (st > 0) {
        let t = h + top * st - (h - LG - 6) * .7 * sstep(.08, .3, e), wall = (e > .08 && e < .17) || (e > .5 && e < .59);
        const n = fbm(x / 1500, z / 1500, s + 112, 3, this.oc(1500, 3, 2.03)) + (hb > 0 ? H.o * sstep(0, .5, hb) : 0), kk = Math.abs(n - .5) * 2 / .085 + (vnoise(x / 24, z / 24, s + 116) - .5) * .12;
        const cf = sstep(.04, .14, e);
        if (kk < 1 && cf > 0) {   // across the canyon: the river, a bank, a wall, a bench half way up, the upper wall
          const p = kk < .2 ? 0 : kk < .3 ? .001 : kk < .43 ? .5 * sstep(.3, .43, kk) : kk < .62 ? .5 : .5 + .5 * sstep(.62, .78, kk);
          const fl = kk < .2 ? wl - 1.5 - 5 * (1 - kk * kk * 25) : wl + 2;
          t = lerp(t, fl + (t - fl) * p, cf); wall = (kk > .3 && kk < .43) || (kk > .62 && kk < .78) || wall;
        } else if (st > .9) {   // slot canyons: narrow, with a dry floor part of the way down
          const c2 = Math.abs(fbm(x / 420, z / 420, s + 115, 2, this.oc(420, 2, 2.03)) - .5) * 2 / .05;
          if (c2 < 1) { t -= 30 * (1 - sstep(.45, 1, c2)); if (c2 > .45) wall = true; }
        }
        h = t; this.lf = 1; if (wall) this.fk = 1; m = Math.max(m, st * .45);
      }
    }
    const a = this.forms(Math.floor(x / FORM_G), Math.floor(z / FORM_G));
    for (let i = 0; i < a.length; i++) {
      const f = a[i], dx = x - f.x, dz = z - f.z;
      if (f.t === 0) {   // ---- a volcano: a cone that steepens towards the top, a crater with a lava lake (or water in a sleeping one), lava flows down the flanks ----
        const d0 = Math.hypot(dx, dz);
        if (f.lp && !this._nf && d0 < f.R + 40) for (const F of f.lp) if (F.dr) {   // where a flow met water: a fan of black stone
          const pd = Math.hypot(x - F.dx, z - F.dz) + (vnoise(x / 5, z / 5, f.sd + 9) - .5) * 3; if (pd < F.dr) { const k = 1 - pd * pd / (F.dr * F.dr); if (k > this.dl) { this.dl = k; this.dw = F.wl; this.vq = f; } }
        }
        if (d0 >= f.R) continue; this.vo = 1;
        const an = Math.atan2(dz, dx), ca = dx / (d0 || 1), sa = dz / (d0 || 1), d = d0 + (vnoise(ca * 2.4 + 9, sa * 2.4 + 9, f.sd) - .5) * 14 * sstep(0, 60, d0), rr = Math.min(1, d / f.R);
        let cone = f.H * vcone(rr);
        cone *= 1 - .13 * vnoise(ca * 5 + rr * 2 + 9, sa * 5 - rr * 2 + 9, f.sd + 3) * sstep(.14, .3, rr);   // gullies
        cone += (ridged(x / 90, z / 90, s + 121, 2, this.oc(90, 2, 2.1)) - .4) * 12 * (1 - rr) * sstep(.1, .2, rr);
        let t = LG + 6 + cone * mk; const da = Math.abs(((an - f.a0) % TAU + TAU + Math.PI) % TAU - Math.PI);
        if (d < f.rc) {   // the crater: a bowl below the rim (the rim is lower at the notch the main flow leaves through; breached calderas cut deeper)
          const notch = f.vtype === 1 && f.act ? (da < .55 ? 18 * (1 - da / .55) : 0) : (da < .5 ? 9 * (1 - da * 2) : 0);
          const bowl = f.rim - notch - 38 * Math.pow(1 - (d / f.rc) * (d / f.rc), .7);
          let t = bowl;
          if (f.vtype === 1 && !f.act && d < f.rc * .38) { // Caldera resurgent dome in the center of a sleeping crater lake
            const dome = f.lv - 10 + 24 * Math.pow(1 - (d / (f.rc * .38)), 2);
            if (dome > t) t = dome;
          }
          if (bowl < f.lv) { if (f.act) { t = Math.max(t, f.lv); this.lf = 4; this.lq = .001; } else { t = Math.max(t, bowl); this.cl = f.lv; this.lf = 2; } }
          else { this.lf = 2; }
          h = t; m = 1; this.vq = f; this.fk = 0; continue;
        }
        if (t > h) {
          h += (t - h) * sstep(0, .12, 1 - rr); m = Math.max(m, sstep(0, .5, 1 - rr)); this.fk = 0;
          if (f.act) this.lf = rr < .5 || hash2(x, z, 23) < (.82 - rr) / .32 ? (rr < .34 || hash2(x >> 1, z >> 1, 29) < .5 ? 2 : 3) : this.lf;
          else if (rr < .2) this.lf = 2;
        } else if (rr < .9) m = Math.max(m, sstep(0, .5, 1 - rr));
        // lava flows: each lies in the bed its own weight found down the flank (see Terr.flow), between levees of basalt
        const lp = this._nf ? null : f.lp;
        if (lp) for (let j = 0; j < lp.length; j++) {
          const F = lp[j], q = f.fl[j];
          if (this.flowAt(F, x, z) < 0) continue;
          const t01 = Math.min(1, this._fs / F.L), lat = this._fd, w = q.w * (1 + 2.5 * sstep(.8, 1, t01)) * (1 - sstep(.96, 1, t01));
          if (lat < w) { h -= 2.6 * (1 - (lat / w) * (lat / w)); this.lf = 4; this.lq = Math.max(.02, t01); this.vq = f; }
          else if (lat < w + 2.5) { h += 1; this.lf = 2; }
        }
      } else if (f.t === 1) {   // ---- a sinkhole: a shaft with sheer walls and water at the bottom; the wide kind is a bowl of terraces around a round lake ----
        const B = f.home ? f.R * 2.7 : f.R + 12; if (dx > B || dx < -B || dz > B || dz < -B) continue;
        const d = Math.hypot(dx, dz) + (vnoise(x / 17, z / 17, f.sd) - .5) * f.R * .16, t = d / f.R;
        if (f.home && h < wl + 28) { h += (wl + 28 - h) * sstep(2.6, 1.2, t) * mk; m = Math.max(m, .3 * sstep(2.2, 1.3, t)); }   // the one by the house stands in a rocky knoll: a deep shaft even on low ground
        if (t >= 1) continue; const k2 = sstep(wl + 4, wl + 11, h) * mk; if (k2 <= 0) continue;
        this.snk = 1;   // inside a sinkhole (the hint line names it)
        if (f.kind) { const p = t < .34 ? 0 : t < .5 ? .3 * sstep(.4, .46, t) : t < .72 ? .3 + .33 * sstep(.6, .66, t) : .63 + .37 * sstep(.82, .9, t), fl = wl - 2 - 5 * sstep(.34, .1, t); h = lerp(h, fl + (h - fl) * p, k2); if ((t > .4 && t < .46) || (t > .6 && t < .66) || (t > .82 && t < .9)) this.fk = 1; }
        else { const lg = vnoise(x / 23, z / 23, f.sd + 1) > .5, fl = wl - 4 - 5 * (1 - t * t); h = lerp(h, t < .8 ? fl : t < .9 && lg ? wl + 1.5 : fl + (h - fl) * (t < .9 ? .0 : .55), k2); this.fk = 1; }
      } else if (f.t === 2) {   // ---- a rift: one side of the land has risen along a fault, and the fault itself gapes as a deep narrow crack ----
        const u = dx * f.ax + dz * f.az, au = Math.abs(u) / f.L; if (au >= 1) continue;
        let v = dz * f.ax - dx * f.az; if (v > 300 || v < -70) continue;
        v -= (vnoise(u / 170, 3.3, f.sd) - .5) * 90;
        if (f.home && h < wl + 9) h += (wl + 9 - h) * (1 - au * au) * (1 - sstep(40, 110, Math.abs(v))) * mk;   // the one by the house crosses low ground on a rise of dry land
        const tp = (1 - au * au) * mk * sstep(wl + 2, wl + 7, h); if (tp <= 0) continue;
        if (v > 0) h += f.up * (1 - sstep(0, 240, v)) * Math.sqrt(tp);
        const w = (8 + 12 * vnoise(u / 70, 1.1, f.sd + 1)) * Math.sqrt(tp), av = Math.abs(v); if (av >= w) continue;
        const tj = av / w + (vnoise(x / 9, z / 9, f.sd + 2) - .5) * .22, fl = 14 + 10 * vnoise(u / 120, 9.9, f.sd + 3);
        if (fl < h) { h = fl + (h - fl) * (tj < .58 ? 0 : tj < .8 ? .4 : 1) * 1; this.fk = 1; this.dry = 1; if (f.hot && tj < .3) { this.lf = 4; this.lq = .001; } else if (tj < .58) this.lf = 2; }
      } else if (f.t > 4) { m = Math.max(m, this.fm); this.fm = m; h = this.cragUp(f, x, z, h, mk, wl); m = this.fm; }   // ---- a crag (31_terrcrag.js) ----
      else {   // ---- rock standing free: stones on gentle dry ground, each a rule of height; what is cut out of them (the neck of a hoodoo
        // under its cap, the window of an arch) is a carved volume (Terr.rockCave), so the far view shows them whole ----
        const B = f.R + 12; if (dx > B || dx < -B || dz > B || dz < -B) continue;
        const kk = mk * sstep(.3, .2, m) * sstep(wl + 2, wl + 5, h); if (kk <= 0) continue;
        let up = 0;
        if (f.t === 4) {   // a fin: a thin wall of rock, highest in the middle
          const u = dx * f.ax + dz * f.az, au = Math.abs(u) * 2 / f.L; if (au >= 1) continue;
          const v = dz * f.ax - dx * f.az, th = f.th * (.55 + .45 * Math.sqrt(1 - au * au)) * (.85 + .3 * vnoise(u / 9, 2.2, f.sd));
          if (Math.abs(v) < th / 2) up = f.H * (1 - au * au * au * au) * (.82 + .36 * vnoise(u / 16, 5.5, f.sd + 1));
        } else { const S = f.S;
          for (let j = 0; j < S.length; j += 4) { const sx = x - S[j], sz = z - S[j + 1], sr = S[j + 2]; if (sx > sr * 1.2 || sx < -sr * 1.2 || sz > sr * 1.2 || sz < -sr * 1.2) continue;
            const t = Math.hypot(sx, sz) / (sr * (.88 + .24 * vnoise(x / 5, z / 5, f.sd + j))); if (t >= 1) continue;
            const q = f.k ? Math.sqrt(1 - t * t * t * t) : 1 - .08 * t * t;   // a boulder is round, a hoodoo a column under a cap that is nearly flat
            if (S[j + 3] * q > up) up = S[j + 3] * q; }
        }
        if (up > 0) { h += up * kk; this.fk = 1; this.sf = 1; if (f.red) this.lf = 1; }   // sf: a stone standing free is here
      }
    }
    this.fm = m; return h;
  },
  // ---- liquids that run downhill: one rule for water and for lava ----
  // A liquid is traced once from its source down the fall line of the land and remembered as a line of samples [x, z, level, way run];
  // the height function then lays its bed along that line, so the exact voxels, the far cubes and every player of a shared world see
  // the same stream. What differs between liquids is how they move: step — the length of a sample; inert — how much the liquid keeps its
  // heading; rise — the bump it flows over by piling up; far — how far it looks for a way out of a hollow (steps of ×2.5), cut — the rise it
  // cuts through on that way; len — how far it runs.
  // Water is thin: short steps, almost no inertia, never uphill, so it finds every fold of a slope and runs until it meets other water
  // or a hollow that holds it. Lava is thick: long steps, heavy inertia, it overtops small bumps and stops after its length.
  // end: 'water' (it ran into a lake, a river, the sea), 'sink' (a hollow with no way out), 'block' (o.stop said so), 'edge', 'len'.
  flow(x, z, o) {
    const q0 = this.q, w0 = WL, n0 = this._nf, st = o.step, P = [], lim = o.lim; this.q = 0; if (o.lava) this._nf = 1;
    let dx = o.dx, dz = o.dz, lv = this.nat(x, z), s = 0, end = 'len', wl = 0, lr = lv, nr = 4, run = 0, cx = 0, cz = 0;   // lr, nr: the level and the sample of the last real descent
    if (o.pre) for (let i = 0; i < o.pre.length; i += 2) P.push(o.pre[i], o.pre[i + 1], lv, 0);   // the way from the source to the point the trace starts at
    P.push(x, z, lv, 0); nr = P.length;
    while (s < o.len) {
      let bx = cx, bz = cz, bs = 0;
      if (run > 0) run--;   // on its way through a rise to the lower ground it found
      else {
        // down the slope of the land under it, bent by its own inertia (on gentle ground a heavy liquid keeps its heading)
        const e = st * .75, gx = (this.nat(x + e, z) - this.nat(x - e, z)) / (2 * e), gz = (this.nat(x, z + e) - this.nat(x, z - e)) / (2 * e), gl = Math.hypot(gx, gz) || 1e-9, gk = Math.min(1, gl / .12) / gl;
        bx = dx * o.inert - gx * gk; bz = dz * o.inert - gz * gk; bs = Math.hypot(bx, bz) || 1; bx /= bs; bz /= bs; bs = 0;
        const idle = P.length - nr >= 32;   // eight steps without getting lower: it is going round a hollow
        if (idle || (o.ban && o.ban(x + bx * st, z + bz * st)) || this.nat(x + bx * st, z + bz * st) > lv + o.rise) {
          // No way on: the hollow fills and the liquid leaves over the lowest way out. It looks around for lower ground, further and
          // further (never through a rise taller than o.cut), and cuts straight through to it.
          bs = 1e9;
          for (let r = idle ? st * 2.5 : st, k = idle ? 1 : 0; k < o.far && bs > 1e8; k++, r *= 2.5) for (let i = 0, n = k > 2 ? 24 : 12; i < n; i++) {
            const a = (i + k * .5) * TAU / n, ux = Math.cos(a), uz = Math.sin(a), tw = k ? 0 : ux * dx + uz * dz; if (tw < -.2) continue;
            const px = x + ux * r, pz = z + uz * r; if (o.ban && o.ban(px, pz)) continue;
            const hh = this.nat(px, pz); if (hh > lv + (k ? -.4 - r * .02 : o.rise)) continue;
            const sc = hh - o.inert * tw; if (sc >= bs) continue;
            let ok = true; for (let t = st * 2; t < r && ok; t += st * 2) if (this.nat(x + ux * t, z + uz * t) > lv + o.cut || (o.ban && o.ban(x + ux * t, z + uz * t))) ok = false;
            if (ok) { bs = sc; bx = ux; bz = uz; run = Math.round(r / st) - 1; }
          }
          cx = bx; cz = bz;
        }
      }
      if (bs > 1e8) { if (P.length > nr) { P.length = nr; x = P[nr - 4]; z = P[nr - 3]; s = P[nr - 1]; } end = 'sink'; break; }   // no way out: it stays at the lowest point it reached
      const nx = x + bx * st, nz = z + bz * st;
      if (lim && (nx < lim[0] || nz < lim[1] || nx > lim[2] || nz > lim[3])) { end = 'edge'; break; }
      const hn = this.nat(nx, nz); wl = this.wl;
      if (o.stop && o.stop(nx, nz, hn)) { end = 'block'; break; }
      x = nx; z = nz; s += st;
      if (wl > 0 && hn < wl + .5) { P.push(x, z, wl, s); end = 'water'; dx = bx; dz = bz; break; }
      if (hn < lv) lv = hn; P.push(x, z, lv, s);
      if (lv < lr - .25) { lr = lv; nr = P.length; }
      dx = dx * o.turn + bx; dz = dz * o.turn + bz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    }
    // (o.hold) The pond at a dry end lies where the ground holds it: a stream that was stopped on a steep slope
    // (by a way, by something levelled) had its pond there all the same, a bowl of water with a wall of stone up to 40 cells high on
    // the downhill side. The end goes back up the stream to the last place where the land just outside the rim of the pond stands no lower than
    // FLOW_HOLD cells under its water (the land as the ways leave it, Terr.wayG); a stream with no such place has no dry end and so
    // does not run (its callers ask for a least length).
    if (o.hold && end !== 'water') {
      let n = P.length / 4;
      for (; n > 0; n--) { const e = (n - 1) * 4, L = Math.floor(P[e + 2]); let ok = true; for (let a = 0; a < 16 && ok; a++) { const px = P[e] + Math.cos(a * TAU / 16) * 10, pz = P[e + 1] + Math.sin(a * TAU / 16) * 10, hn = this.nat(px, pz); if (Math.min(hn, this.wayG(px, pz, hn)) < L - FLOW_HOLD) ok = false; } if (ok) break; }
      if (n * 4 < P.length) { P.length = n * 4; end = 'hold'; if (n) { x = P[n * 4 - 4]; z = P[n * 4 - 3]; s = P[n * 4 - 1]; } }
    }
    // the samples by 16-cell squares, so that a point finds the few that may reach it
    const n = P.length / 4, pad = o.pad, F = { P: new Float32Array(P), n, end, wl, L: Math.max(s, st), g: new Map(), x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, ex: x, ez: z, ax: dx, az: dz };
    for (let i = 0; i < n; i++) {
      const px = P[i * 4], pz = P[i * 4 + 1]; F.x0 = Math.min(F.x0, px - pad); F.x1 = Math.max(F.x1, px + pad); F.z0 = Math.min(F.z0, pz - pad); F.z1 = Math.max(F.z1, pz + pad);
      for (let bz = Math.floor(pz - pad) >> 4; bz <= Math.floor(pz + pad) >> 4; bz++) for (let bx = Math.floor(px - pad) >> 4; bx <= Math.floor(px + pad) >> 4; bx++) {
        const key = (bx + 32768) * 65536 + (bz + 32768), b = F.g.get(key); if (b) b.push(i); else F.g.set(key, [i]);
      }
    }
    this.q = q0; WL = w0; this._nf = n0; return F;
  },
  // the sample of a flow nearest to a point, or -1 when the flow is not near; this._fd — the distance to its line, this._fs — the way run there,
  // this._fm — the highest level the liquid has within 5 cells (its banks must stand that high)
  flowAt(F, x, z) {
    if (x < F.x0 || x > F.x1 || z < F.z0 || z > F.z1) return -1;
    const b = F.g.get(((Math.floor(x) >> 4) + 32768) * 65536 + ((Math.floor(z) >> 4) + 32768)); if (!b) return -1;
    const P = F.P; let bi = -1, bd = 1e9, fm = -1;
    for (let k = 0; k < b.length; k++) { const i = b[k] * 4, ex = x - P[i], ez = z - P[i + 1], d = ex * ex + ez * ez; if (d < bd) { bd = d; bi = b[k]; } if (d < 30 && P[i + 2] > fm) fm = P[i + 2]; }
    let fs = P[bi * 4 + 3];
    for (let i = Math.max(0, bi - 1); i < bi + 1 && i < F.n - 1; i++) {   // the two segments that meet at the sample
      const a = i * 4, ux = P[a + 4] - P[a], uz = P[a + 5] - P[a + 1], t = clamp(((x - P[a]) * ux + (z - P[a + 1]) * uz) / (ux * ux + uz * uz), 0, 1), ex = x - P[a] - ux * t, ez = z - P[a + 1] - uz * t, d = ex * ex + ez * ez;
      if (d <= bd) { bd = d; fs = P[a + 3] + (P[a + 7] - P[a + 3]) * t; }
    }
    this._fd = Math.sqrt(bd); this._fs = fs; this._fm = fm; return bi;
  },
  // Terr.nat calls this first: the lava flows of an awake volcano are traced before the first point of its cone is asked for
  lavaReady(x, z) {
    if (this.q >= 1024) return;
    const a = this.forms(Math.floor(x / FORM_G), Math.floor(z / FORM_G));
    if (a._lr) return;
    let all = 1;
    for (let i = 0; i < a.length; i++) {
      const f = a[i];
      if (f.t === 0 && f.act && !f.lp) {
        if (Math.abs(x - f.x) < f.R + 40 && Math.abs(z - f.z) < f.R + 40) this.lavaPlan(f); else all = 0;
      }
    }
    if (all) a._lr = 1;
  },
  lavaPlan(f) {
    f.lp = [];
    for (const q of f.fl) {
      const ca = Math.cos(q.a), sa = Math.sin(q.a), r0 = f.rc + 9, pre = [];   // the rim is ragged: the trace starts clear of it, a straight spout joins it to the lake
      for (let r = f.rc - 7; r < r0 - 1; r += 4) pre.push(f.x + ca * r, f.z + sa * r);
      const F = this.flow(f.x + ca * r0, f.z + sa * r0, { lava: 1, pre, step: 4, len: q.len, inert: .9, rise: 1.5, turn: 1, far: 3, cut: 4, dx: ca, dz: sa, pad: q.w * 3.5 + 6, stop: (x, z) => Math.hypot(x - f.x, z - f.z) > f.R - 5 });
      // lava that reached water froze there: a fan of black stone around its toe (and steam while it runs, see Volc)
      if (F.end === 'water') { F.dr = 8 + q.w * 1.6; F.dx = F.ex + F.ax * 4; F.dz = F.ez + F.az * 4; }
      f.lp.push(F);
    }
  },
  // Collects district-scoped lava bed flow samples [x, z, lv, w] for active volcanoes overlapping [x0, z0, x1, z1]
  lavaDist(x0, z0, x1, z1) {
    return this.withProbe(0, 1, () => {
      const out = [], seen = new Set(), M = 600, pad = 40;
      const checkVolc = f => {
        if (!f || f.t !== 0 || !f.act) return;
        const id = f.x + ':' + f.z; if (seen.has(id)) return; seen.add(id);
        if (f.x + f.R + pad < x0 || f.x - f.R - pad > x1 || f.z + f.R + pad < z0 || f.z - f.R - pad > z1) return;
        if (!f.lp) this.lavaPlan(f);
        for (let k = 0; k < f.lp.length; k++) {
          const F = f.lp[k], P = F.P, w = f.fl[k] ? f.fl[k].w : 4;
          if (F.x1 < x0 - pad || F.x0 > x1 + pad || F.z1 < z0 - pad || F.z0 > z1 + pad) continue;
          for (let q = 0; q < F.n; q += 2) {
            const px = P[q * 4], pz = P[q * 4 + 1];
            if (px >= x0 - pad && px <= x1 + pad && pz >= z0 - pad && pz <= z1 + pad) out.push(px, pz, P[q * 4 + 2], w);
          }
        }
      };
      if (this.hfm) for (const f of this.hfm) checkVolc(f);
      for (let fz = Math.floor((z0 - M) / FORM_G); fz <= Math.floor((z1 + M) / FORM_G); fz++)
        for (let fx = Math.floor((x0 - M) / FORM_G); fx <= Math.floor((x1 + M) / FORM_G); fx++)
          for (const f of this.forms(fx, fz)) checkVolc(f);
      return new Float32Array(out);
    });
  },
  // The stream of a waterfall: the plunge pool lies at the level of the lowest ground around the foot of the fall (so the land holds it),
  // the water leaves over that lowest point of its rim and runs down the slope; where it ends on dry land it gathers in a pond.
  stream(w) {
    if (w.st) return w.st;
    if (w.cut) return this.knickStream(w);
    const q0 = this.q, w0 = WL; this.q = 0;
    const sp = w.spring, cx = w.x, cz = sp ? w.z : w.z - 11, rr = sp ? 5 : 13; let lo = 1e9, a0 = 0;   // (a spring: a small basin right at its place)
    for (let i = 0; i < 20; i++) { const a = i * TAU / 20, sa = Math.sin(a); if (!sp && sa * 13 > 9) continue; const h = this.nat(cx + Math.cos(a) * rr, cz + sa * rr); if (h < lo) { lo = h; a0 = a; } }
    this.nat(cx, cz); const wl = this.wl, lp = Math.max(wl, Math.min(w.base - 1, Math.floor(lo))), k = this.link;
    w.lp = lp;
    const ca = Math.cos(a0), sa = Math.sin(a0), g = w === this.home ? null : [Math.floor(w.x / 900) * 900 + 12, Math.floor(w.z / 900) * 900 + 12, Math.floor(w.x / 900) * 900 + 888, Math.floor(w.z / 900) * 900 + 888];
    w.st = { n: 0, lp };   // (while it is traced: what the trace asks of the world may ask for this stream)
    const ways = Roads.ok(this);
    const S = lp <= wl ? { n: 0, lp } : this.flow(cx + ca * (rr - 1), cz + sa * (rr - 1), { step: 2, len: sp ? 760 : 560, inert: .12, rise: .05, turn: .5, far: 5, cut: 5, dx: ca, dz: sa, pad: 11, lim: g || [w.x - 800, w.z - 800, w.x + 800, w.z + 800],
      hold: true, ban: (x, z) => sp ? Math.hypot(x - cx, z - cz) < 4 : (z >= w.z - 1 && z < w.z + 58 && Math.abs(x - w.x) <= w.half + 3) || Math.hypot(x - cx, z - cz) < 11,
      stop: (x, z, h) => this.wstop(x, z, h, ways) });   // clear of everything levelled and of the ways, with room for its pond
    if (S.n) for (let i = 0; i < S.n; i++) if (S.P[i * 4 + 2] > lp) S.P[i * 4 + 2] = lp;
    S.lp = lp; this.q = q0; WL = w0; return w.st = S;
  },
  // where running water stops and gathers in a pond: at lava, a crater lake, the road to town, everything levelled (with room for the
  // pond), and the earthwork of a way (ways)
  wstop(x, z, h, ways) {
    const k = this.link;
    return this.lf === 4 || this.cl || this.vo || (k && z <= k.z0 + 1 && z >= k.z1 && Math.abs(x - k.x) < k.w + 46) || this.flatAt(x, z) > 0 || this.flatAt(x - 10, z) > 0 || this.flatAt(x + 10, z) > 0 || this.flatAt(x, z - 10) > 0 || this.flatAt(x, z + 10) > 0 || Settle.pad(this, x, z, h) || (ways && (Roads.reach(this, x, z, 10) || Math.abs(this.wayG(x, z, h) - h) > 1));
  },
  // The land at a point as the ways leave it (h: as nature made it there, just asked by Terr.nat). Running water is
  // traced over the land of nature, and Roads.reach knows a way only as far as the inner half of its skirt, so a stream stops
  // where a way has moved the land by more than a cell, and its last pond is measured on this land (Terr.flow).
  wayG(x, z, h) {
    if (!Roads.ok(this)) return h;
    const q0 = this.q; this.q = 0; const bk = Roads.near(this, x, z); this.q = q0; if (!bk) return h;
    this.rd = 0; this.rdb = 0; this.dk = null; this.rdg = 0; this.rdo = 0; this.rrl = 99; this.rtn = 0; this.tn = 0;
    const g = Roads.apply(this, x, z, bk, h); this.rd = 0; this.rdb = 0; this.dk = null; this.rdg = 0; this.rdo = 0; this.rrl = 99; this.rtn = 0; this.tn = 0; return g;
  },
  // ---- the outlets of the waters of the top ----
  // The basin under the cliff has a dry rim where it fades back into the world (Terr.nat), so a lake or a river of the top that the
  // basin cut is held by a bank at the line where the rise begins. A lake that a bank holds has an outlet: one for every OUT_G cells
  // of that line, where the water of the top stands deepest against it. The outlet is a notch through the bank a cell under the lake,
  // and from its end the water runs down the rise as every stream does (Terr.flow, the stream of a waterfall): over the steps of the
  // rise as rapids, then down the slope of the basin, into its water or a pond the ground holds.
  // side 0, 1: the rise west and east of the home (its line runs along z, 1700 cells from the middle of the lot), 2: the rise beyond
  // the edge (along x, 2300 cells behind the cliff edge); i: the piece of that line. null: no outlet there
  outlet(side, i) {
    const M = this.outs || (this.outs = new Map()), key = side * 8192 + i + 4096; let o = M.get(key); if (o !== undefined) return o;
    M.set(key, o = null);   // (while it is traced: what the trace asks of the world may ask for this outlet)
    const q0 = this.q, w0 = WL, c = this.lx / 2, sg = side === 1 ? 1 : -1; this.q = 0;
    // a point of the line and the way into the basin from it
    const at = (u, t) => side < 2 ? [c + sg * (1700 - t), u] : [u, this.cedge(u) + 2300 - t];
    // where the water of the top stands against the line, the deepest place first (a cell and a half at least; the sea has no outlets)
    const C = [];
    for (let j = 0; j < 6; j++) {
      const u = i * OUT_G + 30 + 20 * j;   // (two outlets are 60 cells apart at least)
      if (side < 2) { const d0 = u - this.cedge(c + sg * 1700), d1 = u - this.cedge(c + sg * 1100); if (Math.min(d0, d1) < 60 || Math.max(d0, d1) > 1450) continue; }   // the face of the cliff and the corner where two rises meet have no outlets
      else if (Math.abs(u - c) > 1080) continue;
      const p = at(u, -6), h = this.nat(p[0], p[1]); if (this.wl === WL0 && !this.sea && h < WL0 - 1.5) C.push([h, u]);
    }
    C.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, bu] of C) {
      // through the bank: from the water (lw: its last level, the rise lets it down a step or two first) on to where the land lies under
      // that level; a hill in the way holds the lake by itself (no cut deeper than OUT_CUT)
      const pre = [], ways = Roads.ok(this); let t = -6, ok = false, dry = false, lw = WL0, open = 0;
      for (; t < 240; t += 2) {
        const p = at(bu, t), h = this.nat(p[0], p[1]), wl = this.wl;
        if (!dry && wl > 0 && h < wl - .5 && wl >= lw - 1) { lw = wl; open = (pre.length >> 1) + 1; } else { dry = true; if (h > lw + OUT_CUT) break; if (h < lw - 1) { ok = true; break; } }
        if (this.wstop(p[0], p[1], h, ways)) break;   // nothing levelled and no way stands in the bank
        pre.push(p[0], p[1]);
      }
      if (!ok) continue;
      const p = at(bu, t), S = this.flow(p[0], p[1], { step: 2, len: 760, inert: .12, rise: .05, turn: .5, far: 5, cut: 5, dx: side < 2 ? -sg : 0, dz: side < 2 ? 0 : -1, pad: 11, pre, hold: true, stop: (x, z, h) => this.wstop(x, z, h, ways) });
      S.w = OUT_W; S.open = open; for (let k = 0; k < S.n; k++) if (S.P[k * 4 + 2] > lw - 1) S.P[k * 4 + 2] = lw - 1;   // a cell under the lake from the start: the water steps down into the notch
      if (S.n * 4 > pre.length * 2 + 16 && S.P[(S.n - 1) * 4 + 2] < lw - OUT_DROP) { o = { st: S, x: p[0], z: p[1], side, lw }; break; }   // (not one that found its way back to the water it left, nor one that a hollow under the bank takes at once)
    }
    this.q = q0; WL = w0; M.set(key, o); return o;
  },
  // the outlets whose stream may reach a point (looked up before the point itself: tracing one asks other points)
  outsAt(x, z, out) {
    out.length = 0; if (!this.cliff || this.isl || this.q || this._nr) return out;
    const c = this.lx / 2, ax = Math.abs(x - c), R = 780;
    const see = (side, u) => { for (let i = Math.floor((u - R) / OUT_G); i <= Math.floor((u + R) / OUT_G); i++) { const o = this.outlet(side, i); if (o && x >= o.st.x0 && x <= o.st.x1 && z >= o.st.z0 && z <= o.st.z1) out.push(o); } };
    if (ax > 1700 - R && ax < 1720) see(x > c ? 1 : 0, z);
    if (ax < 1080 + R) { const d = z - this.cedge(x); if (d > 2300 - R - 60 && d < 2380) see(2, x); }
    return out;
  },
  // the bed of a stream at a point: a stony bed one or two cells deep along the traced line, the water flush with the ground, stepping
  // down with the slope; where it ends on dry land, the pond the ground holds. Returns the height (this.pool, this.rk)
  bed(S, x, z, h) {
    const i = this.flowAt(S, x, z), P = S.P, w = S.w || 2.6;   // w: half the width of the water (a brook; the outlet of a lake is wider)
    // (an outlet, past the water it leaves, S.open, and before the water it ends in: its water is its own, this.shut, whatever the water
    // level of the place, and its banks stand over that level: the stream runs under the level of the rise it comes down)
    const shut = S.open != null && i >= S.open && !(S.end === 'water' && i >= S.n - 2);
    if (i >= 0) { const L = Math.floor(P[i * 4 + 2]), d = this._fd; if (d < w) { h = Math.min(h, L - 1 - 1.2 * (1 - d * d / (w * w))); this.pool = L; this.run = 1; this.rk = 1; if (shut) this.shut = 1; } else if (d < w + 1.6) { let b = Math.floor(this._fm); if (shut && this.wl >= b) b = this.wl + 1; if (h < b) h = b; } }
    if (S.end !== 'water') {
      const e = (S.n - 1) * 4, pe = Math.hypot(x - P[e], z - P[e + 1]), L = Math.floor(P[e + 2]);
      if (pe < 6.5) { h = Math.min(h, L - 1 - 2.2 * (1 - pe * pe / 42.25)); this.pool = L; this.rk = 1; } else if (pe < 8.5 && h < L && !this.pool) h = L;
    }
    return h;
  },
  // ---- waterfalls ----
  // A waterfall is a step in the bed of a brook (a knickpoint) that the falling water has worn back into the slope: a gorge with an
  // amphitheatre at its head (Lamb & Dietrich 2009, "The persistence of waterfalls in fractured rock"), the plunge pool under the head
  // wall, the brook above coming down the slope to the lip. So the fall takes the land as it is and only cuts: its top is the natural
  // slope at the lip, its foot the natural ground at the mouth of the gorge, its height what the slope gives over the length of the
  // gorge. Nothing stands higher than before (a fall used to be a slab of rock set on the slope with water in a channel on top).
  // The place: of a few spots of a 900 × 900 square in the mountains (the home one: a grid of spots on the mountain behind the house)
  // the one whose slope drops most along its fall line; no spot that drops 30 cells within 110, no waterfall.
  // { x, z — the lip, ux, uz — down the gorge, L — its length, top — the land at the lip, base — a cell over the water of the pool, cut: 1 }
  knick(gx, gz, home) {
    const q = this.q, s = this.s; this.q = 0; let w = null, bs = 29, x0 = 0, z0 = 0;
    if (home) { const st = this.site; x0 = Math.round(this.mx - this.ms * (st === 'sea' ? 150 : 250)); z0 = Math.round(this.mz - (st === 'sea' ? 250 : 330)); }
    if (home || hash2(gx, gz, s + 63) <= .65) for (let i = 0; i < (home ? 16 : 6); i++) {
      const cx = home ? x0 + (i ? ((i - 1) % 5 - 2) * 55 : 0) : Math.round((gx + .2 + hash2(gx, gz, s + 61 + i * 7) * .6) * 900), cz = home ? z0 + (i ? (Math.floor((i - 1) / 5) - 1) * 60 : 0) : Math.round((gz + .2 + hash2(gx, gz, s + 62 + i * 7) * .6) * 900);
      const h = this.nat(cx, cz); if (this.m < (home ? .3 : .5) || this.vo || this.lf || this.cl || this.dry || h < this.wl + 30 || this.flatAt(cx, cz) > 0) continue;
      // the fall line: the direction the land drops most in over 60 cells; the land behind the lip rises (the brook comes from there)
      let ua = -1, ud = 8; for (let a = 0; a < 16; a++) { const d = h - this.nat(cx + Math.cos(a * TAU / 16) * 60, cz + Math.sin(a * TAU / 16) * 60); if (d > ud) { ud = d; ua = a; } }
      if (ua < 0) continue; const ux = Math.cos(ua * TAU / 16), uz = Math.sin(ua * TAU / 16); if (this.nat(cx - ux * 40, cz - uz * 40) < h + 3) continue;
      // the gorge runs to the lowest ground of its line: as far as the fall is tall enough (tg), never into standing water
      const tg = 60 + Math.floor(hash2(gx, gz, s + 64 + i) * 70); let lo = h, L = 0;
      for (let a = 16; a <= 110; a += 2) { const hh = this.nat(cx + ux * a, cz + uz * a); if (hh < this.wl + 1.5) break; if (hh < lo) { lo = hh; L = a; } if (h - lo >= tg) break; }
      const H = Math.round(h) - Math.floor(lo); if (L < 24 || H <= bs) continue;
      bs = H; w = { x: cx, z: cz, ux, uz, L, top: Math.round(h), base: Math.floor(lo) + 1, half: 14, cut: 1 };
    }
    const hm = this.home; if (!home && w && hm && Math.abs(w.x - hm.x) < 900 && Math.abs(w.z - hm.z) < 900) w = null;   // the home fall has its valley to itself
    this.q = q; return w;
  },
  // The water of a fall, one traced stream as every running water (Terr.flow): from a source up the slope (the line of steepest ascent
  // from the lip, taken backwards: a brook that never climbs) to the lip, down to the pool, along the floor of the gorge and from its
  // mouth on down the land. S.up — the samples above the lip (0: no water comes to this place, so there is no fall and nothing is cut:
  // a way or levelled ground lies in the gorge or right above it, or the land above does not rise)
  knickStream(w) {
    const q0 = this.q, w0 = WL, lp = w.base - 1, S0 = w.st = { n: 0, lp, up: 0 }; w.lp = lp; this.q = 0;   // (while it is traced: what the trace asks of the world may ask for this stream)
    const ways = Roads.ok(this), done = S => { this.q = q0; WL = w0; return w.st = S; };
    const path = (x, z) => ways && [0, -16, 16].some(ox => [0, -16, 16].some(oz => Roads.on(this, x + ox, z + oz, 16, 1)));   // a way of any class, a footpath too
    for (let a = 0; a <= w.L + 8; a += 4) { const px = w.x + w.ux * a, pz = w.z + w.uz * a; if (this.wstop(px, pz, this.nat(px, pz), ways)) return done(S0); }
    if (path(w.x, w.z) || path(w.x + w.ux * w.L, w.z + w.uz * w.L)) return done(S0);
    const U = []; let x = w.x - w.ux, z = w.z - w.uz, h = this.nat(x, z), ok = !this.wstop(x, z, h, ways);
    for (let i = 0; ok && i < 45; i++) {
      U.push(x, z, h); const e = 1.5, gx = this.nat(x + e, z) - this.nat(x - e, z), gz = this.nat(x, z + e) - this.nat(x, z - e), gl = Math.hypot(gx, gz); if (gl < .05) break;
      const nx = x + gx / gl * 2, nz = z + gz / gl * 2, nh = this.nat(nx, nz); if (nh < h + .05 || this.vo || this.lf || this.cl || this.wstop(nx, nz, nh, ways)) break;
      x = nx; z = nz; h = nh;
    }
    const nu = U.length / 3; if (nu < 12 || h < U[2] + 2 || path(x, z)) return done(S0);
    // the basin of the source, as of a spring: at the level of the lowest ground around it
    let ls = h; for (let i = 0; i < 8; i++) ls = Math.min(ls, this.nat(x + Math.cos(i * TAU / 8) * 5, z + Math.sin(i * TAU / 8) * 5));
    const pre = []; for (let i = nu - 1; i >= 0; i--) pre.push(U[i * 3], U[i * 3 + 1]); for (let a = 1; a < w.L; a += 2) pre.push(w.x + w.ux * a, w.z + w.uz * a);
    const g = w === this.home ? [w.x - 800, w.z - 800, w.x + 800, w.z + 800] : [Math.floor(w.x / 900) * 900 + 12, Math.floor(w.z / 900) * 900 + 12, Math.floor(w.x / 900) * 900 + 888, Math.floor(w.z / 900) * 900 + 888];
    const S = this.flow(w.x + w.ux * w.L, w.z + w.uz * w.L, { step: 2, len: 560, inert: .12, rise: .05, turn: .5, far: 5, cut: 5, dx: w.ux, dz: w.uz, pad: 11, pre, lim: g, stop: (x, z, h) => this.wstop(x, z, h, ways) });
    let lv = Math.floor(ls); for (let i = 0; i < nu; i++) { lv = Math.min(lv, Math.floor(U[(nu - 1 - i) * 3 + 2])); S.P[i * 4 + 2] = lv; }   // down to the lip, never up
    for (let i = nu; i < S.n; i++) if (S.P[i * 4 + 2] > lp) S.P[i * 4 + 2] = lp;
    S.up = nu; S.lp = lp; S.ls = S.P[2]; S.w = 3.4; return done(S);   // (a brook that makes a fall is wider than the brook of a spring)
  },
  // the land of a waterfall at a point: the basin of its source, the bed of its stream, the gorge with its head wall, the plunge pool
  knickAt(w, x, z, h) {
    const S = w.st, lp = S.lp, P = S.P, ex = x - w.x, ez = z - w.z, a = ex * w.ux + ez * w.uz, c = Math.abs(ez * w.ux - ex * w.uz);
    if (!this.q) {
      const sd = Math.hypot(x - P[0], z - P[1]), ls = S.ls;
      if (sd < 4) { h = Math.min(h, ls - 2 + sstep(1, 4, sd)); this.pool = ls; this.rk = 1; return h; }
      if (sd < 6 && h < ls) { this.rk = 1; return ls; }
      h = this.bed(S, x, z, h);
    }
    if (a < 0 || a > w.L + 60 || c > 80) return h;
    // The gorge: a level floor at the water of the pool, round under the head wall (13 cells about the pool), narrowing to 7 cells
    // down the gorge; the head wall stands upright under the lip, the sides lean back and are ragged. Only ever a cut (never over h).
    const out = (a < 13 ? Math.hypot(a - 13, c) - 13 : c - (13 - 6 * sstep(13, 50, a))) + (hash2(x >> 1, z >> 1, 5) - .5) * 1.6 * sstep(2, 6, c);
    const t = out <= 0 ? lp : lp + out * (a < 13 ? 2.4 + 7.6 * (13 - a) / 13 : 2.4);
    if (t < h) { h = t; this.rk = 1; }
    if (out <= .5 && this.pool > lp) this.pool = lp;   // (under the lip the water is the water of the pool: what comes over the lip falls as a sheet, Land.gen)
    const pd = Math.hypot(a - 13, c);
    if (pd < 12) { h = Math.min(h, lp - 6 + sstep(3, 12, pd) * 5); this.pool = lp; this.run = 0; this.rk = 1; }
    return h;
  },
  // ---- caves ----
  // The caves whose spheres may reach into a rectangle. A cave: { n: [x, y, z, r, …] — spheres along its tunnels, x0..z1 — its box, wet — a grotto
  // at the water, hot — a lava tube, ex, ey, ez — the mouth }
  // (wild: without the deep systems, for what stands before their ways out are looked for, Terr.held)
  caves(x0, z0, x1, z1, out, wild) {
    const G = CAVE_G, R = CAVE_R;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const key = (gx + 32768) * 65536 + (gz + 32768); let l = this.cvc.get(key);
      if (l === undefined) { const q = this.q; this.q = 0; l = this.cave(gx, gz); this.q = q;
        if (this.cvc.size > 3000) this.cvc.clear(); this.cvc.set(key, l); }
      for (const c of l) if (c.x1 >= x0 && c.x0 <= x1 && c.z1 >= z0 && c.z0 <= z1) out.push(c);
    }
    this.rockCaves(x0, z0, x1, z1, out);   // the necks of hoodoos, the windows of arches
    if (this.karsts && !(wild && this.gw >= DEEP_GW)) this.karsts(x0, z0, x1, z1, out);   // the deep systems inside the mountains (31_terrkarst.js)
    return out;
  },
  cave(gx, gz) {
    const G = CAVE_G, s = this.s, H = k => hash2(gx, gz, s + 500 + k), out = [], hx = this.lx / 2, hz = this.lz / 2;
    // Multi-chamber cave & grotto sculptor: spheres (x, y, z, r), per-sphere underground water basins (c.b), crystal geodes (c.geode), & skylight shafts (c.sky)
    const dig = (c, x, y, z, yaw, n, r0, seed, wet, depth) => {
      let pit = wet ? -.02 : -.12, r = r0; const x0 = x, z0 = z, sk = Math.max(3, Math.floor(n * .38));
      for (let i = 0; i < n; i++) {
        const R = k => hash2(seed + i * 7, k, s + 510);
        const midHall = depth === 0 && (i === (n >> 1) || (n > 14 && i === Math.floor(n * .82)));
        const grottoLagoon = wet && depth === 0 && i >= 2 && i <= Math.max(3, n - 2) && R(9) < .45;
        const rr = midHall ? 15 + R(0) * 9 : grottoLagoon ? 13 + R(0) * 6 : r;
        if (i > 1) {
          const hs = this.at(x, z);
          if (this.flat > 0 || this.pool || this.lf === 4 || dRect(x, z, -30, -60, this.lx + 30, this.lz + 30) < 40 || Math.hypot(x - x0, z - z0) > CAVE_R - 24) break;
          if (y - rr < hs - 64 - 90 * R(5) && pit < 0) pit = .1;
        }
        const lo = WL0 + (wet ? rr * .55 - 3.5 : rr * .55 - (midHall ? 3.5 : 1)), yy = Math.min(LSY - 8 - rr, Math.max(5 + rr, lo, y));
        const idx = c.n.length >> 2;
        c.n.push(x, yy, z, rr);
        // Underground crystal pools & streams in chambers and sea/lake grottos
        if (wet || (midHall && R(10) < .58) || (depth === 1 && i === n - 1 && R(10) < .45)) {
          (c.b || (c.b = []))[idx] = wet ? .58 : .52;
        }
        y = yy;
        // Skylight / cenote shaft: collapsed ceiling letting daylight & hanging vines stream into lava tubes, grottos & grand chambers
        if ((c.hot || midHall || grottoLagoon) && !depth && i >= sk && !c.sky && R(11) < (c.hot ? 1 : .55)) {
          const hs = this.at(x, z);
          if (hs > yy + rr + 4 && hs < yy + rr + 52 && !this.flat && !this.pool) {
            const sr = midHall ? 6.2 : 4.5;
            for (let Y = yy + 4; Y < hs + 3; Y += 3.2) c.n.push(x + (R(7) - .5) * 2, Y, z + (R(8) - .5) * 2, sr);
            c.sky = [x, z, sr, hs];
          }
        }
        if (x - rr < c.x0) c.x0 = x - rr; if (x + rr > c.x1) c.x1 = x + rr; if (z - rr < c.z0) c.z0 = z - rr; if (z + rr > c.z1) c.z1 = z + rr;
        // Branching side galleries & glowing crystal geode chambers
        if (depth === 0 && i === Math.floor(n * .42) && R(1) < .72) {
          dig(c, x, y, z, yaw + (R(2) < .5 ? 1.15 : -1.15), Math.max(4, Math.floor(n * .52)), r0 * .9, seed + 977, wet && R(12) < .4, 1);
        }
        if (!wet && depth === 0 && i === Math.floor(n * .72) && R(13) < .65) {
          const ga = yaw + (R(14) < .5 ? -1.3 : 1.3), gr = 9.5 + R(15) * 4.5;
          const gx2 = x + Math.cos(ga) * (rr + gr * .55), gz2 = z + Math.sin(ga) * (rr + gr * .55), gy2 = Math.max(8 + gr, y + 1);
          if (Math.hypot(gx2 - x0, gz2 - z0) < CAVE_R - gr - 8 && dRect(gx2, gz2, -30, -60, this.lx + 30, this.lz + 30) > 40) {
            const hs2 = this.at(gx2, gz2);
            if (!this.flat && !this.pool && gy2 + gr < hs2 - 5) {
              c.n.push((x + gx2) * .5, (y + gy2) * .5, (z + gz2) * .5, Math.max(5.5, r0 * .75));
              c.n.push(gx2, gy2, gz2, gr);
              (c.geodes || (c.geodes = [])).push([gx2, gy2, gz2, gr, (R(16) * 3) | 0]);
              if (gx2 - gr < c.x0) c.x0 = gx2 - gr; if (gx2 + gr > c.x1) c.x1 = gx2 + gr;
              if (gz2 - gr < c.z0) c.z0 = gz2 - gr; if (gz2 + gr > c.z1) c.z1 = gz2 + gr;
            }
          }
        }
        yaw += (R(3) - .5) * (i < 2 ? .1 : .8); if (!wet && i > 1) pit = clamp(pit + (R(4) - .5) * .2, -.28, .18); r = clamp(r + (R(6) - .5) * 1.2, r0 * .75, r0 * 1.38);
        const st = Math.max(4, rr * .78); x += Math.cos(yaw) * st; z += Math.sin(yaw) * st; y += pit * st;
      }
    };
    const mk = (x, y, z, wet, hot) => ({ n: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, wet, hot, grotto: wet ? 1 : 0, ex: x, ey: y, ez: z, sd: (H(9) * 1e6) | 0 });
    // 1. Hillside caves & sea/lake coastal grottos
    if (H(0) < .82) {
      let best = null, bd = 5.8;
      for (let i = 0; i < 10; i++) {
        const x = Math.floor((gx + H(10 + i)) * G), z = Math.floor((gz + H(20 + i)) * G); if (Math.hypot(x - hx, z - hz) < 170) continue;
        const h = this.at(x, z); if (this.flat > 0 || h < WL + 5 || this.pool || this.lf === 4 || this.cl || this.sf) continue; const hot = this.lf === 2 || this.lf === 3;
        for (let d = 0; d < 4; d++) {
          const dx = [1, -1, 0, 0][d], dz = [0, 0, 1, -1][d];
          // the foot of the slope first: most spots are too level, and the two looks for shaped rock between are saved there
          const h2 = this.at(x + dx * 9, z + dz * 9), wl = this.wl, wet = h2 < wl + 2 && wl > 0, score = (h - h2) + (wet ? 4 : 0);
          if (!(score > bd && h - h2 > 5.5) || this.flat > 0 || this.pool || this.lf === 4 || this.sf) continue;
          if (!((this.at(x + dx * 3, z + dz * 3), this.sf) || (this.at(x + dx * 6, z + dz * 6), this.sf))) { bd = score; best = { x, z, h, dx, dz, h2, wet, wl, hot }; }
        }
      }
      if (best) {
        const b = best, r = b.wet ? 10.5 + H(1) * 3.5 : 6.8 + H(1) * 3.2, c = mk(b.x + b.dx * 5, 0, b.z + b.dz * 5, b.wet, b.hot);
        const y = b.wet ? b.wl + r * .55 - 2.8 : Math.max(b.h2, WL0) + r * .55 + .5; c.ey = y;
        dig(c, b.x + b.dx * 7, y, b.z + b.dz * 7, Math.atan2(-b.dz, -b.dx) + (H(2) - .5) * .45, b.wet ? 6 + Math.floor(H(3) * 12) : 10 + Math.floor(H(3) * 22), r, (H(4) * 1e6) | 0, b.wet, 0);
        if (c.n.length >= 12) out.push(c);
      }
    }
    // 2. Behind a waterfall: secret grotto hall behind the curtain of water
    for (const w of [this.home, this.fall(Math.floor((gx + .5) * G / 900), Math.floor((gz + .5) * G / 900), false)]) {
      if (!w || Math.floor(w.x / G) !== gx || Math.floor(w.z / G) !== gz || !(w === this.home ? this.hcv || hash2(w.x, w.z, s + 530) < .65 : hash2(w.x, w.z, s + 530) < .65)) continue;
      if (w.cut && !(w.top - w.base >= 50 && this.stream(w).up)) continue;
      const c = mk(w.x, w.base + 3, w.z, false, false); c.grotto = 1;
      dig(c, w.x - (w.cut ? w.ux * 2 : 0), w.base + 3, w.z + (w.cut ? -w.uz * 2 : 2), w.cut ? Math.atan2(-w.uz, -w.ux) : Math.PI / 2, 14 + Math.floor(H(5) * 14), 7, (H(6) * 1e6) | 0, false, 0);
      if (c.n.length >= 12) out.push(c);
    }
    return out;
  },
});
