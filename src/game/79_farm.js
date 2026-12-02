// ---------- the farming year: fields are sown, grow, ripen and are harvested by the clock of the world ----------
// Fields (Terr.crop, worlds since GENV.gw 3) are plots of 64 × 112 cells laid like bricks. In worlds since gw 41 (FARM_GW) a plot is not a picture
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
//   changed made again (Land.regen, at most one a frame), and places the machines (Fauna members of their own, like the night life).
// Far tiles keep the colours of the crop: they are cached by the seed and are too coarse to show a front.
// the machine of each operation: harvest, ploughing, sowing, mowing (the plough and the mower are the work tractors of 96_work.mjs)
const FARM_MACH = ['combine', 'tractor_plow', 'tractor', 'tractor_mower'];
const FARM_GW = 41;
const FARM = { L: 8, H: .06, dry: .4, roll: .1, stacks: .35, wrap: .25, gap: .09, plough: 1.5, sow: 2.2, grow: 3, ripe: 6, shift: 4, S1: 110, TURN: 15.5 * Math.PI, R: 12, see: 220 };
FARM.LEN = 2 * FARM.S1 + FARM.TURN;
const _fp = { gx: 0, gz: 0, x0: 0, z0: 0, k: 0, st: 0, g: 0, u: 0 };
const Farm = {
  T: 0, w: null, fit: new Map(), cs: new Map(), fields: new Map(), q: [], qs: new Set(), mem: new Map(), seen: new Set(), said: '', chk: 0, n: 0,
  reset(w) { this.w = w; this.fit = new Map(); this.cs = new Map(); this.fields = new Map(); this.q = []; this.qs.clear(); this.said = ''; this.drop(); },
  drop() { if (this.mem.size) Fauna.list = Fauna.list.filter(c => c.ext !== this); this.mem.clear(); },
  on(T) { return T.gw >= FARM_GW; },
  // the plot of cell (x, z) into o: its grid place and its corner (inside the balk)
  plot(x, z, o) { const gz = Math.floor(z / 112), sh = (gz & 1) * 32, gx = Math.floor((x + sh) / 64); o.gx = gx; o.gz = gz; o.x0 = gx * 64 + 2 - sh; o.z0 = gz * 112 + 2; return o; },
  kind(gx, gz, s) { return 1 + Math.floor(hash2(gx, gz, s + 141) * 6); },   // as Terr.crop picks it
  // the day of the cycle the machine of the plot's block starts on it (days); meadows and lavender run half a cycle later with a tractor
  start(gx, gz, s, k) {
    const bx = Math.floor(gx / 4), bz = Math.floor(gz / 3), r = gz - bz * 3, c = gx - bx * 4, j = r * 4 + (r & 1 ? 3 - c : c);
    return hash2(bx, bz, s + 150) * FARM.L + j * FARM.gap + (k === 4 || k === 6 ? FARM.shift : 0);
  },
  // how far along its way the machine is when it passes cell (x, z) of the plot: 0 … 1
  pass(x, z, o) {
    const f = clamp((z - o.z0) / FARM.S1, 0, 1);
    return (x - o.x0 < 31 ? f * FARM.S1 : FARM.S1 + FARM.TURN + (1 - f) * FARM.S1) / FARM.LEN;
  },
  // the state of cell (x, z) at world time T (hours) into _fp: k kind, st stage, g 0…1 within the stage, u day of the cycle.
  // Stages: 0 ripe and standing, 1 stubble (mown), 2 ploughed, 3 sown, 4 growing, 5 ripening
  at(x, z, s, T) {
    const o = this.plot(x, z, _fp), k = o.k = this.kind(o.gx, o.gz, s), F = FARM, L = F.L;
    const u = o.u = ((T / 24 - this.start(o.gx, o.gz, s, k)) % L + L) % L, d = F.H * this.pass(x, z, o);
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
  code(x, z, s, T) { const o = this.at(x, z, s, T); return o.st * 8 + (o.st === 4 ? Math.floor(o.g * 3) : o.st === 5 ? Math.floor(o.g * 6) : o.st === 1 ? this.hayStep(o.k, o.u) : o.st === 3 ? +(o.u > FARM.sow + .5) : 0); },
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
    const FF = L.ffx(), P = this.pal(L), o = this.at(x, z, L.T.s, this.T), st = o.st;
    if (k === 4) return FF.g[4];
    if (k === 6) return st === 1 ? P.mown : FF.g[6];
    if (st === 1) return P.stub; if (st === 2) return FF.g[5]; if (st === 3) return P.sown;
    if (k === 3) return FF.g[3];
    return st === 4 || st === 5 && o.g < .5 ? FF.g[2] : FF.g[k === 2 ? 2 : 1];
  },
  // the plants of a field cell (Land.gen): h ground height, r the cell's random number
  plant(L, x, z, h, r, put) {
    const FF = L.ffx(), P = this.pal(L), o = this.at(x, z, L.T.s, this.T), st = o.st, k = o.k === 5 ? 1 : o.k;
    const g = st === 4 ? (Math.floor(o.g * 3) + .5) / 3 : st === 5 ? (Math.floor(o.g * 6) + .5) / 6 : o.g;   // the middle of the step code() tells
    const col = (n, id, top) => { for (let j = 0; j < n; j++) put(x, h + j, z, id, true); if (top) put(x, h + n, z, top, true); };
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
      const full = 5 + (r * 100 & 1);
      if (st === 4) { const n = Math.max(1, Math.round(full * (.25 + .75 * g))); col(n, B_STEM(L), g > .6 ? P.bud : 0); if (g > .5) put(x + 1, h + Math.max(1, n >> 1), z, B_TUFT(L), true); return; }
      const dry = st === 0 || hash2(x, z, 911) < g * 1.6 - .6;
      col(full, B_STEM(L), dry ? (hash2(x, z, 915) < Bloom.yield(L.T, o.gx, o.gz) ? FF.sunc : P.pale) : FF.sun);   // a head no bee visited sets no seed (79_bloom.js)
      put(x + 1, h + 2 + (r * 50 & 1), z, B_TUFT(L), true); if (!dry && r < .3) put(x, h + full, z - 1, FF.sunc, true);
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
    else if (r < (tall ? .42 : .14)) { put(x, h, z, r < .2 ? FF.tall : FF.tall2 || FF.tall, true); if (tall && r < .16) put(x, h + 1, z, FF.tall, true); }
  },
  // the bales and stacks of a plot: kind 6 a hay meadow, else straw on stubble. Draws the part over cell (x, z) and says if there was one.
  // Round bales (1.4 m across, 1.2 m wide) lie one in a 12 × 16 square, their axis along x or z; a stack (3.2 m across, 3.4 m high on
  // a pole) stands one in a 20 × 27 square. Whether they are there goes by the day of the plot's cycle, so each is whole or not at all.
  hay(L, x, z, h, put, k) {
    const s = L.T.s, o = this.at(x, z, s, this.T), X = x - o.x0, Z = z - o.z0, gx = o.gx, gz = o.gz, P = this.pal(L);
    if (X < 0 || Z < 0 || X >= 60 || Z >= 108) return false;
    const stack = k === 6 && this.stacks(gx, gz, s);
    if (stack) {
      const i = Math.floor(X / 20), j = Math.floor(Z / 27), H1 = hash2(gx * 8 + i, gz * 8 + j, s + 927); if (j > 3 || H1 > .6) return false;
      const cx = o.x0 + i * 20 + 8 + Math.floor(H1 * 7) % 4, cz = o.z0 + j * 27 + 11 + Math.floor(H1 * 31) % 5, R = 7.5 + H1 * 2.5, d = Math.hypot(x - cx, z - cz); if (d > R) return false;
      const u = o.u; if (u < FARM.H + FARM.dry || u >= FARM.grow + (FARM.L - FARM.grow) * 2 / 3) return false;   // till the grass is two thirds grown (a step of code())
      if (!this.fits(L.T, cx, cz, Math.ceil(R), Math.ceil(R), k)) return false;
      const Hs = 14 + H1 * 6, n = Math.max(1, Math.round(Hs * Math.pow(1 - Math.pow(d / R, 2.2), .55)));
      for (let y = 0; y < n; y++) put(x, h + y, z, y > n - 3 || y > Hs * .55 && hash2(x, z + y, 929) < .35 ? P.old : P.stack, true);   // weathered on the top
      if (d < .8) for (let y = 0; y < 4; y++) put(x, h + n + y, z, P.pole, true);
      return true;
    }
    const i = Math.floor(X / 12), j = Math.floor(Z / 16), H1 = hash2(gx * 8 + i, gz * 8 + j, s + 931); if (j > 5 || H1 > .5) return false;
    const ax = hash2(gx, gz + j, s + 933) < .5, cx = o.x0 + i * 12 + 5 + Math.floor(H1 * 11) % 3, cz = o.z0 + j * 16 + 7 + Math.floor(H1 * 23) % 3;
    const a = ax ? x - cx : z - cz, b = ax ? z - cz : x - cx; if (a < -3 || a > 2 || b < -3 || b > 3) return false;   // a along the axis, b across
    if (this.hayStep(k, o.u) !== 1 || o.u >= FARM.grow || !this.fits(L.T, cx, cz, 3, 3, k)) return false;
    const film = k === 6 && hash2(gx, gz, s + 935) < FARM.wrap, end = a === -3 || a === 2;
    const body = film ? P.film : k === 6 ? P.hay : P.straw2, rim = film ? P.filmE : k === 6 ? P.hayE : P.strawE;
    for (let y = 0; y <= 6; y++) { const q = b * b + (y - 3) * (y - 3); if (q > 11.5) continue; put(x, h + y, z, end && Math.round(Math.sqrt(q)) & 1 ? rim : body, true); }   // the rolled layers show on the ends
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
        && !T.props(x0 - 6, z0 - 6, x1 + 6, z1 + 6, []).some(t => d(t) < 6 + (t.d || 0) + r) && !(T.gw >= RARE_GW ? T.lairs(x0, z0, x1, z1, []) : T.lairs0(x0, z0, x1, z1, [])).some(t => d(t) < 6 + r);   // (the rare homes since they are drawn)
    }
    T.q = q; WL = wl0; if (this.fit.size > 4096) this.fit.clear(); this.fit.set(key, v); return v;
  },
  // ---- the page side ----
  // is the plot a field (Terr.crop at its middle, on dry land), and of what kind: 0 none
  field(gx, gz) {
    const key = ckey(gx, gz); let k = this.fields.get(key); if (k !== undefined) return k;
    const T = this.w.T, q = T.q, wl0 = WL, sh = (gz & 1) * 32, x = gx * 64 + 33 - sh, z = gz * 112 + 57; T.q = 0; const h = T.at(x, z); k = h >= T.wl + 1 && !T.pool && !T.rk ? T.crop(x, z, T.b, T.m, T.f) : 0; T.q = q; WL = wl0;   // Terr.crop does not look at the water: a plot under a lake is no field
    if (this.fields.size > 20000) this.fields.clear(); this.fields.set(key, k); return k;
  },
  // which of 16 sample cells of a column are fields (a bit each), worked out once per column
  mask(cx, cz) {
    const T = this.w.T, q = T.q, wl0 = WL; let m = 0; T.q = 0;
    for (let i = 0; i < 16; i++) { const x = cx * 16 + (i & 3) * 4 + 2, z = cz * 16 + (i >> 2) * 4 + 2, h = T.at(x, z); if (!T.flat && h >= WL + 2 && !T.rk && !T.sand && !T.pool && T.crop(x, z, T.b, T.m, T.f)) m |= 1 << i; }
    T.q = q; WL = wl0; return m;
  },
  sig(cx, cz, m, s, T) { let v = 0; for (let i = 0; i < 16; i++) if (m >> i & 1) v = (v * 31 + this.code(cx * 16 + (i & 3) * 4 + 2, cz * 16 + (i >> 2) * 4 + 2, s, T)) | 0; return v; },
  // the machine of a block at time T for operation op (0 harvest, 1 ploughing, 2 sowing, 3 mowing): where it is, or null
  machine(gx, gz, op, T) {
    const s = this.w.T.s, bx = Math.floor(gx / 4), bz = Math.floor(gz / 3), F = FARM, L = F.L, mead = op === 3;
    const t0 = [0, F.plough, F.sow, 0][op], ok = k => mead ? k === 4 || k === 6 : k && k !== 4 && k !== 6;
    const day = T / 24, base = hash2(bx, bz, s + 150) * L + (mead ? F.shift : 0) + t0, u = ((day - base) % L + L) % L;
    if (u > 12 * F.gap) return null;
    const pl = j => { const r = Math.floor(j / 4), c = r & 1 ? 3 - (j & 3) : j & 3; return [bx * 4 + c, bz * 3 + r]; };
    const corner = j => { const [px, pz] = pl(j); return this.plot(px * 64 + 40 - (pz & 1) * 32, pz * 112 + 50, {}); };
    let jp = -1, jn = -1;   // the last plot of its kind it started, the next one
    for (let j = 0; j < 12; j++) { if (!ok(this.field(...pl(j)))) continue; if (j * F.gap <= u) jp = j; else { jn = j; break; } }
    if (jp < 0) return null;
    const o = corner(jp), v = u - jp * F.gap;
    if (v < F.H) {   // on the plot: up the first strip, the U-turn, down the second
      const S = v / F.H * F.LEN, cx = o.x0 + 31;
      if (S < F.S1) return { x: o.x0 + 15.5, z: o.z0 + S, o };
      if (S < F.S1 + F.TURN) { const a = (S - F.S1) / 15.5; return { x: cx - 15.5 * Math.cos(a), z: o.z0 + F.S1 + 15.5 * Math.sin(a), o }; }
      return { x: o.x0 + 46.5, z: o.z0 + F.S1 - (S - F.S1 - F.TURN), o };
    }
    if (jn < 0) return null;   // its last field done: gone home
    // between fields: across the balks to where the next one starts
    const o2 = corner(jn), f = (v - F.H) / ((jn - jp) * F.gap - F.H), ax = o.x0 + 46.5, az = o.z0;
    return { x: ax + (o2.x0 + 15.5 - ax) * f, z: az + (o2.z0 - az) * f, o: o2 };
  },
  keep(key, id) { return Night.keep.call(this, key, id); },
  update(dt, p, on) {
    const w = this.w; this.T = Life.T; if (!w || !w.inf || !this.on(w.T)) { if (this.mem.size) this.drop(); return; }
    // the columns of fields around: a changed look is made again
    if ((this.chk -= dt) <= 0) {
      this.chk = .5; const s = w.T.s, T = this.T, R = FARM.R, pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
      for (let cz = pcz - R; cz <= pcz + R; cz++) for (let cx = pcx - R; cx <= pcx + R; cx++) {
        const key = ckey(cx, cz), col = w.cols.get(key); if (!col || !col.ready || col.mod) continue;
        let c = this.cs.get(key); if (!c) { const m = this.mask(cx, cz); c = { m, s: m ? this.sig(cx, cz, m, s, col.fT != null ? col.fT : T) : 0 };   // as it was drawn: a column made before a jump of the clock is made again
        if (this.cs.size > 40000) this.cs.clear(); this.cs.set(key, c); }
        if (!c.m) continue; const v = this.sig(cx, cz, c.m, s, T); if (v !== c.s) { c.s = v; if (!this.qs.has(key)) { this.qs.add(key); this.q.push([cx, cz, (cx - pcx) ** 2 + (cz - pcz) ** 2]); } }
      }
      if (this.q.length > 1) this.q.sort((a, b) => a[2] - b[2]);
    }
    if (this.q.length) { const [cx, cz] = this.q.shift(); this.qs.delete(ckey(cx, cz)); w.regen(cx, cz); }
    // the machines of the blocks around
    this.seen.clear(); this.n = 0;
    if (on) {
      const R = FARM.see, T = this.T;
      for (let bz = Math.floor((p.z - R) / 336); bz <= Math.floor((p.z + R) / 336); bz++) for (let bx = Math.floor((p.x - R + 32) / 256); bx <= Math.floor((p.x + R + 32) / 256); bx++)
        for (let op = 0; op < 4; op++) {
          const m = this.machine(bx * 4, bz * 3, op, T); if (!m || Math.hypot(m.x - p.x, m.z - p.z) > R) continue;
          if (!Fauna.loaded(m.x, m.z)) continue;
          const c = this.keep('farm:' + bx + ':' + bz + ':' + op, FARM_MACH[op]); if (!c) continue; c.inst.tu = 0;   // the plough or the mower lowered: at work (79_till.js)
          const y = Fauna.drop(m.x, (c.new ? this.w.T.at(m.x, m.z) : c.y) + 8, m.z); if (y == null) continue;
          Night.place(c, m.x, y, m.z, dt, true); c.at += dt; this.n++;
        }
    }
    if (this.mem.size > this.seen.size) for (const [k, c] of this.mem) if (!this.seen.has(k)) { this.mem.delete(k); const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); }
    // what the field one stands in is doing
    if (on && !p.fly) this.tell(p);
  },
  tell(p) {
    const w = this.w, x = Math.floor(p.x), z = Math.floor(p.z), o = this.plot(x, z, {}), k = this.field(o.gx, o.gz);
    const key = k ? o.gx + ':' + o.gz : ''; if (key === this.said) return; this.said = key; if (!k) return;
    const a = this.at(x, z, w.T.s, this.T), F = FARM, d = n => Math.max(1, Math.round(n));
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
