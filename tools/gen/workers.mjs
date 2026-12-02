// The two other ways the same world is built in the game:
//  · far tiles in worker threads (LodPool in 32_land.js): a fresh copy of the game gets the land the way LodPool.use posts it (a structured
//    clone of the message) and builds tiles of every level through LodPool.serve; the bytes must equal the tiles of the main thread;
//  · chunk meshes in the Rust core (wasm/, 09_core.js) against the JS mesher they port: every chunk of the home, of a town and of the wild
//    is meshed by both and compared byte for byte (Core.verify).
import { game, land, seeds, many } from './lib.mjs';
const SITES = [['town', 'sea'], ['forest', 'river'], ['mount', 'lake'], 'any'];
export async function run(R, W) {
  const list = seeds(many(2), 31).map((seed, i) => ({ seed, site: SITES[i % SITES.length], relief: i % 2 ? [] : ['volcano', 'sink'] }));
  // the levels the workers build: every level, and the near levels over the street row with the neighbours' houses in their real shape
  // (slotSky). Up to build 407 those were kept on the main thread (lodLocal), up to 130 ms a tile in a frame, though a worker builds them
  // byte for byte the same: only tiles the player has changed and the lava stay on the main thread.
  const base = [[1, 3, 7], [2, -2, 4], [3, 1, -2], [4, -1, 1], [5, 1, -1], [6, -1, 0]];
  let n = 0, chunks = 0;
  for (const spec of list) {
    const w = land(W, spec), L = w.L, m = L.meta, sp = m.spawn, id = JSON.stringify(spec);
    // the message of LodPool.use, through a structured clone as postMessage does
    const msg = structuredClone({ t: 'land', id: 1, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } });
    const K = await game(); K.LodPool.serve(msg);
    const tiles = base.slice(), SLOT = 176; for (const k of [0, 1]) { const size = 32 * (2 << k);   // a built neighbour on each side of home
      for (const dir of [1, -1]) for (let i = dir; Math.abs(i) <= 12; i += dir) if (L.T.built(i)) { tiles.push([k, Math.floor((i * SLOT + 60) / size), 0]); break; } }
    for (const [k, tx, tz] of tiles) {
      if (L.lodLocal(k, tx, tz)) { R.fail(`${id}: tile ${[k, tx, tz]} (level ${k}) is built on the main thread only (lodLocal): only edited tiles and lava may be`); continue; }
      const st = 2 << k, a = L.lodData(tx, tz, 32 * st, st, Math.max(1, st >> 1), 0), r = K.LodPool.serve(structuredClone({ t: 'lod', id: 1, j: 1, k, tx, tz, f: 0 }));
      if (!R.ok(r && r.d, `${id}: the worker gave no tile for ${[k, tx, tz]}`)) continue; n++;
      const b = r.d; for (const f of ['nq', 'ns', 'no', 'nt', 'x0', 'z0', 'x1', 'z1', 'y0', 'y1']) R.ok(a[f] === b[f], () => `${id}: far tile ${[k, tx, tz]} (level ${k}): ${f} is ${a[f]} on the main thread and ${b[f]} in a worker`);
      for (const f of ['buf', 'sbuf', 'gbuf']) { const x = a[f] && new Uint8Array(a[f].buffer || a[f]), y = b[f] && new Uint8Array(b[f].buffer || b[f]); let same = !x === !y && (!x || x.length === y.length); if (same && x) for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { same = false; break; } R.ok(same, () => `${id}: far tile ${[k, tx, tz]} (level ${k}): ${f} differs between the main thread and a worker (${x && x.length} / ${y && y.length} bytes)`); }
    }
    // columns from the same worker land that has just built the far tiles (one Land per world per thread, 32_land.js): colour for colour the
    // columns of the main thread, the worker's ids mapped through the palette it sends along
    const wpal = [null, ...msg.pal], key = (P, id) => { const p = P[id]; return id ? (p ? p[0] * 16777216 ^ parseInt(String(p[1]).slice(1, 7), 16) : -1e9 - id) : 0; };
    for (const [cx, cz] of [[9, 13], [-14, 6], [30, -20], [3, 40]]) {   // away from the lot and the street row (those are made on the main thread)
      const r = K.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 2, cx, cz, T: 0 })); if (r.add) r.add.forEach((p, i) => wpal[r.at + i] = p);
      if (r.bad) continue; const c = L.col(cx, cz); let diff = 0;
      for (let cy = 0; cy < c.ch.length; cy++) { const a = c.ch[cy], b = r.ch[cy]; for (let i = 0; i < 4096; i++) if (key(L.pal, typeof a === 'number' ? a : a[i]) !== key(wpal, typeof b === 'number' ? b : b[i])) diff++; }
      n++; R.ok(!diff, () => `${id}: column ${cx},${cz} from the worker that built far tiles differs from the main thread in ${diff} cells`);
    }
    // the worker's own job queue (onmessage in 99_main.js): every job posted is answered, the urgent first. Build 421 lost every job here
    // (a comment swallowed the push to the queue: the page waited for far tiles forever) while the calls to serve above all passed
    if (n < 40) {
      K.out.length = 0; K.post({ t: 'lod', id: 1, j: 31, k: 1, tx: 2, tz: -2, f: 0 }); K.post({ t: 'gen', id: 1, j: 32, cx: 9, cz: 14, T: 0, p: 5 });
      K.post({ t: 'st', id: 1, j: 33, cells: [[40, 40]] }); K.post({ t: 'gen', id: 1, j: 34, cx: 10, cz: 14, T: 0, p: 1 });
      const got = K.pump().map(r => r.j);
      R.ok([31, 32, 33, 34].every(j => got.includes(j)), () => `${id}: the worker's queue answered jobs ${got} of 31,32,33,34`);
      R.ok(got.indexOf(33) < got.indexOf(34) && got.indexOf(34) < got.indexOf(32) && got.indexOf(32) < got.indexOf(31), () => `${id}: the worker's queue answered in the order ${got}: settlements, then columns by urgency, then far tiles`);
    }
    // the settlements of the region made once (StShare, 32_land.js): one worker plans the cells around in 'st' jobs, another gets them as
    // copies ('stc') and must make the same columns as a worker that planned everything itself, colour for colour, and sooner
    {
      // A and Bw start with the cells the page made while it built the home (they come with 'land'); C0 starts with nothing, as before
      const A = await game(), Bw = await game(), C0 = await game(), mst = Object.assign({}, msg, { st: W.StShare.all(L.T) });
      R.ok(mst.st && mst.st.length > 0, `${id}: the page sends the settlement cells it has with the land`);
      A.LodPool.serve(structuredClone(mst)); Bw.LodPool.serve(structuredClone(mst)); C0.LodPool.serve(structuredClone(msg));
      R.ok(!Bw.StShare.take(Bw.LodPool.gland(1).T), `${id}: a worker that got the page's cells with the land plans none of them again`);
      const cx = 37, cz = -32, gx = Math.floor(cx * 16 / 1600), gz = Math.floor(cz * 16 / 1600), cells = [];
      for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) cells.push([gx + dx, gz + dz]);
      const got = [], ra = A.LodPool.serve(structuredClone({ t: 'st', id: 1, j: 9, cells })); if (ra.st) got.push(...ra.st);
      const AM = A.LodPool.gland(1).T._stm, miss = cells.filter(([x, z]) => !AM.has((x + 32768) * 65536 + (z + 32768))).length;
      R.ok(!miss, () => `${id}: an 'st' job of ${cells.length} cells left ${miss} unplanned`);
      Bw.LodPool.serve(structuredClone({ t: 'stc', id: 1, c: got }));
      let t = performance.now(); const rb = Bw.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 3, cx, cz, T: 0 })), tb = performance.now() - t;
      t = performance.now(); const rc = C0.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 3, cx, cz, T: 0 })), tc = performance.now() - t;
      const pb = [null, ...msg.pal], pc = [null, ...msg.pal]; if (rb.add) rb.add.forEach((p, i) => pb[rb.at + i] = p); if (rc.add) rc.add.forEach((p, i) => pc[rc.at + i] = p);
      let diff = 0; if (!rb.bad && !rc.bad) for (let cy = 0; cy < rc.ch.length; cy++) { const a = rb.ch[cy], b = rc.ch[cy]; for (let i = 0; i < 4096; i++) if (key(pb, typeof a === 'number' ? a : a[i]) !== key(pc, typeof b === 'number' ? b : b[i])) diff++; }
      R.ok(!rb.bad === !rc.bad && !diff, () => `${id}: a column made with the settlements of another worker differs in ${diff} cells (${rb.bad || ''} ${rc.bad || ''})`);
      R.ok(!rc.st || rc.st.length > 50, () => `${id}: the worker that planned alone sent its cells along (${rc.st ? rc.st.length : 0})`);
      R.ok(!rb.st || rb.st.length < 10, () => `${id}: the worker that got the cells made ${rb.st ? rb.st.length : 0} again`);
      R.log(`${id}: first column ${tc.toFixed(0)} ms planning alone, ${tb.toFixed(0)} ms with the settlements of another worker`);
    }
    // the Rust mesher against the JS one
    const C = W.Core; if (!R.ok(C.x, 'the Rust core did not load (wasm/homy_core.wasm)')) continue;
    C.on = true; C.verify = true; C.bad = 0; C.n = 0;
    const town = W.Settle.over(L.T, -3000, -3000, 3000, 3000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0], areas = [[-1, -1, 4], [150, -110, 2]];
    if (town) areas.push([Math.floor(town.x / 16) - 1, Math.floor(town.z / 16) - 1, 3]);
    try { for (const [cx, cz, s] of areas) for (let z = cz; z < cz + s; z++) for (let x = cx; x < cx + s; x++) { const col = L.col(x, z); for (let cy = 0; cy < col.ch.length; cy++) L.meshChunk(col, cy); } }
    finally { C.on = false; C.verify = false; }
    chunks += C.n; R.ok(C.n > 0, `${id}: no chunk went through the Rust mesher`);
    R.ok(!C.bad, () => `${id}: ${C.bad} of ${C.n} chunks are meshed differently by the Rust core and by JS`);
  }
  R.log(`${n} far tiles built by a worker and by the main thread, ${chunks} chunks meshed by Rust and by JS`);
}
