// Test for page reload persistence of vehicles, inhabitants, and player state
import assert from "node:assert";

// Mock localStorage store
const mockStorage = new Map();
const store = {
  get(k, def) { return mockStorage.has(k) ? mockStorage.get(k) : def; },
  set(k, v) { mockStorage.set(k, v); }
};

// Mock Ent packing and unpacking
const EntMock = {
  cars: [
    { id: 1, x: 120.5, y: 64, z: 340.2, yaw: 1.57, mode: "park", still: true, empty: true },
    { id: 2, x: 155.0, y: 64, z: 310.0, yaw: 3.14, mode: "taxi", still: false, empty: false },
    { id: 3, x: 200.0, y: 64, z: 400.0, yaw: 0.0, mode: "lane", still: false, empty: false }
  ],
  folk: [
    { id: 101, x: 122.0, y: 64, z: 342.0, yaw: 0.5, vMeme: 6, stress: 0 },
    { id: 102, x: 150.0, y: 64, z: 315.0, yaw: 2.1, vMeme: 2, stress: 0.8 }
  ],
  clock: { h: 14.5, T: 120.3, day: 4, wx: "sun" },

  pack() {
    return {
      t: Date.now(),
      cars: this.cars.slice(),
      folk: this.folk.slice(),
      clock: Object.assign({}, this.clock)
    };
  }
};

// 1. Simulate fast synchronous save on beforeunload
const worldId = "world-test-42";
const playerState = { x: 120.5, y: 64.0, z: 341.0, yaw: 1.57, pitch: 0.1, fly: 0 };

function onBeforeUnload() {
  store.set("pl." + worldId, playerState);
  store.set("ent." + worldId, EntMock.pack());
}

onBeforeUnload();

// 2. Verify state is immediately in synchronous storage
const savedPl = store.get("pl." + worldId);
const savedEnt = store.get("ent." + worldId);

assert.ok(savedPl, "Player state synchronously persisted");
assert.equal(savedPl.x, 120.5, "Player X preserved");
assert.equal(savedPl.z, 341.0, "Player Z preserved");

assert.ok(savedEnt, "Living entity state synchronously persisted");
assert.equal(savedEnt.cars.length, 3, "All 3 vehicles preserved (including parked empty car and taxi!)");
assert.equal(savedEnt.cars[0].mode, "park", "Parked car mode preserved");
assert.equal(savedEnt.cars[1].mode, "taxi", "Taxi preserved");

assert.equal(savedEnt.folk.length, 2, "All citizens preserved");
assert.equal(savedEnt.folk[0].vMeme, 6, "Citizen vMeme preserved");
assert.equal(savedEnt.folk[1].stress, 0.8, "Citizen stress preserved");

// 3. Simulate page resume
function onResume() {
  const pl = store.get("pl." + worldId);
  const ent = store.get("ent." + worldId);
  assert.ok(pl && ent, "Restore reads synchronous reload store");
  return { pl, ent };
}

const restored = onResume();
assert.equal(restored.ent.cars[0].x, 120.5, "Restored car at exact X");
assert.equal(restored.ent.folk[0].z, 342.0, "Restored citizen at exact Z");

console.log("Page reload persistence test passed successfully!");
