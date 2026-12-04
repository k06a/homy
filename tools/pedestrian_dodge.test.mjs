// Test for personal space non-overlapping and dynamic vehicle avoidance for citizens
import assert from "node:assert";

// 1. Test mutual personal space repulsion between two standing citizens
const p1 = { x: 10.0, z: 10.0, r: 1.1, mv(dx, dz) { this.x += dx; this.z += dz; } };
const p2 = { x: 10.1, z: 10.0, r: 1.1, mv(dx, dz) { this.x += dx; this.z += dz; } };

function crowdSeparate(a, b, dt) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const R = a.r + b.r;
  if (d < R) {
    const push = R - d;
    const ux = dx / d, uz = dz / d;
    a.mv(-ux * push * 0.5, -uz * push * 0.5);
    b.mv(ux * push * 0.5, uz * push * 0.5);
  }
}

crowdSeparate(p1, p2, 0.016);
const distAfter = Math.hypot(p2.x - p1.x, p2.z - p1.z);
assert.ok(distAfter >= 2.19, "Two standing citizens push apart to maintain personal space (>= 2.2)");
assert.ok(p1.x < 10.0 && p2.x > 10.1, "Both citizens move symmetrically apart");

// 2. Test dynamic vehicle avoidance based on TTI and closing speed
function evaluateVehicleReaction(car, person) {
  const dx = person.x - car.x, dz = person.z - car.z;
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  const ahead = dx * fx + dz * fz;
  const lat = dx * fz - dz * fx;

  if (ahead <= 0 || ahead > 35 || Math.abs(lat) > car.wid / 2 + 2.5) {
    return { reaction: "none" };
  }

  const speed = Math.max(1.0, car.v);
  const tti = ahead / speed;

  if (tti > 2.0) {
    return { reaction: "step_aside", speedMult: 1.0, run: 0, jump: 0, tti };
  } else if (tti > 1.0) {
    return { reaction: "jog_aside", speedMult: 1.8, run: 1, jump: 0, tti };
  } else {
    return { reaction: "jump_dodge", speedMult: 2.5, run: 1, jump: 1, tti };
  }
}

const car = { x: 50.0, z: 50.0, yaw: 0, wid: 4.0, v: 10.0 }; // moving along +z at 10 cells/s

// Test Case A: Far car (ahead = 25m, speed = 10 -> TTI = 2.5s)
const walkerFar = { x: 50.5, z: 75.0 };
const reactFar = evaluateVehicleReaction(car, walkerFar);
assert.equal(reactFar.reaction, "step_aside", "Far car triggers elegant step aside");
assert.equal(reactFar.run, 0, "No panic running needed");

// Test Case B: Medium distance (ahead = 15m, speed = 10 -> TTI = 1.5s)
const walkerMid = { x: 50.5, z: 65.0 };
const reactMid = evaluateVehicleReaction(car, walkerMid);
assert.equal(reactMid.reaction, "jog_aside", "Medium car triggers jogging aside");
assert.equal(reactMid.run, 1, "Quick pace enabled");

// Test Case C: Close rushing car (ahead = 6m, speed = 10 -> TTI = 0.6s)
const walkerClose = { x: 50.5, z: 56.0 };
const reactClose = evaluateVehicleReaction(car, walkerClose);
assert.equal(reactClose.reaction, "jump_dodge", "Urgent approaching car triggers jump dodge!");
assert.equal(reactClose.jump, 1, "Performs dynamic jump/sidestep");

console.log("Pedestrian personal space and vehicle avoidance tests passed successfully!");
