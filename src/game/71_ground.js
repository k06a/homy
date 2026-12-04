// ---------- the ground: the one finder of the height a foot, a paw or a wheel stands on ----------
// One concept, one way (docs/ARCHITECTURE.md): until build 493 eleven modules had a finder of their own (Town.ground, Drive.floor, Drive.bed,
// Fauna.drop, Roll.top, Arm.floor, Art.floor, Law.ground, Taxi.gnd, Nest.top, Rotor.top) and eighteen loops walked down a column by hand.
// They differed in small ways nobody had chosen: one knew the sloped top of a road ramp and the next did not, one fell through water and the
// next stood on it, one gave up inside a hill and the next dug on for a cave under it. Now the column is walked here and nowhere else
// (tools/split.test.mjs counts such loops in every other file and its number may only go down), and who asks says what it needs as data:
//
//   Ground.at(x, z, y, o)    the height to stand at near y, as a number of cells with a fraction on a ramp; null: nothing to stand on
//   Ground.drop(x, z, y, n)  the floor cell at or under y within n cells (whole cells, water passed through, no ramp tops); null
//   Ground.top(x, z, y, n)   the top of whatever is there under y within n cells (a crown, a roof, the land), also from inside it; null
//   Ground.sky(X, Z)         the top of the whole loaded column; -1: empty
//   Ground.land(x, z)        the generator's answer where nothing is built yet: the land or the water level
//   Ground.under(x, z, y)    what a flyer comes down on, what a vehicle seen from afar stands on: at() with GROUND.fly, else the land
//   Ground.road(x, z, y)     the same for a car or a person on the roads: the way it keeps to (Ground.way), then the blocks where they are made
//   Ground.way(x, z, y, by)  the level of the way over a column by the generator alone: the land, a deck, the floor of a bore
//   Ground.cell / roof / room   the kernel in whole cells of a given world, for the searches that walk thousands of columns (Nav, Life, Pilot)
//   Ground.hit / clear       is a stretch of a column free for a body: the first cell in its way from y0 up to y1 (-1: none) / none at all
//   Ground.rim               the top of a wall in front of a body, within n cells (-1: higher)
//
// A body in the blocks is the same question as the ground under it, asked upwards: two dozen loops used to look up a column
// for something solid by hand, and again each chose alone what counts (one went through the leaves of a crown, the next through glass
// and cloth as well, the third through nothing). What a body goes through is data too (soft), and the loop is here.
//
// What the one who asks needs (cells): up — how far over y a floor still counts; near — how far under y a floor is taken as it is (a step
// or two down); down — how deep the search goes on from there, as a fall: in a fall the inside of the ground ends it (null: no digging for
// a cave under a hill) and so does water, unless wet says otherwise: 1 — water is passed (the bed under it), 2 — its surface is the floor
// (wings, hulls, what is seen from afar), 3 — water anywhere under it means no floor at all.
const GROUND = {
  walk: { up: 3, near: 6, down: 72, wet: 0 },   // feet and wheels on the streets (the default): a floor within a step or two, or the bottom of a pit
  sink: { up: 0, near: 0, down: 300, wet: 2 },  // nothing under a body at all: whatever is first below, the water too (it never hangs in the air)
  roll: { up: 2, near: 40, down: 40, wet: 3 },  // a vehicle rolling over: any floor under it, never one in water
  fly: { up: 2, near: 70, down: 70, wet: 2 },   // from the air and from afar: the land, a roof, the water
  hover: { up: 0, near: 300, down: 300, wet: 2 },   // from high up (a saucer over the land): the same, as deep as it flies
};
const Ground = {
  // ---- the kernel: whole cells of world w ----
  // the feet level of column (X, Z) from `top` down to `bot`: the highest free cell with a solid one under it and, with `room`, that many
  // free cells in all (a floor with less is passed); -1: none
  cell(w, X, Z, top, bot, room) { for (let Y = top; Y >= bot; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z) && (!room || this.room(w, X, Y, Z, room))) return Y; return -1; },
  // the top of the highest solid cell from `top` down to `bot` (the cell over it); -1: none
  roof(w, X, Z, top, bot) { for (let Y = top; Y >= bot; Y--) if (w.solid(X, Y, Z)) return Y + 1; return -1; },
  // is a body hh cells tall free over floor cell Y (the cell itself is)?
  room(w, X, Y, Z, hh) { return this.hit(w, X, Z, Y + 1, Y + hh) < 0; },
  // is cell (X, Y, Z) in the way of a body: anything solid (a block, furniture), but for what the one who asks goes through. soft: 1 —
  // foliage (a crown over a roof, reeds round a hull, a flower bed), 2 — whatever crumbles when it is touched (CRASH_DUST: foliage, glass,
  // cloth, a lamp)
  hard(w, X, Y, Z, soft) { if (!w.solid(X, Y, Z)) return false; if (!soft) return true; const m = w.pm[w.get(X, Y, Z)]; return soft > 1 ? !CRASH_DUST[m] : !(m === MAT.leaves || m === MAT.petal || m === MAT.biolum); },
  // the first cell of column (X, Z) in the way of a body from y0 up to y1 (not included); -1: none
  hit(w, X, Z, y0, y1, soft) { if (soft) { for (let Y = y0; Y < y1; Y++) if (this.hard(w, X, Y, Z, soft)) return Y; } else for (let Y = y0; Y < y1; Y++) if (w.solid(X, Y, Z)) return Y; return -1; },
  clear(w, X, Z, y0, y1, soft) { return this.hit(w, X, Z, y0, y1, soft) < 0; },
  // the surface of the water that lies in column (X, Z) between y1 and y0, as the blocks have it (a pond of a garden, a pool: water the
  // generator knows nothing of): the level over its top cell with open air on it; -1: no water there, or it is under a floor
  pool(w, X, Z, y0, y1) { for (let Y = y0; Y >= y1; Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] === 2) return w.get(X, Y + 1, Z) ? -1 : Y + 1; } return -1; },
  // the top of the wall that stands in cell (X, Y, Z): the first free cell over it, the feet level on it; -1: higher than n cells
  rim(w, X, Z, Y, n) { for (let s = 1; s <= n; s++) if (!w.solid(X, Y + s, Z)) return Y + s; return -1; },
  // ---- the height to stand at ----
  at(x, z, y, o) {
    if (!o) o = GROUND.walk;
    const w = Walk.w, X = Math.floor(x), Z = Math.floor(z), wet = o.wet, deep = y - o.near;
    for (let Y = Math.floor(y) + o.up, lo = y - o.down; Y > lo && Y > 0; Y--) {
      if (w.solid(X, Y, Z)) { if (Y <= deep) return null; continue; }
      if (w.solid(X, Y - 1, Z)) return Y + Shape.lift(w, x, Y, z);   // on a road ramp: its sloped top (10_shape.js)
      const id = w.get(X, Y - 1, Z); if (!id) continue;
      if (w.shp && w.shp[id]) return Y - 1 + Shape.h(w.shp[id], x - X, z - Z);   // a ramp block with nothing under it (the edge of a deck)
      if (w.transp[id] === 2 && wet !== 1 && (wet > 1 || Y <= deep)) return wet === 2 ? Y : null;
    }
    return null;
  },
  drop(x, z, y, n) { const Y = this.cell(Walk.w, Math.floor(x), Math.floor(z), Math.floor(y), Math.max(1, Math.floor(y - n) + 1)); return Y < 0 ? null : Y; },
  top(x, z, y, n) { const Y = this.roof(Walk.w, Math.floor(x), Math.floor(z), Math.floor(y) - 1, Math.max(0, Math.floor(y - n))); return Y < 0 ? null : Y; },
  sky(X, Z) { const w = Walk.w, c = w.look(X >> 4, Z >> 4); if (!c) return -1; for (let cy = LNCY - 1; cy >= 0; cy--) if (w.one(c, cy) !== 0) { const r = this.roof(w, X, Z, cy * 16 + 15, cy * 16); if (r >= 0) return r; } return -1; },
  // ---- where the blocks are not made yet ----
  // The land is asked at full detail (T.q 0): the far tiles leave a coarser T.q behind, and at a coarse step the road network and its
  // decks are not looked up at all
  land(x, z) { const T = Walk.w.T, q = T.q; T.q = 0; const h = Math.ceil(Math.max(T.at(x, z), WL)); T.q = q; return h; },
  under(x, z, y) { if (!Town.loaded(x, z)) return this.land(x, z); const g = this.at(x, z, y, GROUND.fly); return g == null ? y - 70 : g; },
  // The ground a car or a person of the roads stands on at (x, z): looked for from y down (where they are now), never below the land (one
  // that arrives from the unbuilt far world may be under a slope, and a search from there would find nothing and sink it). Without y (one
  // put there: it comes into view, it is brought back after a reload) from the highest way there is: a bridge deck of the road network
  // (T.dk, the decks over the point, of the road that is there: not an overpass of another road; T.rdb is cleared again by what Terr.at lays
  // after the decks, so it is not to be trusted here) or of the home street (T.deck: its deck is at LG, 32_land.js) over the land, not the
  // river bed under it. With y it keeps to its way (Ground.way: the land, a deck or a bore, the nearest to its level): where the blocks
  // are not made yet the land alone was the water under a bridge, so a car going on across a bridge out there sank to it, and once the
  // blocks came it stood under the deck (a taxi waiting with its roof through the road). by: its road or its heading (Ground.way).
  // room (by default: when it is put there): never a floor with no room over it. Without a height the floor is looked for at the generator's
  // ground or water level, which under a deck (the street's bridge round an island) is the hollow under the slab: a car put there sat inside
  // the deck, saw a wall in the road at every step and never got out. The same under a road's bridge over a river: a car that went on while
  // the land there was not made yet took the water level, and with the blocks made it stood on the water under the deck. Such a floor is
  // left for the first one above it with room (nothing hard from the wheels up to where the body starts: DRIVE_STEP + 1; leaves and rubble
  // are not hard)
