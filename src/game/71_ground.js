// ---------- the ground: the one finder of the height a foot, a paw or a wheel stands on ----------
// One concept, one way (docs/ARCHITECTURE.md): until build 493 eleven modules had a finder of their own (Town.ground, Drive.floor, Drive.bed,
// Fauna.drop, Roll.top, Arm.floor, Art.floor, Law.ground, Taxi.gnd, Nest.top, Rotor.top) and eighteen loops walked down a column by hand.
// Now the column is walked here and nowhere else (tools/split.test.mjs counts such loops in every other file and its number may only go down),
// and VoxTree Step 3 column summaries (col.top / col.yMax) skip empty air bricks in O(1) whenever y >= col.yMax!
//
//   Ground.at(x, z, y, o)    the height to stand at near y, as a number of cells with a fraction on a ramp; null: nothing to stand on
//   Ground.drop(x, z, y, n)  the floor cell at or under y within n cells (whole cells, water passed through, no ramp tops); null
//   Ground.stuff(x, z, y)    what the ground near y is made of (a material of 08_mats.js); -1: none
//   Ground.top(x, z, y, n)   the top of whatever is there under y within n cells (a crown, a roof, the land), also from inside it; null
//   Ground.from(x, z, y)     at() near y, else near the land, else the land: for an asker whose known height may be stale
//   Ground.rise(x0, z0, x1, z1, y)   how much higher one stands at the second place than at the first (0: one of them holds nothing)
//   Ground.sky(X, Z)         the top of the whole loaded column; -1: empty
//   Ground.land(x, z)        the generator's answer where nothing is built yet: the land or the water level
//   Ground.high(x, y, z)     how high y is over the land there; nothing is made for the answer
//   Ground.under(x, z, y)    what a flyer comes down on, what a vehicle seen from afar stands on: at() with GROUND.fly, else the land
//   Ground.road(x, z, y)     the same for a car or a person on the roads: the way it keeps to (Ground.way), then the blocks where they are made
//   Ground.way(x, z, y, by)  the level of the way over a column by the generator alone: the land, a deck, the floor of a bore
//   Ground.cell / roof / room   the kernel in whole cells of a given world, for the searches that walk thousands of columns (Nav, Life, Pilot)
//   Ground.hit / clear       is a stretch of a column free for a body: the first cell in its way from y0 up to y1 (-1: none) / none at all
//   Ground.rim               the top of a wall in front of a body, within n cells (-1: higher)
const GROUND = {
  walk: { up: 3, near: 6, down: 72, wet: 0 },
  sink: { up: 0, near: 0, down: 300, wet: 2 },
  roll: { up: 2, near: 40, down: 40, wet: 3 },
  fly: { up: 2, near: 70, down: 70, wet: 2 },
  hover: { up: 0, near: 300, down: 300, wet: 2 },
};
const Ground = {
  // O(1) column summary ceiling for column (X, Z) when it has no separate furniture occupancy; -2 if unloaded in a frame, 1e9 if unindexed
  _ceil(w, X, Z) {
    if (!w || !w.look || !w.topOf) return 1e9;
    if (w.has && !w.has(X, Z)) return -2;
    const c = w.look(X >> 4, Z >> 4);
    if (!c) return typeof Land !== 'undefined' && Land.fr && !w.sg ? -2 : 1e9;
    if (c.occ) return 1e9;
    return w.topOf(c, (Z & 15) << 4 | (X & 15));
  },
  // ---- the kernel: whole cells of world w ----
  cell(w, X, Z, top, bot, room) {
    const t = this._ceil(w, X, Z);
    if (t === -2) return -1;
    if (t < 1e9 && top > t + 1) top = t + 1;
    for (let Y = top; Y >= bot; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z) && (!room || this.room(w, X, Y, Z, room))) return Y;
    return -1;
  },
  // the top of the highest solid cell from `top` down to `bot` (the cell over it); -1: none
  roof(w, X, Z, top, bot) {
    const t = this._ceil(w, X, Z);
    if (t === -2) return -1;
    if (t < 1e9 && top > t) top = t;
    for (let Y = top; Y >= bot; Y--) if (w.solid(X, Y, Z)) return Y + 1;
    return -1;
  },
  // is a body hh cells tall free over floor cell Y (the cell itself is)?
  room(w, X, Y, Z, hh) { return this.hit(w, X, Z, Y + 1, Y + hh) < 0; },
  // is cell (X, Y, Z) in the way of a body: anything solid (a block, furniture), but for what the one who asks goes through
  hard(w, X, Y, Z, soft) {
    if (!w.solid(X, Y, Z)) return false;
    if (!soft) return true;
    const m = w.pm[w.get(X, Y, Z)];
    return soft > 1 ? !CRASH_DUST[m] : !(m === MAT.leaves || m === MAT.petal || m === MAT.biolum);
  },
  // the first cell of column (X, Z) in the way of a body from y0 up to y1 (not included); -1: none
  hit(w, X, Z, y0, y1, soft) {
    if (y0 >= y1) return -1;
    if (y0 >= 0) {
      const t = this._ceil(w, X, Z);
      if (t === -2 || y0 > t) return -1;
      if (t < 1e9 && y1 > t + 1) y1 = t + 1;
    }
    if (soft) { for (let Y = y0; Y < y1; Y++) if (this.hard(w, X, Y, Z, soft)) return Y; }
    else for (let Y = y0; Y < y1; Y++) if (w.solid(X, Y, Z)) return Y;
    return -1;
  },
  clear(w, X, Z, y0, y1, soft) { return this.hit(w, X, Z, y0, y1, soft) < 0; },
  // the surface of the water that lies in column (X, Z) between y1 and y0, as the blocks have it
  pool(w, X, Z, y0, y1) {
    const t = this._ceil(w, X, Z);
    if (t === -2) return -1;
    if (t < 1e9 && y0 > t) y0 = t;
    for (let Y = y0; Y >= y1; Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] === 2) return w.get(X, Y + 1, Z) ? -1 : Y + 1; }
    return -1;
  },
  // the top of the wall that stands in cell (X, Y, Z): the first free cell over it, the feet level on it; -1: higher than n cells
  rim(w, X, Z, Y, n) { for (let s = 1; s <= n; s++) if (!w.solid(X, Y + s, Z)) return Y + s; return -1; },
  // the height to stand at near y; where nothing is near it, the one near the land, and the land itself where no blocks are
  from(x, z, y) { const g = this.at(x, z, y); if (g != null) return g; const l = this.land(x, z), h = this.at(x, z, l); return h != null ? h : l; },
  // how much higher one stands at (x1, z1) than at (x0, z0), both near y; 0 where either has nothing to stand on (a step is a rise
  // between two places that both hold: a wheel over a void is the business of the fall, not a wall)
  rise(x0, z0, x1, z1, y, o) { const a = this.at(x0, z0, y, o); if (a == null) return 0; const b = this.at(x1, z1, y, o); return b == null ? 0 : b - a; },
  // ---- the height to stand at ----
  at(x, z, y, o) {
    if (!o) o = GROUND.walk;
    const w = Walk.w, X = Math.floor(x), Z = Math.floor(z), wet = o.wet, deep = y - o.near;
    let Y = Math.floor(y) + o.up;
    const t = this._ceil(w, X, Z);
    if (t === -2) return null;
    if (t < 1e9 && Y > t + 1) Y = t + 1;
    for (const lo = y - o.down; Y > lo && Y > 0; Y--) {
      if (w.solid(X, Y, Z)) { if (Y <= deep) return null; continue; }
      if (w.solid(X, Y - 1, Z)) return Y + Shape.lift(w, x, Y, z);
      const id = w.get(X, Y - 1, Z); if (!id) continue;
      if (w.shp && w.shp[id]) return Y - 1 + Shape.h(w.shp[id], x - X, z - Z);
      if (w.transp[id] === 2 && wet !== 1 && (wet > 1 || Y <= deep)) return wet === 2 ? Y : null;
    }
    return null;
  },
  drop(x, z, y, n) { const Y = this.cell(Walk.w, Math.floor(x), Math.floor(z), Math.floor(y), Math.max(1, Math.floor(y - n) + 1)); return Y < 0 ? null : Y; },
  // what the ground at (x, z) near height y is made of (MAT), -1: none within reach
  stuff(x, z, y) { const w = Walk.w, h = this.drop(x, z, y + 3, 8); return h == null ? -1 : w.pm[w.get(Math.floor(x), h - 1, Math.floor(z))]; },
  top(x, z, y, n) { const Y = this.roof(Walk.w, Math.floor(x), Math.floor(z), Math.floor(y) - 1, Math.max(0, Math.floor(y - n))); return Y < 0 ? null : Y; },
  sky(X, Z) {
    const w = Walk.w, c = w.look(X >> 4, Z >> 4); if (!c) return -1;
    if (!c.occ && w.topOf) {
      const t = w.topOf(c, (Z & 15) << 4 | (X & 15));
      return t < 0 ? -1 : this.roof(w, X, Z, t, 0);
    }
    for (let cy = LNCY - 1; cy >= 0; cy--) if (w.one(c, cy) !== 0 || (c.occ && c.occ[cy])) {
      const r = this.roof(w, X, Z, cy * 16 + 15, cy * 16); if (r >= 0) return r;
    }
    return -1;
  },
  // ---- where the blocks are not made yet ----
  fastRaw(w, x, z) {
    const T = w.T;
    this.untold = false;
    if (!w.readyAt || w.readyAt(x, z, x, z)) { const q0 = T.q; T.q = 0; const h = T.at(x, z); T.q = q0; return h; }
    this.untold = true;
    const fl = T.flatAt(x, z), nat = fl > .999 ? LG : fl > 0 ? T.nat(x, z) * (1 - fl) + LG * fl : T.nat(x, z);
    T.rd = 0; T.rdb = 0; T.dk = this.decks(w, x, z, nat); T.rdr = null; T.rdg = 0; T.tn = 0; T.lk = 0;
    return nat;
  },
  // the roads over or under the nature of a column whose land is not told yet, from the roads that are (their records carry their heights): nothing is made
  // for the answer, a road whose heights are not there yet gives none. Without it a car on a bridge out there was given the water.
  decks(w, x, z, nat) {
    let out = null;
    for (const r of Roads.listAvail(w, x, z, x, z)) {
      const hy = r.hy; if (!hy || !(r.n > 1)) continue; let bi = -1, bd = 1e9, bt = 0;
      for (let i = 0; i < r.n - 1; i++) {
        const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < bd) { bd = d; bi = i; bt = t; }
      }
      if (bi < 0 || bd > r.w + 1) continue; const y = hy[bi] + (hy[bi + 1] - hy[bi]) * bt;
      if (Math.abs(y - nat) > 1.5) (out || (out = [])).push({ r, y, d: bd, i: bi });   // (over the land, or under it where the land of a town or a cutting is not told: the nature alone can stand far over the road)
    }
    return out;
  },
  land(x, z) { return Math.ceil(Math.max(this.fastRaw(Walk.w, x, z), WL)); },
  // how high y is over the land: from the land that is there (T.at makes the land of a place not loaded yet, roads and all, in the frame that asks)
  high(x, y, z) { return y - this.land(x, z); },
  under(x, z, y) { if (!Town.loaded(x, z)) return this.land(x, z); const g = this.at(x, z, y, GROUND.fly); return g == null ? y - 70 : g; },
  road(x, z, y, room, by) { return this.stand(x, z, y, room, this.level(x, z, y, by)); },
  // the level of the way at (x, z) near y, decks and all, from the land: no block is read
  level(x, z, y, by) {
    const T = Walk.w.T; let h = this.way(x, z, y, by), dk = T.deck(x, z, 0) ? LG : -1e9;
    let dn = -1e9;
    if (T.dk) for (const e of T.dk) if (e.d <= e.r.w + 1) {
      const Y = Math.ceil(e.y);
      if (!T.rdr || e.r === T.rdr) dk = Math.max(dk, Y);
      if (y != null && Y <= y + 3) dn = Math.max(dn, Y);
    }
    if (y == null || dk <= y + 3) h = Math.max(h, dk);
    h = Math.max(h, dn);
    return h;
  },
  // where the wheels stand at (x, z) near y, on the blocks that are there now; h: the level of the way (level)
  stand(x, z, y, room, h) {
    const w = Walk.w;
    if (!Town.loaded(x, z)) return h;
    const s = Math.max(y != null ? y : h, h - 1), f = this.at(x, z, s, GROUND.fly); let g = f != null && f > s - 60 ? f : h;
    if (g <= Math.ceil(WL)) { const top = this.way(x, z); if (top > g) g = top; }
    if (room == null ? y != null : !room) return g;
    const X = Math.floor(x), Z = Math.floor(z), G = Math.floor(g), free = Y => this.clear(w, X, Z, Y, Y + DRIVE_STEP + 2, 2);
    if (free(G)) return g;
    for (let Y = G + 1; Y <= G + 16; Y++) if (this.hard(w, X, Y - 1, Z, 2) && free(Y)) return Y;
    return g;
  },
  // ---- is (x, z) a way of vehicles: the carriageway of a street or a road, a car park, a railway track ----
  drive(x, z, T0) {
    const T = T0 || Walk.w && Walk.w.T; if (!T) return false;
    const s = !T0 && typeof Settle !== 'undefined' && Settle.on && Settle.at(T, x, z), P = s && s.plan;
    if (P && P.m && Settle.way(P, s.kind === 0, Math.round(x), Math.round(z))) return true;
    const w = Walk.w;
    if (!T0 && w && w.readyAt && !w.readyAt(x, z, x, z)) { const v = T.road(Math.floor(x), Math.floor(z)); return v === 1 || v === 4; }
    const q = T.q; T.q = 0; T.at(x, z); T.q = q;
    if (T.rd && T.rd !== 5 || T.lk) return true;
    const v = T.road(Math.floor(x), Math.floor(z)); return v === 1 || v === 4;
  },
  // ---- the level of the way over a column, as the generator knows it before any block is made ----
  way(x, z, y, by) {
    const w = Walk.w, T = w.T, raw = this.fastRaw(w, x, z);
    const h = Math.ceil(Math.max(raw, WL)), wet = raw < WL - .5, dk = T.dk, tn = T.tn || 0, r = by && by.r;
    if (r) {
      if (tn && Roads.same(T.tnr, r)) return tn;
      if (dk) for (const e of dk) if (Roads.same(e.r, r)) return e.y;
    }
    if (y == null && by && by.yaw != null) {
      const al = (r, i) => { i = clamp(Math.floor(i), 0, r.n - 2); return Math.abs(Math.cos(Math.atan2(r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i]) - by.yaw)); };
      let b = null, bd = 0;
      const take = (v, r, i, d) => { if (al(r, i) < .82) return; d = Math.abs(d) / r.w; if (b == null || d < bd - .1 || d < bd + .1 && v > b) { b = v; bd = d; } };
      if (T.rdg && T.rdr) take(h, T.rdr, T.rdt / RD_STEP, T.rdl);
      if (tn) take(tn, T.tnr, T.tnt / RD_STEP, T.tnl);
      if (dk) for (const e of dk) if (e.d <= e.r.w + 1) take(e.y, e.r, e.i, e.d);
      if (b != null) return b;
    }
    if (y == null) {
      let b = Math.max(h, T.deck(x, z, 0) ? LG : 0);
      if (dk) for (const e of dk) if (e.d <= e.r.w + 1 && (!T.rdr || e.r === T.rdr)) b = Math.max(b, Math.ceil(e.y));
      return b;
    }
    let b = h, d = wet ? 1e9 : Math.abs(h - y) + (T.rdg ? 0 : 2);
    const take = v => { const q = Math.abs(v - y); if (q < d) { d = q; b = v; } };
    if (T.deck(x, z, 0)) take(LG);
    if (tn) take(tn);
    if (dk) for (const e of dk) if (e.d <= e.r.w + 1) take(e.y);
    /* (where the land is not told, the nature and the told roads are all that is known: a street of a town cut into a hill is neither. Who
       comes with a level that nothing known is near keeps it until the land is told, and is neither lifted onto the deck over it nor onto the hill) */
    if (this.untold && d > DRIVE_STEP + 1) return y;
    return b;
  },
};
