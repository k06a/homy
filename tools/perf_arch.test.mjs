// Unit and integration tests for Workstream D RAM/CPU/GPU optimizations:
//  1. Split-worker stripped bundle (wkSrc / stripWorkerSrc): >40% smaller, zero undefined names, runs LodPool & MeshW in VM;
//  2. Hierarchical Far-LOD 2D greedy meshing (32_lodmesh.js): valid 16-bit QMesh extents, >35% triangle cut on real tiles, worker parity;
//  3. Instanced rigid mesh batching (InstBatch, 20_gl.js & 62_items.js): collapses N draws to 1 drawElementsInstanced + mock GL fallback;
//  4. Terr.colBegin/colEnd & flatAt/biome/lavaReady fast paths: 100% bit-identical T.at and Land.gen across diverse columns.
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import assert from 'node:assert/strict';
import { source, game } from './gen/load.mjs';
import { land, fnv } from './gen/lib.mjs';
import { WK_EXT, stripWorkerSrc } from '../build/worker.mjs';

let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); };

// ---- 1. Split-Worker Stripped Source (SELF_WK_SRC / wkSrc) ----
const fullSrc = await source();
// Trim the test-only __W tail the way undef.test.mjs does so we measure and run the pure worker bundle
const cut = fullSrc.lastIndexOf('\n;globalThis.__W = {');
ok(cut > 0, 'loader source has __W footer');
const bundleSrc = fullSrc.slice(0, cut) + '\n})();';
const strippedSrc = stripWorkerSrc(bundleSrc);
const fullBytes = Buffer.byteLength(bundleSrc), wkBytes = Buffer.byteLength(strippedSrc);
const savedPct = (1 - wkBytes / fullBytes) * 100;
console.log(`1. Worker source: ${(fullBytes / 1024).toFixed(1)} KB -> ${(wkBytes / 1024).toFixed(1)} KB (-${savedPct.toFixed(1)}%)`);
ok(savedPct > 45, `expected >45% worker source reduction, got ${savedPct.toFixed(1)}%`);
ok(!strippedSrc.includes('self._w0') && !strippedSrc.includes('self._w1'), 'all non-worker blocks stripped');

// Boot a genuine stripped worker VM (`IN_WORKER = true`, no __W needed: uses globalThis.G and globalThis.onmessage from 99_worker.js)
const wkErrors = [];
const W = await game({
  quiet: false,
  errors: wkErrors,
  patch: s => {
    const c = s.lastIndexOf('\n;globalThis.__W = {');
    return stripWorkerSrc(s.slice(0, c) + '\n;globalThis.__W = { LodPool, Mem, Lib, Core, packQuads, _AOI };\n})();');
  },
});
ok(wkErrors.length === 0, 'stripped worker VM booted with zero errors: ' + wkErrors.join('; '));
ok(W.Lib.total === 0, `stripped worker catalog has 0 items, got ${W.Lib.total}`);
ok(typeof W.ctx.onmessage === 'function', '99_worker.js installed globalThis.onmessage');

