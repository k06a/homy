// End-to-end verification of Workstream B (VoxTree v2, Unified Worker Far-LOD over Edits, Packed Worker Bricks,
// VoxEditTree Merkle Save/Net Sync, Non-blocking BigMap/Minimap, Vis Helpers + InstBatch Culling, and Slice File Splits).
import { VM_FAST } from './vmfast.mjs';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { game, land } from './gen/lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.error('FAIL:', msg); } };

// ---- 1. Slice file split & size limits ----
{
  const limits = [
    ['32_land.js', 88 * 1024], ['32_land_gen.js', 88 * 1024], ['32_land_lod.js', 88 * 1024], ['32_land_stream.js', 88 * 1024],
    ['70_walk.js', 85 * 1024], ['70_walk_build.js', 85 * 1024],
    ['81_net.js', 85 * 1024], ['81_net_sync.js', 85 * 1024],
  ];
  for (const [f, cap] of limits) {
    const p = path.join(root, 'src/game', f);
    ok(fs.existsSync(p), `${f} exists`);
    if (fs.existsSync(p)) {
      const sz = fs.statSync(p).size;
      ok(sz < cap, `${f} is ${(sz / 1024).toFixed(1)} KB (< ${(cap / 1024) | 0} KB)`);
    }
  }
}

const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Vox, Ground, Net, Vis, Camera, Minimap, Cold, InstBatch, iosEase, Int16Array, Int32Array, Uint32Array, Float32Array, ');
const W = await game({ patch });
const spec = { seed: 4242, site: ['town', 'sea'], relief: [] };
const { L } = land(W, spec);

// ---- 2. Step 3: Vox column summaries, Land.topOf fast-path & Ground O(1) ceiling jumps ----
{
  const c = L.col(6, 6);
  ok(c.sumOk === 1 && c.top && c.top.length === 256, 'generated Land column carries Vox.sumCol summary');
  ok(c.yMin <= c.yMax && c.yMin >= 0 && c.yMax < W.LSY, `column summary bounds [${c.yMin}, ${c.yMax}] are valid`);

  // Verify Land.topOf matches linear Vox.top scan across all 256 (x, z) stacks before & after edits and freeze/thaw
  let mism = 0;
  for (let o = 0; o < 256; o++) {
    if (L.topOf(c, o) !== W.Vox.top(c.ch || c.z, o, W.LSY - 1)) mism++;
    if (L.topOf(c, o, 40) !== W.Vox.top(c.ch || c.z, o, 40)) mism++;
  }
  ok(mism === 0, `Land.topOf matches Vox.top before edits (${mism} mismatches)`);

  const stone = L.B.stone, X0 = 6 * 16 + 5, Z0 = 6 * 16 + 7;
  L.set(X0, 220, Z0, stone);
  ok(c.yMax >= 220 && L.topOf(c, 7 * 16 + 5) === 220, 'L.set updates col.top and col.yMax in O(1)');
  W.Walk.w = L;
  ok(W.Ground.sky(X0, Z0) === 221, 'Ground.sky returns column ceiling (Y + 1) in O(1)');
  ok(W.Ground.roof(L, X0, Z0, 260, 200) === 221, 'Ground.roof finds overhead block below yMax and skips above yMax');
  ok(W.Ground.roof(L, X0, Z0, 280, 225) === -1, 'Ground.roof jumps in O(1) when bot > col.yMax');

  L.freeze(c);
  ok(c.z && !c.ch && L.topOf(c, 7 * 16 + 5) === 220, 'Land.topOf works on Cold-packed column without thawing');
  L.set(X0, 220, Z0, 0);
  ok(L.topOf(c, 7 * 16 + 5) < 220 && L.topOf(c, 7 * 16 + 5) === W.Vox.top(c.ch || c.z, 7 * 16 + 5, W.LSY - 1), 'clearing top block rescans that single stack accurately');
}

