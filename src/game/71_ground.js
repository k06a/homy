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
//   Ground.road(x, z, y)     the same for a car or a person on the roads, with the bridge decks when it is put there (no y)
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
  sky(X, Z) { const w = Walk.w, c = w.look(X >> 4, Z >> 4); if (!c) return -1; const ch = c.ch; for (let cy = LNCY - 1; cy >= 0; cy--) if (ch[cy] !== 0) { const r = this.roof(w, X, Z, cy * 16 + 15, cy * 16); if (r >= 0) return r; } return -1; },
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
  // river bed under it. With y the same decks, those no higher than a climb from y (on its own road a car rolls up the ramp onto the deck):
  // where the blocks are not made yet the land alone was the water under a bridge, so a car going on across a bridge out there sank to
  // it, and once the blocks came it stood under the deck (a taxi waiting with its roof through the road).
  // room (by default: when it is put there): never a floor with no room over it. Without a height the floor is looked for at the generator's
  // ground or water level, which under a deck (the street's bridge round an island) is the hollow under the slab: a car put there sat inside
  // the deck, saw a wall in the road at every step and never got out. The same under a road's bridge over a river: a car that went on while
  // the land there was not made yet took the water level, and with the blocks made it stood on the water under the deck. Such a floor is
  // left for the first one above it with room (nothing hard from the wheels up to where the body starts: DRIVE_STEP + 1; leaves and rubble
  // are not hard)
  road(x, z, y, room) {
    const w = Walk.w, T = w.T; let h = this.land(x, z), dk = T.deck(x, z, 0) ? LG : -1e9;
    // (with a height: every deck within a climb of it, whatever road "is there": a road that passes under a viaduct is the road of that
    // place for Terr.at, and a car crossing on the viaduct, 20 cells over it, was put down on the road below at that very place)
    let dn = -1e9;
    if (T.dk) for (const e of T.dk) if (e.d <= e.r.w + 1) { const Y = Math.ceil(e.y); if (!T.rdr || e.r === T.rdr) dk = Math.max(dk, Y); if (y != null && Y <= y + 3) dn = Math.max(dn, Y); }
    if (y == null || dk <= y + 3) h = Math.max(h, dk);
    h = Math.max(h, dn);
    if (!Town.loaded(x, z)) return h;
    const s = Math.max(y != null ? y : h, h - 1), f = this.at(x, z, s, GROUND.fly); let g = f != null && f > s - 60 ? f : h;
    if (g <= Math.ceil(WL) && dk > g) g = dk;   // (no car stands on the water, or under it: on a road with a deck over the water it is the deck)
    if (room == null ? y != null : !room) return g;
    const X = Math.floor(x), Z = Math.floor(z), G = Math.floor(g), free = Y => this.clear(w, X, Z, Y, Y + DRIVE_STEP + 2, 2);
    if (free(G)) return g;
    for (let Y = G + 1; Y <= G + 16; Y++) if (this.hard(w, X, Y - 1, Z, 2) && free(Y)) return Y;
    return g;
  },
};
