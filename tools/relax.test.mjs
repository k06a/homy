// Test for deterministic surface recovery (grass & snow), zero wall-clock dependency, and non-blocking async baseline generation
import assert from "node:assert";
import fs from "node:fs";

const LNCY = 16;
const LSY = 256;
const MAT = { grass: 4, dirt: 12, sand: 13, stone: 5, plank: 2, brick: 1 };
const ckey = (cx, cz) => ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);

const Vox = {
  same(a, b) {
    if (a === b) return true;
    const na = typeof a === "number", nb = typeof b === "number";
    if (na && nb) return false;
    if (na) { for (let i = 0; i < 4096; i++) if (b[i] !== a) return false; return true; }
    if (nb) { for (let i = 0; i < 4096; i++) if (a[i] !== b) return false; return true; }
    for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) return false;
    return true;
  }
};

const relaxCode = fs.readFileSync("src/game/79_relax.js", "utf8");

// Static Rule 7 check: zero wall-clock or Math.random calls in 79_relax.js
{
  const codeOnly = relaxCode.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n").replace(/\/\/.*$/gm, "");
  assert.equal(/\b(?:now|Date\.now|performance\.now|Math\.random)\s*\(/.test(codeOnly), false, "79_relax.js must never call wall clock or Math.random");
}

// Runtime poison `now` so any hidden wall-clock call throws immediately
const poisonedNow = () => { throw new Error("Wall clock now() must never be called by Relax!"); };

function loadRelax(extraGlobals = {}) {
  const scope = { LNCY, LSY, MAT, ckey, now: poisonedNow, Vox, ...extraGlobals };
  const keys = Object.keys(scope);
  const vals = keys.map(k => scope[k]);
  const fn = new Function(...keys, relaxCode + "\nreturn { Relax, RELAX };");
  return fn(...vals);
}

const { Relax, RELAX } = loadRelax();

class MockLand {
  constructor({ asyncMode = false, defaultBlock = 4 } = {}) {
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
    this.bc = new Map();
    this.defaultBlock = defaultBlock;
    this.asyncMode = asyncMode;
    this.genCalls = 0;
    this.askCalls = 0;
    this._pendingKey = null;
  }
  gen(cx, cz) {
    this.genCalls++;
    const k = ckey(cx, cz);
    if (this._bases.has(k)) return this._bases.get(k);
    const ch = Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(this.defaultBlock));
    return { cx, cz, ch };
  }
  peekBase(cx, cz) {
    const k = ckey(cx, cz), c = this.cols.get(k);
    if (c && c._base) return c._base;
    const g = this.bc.get(k);
    if (g) { if (c && c.mod) c._base = g; return g; }
    if (!this.asyncMode) return this.putBase(cx, cz, this.gen(cx, cz));
    return null;
  }
  hasBase(c) {
    return !!(c && (c._base || this.bc.has(ckey(c.cx, c.cz))));
  }
  putBase(cx, cz, g) {
    const k = ckey(cx, cz);
    this.bc.set(k, g);
    const c = this.cols.get(k);
    if (c && c.mod) c._base = g;
    return g;
  }
  askBase(cx, cz) {
    this.askCalls++;
    if (this.peekBase(cx, cz)) return true;
    if (this._pendingKey !== null) return false; // bounded to 1 pending request at a time
    this._pendingKey = ckey(cx, cz);
    this._pendingCoords = [cx, cz];
    return false;
  }
  completeAsyncBase() {
    if (this._pendingKey === null) return false;
    const [cx, cz] = this._pendingCoords;
    this._pendingKey = null;
    this.putBase(cx, cz, this.gen(cx, cz));
    return true;
  }
  base(cx, cz) {
    return this.peekBase(cx, cz) || this.putBase(cx, cz, this.gen(cx, cz));
  }
  brick(col, cy) {
    return col.ch[cy];
  }
  arr(col, cy) {
    let a = col.ch[cy];
    if (typeof a === "number") {
      const v = a;
      a = col.ch[cy] = new Uint16Array(4096);
      if (v) a.fill(v);
    }
    return a;
  }
  raw(c) { return c; }
  asBase(c, cy) {
    const b = (c._base || this.base(c.cx, c.cz)).ch[cy];
    return Vox.same(c.ch[cy], b);
  }
  back(c, cy) {
    const b = (c._base || this.base(c.cx, c.cz)).ch[cy];
    c.ch[cy] = typeof b === "number" ? b : b.slice();
    c.mod &= ~(1 << cy);
    if (!c.mod) c._base = null;
  }
}

function advanceSim(R, w, seconds, stepDt = 0.1) {
  const steps = Math.round(seconds / stepDt);
  for (let i = 0; i < steps; i++) R.tick(stepDt, { x: 0, y: 0, z: 0 }, w);
}