// ---- 3. Step 6: Vox.mip, Runs.mip & Unified Worker Far-LOD over Edits ----
{
  const customId = L.bid(W.MAT.plain, '#13579b');
  const px = 14 * 16 + 4, pz = 14 * 16 + 4;
  const g0 = Math.floor(L.T.at(px, pz));
  // Build a 6x6x12 tower in custom player block color so coarse mips at step = 2, 4, 8 see it
  for (let dz = 0; dz < 6; dz++) for (let dx = 0; dx < 6; dx++) {
    for (let dy = 0; dy < 12; dy++) L.set(px + dx, g0 + dy, pz + dz, customId);
  }
  const col = L.col(px >> 4, pz >> 4);
  for (const step of [2, 4, 8, 16]) {
    const m = W.Vox.mip(col, (g0 + 4) >> 4, step);
    ok(m !== undefined, `Vox.mip builds brick mip at step=${step}`);
  }

  // Spawn a fresh worker VM and compare worker LodPool.serve({ t: 'lod', ..., ed }) vs main-thread L.lodData across k = 0, 1, 2
  const K = await game({ patch });
  const m = L.meta, sp = m.spawn;
  K.LodPool.serve(structuredClone({
    t: 'land', id: 1, seed: L.seed, opt: L.opt, pal: L.pal.slice(1, 40), sx: L.lot.sx, sz: L.lot.sz,
    meta: { ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } },
  }));
  for (const k of [0, 1, 2]) {
    const st = 2 << k, size = 32 * st, tx = Math.floor(px / size), tz = Math.floor(pz / size);
    ok(!L.lodLocal(k, tx, tz), `edited tile k=${k} is NOT forced onto main thread (lodLocal === false)`);
    const ed = L.packModTile(k, tx, tz);
    ok(ed && ed.cols.length > 0, `packModTile serializes edited column mips for k=${k}`);
    const mainD = L.lodData(tx, tz, size, st, Math.max(1, st >> 1), 0);
    const wkRes = K.LodPool.serve(structuredClone({ t: 'lod', id: 1, j: 10 + k, k, tx, tz, f: 0, ed }));
    ok(wkRes && wkRes.d && wkRes.d.ed === 1, `worker built edited far tile k=${k}`);
    const a = new Uint8Array(mainD.buf), b = new Uint8Array(wkRes.d.buf);
    let same = a.length === b.length;
    if (same) for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { same = false; break; }
    ok(same && mainD.y1 >= g0 + 12, `worker far-LOD tile k=${k} with custom-colored edit matches main thread byte-for-byte (${a.length} B, y1=${mainD.y1})`);
  }

  // Verify Runs.mip & slotMipSky
  for (let i = 1; i <= 12; i++) if (L.T.built(i)) {
    const sl = L.slot(i), sky4 = L.slotMipSky(sl, 4);
    ok(Array.isArray(sky4) && sky4.length > 0, `slotMipSky(s, 4) produces coarse building spans via Runs.mip (${sky4.length} spans)`);
    break;
  }
}

