// Test for Diagonal Spiral Dynamics in NPC behavioral simulation
import assert from "node:assert";

// Mock agent with Spiral Dynamics
const Spiral = {
  // 1: Beige (Survival), 2: Purple (Kin/Home), 3: Red (Impulse/Power),
  // 4: Blue (Order/Duty), 5: Orange (Achievement/Commerce), 6: Green (Community/Nature),
  // 7: Yellow (Systemic/Curiosity), 8: Turquoise (Holistic Calm)
  base(ag) {
    if (ag.k) return 3; // kids: impulsive play / energetic
    if (ag.o) return 6; // elderly: community, nature, harmony
    const j = ag.job;
    if (j === "park" || j === "flowers" || j === "library") return 6; // green
    if (j === "market" || j === "bank" || j === "office") return 5; // orange
    if (j === "police" || j === "fire" || j === "post") return 4; // blue
    return 5;
  },

  step(ag, dt, env) {
    ag.stress = ag.stress || 0;
    ag.calm = ag.calm || 0;

    // 1. External stress impact (explosions, crashes, storms) -> Diagonal Regression
    if (env.danger) {
      ag.stress = Math.min(1, ag.stress + dt * 2.0);
      ag.calm = 0;
    } else {
      ag.stress = Math.max(0, ag.stress - dt * 0.2);
    }

    // 2. Peaceful environment (gardens, fountains, sunny calm) -> Diagonal Elevation
    if (env.peaceful && ag.stress <= 0.05) {
      ag.calm = Math.min(1, ag.calm + dt * 0.3);
    } else {
      ag.calm = Math.max(0, ag.calm - dt * 0.2);
    }

    // Calculate current effective vMeme on the diagonal
    const base = this.base(ag);
    // Stress pushes down by up to 3 levels; calm elevates by up to 2 levels
    ag.vMeme = Math.max(1, Math.min(8, Math.round(base - ag.stress * 3.2 + ag.calm * 1.8)));

    // Behavioral outputs
    ag.speedMult = ag.vMeme <= 2 ? 1.6 : ag.vMeme >= 6 ? 0.85 : 1.0;
    ag.flee = ag.vMeme <= 2;
    ag.stroll = ag.vMeme >= 6;

    return ag.vMeme;
  }
};

// 1. Test baseline vMeme
const adultWorker = { job: "office" };
const botanist = { job: "flowers" };
const kid = { k: 1 };
const elder = { o: 1 };

assert.equal(Spiral.base(adultWorker), 5, "Office worker starts at Orange (5)");
assert.equal(Spiral.base(botanist), 6, "Botanist starts at Green (6)");
assert.equal(Spiral.base(kid), 3, "Kid starts at Red (3)");
assert.equal(Spiral.base(elder), 6, "Grandparent starts at Green (6)");

// 2. Stress regression test (Explosion nearby)
const citizen = { job: "office", stress: 0, calm: 0 };
Spiral.step(citizen, 0.5, { danger: true });
assert.ok(citizen.stress > 0.5, "Stress elevated rapidly under danger");
assert.ok(citizen.vMeme <= 3, "Regressed down the diagonal into Red/Purple/Beige");
assert.equal(citizen.speedMult, 1.6, "Fleeing speed increased");
assert.equal(citizen.flee, true, "Triggered flee state");

// 3. Calm elevation test (Resting in botanical garden)
const peacefulCitizen = { job: "office", stress: 0, calm: 0 };
for (let i = 0; i < 10; i++) {
  Spiral.step(peacefulCitizen, 0.5, { peaceful: true });
}
assert.ok(peacefulCitizen.calm > 0.8, "Calm accumulated in serene garden");
assert.ok(peacefulCitizen.vMeme >= 6, "Elevated up the diagonal to Green/Yellow (vMeme 6+)");
assert.equal(peacefulCitizen.stroll, true, "Enjoying peaceful stroll");
assert.equal(peacefulCitizen.speedMult, 0.85, "Relaxed stroll pace");

console.log("Diagonal Spiral Dynamics tests passed successfully!");
