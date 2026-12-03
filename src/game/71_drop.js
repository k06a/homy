// ---------- a body with nothing under it: the one law of its fall ----------
// (Which blocks come down when their support is gone is another question and another module: Fall, 77_fall.js.)
// One concept, one way (docs/ARCHITECTURE.md). A body that lost its floor used to come down in as many ways as there were kinds of
// bodies: an animal at 22 cells a second, a herd eased to its floor at once, a resident at 24 or 16, a townsperson and a parked car
// under a gravity of 45, the player, a rider and a vehicle under 62; over water one came down to it and the next hung in the air.
// Now there is one gravity (GRAV, 00_util.js) and one step of falling, and who asks brings only its body: where it is (o.y), how
// fast it moves up or down (o.vy, + up) and the floor under it.
//
//   Drop.under(x, z, y)   the floor a body at y with nothing under it comes down to: whatever is first below, the water too
//                         (a body never hangs in the air; water a cell deep is waded: its bed); null: it stands on something,
//                         it is in the water or inside a block, or nothing is known under it
//   Drop.v(vy, dt)        the speed up (+) or down (-) of a body after dt more in the air: gravity, and the air holds it at DROP.vmax
//   Drop.to(o, g, dt)     one step of free fall of o towards the floor g; the speed it lands with on the frame it lands (> 0), else 0
//   Drop.feet(o, fy, dt, up)  feet that follow the floor fy under them: up a step at DROP.up cells a second (up: at the rate of the
//                         jump that takes them there), down by falling
//
// The player (70_walk.js), a ball, a board in the air and a rolling car integrate the same GRAV inside their own physics (they also
// bounce, steer, float and spin there); a vehicle or a mount off the ground (78_drive.js) takes its speed from Drop.v.
// tools/split.test.mjs counts those places, and the heights that still come down at a rate written on the spot.
const DROP = { vmax: 90, up: 14, hop: 18 };   // cells/s: the fastest a body falls (the air holds it); how fast feet rise onto a step, and in a jump onto a ledge
const Drop = {
  under(x, z, y) {
    let g = Ground.at(x, z, Math.floor(y + .01), GROUND.sink); if (g == null) return null;
    const w = Walk.w, G = Math.floor(g + 1e-9);   // water a cell deep is waded, not stood on: its bed
    if (w && g === G && w.transp[w.get(Math.floor(x), G - 1, Math.floor(z))] === 2 && w.solid(Math.floor(x), G - 2, Math.floor(z))) g = G - 1;
    return g > y - .01 ? null : g;
  },
  v(vy, dt) { return Math.max(-DROP.vmax, (vy || 0) - GRAV * dt); },
  to(o, g, dt) {
    if (!(o.y > g)) { o.vy = 0; return 0; }
    const v = this.v(o.vy < 0 ? o.vy : 0, dt); o.y += v * dt;
    if (o.y <= g) { o.y = g; o.vy = 0; return -v; }
    o.vy = v; return 0;
  },
  feet(o, fy, dt, up) { if (fy > o.y) { o.vy = 0; o.y = Math.min(fy, o.y + dt * (up || DROP.up)); return 0; } return this.to(o, fy, dt); },
};