// 1. Grass recovering over exposed dirt track (purely on simulation dt, with poisoned now())
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const c = { cx: 1, cz: 1, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)) };
  w.cols.set(ckey(1, 1), c);

  c.ch[1] = new Uint16Array(4096).fill(12); // dirt track over grass
  c.mod |= (1 << 1);
  Relax.touch(16, 16);

  // Before cooldown (0.5 s < 1.0 s): still dirt
  advanceSim(Relax, w, 0.5);
  assert.equal(c.ch[1][0], 12, "Dirt stays before simulation cooldown expires");

  // Past cooldown (total 1.2 s > 1.0 s): regrows grass and prunes delta
  advanceSim(Relax, w, 0.7);
  assert.equal(c.ch[1][0], 4, "Grass naturally regrew over dirt track");
  assert.equal(c.mod & 2, 0, "Chunk pruned from save delta");
}

// 2. Snow recovering over tracks (including uniform-number baseline chunk!)
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const k = ckey(2, 2);
  const baseCh = Array.from({ length: LNCY }, () => 50); // folded uniform snow chunks!
  w._bases.set(k, { cx: 2, cz: 2, ch: baseCh });

  const c = { cx: 2, cz: 2, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(50)) };
  w.cols.set(k, c);

  c.ch[1] = new Uint16Array(4096).fill(0); // tyre ruts in snow
  c.mod |= (1 << 1);
  Relax.touch(32, 32);

  advanceSim(Relax, w, 1.5);
  assert.equal(Vox.same(c.ch[1], 50), true, "Snow settled over the ruts/tracks against folded baseline");
  assert.equal(c.mod & 2, 0, "Snow chunk pruned from delta");
}

// 3. Stone quarry / mountain excavation must NEVER recover
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 4096;

  const w = new MockLand();
  const k = ckey(3, 3);
  const baseCh = Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(5));
  w._bases.set(k, { cx: 3, cz: 3, ch: baseCh });

  const c = { cx: 3, cz: 3, mod: 0, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(5)) };
  w.cols.set(k, c);

  c.ch[1] = new Uint16Array(4096).fill(0);
  c.mod |= (1 << 1);
  Relax.touch(48, 48);

  advanceSim(Relax, w, 2.0);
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

  advanceSim(Relax, w, 2.0);
  assert.equal(c.ch[1][0], 2, "Planks remain intact");
  assert.equal(c.mod & 2, 2, "Building stays in delta");
}

// 5. Cross-framerate determinism: 30 fps client vs 60 fps client heal identically on the same sim second
{
  const peer30 = loadRelax();
  const peer60 = loadRelax();
  peer30.RELAX.cooldown = 2.0; peer30.RELAX.batch = 8;
  peer60.RELAX.cooldown = 2.0; peer60.RELAX.batch = 8;

  const w30 = new MockLand(), w60 = new MockLand();
  for (const w of [w30, w60]) {
    const c = { cx: 5, cz: 5, mod: 2, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)) };
    c.ch[1] = new Uint16Array(4096).fill(12);
    w.cols.set(ckey(5, 5), c);
  }
  peer30.Relax.touch(80, 80);
  peer60.Relax.touch(80, 80);

  // Run 3.0 simulated seconds: 90 frames at 1/30 vs 180 frames at 1/60
  for (let i = 0; i < 90; i++) peer30.Relax.tick(1 / 30, { x: 0, y: 0, z: 0 }, w30);
  for (let i = 0; i < 180; i++) peer60.Relax.tick(1 / 60, { x: 0, y: 0, z: 0 }, w60);

  const ch30 = w30.cols.get(ckey(5, 5)).ch[1];
  const ch60 = w60.cols.get(ckey(5, 5)).ch[1];
  assert.deepEqual(ch30, ch60, "30 fps and 60 fps clients healed the exact same cells deterministically");
}

