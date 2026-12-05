// Progressive infinite streaming & worker-hydrated Air.road / Roads.listAvail / Rail.keep invariants: node tools/test.mjs proginf
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';

const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Facts, Air, Port, Rail, ckey,');
const spec = { seed: 3818469, site: ['lake', 'sea', 'mount', 'forest'], biome: 'meadow' };
const mk = async () => { const W = await game({ patch }); return { W, L: land(W, spec, house(W, spec)).L }; };

const A = await mk(), B = await mk(), WA = A.W, WB = B.W, TA = A.L.T, TB = B.L.T;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

// 1. Air.plainField -> Air.fromPlain -> Air.road preserves settlement coordinates (sgx, sgz) and never crashes with null.x on seed 3818469
{
  let nAir = 0;
  for (let rz = -2; rz <= 2; rz++) for (let rx = -2; rx <= 2; rx++) {
    const f = WA.Air.site(TA, rx, rz);
    if (!f || f.dock) continue;
    const plain = structuredClone(WA.Air.plainField(f));
    const hydrated = WB.Air.fromPlain(plain);
    assert.equal(hydrated.s, null, 'plain airport starts with lazy s=null');
    assert.equal(typeof hydrated.sgx, 'number', 'sgx serialized on plain airport');
    const rd = WB.Air.road(TB, hydrated);
    assert.ok(rd && rd.n > 2 && hydrated.s && typeof hydrated.s.x === 'number', 'Air.road lazily resolves settlement s and builds road cleanly');
    nAir++;
  }
  assert.ok(nAir >= 3, `seed 3818469 has airports tested (${nAir})`);
  pass(`Air.plainField -> fromPlain -> Air.road resolved ${nAir} airports on seed 3818469 with 0 null.x errors`);
}

// 2. Worker 'rdc' cells supply Roads.listAvail, Rail.listAvail, and Rail.keep without running continental Roads.cand / Rail.loop on the page
{
  for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) WA.Settle.cell(TA, gx, gz);
  WB.StShare.put(TB, structuredClone(WA.StShare.all(TA)));
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) {
    const pack = structuredClone(WA.Facts.kinds.rdc.make(TA, gx, gz));
    WB.Roads.take(TB, gx, gz, pack);
  }
  B.L.pid = 1; WB.LodPool.ok = true;
  let loopCalls = 0, candCalls = 0;
  const origLoop = WB.Rail.loop, origCand = WB.Roads.cand;
  WB.Rail.loop = function () { loopCalls++; return origLoop.apply(this, arguments); };
  WB.Roads.cand = function () { candCalls++; return origCand.apply(this, arguments); };

  const G = WA.ST_G;
  const rds = WB.Roads.listAvail(B.L, -G / 2, -G / 2, G / 2, G / 2, 1);
  const rls = WB.Rail.listAvail(B.L, -G / 2, -G / 2, G / 2, G / 2, 1);
  const mask = new Uint8Array(201 * 201);
  WB.Rail.keep(TB, mask, 201, -100, -100, 7);

  WB.Rail.loop = origLoop; WB.Roads.cand = origCand;
  assert.equal(loopCalls, 0, 'Rail.listAvail and Rail.keep ran 0 continental Rail.loop solves on the page');
  assert.equal(candCalls, 0, 'Roads.listAvail ran 0 continental Roads.cand solves on the page');
  assert.ok(rds.every(r => r.hy && !r.stub), 'all returned roads carry pre-built worker height profiles');
  assert.ok(rls.every(r => r.hy && r.tt && !r.stub), 'all returned railways carry pre-built worker height profiles and timetables');
  pass(`Roads.listAvail (${rds.length}) + Rail.listAvail (${rls.length}) + Rail.keep answered in O(1) from worker rdc cells with 0 main-thread solves`);
}

// 3. Non-blocking Walk.hitTest when workers are active: stepping off home lot onto ungenerated sidewalk/street never calls synchronous Land.gen
{
  WB.Walk.w = B.L;
  WB.Walk.p = { x: 62.5, y: 64, z: 2, vy: 0, yaw: Math.PI, pitch: 0, ground: true, fly: false, duck: 0 };
  B.L.pid = 1; WB.LodPool.ok = true;
  let syncGen = 0, workerGen = 0;
  const origGen = B.L.gen, origPoolGen = WB.LodPool.gen;
  B.L.gen = function () { syncGen++; return origGen.apply(this, arguments); };
  WB.LodPool.gen = function () { workerGen++; return true; };

  const blockedAir = WB.Walk.hitTest(62.5, 64, -8);
  const blockedGround = WB.Walk.hitTest(62.5, 63, -8);

  B.L.gen = origGen; WB.LodPool.gen = origPoolGen;
  assert.equal(syncGen, 0, 'Walk.hitTest triggered 0 synchronous main-thread column generations');
  assert.ok(workerGen >= 1, 'Walk.hitTest prioritized missing column on worker pool');
  assert.equal(blockedAir, false, 'player feet at y=64 on sidewalk z=-8 walk freely without invisible wall');
  assert.equal(blockedGround, true, 'ground below y=64 at z=-8 supports player without falling through');
  pass('Walk.hitTest lets player walk off-lot immediately with exact surface support and 0 synchronous Land.gen freezes');
}

console.log(`\n✅ ${ok} checks passed`);
