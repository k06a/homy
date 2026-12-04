// Test for procedural relaxation and save delta pruning (src/game/79_relax.js)
import assert from "node:assert";
import fs from "node:fs";

// Mock minimal environment
const LNCY = 16;
const LSY = 256;
const MAT = { grass: 1, dirt: 2, sand: 3, stone: 4, water: 5, plank: 6, brick: 7 };
const ckey = (cx, cz) => ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
let _time = 1000;
const now = () => _time;

// Mock Vox
const Vox = {
  same(a, b) {
    if (a === b) return true;
    if (typeof a === "number" || typeof b === "number") return false;
    for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) return false;
    return true;
  }
};

// Load 79_relax.js
const relaxCode = fs.readFileSync("src/game/79_relax.js", "utf8");
new Function("LNCY", "LSY", "MAT", "ckey", "now", "Vox", relaxCode)(LNCY, LSY, MAT, ckey, now, Vox);

// Mock World / Land
class MockLand {
  constructor() {
    this.inf = true;
    this.cols = new Map();
    this.dirty = new Set();
    this.pm = new Uint8Array(256);
    this.pm[1] = MAT.grass;
    this.pm[2] = MAT.dirt;
    this.pm[3] = MAT.sand;
    this.pm[4] = MAT.stone;
    this.pm[5] = MAT.water;
    this.pm[10] = MAT.plank;
    this.pm[11] = MAT.brick;
    this._bases = new Map();
  }
  base(cx, cz) {
    const k = ckey(cx, cz);
    if (!this._bases.has(k)) {
      const ch = Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(2)); // baseline dirt
      this._bases.set(k, { cx, cz, ch });
    }
    return this._bases.get(k);
  }
  raw(c) { return c; }
  asBase(c, cy) {
    return Vox.same(c.ch[cy], this.base(c.cx, c.cz).ch[cy]);
  }
  back(c, cy) {
    const b = this.base(c.cx, c.cz).ch[cy];
    c.ch[cy] = b.slice();
    c.mod &= ~(1 << cy);
  }
}

// 1. Test: Natural crater is healed and pruned
{
  Relax.reset();
  RELAX.cooldown = 1; // 1s for fast test
  RELAX.batch = 4096; // restore fast for test

  const w = new MockLand();
  const c = { cx: 10, cz: 10, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(2)) };
  w.cols.set(ckey(10, 10), c);

  // Dig a crater in natural terrain (cy = 1)
  c.ch[1] = new Uint16Array(4096).fill(0); // cleared to air
  c.mod |= (1 << 1);
  Relax.touch(10 * 16, 10 * 16);

  assert.equal(c.mod & 2, 2, "Chunk 1 is modified");
  assert.equal(w.asBase(c, 1), false, "Chunk does not match base yet");

  // Before cooldown: should not relax
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);
  assert.equal(c.mod & 2, 2, "Cooldown active: chunk still modified");

  // Advance time past cooldown
  _time += 2000;
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);

  // After relaxation: natural cells restored, chunk released from mod!
  assert.equal(w.asBase(c, 1), true, "Chunk matches base now");
  assert.equal(c.mod & 2, 0, "Chunk 1 is no longer modified (pruned from delta!)");
}

// 2. Test: Player-built structures (wood/brick) are NEVER relaxed
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const c = { cx: 20, cz: 20, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(2)) };
  w.cols.set(ckey(20, 20), c);

  // Player builds a house of planks (id: 10) in cy = 2
  c.ch[2] = new Uint16Array(4096).fill(10);
  c.mod |= (1 << 2);
  Relax.touch(20 * 16, 20 * 16);

  _time += 5000; // time passes
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);

  // House must remain completely untouched!
  assert.equal(c.ch[2][0], 10, "Planks are intact");
  assert.equal(c.mod & (1 << 2), 1 << 2, "Player-built chunk remains in delta");
}

console.log("Relax tests passed successfully!");