// 6. Rule 8: Relax.tick NEVER runs synchronous Land.gen on the main thread when c._base is cold!
{
  Relax.reset();
  RELAX.cooldown = 1;
  RELAX.batch = 2048;

  const w = new MockLand({ asyncMode: true, defaultBlock: 4 });
  const c1 = { cx: 7, cz: 7, mod: 2, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)) };
  const c2 = { cx: 8, cz: 8, mod: 2, sv: 0, ch: Array.from({ length: LNCY }, () => new Uint16Array(4096).fill(4)) };
  c1.ch[1] = new Uint16Array(4096).fill(12);
  c2.ch[1] = new Uint16Array(4096).fill(12);
  w.cols.set(ckey(7, 7), c1);
  w.cols.set(ckey(8, 8), c2);

  Relax.touch(7 * 16, 7 * 16);
  Relax.touch(8 * 16, 8 * 16);

  // Advance past cooldown while c._base is cold: Relax.tick must request async baseline and NEVER call w.gen!
  advanceSim(Relax, w, 1.5);
  assert.equal(w.genCalls, 0, "Relax.tick NEVER called synchronous Land.gen on the main thread when c._base was cold");
  assert.ok(w.askCalls > 0, "Relax.tick requested baseline asynchronously via askBase");
  assert.deepEqual(w._pendingCoords, [7, 7], "At most 1 pending baseline column queued at a time");
  assert.equal(c1.ch[1][0], 12, "Cells wait cleanly without stalling the frame");

  // Simulate background worker completing baseline for (7, 7)
  w.completeAsyncBase();
  assert.ok(c1._base, "c1._base populated when background baseline arrived");
  const genAfterWorker = w.genCalls;

  // Two steps of 2048 cells heal all 4096 cells in O(1) memory reads and prune c1.mod via w.back!
  advanceSim(Relax, w, 0.2);
  assert.equal(w.genCalls, genAfterWorker, "Zero main-thread Land.gen during stepCol + asBase + back");
  assert.equal(c1.ch[1][0], 4, "Grass healed once async baseline arrived");
  assert.equal(c1.mod, 0, "c1.mod pruned to 0 via w.back");
  assert.equal(c1._base, null, "c1._base released after column returned to baseline");
}

// 7. End-to-end integration with real Land + JobQ + Relax in the game VM
{
  const { game } = await import("./gen/lib.mjs");
  const W = await game(), G = W.G;
  const RelaxVM = W.ctx.Relax, RELAXVM = W.ctx.RELAX;
  const lot = {
    pal: [null], sx: 16, sz: 16,
    meta: { ox: 0, oz: 0, nf: 1, fh: 10, box: { x0: 0, x1: 15, z0: 0, z1: 15 }, trees: [], spawn: { x: 8, y: 80, z: 8, yaw: 0 } }
  };
  const L = new W.Land(20261205, lot);
  RelaxVM.reset();
  RELAXVM.cooldown = 1;
  RELAXVM.batch = 4096;

  // Pick a wilderness column outside the home lot and find a grass surface cell
  let target = null;
  for (let cx = 8; cx <= 20 && !target; cx++) {
    const col = L.own(cx, 8);
    for (let lx = 2; lx < 14 && !target; lx++) {
      for (let lz = 2; lz < 14 && !target; lz++) {
        const wx = cx * 16 + lx, wz = 8 * 16 + lz;
        const topY = L.topOf(col, (lz << 4) | lx, 255);
        if (topY > 0) {
          const id = L.get(wx, topY, wz);
          if (L.pm[id] === W.MAT.grass && RelaxVM.isRelaxable(L, wx, topY, wz)) {
            target = { col, cx, cz: 8, wx, wy: topY, wz, origId: id };
          }
        }
      }
    }
  }
  assert.ok(target, "found natural grass cell in real Land column");

  // Edit the grass cell to bare dirt (marks col.mod and calls Relax.touch)
  L.set(target.wx, target.wy, target.wz, L.B.dirt);
  assert.equal(L.get(target.wx, target.wy, target.wz), L.B.dirt);
  assert.ok(target.col.mod !== 0, "real column marked modified");

  // Evict baseline cache so c._base is completely cold
  if (L.bc) L.bc.clear();
  target.col._base = null;
  L._bpend = null;

  // Spy on L.gen while running Relax.tick inside a frame (Land.fr = 1)
  let syncGenCalls = 0;
  const origGen = L.gen.bind(L);
  L.gen = (cx, cz) => { syncGenCalls++; return origGen(cx, cz); };

  W.Land.fr = 1;
  try {
    for (let i = 0; i < 15; i++) RelaxVM.tick(0.1, { x: 0, y: 80, z: 0 }, L);
  } finally {
    W.Land.fr = 0;
  }
  assert.equal(syncGenCalls, 0, "Real Land: Relax.tick triggered ZERO synchronous Land.gen calls when c._base was cold");
  assert.equal(L.hasBase(target.col), false, "Baseline not yet generated synchronously");

  // Drain Land's background job queue outside Walk.update (runs mesh neighbours + baseline job)
  for (let i = 0; i < 100 && !L.hasBase(target.col); i++) L.remesh(50);   // (50 ms of work a call: a slow machine needs more of them)
  const genAfterRemesh = syncGenCalls;
  assert.ok(genAfterRemesh >= 1, "Background job generated baseline outside Relax.tick");
  assert.equal(L.hasBase(target.col), true, "Baseline is now cached on column");

  // Next Relax.tick inside a frame heals the dirt scar back to grass in O(1) and prunes col.mod!
  W.Land.fr = 1;
  try {
    RelaxVM.tick(0.1, { x: 0, y: 80, z: 0 }, L);
  } finally {
    W.Land.fr = 0;
  }
  assert.equal(syncGenCalls, genAfterRemesh, "Zero Land.gen calls during frame healing + Land.back");
  assert.equal(L.get(target.wx, target.wy, target.wz), target.origId, "Real Land grass cell healed back to seed baseline");
  assert.equal(target.col.mod, 0, "Real Land column pruned from save delta via Land.back");
  assert.equal(target.col._base, null, "Cached _base released once column is pristine");
  assert.ok(G, "game globals verified");
}