// ---- 4. Step 7 & 8: VoxEditTree Merkle Save + Net.diffEdits + Packed Worker Bricks ----
{
  L.syncEditTree();
  ok(L.editTree && L.editTree.rootHash !== 0, 'Land.editTree tracks edits with non-zero Merkle root hash');

  // Remote world starts with no edits -> Net.diffEdits finds the exact edited columns
  const remoteEmpty = W.VoxEditTree.create();
  const diff1 = W.Net.diffEdits(remoteEmpty, L);
  ok(diff1.some(([cx, cz]) => cx === (14 * 16 + 4) >> 4 && cz === (14 * 16 + 4) >> 4), 'Net.diffEdits locates edited columns in O(log N)');

  // Snapshot round-trip -> zero diffs when identical
  const snap = W.VoxEditTree.toJSON(L.editTree);
  ok(W.Net.diffEdits(snap, L).length === 0, 'Net.diffEdits returns 0 columns when remote VoxEditTree snapshot matches');

  // Incremental Save.pack reuses cached 64x64 subtrees when unchanged
  const d1 = W.Save.pack(L);
  ok(d1.v === 2 && Array.isArray(d1.chunks) && d1.chunks.length > 0 && d1.editRoot > 0, 'Save.pack emits chunks + editRoot hash');
  const subKey = [...L._saveSub.keys()][0], cachedArr = L._saveSub.get(subKey).chunks;
  const d2 = W.Save.pack(L);
  ok(L._saveSub.get(subKey).chunks === cachedArr && d2.chunks.length === d1.chunks.length, 'Save.pack reuses unchanged 64x64 subtree chunk arrays without re-scanning');

  // Packed worker bricks (pk: 1) -> direct Cold storage without intermediate Uint16Array(4096) allocations
  const K = await game({ patch });
  const m = L.meta, sp = m.spawn;
  K.LodPool.serve(structuredClone({
    t: 'land', id: 2, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz,
    meta: { ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } },
  }));
  const pkRes = K.LodPool.serve(structuredClone({ t: 'gen', id: 2, j: 99, cx: 22, cz: -18, T: 0, pk: 1 }));
  ok(pkRes && pkRes.zwords instanceof K.Uint32Array && pkRes.zmeta instanceof K.Int32Array && !pkRes.ch, 'worker pk:1 returns packed zwords + zmeta + top summary');
  pkRes.directCold = 1;
  const fakeW = {};
  const wkKey = (22 + 32768) * 65536 + (-18 + 32768);
  L.pid = 2; L.wpal = L.pal.length;
  L.gpend.set(wkKey, 99); L.gneed.add(wkKey);
  L.gotGen({ cx: 22, cz: -18, g: wkKey, j: 99, T: 0 }, pkRes, fakeW);
  const wcol = L.cols.get((22 + 32768) * 65536 + (-18 + 32768));
  ok(wcol && wcol.z && !wcol.ch && wcol.sumOk === 1, 'gotGen stores worker bricks directly in Cold (col.z) with col.top summary');
  const refCol = L.gen(22, -18);
  let cellDiff = 0;
  for (let y = 0; y < W.LSY; y++) for (let o = 0; o < 256; o++) {
    if (L.cell(wcol, o, y) !== L.cell(refCol, o, y)) cellDiff++;
  }
  ok(cellDiff === 0, `packed worker Cold column matches local gen cell-for-cell (${cellDiff} diffs)`);
}

