// ---------- simulation level of detail ----------
// Everybody in the world really walks around, but only those within Sim.R cells of the player are alive:
// the others are frozen where they stand (their state is kept, they are still drawn if visible) and carry on when the player comes back.
// Generic: animals (72_fauna.js), neighbours, cars and anything else that moves should ask Sim.live(x, z) before stepping.
const Sim = {
  R: 170,   // 34 m
  // The big map is a second pair of eyes: once it is close enough to make out a person (BigMap.eye), life is shown around its middle,
  // wherever it was dragged. E = { x, y, z, r } — the middle of the map and the radius to the corners of the screen, or null.
  // While it is set, whatever makes bodies near the player (townsfolk, their cars, parked and passing cars, animals of the lairs, water life,
  // planes) makes them around the eye instead: those are all functions of the seed and the clock, so they are where they would be anyway.
  E: null,
  // the point the bodies are made around: the eye of the map while it watches, else the player
  eye(p) { return this.E || p; },
  // a radius around the player stretched to the screen of the map (the margin above the screen keeps the step between making and dropping)
  r(R) { const E = this.E; return E ? Math.max(R, E.r + R * .25) : R; },
  // is the point within the simulation radius (+ pad cells) of the player, or under the map that watches?
  live(x, z, pad) {
    const p = Walk.p, E = this.E; if (!p) return true; let dx = x - p.x, dz = z - p.z, r = this.R + (pad || 0); if (dx * dx + dz * dz < r * r) return true;
    if (!E) return false; dx = x - E.x; dz = z - E.z; r = E.r + (pad || 0); return dx * dx + dz * dz < r * r;
  },
};