// 8. A column with nothing left to heal costs nothing. A world somebody has dug in keeps its quarries for ever; every step looked through all
// of them again and asked the generator about every cell taken away (Terr.road, Terr.at): 90 000 cells were 90 000 reads, a tenth of a second
// of a phone ten times a second. What heals is found by reading the blocks, a place is asked about once, and a column at rest is left alone
// until something in it changes
{
  const { game } = await import("./gen/lib.mjs");
  const W = await game(), R = W.ctx.Relax, X = W.ctx.RELAX, r = 14, X0 = 900, Z0 = -900;
  const L = new W.Land(323441721, { pal: [null], sx: 16, sz: 16, meta: { ox: 0, oz: 0, nf: 1, fh: 10, box: { x0: 0, x1: 15, z0: 0, z1: 15 }, trees: [], spawn: { x: 8, y: 80, z: 8, yaw: 0 } } });
  W.G.Walk.w = L; R.reset(); X.cooldown = 0; X.batch = 4096;
  for (let z = (Z0 - r) >> 4; z <= (Z0 + r) >> 4; z++) for (let x = (X0 - r) >> 4; x <= (X0 + r) >> 4; x++) L.own(x, z);
  const gy = Math.round(L.T.at(X0, Z0)), cut = [];
  for (let y = -r; y <= 2; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (x * x + y * y + z * z <= r * r && L.get(X0 + x, gy + y, Z0 + z)) cut.push(X0 + x, gy + y, Z0 + z, 0);
  L.clear(cut); const mods = () => [...L.cols.values()].filter(c => c.mod);
  for (const c of mods()) c._base = L.gen(c.cx, c.cz);
  let reads = 0, bricks = 0; const at = L.T.at, brick = L.brick, step = () => R.tick(0.1, { x: 0, y: 0, z: 0 }, L);
  L.T.at = function (...a) { reads++; return at.apply(this, a); }; L.brick = function (...a) { bricks++; return brick.apply(this, a); };
  const places = mods().length * 256; assert.ok(cut.length / 4 > 2 * places, "a quarry deeper than its places are many");
  for (let i = 0; i < 60; i++) step();
  assert.ok(reads <= 4 * places, `the generator is asked ${reads} times about ${places} places`);
  assert.ok(mods().length > 0, "the quarry stays"); reads = bricks = 0;
  for (let i = 0; i < 20; i++) step();
  assert.equal(reads, 0, "a quarry at rest asks the generator nothing"); assert.equal(bricks, 0, "a quarry at rest is not read");
  // (a change wakes its column: a scar in the grass beside the quarry heals)
  let g = null; for (const c of mods()) for (let i = 0; i < 256 && !g; i++) { const y = L.topOf(c, i, 255), x = c.cx * 16 + (i & 15), z = c.cz * 16 + (i >> 4); if (y > 0 && c.mod >> (y >> 4) & 1 && L.get(x, y, z) === L.cell(c._base, i, y) && L.pm[L.get(x, y, z)] === W.MAT.grass && R.isRelaxable(L, x, y, z)) g = [x, y, z, L.get(x, y, z)]; }
  assert.ok(g, "grass beside the quarry"); L.set(g[0], g[1], g[2], L.B.dirt); step(); step();
  assert.equal(L.get(g[0], g[1], g[2]), g[3], "a scar made in a column at rest heals");
  // (and so does one that comes from a save or another device, a chunk at a time)
  const c = L.cols.get(W.G.ckey(g[0] >> 4, g[2] >> 4)), cy = g[1] >> 4, b = Uint16Array.from(L.arr(c, cy)); for (let i = 0; i < 5; i++) step(); assert.ok(R.rests(c));
  b[(g[1] & 15) << 8 | (g[2] & 15) << 4 | (g[0] & 15)] = L.B.dirt; L.brickIn(c.cx, c.cz, cy, b); step(); step();
  assert.equal(L.get(g[0], g[1], g[2]), g[3], "a scar that came with a chunk heals");
}

console.log("Realistic surface recovery, deterministic clock, and non-blocking async baseline tests passed!");
