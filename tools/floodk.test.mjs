// The water engine (src/game/77_flood.js) on a fake world, no browser: node tools/floodk.test.mjs
// 1. the sea (water that runs on into land not loaded) fills a pit up to its level and never above, the same as a plain BFS says;
// 2. a lake smaller than the pit drains into it: both end at one level, the water is kept to within one layer;
// 3. a river (its surface steps down) is endless; 4. a whole chunk of air below the surface is written as one number;
// 5. a shaft one cell wide down to a cave: the stream in the shaft does not cut the cave off, the cave fills;
// 6. furniture cells and cells where flying rubble lands stay dry, a pit above the surface stays dry; 7. undo and redo of the record give back the worlds exactly;
// 8. the end state does not depend on the frame times (determinism);
// 10. the speed: a basin of 1M cells fills in under FLOOD.T + 2 s of game time, a frame of work stays in budget;
// 11. the shades of one sea (ids by depth) are one body poured in its deep shade; a drained lake gets each cell's shade back on undo;
// 12. playing together only the edits travel: a guest's crater and the owner's flood the same on both devices, undo and redo too;
// 13. a cell opened beside a basin while it fills runs in too (no air bubble under the water);
// 14. a dam broken on a hillside: the water runs down as a front, fills a hollow, runs off the edge; no wall at land not loaded;
// 16. the sea runs off nowhere: a crater by it fills up to its level even by a swell or at the edge of the land loaded;
// 17. a cell where rubble is about to land does not stop the water: the pocket behind it fills (the same on every device);
// 18. a crater by a river that steps down fills up to the level of its lower reach;
// 19. a pocket of water in a cave that a crater cuts into is no way off: it is filled over like the land around it;
// 20. a cell emptied again after the water was offered it (a block stood there) fills: no bubble;
// 21. two pours at once (a river and a pond above it): no dry cells under the river's level when both have settled;
// 22. water another pour of the same command let in first is no wall: the empty cells it closed in fill;
// 24. a small water on the way of a pour (a puddle, a few drops) is no wall: the water runs through it;
// 23. water never hangs in the air: a block of water put over a hole falls as one body and keeps its volume, runs over a ledge, stays on flat ground;
// 25. water thrown by a blast is water like any other: come down on the sea it is taken in and the sea stays at its level, a drop on its
//     way is no water for a hole to fill from, the record keeps one net change a cell (redo gives the same world as the first time);
// 26. a rain of thrown water on the sea: every frame of the drops stays in its budget, the sea takes all of it in and is as it was;
// 27. water that came down from the air is spray: it stays only where the land holds it (a pit covered wall to wall, a dimple), never
//     as a sheet on flat ground or on the sea;
// 15. a pond behind such a dam sinks to the floor of the breach, then its stream runs out and the slope dries (no film left).
// the longest single frame of work, in ms: on a runner of GitHub three tests share the cores and one frame in a thousand waits for its turn (54 to 88 ms
// were measured there where the same frames take 20 to 41 on a free machine), so there the bound only catches a frame that grew several times
const FRAME_MS = process.env.GITHUB_ACTIONS ? 200 : 60;
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const LSY = 384, LNCY = 24, MAT = { water: 7 }, ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const Net = { role: '', mute: 0, sent: [], live: () => true, cast(o, b) { this.sent.push([o, new Uint8Array(b)]); } };
const Walk = { w: null }, Crash = { hold: 0 }, Grass = { byCol: new Map(), lift() {} }, CLOCK = { f: null }, now = () => CLOCK.f ? CLOCK.f() : performance.now();   // (CLOCK.f: the clock of a slow device, part 26)
const tr = (ru, en) => en, instDims = () => [1, 1, 1], instColors = () => {};
const { Recs, Hist, CellOut, cellRuns } = new Function('tr', 'instDims', 'instColors', 'Net', 'Flood', read('68_hist.js') + '; return { Recs, Hist, CellOut, cellRuns };')(tr, instDims, instColors, Net, { cancel() {}, reset() {} });
const mk = () => new Function('LSY', 'LNCY', 'MAT', 'ckey', 'Net', 'Walk', 'Crash', 'Grass', 'now', 'Recs', 'Hist', 'CellOut', 'cellRuns', read('77_flood.js') + '; return { Flood, FLOOD, Wet };')(LSY, LNCY, MAT, ckey, Net, Walk, Crash, Grass, now, Recs, Hist, CellOut, cellRuns);
let { Flood, FLOOD, Wet } = mk();
const Vox = new Function('LSY', 'LNCY', read('32_vox.js') + '; return Vox;')(LSY, LNCY);   // the land's doors of a column are the game's own kernels
Hist.reset = function () { this.list = []; this.at = 0; this.cells = 0; };

const W = 1, S = 2, F = 3;   // water, stone, furniture marker
// a fake Land: columns of 24 chunks (numbers or Uint16Array), loaded inside [x0, x1) × [z0, z1) cells
class Land {
  constructor(x0, x1, z0, z1) {
    this.cols = new Map(); this.pm = []; this.pm[W] = MAT.water; this.dirty = new Set(); this.ed = []; this.inf = true; this.pal = [null, [1, 'water'], [2, 'stone']];
    for (let cz = z0 >> 4; cz < z1 >> 4; cz++) for (let cx = x0 >> 4; cx < x1 >> 4; cx++) this.cols.set(ckey(cx, cz), { cx, cz, ch: new Array(LNCY).fill(0), mod: 0, sv: 0, z: null, occ: null });
  }
  bid(a) { return a; }
  cell(c, o, y) { return Vox.at(c.ch, o, y); } one(c, cy) { return Vox.uni(c.ch, cy); } brick(c, cy) { return Vox.brick(c.ch, cy); } fillBrick(c, cy, id) { Vox.fill(c.ch, cy, id); } fold(c, cy) { return Vox.fold(c.ch, cy); }
  arr(col, cy) { let a = col.ch[cy]; if (typeof a === 'number') { const v = a; a = col.ch[cy] = new Uint16Array(4096); if (v) a.fill(v); } return a; }
  col(cx, cz) { return this.cols.get(ckey(cx, cz)); }
  get(x, y, z) { const c = this.col(x >> 4, z >> 4); if (!c || y < 0 || y >= LSY) return 0; const a = c.ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; }
  put(x, y, z, id) { const c = this.col(x >> 4, z >> 4); this.arr(c, y >> 4)[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] = id; }
  set(x, y, z, id) { this.put(x, y, z, id); const cm = this.col(x >> 4, z >> 4); cm.mod |= 1 << (y >> 4); const D = this.dev; if (!id) (D ? D.F : Flood).near(this, x, y, z); else if (this.pm[id] === MAT.water) (D ? D.F : Flood).hang(this, x, y, z); if (D && !D.Net.mute) D.out.push([x, y, z, id, D.F.nk ? D.F.nk() : 0]); return true; }   // dev: a device of a game together (12)
  occAt(x, y, z) { const c = this.col(x >> 4, z >> 4), o = c && c.occ && c.occ[y >> 4]; return o ? o[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] : 0; }
  furn(x, y, z) { const c = this.col(x >> 4, z >> 4); c.occ = c.occ || []; (c.occ[y >> 4] = c.occ[y >> 4] || new Uint8Array(4096))[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] = 1; }
  modMark() {} modEdit() {} ltAt() {}
  box(x0, x1, y0, y1, z0, z1, id) { for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) this.put(x, y, z, id); }
  hash() { let h = 0; for (const [k, c] of [...this.cols].sort((a, b) => a[0] - b[0])) for (let cy = 0; cy < LNCY; cy++) { const a = c.ch[cy]; if (typeof a === 'number') h = (h * 31 + a * 4097 + cy) | 0; else for (let i = 0; i < 4096; i++) h = (h * 31 + a[i]) | 0; } return h; }
  count(id, x0, x1, y0, y1, z0, z1) { let n = 0; for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (this.get(x, y, z) === id) n++; return n; }
}
// the command that opens the way, as the game does it: Flood.cur while it runs, then pushed to the history
const dig = (w, cells) => { const c = { cells: cells.length, do: w => cells.forEach(([x, y, z]) => w.set(x, y, z, 0)), undo: w => cells.forEach(([x, y, z, o]) => w.put(x, y, z, o)) }; Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } Hist.list.push(c); Hist.at = Hist.list.length; return c; };
const run = (dts, max = 60) => { let t = 0, i = 0; while (Flood.busy() && t < max) { const dt = dts[i++ % dts.length]; Flood.update(dt); t += dt; } return t; };
const pit = (w, x0, x1, y0, y1, z0, z1) => { const c = []; for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (w.get(x, y, z)) c.push([x, y, z, w.get(x, y, z)]); return c; };
// the truth: empty cells below the level joined to water (a plain BFS over the whole loaded box)
const truth = (w, L, x0, x1, z0, z1) => { const seen = new Set(), q = [], k = (x, y, z) => x + ',' + y + ',' + z; let n = 0;
  for (let z = z0; z < z1; z++) for (let y = 0; y < L; y++) for (let x = x0; x < x1; x++) if (w.get(x, y, z) === W) { seen.add(k(x, y, z)); q.push([x, y, z]); }
  while (q.length) { const [x, y, z] = q.pop(); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + a, Y = y + b, Z = z + c; if (Y < 0 || Y >= L || X < x0 || X >= x1 || Z < z0 || Z >= z1 || seen.has(k(X, Y, Z))) continue; seen.add(k(X, Y, Z)); const id = w.get(X, Y, Z); if (id === 0 && !w.occAt(X, Y, Z)) { n++; q.push([X, Y, Z]); } else if (id === W) q.push([X, Y, Z]); } }
  return n; };
