// ---------- one way into the world: where a subject appears follows from the world and from the subject ----------
// One concept, one way (docs/ARCHITECTURE.md). Before this file whoever made a vehicle also chose where it stands: one took the height of
// the column with no level (a car of a way that crosses a river got the river), one wrote the level of the home street, one asked the
// land of the generator, and six pushed their vehicle into the street past the door that keeps bodies out of each other (Occ.add). A
// taxi that stood in the water under the bridge it was driving over was the visible end of it.
//
// Nobody chooses a place. The world answers, and the subject is the question:
//   its body    what has to be free around it: the door of the street (Occ.add: nothing is ever inside anything);
//   its medium  what carries it: a hull floats at its draft on the water of its place, everything else stands on a floor;
//   what it belongs to   which floor of a column is its own:
//       a way    a road, a street, a deck, a bore: the level of the way (Ground.road: the generator's level where no block is made yet,
//                the blocks where they are). Spawn.way(c, how, { y, r }): y — the level it comes from, r — the road it keeps to;
//                neither — the way that runs along its heading (Ground.way);
//       a place  it was left there: a parking place of a lot, a yard, a row of a saved world. Spawn.place(c, how, y): that level, as it is;
//       a track  rails, a cable, a route of the sea or of the air, a hitch, the device of another player: the track is its pose every
//                frame, and its maker's step puts it there. Spawn.track(c).
// how — the word for the door (Occ.add): 'skip' only where it stands, 'fit' the nearest free pose, 'must' made anyway.
// Vehicles enter by way / on / place / track. Somebody alive is asked the same three questions by Spawn.life (below): its maker gets
// the level, or no level and nobody is made.
//
// tools/spawn.test.mjs: no file but this one opens the door (Occ.add) or pushes into the street (Town.cars), nobody sets a level from a
// column with no level, and on the bridges and in the bores of a seed a subject of a way stands on its way with no block made.
// how far from the level it belongs to a floor may be for somebody on foot who appears (cells): over it, under it
const SPAWN = { up: 9, dn: 5 };
const Spawn = {
  // the level vehicle c takes at (x, z). o: { y, r } (see above)
  level(c, x, z, o) {
    if (Occ.hull(c)) { Ground.land(x, z); return Occ.rest(c, x, z); }   // (the water level of this very place: T.wl is of the last column asked)
    return Ground.road(x, z, o && o.y != null ? o.y : null, 1, { r: o && o.r, yaw: c.yaw });
  },
  // a vehicle of the ways, standing at its x, z and yaw. o.put — how its units are laid out along its way (by default in a line behind
  // it, Town.place). Returns c or null (the door did not take it)
  way(c, how, o) {
    if (Town.cars.indexOf(c) >= 0) return c;   // (it is in the world already: asked again, nothing happens, as at the door)
    const y = this.level(c, c.x, c.z, o); c.y = y; for (const u of c.units) u.y = y;
    if (o && o.put) o.put(c); else Town.place(c, 1);
    if (how !== 'must' && Town.keptAt(c.x, c.z, c.yaw)) return null;   // (a lane kept free gets nobody new, 74_town_kept.js)
    return Occ.add(c, how);
  },
  // the same at point s of a line of ways (Navi.at): a car that was nowhere yet comes into the world on its way
  on(c, l, s, how) { const a = Navi.at(l, s); c.x = a.x; c.z = a.z; c.yaw = a.yaw; return this.way(c, how); },
  // a vehicle of a place: at level y (its own when none is given)
  place(c, how, y) {
    if (Town.cars.indexOf(c) >= 0) return c;
    if (Occ.hull(c)) y = this.level(c, c.x, c.z); if (y != null) { c.y = y; for (const u of c.units) u.y = y; }
    Town.place(c, 1);
    return Occ.add(c, how);
  },
  // a vehicle of a track: it is in the world as its maker's step put it
  track(c) { if (Town.cars.indexOf(c) < 0) Town.cars.push(c); return c; },  // ---- somebody alive (an animal; a person on foot): the level of item `it` at (x, z), or null: it does not appear there ----
  // (the maker needs the level before it makes the body: Fauna.make puts it among the living at once.) The same three questions:
  //   its medium   how it moves (o.mv, else it.meta.animal.move; a person — it is null or no animal — walks):
  //       'swim'   the water of its own place: o.deep (.12) under the surface of the water of this column (not of the column somebody
  //                asked last: the level of a mountain lake is not the level of the sea), or of the water that lies near o.y (a
  //                pond of a garden is nobody's sea); no water there: null;
  //       'fly'    the air: o.alt over the land or the water of the column, or over o.y (a nest, a ledge);
  //       else     a dry floor, the one nearest to the level it belongs to, no more than SPAWN.up over it and SPAWN.dn under it (a
  //                floor over that is somebody's roof or a crown, one under it a cellar or a cave; o.near: no more than that many
  //                cells from it either way — a platform, not the bed of the rails beside it); a floor more than a cell under
  //                water is no floor for it;
  //   what it belongs to   o.y — the level of its home, its pen, the saddle or the door it leaves, the platform it waits on; none —
  //                the land of the column as the generator lays it (what is built or has fallen on it is found from there);
  //                o.way: it stands on a way (somebody out of a car, the player brought home): the level of the way is its floor,
  //                as for the car beside it (Ground.road: by the generator where no block is made, by the blocks where they are);
  //                an animal that belongs to no place (o.y: none) never appears on a way of vehicles (Ground.drive): a carriageway,
  //                a car park, a track;
  //   its body     over the floor the cells of its height are free, round it too, and no vehicle stands there (Occ.foot, Occ.onCar);
  //                leaves are no floor, and no body is put into them (a low bush), while a crown over its head is free air;
  //                o.body === 0: the place is its own already (a mount that becomes an animal again where it stands).
  // Nobody appears in a land that is not made yet, unless a way carries them there (o.way) or they are only seen from afar (o.far: a
  // crew at a fire on the horizon stands on the land of the generator until its blocks are made, and where no floor is found), or
  // the land is made for them at once (the pets of a new home at the start of its world: the own scope of the land, w.sg).
  life(it, x, z, o) {
    if (o && o.way) return Ground.road(x, z, o.y);
    const w = Walk.w; if (!Town.loaded(x, z) && !w.sg) return o && o.far ? Ground.land(x, z) : null;   // (w.sg: the land is made at once for who asks — the start of a world, 32_land.js)
    const a = it && it.meta && it.meta.animal, mv = o && o.mv || a && a.move, X = Math.floor(x), Z = Math.floor(z);
    // (an animal on legs that comes to the land with no place of its own — no home, no pen, no saddle — never comes onto a way of vehicles)
    if (a && mv !== 'fly' && mv !== 'swim' && !(o && (o.y != null || o.body === 0)) && Ground.drive(x, z)) return null;
    const top = Ground.land(x, z), wl = WL;   // (the land or the water over it; Ground.land has asked this very column: WL is its water now)
    if (mv === 'fly') return (o && o.y != null ? o.y : top) + (o && o.alt || 0);
    if (mv === 'swim') {
      const deep = o && o.deep || .12; if (!(o && o.y != null)) return Occ.wet(w, X, Math.ceil(wl) - 1, Z) ? wl - deep : null;
      const top = Ground.pool(w, X, Z, Math.floor(o.y) + SPAWN.up, Math.floor(o.y) - SPAWN.dn); return top < 0 ? null : top - deep;
    }
    const s = it && it.model && it.model.size, hh = s && a ? Math.min(3, Math.ceil(s[1] / 4)) : Nav.MAN.hh, r = s && a ? Math.min(.5, Math.max(s[0], s[2]) / 16 || .3) : .45;
    const y0 = Math.floor(o && o.y != null ? o.y : top), up = o && o.near || SPAWN.up, dn = o && o.near || SPAWN.dn; let y = null;
    // (leaves are no floor and no wall: it stands on the ground under a crown, not on it — Ground.hard)
    for (let Y = y0 + up; Y >= y0 - dn; Y--) if (Ground.hard(w, X, Y - 1, Z, 1) && !Ground.hard(w, X, Y, Z, 1) && Ground.hit(w, X, Z, Y + 1, Y + hh, 1) < 0 && (y == null || Math.abs(Y - y0) < Math.abs(y - y0))) y = Y;
    // (a body is not put into leaves either — a low bush; the crown over its head is free air)
    if (y != null && (Occ.wet(w, X, y + 1, Z) || !(o && o.body === 0) && (Ground.hit(w, X, Z, y, y + hh, 0) >= 0 || Occ.foot(x, y, z, hh, r) || Occ.onCar(x, y, z, hh)))) y = null;
    return y == null && o && o.far ? top : y;
  },

};

