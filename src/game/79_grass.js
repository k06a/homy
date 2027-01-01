// ---------- grass that feels who goes through it: it bends away from walkers, feet and wheels trample it into trails that grow back ----------
// Two cheap halves, no blade is simulated (the split of responsive grass in games: a bend worked out per blade from colliders on the GPU,
// Jahrmann & Wimmer 2017, Ghost of Tsushima 2020; and a lasting trampled state that recovers with time, kept here per cell of the land):
//  - bending is only a picture: the nearest walkers (people, players, animals) go to the main vertex shader as up to GRASS.np circles
//    (uPart, 20_gl.js); every stem whose root is inside a circle tilts away from it about its root as one rigid column of cells (the wind
//    byte of its vertices is its height above the root, see greedyQuads). When the walker has gone, it stands up again: nothing is stored;
//  - trampling is the lasting half, and it is one mechanism for everything that touches the ground: a tyre of any vehicle and the feet
//    of anyone who walks (the player, townsfolk, workers, police, animals heavy enough: GRASS.heavy) mark the cells they go over (mark);
//    such a mark is a few records, one per flattened cell: x, y, z and the world time it was flattened (Life.T). Everything else follows
//    from them and the world clock. A tyre lays the plants flat (the cell it runs in and the next one: grass bends aside), the body of the
//    vehicle (its whole outline, see wheels) leaves them as high as its clearance; then they come back one cell up per GRASS.grow world
//    hours, a rut keeps the trodden colour of its ground until its plants are all back, and the record is gone. Plants are blocks of the land (the soft ones right over the ground),
//    so a track is written into the column data directly (never Land.set: not an edit, not saved, not sent), and the same record puts it back
//    into a column made again by the generator (Grass.got: a column that comes from the generator or from a worker, or a regen).
// Bare soft ground keeps prints the same way (no plants, only the ground block changes colour): snow, sand, mud and soft earth (not the
// plain earth of dirt roads), each for its own number of steps (GRASS.snow, sand, dirt); a tyre's print is as wide as its tread (veh.tw), the
// body leaves none.
// Every wheel of every vehicle on the ground flattens what it rolls over (the player, traffic, buses, the taxi, the police, repair trucks,
// trailers): the cells under its tyres from the wheel's place last frame to now. A vehicle that another player drives is not rolled here:
// that player sends the cells (Net 'gt': the world time and the cells), so the track is the same cell for cell for everybody, and its
// regrowth too, since it only reads the shared world clock. The records live in the Ent store (they survive a reload and come with the world
// to a guest who joins).
const GRASS_GROUND = new Set([MAT.grass, MAT.dirt, MAT.sand, MAT.stone]);   // what a mushroom grows on
const GRASS = {
  grow: 60 / HOUR_S,   // world hours per cell of regrowth: one minute of a day
  np: 8,               // walkers in the shader
  near: 48,            // cells from the camera to a walker that parts the grass
  up: 12,              // plant cells over the ground that a wheel flattens (a sunflower is six, reeds up to ten)
  tall: 16,            // plant cells of one plant at most: a reed on the bed of a lake is taller than one on land by the depth, and goes down whole
  under: 1,            // plant cells that stay standing under the body of a vehicle (its clearance)
  again: .06,          // world hours: a cell flattened again sooner is not written again (the rear wheels run in the front ones' track)
  flush: .2,           // seconds between writes of new tracks into the land (all the cells of a stretch remesh at once)
  send: .3,            // seconds between messages with the cells of the player's own vehicle
  far: 220,            // cells from the player: vehicles further away leave no tracks (nobody would see them)
  feet: 96,            // cells from the player: walkers further away leave no trails (a trail one or two cells wide is not seen further)
  foot: .7,            // cells: the half width of a person's trail (one or two cells wide); an animal's grows with its size
  heavy: 2,            // cells: a walker at least this tall tramples (a person, a dog, a deer; not a cat, a hare or a hen)
  shroom: 60,          // blocks of a small mushroom (a cluster of them) at most: a bigger one is a mushroom tree or a giant, and breaks for good (Crash)
  sh: 32,              // the flag of a mushroom record in c (the store, the net)
  // bare soft ground keeps a tyre's print (no plants on it) this many steps of GRASS.grow: snow fills in, sand and earth dry and blow over
  snow: 6, sand: 3, dirt: 4,
};
const Grass = {
  L: null, cells: new Map(), byCol: new Map(), bare: new Set(), tint: new Map(), pend: [], out: [], sm: new Map(), fT: 0, sT: 0, gT: 0, on: 1, pt: 1,   // on: tracks, pt: parting (switches for tests)
  part: new Float32Array(GRASS.np * 4), hist: [],
  reset(w) { this.L = w && w.cols ? w : null; this.cells = new Map(); this.byCol = new Map(); this.bare = new Set(); this.tint = new Map(); this.sm = new Map(); this.pend = []; this.out = []; this.fT = this.sT = this.gT = 0; this.part.fill(0); this.hist = []; },
  key(x, z) { return (x + 16777216) * 33554432 + (z + 16777216); },
  // every mark runs out at once: the land is again what the generator and the edits made of it (the world clock far ahead does the same
  // one mark at a time). For whoever compares the land with the generator: a mark is not a change of the world, it lies on top of it
  heal() { for (const r of [...this.cells.values()]) { this.unshow(r); this.drop(r); } this.pend = []; },
  T() { return Life.T; },
  // how many steps of regrowth a record has had: c + age plant cells of it stand (c: 0 a rut, GRASS.under under a body)
  age(r, T) { return T > r.t ? Math.floor((T - r.t) / GRASS.grow + 1e-9) : 0; },
  // ---- a wheel rolls over the cell (x, z) at the height y (the bottom of the vehicle), at the world time T; src: 0 a vehicle every device
  // rolls itself (traffic, services), 1 the player's own (its cells go to the others), 2 from another player or from the store ----
  // c: the plant cells left standing (0 under a tyre, GRASS.under under the body)
  // c | GRASS.sh: a small mushroom knocked down (Grass.knock): y is its ground, its stems and caps go and grow back like plants
  mark(x, y, z, T, src, c = 0) {
    const sh = c & GRASS.sh ? 1 : 0, tk = c & TILL_KM, tv = c & TILL_V ? 1 : 0; c &= GRASS.sh - 1;
    x = Math.floor(x); z = Math.floor(z); y = Math.floor(y + .5); const k = this.key(x, z);
    if (!tk && this.bare.has(k)) return;
    let r = this.cells.get(k);
    if (r && (tk || r.tk)) {   // the work of a tool (79_till.js): the newest tool takes the cell, a wheel leaves it as it is
      if (!tk || r.tk === tk && r.v === tv && T - r.t < TILL.again) return;
      this.unshow(r); this.drop(r); r = null;
    }
    if (r && sh && !r.sh) { if (r.ap && r.ids.length) return; this.unshow(r); this.drop(r); r = null; }   // a wheel got to the foot of the mushroom first: its track gives way
    if (r) {   // flattened again: the lower of the two wins (a body over a fresh rut leaves the rut as it is)
      const was = r.c + this.age(r, T); if (c > was || c === was && T - r.t < GRASS.again) return;
      r.t = Math.max(r.t, T); r.c = c;
    } else { r = { x, y, z, t: T, c, k, ap: 0, sh, tk, v: tv, ck: ckey(x >> 4, z >> 4) }; this.cells.set(k, r); let s = this.byCol.get(r.ck); if (!s) this.byCol.set(r.ck, s = new Set()); s.add(r); }
    if (src === 1) r.o = 1; if (src === 2) r.keep = 1; this.pend.push(r);
  },
  cw(r) { return r.c | (r.sh ? GRASS.sh : 0) | (r.tk || 0) | (r.v ? TILL_V : 0); },
  cr(c) { c |= 0; return (c & (GRASS.sh | TILL_KM | TILL_V)) | clamp(c & (GRASS.sh - 1), 0, c & TILL_KM ? GRASS.sh - 1 : GRASS.up); },
  drop(r) { this.cells.delete(r.k); const s = this.byCol.get(r.ck); if (s) { s.delete(r); if (!s.size) this.byCol.delete(r.ck); } },
  // the trodden colour of a ground block: darker and a little straw-yellow
  trod(L, g) {
    let t = this.tint.get(g); if (t) return t;
    // a print changes the colour of its ground, never its form: the twin of a shaped block (the slope of a road, 10_shape.js) is the
    // twin of the block it is cut from, cut to the same shape (a whole cube there stood up under the feet as a lump in the road)
    const sc = L.shp ? L.shp[g] : 0; if (sc) { t = Shape.id(L, this.trod(L, Shape.base(L, g)), sc); this.tint.set(g, t); this.tint.set(-t, g); return t; }
    const f = v => Math.max(0, Math.min(255, Math.round(v))), h = v => f(v).toString(16).padStart(2, '0'), R = L.pr[g], G = L.pg[g], B = L.pb[g], m = L.pm[g];
    // grass: darker and a little straw-yellow; snow pressed into ice-grey ruts; sand and earth darker and wetter
    const k = g === L.B.snow ? [.78, .84, .93, 0] : m === MAT.sand ? [.78, .72, .62, 0] : m === MAT.dirt ? [.74, .68, .62, 0] : [.82, .74, .62, 1];
    t = L.bid(m, '#' + h(R * k[0] + 18 * k[3]) + h(G * k[1] + 8 * k[3]) + h(B * k[2])); this.tint.set(g, t); this.tint.set(-t, g); return t;
  },
  // how many steps of GRASS.grow the print of a tyre stays on bare ground of this block (0: it takes none: a road, stone, a floor)
  // (the plain earth of dirt roads and tracks, B.dirt, takes none: their traffic would keep remeshing them; mud and other soft earth do;
  // a block cut to a slope answers as the block it is cut from)
  sv(L, g) { g = Shape.base(L, g); return g === L.B.snow ? GRASS.snow : L.pm[g] === MAT.sand ? GRASS.sand : L.pm[g] === MAT.dirt && g !== L.B.dirt ? GRASS.dirt : 0; },
  // the block at a cell of the land that is there (a question about a neighbour never makes land)
  near: (x, y, z) => { const c = Grass.L.cols.get(ckey(x >> 4, z >> 4)); return c && y >= 0 && y < LSY ? Grass.L.cell(c, (z & 15) << 4 | (x & 15), y) : 0; },
  // ---- a record against its column: the first time it finds the ground and the plants over it, then it shows its age there ----
  show(r, T) {
    const L = this.L; if (!L) return false; const c = L.cols.get(r.ck); if (!c) { r.ap = 0; if (!r.keep) this.drop(r); return false; }   // rolled here where the land is not loaded: nobody sees it
    if (r.tk) return Till.show(this, L, c, r, T);   // furrows, stubble, cleared snow and its banks (79_till.js)
    const o = (r.z & 15) << 4 | (r.x & 15), at = Y => L.cell(c, o, Y);
    if (!r.ap) {
      let gy = -1; for (let Y = r.y + 1; Y >= r.y - 4; Y--) { const id = at(Y); if (id && !L.soft[id] && L.transp[id] !== 2 && !(r.sh && L.shroom[id]) && !(id === L.B.dot && L.stem(r.x, Y, r.z))) { gy = Y; break; } }
      if (gy < 0) { this.drop(r); return false; }   // in the air (a plane taking off, a jump)
      if (c.mod & (1 << (gy >> 4))) { this.drop(r); this.bare.add(r.k); return false; }   // a chunk the player built in: left alone
      const g0 = at(gy), g = this.tint.get(-g0) || g0, ids = [];
      if (r.sh) { let n = 0; for (let i = 1; i <= GRASS.up; i++) { const id = at(gy + i); if (L.shroom[id]) n = ids.push(id); else if (!id && !n) ids.push(0); else break; } ids.length = n; if (!n) { this.drop(r); return false; } }   // a mushroom: its stems and caps (a cap may hang over air beside its stem), up to the first air over them
      else { let n = 0; for (let i = 1; i <= GRASS.tall; i++) { const id = at(gy + i); if (L.plant[id] || id === L.B.dot && L.stem(r.x, gy + i, r.z)) n = ids.push(id); else if (!id) ids.push(0); else break; } ids.length = n; }   // plants up from the ground, and what hangs over it (a sunflower's leaf beside its stalk, the middle of its head)
      const sv = ids.length ? 0 : this.sv(L, g), tk = sv || L.pm[g] === MAT.grass;
      if (!ids.length && (r.c || !tk)) { if (!tk) this.bare.add(r.k); this.drop(r); return false; }   // a road, stone, a floor: no track (and a body over bare ground leaves none)
      r.gy = gy; r.g = g; r.ids = ids; r.sv = sv; r.ap = 1;
      r.wat = null; if (!r.sh) for (let i = 0; i < ids.length; i++) { const w = ids[i] && L.still(r.x, gy + 1 + i, r.z, this.near); if (w) (r.wat || (r.wat = []))[i] = w; else break; }   // the water it stands in, from the bed up: it closes over the plant
    }
    const a = this.age(r, T), n = r.ids.length, st = Math.min(n, r.c + a), rut = !r.c && !r.sh && a <= (n || (r.sv ? r.sv - 1 : 0)), tg = this.trod(L, r.g), hd = this.head(L, r.ids); let ch = 0, y0 = 1e9, y1 = -1;
    const put = (Y, id) => { L.arr(c, Y >> 4)[(Y & 15) << 8 | o] = id; ch++; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; };
    for (let i = 0; i < n; i++) { const Y = r.gy + 1 + i, cur = at(Y), e = r.wat && r.wat[i] || 0, up = i < st, want = up ? hd && i === st - 1 ? hd : r.ids[i] : e; if (cur !== want && (up && (cur === 0 || cur === e) || cur && (cur === r.ids[i] || cur === hd))) put(Y, want); }   // (e: what fills the cell of a plant that is down, air or the water it stood in)
    const cur = at(r.gy), want = rut ? tg : r.g; if (cur !== want && (cur === r.g || cur === tg)) put(r.gy, want);
    if (ch && L.twin) L.twin.touch(L);   // (written past the doors of the land: a copy of it is staged again, 79_boom.js)
    if (ch && c.mesh) for (let cz = (r.z - 1) >> 4; cz <= (r.z + 1) >> 4; cz++) for (let cx = (r.x - 1) >> 4; cx <= (r.x + 1) >> 4; cx++) { const k = ckey(cx, cz); for (let q = (y0 - 1) >> 4; q <= (y1 + 1) >> 4; q++) if (q >= 0 && q < LNCY) L.dirty.add(k * 32 + q); }
    if (st >= n && !rut) { this.drop(r); return ch > 0; }   // all back: the record is done
    r.due = r.t + (a + 1) * GRASS.grow; return ch > 0;
  },
  // a chunk of a column is about to be edited for good (Land.set / Land.clear: the player, a crash, a blast): from then on it is saved whole,
  // so the records in it put the land back as the generator made it first and are done; the edit lands on the land as it was
  lift(L, c, cy) {
    if (L !== this.L) return; const s = this.byCol.get(c.key); if (!s) return;
    for (const r of [...s]) {
      if (!r.ap) continue; const y1 = r.tk ? r.gy + GRASS.tall : r.gy + r.ids.length; if (r.gy >> 4 !== cy && y1 >> 4 !== cy && (r.gy - 1) >> 4 !== cy) continue;
      this.unshow(r, c); this.drop(r); this.bare.add(r.k); if (L.twin) L.twin.touch(L);   // (the plants are back in the land: a copy of it the blasts hold is staged again)
    }
  },
  // the head of a glowing flower on a pale stem (Land.stem), or 0: it grows back with its head on, a stem alone would be a stump in the way
  head(L, ids) { const n = ids.length - 1; if (n < 1 || L.pm[ids[n]] !== MAT.biolum) return 0; for (let i = 0; i < n; i++) if (ids[i] !== L.B.dot) return 0; return ids[n]; },
  // a record's column back as the generator made it (its plants up, its ground in its own colour)
  unshow(r, c) {
    const L = this.L; if (!r.ap || !L) return; c = c || L.cols.get(r.ck); if (!c) return;
    if (r.tk) return Till.unshow(L, c, r);
    const o = (r.z & 15) << 4 | (r.x & 15), tg = this.trod(L, r.g), hd = this.head(L, r.ids), at = Y => L.cell(c, o, Y), put = (Y, id) => L.poke(c, o, Y, id);
    for (let i = 0; i < r.ids.length; i++) { const Y = r.gy + 1 + i, cur = Y < LSY ? at(Y) : -1; if (!cur || r.wat && cur === r.wat[i] || cur === hd && cur !== r.ids[i]) put(Y, r.ids[i]); }
    if (at(r.gy) === tg) put(r.gy, r.g);
    if (c.mesh) for (let q = (r.gy - 1) >> 4; q <= (r.gy + r.ids.length + 1) >> 4; q++) if (q >= 0 && q < LNCY) L.dirty.add(c.key * 32 + q);
  },
  // a column has just come from the generator (here, from a worker or again after a fire): the records in it are drawn into it
  got(L, c) { if (L !== this.L || !this.byCol.size) return; const s = this.byCol.get(c.key); if (!s) return; const T = this.T(); for (const r of [...s]) { r.ap = 0; this.show(r, T); } },
  // ---- every frame ----
  tick(dt, w) {
    if (!this.L || w !== this.L) return;
    this.walkers();
    if (!this.on) return;
    const T = this.T();
    this.roll(T); this.feet(T);
    if ((this.fT += dt) >= GRASS.flush && this.pend.length) { this.fT = 0; const P = this.pend; this.pend = []; const net = Net.role && Net.live();
      for (const r of P) if (this.cells.get(r.k) === r) { this.show(r, T); if (r.o && net && r.ap && this.cells.get(r.k) === r) this.out.push(r.x, r.y, r.z, this.cw(r)); r.o = 0; } }
    if ((this.gT += dt) >= 1) {   // regrowth: once a second every record whose next step is due
      this.gT = 0; for (const r of [...this.cells.values()]) { if (r.ap ? T >= r.due : T - r.t > (r.tk ? Till.life(r) : (GRASS.tall + 2) * GRASS.grow) && !this.L.cols.has(r.ck)) { if (r.ap) this.show(r, T); else this.drop(r); } }
      if (this.bare.size > 60000) this.bare.clear();
    }
    if ((this.sT += dt) >= GRASS.send && this.out.length) { this.sT = 0; const c = this.out; this.out = []; Net.grass(T, c); }
  },
  // the wheels of every vehicle on the ground: what each tyre rolled over since the last frame
  roll(T) {
    const t = now(), mine = Walk.ride && Walk.ride.car, p = Walk.p;
    for (const c of Town.cars) {
      if (c.boat || c.air || c.hid || (c.jy || 0) > .4 || Math.abs(c.x - p.x) + Math.abs(c.z - p.z) > GRASS.far) { c._gw = null; continue; }
      if (c !== mine && c.heldT > t) continue;   // another player drives it: their cells come over the net
      const src = c === mine ? 1 : 0;
      for (const u of c.units) {
        if (c.mode !== 'park' && (Math.abs(c.v || 0) > .3 || c === mine)) this.ahead(this.L, u, c.v || 0, T, src);   // a small mushroom in the way falls
        const W = this.wheels(u); if (!W) continue;
        const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), prev = u._gw, now_ = [], turn = !prev || Math.abs(u.yaw - u._gy) > 1e-3; u._gy = u.yaw;
        for (let i = 0; i < W.length; i++) {
          const [lat, lon, cl, side] = W[i], x = u.x + fx * lon + fz * lat, z = u.z + fz * lon - fx * lat; now_.push(x, z);
          const px = prev ? prev[i * 2] : x, pz = prev ? prev[i * 2 + 1] : z, d = Math.hypot(x - px, z - pz);
          if (d < .3 && prev) { now_[i * 2] = px; now_[i * 2 + 1] = pz; continue; }   // standing (or creeping): the place counts from where it was
          if (side && !turn) continue;   // going straight the sides only run along what the bumper pressed
          if (d > 12 || !prev) { this.mark(x, u.y, z, T, src, cl); continue; }   // put somewhere else, or seen for the first time (parked in a field)
          const n = Math.ceil(d / .5); for (let s = 1; s <= n; s++) this.mark(px + (x - px) * s / n, u.y, pz + (z - pz) * s / n, T, src, cl);
        }
        u._gw = now_;
      }
    }
  },
  // ---- small mushrooms: a vehicle knocks them down, they grow back like the grass ----
  // the mushroom the block (x, y, z) belongs to: its blocks joined face to face (a glowing cap only over or under one), when it is small
  // (at most GRASS.shroom blocks within 9 cells across and 5 high, no more than 4 cells over natural ground): { cols: [x, z, ground y, …], cells:
  // [x, y, z, id, …] }; null for a big one. Remembered per block (a mushroom that grew back is the same one); the land never changes a
  // mushroom otherwise but through an edit, and an edited chunk is no longer the generator's (Grass.lift)
  comp(L, X, Y, Z) {
    const ck = (x, y, z) => (x + 32768) * 4294967296 + (z + 32768) * 512 + y, k0 = ck(X, Y, Z), m = this.sm.get(k0); if (m !== undefined) return m;
    const seen = new Set([k0]), q = [X, Y, Z], cells = [], top = new Map(), low = new Map(), bx = [X, X, Z, Z, Y, Y]; let big = false;
    while (q.length && !big) {
      const z = q.pop(), y = q.pop(), x = q.pop(), id = L.get(x, y, z); cells.push(x, y, z, id);
      const c = (x + 32768) * 65536 + z + 32768; top.set(c, Math.max(top.get(c) ?? -1, y)); low.set(c, Math.min(low.get(c) ?? 1e9, y));
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
        const nx = x + dx, ny = y + dy, nz = z + dz, k = ck(nx, ny, nz); if (seen.has(k)) continue;
        const s = L.shroom[L.get(nx, ny, nz)]; if (!s || s === 2 && !dy) continue;
        seen.add(k); if (nx < bx[0]) bx[0] = nx; if (nx > bx[1]) bx[1] = nx; if (nz < bx[2]) bx[2] = nz; if (nz > bx[3]) bx[3] = nz; if (ny < bx[4]) bx[4] = ny; if (ny > bx[5]) bx[5] = ny;
        if (seen.size > GRASS.shroom || bx[1] - bx[0] > 8 || bx[3] - bx[2] > 8 || bx[5] - bx[4] > 4) { big = true; break; }   // (the same answer from any block of it)
        q.push(nx, ny, nz);
      }
    }
    let out = null;
    if (!big) {
      const cols = [];
      for (const [c, y0] of low) {
        const x = Math.floor(c / 65536) - 32768, z = c % 65536 - 32768; let gy = -1;
        for (let y = y0 - 1; y >= y0 - 5; y--) { const id = L.get(x, y, z); if (!id || L.shroom[id] || L.soft[id]) continue; if (L.transp[id] !== 2 && GRASS_GROUND.has(L.pm[id])) gy = y; break; }
        if (gy < 0 || top.get(c) - gy > 4) { big = true; break; }
        cols.push(x, z, gy);
      }
      if (!big) out = { cols, cells };
    }
    if (this.sm.size > 20000) this.sm.clear();
    for (let i = 0; i < cells.length; i += 4) this.sm.set(ck(cells[i], cells[i + 1], cells[i + 2]), out);
    return out;
  },
  small(L, x, y, z) { return L === this.L && !!this.comp(L, x, y, z); },
  // a vehicle (u, going at v) runs into the small mushroom at (X, Y, Z): all of it falls at once and flies apart, as records of its columns
  // (c 0, flagged): they lay it down at once and it grows back from the stem up, one cell a minute of the world clock
  knock(L, X, Y, Z, T, src, u, v) {
    const m = this.comp(L, X, Y, Z); if (!m) return false;
    const C = m.cols, P = m.cells, fx = Math.sin(u.yaw) * Math.sign(v || 1), fz = Math.cos(u.yaw) * Math.sign(v || 1), sp = Math.min(Math.abs(v), 30);
    for (let i = 0; i < C.length; i += 3) { this.mark(C[i], C[i + 2], C[i + 1], T, src, GRASS.sh); const r = this.cells.get(this.key(C[i], C[i + 1])); if (r && r.sh) this.show(r, T); }
    for (let i = 0; i < P.length && i < 48; i += 4) { const rn = s => Sim.rnd(L.seed | 0, X ^ Z, i, s), a = rn(1) * TAU, s = 1.5 + rn(2) * 3; Crash.dust(P[i], P[i + 1], P[i + 2], P[i + 3], fx * sp * .5 + Math.cos(a) * s, 3 + rn(3) * 5, fz * sp * .5 + Math.sin(a) * s, .5 + rn(4) * .4, .5 + rn(5) * .4); }
    if (Math.abs(u.x - Walk.p.x) + Math.abs(u.z - Walk.p.z) < 60) Sfx.play('step', u);
    return true;
  },
  // what a moving unit is about to run into: the cells just ahead of its front (behind it when it backs up), at body height
  ahead(L, u, v, T, src) {
    const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), dir = v < 0 ? -1 : 1, hl = (u.len || 8) / 2, hw = (u.wid || 6) / 2, by = Math.floor(u.y + .5);
    for (const a of [hl - .4, hl + .6, hl + 1.6 + Math.min(3, Math.abs(v) * .08)]) for (let b = -hw + .3; b <= hw - .3 + 1e-6; b += .9) {
      const X = Math.floor(u.x + fx * a * dir + fz * b), Z = Math.floor(u.z + fz * a * dir - fx * b);
      if (!L.cols.has(ckey(X >> 4, Z >> 4))) continue;   // land not made there yet: a look ahead never makes it (a column in the frame is a stall)
      for (let Y = by; Y < by + 4; Y++) { const id = L.get(X, Y, Z); if (id && L.shroom[id] === 1) this.knock(L, X, Y, Z, T, src, u, v); }
    }
  },
  // where the tyres of a unit touch the ground, in cells from its middle: [across (+ right), along (+ ahead)]; null — no wheels (a horse)
  wheels(u) {
    const m = u.it && u.it.model; if (!m) return null; if (m.gw !== undefined) return m.gw;
    const W = m.size[0], D = m.size[2], fr = [], ax = [];
    for (const p of m.parts) { const a = p.a; if (!a || !a.walk || !a.p) continue; if (a.t === 'wheel') fr.push(a.p); else if (a.t === 'spin' && a.axis === 'x') ax.push(a.p[2]); }
    if (!fr.length && !ax.length) return (m.gw = null);
    // across: the steered front wheels say where the tyres run (two of them: a car, one in the middle: a two-wheeler); with none, a pair
    // near the sides when the unit is wide enough for two
    const lats = fr.length >= 2 ? [...new Set(fr.map(p => (p[0] - W / 2) / 4))] : fr.length === 1 ? [(fr[0][0] - W / 2) / 4] : W > 16 ? [(3 - W / 2) / 4, (W - 3 - W / 2) / 4] : [0];
    // [across, along, plant cells left, side]: a tyre flattens as many cells as it is wide (veh.tw, voxels) and one more (it bends the grass
    // beside it aside): two for a car, four for the tyres of a monster truck. The body goes over the plants and leaves standing what fits
    // under it (veh.clr, the ground clearance in voxels; at least one cell: a body never leaves a print in bare snow or sand). Its whole
    // outline presses them: the bumper ahead before the wheels get there (a field must not stand up through the bonnet), the back when it
    // reverses, the sides (side = 1) when it turns; a cell inside the outline was crossed by one of them. The tyres come later and lay
    // their lanes flat (the lower of two records wins)
    const v = u.veh || {}, n = Math.ceil((v.tw || 4) / 4) + 1, keep = Math.max(1, v.clr != null ? Math.min(GRASS.sh - 1, Math.floor(v.clr / 4)) : GRASS.under);
    const out = [], zs = [...new Set([...fr.map(p => p[2]), ...ax])];
    for (const z of zs) for (const lat of lats) for (let i = 0; i < n; i++) out.push([lat + i - (n - 1) / 2, (z - D / 2) / 4, 0, 0]);
    if (keep < GRASS.up) {
      const hx = W / 8 - .5, hz = D / 8 - .5, nx = Math.max(1, Math.ceil(hx * 2)), nz = Math.max(1, Math.ceil(hz * 2));
      for (let i = 0; i <= nx; i++) for (const lon of [hz, -hz]) out.push([-hx + 2 * hx * i / nx, lon, keep, 0]);
      for (let i = 1; i < nz; i++) for (const lat of [hx, -hx]) out.push([lat, -hz + 2 * hz * i / nz, keep, 1]);
    }
    return (m.gw = out);
  },
  // ---- everyone who walks on the ground, the same list for the picture (walkers) and for the trails (feet): fn(c, x, y (the feet), z,
  // radius of the bend, height, src) where src says who marks its trail: 1 the player (sent to the others), 0 everyone each device moves
  // itself (townsfolk, workers, animals), -1 another player (their own device marks it and sends the cells) ----
  each(fn) {
    const p = Walk.p; if (p && !Walk.ride && !p.fly && !Sit.on) fn(p, p.x, p.y, p.z, 3.2, 9, 1);
    const ppl = (c, s = 0) => { if (c && !c.hide && !c.seat && !c.in && c.x != null) fn(c, c.x, c.y, c.z, 3, 9, s); };
    for (const c of Town.ppl) ppl(c); for (const c of Life.dogs) fn(c, c.x, c.y, c.z, 2, c.ht || 2, 0); for (const c of Folk.list) ppl(c); for (const c of Fire.units) ppl(c); for (const c of Law.units) ppl(c); for (const c of Fix.units) ppl(c); for (const c of Ppl.show) ppl(c);
    for (const pl of Net.players.values()) if (pl.c && !pl.vu) ppl(pl.c, -1);
    for (const c of Fauna.list) if (!c.in && !c.home && c.mv !== 'swim' && c.mv !== 'fly' && !c.aq && c.rad > .3) fn(c, c.x, c.y, c.z, Math.min(5, c.rad * 1.4 + 1), c.ht, 0);
  },
  // ---- the walkers nearest to the camera, for the shader: x, y (the feet), z, radius ----
  walkers() {
    const P = this.part; P.fill(0); const cam = Walk.cam, e = cam && cam.eye; if (!e || !this.pt) return;
    const L = [], add = (x, y, z, r) => { const d = Math.abs(x - e[0]) + Math.abs(z - e[2]); if (d < GRASS.near * 1.4) L.push([d, x, y, z, r]); };
    // the player's own legs, and where they were a moment ago: the grass behind stands up again over half a second
    const p = Walk.p, H = this.hist; if (p && !Walk.ride && !p.fly && !Sit.on) {
      const t = Anim.t, q = H[H.length - 1];
      if (!q || Math.hypot(q[1] - p.x, q[3] - p.z) > .6) { H.push([t, p.x, p.y, p.z]); if (H.length > 8) H.shift(); }
      for (const h of H) { const a = t - h[0]; if (a < .6 && Math.hypot(h[1] - p.x, h[3] - p.z) > 1.2) add(h[1], h[2], h[3], 3.2 * (1 - a / .6)); }
    } else H.length = 0;
    this.each((c, x, y, z, r) => add(x, y, z, r));
    if (!L.length) return; L.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(GRASS.np, L.length); i++) { const q = L[i]; P[i * 4] = q[1]; P[i * 4 + 1] = q[2]; P[i * 4 + 2] = q[3]; P[i * 4 + 3] = q[4]; }
  },
  // ---- feet: every walker heavy enough tramples the cells it walks over, as a tyre does (c 0: the plants lie down, bare snow, sand and
  // mud keep the print), through the same records, so the trail grows back by the same world clock, one cell a GRASS.grow, to the land the
  // generator made. The trail is as wide as the walker (GRASS.foot for a person), cell by cell from where it was to where it is ----
  feet(T) {
    const p = Walk.p, fr = this.fr = (this.fr | 0) + 1; if (!p) return;
    this.each((c, x, y, z, r, ht, src) => {
      if (src < 0 || ht < GRASS.heavy || Math.abs(x - p.x) + Math.abs(z - p.z) > GRASS.feet) { c._gf = null; return; }
      if (c.ground === false) { c._gf = [x, z, fr]; return; }   // in the air (a jump): nothing under the feet; the trail goes on from where it lands
      const f = c === p || ht === 9 ? GRASS.foot : clamp((c.rad || 1) * .6, .5, 2.5), q = c._gf && c._gf[2] === fr - 1 ? c._gf : null;   // (not on the ground last frame: in a car, indoors: it starts here)
      const px = q ? q[0] : x, pz = q ? q[1] : z, d = Math.hypot(x - px, z - pz);
      if (q && d < .3) { q[2] = fr; return; }   // standing (shifting from foot to foot): the place counts from where it was
      c._gf = [x, z, fr];
      const n = d > 12 ? 1 : Math.max(1, Math.ceil(d / .5));   // put somewhere else: only where it is now
      for (let s = d > 12 ? n : 1; s <= n; s++) {
        const sx = px + (x - px) * s / n, sz = pz + (z - pz) * s / n;
        for (let X = Math.floor(sx - f); X <= Math.floor(sx + f); X++) for (let Z = Math.floor(sz - f); Z <= Math.floor(sz + f); Z++) {
          const dx = X + .5 - sx, dz = Z + .5 - sz; if (dx * dx + dz * dz <= f * f + .25) this.mark(X, y, Z, T, src, 0);
        }
      }
    });
  },
  // the cells of another player's vehicle (Net 'gt'): the world time they rolled over them, x, y, z, plant cells left …
  netIn(T, c) {
    if (!this.L || !Number.isFinite(T) || !Array.isArray(c) || c.length > 4000) return;
    for (let i = 0; i + 3 < c.length; i += 4) if (Number.isFinite(c[i]) && Number.isFinite(c[i + 1]) && Number.isFinite(c[i + 2])) this.mark(c[i], c[i + 1], c[i + 2], T, 2, this.cr(c[i + 3]));
  },
};
// the tracks survive a reload and travel with the world to a guest: a cell, the height of the wheel, when it was flattened and how low
Ent.reg('grass', { v: 1, q: { t: 1000 },
  save: () => { const out = []; for (const r of Grass.cells.values()) out.push({ x: r.x, y: r.y, z: r.z, t: r.t, c: Grass.cw(r) }); return out; },
  load(rows) { for (const r of rows) if (Number.isFinite(r.x) && Number.isFinite(r.z) && Number.isFinite(r.t)) Grass.mark(r.x, r.y | 0, r.z, r.t, 2, Grass.cr(r.c)); },
});
