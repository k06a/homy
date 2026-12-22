// Test for SimState flat binary state, live mover capture/apply, and Lock deterministic rollback-and-replay
import assert from "node:assert";
import fs from "node:fs";
import vm from "node:vm";
import { VM_FAST } from './vmfast.mjs';

const simStateSrc = fs.readFileSync("src/game/71_sim_state.js", "utf8");
const lockSrc = fs.readFileSync("src/game/71_lock.js", "utf8");

function makePeer(role = "host", pid = 0) {
  const sent = [];
  const hash2 = (x, z, s) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const Net = {
    role,
    pid,
    inWorld: true,
    peers: new Map([["host", { open: true, pid: 0, ready: true }], ["g1", { open: true, pid: 1, ready: true }]]),
    players: new Map(),
    tx: (_P, o) => sent.push(o),
    cast: o => sent.push(o),
  };
  const Walk = { p: { x: 0, y: 64, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 } };
  const Town = { cars: [] };
  const Ball = { list: [] };
  const ctx = vm.createContext({
    console,
    performance,
    ArrayBuffer,
    Uint8Array,
    Int32Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    DataView,
    Map,
    Set,
    WeakMap,
    Math,
    Number,
    String,
    Object,
    Array,
    JSON,
    Infinity,
    Net,
    Walk,
    Town,
    Ball,
    hash2,
    now: () => 0,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  });
  ctx.globalThis = ctx;
  vm.runInContext(VM_FAST + simStateSrc + "\n" + lockSrc + "\nglobalThis.__exp = { Lock, Dm, LOCK, LOCK_WIN };", ctx);
  const { Lock, Dm, LOCK, LOCK_WIN } = ctx.__exp;
  Lock.reset();
  return { SimState: ctx.SimState, SIM_RECORD_SIZE: ctx.SIM_RECORD_SIZE, SIM_SNAPSHOT_TICKS: ctx.SIM_SNAPSHOT_TICKS, Lock, Dm, LOCK, LOCK_WIN, Net, Walk, Town, Ball, sent };
}

// 1. Right-sized buffer layout & slot allocation/mutation/rollback
{
  const { SimState, SIM_RECORD_SIZE, SIM_SNAPSHOT_TICKS } = makePeer();
  assert.equal(SIM_RECORD_SIZE, 64, "record size right-sized to 64 bytes");
  assert.equal(SimState.buf.byteLength, 32768, "live state buffer is 32 KB (half a WASM page)");
  assert.equal(SimState.snapBuf.byteLength, 64 * 32768, "64-tick snapshot buffer is 2 MB instead of 4 MB");
  assert.equal(SIM_SNAPSHOT_TICKS, 64, "64 snapshot ticks");

  SimState.reset();
  const s1 = SimState.alloc("player.1", 1, 0);
  const s2 = SimState.alloc("car.taxi", 2, 0);
  assert.ok(s1 >= 0 && s2 >= 0 && s1 !== s2, "distinct slots allocated");
  assert.equal(SimState.maxSlot, 2, "high-water maxSlot tracks active bound");

  SimState.setPose(s1, 10.5, 20.0, 30.5, 1, 0, 0, 1.5, 0);
  SimState.setPose(s2, 100.0, 5.0, 200.0, 15, 0, 5, 3.0, 0);

  const p1 = SimState.getPose(s1);
  assert.equal(p1.x, 10.5);
  assert.equal(p1.y, 20.0);
  assert.equal(p1.z, 30.5);

  SimState.snapshot(100);
  assert.equal(SimState.snapCounts[100 % 64], 2, "snapshot recorded bounded slot count (128 bytes instead of 64 KB)");

  SimState.setPose(s1, 999.0, 999.0, 999.0);
  SimState.setPose(s2, 888.0, 888.0, 888.0);
  SimState.alloc("bullet.1", 3, 0);
  assert.equal(SimState.getPose(s1).x, 999.0);
  assert.ok(SimState.slotOf("bullet.1") !== undefined);

  assert.equal(SimState.restore(100), true, "restore succeeded");
  const p1Restored = SimState.getPose(s1);
  assert.equal(p1Restored.x, 10.5, "x coordinate restored");
  assert.equal(p1Restored.y, 20.0, "y coordinate restored");
  assert.equal(p1Restored.z, 30.5, "z coordinate restored");
  assert.equal(SimState.slotOf("bullet.1"), undefined, "bullet entity rolled back");

  // Performance benchmark
  const iters = 1000;
  const t0 = performance.now();
  for (let t = 0; t < iters; t++) SimState.snapshot(t);
  const snapTimeMs = (performance.now() - t0) / iters;

  const t1 = performance.now();
  for (let t = 0; t < iters; t++) SimState.restore(t);
  const restoreTimeMs = (performance.now() - t1) / iters;

  console.log(`SimState benchmark: snapshot=${(snapTimeMs * 1000).toFixed(1)} us, restore=${(restoreTimeMs * 1000).toFixed(1)} us`);
  assert.ok(snapTimeMs < 0.5, "snapshot takes well under 0.5 ms");
  assert.ok(restoreTimeMs < 0.5, "restore takes well under 0.5 ms");
}

