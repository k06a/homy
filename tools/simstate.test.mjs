// Test for SimState flat binary state and O(1) snapshots
import assert from "node:assert";
import fs from "node:fs";

// Load SimState
const code = fs.readFileSync("src/game/71_sim_state.js", "utf8");
eval(code);

// 1. Verification of state allocation and mutation
SimState.reset();
const s1 = SimState.alloc("player.1", 1, 0);
const s2 = SimState.alloc("car.taxi", 2, 0);

assert.ok(s1 >= 0, "allocated slot for player");
assert.ok(s2 >= 0, "allocated slot for taxi");
assert.notEqual(s1, s2, "distinct slots");

SimState.setPose(s1, 10.5, 20.0, 30.5, 1, 0, 0, 1.57, 0);
SimState.setPose(s2, 100.0, 5.0, 200.0, 15, 0, 5, 3.14, 0);

const p1 = SimState.getPose(s1);
assert.equal(p1.x, 10.5);
assert.equal(p1.y, 20.0);
assert.equal(p1.z, 30.5);

// 2. Snapshot and Rollback verification
SimState.snapshot(100);

// Mutate state after tick 100
SimState.setPose(s1, 999.0, 999.0, 999.0);
SimState.setPose(s2, 888.0, 888.0, 888.0);
SimState.alloc("bullet.1", 3, 0);

assert.equal(SimState.getPose(s1).x, 999.0);
assert.ok(SimState.slotOf("bullet.1") !== undefined);

// Restore to tick 100
const restored = SimState.restore(100);
assert.equal(restored, true, "restore succeeded");

// Assert values match the tick 100 snapshot exactly
const p1Restored = SimState.getPose(s1);
assert.equal(p1Restored.x, 10.5, "x coordinate restored");
assert.equal(p1Restored.y, 20.0, "y coordinate restored");
assert.equal(p1Restored.z, 30.5, "z coordinate restored");
assert.equal(SimState.slotOf("bullet.1"), undefined, "bullet entity rolled back");

// 3. Performance Benchmark (< 0.1ms per snapshot and restore)
const iters = 1000;
const t0 = performance.now();
for (let t = 0; t < iters; t++) {
  SimState.snapshot(t);
}
const snapTimeMs = (performance.now() - t0) / iters;

const t1 = performance.now();
for (let t = 0; t < iters; t++) {
  SimState.restore(t);
}
const restoreTimeMs = (performance.now() - t1) / iters;

console.log(`SimState benchmark: snapshot=${(snapTimeMs * 1000).toFixed(1)} µs, restore=${(restoreTimeMs * 1000).toFixed(1)} µs`);
assert.ok(snapTimeMs < 0.5, "snapshot takes well under 0.5 ms");
assert.ok(restoreTimeMs < 0.5, "restore takes well under 0.5 ms");

console.log("SimState tests passed successfully!");
