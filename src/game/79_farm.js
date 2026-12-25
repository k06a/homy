// ---------- the farming year: fields are sown, grow, ripen and are harvested by the clock of the world ----------
// Fields (Terr.crop) are plots of 64 × 112 cells laid like bricks. A plot is not a picture
// of one moment but a calendar: a function of the seed and the world clock (Life.T) alone, like the nests (72_nest.js), so every device
// and every visit sees the same field at the same hour and nothing is saved.
//   A cycle is FARM.L days. Plots come in blocks of 4 × 3 worked by one machine, plot after plot in a serpentine (j), so the harvest moves
//   across the land. In a plot the machine drives two strips of 31 cells (its header) up and back with a U-turn at the far end; a cell
//   changes when the machine passes it (pass(), 0 … 1 of the way). Cereals and sunflowers: harvest by a combine (stubble and round straw bales),
//   ploughing, sowing (a tractor), green growth, ripening from green to gold. Lavender is cut and flowers again. A hay meadow is mown: the cut grass dries in windrows for
//   FARM.dry days, then the hay of the plot is either rolled into round bales (some wrapped in film) or built into traditional haystacks
//   on a pole that stand until the grass is two thirds grown again. Straw on stubble is rolled once the whole plot is harvested and the
//   bales are gone before the plough (hay(): the plan of a plot by the day of its cycle alone, so a bale is whole or not there).
//   The picture of a cell is a function of its code() (the stage and its step), so a column made at any moment of a step is the same as
//   one made at another moment of it.
//   The ground and the plants are drawn by the generator (Land.gen → Farm.ground, Farm.plant) for the clock it is given (Farm.T: the page
//   sets it every frame, a worker gets it with the job); Farm.update watches the loaded columns of fields and has the ones whose look
//   changed made again (Land.regen, at most one a frame), and brings the machines: vehicles of the street with a driver (see plan).
// Far tiles are cached by the seed, so they hold only that a cell is a field (MAT_CROP, since FIELD_GW); the shader works out what stands on it now
// from the same clock and the same numbers (FIELD_GLSL, 19_field.js), and the harvest is seen to move over the land from any distance.
// the machine of each operation: harvest, ploughing, sowing, mowing (the plough and the mower are the work tractors of 96_work.mjs)
const FARM_MACH = ['combine', 'tractor_plow', 'tractor', 'tractor_mower'];
// (the numbers of the calendar, FARM and FARM_G1, are in 19_field.js: the shader that paints the fields of the far tiles is made of them)
const _fsb = { bx: 0, bz: 0, j: 0 }, _fp = { gx: 0, gz: 0, x0: 0, z0: 0, k: 0, st: 0, g: 0, u: 0 };
const Farm = {
  T: 0, w: null, fit: new Map(), cs: new Map(), fields: new Map(), q: [], qs: new Set(), cars: new Map(), plans: new Map(), driver: null, hl: true, g: FARM_G1, seen: new Set(), said: '', chk: 0, n: 0,
  reset(w) { this.w = w; FarmFolk.reset(); if (w && w.T) this.geo(w.T); this.fit = new Map(); this.cs = new Map(); this.fields = new Map(); this.q = []; this.qs.clear(); this.said = ''; this.cars.clear(); this.plans.clear(); },
  // the day of the clock within the cycle, for the shader (whole cycles left out: a float would lose the hours of a world years old)
  day() { const d = this.T / 24; return d - Math.floor(d / FARM.L) * FARM.L; },
  geo() { this.hl = true; this.g = FARM_G1; },
  // the plot of cell (x, z) of the land T into o: its grid place and its corner (inside the balk)
  plot(T, x, z, o) { const gz = Math.floor(z / 112), sh = Field.sh(T, gz), gx = Math.floor((x + sh) / 64); o.gx = gx; o.gz = gz; o.x0 = gx * 64 + 2 - sh; o.z0 = gz * 112 + 2; return o; },
  // the day of the cycle the machine of the plot's block starts on it (days); meadows and lavender run half a cycle later with a tractor
  start(T, gx, gz, k) {
    const b = Field.block(T, gx, gz, _fsb);
    return hash2(b.bx, b.bz, T.s + 150) * FARM.L + b.j * FARM.gap + (k === 4 || k === 6 ? FARM.shift : 0);
  },
  // how far along its way the machine is when it passes cell (x, z) of the plot: 0 … 1
  pass(x, z, o) {
    const g = this.g, e = z - o.z0 - g.A;
    return (x - o.x0 < 31 ? clamp(e - g.cut, 0, g.S1) : g.S1 + FARM.TURN + clamp(g.S1 - e - g.cut, 0, g.S1)) / g.LEN;
  },
  // the state of cell (x, z) of the land T at world time t (hours) into _fp: k kind, st stage, g 0…1 within the stage, u day of the cycle.
  // Stages: 0 ripe and standing, 1 stubble (mown), 2 ploughed, 3 sown, 4 growing, 5 ripening
  at(T, x, z, t) {
    const o = this.plot(T, x, z, _fp), k = o.k = Field.kind(T, o.gx, o.gz), F = FARM, L = F.L;
    const u = o.u = ((t / 24 - this.start(T, o.gx, o.gz, k)) % L + L) % L, d = this.g.H * this.pass(x, z, o);
    o.g = 0;
    if (u < d) o.st = 0;
    else if (k === 4 || k === 6) { if (u < F.grow) { o.st = 1; o.g = (u - d) / (F.grow - d); } else { o.st = 4; o.g = (u - F.grow) / (L - F.grow); } }   // cut, then grown again
    else if (u < F.plough + d) o.st = 1;
    else if (u < F.sow + d) o.st = 2;
    else if (u < F.grow) o.st = 3;
    else if (u < F.ripe) { o.st = 4; o.g = (u - F.grow) / (F.ripe - F.grow); }
    else { o.st = 5; o.g = (u - F.ripe) / (L - F.ripe); }
    return o;
  },
  // a small number for how cell (x, z) looks: changes exactly when its picture does
  code(T, x, z, t) { const o = this.at(T, x, z, t); return o.st * 8 + (o.st === 4 ? Math.floor(o.g * 3) : o.st === 5 ? Math.floor(o.g * 6) : o.st === 1 ? this.hayStep(o.k, o.u) : o.st === 3 ? +(o.u > FARM.sow + .5) : 0); },
  // the step of the bales of a mown plot by the day u of its cycle: 0 none yet, 1 lying, 2 taken away (straw before the plough)
  hayStep(k, u) { const F = FARM; return k === 3 || k === 4 ? 0 : k === 6 ? (u >= F.H + F.dry ? 1 : 0) : u >= F.plough ? 2 : u >= F.H + F.roll ? 1 : 0; },
  // ---- the generator side (Land.gen and Land.surf call these for the clock Farm.T) ----
  pal(L) {
    if (L._fm) return L._fm; const b = (m, c) => L.bid(m, c), lv = c => L.bid(MAT.leaves, c), FF = L.ffx();
    const P = { stub: b(MAT.grass, '#c4a85e'), mown: b(MAT.grass, '#8fae55'), sown: b(MAT.dirt, '#5e4532'), straw: lv('#d6bb62'), young: lv('#7fb84c'), young2: lv('#a2c95c'), bud: b(MAT.leaves, '#6c9a3a'), dry: b(MAT.plain, '#6a4a26'), pale: b(MAT.plain, '#c2ab74'), bale: FF.hay,
      straw2: b(MAT.plain, '#e2c56c'), strawE: b(MAT.plain, '#c4a24c'), hay: b(MAT.plain, '#c3b25a'), hayE: b(MAT.plain, '#a8943e'), swath: lv('#a9b85c'),
      film: b(MAT.plain, '#efefe8'), filmE: b(MAT.plain, '#d6d6cc'), stack: b(MAT.plain, '#c6aa5a'), old: b(MAT.plain, '#9c8a5c'), pole: b(MAT.wood, '#6b4b2c') };
    P.set = new Set([...FF.g.slice(1), P.stub, P.mown, P.sown]); return L._fm = P;
  },
  // the ground of a field cell of crop k (Land.surf, near columns only)
  ground(L, x, z, k) {
    const FF = L.ffx(), P = this.pal(L), o = this.at(L.T, x, z, this.T), st = o.st;
    if (k === 4) return FF.g[4];
    if (k === 6) return st === 1 ? P.mown : FF.g[6];
    if (st === 1) return P.stub; if (st === 2) return FF.g[5]; if (st === 3) return P.sown;
    if (k === 3) return FF.g[3];
    return st === 4 || st === 5 && o.g < .5 ? FF.g[2] : FF.g[k === 2 ? 2 : 1];
  },
  // the plants of a field cell (Land.gen): h ground height, r the cell's random number
  plant(L, x, z, h, r, put) {
    const FF = L.ffx(), P = this.pal(L), o = this.at(L.T, x, z, this.T), st = o.st, k = o.k === 5 ? 1 : o.k;
    const g = st === 4 ? (Math.floor(o.g * 3) + .5) / 3 : st === 5 ? (Math.floor(o.g * 6) + .5) / 6 : o.g;   // the middle of the step code() tells
    const col = (n, id, top) => { for (let j = 0; j < n; j++) put(x, h + j, z, id, true); if (top) put(x, h + n, z, top, true); };
    const nw = Field.on(L.T);
    if (nw && (k === 1 || k === 2) && st !== 1 && st !== 2) { this.corn(L, x, z, k, st, g, o, r, col, put, h); return; }
    if (k === 1 || k === 2) {
      if (st === 1) { if (!this.hay(L, x, z, h, put, k) && r < .22) put(x, h, z, P.straw, true); return; }   // the bales lie over the tramlines too
      if ((x & 7) === 7) return;   // the tramlines
      if (st === 3) { if (o.u > FARM.sow + .5 && r < .12 && (z & 1)) put(x, h, z, P.young, true); return; }
      if (st === 2 || r >= .5) return;
      const full = (k === 1 ? 3 : 2) + (r * 100 & 1);
      if (st === 4) { const n = Math.max(1, Math.round(full * (.3 + .7 * g))); col(n, r < .25 ? P.young2 : P.young, g > .7 ? (k === 1 ? FF.rye : FF.rear) : 0); return; }
      const gold = st === 0 || hash2(x, z, 909) < g * 1.4 - .2;   // ripening: the green turns gold cell by cell
      col(full, gold ? FF.wheat : FF.rye, gold ? (k === 1 ? FF.ear : FF.rear) : FF.rear);
      return;
    }
    if (k === 3) {   // sunflowers in a grid; they bloom yellow, then the heads dry brown for the harvest
      const on = x % 3 === 0 && (z + (x & 1)) % 3 === 0 && r < .85;
      if (st === 1) { if (on) put(x, h, z, P.dry, true); else if (r < .05) put(x, h, z, P.straw, true); return; }
      if (st === 2 || !on) return; if (st === 3) { if (o.u > FARM.sow + .5 && r < .3) put(x, h, z, P.young, true); return; }
      const full = (nw ? 7 : 5) + (r * 100 & 1);
      if (st === 4) { const n = Math.max(1, Math.round(full * (.25 + .75 * g))); col(n, B_STEM(L), g > .6 ? P.bud : 0); if (g > .5) put(x + 1, h + Math.max(1, n >> 1), z, B_TUFT(L), true); return; }
      const dry = st === 0 || hash2(x, z, 911) < g * 1.6 - .6;
      col(full, B_STEM(L), dry ? (hash2(x, z, 915) < Bloom.yield(L.T, o.gx, o.gz) ? FF.sunc : P.pale) : FF.sun);   // a head no bee visited sets no seed (79_bloom.js)
      put(x + 1, h + (nw ? 3 : 2) + (r * 50 & 1), z, B_TUFT(L), true); if (!dry && r < .3) put(x, h + full, z - 1, FF.sunc, true);
      return;
    }
    if (k === 4) {   // lavender: the bushes stay, the flowers are cut and come again
      if (x % 5 >= 2 || r >= .85) return;
      put(x, h, z, FF.lav, true); const fl = st === 0 || st === 4 && hash2(x, z, 913) < g * 1.5 - .3;
      put(x, h + 1, z, fl && r < .7 ? FF.lavf : FF.lav, true); if (fl && r < .25) put(x, h + 2, z, FF.lavf, true);
      return;
    }
    // a hay meadow: tall grass full of flowers; mown, the grass dries in windrows, then lies rolled in bales or stands in stacks; it grows back
    const u = o.u, x0 = o.x0;
    if ((st === 1 || st === 4) && this.hay(L, x, z, h, put, 6)) return;
    if (st === 1) { if (u < FARM.H + FARM.dry && (x - x0) % 9 >= 4 && (x - x0) % 9 < 6 && r < .9) put(x, h, z, P.swath, true); return; }
    const tall = st === 0 || g >= 1 / 3, fl = L.B.flower;
    if (tall && r < .09) { const n = r < .05 ? 1 : 0; for (let j = 0; j < n; j++) put(x, h + j, z, B_STEM(L), true); put(x, h + n, z, fl[[4, 2, 0, 4, 2, 1][Math.floor(r * 66) % 6] % fl.length], true); }   // buttercups, clover, cornflowers, daisies
    else if (r < (tall ? nw ? .7 : .42 : .14)) { put(x, h, z, r < .2 ? FF.tall : FF.tall2 || FF.tall, true); if (tall && r < .16) put(x, h + 1, z, FF.tall, true); }
  },
  // standing corn (FIELD_GW), from the seedling to the ear: a closed canopy, a stem in every cell, so the wind has a surface to run over (and only
  // the top of it is drawn: a sparse field cost three times the faces). Two wheel tracks up the middle of a plot, the tramlines of the sprayer; poppies
  // and cornflowers here and there, thick in some corners. It ripens by patches, not cell by cell: the dry ground first
  corn(L, x, z, k, st, g, o, r, col, put, h) {
    const X = x - o.x0, FF = L.ffx(), P = this.pal(L), s = L.T.s; if (X === 26 || X === 34) return;
    if (st === 3) { if (o.u > FARM.sow + .5 && r < .4 && (x & 1)) put(x, h, z, P.young, true); return; }
    const full = (k === 1 ? 4 : 5) - (r < .08 ? 1 : 0), n = st === 4 ? Math.max(1, Math.round(full * (.25 + .75 * g))) : full;
    if (st === 4 && g < .7) { col(n + (g > .4 ? 1 : 0), r < .25 ? P.young2 : P.young, 0); return; }
    if (r > .98 && vnoise(x / 26, z / 26, s + 977) > (r > .997 ? .4 : .66)) { col(n, FF.rye, L.B.flower[r > .99 && r < .995 ? 5 : 0]); return; }
    const gold = st === 0 || st === 5 && vnoise(x / 34, z / 34, s + 978) * .75 + hash2(x, z, 909) * .25 < g * 1.25 - .05;
    col(n, gold ? FF.wheat : FF.rye, gold ? (k === 1 ? FF.ear : FF.rear) : st === 5 ? FF.rear : FF.rye);
  },
  // the bales and stacks of a plot: kind 6 a hay meadow, else straw on stubble. Draws the part over cell (x, z) and says if there was one.
  // Round bales (1.4 m across, 1.2 m wide) lie one in a 12 × 16 square, their axis along x or z; a stack (3.2 m across, 3.4 m high on
  // a pole) stands one in a 20 × 27 square. Whether they are there goes by the day of the plot's cycle, so each is whole or not at all.
  hay(L, x, z, h, put, k) {
    const s = L.T.s, o = this.at(L.T, x, z, this.T), X = x - o.x0, Z = z - o.z0, gx = o.gx, gz = o.gz, P = this.pal(L);
    if (X < 0 || Z < 0 || X >= 60 || Z >= 108) return false;
    const stack = k === 6 && this.stacks(gx, gz, s);
    if (stack) {
      const i = Math.floor(X / 20), j = Math.floor(Z / 27), H1 = hash2(gx * 8 + i, gz * 8 + j, s + 927); if (j > 3 || H1 > .6) return false;
      const cx = o.x0 + i * 20 + 8 + Math.floor(H1 * 7) % 4, cz = o.z0 + j * 27 + 11 + Math.floor(H1 * 31) % 5, R = 7.5 + H1 * 2.5, d = Math.hypot(x - cx, z - cz); if (d > R) return false;
      const u = o.u; if (u < FARM.H + FARM.dry || u >= FARM.grow + (FARM.L - FARM.grow) * 2 / 3) return false;   // till the grass is two thirds grown (a step of code())
      if (!this.fits(L.T, cx, cz, Math.ceil(R), Math.ceil(R), k)) return false;
      const Hs = 14 + H1 * 6, n = Math.max(1, Math.round(Hs * Math.pow(1 - Math.pow(d / R, 2.2), .55)));
      for (let y = 0; y < n; y++) put(x, h + y, z, y > n - 3 || y > Hs * .55 && hash2(x, z + y, 929) < .35 ? P.old : P.stack, false);   // weathered on the top
      if (d < .8) for (let y = 0; y < 4; y++) put(x, h + n + y, z, P.pole, true);
      return true;
    }
    const i = Math.floor(X / 12), j = Math.floor(Z / 16), H1 = hash2(gx * 8 + i, gz * 8 + j, s + 931); if (j > 5 || H1 > .5) return false;
    const ax = hash2(gx, gz + j, s + 933) < .5, cx = o.x0 + i * 12 + 5 + Math.floor(H1 * 11) % 3, cz = o.z0 + j * 16 + 7 + Math.floor(H1 * 23) % 3;
    const a = ax ? x - cx : z - cz, b = ax ? z - cz : x - cx; if (a < -3 || a > 2 || b < -3 || b > 3) return false;   // a along the axis, b across
    if (this.hayStep(k, o.u) !== 1 || o.u >= FARM.grow || !this.fits(L.T, cx, cz, 3, 3, k)) return false;
    const film = k === 6 && hash2(gx, gz, s + 935) < FARM.wrap, end = a === -3 || a === 2;
    const body = film ? P.film : k === 6 ? P.hay : P.straw2, rim = film ? P.filmE : k === 6 ? P.hayE : P.strawE;
    for (let y = 0; y <= 6; y++) { const q = b * b + (y - 3) * (y - 3); if (q > 11.5) continue; put(x, h + y, z, end && Math.round(Math.sqrt(q)) & 1 ? rim : body, false); }   // the rolled layers show on the ends (a bale is whole: it presses a bump of the soil under it in)
    return true;
  },
  // is the hay of a meadow plot built into stacks (else rolled into bales)?
  stacks(gx, gz, s) { return hash2(gx, gz, s + 925) < FARM.stacks; },
  // does a bale or a stack around (cx, cz) stand wholly on its field (no street pad, road, water or rock under any part of it, no tree in it)?
  // Asked once for each and kept: the generator draws a cell at a time and must not draw half of one at the edge of a lot.
  fits(T, cx, cz, rx, rz, k) {
    if (this.fitT !== T) { this.fit.clear(); this.fitT = T; }   // a worker makes columns of one world after another
    const key = cx * 65536 + cz + rx * 1e10; let v = this.fit.get(key); if (v !== undefined) return v;
    const q = T.q, wl0 = WL; T.q = 0; v = true;
    for (let z = cz - rz; z <= cz + rz && v; z++) for (let x = cx - rx; x <= cx + rx; x++) {
      const h = T.at(x, z), c = T.flat < .999 && !T.rd && !T.pool && !T.rk && !T.sand && Math.floor(h) >= WL + 2 ? T.crop(x, z, T.b, T.m, T.f) : 0;   // as Land.gen and Land.surf see a field
      if ((c === 5 ? 1 : c) !== (k === 5 ? 1 : k)) { v = false; break; }
    }
    if (v) {   // nor under a tree of the field, in a thicket, on a prop or an animal's home (they would stand in the bale)
      const x0 = cx - rx - 1, z0 = cz - rz - 1, x1 = cx + rx + 1, z1 = cz + rz + 1, r = Math.max(rx, rz) + 1, d = o => Math.hypot(o.x - cx, o.z - cz);
      v = !T.smalls(x0, z0, x1, z1, []).some(t => d(t) < (t.R || 4) * .8 + r) && !T.unders(x0, z0, x1, z1, []).some(t => d(t) < (t.R || 4) + r)
        && !T.props(x0 - 6, z0 - 6, x1 + 6, z1 + 6, []).some(t => d(t) < 6 + (t.d || 0) + r) && !T.lairs(x0, z0, x1, z1, []).some(t => d(t) < 6 + r);   // (the rare homes since they are drawn)
    }
    T.q = q; WL = wl0; if (this.fit.size > 4096) this.fit.clear(); this.fit.set(key, v); return v;
  },
  // ---- the page side ----
  // is the plot a field (Terr.crop at its middle, on dry land), and of what kind: 0 none
  field(gx, gz) {
    const key = ckey(gx, gz); let k = this.fields.get(key); if (k !== undefined) return k;
    const sh = Field.sh(this.w.T, gz), x = gx * 64 + 33 - sh, z = gz * 112 + 57;
    if (this.w.readyAt && !this.w.readyAt(x, z, x, z)) return undefined;
    k = this.fieldT(this.w.T, gx, gz);
    if (this.fields.size > 20000) this.fields.clear(); this.fields.set(key, k); return k;
  },
  // …of the world alone (a worker asks it too: FarmFolk.find)
  // (a plot whose middle a settlement took is no field either: Terr.crop does not look at the settlements, the ground there is the town's
  // and nothing of a field is drawn on it; the farmers were sent to mow a quarter of a town)
  fieldT(T, gx, gz) {
    const q = T.q, wl0 = WL, sh = Field.sh(T, gz), x = gx * 64 + 33 - sh, z = gz * 112 + 57; T.q = 0;
    const h = T.at(x, z), c = h >= T.wl + 1 && !T.pool && !T.rk ? T.crop(x, z, T.b, T.m, T.f) : 0;   // Terr.crop does not look at the water: a plot under a lake is no field
    const st = c && Settle.on ? Settle.at(T, x, z) : null, k = st && Math.hypot(x - st.x, z - st.z) < st.R ? 0 : c;
    T.q = q; WL = wl0; return k;
  },
  // which of 16 sample cells of a column are fields (a bit each), worked out once per column
  mask(cx, cz) {
    const T = this.w.T, q = T.q, wl0 = WL; let m = 0; T.q = 0;
    for (let i = 0; i < 16; i++) { const x = cx * 16 + (i & 3) * 4 + 2, z = cz * 16 + (i >> 2) * 4 + 2, h = T.at(x, z); if (!T.flat && h >= WL + 2 && !T.rk && !T.sand && !T.pool && T.crop(x, z, T.b, T.m, T.f)) m |= 1 << i; }
    T.q = q; WL = wl0; return m;
  },
  sig(T, cx, cz, m, t) { let v = 0; for (let i = 0; i < 16; i++) if (m >> i & 1) v = (v * 31 + this.code(T, cx * 16 + (i & 3) * 4 + 2, cz * 16 + (i >> 2) * 4 + 2, t)) | 0; return v; },
  // ---- the machines: vehicles of the street with a driver (Town.cars, mode 'farm') ----
  // The machine of a block for an operation (0 harvest by a combine, 1 ploughing, 2 sowing, 3 mowing) has a way of its own (plan): its
  // fields in the order it works them, each up the first strip, the U-turn and down the second, and between two fields the shortest
  // turn – straight – turn of radius FARM.RT (Dubins). The clock (sOf) says where along that way it is meant to be at every moment: on a
  // field exactly where the field changes (pass), between fields at an even pace, waiting at the first field a while before and at the
  // last one a while after (FARM.pre, FARM.post). That window is all a machine exists for: before and after it the farmer is at home.
  // Near the player the driver works the pedals and the wheel of the one physics of every vehicle (Pilot.go: it never passes through
  // anything, goes round what blocks it) and keeps up with the clock; further away it is placed on the clock (Kin.track), as every
  // driver of the game is. The player may take the wheel: the driver moves over to the second seat and takes the machine back to its way after.
  plan(bx, bz, op) {
    const key = bx + ':' + bz + ':' + op; if (this.plans.has(key)) return this.plans.get(key);
    const F = FARM, G = this.g, mead = op === 3, ok = k => mead ? k === 4 || k === 6 : k && k !== 4 && k !== 6, segs = [], f = []; let s = 0, last = null;
    const add = g => { g.s0 = s; s += g.L; segs.push(g); };
    for (let j = 0; j < 12; j++) {
      const [px, pz] = Field.plotOf(this.w.T, bx, bz, j), fk = this.field(px, pz); if (fk === undefined) return undefined;
      if (!ok(fk)) continue;
      const o = this.plot(this.w.T, px * 64 + 40 - Field.sh(this.w.T, pz), pz * 112 + 50, {}), A = [o.x0 + 15.5, o.z0 + G.A, 0];
      if (last) for (const g of this.dubins(last, A, F.RT)) add(g);
      f.push({ j, s, o });
      add({ x: A[0], z: A[1], y: 0, k: 0, L: G.S1, on: 1 }); add({ x: A[0], z: A[1] + G.S1, y: 0, k: 1, R: 15.5, L: F.TURN, on: 1 }); add({ x: o.x0 + 46.5, z: A[1] + G.S1, y: Math.PI, k: 0, L: G.S1, on: 1 });
      last = [o.x0 + 46.5, A[1], Math.PI];
    }
    const P = f.length ? { W: this.way(segs, s), f, bx, bz, op } : null; this.plans.set(key, P); return P;
  },
  // a Pilot way of lines (k 0) and arcs (k ±1: the heading grows by k·s/R) that goes on straight past its ends
  way(segs, L) {
    const at = s => {
      let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (segs[m].s0 <= s) a = m; else b = m - 1; }
      const g = segs[a], t = s - g.s0;
      if (!g.k || t < 0 || t > g.L) { const e = g.k && t > g.L ? this.arc(g, g.L) : null, x = e ? e[0] : g.x, z = e ? e[1] : g.z, y = e ? e[2] : g.y, u = e ? t - g.L : t; return [x + Math.sin(y) * u, z + Math.cos(y) * u, y]; }
      return this.arc(g, t);
    };
    return { L, segs, at, rough: 1, on(s) { let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (segs[m].s0 <= s) a = m; else b = m - 1; } return !!segs[a].on; } };
  },
  arc(g, t) { const y = g.y + g.k * t / g.R, kR = g.k * g.R, cx = g.x + kR * Math.cos(g.y), cz = g.z - kR * Math.sin(g.y); return [cx - kR * Math.cos(y), cz + kR * Math.sin(y), y]; },
  // the shortest turn – straight – turn from pose A to pose B ([x, z, yaw]) with turns of radius R: its segments
  dubins(A, B, R) {
    const T2 = 2 * Math.PI, md = a => (a % T2 + T2) % T2; let best = null;
    for (const k1 of [1, -1]) for (const k2 of [1, -1]) {
      const c1x = A[0] + k1 * R * Math.cos(A[2]), c1z = A[1] - k1 * R * Math.sin(A[2]), c2x = B[0] + k2 * R * Math.cos(B[2]), c2z = B[1] - k2 * R * Math.sin(B[2]);
      const dx = c2x - c1x, dz = c2z - c1z, d = Math.hypot(dx, dz), ph = Math.atan2(dx, dz); let t, Ls;
      if (k1 === k2) { t = ph; Ls = d; } else { if (d < 2 * R) continue; t = ph + Math.asin(2 * k1 * R / d); Ls = Math.sqrt(d * d - 4 * R * R); }
      const a1 = R * md(k1 * (t - A[2])), a2 = R * md(k2 * (B[2] - t)), L = a1 + Ls + a2;
      if (!best || L < best.L) best = { L, k1, k2, a1, a2, Ls, t };
    }
    const b = best, g1 = { x: A[0], z: A[1], y: A[2], k: b.k1, R, L: b.a1 }, p1 = this.arc(g1, b.a1), g2 = { x: p1[0], z: p1[1], y: b.t, k: 0, L: b.Ls };
    return [g1, g2, { x: p1[0] + Math.sin(b.t) * b.Ls, z: p1[1] + Math.cos(b.t) * b.Ls, y: b.t, k: b.k2, R, L: b.a2 }].filter(g => g.L > 1e-6);
  },
  // the day of the cycle the machine of block (bx, bz) sets off for operation op, as start() counts it for its plots
  base(bx, bz, op) { const F = FARM; return hash2(bx, bz, this.w.T.s + 150) * F.L + (op === 3 ? F.shift : 0) + [0, F.plough, F.sow, 0][op]; },
  // where the machine of plan P is meant to be at world time T (hours): s along its way, v its pace (cells a second of the clock), on —
  // working a field, n — the number of the cycle (a machine is one per cycle); null outside its window
  sOf(P, T) {
    const F = FARM, G = this.g, L = F.L, f = P.f, m = f.length, base = this.base(P.bx, P.bz, P.op), day = T / 24;
    let u = ((day - base) % L + L) % L, n = Math.floor((day - base) / L); if (u > L - F.pre) { u -= L; n++; }
    const t = i => f[i].j * F.gap, ps = 1 / (24 * HOUR_S);
    if (u < t(0) - F.pre || u > t(m - 1) + G.H + F.post) return null;
    if (u < t(0)) return { s: 0, v: 0, on: 0, n };
    for (let i = 0; i < m; i++) {
      if (u < t(i) + G.H) return { s: f[i].s + (u - t(i)) / G.H * G.LEN, v: G.LEN / G.H * ps, on: 1, n };
      if (i + 1 < m && u < t(i + 1)) { const D = t(i + 1) - t(i) - G.H, C = f[i + 1].s - f[i].s - G.LEN; return { s: f[i].s + G.LEN + (u - t(i) - G.H) / D * C, v: C / D * ps, on: 0, n }; }
    }
    return { s: P.W.L, v: 0, on: 0, n };
  },
  // the work of a machine as a farmer's day sees it (Folk): the block, the operation and the window in world hours, from the key alone
  crew(key) {
    const k = key.split(':'), bx = +k[1], bz = +k[2], op = +k[3], n = +k[4], P = this.plan(bx, bz, op); if (!P) return null;
    const F = FARM, d0 = this.base(bx, bz, op) + n * F.L;
    return { bx, bz, op, t0: (d0 + P.f[0].j * F.gap - F.pre) * 24, t1: (d0 + P.f[P.f.length - 1].j * F.gap + this.g.H + F.post) * 24 };
  },
  // the machine of a block at time T for operation op: where it is meant to be, or null (the tests and the shots ask this)
  machine(gx, gz, op, T) {
    const b = Field.block(this.w.T, gx, gz, _fsb), P = this.plan(b.bx, b.bz, op); if (!P) return null;
    const q = this.sOf(P, T); if (!q) return null;
    const a = P.W.at(q.s); let o = P.f[0].o; for (const e of P.f) if (e.s <= q.s) o = e.o;
    return { x: a[0], z: a[1], yaw: a[2], s: q.s, on: q.on, n: q.n, o };
  },
  // one frame of a machine's driver (Town.update)
  drive(c, dt, p) {
    const P = c.fp, q = this.sOf(P, this.T), mine = q && 'farm:' + P.bx + ':' + P.bz + ':' + P.op + ':' + q.n === c.fk, W = P.W;
    const sc = mine ? q.s : c.fg && c.fg.s > W.L / 2 ? W.L : 0, G = c.fg || (c.fg = { W, s: sc, v: 0, o: PILOT_TR });   // out of its window: it waits at the end (or the start) of its way
    c.fon = mine && q.on && W.on(G.s);
    if (Drive.tr && Drive.tr.u.car === c) { c.v = 0; return; }   // the player climbs in or out
    if (!Pilot.near(c)) { Pilot.off(c); G.s = sc; G.M = null; G.re = 0; G.wait = 0; c.v = mine ? q.v : 0; this.put(c, W, sc, dt); return; }
    if (G.re) { G.re = 0; G.M = null; G.wait = 0; G.s = Pilot.proj(W, c.x, c.z, sc, 300, 300); }   // after the player drove it: back from the point of its way nearest to it
    const lag = sc - G.s, K = Vcls.get(c);
    G.v = lag < -.5 ? 0 : clamp((mine ? q.v : 0) + lag * FARM.catch, 0, K.top * .75);   // its pace, and a little faster while it is behind
    Pilot.go(c, G, dt);
  },
  // a machine further away: on the clock, its front axle on the way (the rear one trailing), on the ground
  put(c, W, s, dt) {
    const g = Kin.geo(c), a = W.at(s + (g.rs ? g.ar : g.af)); Kin.track(c, a[0], a[1], a[2], !!g.rs, dt);   // (rear-wheel steering: the front axle is the pivot, the rear one trails it)
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.len * .35, T = this.w.T;
    const gy = (x, z) => Ground.road(x, z, c.y), gf = gy(c.x + fx * hl, c.z + fz * hl), gr = gy(c.x - fx * hl, c.z - fz * hl), e = dt ? Math.min(1, dt * 10) : 1;
    const hw = c.wid * .35, gL = gy(c.x - fz * hw, c.z + fx * hw), gR = gy(c.x + fz * hw, c.z - fx * hw), k = dt ? Math.min(1, dt * 6) : 1;   // (and across: a wide machine on a side slope leans with it, so the physics takes it over as it stands, Pilot.near)
    c.y += ((gf + gr) / 2 - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (c.tilt || 0)) * k; c.bank = (c.bank || 0) + (clamp(Math.atan2(gR - gL, hw * 2), -.45, .45) - (c.bank || 0)) * k; c.dist += Math.abs(c.v) * dt;
    if (c.veh.tl && Town.loaded(c.x, c.z)) Drive.lift(c, dt, !c.fon);
    Town.place(c, dt);
  },
  // a new machine with its driver where the clock has it
  make(key, P, q) {
    if (!Town.it(FARM_MACH[P.op])) return null;
    const a = P.W.at(q.s), seed = (hash2(P.bx * 7 + P.op, P.bz, this.w.T.s + 160 + q.n) * 4294967296) >>> 0;
    const c = Town.build(FARM_MACH[P.op], a[0], a[1], a[2], { R: RNG(seed), seed, solo: true, farm: key }); if (!c) return null;
    Object.assign(c, { mode: 'farm', fk: key, fp: P, v: 0, edge: false, dir: 1, empty: false });
    c.y = Spawn.level(c, a[0], a[1]); this.put(c, P.W, q.s, 0); return Spawn.track(c);   // its rows are its track (71_spawn.js)
  },
  // the machines around the player: made where the clock has them once they come within FARM.see on loaded land; one the player took
  // before a reload comes back from the save with its key (Town.revive) and is not made twice
  machines(p) {
    const R = FARM.see, T = this.T, want = this.seen, t0 = now(), bud = !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok ? 2 : 1e9;
    want.clear();
    let miss = 0;
    const [X0, Z0, X1, Z1] = Field.span(p.x - R, p.z - R, p.x + R, p.z + R);
    for (let bz = Z0; bz <= Z1; bz++) for (let bx = X0; bx <= X1; bx++)
      for (let op = 0; op < 4; op++) {
        const pk = bx + ':' + bz + ':' + op;
        if (!this.plans.has(pk) && now() - t0 > bud) { miss = 1; continue; }
        const P = this.plan(bx, bz, op);
        if (P === undefined) { miss = 1; continue; }
        if (!P) continue;
        const q = this.sOf(P, T); if (!q) continue;
        const key = 'farm:' + bx + ':' + bz + ':' + op + ':' + q.n; want.add(key); if (this.cars.has(key)) continue;
        let c = Town.cars.find(c => c.fk === key); if (c) { c.fp = P; this.cars.set(key, c); continue; }
        const who = FarmFolk.ready(bx, bz);   // (who drives it is asked for at once, while its land may still be loading: the farmers of the village of these fields, 79_farm_folk.js)
        const a = P.W.at(q.s); if (Math.hypot(a[0] - p.x, a[1] - p.z) > R || !Town.loaded(a[0], a[1])) continue;
        if (!who) continue;   // not known yet: no machine rather than one with somebody else at the wheel
        c = this.make(key, P, q); if (c) this.cars.set(key, c);
      }
    // gone: out of its window or out of reach, and nobody is looking (a machine the player rides or left somewhere is theirs to leave)
    for (const [key, c] of this.cars) {
      const i = Town.cars.indexOf(c); if (i < 0) { this.cars.delete(key); continue; }
      if (c.mode !== 'farm' || Walk.ride && Walk.ride.car === c) continue;
      if (miss && Math.hypot(c.x - p.x, c.z - p.z) < R + 60) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z); if (want.has(key) ? d < R + 60 : d < Pilot.R) continue;
      Town.cars.splice(i, 1); this.cars.delete(key);
    }
    this.n = this.cars.size;
  },
  drop() { for (const c of this.cars.values()) { const i = Town.cars.indexOf(c); if (i >= 0 && c.mode === 'farm') Town.cars.splice(i, 1); } this.cars.clear(); },
  update(dt, p, on) {
    const w = this.w; this.T = Life.T; if (!w || !w.inf || !w.T) { if (this.cars.size) this.drop(); return; }
    // the columns of fields around: a changed look is made again
    if ((this.chk -= dt) <= 0) {
      this.chk = .5; const T = this.T, R = FARM.R, pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
      const t0 = now(), bud = !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok ? 2 : 1e9;
      for (let cz = pcz - R; cz <= pcz + R; cz++) for (let cx = pcx - R; cx <= pcx + R; cx++) {
        const key = ckey(cx, cz), col = w.cols.get(key); if (!col || !col.ready || col.mod) continue;
        let c = this.cs.get(key);
        if (!c) {
          if (now() - t0 > bud || w.readyAt && !w.readyAt(cx * 16, cz * 16, cx * 16 + 15, cz * 16 + 15)) continue;
          const m = this.mask(cx, cz); c = { m, s: m ? this.sig(w.T, cx, cz, m, col.fT != null ? col.fT : T) : 0 };
          if (this.cs.size > 40000) this.cs.clear(); this.cs.set(key, c);
        }
        if (!c.m) continue; const v = this.sig(w.T, cx, cz, c.m, T); if (v !== c.s) { c.s = v; if (!this.qs.has(key)) { this.qs.add(key); this.q.push([cx, cz, (cx - pcx) ** 2 + (cz - pcz) ** 2]); } }
      }
      if (this.q.length > 1) this.q.sort((a, b) => a[2] - b[2]);
    }
    if (this.q.length) { const [cx, cz] = this.q.shift(); this.qs.delete(ckey(cx, cz)); w.regen(cx, cz); }
    // the machines of the blocks around (vehicles of the street, see machines)
    if (on && Town.ready()) this.machines(p); else if (this.cars.size) this.drop();
    // what the field one stands in is doing
    if (on && !p.fly) this.tell(p);
  },
  tell(p) {
    const w = this.w, x = Math.floor(p.x), z = Math.floor(p.z), o = this.plot(w.T, x, z, {}), k = this.field(o.gx, o.gz);
    if (k === undefined) return;
    const key = k ? o.gx + ':' + o.gz : ''; if (key === this.said) return; this.said = key; if (!k) return;
    const a = this.at(w.T, x, z, this.T), F = FARM, d = n => Math.max(1, Math.round(n));
    const name = [0, tr('Пшеница', 'Wheat'), tr('Рожь', 'Rye'), tr('Подсолнухи', 'Sunflowers'), tr('Лаванда', 'Lavender'), tr('Пшеница', 'Wheat'), tr('Луг на сено', 'A hay meadow')][k];
    const left = F.L - a.u, msg = k === 6 ? (a.st === 0 ? tr('🌼 {0}: косят прямо сейчас', '🌼 {0}: the mowing is on right now', name)
        : a.st === 1 && !this.hayStep(6, a.u) ? tr('🌿 {0}: скошено, сено сохнет в валках', '🌿 {0}: mown, the hay dries in windrows', name)
        : a.st === 1 || this.stacks(o.gx, o.gz, w.T.s) && a.g < 2 / 3 ? (this.stacks(o.gx, o.gz, w.T.s) ? tr('🌾 {0}: сено сметано в стога', '🌾 {0}: the hay is built into stacks', name) : tr('🌾 {0}: сено скатано в рулоны', '🌾 {0}: the hay is rolled into bales', name))
        : tr('🌼 {0}: трава снова растёт, покос через {1## день|# дня|# дней|# дня}', '🌼 {0}: the grass grows again, the mowing in {1## day|# days}', name, d(left)))
      : a.st === 0 ? tr('🌾 {0}: убирают прямо сейчас', '🌾 {0}: the harvest is on right now', name)
      : a.st === 1 ? tr('🌾 {0}: убрано, через {1## день|# дня|# дней|# дня} снова поднимется', '🌾 {0}: harvested; it grows again in {1## day|# days}', name, d(F.grow - a.u))
      : a.st === 2 ? tr('🚜 {0}: вспахано, скоро сев', '🚜 {0}: ploughed, the sowing comes soon', name)
      : a.st === 3 ? tr('🌱 {0}: посеяно, всходы через {1## день|# дня|# дней|# дня}', '🌱 {0}: sown, it comes up in {1## day|# days}', name, d(F.grow - a.u))
      : tr('🌾 {0}: растёт, уборка через {1## день|# дня|# дней|# дня}', '🌾 {0}: growing, the harvest in {1## day|# days}', name, d(left));
    toast(k === 3 || k === 4 ? msg + ' · ' + tr('🐝 опыление {0}%', '🐝 pollination {0}%', Math.round(Bloom.yield(w.T, o.gx, o.gz) * 100)) : msg, 3500);
  },
};
const B_STEM = L => L.B.stem, B_TUFT = L => L.B.tuft;