// 2. SimState.capture(w) and SimState.apply(w) bridging live mover objects
{
  const { SimState, Lock, Net, Walk, Town, Ball } = makePeer();
  Lock.reg("rover", {
    make: d => ({ x: d.x, y: 0, z: d.z, vx: d.vx, vz: d.vz, yaw: 0.5 }),
    step: s => { s.x += s.vx * Lock.DT; s.z += s.vz * Lock.DT; },
  });
  Lock.add("rover", { x: 40, z: -20, vx: 4, vz: 2 }, "rov.1", 1);
  Lock.step(1);

  Object.assign(Walk.p, { x: 12.5, y: 65.0, z: -8.5, vx: 2.0, vy: 0.5, vz: -1.0, yaw: 0.75, pitch: -0.25 });
  Net.players.set(2, { id: 2, x: -30.0, y: 64.0, z: 50.0, vx: 0, vy: 0, vz: 3.0, yaw: 1.0, pitch: 0 });
  Town.cars.push({ id: 77, seed: 77, x: 80.0, y: 64.0, z: 16.0, vx: 10.0, vy: 0, vz: 0, yaw: 1.5, v: 10.0, s: 22.5 });
  Ball.list.push({ id: 5, x: 4.0, y: 66.0, z: 9.0, vx: -3.0, vy: 6.0, vz: 1.5 });

  const w = { player: Walk.p, players: Net.players, lock: Lock, cars: Town.cars, balls: Ball.list };
  const captured = SimState.capture(w);
  assert.equal(captured, 5, "captured local player, peer, Lock agent, Town car, and Ball");
  SimState.snapshot(10);

  // Mutate all live movers forward
  Walk.p.x = 500; Walk.p.z = -500; Walk.p.vy = -12;
  Net.players.get(2).x = 300;
  Lock.A.get("rov.1").s.x = 999;
  Town.cars[0].x = -250; Town.cars[0].v = 0; Town.cars[0].s = 0;
  Ball.list[0].x = 123; Ball.list[0].vy = -20;

  // Restore snapshot 10 and apply back onto the live world movers
  assert.equal(SimState.restore(10), true);
  SimState.apply(w);

  assert.equal(Walk.p.x, 12.5, "Walk.p.x restored by SimState.apply");
  assert.equal(Walk.p.z, -8.5, "Walk.p.z restored by SimState.apply");
  assert.equal(Walk.p.vy, 0.5, "Walk.p.vy restored by SimState.apply");
  assert.equal(Net.players.get(2).x, -30.0, "Net.players peer restored");
  assert.ok(Math.abs(Lock.A.get("rov.1").s.x - 40.2) < 1e-5, "Lock agent rover restored");
  assert.equal(Town.cars[0].x, 80.0, "Town.cars position restored");
  assert.equal(Town.cars[0].v, 10.0, "Town.cars scalar speed restored");
  assert.equal(Town.cars[0].s, 22.5, "Town.cars route progress restored");
  assert.equal(Ball.list[0].x, 4.0, "Ball position restored");
  assert.equal(Ball.list[0].vy, 6.0, "Ball velocity restored");
}

