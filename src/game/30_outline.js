// ---------- the outline of a body on the ground, and whether two bodies overlap ----------
// One question for everything whose place is planned ahead of time (the ships of a harbour, the aircraft of an airport, a vehicle that
// asks for a place before it is there): do two outlines, each a little wider all round, share ground. An outline is a list of
// rectangles along the body's own axis, [a0, a1, hw]: from a0 to a1 cells from its middle (+ towards the nose) and hw cells to either
// side. A hull or a lorry is one rectangle; an aeroplane is its fuselage, its wings and its tailplane, so that a wing may pass over
// the ground beside a tail that a single box round the whole machine would have called taken. The rectangles are checked against the
// model itself (tools/airground.test.mjs: every column of the model lies inside them).
// Pure and without state: the workers ask it as the page does.
//   Outline.lap(dx, dz, ya, la, wa, yb, lb, wb)   two rectangles (half length, half width, heading; the second (dx, dz) from the first)
//   Outline.hit(A, ax, az, ay, B, bx, bz, by, gap) two outlines at their poses come nearer than gap (each rectangle gap / 2 wider)
//   Outline.reach(A)                               how far from its middle an outline reaches
const Outline = {
  // two rectangles overlap: no axis of either parts them (the separating axis theorem for two boxes)
  lap(dx, dz, ya, la, wa, yb, lb, wb) {
    const sa = Math.sin(ya), ca = Math.cos(ya), sb = Math.sin(yb), cb = Math.cos(yb), c = Math.abs(sa * sb + ca * cb), s = Math.abs(sa * cb - ca * sb);
    return Math.abs(dx * sa + dz * ca) <= la + lb * c + wb * s && Math.abs(dx * ca - dz * sa) <= wa + lb * s + wb * c && Math.abs(dx * sb + dz * cb) <= lb + la * c + wa * s && Math.abs(dx * cb - dz * sb) <= wb + la * s + wa * c;
  },
  reach(A) { let r = 0; for (const q of A) r = Math.max(r, Math.hypot(Math.max(Math.abs(q[0]), Math.abs(q[1])), q[2])); return r; },
  hit(A, ax, az, ay, B, bx, bz, by, gap) {
    const g = gap / 2, sa = Math.sin(ay), ca = Math.cos(ay), sb = Math.sin(by), cb = Math.cos(by);
    for (const p of A) {
      const pm = (p[0] + p[1]) / 2, px = ax + sa * pm, pz = az + ca * pm, pl = (p[1] - p[0]) / 2 + g, pw = p[2] + g;
      for (const q of B) { const qm = (q[0] + q[1]) / 2; if (this.lap(bx + sb * qm - px, bz + cb * qm - pz, ay, pl, pw, by, (q[1] - q[0]) / 2 + g, q[2] + g)) return true; }
    }
    return false;
  },
};
