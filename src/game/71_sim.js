// ---------- simulation level of detail ----------
// Everybody in the world really walks around, but only those within Sim.R cells of the player are alive:
// the others are frozen where they stand (their state is kept, they are still drawn if visible) and carry on when the player comes back.
// Generic: animals (72_fauna.js), neighbours, cars and anything else that moves should ask Sim.live(x, z) before stepping.
const Sim = {
  R: 170,   // 34 m
  // is the point within the simulation radius (+ pad cells) of the player?
  live(x, z, pad) { const p = Walk.p; if (!p) return true; const dx = x - p.x, dz = z - p.z, r = this.R + (pad || 0); return dx * dx + dz * dz < r * r; },
};