// 3. Deterministic Lock rollback-and-replay: immediate-input peer vs 5-tick-late-input peer
{
  const peerA = makePeer("host", 0);
  const peerB = makePeer("guest", 1);

  for (const M of [peerA, peerB]) {
    const { Lock, Dm } = M;
    Lock.reg("craft", {
      make: d => ({ x: d.x, z: d.z, vx: d.vx, vz: d.vz, yaw: d.yaw, thr: 1 }),
      step: (s, _a, t) => {
        s.yaw = Dm.wrap(s.yaw + 0.04 * Dm.sin(s.x * 0.1 + t * 0.05) * s.thr);
        s.vx += Dm.cos(s.yaw) * s.thr * Lock.DT;
        s.vz += Dm.sin(s.yaw) * s.thr * Lock.DT;
        s.x += s.vx * Lock.DT;
        s.z += s.vz * Lock.DT;
      },
      on: (s, e) => {
        if (e.k === "steer") {
          s.yaw = Dm.wrap(s.yaw + e.d.dyaw);
          s.thr = e.d.thr;
        }
      },
    });
  }

  // Spawn identical initial agent & Lock.S standalone ball rider at tick 1 on both peers
  const spawnEv = { t: 1, o: 0, n: 1, a: "craft.0", k: "new", d: { k: "craft", d: { x: 10, z: -5, vx: 2, vz: 1, yaw: 0.3 } } };
  for (const M of [peerA, peerB]) {
    M.Lock.put(Object.assign({}, spawnEv), false);
    M.Lock.S.set("ball.sync", { x: 0, y: 1, z: 0, vx: 4, vy: 0, vz: -2 });
    M.Lock.saveSnap(0);
    M.SimState.capture(null);
    M.SimState.snapshot(0);
    for (let t = 1; t <= 10; t++) M.Lock.step(t);
  }
  assert.equal(peerA.Lock.hashAt(10), peerB.Lock.hashAt(10), "both peers match bit-for-bit at tick 10");

  // Input stamped for tick 11: Peer A receives it immediately before stepping 11..15
  const steerEv = { t: 11, o: 0, n: 2, a: "craft.0", k: "steer", d: { dyaw: 0.65, thr: 3.5 } };
  const kickBallEv = { t: 12, o: 0, n: 3, a: "ball.sync", k: "impulse", d: { dvx: 6.0, dvz: 5.0 } };

  peerA.Lock.onLateInput(11, steerEv, false);
  peerA.Lock.onLateInput(12, kickBallEv, false);
  for (let t = 11; t <= 15; t++) peerA.Lock.step(t);

  // Peer B steps ticks 11..15 WITHOUT the inputs (empty/predicted inputs)
  for (let t = 11; t <= 15; t++) peerB.Lock.step(t);
  assert.notEqual(peerA.Lock.hashAt(15), peerB.Lock.hashAt(15), "Peer B diverged before late input arrived");

  // Now at tick 15 (5 ticks after tick 10), Peer B receives the late inputs via Lock.rx ('Li') and Lock.onLateInput!
  peerB.Lock.rx({ open: true, pid: 0 }, { t: "Li", k: 11, e: steerEv }, 0);
  peerB.Lock.onLateInput(12, kickBallEv, false);

  assert.ok(peerB.Lock.rollbacks >= 2, "Peer B executed deterministic rollbacks");
  for (let t = 10; t <= 15; t++) {
    assert.equal(
      peerB.Lock.hashAt(t),
      peerA.Lock.hashAt(t),
      `recomputed hashTick(${t}) matches bit-for-bit between immediate peer and 5-tick-late peer`
    );
  }
  assert.equal(peerB.SimState.digest(), peerA.SimState.digest(), "SimState binary buffers match bit-for-bit after rollback-and-replay");
  assert.deepEqual(peerB.Lock.A.get("craft.0").s, peerA.Lock.A.get("craft.0").s, "Lock agent state matches bit-for-bit");
  assert.deepEqual(peerB.Lock.S.get("ball.sync"), peerA.Lock.S.get("ball.sync"), "Lock.S rider state matches bit-for-bit");

  // Matching predicted input at a tick does NOT trigger a redundant rollback
  peerB.Lock.predictInput(16, { a: "craft.0", o: 0, k: "steer", d: { dyaw: -0.2, thr: 2.0 } });
  peerB.Lock.step(16);
  const rbBefore = peerB.Lock.rollbacks;
  const didRb = peerB.Lock.onLateInput(16, { t: 16, o: 0, n: 9, a: "craft.0", k: "steer", d: { dyaw: -0.2, thr: 2.0 } }, false);
  assert.equal(didRb, false, "accurate input prediction skipped rollback");
  assert.equal(peerB.Lock.rollbacks, rbBefore, "rollback counter unchanged when prediction matched");
}

console.log("SimState and Lock rollback-and-replay tests passed successfully!");
