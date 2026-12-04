// Test for realistic surface recovery (grass and snow) and delta pruning
import assert from "node:assert";
import fs from "node:fs";

const LNCY = 16;
const LSY = 256;
const MAT = { grass: 4, dirt: 12, sand: 13, stone: 5, plank: 2, brick: 1 };
const ckey = (cx, cz) => ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
let _time = 1000;
const now = () => _time;

const Vox = {
  same(a, b) {
    if (a === b) return true;
    if (typeof a === "number" || typeof b === "number") return false;
    for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) return false;
    return true;
  }
};

const relaxCode = fs.readFileSync("src/game/79_relax.js", "utf8");
new Function("LNCY", "LSY", "MAT", "ckey", "now", "Vox", relaxCode)(LNCY, LSY, MAT, ckey, now, Vox);

class MockLand {
  constructor() {
    this.inf = true;
    this.cols = new Map();
    this.dirty = new Set();
    this.pm = new Uint8Array(256);
    this.pm[1] = MAT.brick;
    this.pm[2] = MAT.plank;
    this.pm[4] = MAT.grass;
    this.pm[5] = MAT.stone;
    this.pm[12] = MAT.dirt;
    this.pm[13] = MAT.sand;
    this.pm[50] = 50; // snow block id
    this.B = { grass: 4, dirt: 12, sand: 13, stone: 5, snow: 50 };
    this._bases = new Map();
  }
  base(cx, cz) {
    const k = ckey(cx, cz);
    if (!this._bases.has(k)) {
      const ch = Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)); // default grass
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

// 1. Grass recovering over exposed dirt track
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const c = { cx: 1, cz: 1, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)) };
  w.cols.set(ckey(1, 1), c);

  // Dirt track trodden over grass in cy = 1
  c.ch[1] = new Uint16Array(4096).fill(12); // dirt
  c.mod |= (1 << 1);
  Relax.touch(16, 16);

  _time += 2000;
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);

  assert.equal(c.ch[1][0], 4, "Grass naturally regrew over dirt track");
  assert.equal(c.mod & 2, 0, "Chunk pruned from delta");
}

// 2. Snow recovering over tracks
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const k = ckey(2, 2);
  const baseCh = Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(50)); // snowy biome
  w._bases.set(k, { cx: 2, cz: 2, ch: baseCh });

  const c = { cx: 2, cz: 2, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(50)) };
  w.cols.set(k, c);

  // Footprint / tyre ruts in snow down to air / dirt
  c.ch[1] = new Uint16Array(4096).fill(0); // rut
  c.mod |= (1 << 1);
  Relax.touch(32, 32);

  _time += 2000;
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);

  assert.equal(c.ch[1][0], 50, "Snow settled over the ruts/tracks");
  assert.equal(c.mod & 2, 0, "Snow chunk pruned from delta");
}

// 3. Stone quarry / mountain excavation must NEVER recover!
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const k = ckey(3, 3);
  const baseCh = Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(5)); // stone mountain
  w._bases.set(k, { cx: 3, cz: 3, ch: baseCh });

  const c = { cx: 3, cz: 3, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(5)) };
  w.cols.set(k, c);

  // Excavated mine in rock (cy = 1)
  c.ch[1] = new Uint16Array(4096).fill(0); // mined out
  c.mod |= (1 << 1);
  Relax.touch(48, 48);

  _time += 2000;
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);

  assert.equal(c.ch[1][0], 0, "Excavated mine remains mined out (never recovers)");
  assert.equal(c.mod & 2, 2, "Stone excavation stays in delta permanently");
}

// 4. Player buildings (plank/brick) must NEVER recover
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const c = { cx: 4, cz: 4, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)) };
  w.cols.set(ckey(4, 4), c);

  c.ch[1] = new Uint16Array(4096).fill(2); // planks
  c.mod |= (1 << 1);
  Relax.touch(64, 64);

  _time += 2000;
  Relax.tick(0.2, { x: 0, y: 0, z: 0 }, w);

  assert.equal(c.ch[1][0], 2, "Planks remain intact");
  assert.equal(c.mod & 2, 2, "Building stays in delta");
}

console.log("Realistic surface recovery tests passed!");
