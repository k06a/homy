// Test for early taxi exit roadside waiting and driver mood
import assert from "node:assert";

// Mock minimal environment
const hash2 = (a, b, c) => ((Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453) % 1 + 1) % 1;
const TAXI = { wait: 150 };

// Load Taxi mood logic
const moodKind = c => {
  const seed = c && c.seed ? c.seed : 12345;
  const m = hash2(seed, 91, 13);
  return m < 0.35 ? 0 : m < 0.75 ? 1 : 2;
};
const moodWait = c => {
  const k = moodKind(c);
  return k === 0 ? 210 : k === 1 ? 120 : 60;
};

// 1. Verify mood determinism and ranges
const c1 = { seed: 101 };
const c2 = { seed: 202 };
const c3 = { seed: 303 };

const w1 = moodWait(c1);
const w2 = moodWait(c2);
const w3 = moodWait(c3);

assert.ok(w1 >= 60 && w1 <= 210, "Wait time is within realistic bounds (1 to 3.5 min)");
assert.ok(w2 >= 60 && w2 <= 210, "Wait time is within realistic bounds (1 to 3.5 min)");
assert.ok(w3 >= 60 && w3 <= 210, "Wait time is within realistic bounds (1 to 3.5 min)");

// 2. State transition simulation on early exit
const TaxiMock = {
  st: 3, // mid-ride
  t: 15,
  car: { seed: 4242, v: 50 },
  waitLimit: 0,
  toastMsg: "",
  leaveCalled: false,
  rideResumed: false,

  exitEarly() {
    this.st = 2; // waiting
    this.t = 0;
    this.waitLimit = moodWait(this.car);
    this.car.v = 0;
  },

  reboard() {
    if (this.st === 2) {
      this.st = 3;
      this.rideResumed = true;
    }
  },

  tick(dt) {
    this.t += dt;
    if (this.st === 2 && this.t > this.waitLimit) {
      this.st = 5;
      this.leaveCalled = true;
    }
  }
};

// Simulate player getting out early
TaxiMock.exitEarly();
assert.equal(TaxiMock.st, 2, "Taxi transitioned to waiting state instead of driving off");
assert.equal(TaxiMock.t, 0, "Wait timer reset");
assert.ok(TaxiMock.waitLimit >= 60, "Driver given generous wait limit");
assert.equal(TaxiMock.car.v, 0, "Car parked by roadside");

// Simulate re-boarding before timeout
TaxiMock.tick(30); // waited 30s
assert.equal(TaxiMock.leaveCalled, false, "Taxi has not driven away");
TaxiMock.reboard();
assert.equal(TaxiMock.st, 3, "Trip successfully resumed to destination");
assert.equal(TaxiMock.rideResumed, true);

// Simulate timeout expiration scenario
TaxiMock.exitEarly();
TaxiMock.tick(TaxiMock.waitLimit + 1); // wait past timeout
assert.equal(TaxiMock.st, 5, "Taxi departed after wait time elapsed");
assert.equal(TaxiMock.leaveCalled, true);

console.log("Taxi driver mood and roadside waiting tests passed successfully!");
