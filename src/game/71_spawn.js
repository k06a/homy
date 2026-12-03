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
//
// tools/spawn.test.mjs: no file but this one opens the door (Occ.add) or pushes into the street (Town.cars), nobody sets a level from a
// column with no level, and on the bridges and in the bores of a seed a subject of a way stands on its way with no block made.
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
  track(c) { if (Town.cars.indexOf(c) < 0) Town.cars.push(c); return c; },
};
