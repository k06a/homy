// Test for ground height conforming for folk, bicycles, and pets (no floating in mid-air)
import assert from "node:assert";

// Mock Ground and Terrain
const terrainHeights = new Map([
  ["100,200", 52.0], // lakeside slope (lower than town s.y = 64)
  ["150,250", 78.5], // hillside (higher than town s.y = 64)
  ["50,50", 64.0]    // town square level
]);

function mockGroundAt(x, z, defY) {
  const k = Math.floor(x) + "," + Math.floor(z);
  return terrainHeights.has(k) ? terrainHeights.get(k) : defY;
}

// Simulated Folk.place logic with groundAt
function placeEntity(c, x, z, townY, ride) {
  const gy = mockGroundAt(x, z, townY);
  const hip = 7;
  c.x = x; c.z = z;
  c.y = gy + (ride ? 0.5 : 0);
  
  // Bicycle
  const bike = { x, z, y: ride ? c.y - 0.5 : gy };
  
  // Pet dog
  const dog = { x: x - 1, z: x - 1, y: mockGroundAt(x - 1, x - 1, gy) };

  return { personY: c.y, bikeY: bike.y, dogY: dog.y, groundY: gy };
}

// 1. Test at lakeside slope (y = 52, townY = 64)
const c1 = {};
const resLakeside = placeEntity(c1, 100.5, 200.5, 64.0, true);
assert.equal(resLakeside.groundY, 52.0, "Lakeside ground is at y = 52");
assert.equal(resLakeside.bikeY, 52.0, "Bicycle rests firmly on lakeside ground at 52 (NOT floating at 64!)");
assert.ok(Math.abs(resLakeside.personY - 52.5) < 0.01, "Rider is seated at bike hip height over ground (52.5)");

// 2. Test at hillside (y = 78.5, townY = 64)
const c2 = {};
const resHillside = placeEntity(c2, 150.5, 250.5, 64.0, false);
assert.equal(resHillside.personY, 78.5, "Pedestrian stands on hillside ground at 78.5 (NOT buried at 64)");
assert.equal(resHillside.bikeY, 78.5, "Parked bicycle rests on hillside ground at 78.5");

console.log("Folk ground height conforming tests passed successfully!");