// Drive real LodPool worker protocol (land, lod k=0..2, gen, fact, ship, fall, mem, drop) and compare with main-thread Land
const M = await game();
const w4242 = land(M, { seed: 4242, site: ['town', 'sea'], biome: 'meadow', relief: ['canyon', 'cave', 'volcano'] });
const w5150 = land(M, { seed: 5150, type: 'medit', site: ['town', 'river'], biome: 'desert', nb: 'street' });
for (const h of [w4242, w5150]) {
  const L = h.L, m = L.meta, sp = m.spawn, id = L.seed;
  W.out.length = 0;
  W.post({
    t: 'land', id, mb: 1024, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz,
    meta: { ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } },
  });
  W.pump();
  // Far-LOD tiles must match main-thread Land byte-for-byte
  let jid = 1;
  for (const [k, tx, tz] of [[0, 1, -1], [1, 0, -1], [2, -1, 0]]) {
    W.out.length = 0;
    W.post({ t: 'lod', id, j: ++jid, k, tx, tz, f: 0, p: 0 });
    W.pump();
    ok(W.out.length === 1 && !W.out[0].err && W.out[0].d, `worker built lod k=${k} (${tx},${tz}) for seed ${id}: ${W.out[0] && W.out[0].err || 'ok'}`);
    const st = 2 << k, md = L.lodData(tx, tz, 32 * st, st, Math.max(1, st >> 1), 0), wd = W.out[0].d;
    ok(md.nq === wd.nq && md.nt === wd.nt && md.no === wd.no, `worker lod counts match main thread (k=${k})`);
    const mb = new Uint8Array(md.buf), wb = new Uint8Array(wd.buf);
    ok(mb.length === wb.length && Buffer.compare(mb, wb) === 0, `worker lod buffer is byte-identical to main thread (k=${k})`);
  }
  // Exact voxel column generation in stripped worker (outside home lot; home lot [1,0] returns bad:'lot' by contract)
  for (const [cx, cz] of [[8, -6], [15, 12], [10, 0]]) {
    W.out.length = 0;
    W.post({ t: 'gen', id, j: ++jid, cx, cz, T: 0, K: 0, p: 0 });
    W.pump();
    ok(W.out.length === 1 && !W.out[0].err && !W.out[0].bad && Array.isArray(W.out[0].ch), `worker built col (${cx},${cz}): ${JSON.stringify(W.out[0] && (W.out[0].err || W.out[0].bad) || 'ok')}`);
  }
  // Facts, fall, ship, mem, drop
  for (const kind of ['sea', 'mill', 'lift', 'herd', 'port']) {
    W.out.length = 0;
    W.post({ t: 'fact', id, j: ++jid, k: kind, gx: 0, gz: -1, p: 0 });
    W.pump();
    ok(W.out.length === 1 && !W.out[0].err, `worker answered fact '${kind}': ${W.out[0] && W.out[0].err || 'ok'}`);
  }
  W.out.length = 0;
  W.post({ t: 'mem', j: ++jid });
  W.pump();
  ok(W.out.length === 1 && W.out[0].mem === 1 && W.out[0].js > 0, 'worker answered mem query');
  W.post({ t: 'drop', id });
  W.pump();
}

// Test MeshW worker script in a clean VM with WebAssembly Core.mod
{
  M.Core.init();
  ok(!!M.Core.mod, 'WebAssembly Core.mod compiled');
  const mwOut = [];
  const mwSrc = `'use strict';let x,pad,tab,u8,qo,qt;
onmessage=e=>{const m=e.data;if(m.mod){x=new WebAssembly.Instance(m.mod,{}).exports;qo=x.out_qo_ptr();qt=x.out_qt_ptr();const b=x.memory.buffer;pad=new Uint16Array(b,x.pad_ptr(),18*29*18);tab=new Uint8Array(b,x.tables_ptr(),7*65536);u8=new Uint8Array(b);return;}
if(m.tab){for(let i=0;i<7;i++)tab.set(m.tab[i],i*65536);return;}
const q=m.q,n=m.p.length,vo=new Array(n),vt=new Array(n);for(let i=0;i<n;i++){pad.set(m.p[i]);const r=x.mesh_chunk_q(q[i*4+1],q[i*4+2],q[i*4+3]),no=r&65535,nt=r>>>16;if(!no&&!nt){vo[i]=vt[i]=null;continue;}vo[i]=u8.slice(qo,qo+no*16);vt[i]=u8.slice(qt,qt+nt*16);q[i*4+2]=no;q[i*4+3]=nt;}postMessage({q,vo,vt,memBytes:x.memory.buffer.byteLength});};`;
  const mwCtx = vm.createContext({ WebAssembly, Uint8Array, Uint16Array, Int16Array, Int32Array, Array, Math, postMessage: r => mwOut.push(r) });
  vm.runInContext(VM_FAST + mwSrc, mwCtx);
  mwCtx.onmessage({ data: { mod: M.Core.mod } });
  const tabs = Array.from({ length: 7 }, () => new Uint8Array(256));
  tabs[2][1] = 120; tabs[3][1] = 180; tabs[4][1] = 90;
  mwCtx.onmessage({ data: { tab: tabs } });
  const pad = new Uint16Array(18 * 29 * 18);
  pad[(14 * 18 + 5) * 18 + 5] = 1; pad[(14 * 18 + 5) * 18 + 6] = 1;
  mwCtx.onmessage({ data: { q: new Int32Array([1, 0, 0, 0]), p: [pad] } });
  ok(mwOut.length === 1 && mwOut[0].q[2] === 6 && mwOut[0].vo[0].byteLength === 96 && mwOut[0].memBytes <= 1600000, 'MeshW worker meshed 2x1x1 box directly into 6 QMesh faces (96 B) in <= 1.6 MB WASM RAM');
}

