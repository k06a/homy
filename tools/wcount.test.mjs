// How many far-tile workers a device gets (LodPool.count, 32_land_pool.js) and the memory class a worker lives in (docs/WORLDGEN.md phase 2).
// A worker costs what it holds: measured in headless Chromium (tools/wcost.bench.mjs) its JS heap and buffers after the cold scenario are
// ~29 MB with the caches of a small device and 25 to 40 MB with full ones, plus its thread. Up to build 481 one was counted as 400 MB, so a
// phone (budget 140 to 480 MB) got none and made every column, far tile and town plan on its main thread (iPhone emulated, CPU ×4: the 3×3
// around the camera 39.8 s, the whole land not made at all; with one worker 11.0 s and 52.6 s).
//  · the table of devices: a phone gets one worker at its first budget, and none once it has died for memory twice; a computer half its
//    cores, 2 to 6 (since 2026-12-05, for the speed the land comes at; before it one less, and the table was still that one);
//  · a worker takes its page's budget with the land (Mem.small there too), keeps the small caches, and its tiles and columns are the
//    same bytes as a worker with full caches.
//   node tools/wcount.test.mjs
import { game } from './gen/load.mjs';
const { land, fnv } = await import('./gen/lib.mjs');
const W = await game(); let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + (typeof m === 'function' ? m() : m)); } };
const C = (hc, mb) => W.LodPool.count(hc, mb);
// [what, cores, budget, workers]: budgets as Mem.init gives them (an iPhone 260, then ×0.65 for each death; Android deviceMemory × 70 in 140..480)
for (const [what, hc, mb, want] of [['iPhone', 6, 260, 1], ['iPhone after a death', 6, 169, 1], ['iPhone after two deaths', 6, 110, 0], ['Android 2 GB', 8, 140, 1], ['Android 4 GB', 8, 280, 2],
  ['Android 8 GB', 8, 480, 3], ['laptop 4 cores', 4, 1600, 2], ['laptop 8 cores', 8, 2048, 4], ['desktop 16 cores', 16, 3200, 6], ['desktop, 3 deaths', 16, 3200 * .65 ** 3, 6], ['desktop, 6 deaths', 16, 3200 * .65 ** 6, 1], ['one core', 1, 2048, 2]])
  ok(C(hc, mb) === want, () => `${what} (${hc} cores, budget ${Math.round(mb)} MB): ${C(hc, mb)} workers, want ${want}`);
for (let mb = 100; mb < 4000; mb += 10) ok(C(8, mb) <= C(8, mb + 10), () => `more memory, fewer workers: budget ${mb} → ${C(8, mb)}, ${mb + 10} → ${C(8, mb + 10)}`);
// a worker in its page's memory class
const spec = { seed: 20261202, site: ['town'], biome: 'desert' }, L = land(W, spec).L, m = L.meta, sp = m.spawn;
const msg = mb => ({ t: 'land', id: 1, mb, st: W.StShare.all(L.T), seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } });
const jobs = []; let j = 0;
for (let k = 0; k <= 4; k++) { const sz = 32 * (2 << k); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) jobs.push({ t: 'lod', id: 1, j: ++j, k, tx: Math.floor(sp.x / sz) + dx, tz: Math.floor(sp.z / sz) + dz, f: 0 }); }
for (const [x, z] of [[9, 13], [-14, 6], [30, -20], [3, 40], [60, 60], [-40, 25]]) jobs.push({ t: 'gen', id: 1, j: ++j, cx: x, cz: z, T: 0 });
const run = async mb => { const K = await game(); K.LodPool.serve(structuredClone(msg(mb))); const h = fnv(); let lru = 0;
  for (const q of jobs) { const r = K.LodPool.serve(structuredClone(q)); lru = Math.max(lru, K.Settle.lru.length);
    if (r.d) { for (const f of ['nq', 'ns', 'no', 'nt', 'x0', 'z0', 'y0', 'y1']) h(r.d[f] | 0); for (const f of ['buf', 'sbuf', 'gbuf']) if (r.d[f]) { const u = new Uint8Array(r.d[f].buffer || r.d[f]); for (let i = 0; i < u.length; i++) h(u[i]); } }
    if (r.ch) for (const c of r.ch) if (typeof c === 'number') h(c); else for (let i = 0; i < c.length; i++) h(c[i]); }
  return { K, h: h.hex(), lru, far: K.Settle.farKeep() }; };
const big = await run(2048), small = await run(200), old = await run(0);
ok(!big.K.Mem.small() && small.K.Mem.small(), () => `the worker's memory class: budget 2048 → small ${big.K.Mem.small()}, budget 200 → small ${small.K.Mem.small()}`);
ok(small.lru <= 8 && small.far === 16 && big.far === 48, () => `caches of a small worker: plans ${small.lru} (want ≤ 8), far records ${small.far} (want 16; a big one ${big.far}, want 48)`);
ok(small.h === big.h, () => `a small worker made other bytes: ${small.h} vs ${big.h}`);
ok(old.h === big.h, () => `a land message without a budget (an older page) made other bytes: ${old.h} vs ${big.h}`);
console.log(fails ? `${fails} of ${n} checks failed` : `OK ${n} checks (tiles ${small.h}, far records kept ${small.far} / ${big.far})`);
process.exit(fails ? 1 : 0);