const fresh = w => { Flood.reset(); Hist.reset(); Walk.w = w; Net.sent.length = 0; };

{ // 1. the sea: water in x < 32 up to y 40 runs off the loaded box (x from 0); land x ≥ 32 to y 44; a pit 20 × 20 × 30 by the shore
  const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);
  const furn = [40, 20, 30]; w.box(32, 52, 12, 44, 20, 40, 0); w.furn(...furn);   // the pit, emptied by hand first (not a command)...
  w.box(32, 52, 12, 44, 20, 40, S); const c = dig(w, pit(w, 32, 52, 12, 44, 20, 40));   // ...then as one command
  const dry0 = truth(w, 40, 0, 96, 0, 64); assert(dry0 > 10000, 'a pit to fill: ' + dry0);
  const t = run([1 / 60]); assert(!Flood.busy(), 'the water stops');
  assert.equal(truth(w, 40, 0, 96, 0, 64), 0, 'every cell below the sea joined to it is wet');
  assert.equal(w.count(W, 32, 52, 40, 44, 20, 40), 0, 'never above the sea');
  assert.equal(w.get(...furn), 0, 'furniture stays dry');
  assert(t <= FLOOD.T + .5, 'fills in time: ' + t.toFixed(2));
  assert(c.wet && c.wet.length >= dry0, 'the command holds the water: ' + (c.wet && c.wet.length));
  // 7. undo / redo
  const h1 = w.hash(); Flood.mute++; c.wet.undo(w); c.undo(w); Flood.mute--; w.box(32, 52, 12, 44, 20, 40, S);
  const h0 = (() => { const v = new Land(0, 96, 0, 64); v.box(0, 96, 0, 44, 0, 64, S); v.box(0, 32, 10, 40, 0, 64, W); v.box(0, 32, 40, 44, 0, 64, 0); return v.hash(); })();
  assert.equal(w.hash(), h0, 'undo gives the world back');
  Flood.mute++; c.do(w); c.wet.do(w); Flood.mute--; assert.equal(w.hash(), h1, 'redo brings the water back');
  // the water that has come to rest is packed: the same water back and forth, and water that comes later joins it
  { const n = c.wet.length, b = c.wet.bytes, rows = c.wet.rows().filter(e => e[5]).map(String).sort(); c.wet.seal(); assert(c.wet.zip && c.wet.bytes * 4 < b, `packed: ${b} → ${c.wet.bytes} bytes`); const z = c.wet.bytes;
    Flood.mute++; c.wet.undo(w); c.undo(w); c.do(w); c.wet.do(w); Flood.mute--; assert.equal(w.hash(), h1, 'packed: the same water'); assert.equal(c.wet.bytes, z); assert.equal(c.wet.length, n);
    console.log('packed water: ok', { cells: n, bytes: b, packed: z }); assert.deepEqual(c.wet.rows().filter(e => e[5]).map(String).sort(), rows, 'the same entries'); assert(!c.wet.zip); }
  console.log('sea: ok', { cells: c.wet.length, chunks: c.wet.cs.length, t: +t.toFixed(2) });
}
{ // 2. a lake (12 × 12 × 6 cells of water, surface y 40) with a pit 10 × 10 × 10 next to it, deeper than the lake: both sink and rise to one level
  const w = new Land(0, 64, 0, 64); fresh(w); w.box(0, 64, 0, 44, 0, 64, S); w.box(20, 32, 34, 40, 20, 32, W);
  const lake = 12 * 12 * 6;
  dig(w, pit(w, 32, 42, 30, 40, 22, 32)); run([1 / 60]); assert(!Flood.busy());
  const tot = w.count(W, 0, 64, 0, 64, 0, 64); assert(Math.abs(tot - lake) <= 144, `water kept within a layer: ${tot} vs ${lake}`);
  let top = -1, topL = -1; for (let y = 0; y < 44; y++) { if (w.get(36, y, 26) === W) top = y; if (w.get(25, y, 25) === W) topL = y; }
  assert.equal(top, topL, 'one level both sides: ' + top + ' ' + topL); assert(top < 39 && top > 14, 'the lake sank: ' + top);
  assert.equal(w.count(W, 0, 64, top + 1, 44, 0, 64), 0, 'nothing above the level');
  console.log('lake: ok', { level: top, water: tot });
}
{ // 3. a river inside the loaded box: its surface steps down (y 40 for x < 24, y 37 beyond), it is endless even inside the loaded box
  const w = new Land(0, 64, 0, 64); fresh(w); w.box(0, 64, 0, 44, 0, 64, S); w.box(4, 24, 30, 40, 28, 36, W); w.box(24, 48, 30, 37, 28, 36, W); w.box(24, 48, 37, 44, 28, 36, 0);
  w.box(10, 20, 10, 40, 36, 46, 0); w.box(10, 20, 10, 40, 36, 46, S); dig(w, pit(w, 10, 20, 10, 40, 36, 46)); run([1 / 60]);
  assert.equal(w.count(W, 10, 20, 10, 40, 36, 46), 10 * 10 * 30, 'the pit by the river fills up to its level');
  assert.equal(w.count(W, 4, 24, 30, 40, 28, 36), 20 * 10 * 8, 'the river keeps its water');
  console.log('river: ok');
}
{ // 4. a whole chunk of air below the surface: one number; 5. a one-cell shaft from the sea floor down to a cave
  const w = new Land(0, 64, 0, 64); fresh(w); w.box(0, 64, 0, 60, 0, 64, S); w.box(0, 64, 50, 58, 0, 40, W);   // the sea above the land, z < 40: it reaches the box's edge
  w.box(16, 48, 0, 32, 32, 64, 0);   // a cave of two chunks layers, air, 16..48 × 0..32 × 32..64 (not a command: it was there)
  w.box(20, 21, 32, 49, 36, 37, 0);   // a shaft 1 × 1 from the cave roof (y 32) up to the lid under the sea floor (y 49), x 20 z 36
  const c = dig(w, [[20, 49, 36, S]]);   // dig the lid
  run([1 / 60]);
  assert.equal(w.count(W, 16, 48, 0, 32, 32, 64), 32 * 32 * 32, 'the cave below the shaft fills');
  const col = w.col(2, 2); assert.equal(col.ch[0], W, 'a chunk all of water is one number again');
  assert(c.wet.cs.length >= 8, 'recorded as chunks: ' + c.wet.cs.length);
  console.log('shaft and chunks: ok', { chunks: c.wet.cs.length, bytes: c.wet.bytes });
}
{ // 6. a pit above the surface stays dry; 8. frame times do not change the end
  const build = () => { const w = new Land(0, 64, 0, 64); w.box(0, 64, 0, 44, 0, 64, S); w.box(0, 24, 10, 30, 0, 64, W); return w; };
  const ends = [];
  for (const dts of [[1 / 60], [1 / 30, 1 / 144, .1], [.016, .05]]) { const w = build(); fresh(w); w.box(24, 40, 5, 44, 10, 30, 0); w.box(24, 40, 5, 44, 10, 30, S); dig(w, pit(w, 24, 40, 5, 44, 10, 30)); run(dts); ends.push(w.hash()); assert.equal(w.count(W, 24, 40, 30, 44, 10, 30), 0, 'dry above the surface'); }
  assert(ends.every(h => h === ends[0]), 'the same world whatever the frames');
  { const w = build(); fresh(w); const k = (x, y, z) => (y * 65536 + z + 32768) * 65536 + x + 32768; Crash.rc = new Set([k(30, 12, 20), k(25, 29, 15)]);   // rubble on its way to two cells of the pit
    dig(w, pit(w, 24, 40, 5, 44, 10, 30)); run([1 / 60]); Crash.rc = null;
    assert.equal(w.get(30, 12, 20) + w.get(25, 29, 15), 0, 'cells where rubble lands stay free'); assert.equal(w.get(31, 12, 20), W, 'the rest fills'); }
  const w = build(); fresh(w); w.box(40, 50, 35, 44, 40, 50, 0); w.box(40, 50, 35, 44, 40, 50, S); dig(w, pit(w, 40, 50, 35, 44, 40, 50)); run([1 / 60]);
  assert.equal(w.count(W, 40, 50, 0, 44, 40, 50), 0, 'a pit inland stays dry');
  console.log('determinism and dry pits: ok');
}
{ // 12. playing together: only the edits travel (a hole is the player's input), every device lets the water run itself with the same
  // engine and ends with the same world, both ways (a guest's crater on the owner's device, the owner's on the guest's); an undo or a
  // redo travels as one 'fu' message and each device takes back or brings back the water it ran itself; no water ever goes over the net
  const device = (role, pid) => {
    const D = { pid, out: [] }, Wk = { w: null }, hp = {};
    D.Net = { role, mute: 0, sent: [], live: () => true, cast(o, b) { this.sent.push([o, b]); }, tx(P, o, b) { this.sent.push([o, b]); }, fu(k, u) { D.out.push(['fu', k, u]); } };
    D.F = new Function('LSY', 'LNCY', 'MAT', 'ckey', 'Net', 'Walk', 'Crash', 'Grass', 'now', 'Recs', 'Hist', read('77_flood.js') + '; return Flood;')(LSY, LNCY, MAT, ckey, D.Net, Wk, Crash, Grass, now, Recs, hp);
    D.H = new Function('tr', 'instDims', 'instColors', 'Net', 'Flood', read('68_hist.js') + '; return Hist;')(tr, instDims, instColors, D.Net, D.F); Object.setPrototypeOf(hp, D.H);
    D.on = w => { w.dev = D; Wk.w = w; D.w = w; D.F.reset(); D.H.list = []; D.H.at = 0; D.H.cells = 0; return D; };
    D.dig = cells => { const w = D.w, c = { cells: cells.length, do: w => cells.forEach(([x, y, z]) => w.set(x, y, z, 0)), undo: w => cells.forEach(([x, y, z, o]) => w.set(x, y, z, o)) }; D.F.cur = c; try { c.do(w); } finally { D.F.cur = null; } D.H.push(c); return c; };
    D.run = () => { let t = 0; while (D.F.busy() && t < 60) { D.F.update(1 / 60); t += 1 / 60; } return t; };
    return D;
  };
  // the messages of one device to the other, in order, as 81_net.js sends them ('b': a batch of cells with one key, 'fu') and applies them
  const deliver = (A, B) => {
    const q = A.out; A.out = []; let i = 0;
    while (i < q.length) {
      const e = q[i];
      if (e[0] === 'fu') { if (B.F.fu) B.F.fu(A.pid, e[1], e[2]); i++; continue; }
      const k = e[4], cells = []; while (i < q.length && q[i][0] !== 'fu' && q[i][4] === k) cells.push(q[i++]);
      const put = () => { B.Net.mute++; try { for (const [x, y, z, id] of cells) B.w.set(x, y, z, id); } finally { B.Net.mute--; } };
      if (B.F.remote) B.F.remote(A.pid, k, put); else put();   // (before build 431 the cells came under Net.mute and no water ran)
    }
  };
  const lake = () => { const w = new Land(0, 64, 0, 64); w.box(0, 64, 0, 44, 0, 64, S); w.box(20, 32, 34, 40, 20, 32, W); return w; };
  const sea = () => { const w = new Land(0, 64, 0, 64); w.box(0, 64, 0, 44, 0, 64, S); w.box(0, 24, 10, 40, 0, 64, W); return w; };
  for (const [name, mkw, box, by] of [['a guest\'s crater by a lake', lake, [32, 44, 26, 40, 20, 34], 'guest'], ['the owner\'s crater by the sea', sea, [24, 40, 12, 44, 8, 30], 'host']]) {
    const host = device('host', 0).on(mkw()), guest = device('guest', 3).on(mkw()), A = by === 'guest' ? guest : host, B = A === guest ? host : guest;
    const h0 = A.w.hash(), c = A.dig(pit(A.w, ...box)); deliver(A, B);
    A.run(); B.run();
    const n = A.w.count(W, box[0], box[1], box[2], box[3], box[4], box[5]);
    assert(n > 500, name + ': the pit fills on the device that made it: ' + n);
    assert.equal(B.w.count(W, box[0], box[1], box[2], box[3], box[4], box[5]), n, name + ': the same water in the pit on the other device');
    assert.equal(B.w.hash(), A.w.hash(), name + ': the same world on both devices');
    assert.equal(host.Net.sent.length + guest.Net.sent.length, 0, name + ': no water went over the net');
    const h1 = A.w.hash(); A.H.undo(A.w); deliver(A, B);
    assert.equal(A.w.hash(), h0, name + ': undo gives the world back'); assert.equal(B.w.hash(), h0, name + ': the undo on the other device too');
    A.H.redo(A.w); deliver(A, B);
    assert.equal(A.w.hash(), h1, name + ': redo'); assert.equal(B.w.hash(), h1, name + ': the redo on the other device too');
    assert(c.nk > 0, name + ': the command has its number for the net');
    console.log('together: ok', name, { cells: n });
  }
  { // a block of water built in the air by a guest falls on both devices to the same cells, whatever their frame times (drops, 23.)
    const mkw = () => { const w = new Land(0, 64, 0, 64); w.box(0, 64, 0, 10, 0, 64, S); w.box(36, 64, 6, 10, 0, 64, 0); w.box(30, 33, 10, 12, 28, 31, S); return w; };   // a ledge and a rock under the block
    const cellsOf = w => { const a = []; for (let y = 0; y < 40; y++) for (let z = 0; z < 64; z++) for (let x = 0; x < 64; x++) if (w.get(x, y, z) === W) a.push(x + ',' + y + ',' + z); return a.join(' '); };
    const host = device('host', 0).on(mkw()), guest = device('guest', 3).on(mkw()), blk = [];
    for (let y = 20; y < 24; y++) for (let z = 27; z < 31; z++) for (let x = 31; x < 37; x++) blk.push([x, y, z]);
    const h0 = cellsOf(guest.w), c = { cells: blk.length, do: w => blk.forEach(([x, y, z]) => w.set(x, y, z, W)), undo: w => blk.forEach(([x, y, z]) => w.set(x, y, z, 0)) };
    guest.F.cur = c; try { c.do(guest.w); } finally { guest.F.cur = null; } guest.H.push(c); deliver(guest, host);
    const dts = [1 / 60, 1 / 20, 1 / 144, 1 / 9, 1 / 30]; let i = 0, t = 0; while (guest.F.busy() && t < 60) { guest.F.update(1 / 60); t += 1 / 60; } t = 0; while (host.F.busy() && t < 60) { const dt = dts[i++ % dts.length]; host.F.update(dt); t += dt; }
    assert(!guest.F.busy() && !host.F.busy(), 'the drops come to rest'); const g1 = cellsOf(guest.w);
    assert.equal(g1.split(' ').length, blk.length, 'the block keeps its ' + blk.length + ' cells'); assert.equal(cellsOf(host.w), g1, 'the same cells of water on both devices, at other frame times');
    assert.equal(guest.w.count(W, 0, 64, 13, 40, 0, 64), 0, 'nothing is left in the air (a cube may lie on the rock)');
    guest.H.undo(guest.w); deliver(guest, host); assert.equal(cellsOf(guest.w), h0, 'undo takes the water back'); assert.equal(cellsOf(host.w), h0, 'on the other device too');
    guest.H.redo(guest.w); deliver(guest, host); assert.equal(cellsOf(guest.w), g1, 'redo brings the puddle back'); assert.equal(cellsOf(host.w), g1, 'on the other device too');
    console.log('together: ok a block of water in the air', { cells: blk.length });
  }
}
{ // 13. a cell opened beside a basin that is filling (rubble taken away, a second blow of the pickaxe) runs in too: its neighbour
  // is still air when it opens, the water reaches it later (before: it stayed an air bubble under the sea, tools/floodnet.test.mjs)
  const w = new Land(0, 64, 0, 64); fresh(w); w.box(0, 64, 0, 44, 0, 64, S); w.box(0, 24, 10, 40, 0, 64, W);
  dig(w, pit(w, 24, 40, 12, 44, 8, 30)); let k = 0; while (Flood.busy() && !(Flood.ps[0].st === 3 && Flood.ps[0].wn > 0 && Flood.ps[0].wn < Flood.ps[0].n / 8) && k++ < 600) Flood.update(1 / 60);
  assert.equal(Flood.ps[0] && Flood.ps[0].st, 3, 'pouring'); assert.equal(w.get(40, 13, 20), S);
  dig(w, [[40, 13, 20, S], [41, 13, 20, S]]); run([1 / 60]);   // a pocket in the wall of the pit, low down, while the water is still below it
  assert.equal(w.get(40, 13, 20), W, 'the cell opened beside the rising water is wet'); assert.equal(w.get(41, 13, 20), W, 'and the one behind it');
  assert.equal(truth(w, 40, 0, 64, 0, 64), 0, 'no air bubble under the sea');
  console.log('late openings: ok');
}
{ // 14. a dam broken on a hillside (Anton, build 445: the water filled fast, but each time up to a boundary that was not there; a flat
  // sheet stood over the valley with a straight wall at the edge of the land loaded). An endless river behind a dam at 40, the valley
  // below falls away to the edge of the land loaded, with a hollow on the way: the water runs down the slope, fills the hollow to its
  // rim and runs on off the edge; it never stands against land not loaded, never above the ground of the slope but for the stream
  const w = new Land(0, 128, 0, 32); fresh(w); const g = x => x < 24 ? 30 : Math.max(4, 30 - ((x - 24) >> 2));   // the ground: flat behind the dam, then down 1 in 4
  for (let x = 0; x < 128; x++) w.box(x, x + 1, 0, g(x), 0, 32, S);
  w.box(0, 128, 0, 46, 0, 4, S); w.box(0, 128, 0, 46, 28, 32, S);   // the valley between two banks higher than the river
  w.box(0, 20, 30, 40, 4, 28, W); w.box(20, 24, 30, 44, 4, 28, S);   // the river (it runs off the box at x 0: endless) and the dam
  w.box(60, 72, g(60) - 6, g(60), 8, 24, 0);   // a hollow 6 deep in the slope
  dig(w, pit(w, 20, 24, 30, 44, 12, 20));   // the breach, 8 wide
  const t0 = run([1 / 60], .6), far0 = (() => { let m = 0; for (let x = 24; x < 128; x++) if (w.count(W, x, x + 1, 0, 44, 0, 32)) m = x; return m; })();
  assert(far0 < 100, 'not at once: the front is at x ' + far0 + ' after ' + t0.toFixed(1) + ' s');
  const t = run([1 / 60], 120); assert(!Flood.busy(), 'the water stops (or runs on as a stream): ' + t.toFixed(1));
  let wall = 0, sheet = 0; for (let z = 0; z < 32; z++) { for (let y = g(127) + 1; y < 44; y++) if (w.get(127, y, z) === W) wall++; for (let x = 76; x < 128; x++) for (let y = g(x) + 1; y < 44; y++) if (w.get(x, y, z) === W) sheet++; }
  assert.equal(wall, 0, 'no water standing against the land not loaded');
  assert(sheet < 2 * 52 * 2, 'below the hollow only a stream runs on the slope, no sheet over the valley: ' + sheet);
  assert.equal(w.count(0, 60, 72, g(60) - 6, g(72) + 1, 8, 24), 0, 'the hollow on the way is full up to its rim (the ground where the slope goes on down)'); { const n = w.count(W, 60, 72, g(72) + 1, 44, 8, 24); assert(n <= 24, 'above the rim only the stream that comes down into it: ' + n); }
  assert(w.count(W, 124, 128, 0, 44, 0, 32) > 0, 'the stream reaches the edge and runs off there');
  console.log('dam: ok', { front_x: far0, game_s: +t.toFixed(1), sheet });
}
{ // 15. a pond (not endless) behind a dam on the same hillside (build 448: after the pond had run out its stream stood on the slope for
  // good, a film of water across the steps of the beach): the pond sinks to the floor of the breach, the stream runs down to the edge,
  // and once the pond stops giving the slope runs dry again from the top; only what stands in a hollow below its rim stays
  const w = new Land(0, 128, 0, 32); fresh(w); const g = x => x < 24 ? 30 : Math.max(4, 30 - ((x - 24) >> 2));
  for (let x = 0; x < 128; x++) w.box(x, x + 1, 0, g(x), 0, 32, S);
  w.box(0, 128, 0, 46, 0, 4, S); w.box(0, 128, 0, 46, 28, 32, S); w.box(0, 4, 0, 46, 0, 32, S);   // banks, and a wall at x 0: a pond
  w.box(4, 20, 30, 40, 4, 28, W); w.box(20, 24, 30, 44, 4, 28, S);   // the pond (16 × 24 × 10) and the dam
  w.box(60, 72, g(60) - 6, g(60), 8, 24, 0);   // a hollow 6 deep in the slope
  const h0 = w.hash(), c = dig(w, pit(w, 20, 24, 34, 44, 12, 20));   // the breach, 8 wide, its floor at 34
  const t0 = run([1 / 60], .6); let far0 = 0; for (let x = 24; x < 128; x++) if (w.count(W, x, x + 1, 0, 44, 0, 32)) far0 = x;
  assert(far0 > 28 && far0 < 100, 'a front: at x ' + far0 + ' after ' + t0.toFixed(1) + ' s');
  const t = run([1 / 60], 120); assert(!Flood.busy(), 'the pond stops giving and the slope dries: ' + t.toFixed(1));
  assert.equal(w.count(W, 4, 20, 30, 34, 4, 28), 16 * 24 * 4, 'the pond keeps what lies below the floor of the breach');
  assert.equal(w.count(W, 4, 20, 34, 46, 4, 28), 0, 'and nothing above it');
  let film = 0; for (let x = 24; x < 128; x++) for (let z = 0; z < 32; z++) for (let y = g(x); y < 46; y++) if (w.get(x, y, z) === W && !(x >= 60 && x < 72 && z >= 8 && z < 24 && y < g(72))) film++;
  assert.equal(film, 0, 'no water left standing on the slope (it runs off once the pond stops giving)');
  assert.equal(w.count(0, 60, 72, g(60) - 6, g(72), 8, 24), 0, 'the hollow on the way stays full up to its rim');
  Flood.mute++; c.wet.undo(w); c.undo(w); Flood.mute--; assert.equal(w.hash(), h0, 'undo gives the pond, the dam and the dry slope back exactly');
  console.log('pond: ok', { front_x: far0, game_s: +t.toFixed(1) });
}
{ // 16. the sea has nowhere lower to run off to (Anton, build 451: he asked whether the sea not flowing in was the edge of the territory; a crater by
  // the sea stayed half dry with the sea standing as a wall). A sea (shades 12..15) with a swell by the shore (a cell higher there, so
  // the rest of the sea is lower than the water beside the crater) and a crater by the shore that reaches the edge of the land loaded: it fills up to the sea's level, every cell of it
  for (const [edge, shade] of [[false, 12], [true, 12], [true, 8]]) {   // the sea; a lake so wide it runs on into land not loaded (build 457: a big lake on a new map)
    const w = new Land(0, 96, 0, 64); fresh(w); w.wave = []; w.wave[W] = shade;
    w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0); w.box(26, 32, 40, 41, 20, 64, W);   // the swell by the shore: the sea there a cell higher than the rest of it
    const z1 = edge ? 64 : 50; dig(w, pit(w, 32, 56, 20, 44, 30, z1)); run([1 / 60], 60);   // the crater: it opens the shore (x 32), down to 20
    assert(!Flood.busy(), 'the sea stops'); assert.equal(truth(w, 40, 0, 96, 0, 64), 0, (edge ? 'at the edge of the land loaded' : 'by a swell') + (shade < 12 ? ', a lake' : '') + ': the crater fills up to the sea, no cell below it dry');
    assert.equal(w.count(W, 32, 56, 41, 44, 30, z1), 0, 'and never above it');
  }
  console.log('sea: ok (a swell, the edge of the land loaded)');
}
{ // 18. a crater by a river that steps down along it (Anton, build 457: not all of the crater filled, and not the right way; a river below the garden): the
  // lower reach is where the water runs off, but only from its surface up: the crater fills up to the level of the lower reach, not
  // only as far as the first cell of river water lower than the source it touches deep down by the bed
  const w = new Land(0, 96, 0, 64); fresh(w); w.wave = []; w.wave[W] = 8;
  w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 32, W); w.box(0, 32, 10, 36, 32, 64, W); w.box(0, 32, 40, 44, 0, 32, 0); w.box(0, 32, 36, 44, 32, 64, 0);   // the upper reach to 39, the lower to 35
  dig(w, pit(w, 32, 56, 20, 44, 8, 56)); run([1 / 60], 60);   // the crater (from the upper reach)
  if (process.env.DBG) for (let y = 20; y < 44; y++) console.log(y, w.count(0, 32, 56, y, y + 1, 8, 56), w.count(W, 32, 56, y, y + 1, 8, 56));
  assert(!Flood.busy(), 'it stops'); assert.equal(w.count(0, 32, 56, 20, 36, 8, 56), 0, 'the crater fills up to the level of the lower reach');
  assert.equal(w.count(W, 32, 56, 37, 44, 8, 56), 0, 'and not above it (the upper reach runs on through it)');
  console.log('river: ok');
}
{ // 19. a pocket of water in a cave the crater cuts into is no way off (Anton, build 457, a big lake on a new map: a river stopped
  // pouring into the crater after two cells, at a pocket of cave water lower than it). A wide lake and a crater whose wall opens a pocket
  // of water 4 × 4 × 3 low down: the crater fills up to the lake, the pocket with it
  const w = new Land(0, 96, 0, 64); fresh(w); w.wave = []; w.wave[W] = 8;
  w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0); w.box(56, 60, 22, 25, 30, 34, W);   // the lake (runs on past x 0) and the pocket
  if (process.env.DBG) { const d0 = Flood.done.bind(Flood); Flood.done = (w, P, i) => { console.log('done', { L: P.L, f: P.f, end: P.end, out: P.out, n: P.n, dl: P.dl, keep: P.keep, dry: P.dry, lake: P.lake && P.lake.cols ? P.lake.cols.length / 3 : -1 }); return d0(w, P, i); }; }
  dig(w, pit(w, 32, 56, 20, 44, 20, 44)); run([1 / 60], 60);
  if (process.env.DBG) { for (let y = 18; y < 42; y++) console.log(y, w.count(0, 32, 60, y, y + 1, 20, 44), w.count(W, 56, 60, y, y + 1, 30, 34)); }
  assert(!Flood.busy(), 'it stops'); assert.equal(truth(w, 40, 0, 96, 0, 64), 0, 'the crater fills up to the lake, the pocket is no way off');
  console.log('cave pocket: ok');
}
{ // 20. a cell the water was offered while a block stood in it, emptied again later (a falling block that moved on): it fills, no
  // bubble under the water (build 457: single dry cells all along the wall of a big crater, ~60 a layer)
  const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);
  const c = dig(w, pit(w, 32, 48, 20, 44, 20, 36)); w.put(40, 22, 28, S);   // a block falls into the crater
  for (let i = 0; i < 600 && Flood.ps.length && !(Flood.ps[0].st === 3 && Flood.ps[0].wn > Flood.ps[0].n * .8); i++) Flood.update(1 / 60);   // the way is found while it lies there, the water around it is written
  Flood.cur = c; w.set(40, 22, 28, 0); Flood.cur = null; run([1 / 60]);   // and then it moves on (the blast's own command, as 79_boom.js does)
  assert.equal(truth(w, 40, 0, 96, 0, 64), 0, 'no dry cell under the water');
  console.log('emptied later: ok');
}
{ // 21. two pours at once (build 457: a power-14 crater on a new map cut into a river and into a small pond higher up the bank): the pond
  // runs into the crater and off down a slope, then its stream runs out, but the crater cells it gave back stand beside the river's water
  // that came in meanwhile: they fill again, no dry cells left under the river
  const w = new Land(0, 96, 0, 64); fresh(w); w.wave = []; w.wave[W] = 8;
  w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);   // the river (runs on past x 0) to 39
  w.box(60, 72, 41, 44, 24, 40, W); w.box(60, 72, 44, 48, 24, 40, 0);   // a pond higher up, 41..43, on the land beyond the crater
  dig(w, pit(w, 32, 60, 20, 44, 20, 44)); run([1 / 60], 120);   // the crater opens both
  assert(!Flood.busy(), 'it stops'); assert.equal(truth(w, 40, 0, 96, 0, 64), 0, 'no dry cell under the river\'s level');
  console.log('two pours: ok');
}
{ // 22. water another pour of the same command let in first is no wall (build 457, a power-14 crater by a river: pockets of cave water
  // the crater opened poured too, their water closed in single cells along the wall, and the river's water could not get to them: ~60
  // dry cells a layer under the river). A shell of such water round one empty cell of the crater: the river's water goes through it
  const w = new Land(0, 96, 0, 64); fresh(w); w.wave = []; w.wave[W] = 8;
  w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);
  const c = dig(w, pit(w, 32, 56, 20, 44, 20, 44)); c.wet = new Wet();
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = 44 + dx, y = 25 + dy, z = 30 + dz, e = c.wet.ent(x >> 4, y >> 4, z >> 4, 0, W), i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); w.put(x, y, z, W); e.bits[i >> 5] |= 1 << (i & 31); c.wet.n++; }
  run([1 / 60], 60); assert.equal(w.get(44, 25, 30), W, 'the cell inside the shell fills'); assert.equal(truth(w, 40, 0, 96, 0, 64), 0, 'no dry cell under the river');
  console.log('through our own water: ok');
}
{ // 17. a cell where rubble is about to land is on the way all the same (floodnet, build 452: the guest's water stopped at the cells its
  // own rubble was flying to, the owner's, where that rubble comes later over the net, went on behind them: 650 cells apart). A pit by the
  // sea joined to a pocket by one cell only, and rubble on its way to that cell: the pocket fills, the cell is left to the rubble
  const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);
  w.box(48, 56, 20, 30, 20, 28, 0); const k = (x, y, z) => (y * 65536 + z + 32768) * 65536 + x + 32768; Crash.rc = new Set([k(44, 22, 24)]);
  const cells = pit(w, 32, 44, 20, 44, 20, 28); for (let x = 44; x < 48; x++) cells.push([x, 22, 24, S]); dig(w, cells); run([1 / 60]); const rcw = w.get(44, 22, 24); Crash.rc = null;
  assert.equal(rcw, 0, 'the cell of the rubble is left to it'); assert.equal(w.count(0, 48, 56, 20, 30, 20, 28), 0, 'the pocket behind it fills');
  for (let i = 0; i < 4; i++) Flood.update(1 / 60); run([1 / 60]); assert.equal(w.get(44, 22, 24), W, 'the rubble went elsewhere (turned to dust): once the water has settled the cell fills too, no bubble (build 457: single dry cells along the wall of a big crater)');
  console.log('rubble on the way: ok');
}
{ // 23. water never hangs in the air (build 468, cubes of water built in the air stayed there): a block of water put over a hole falls,
  // keeps its volume and settles at the lowest place; one on a ledge runs over the edge; one on flat ground stays; undo gives the world back
  const put = (w, cells) => { const c = { cells: cells.length, do: w => cells.forEach(([x, y, z]) => w.set(x, y, z, W)), undo: w => cells.forEach(([x, y, z]) => w.put(x, y, z, 0)) }; Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } Hist.list.push(c); Hist.at = Hist.list.length; return c; };
  const all = w => w.count(W, 0, 64, 0, 40, 0, 64), land = () => { const w = new Land(0, 64, 0, 64); fresh(w); w.box(0, 64, 0, 10, 0, 64, S); w.box(36, 64, 6, 10, 0, 64, 0); w.box(44, 49, 4, 6, 44, 49, 0); return w; };
  // the ground is at y 10 for x < 36 and at y 6 beyond (a ledge), with a pit 5 × 2 × 5 at x 44..48, z 44..48 down to y 4
  const snap = w => { const a = new Uint16Array(64 * 40 * 64); let i = 0; for (let y = 0; y < 40; y++) for (let z = 0; z < 64; z++) for (let x = 0; x < 64; x++) a[i++] = w.get(x, y, z); return a; };
  let w = land(); const h0 = snap(w), c = put(w, [[20, 16, 20]]); run([1 / 60]);
  assert.equal(all(w), 1, 'one cube stays one cube'); assert.equal(w.get(20, 10, 20), W, 'it fell onto the ground under it');
  Flood.mute++; c.wet.undo(w); c.undo(w); Flood.mute--; assert.deepEqual(snap(w), h0, 'undo: the world as it was');
  w = land(); put(w, [[10, 10, 10]]); run([1 / 60]); assert.equal(w.get(10, 10, 10), W, 'a cube on flat ground stays where it was put'); assert.equal(all(w), 1);
  w = land(); put(w, [[35, 10, 20]]); run([1 / 60]); assert.equal(all(w), 1, 'a cube on the ledge keeps its volume'); assert.equal(w.count(W, 0, 64, 7, 40, 0, 64), 0, 'it ran over the edge down to the lower ground');
  w = land(); const cube = []; for (let y = 20; y < 23; y++) for (let z = 45; z < 48; z++) for (let x = 45; x < 48; x++) cube.push([x, y, z]); put(w, cube); run([1 / 60]);
  assert.equal(all(w), 27, 'a block of 27 cells of water falls as one body and keeps its volume'); assert.equal(w.count(W, 44, 49, 4, 5, 44, 49), 25, 'the floor of the pit is full');
  assert.equal(w.count(W, 0, 64, 7, 40, 0, 64), 0, 'nothing is left in the air');
  w = land(); w.put(35, 10, 30, W); w.box(36, 37, 6, 10, 30, 31, S); run([1 / 60]); assert.equal(w.get(35, 10, 30), W, 'a cube against a step stays');
  dig(w, [[36, 9, 30, S]]); run([1 / 60]); assert.equal(w.get(35, 10, 30), 0, 'a hole dug beside and under it: it runs over the edge into it'); assert.equal(all(w), 1); assert.equal(w.count(W, 0, 64, 7, 40, 0, 64), 0, 'and on down to the lower ground');
  // undo across a chunk border (y 16): a cell a drop only passed through must not come back as water
  w = land(); { const h = snap(w), c2 = put(w, [[20, 16, 20], [21, 17, 20]]); run([1 / 60]); assert.equal(all(w), 2); assert.equal(w.count(W, 0, 64, 11, 40, 0, 64), 0, 'both fell');
    const h1 = snap(w); Flood.mute++; c2.wet.undo(w); c2.undo(w); Flood.mute--; assert.deepEqual(snap(w), h, 'undo of two drops across a chunk border: the world as it was');
    Flood.mute++; c2.do(w); c2.wet.do(w); Flood.mute--; assert.deepEqual(snap(w), h1, 'redo: the two cubes lie on the ground again'); }
  w = land(); w.furn(12, 15, 12); put(w, [[12, 15, 12]]); run([1 / 60]); assert.equal(all(w), 1, 'a cube held in a piece of furniture is not copied'); assert.equal(w.get(12, 15, 12), W, 'it stays there');
  // a cube on a post beside a cube lying three cells lower is no river: the hole dug beside it lets one cube fall, not an endless stream
  w = land(); w.box(14, 15, 10, 13, 14, 15, S); w.put(14, 13, 14, W); w.put(13, 10, 14, W); w.put(15, 13, 14, S); dig(w, [[15, 13, 14, S]]); run([1 / 60]);
  assert.equal(all(w), 2, 'two cubes stay two cubes'); assert.equal(w.count(W, 0, 64, 11, 40, 0, 64), 0, 'the one on the post fell');
  console.log('hanging water: ok');
}
{ // 24. a small water on the way is no wall (a puddle in the mouth of a cave, what drops left of a pocket): the sea runs through it
  const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);
  w.box(48, 56, 20, 30, 20, 28, 0); w.box(44, 48, 22, 23, 24, 25, 0); w.put(45, 22, 24, W);   // a cave, a tunnel one cell wide to it, a cube of water standing in the tunnel
  dig(w, pit(w, 32, 44, 20, 44, 20, 28)); run([1 / 60]);
  assert(!Flood.busy()); assert.equal(truth(w, 40, 0, 96, 0, 64), 0, 'the cave behind the puddle fills up to the sea');
  console.log('puddle on the way: ok');
}
{ // 25. water thrown by a blast (Anton, build 487: a blast has to throw water like everything else in the world). It comes down where
  // the crater was dry when it took off, and the sea has run back since:
  //  a) the record is one net change a cell, whoever wrote it (a drop, a pour): 80 → 0 and 0 → 83 are 80 → 83, back to 80 is nothing;
  //  b) water put on water with a side open is a drop from the start, on every device the cell comes to (Flood.hang): the sea takes
  //     it in and does not rise by it; undo and redo are exact;
  //  c) a drop still on its way is no water for a fresh hole to fill from: a hole opened beside one lying on the sea fills up to the
  //     level of the sea and no higher (it used to rise by the height of the drop: 4175 cells of sea one layer too high by a beach)
  const r = new Wet(), bit = i => { const m = new Uint32Array(128); m[i >> 5] = 1 << (i & 31); return m; };
  r.add(0, 2, 0, 80, 0, bit(77)); r.add(0, 2, 0, 0, 83, bit(77)); r.add(0, 2, 0, 0, 83, bit(78));
  assert.deepEqual(r.rows().filter(e => e[5]), [[0, 2, 0, 0, 83, 1], [0, 2, 0, 80, 83, 1]].sort((a, b) => r.rows().findIndex(e => e[3] === a[3] && e[4] === a[4]) - r.rows().findIndex(e => e[3] === b[3] && e[4] === b[4])), 'two changes of a cell are one entry: ' + JSON.stringify(r.rows()));
  assert.equal(r.length, 2); r.add(0, 2, 0, 83, 80, bit(77)); assert.equal(r.length, 1, 'a cell back at what it was is in no entry'); assert.deepEqual(r.rows().filter(e => e[5]), [[0, 2, 0, 0, 83, 1]]);
  const sea = () => { const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0); return w; };
  const snap = w => { const a = new Uint16Array(96 * 20 * 64); let i = 0; for (let y = 30; y < 50; y++) for (let z = 0; z < 64; z++) for (let x = 0; x < 96; x++) a[i++] = w.get(x, y, z); return a; };
  // one command, as a blast is: water comes down (Crash.lay: the cell is set as any block of water is), cells are opened
  const blast = (w, wat, cells) => { const c = { cells: wat.length + cells.length, do: w => { wat.forEach(([x, y, z]) => { w.set(x, y, z, W); }); cells.forEach(([x, y, z]) => w.set(x, y, z, 0)); }, undo: w => { cells.forEach(([x, y, z, o]) => w.put(x, y, z, o)); wat.forEach(([x, y, z]) => w.put(x, y, z, 0)); } };
    Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } Hist.list.push(c); Hist.at = Hist.list.length; return c; };
  const both = (w, c, h0, what) => { const h1 = snap(w); Flood.mute++; if (c.wet) c.wet.undo(w); c.undo(w); Flood.mute--; assert.deepEqual(snap(w), h0, what + ': undo gives the world back');
    Flood.mute++; c.do(w); if (c.wet) c.wet.do(w); Flood.mute--; assert.deepEqual(snap(w), h1, what + ': redo gives the same world as the first time'); };
  let w = sea(), h0 = snap(w), c = blast(w, [[10, 40, 10], [20, 40, 40], [20, 41, 40]], []); run([1 / 60]);
  assert(!Flood.busy(), 'the water comes to rest'); assert.equal(w.count(W, 0, 96, 40, 50, 0, 64), 0, 'water come down on the sea is taken in: nothing stands on its surface');
  assert.deepEqual(snap(w), h0, 'the sea is as it was'); both(w, c, h0, 'water on the sea');
  w = sea(); h0 = snap(w); c = blast(w, [[31, 40, 30]], [[32, 39, 30, S], [32, 40, 30, S], [32, 41, 30, S]]); run([1 / 60]);
  assert(!Flood.busy(), 'the water comes to rest'); assert.equal(w.get(32, 39, 30), W, 'the hole fills below the level of the sea');
  assert.equal(w.count(W, 0, 96, 40, 50, 0, 64), 0, 'and no higher: a drop lying on the sea is not its surface'); both(w, c, h0, 'a hole by a drop');
  // the same on dry land: thrown water is a puddle where it comes down, a cube over a hole falls into it
  w = sea(); h0 = snap(w); c = blast(w, [[60, 44, 30], [70, 47, 30]], [[70, 43, 30, S], [70, 42, 30, S]]); run([1 / 60]);
  assert.equal(w.get(60, 44, 30), W, 'on the ground it lies as a puddle'); assert.equal(w.get(70, 42, 30), W, 'over a hole it falls to its bottom'); assert.equal(w.count(W, 32, 96, 30, 50, 0, 64), 2, 'two cubes stay two cubes'); both(w, c, h0, 'water on land');
  console.log('thrown water: ok');
}
{ // 26. a rain of thrown water on the sea (Anton, build 566: `Flood.tick 8118 ms`, the page stood for 8 seconds; then 746 ms). Each
  // drop come down on water looked through that water for a lower place by itself (up to DRIP.bfs cells, the same sea again for
  // every drop), and one tick took all the drops there were, however long that lasted. A frame of the drops has a budget like a
  // frame of a pour: the worst frame stays under it, the sea takes every drop in and is as it was, and the end is the same whatever
  // the frame times
  const sea = () => { const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0); return w; };
  const rain = []; for (let z = 1; z < 63; z++) for (let x = 1; x < 31; x++) { if ((x + z) & 1) rain.push([x, 40, z]); if ((x * 7 + z * 3) % 5 === 0) rain.push([x, 43 + (x + z) % 3 * 2, z]); }
  const pour = dts => { const w = sea(), h0 = w.hash(), c = { cells: rain.length, do: w => rain.forEach(([x, y, z]) => w.set(x, y, z, W)) }; Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } Hist.list.push(c); Hist.at = Hist.list.length;
    let worst = 0, sum = 0, t = 0, i = 0; while (Flood.busy() && t < 120) { const dt = dts[i++ % dts.length], a = performance.now(); Flood.update(dt); const d = performance.now() - a; sum += d; worst = Math.max(worst, d); t += dt; }
    return { w, h0, worst, sum, t }; };
  const A = pour([1 / 60]); assert(!Flood.busy(), 'the rain comes to rest'); assert.equal(A.w.count(W, 0, 96, 40, 50, 0, 64), 0, 'the sea takes every drop in'); assert.equal(A.w.hash(), A.h0, 'the sea is as it was');
  const B = pour([1 / 20, 1 / 144, 1 / 30]); assert.equal(B.w.hash(), B.h0, 'whatever the frame times');
  console.log('rain on the sea:', { drops: rain.length, game_s: +A.t.toFixed(2), work_ms: Math.round(A.sum), worst_ms: +A.worst.toFixed(1), worst2_ms: +B.worst.toFixed(1) });
  assert(A.worst < FRAME_MS && B.worst < FRAME_MS, 'a frame of work: ' + A.worst.toFixed(1) + ' ms, ' + B.worst.toFixed(1) + ' ms (' + rain.length + ' drops)');
  // the same rain over a hollow in dry land (20 × 4 × 20 cells): a puddle is no body too big to look through, every drop standing
  // on it looks for its lower place. The tick goes on over as many frames as it needs: no frame over its budget, not a drop lost,
  // the hollow filled from its floor, and the same water whatever the frame times (the order of the drops is the order of the tick)
  // ... and the same water at every moment of the game whatever the clock of the device (mid: after 40 frames): a go of the tick is
  // measured in work, so on a device where the clock runs a third of a millisecond with every look at it the drops are where they
  // are on a fast one (cut by the clock, a blast into water still on its way moved other cells on a slower device)
  const land = (dts, slow) => { const w = new Land(0, 96, 0, 64); fresh(w); let tc = 0; CLOCK.f = slow ? () => (tc += .34) : null; w.box(0, 96, 0, 44, 0, 64, S); w.box(40, 60, 40, 44, 20, 40, 0);
    const R = []; for (let z = 16; z < 44; z++) for (let x = 36; x < 64; x++) if ((x + z) & 1) for (let k = 0; k < 3; k++) R.push([x, 46 + k * 2 + (x * 3 + z) % 2, z]);
    const c = { cells: R.length, do: w => R.forEach(([x, y, z]) => w.set(x, y, z, W)) }; Flood.cur = c; try { c.do(w); } finally { Flood.cur = null; } Hist.list.push(c); Hist.at = Hist.list.length;
    let worst = 0, t = 0, i = 0, frames = 0, mid = 0; while (Flood.busy() && t < 240) { const dt = dts[i++ % dts.length], a = performance.now(); Flood.update(dt); worst = Math.max(worst, performance.now() - a); t += dt; if (++frames === 40) mid = w.hash(); }
    CLOCK.f = null; return { w, n: R.length, worst, t, frames, mid, wet: w.count(W, 0, 96, 30, 60, 0, 64), floor: w.count(W, 40, 60, 40, 41, 20, 40), hash: w.hash() }; };
  const C = land([1 / 60]), D = land([1 / 20, 1 / 144, 1 / 30]), E = land([1 / 60], 1);
  assert.equal(E.hash, C.hash, 'the same water on a device with a slow clock'); assert(C.mid && E.mid === C.mid, 'and the same water after 40 frames of it: ' + C.mid + ' and ' + E.mid);
  console.log('rain on a hollow:', { drops: C.n, game_s: +C.t.toFixed(2), frames: C.frames, worst_ms: +C.worst.toFixed(1), worst2_ms: +D.worst.toFixed(1), floor: C.floor });
  assert(!Flood.busy(), 'the rain on the land comes to rest'); assert.equal(C.wet, C.n, 'not a drop is lost or made'); assert.equal(C.floor, 400, 'the hollow fills from its floor');
  assert.equal(D.hash, C.hash, 'the same water whatever the frame times'); assert(C.worst < FRAME_MS && D.worst < FRAME_MS, 'a frame of work: ' + C.worst.toFixed(1) + ' ms, ' + D.worst.toFixed(1) + ' ms');
}
{ // 27. water that came down from the air is spray: it stays only where the land holds it (Anton, build 566: a street under a sheet of
  // water one cell deep, 600 cells long, after charges in the river by the bridge: every cell of river water a blast threw came down
  // as a cell of water, 8400 of them from one charge, and lay on the road as a sheet, each on its way a drop the engine moved).
  // Flood.holds answers for the cells of one fall: a cell stays when something lies under it and all four sides are closed
  const w = new Land(0, 96, 0, 64); fresh(w); w.box(0, 96, 0, 44, 0, 64, S); w.box(0, 32, 10, 40, 0, 64, W); w.box(0, 32, 40, 44, 0, 64, 0);   // the sea at 39 for x < 32, land up to 43
  w.put(50, 43, 10, 0);   // a dimple of one cell
  w.box(60, 63, 43, 44, 20, 23, 0);   // a pit 3 × 3, one deep
  w.box(70, 73, 43, 44, 20, 23, 0);   // another one
  w.box(80, 81, 42, 44, 40, 41, 0);   // a hole one cell wide, two deep
  w.box(40, 44, 41, 44, 40, 44, 0); w.box(40, 44, 41, 42, 40, 44, W);   // a pond 4 × 4 in a pit, its surface two under the rim
  const cells = [], put = (x, y, z) => cells.push(x, y, z), at = (x, y, z) => { for (let i = 0; i < cells.length; i += 3) if (cells[i] === x && cells[i + 1] === y && cells[i + 2] === z) return keep[i / 3]; return -1; };
  for (let z = 30; z < 50; z++) for (let x = 50; x < 70; x++) if (!(x === 60 && z === 40)) put(x, 44, z);   // a sheet of 399 cells on flat ground (a road)
  put(10, 40, 10); put(11, 40, 10);   // on the sea
  put(50, 43, 10); put(50, 44, 10);   // into the dimple, and one on top of it
  for (let z = 20; z < 23; z++) for (let x = 60; x < 63; x++) put(x, 43, z);   // the first pit covered wall to wall
  for (let z = 20; z < 23; z++) for (let x = 70; x < 73; x++) if (x !== 71 || z !== 21) put(x, 43, z);   // the second with one cell missing
  put(80, 42, 40); put(80, 43, 40);   // two in the hole, one on the other
  for (let z = 40; z < 44; z++) for (let x = 40; x < 44; x++) put(x, 42, z);   // a whole layer onto the pond
  put(90, 50, 50);   // one with nothing under it
  const G = 4; w.pm[G] = 0; w.plant = []; w.plant[G] = 1; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.put(20 + dx + 60, 44, 55 + dz, G); put(80, 44, 55); w.put(85, 44, 55, G); put(85, 45, 55);   // one among four tufts of grass, one on a tuft
  const keep = Flood.holds(w, cells), kept = keep.reduce((a, b) => a + b, 0);
  for (let z = 30; z < 50; z++) for (let x = 50; x < 70; x++) if (!(x === 60 && z === 40)) assert.equal(at(x, 44, z), 0, `a sheet on flat ground is no water: (${x}, ${z}) would stay`);
  assert.equal(at(10, 40, 10) + at(11, 40, 10), 0, 'nothing stays on the surface of the sea');
  assert.equal(at(50, 43, 10), 1, 'a cell in a dimple stays: a puddle'); assert.equal(at(50, 44, 10), 0, 'the one on top of it stands over the rim: it goes');
  for (let z = 20; z < 23; z++) for (let x = 60; x < 63; x++) assert.equal(at(x, 43, z), 1, 'a pit covered wall to wall keeps its layer');
  for (let z = 20; z < 23; z++) for (let x = 70; x < 73; x++) if (x !== 71 || z !== 21) assert.equal(at(x, 43, z), 0, 'a pit covered in part keeps nothing: every cell leans on one with an open side');
  assert.equal(at(80, 42, 40) + at(80, 43, 40), 2, 'two cells in a hole two deep both stay');
  for (let z = 40; z < 44; z++) for (let x = 40; x < 44; x++) assert.equal(at(x, 42, z), 1, 'a whole layer onto a pond under its rim stays: the pond rises');
  assert.equal(at(90, 50, 50), 0, 'a cell with nothing under it does not stay');
  assert.equal(at(80, 44, 55) + at(85, 45, 55), 0, 'plants hold no water: not as walls, not as a floor');
  assert.equal(kept, 1 + 9 + 2 + 16, 'that is all that stays');
  { const r = cells.slice(), n = r.length / 3, o = []; for (let i = n - 1; i >= 0; i--) o.push(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]); assert.deepEqual([...Flood.holds(w, o)].reverse(), [...keep], 'the answer does not depend on the order of the cells'); }
  console.log('spray: ok');
}
{ // 10. the speed: a basin of a million cells (100 × 100 × 100) by the sea
  const w = new Land(0, 160, 0, 128); fresh(w); w.box(0, 160, 0, 120, 0, 128, S); w.box(0, 24, 10, 110, 0, 128, W); w.box(0, 24, 110, 120, 0, 128, 0);
  w.box(24, 124, 8, 108, 14, 114, 0); w.box(24, 124, 8, 108, 14, 114, S); const cells = pit(w, 24, 124, 8, 108, 14, 114);
  const t0 = performance.now(); dig(w, cells); const td = performance.now() - t0;
  let worst = 0, sum = 0, t = 0, tw = -1; while (Flood.busy() && t < 120) { if (tw < 0 && Flood.ps[0] && Flood.ps[0].wn) tw = t; const a = performance.now(); Flood.update(1 / 60); const d = performance.now() - a; sum += d; worst = Math.max(worst, d); t += 1 / 60; }
  assert(!Flood.busy()); assert.equal(w.count(W, 24, 124, 8, 108, 14, 114), 1e6, 'a million cells of water');
  assert(t < FLOOD.T + 2, 'game seconds: ' + t.toFixed(2)); assert(worst < FRAME_MS, 'a frame of work: ' + worst.toFixed(1) + ' ms');
  console.log('million: ok', { game_s: +t.toFixed(2), first_water_s: +tw.toFixed(2), work_ms: Math.round(sum), worst_ms: +worst.toFixed(1), dig_ms: Math.round(td) });
}
{ // 11. shades of one body: the sea is drawn darker with depth (ids by depth, one family): one pour, filled with the deep shade;
  // a lake of two shades drains and undo gives every cell its own shade back
  const SEA = [11, 12, 13, 14], LK = [21, 22, 23, 24], fam = w => { w.wave = new Uint8Array(65536); w.B = { sea: SEA, lake: LK }; SEA.forEach((id, i) => { w.pm[id] = MAT.water; w.wave[id] = 12 + i; }); LK.forEach((id, i) => { w.pm[id] = MAT.water; w.wave[id] = 8 + i; }); return w; };
  const w = fam(new Land(0, 64, 0, 64)); fresh(w); w.box(0, 64, 0, 44, 0, 64, S); w.box(0, 24, 10, 30, 0, 64, SEA[3]); w.box(0, 24, 30, 40, 0, 64, SEA[1]);
  dig(w, pit(w, 24, 34, 12, 40, 10, 30)); assert.equal(Flood.ps.length, 1, 'one pour for the shades of one sea'); run([1 / 60]);
  assert.equal(w.count(SEA[3], 24, 34, 12, 40, 10, 30), 10 * 28 * 20, 'filled with the deep shade');
  const v = fam(new Land(0, 64, 0, 64)); fresh(v); v.box(0, 64, 0, 44, 0, 64, S); v.box(20, 32, 34, 37, 20, 32, LK[3]); v.box(20, 32, 37, 40, 20, 32, LK[0]);
  const h0 = v.hash(), c = dig(v, pit(v, 32, 42, 30, 40, 22, 32)); run([1 / 60]);
  assert(v.count(LK[0], 20, 32, 34, 40, 20, 32) < 12 * 12 * 3, 'the light top of the lake ran out');
  Flood.mute++; c.wet.undo(v); c.undo(v); Flood.mute--; assert.equal(v.hash(), h0, 'undo: every cell of the lake has its shade back');
  console.log('shades: ok');
}
console.log('floodk: ok');