// ---- 2. Hierarchical Far-LOD 2D Greedy Meshing (32_lodmesh.js) ----
const w2026 = land(M, { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow' });
const w8086 = land(M, { seed: 8086, type: 'any', site: ['forest', 'lake'], biome: 'autumn' });
{
  // Extent clamping unit check: a 40000 x 20000 face splits cleanly within LOD_MAX_EXT (<= 32767)
  const qb = new M.QuadBuf(), fill = (id, u8) => { u8[8] = 100; u8[9] = 150; u8[10] = 80; u8[13] = 1; u8[15] = 0; };
  qb.push(0, 10, 0, 2, 20000, 20000, 1, 255);
  qb.push(0, 10, 20000, 2, 20000, 20000, 1, 255);
  M.LodMesh.coalesce(qb, fill);
  let area = 0;
  for (let i = 0; i < qb.n; i++) {
    const qw = qb.a[i * 8 + 4], qh = qb.a[i * 8 + 5];
    ok(qw >= 1 && qw <= M.LOD_MAX_EXT && qw <= 32767 && qh >= 1 && qh <= M.LOD_MAX_EXT && qh <= 32767, `clamped extents ${qw}x${qh}`);
    area += qw * qh;
  }
  ok(area === 40000 * 20000, `clamped split preserves exact area: ${area}`);

  // Real world Far-LOD triangle & VBO reduction across terrain, forests and towns (LodMesh.on = false vs true)
  const trisOf = d => (d.nq + d.nt + (d.ns || 0)) * 2 + (d.gbuf ? 32 * 32 * 2 : 0);
  const bytesOf = d => (d.buf ? d.buf.byteLength : 0) + (d.sbuf ? d.sbuf.byteLength : 0) + (d.gbuf ? d.gbuf.byteLength : 0);
  let triOld = 0, triNew = 0, qOld = 0, qNew = 0, bytesOld = 0, bytesNew = 0;
  for (const h of [w4242, w2026, w8086]) {
    const L = h.L;
    for (const k of [0, 1, 2]) {
      const st = 2 << k, sz = 32 * st;
      for (let tz = -1; tz <= 0; tz++) for (let tx = -1; tx <= 1; tx++) {
        M.LodMesh.on = true;
        const dNew = L.lodData(tx, tz, sz, st, Math.max(1, st >> 1), 0);
        const i16 = new Int16Array(dNew.buf), u8 = new Uint8Array(dNew.buf), tot = dNew.nq + dNew.nt;
        for (let q = 0; q < tot; q++) {
          const qw = i16[q * 8 + 3], qh = i16[q * 8 + 4] & 0xffff, dir = u8[q * 16 + 13];
          ok(qw >= 1 && qw <= 32767 && qh >= 1 && qh <= 32767 && dir <= 5, `valid packed QMesh record qw=${qw} qh=${qh} dir=${dir}`);
        }
        triNew += trisOf(dNew); qNew += (dNew.nq + dNew.nt) * 2; bytesNew += bytesOf(dNew);
        M.LodMesh.on = false;
        const dOld = L.lodData(tx, tz, sz, st, Math.max(1, st >> 1), 0);
        M.LodMesh.on = true;
        triOld += trisOf(dOld); qOld += (dOld.nq + dOld.nt) * 2; bytesOld += bytesOf(dOld);
      }
    }
  }
  const triCut = (1 - triNew / triOld) * 100, qCut = (1 - qNew / qOld) * 100;
  console.log(`2. Far-LOD greedy meshing (54 tiles k=0..2): total ${triOld} -> ${triNew} tris (-${triCut.toFixed(1)}%), quad faces ${qOld} -> ${qNew} tris (-${qCut.toFixed(1)}%), VBO ${(bytesOld / 1024).toFixed(1)} -> ${(bytesNew / 1024).toFixed(1)} KB`);
  ok(triCut > 35, `expected >35% Far-LOD triangle reduction, got ${triCut.toFixed(1)}%`);
}

// ---- 3. Instanced Rigid Mesh Batching (InstBatch) ----
{
  const itRigid = M.Lib.byId.chair || M.Lib.items.find(x => !x.model.anim);
  const itWalk = M.Lib.byId.pigeon || M.Lib.items.find(x => x.model.walkOnly && x.model.anim);
  ok(!!itRigid && !!itWalk, 'found rigid and walkOnly catalog models');
  const insts = [];
  for (let i = 0; i < 12; i++) insts.push(M.makeInst(itRigid, i * 4, 0, 0, i & 3));
  const altSlots = itRigid.meta.slots.map(s => ['#ff2244', s[2]]);
  for (let i = 0; i < 5; i++) insts.push(M.makeInst(itRigid, i * 4, 0, 10, 0, altSlots));
  for (let i = 0; i < 8; i++) { const p = M.makeInst(itWalk, i * 3, 0, 20, 0); p.gait = 0; insts.push(p); }

  let singleDraws = 0, instDraws = 0, instTotal = 0;
  // In the Node VM `gl` is `hole`; hook the mesh methods directly to verify WebGL2 instancing and fallback paths
  for (const it of [itRigid, itWalk]) {
    it.model.mesh.draw = () => { singleDraws++; };
    it.model.mesh.drawInst = (q0, nq, mat, count) => { instDraws++; instTotal += count; };
  }
  M.InstBatch.begin();
  for (const i of insts) M.drawInst(i, 0);
  M.InstBatch.flush();
  console.log(`3. InstBatch: 25 instances -> ${instDraws} instanced draw calls (${instTotal} batched instances, ${singleDraws} single draws)`);
  ok(instDraws === 3 && instTotal === 25 && singleDraws === 0, `expected 3 instanced draws for 25 instances, got ${instDraws} (${instTotal})`);
}

// ---- 4. Terr.colBegin / colEnd & Land.gen Bit-Exact Acceleration ----
{
  const cases = [
    [w4242.L, [[0, 0], [1, 0], [8, 0], [3, -2], [-3, 2], [12, -8], [14, -10], [18, 14], [24, 20], [-12, -10]]],
    [w2026.L, [[2, -3], [6, -6], [10, -8], [-6, 5], [14, 6]]],
    [w8086.L, [[2, 3], [5, 6], [-5, 4], [10, 10], [-8, -6]]],
  ];

  const hashCol = col => {
    const f = fnv();
    for (let cy = 0; cy < col.ch.length; cy++) {
      const c = col.ch[cy];
      if (typeof c === 'number') f(c | 0x40000000);
      else for (let i = 0; i < 4096; i++) f(c[i]);
    }
    return f.hex();
  };

  let totalCols = 0;
  for (const [L, coords] of cases) {
    const T = L.T, origBegin = T.colBegin.bind(T);
    for (const [cx, cz] of coords) {
      totalCols++;
      const X0 = cx * 16, Z0 = cz * 16, snap = [];
      T.colBegin = () => {};
      for (let k = 0; k < 18; k++) for (let i = 0; i < 18; i++) {
        const hv = T.at(X0 + i - 1, Z0 + k - 1);
        snap.push([hv, T.m, T.f, T.b, T.flat, T.pool, M.getWL(), T.rk, T.sand, T.sea, T.lf, T.lq, T.rd, T.rdb, T.tn, T.lk]);
      }
      const colUncached = hashCol(L.gen(cx, cz));

      T.colBegin = origBegin;
      T.colBegin(X0 - 1, Z0 - 1, X0 + 16, Z0 + 16);
      let idx = 0;
      for (let k = 0; k < 18; k++) for (let i = 0; i < 18; i++) {
        const hv = T.at(X0 + i - 1, Z0 + k - 1), want = snap[idx++];
        const got = [hv, T.m, T.f, T.b, T.flat, T.pool, M.getWL(), T.rk, T.sand, T.sea, T.lf, T.lq, T.rd, T.rdb, T.tn, T.lk];
        for (let p = 0; p < want.length; p++) {
          if (!Object.is(got[p], want[p])) assert.fail(`T.at mismatch at col (${cx},${cz}) cell (${i},${k}) field ${p}: ${got[p]} !== ${want[p]}`);
        }
      }
      T.colEnd();
      const colCached = hashCol(L.gen(cx, cz));
      ok(colCached === colUncached, `Land.gen(${cx},${cz}) bit-identical: ${colCached} vs ${colUncached}`);
    }
  }
  console.log(`4. Terr.colBegin/colEnd & Land.gen: 100% bit-identical across ${totalCols} columns (${totalCols * 324} T.at samples)`);
}

console.log(`perf_arch: OK (${checks} checks passed)`);