road(x, z, y, room, by) {
    const w = Walk.w, T = w.T; let h = this.way(x, z, y, by), dk = T.deck(x, z, 0) ? LG : -1e9;
    let dn = -1e9;
    if (T.dk) for (const e of T.dk) if (e.d <= e.r.w + 1) { const Y = Math.ceil(e.y); if (!T.rdr || e.r === T.rdr) dk = Math.max(dk, Y); if (y != null && Y <= y + 3) dn = Math.max(dn, Y); }
    if (y == null || dk <= y + 3) h = Math.max(h, dk);
    h = Math.max(h, dn);
    if (!Town.loaded(x, z)) return h;
    const s = Math.max(y != null ? y : h, h - 1), f = this.at(x, z, s, GROUND.fly); let g = f != null && f > s - 60 ? f : h;
    if (g <= Math.ceil(WL)) { const top = this.way(x, z); if (top > g) g = top; }   // (no car stands on the water, or under it: on a road with a deck over the water it is the deck)
    if (room == null ? y != null : !room) return g;
    const X = Math.floor(x), Z = Math.floor(z), G = Math.floor(g), free = Y => this.clear(w, X, Z, Y, Y + DRIVE_STEP + 2, 2);
    if (free(G)) return g;
    for (let Y = G + 1; Y <= G + 16; Y++) if (this.hard(w, X, Y - 1, Z, 2) && free(Y)) return Y;
    return g;
  },
  // ---- is (x, z) a way of vehicles: the carriageway of a street or a road, a car park, a railway track ----
  // Told by the records of the generator alone (the mask of the plan of a settlement by its one rule Settle.way, the roads and tracks
  // Terr.at flags, the link road, the surface of the home street), so the answer is there before any block is made and is the same on
  // every device. Not a sidewalk, a footpath or the paving of a square: those are for feet. Who lives on legs asks here where not to
  // appear and not to stay (Spawn.life, Fauna.kerb; docs/ARCHITECTURE.md, "A way of vehicles is crossed, never lived on")
  // (T0: asked of a generator by a thread that is building a record of the seed, Herd.make: only what the generator itself says, never
  // the plan of a settlement, which one thread has made and another has not)
  drive(x, z, T0) {
    const T = T0 || Walk.w && Walk.w.T; if (!T) return false;
    const s = !T0 && typeof Settle !== 'undefined' && Settle.on && Settle.at(T, x, z), P = s && s.plan;
    if (P && P.m && Settle.way(P, s.kind === 0, Math.round(x), Math.round(z))) return true;
    const q = T.q; T.q = 0; T.at(x, z); T.q = q;
    if (T.rd && T.rd !== 5 || T.lk) return true;
    const v = T.road(Math.floor(x), Math.floor(z)); return v === 1 || v === 4;
  },
  // ---- the level of the way over a column, as the generator knows it before any block is made ----
  // A column can carry several ways one over another: the land (a road on the ground, a street), a deck over it, the floor of a bore
  // under it. Which of them is the answer is decided by who asks, never by the column. by — what the subject keeps to:
  //   by.r    its road (a bus of a route): the bore or the deck of that very road;
  //   y       the level it comes from: the nearest way (a car on a deck stays on the deck, one that passes under it stays under);
  //   by.yaw  its heading, when it is put there with no level known: the way that runs along it and whose middle is nearest (a car that
  //           comes into the world on a line through a bore is in the bore, not on the mountain over it);
  //   nothing the highest way of the road of the column, as road() always took it.
  // Until build 518 a level was only asked of the blocks, and where they were not made yet the answer was the land of the column: a
  // taxi that crossed a bridge before its blocks were there sank to the river under it and stood in the water when the deck appeared.
  way(x, z, y, by) {
    const T = Walk.w.T, q0 = T.q; T.q = 0; const raw = T.at(x, z); T.q = q0; const h = Math.ceil(Math.max(raw, WL)), wet = raw < WL - .5, dk = T.dk, tn = T.tn || 0, r = by && by.r;   // (as land(): at full detail)
    if (r) { if (tn && Roads.same(T.tnr, r)) return tn; if (dk) for (const e of dk) if (Roads.same(e.r, r)) return e.y; }   // (same: the land's road may be a worker's copy of it, 35_roads.js)
    if (y == null && by && by.yaw != null) {   // the way along the heading (within 35 degrees); of two, the one whose middle is nearer (two carriageways side by side), then the higher
      const al = (r, i) => { i = clamp(Math.floor(i), 0, r.n - 2); return Math.abs(Math.cos(Math.atan2(r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i]) - by.yaw)); };
      let b = null, bd = 0; const take = (v, r, i, d) => { if (al(r, i) < .82) return; d = Math.abs(d) / r.w; if (b == null || d < bd - .1 || d < bd + .1 && v > b) { b = v; bd = d; } };
      if (T.rdg && T.rdr) take(h, T.rdr, T.rdt / RD_STEP, T.rdl); if (tn) take(tn, T.tnr, T.tnt / RD_STEP, T.tnl);
      if (dk) for (const e of dk) if (e.d <= e.r.w + 1) take(e.y, e.r, e.i, e.d);
      if (b != null) return b;
    }
    if (y == null) { let b = Math.max(h, T.deck(x, z, 0) ? LG : 0); if (dk) for (const e of dk) if (e.d <= e.r.w + 1 && (!T.rdr || e.r === T.rdr)) b = Math.max(b, Math.ceil(e.y)); return b; }
    // (the land under a deck is a way only where a road lies on it: else the deck wins within a step; water under a deck is no way at all:
    // no car stands on the water, or under it)
    let b = h, d = wet ? 1e9 : Math.abs(h - y) + (T.rdg ? 0 : 2); const take = v => { const q = Math.abs(v - y); if (q < d) { d = q; b = v; } };
    if (T.deck(x, z, 0)) take(LG); if (tn) take(tn);
    if (dk) for (const e of dk) if (e.d <= e.r.w + 1) take(e.y);
    return b;
  },
};