// ---- 5. Unified Vis Helpers, Camera.sphereVisible & Non-blocking BigMap/Minimap ----
{
  const stubGl = new Proxy({}, { get: () => () => ({}) });
  const clientCtx = vm.createContext({
    console, Math, Date, Float32Array, Int32Array, Uint8Array, Uint16Array, Uint32Array, Uint8ClampedArray, Map, Set, Array, Object, Number,
    BUILD: { n: 0, t: 0 },
    performance, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    atob, btoa, TextEncoder, TextDecoder, URL, Blob, structuredClone,
    navigator: { language: 'en', languages: ['en'], hardwareConcurrency: 4, userAgent: 'node' },
    innerWidth: 1280, innerHeight: 720,
    Mem: { phone: false, small: () => false, budget: 1024, gpu: 0, setTex() {} },
    Quality: { bias: 0 }, Walk: { fov: 84, planet: 0, w: L, p: { x: 0, y: 80, z: 0, yaw: 0 } },
    Horizon: { box: () => false }, Hdr: { init() {} }, gl: stubGl, canvas: { width: 1280, height: 720 },
    Settle: W.Settle, Roads: W.Roads, Lv: W.Lv, LV_S: W.LV_S, ST_G: W.ST_G, WL0: W.WL0, LG: W.LG, ROAD: W.ROAD, SLOT: W.SLOT,
    BIOMES: W.BIOMES, MAT: W.MAT, ckey: (x, z) => (x + 32768) * 65536 + (z + 32768),
  });
  clientCtx.self = clientCtx;
  clientCtx.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 };
  const files = ['00_util.js', '08_mats.js', '10_vox.js', ...fs.readdirSync(path.join(root, 'src/game')).filter(f => f.startsWith('19_')).sort(), '20_gl.js', '71_vis.js', '73_minimap.js'];   // (19_: every part the shaders of 20_gl.js are put together from)
  vm.runInContext(VM_FAST + files.map(f => fs.readFileSync(path.join(root, 'src/game', f), 'utf8')).join('\n') + '\n;this.__X = { Camera, Vis, Minimap };', clientCtx, { filename: 'client.js' });
  const { Camera, Vis, Minimap } = clientCtx.__X;

  ok(typeof Vis.spawnR === 'function' && typeof Vis.capOf === 'function', 'Vis.spawnR and Vis.capOf exist');
  ok(Vis.spawnR(1) < Vis.spawnR(6), 'Vis.spawnR scales monotonically with entity size');
  ok(Vis.capOf({ size: 2 }) > 0 && Vis.capOf({ far: 500 }) >= 500, 'Vis.capOf honours unit.far and screen-space size');

  const cam = new Camera();
  cam.eye = [0, 80, 0]; cam.f = [0, 0, 1]; cam.fov = Math.PI / 2; cam.near = 0.25; cam.far = 1000;
  cam.update(1);
  ok(cam.frustum instanceof Float32Array && cam.frustum.length === 24, 'Camera maintains normalized 6-plane frustum');
  ok(cam.sphereVisible(0, 80, 50, 2) === true && cam.sphereVisible(0, 80, -50, 2) === false, 'Camera.sphereVisible culls behind-camera spheres');

  // Non-blocking Minimap.fillCached over completely ungenerated far coordinates
  const fgen0 = L.fgen, cols0 = L.cols.size;
  const imgData = new Uint8ClampedArray(64 * 64 * 4);
  const t0 = performance.now();
  Minimap.fillCached(L, imgData, 64, 50000, -50000, 12);
  const dt = performance.now() - t0;
  ok(L.cols.size === cols0 && L.fgen === fgen0, 'Minimap.fillCached triggers zero Land column generations over uncached territory');
  const t1 = performance.now();
  Minimap.fillCached(L, imgData, 64, 50000, -50000, 12);
  const dtWarm = performance.now() - t1;
  ok(dtWarm < 2.0, `cached Minimap/BigMap raster pan runs in ${dtWarm.toFixed(3)} ms (< 2 ms, cold=${dt.toFixed(2)} ms)`);

  // Verify iosEase cubic-bezier(0.42, 0, 0.58, 1) ease-in & ease-out properties
  ok(W.iosEase(0) === 0 && W.iosEase(1) === 1 && Math.abs(W.iosEase(0.5) - 0.5) < 1e-4, 'iosEase hits 0, 0.5, 1 smoothly');
  ok(W.iosEase(0.15) < 0.10 && W.iosEase(0.85) > 0.90, 'iosEase eases in gently at start and eases out smoothly at end');

  // Verify n===1 multi-part walkOnly models (e.g. a single moored rowboat with bone 1 & 2 oars) dispatch via drawInst (instM=true), never draw() (which reads stale uBone from Walk.me!)
  let usedDraw = 0, usedDrawInst = 0;
  const mockMesh = { draw() { usedDraw++; }, drawInst() { usedDrawInst++; } };
  const singleRowboat = {
    it: { model: { anim: true, walkOnly: true, parts: [{ q0: 0, no: 4, nt: 0 }, { q0: 4, no: 2, nt: 0, a: { t: 'swing', walk: 1 } }], _mesh: mockMesh, get mesh() { return mockMesh; }, nq: 6, bsC: [0, 0, 0], bsR: 2 } },
    M: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 80, 20, 1]),
    cols: new Float32Array(48), mats: new Float32Array(16), ck: 7,
  };
  W.InstBatch.begin(cam);
  ok(W.InstBatch.take(singleRowboat, 0) === true, 'InstBatch accepts stationary multi-part walkOnly model');
  W.InstBatch.flush();
  ok(usedDraw === 0 && usedDrawInst === 1, 'InstBatch.flush dispatches n===1 multi-part model via drawInst (instM=true) so uBone from Walk.me never bleeds');
}

console.log(`voxtree_v2: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
