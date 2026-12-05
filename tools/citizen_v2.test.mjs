// Unified Citizen habitation, multi-modal Sim.step (PLAN -> COARSE -> EXACT -> PLAN),
// SimState capture/rollback fidelity on citizens & fauna, and zero Movers.debt:
//   node tools/citizen_v2.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
import { WK_KEEP } from '../build/worker.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], ok = (c, m) => { if (!c) bad.push(m); };

// Boot isolated deterministic VM with real Sim, SimState, Veh/Movers, HNav, Citizen, and Folk/Life hooks
const ctx = vm.createContext({ console });
const boot = [
  VM_FAST,
  src('00_util.js'),
  'const LG = 32;',
  'const Vis = { k: 48, far(s) { return s * this.k; } };',
  'const Walk = { p: { x: 0, y: LG, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 } };',
  'const Net = { pid: 0, players: new Map() };',
  'const Lock = { me: () => 0, A: new Map() };',
  'const Town = { cars: [], ppl: [], loaded: () => false };',
  'const Life = { vis: [], fams: new Map(), T: 8.5 };',
  'const Folk = { act: new Map(), list: [], liveList() { return Citizen.liveList(); } };',
  'const Fauna = { list: [] };',
  'const HNAV_MODE = { WALK: 1, BIKE: 2, CAR: 3, TRANSIT: 4 };',
  src('71_sim.js'),
  src('71_sim_state.js'),
  src('73_veh.js'),
  src('77_citizen.js'),
  'globalThis.T = { HOUR_S, SIM, Sim, SIM_KIND, SimState, VEH, Veh, MOVERS, Movers, CITIZEN_MEME, Citizen, Walk, Town, Life, Folk, Fauna };',
].join('\n');
vm.runInContext(boot, ctx);
const LG = 32;
const { HOUR_S, SIM, Sim, SIM_KIND, SimState, MOVERS, Movers, CITIZEN_MEME, Citizen, Walk, Town, Life, Folk, Fauna } = ctx.T;

// ---- 1. Unified Citizen determinism, Spiral Dynamics & multi-modal daily itineraries ----
{
  ok(Object.keys(CITIZEN_MEME).length === 8, 'Spiral Dynamics table must define all 8 vMeme tiers (1..8)');
  const mkFam = seed => {
    const fam = { i: 7, seed, role: 'core', home: { x: 40, y: LG, z: -30 }, members: [
      { i: 101, role: 'a', sex: 'f', job: 'Doctor' },
      { i: 102, role: 'a', sex: 'm', job: 'Engineer' },
      { i: 103, role: 'k', sex: 'f' },
      { i: 104, role: 'o', sex: 'm' },
    ] };
    for (let m = 0; m < fam.members.length; m++) Citizen.stampMember(fam.members[m], fam, m, { seed: 20261205, kind: 2 });
    return fam;
  };
  const fA = mkFam(918273), fB = mkFam(918273);
  for (let i = 0; i < fA.members.length; i++) {
    const a = fA.members[i], b = fB.members[i];
    ok(a.cid === b.cid && a.vMeme === b.vMeme && a.vMemeBase === b.vMemeBase, `Citizen.stampMember must be deterministic (member ${i})`);
    ok(a.vMeme >= 1 && a.vMeme <= 8, `vMeme out of [1, 8]: ${a.vMeme}`);
  }

  // Home-street family binding shares the exact Citizen contract
  const stFam = { i: 3, seed: 445566, lot: { x0: 120, z0: 40 }, mem: [{ role: 'a', sex: 'm' }, { role: 'k', sex: 'f' }] };
  Citizen.bindStreetFam(stFam, 20261205);
  ok(stFam._cit === 1 && stFam.mem.every(m => m.cid && m.job && m.vMeme >= 1 && m.vMeme <= 8), 'Home-street family members must receive unified cid, job, and vMeme');

  // Spiral Dynamics step: calm serenity lifts toward Green/Yellow, acute danger pulls survival focus without leaving [1, 8]
  const doc = fA.members[0], vm0 = doc.vMeme;
  for (let d = 0; d < 12; d++) Citizen.spiralStep(null, doc, 1.0, { peaceful: true });
  const vmHigh = doc.vMeme;
  for (let d = 0; d < 12; d++) Citizen.spiralStep(null, doc, 1.0, { danger: true });
  ok(vmHigh > vm0 && doc.vMeme < vmHigh && doc.vMeme >= 1 && doc.vMeme <= 8, `Spiral Dynamics must respond deterministically to harmony (${vmHigh.toFixed(2)}) vs crisis (${doc.vMeme.toFixed(2)})`);

  // Multi-modal mode selection & deterministic daily itinerary (home -> work -> venue -> home)
  const modes = new Set([
    Citizen.chooseMode({ vMeme: 5 }, 30, {}).mode,
    Citizen.chooseMode({ vMeme: 6, bike: 1 }, 180, { bike: true }).mode,
    Citizen.chooseMode({ vMeme: 5, car: 1 }, 500, { car: true }).mode,
    Citizen.chooseMode({ vMeme: 6 }, 500, { bus: true }).mode,
    Citizen.chooseMode({ vMeme: 7 }, 900, { rail: true }).mode,
  ]);
  for (const m of ['walk', 'bike', 'car', 'bus', 'train']) ok(modes.has(m), `Citizen.chooseMode missing mode '${m}' (got ${[...modes].join(',')})`);

  const home = { x: 10, y: LG, z: 20 }, work = { x: 260, y: LG, z: -140 }, venue = { x: 140, y: LG, z: 60 };
  const spec = { seed: 20261205, home, work, venue, car: true, bus: true };
  const it1 = Citizen.itinerary(spec, doc, 4), it2 = Citizen.itinerary(spec, doc, 4);
  for (const h of [6.0, 8.25, 12.0, 16.7, 17.5, 22.5]) {
    const p1 = Citizen.poseAt(it1, h, {}), p2 = Citizen.poseAt(it2, h, {});
    ok(p1.x === p2.x && p1.y === p2.y && p1.z === p2.z && p1.act === p2.act && p1.mode === p2.mode, `Citizen.poseAt non-deterministic at hour ${h}`);
  }
  ok(Citizen.poseAt(it1, 6.0, {}).act === 'home' && Citizen.poseAt(it1, 12.0, {}).act === 'work', 'Itinerary must place citizen at home before departure and at work mid-day');
}

// ---- 2. Multi-modal Sim.step lifecycle (PLAN -> COARSE -> EXACT -> COARSE -> PLAN) ----
{
  Sim.dev.clear();
  const ag = { cid: 'cit:test:1', vMeme: 6 };
  const itin = Citizen.itinerary({ seed: 77, home: { x: 0, y: LG, z: 0 }, work: { x: 180, y: LG, z: 0 }, venue: { x: 90, y: LG, z: 40 } }, ag, 1);
  const R = [80, 220];
  const o = { id: ag.cid, itin, sp: 6.4, navProf: false, x: 0, y: LG, z: 0, yaw: 0 };
  const t0 = itin.legs[0].dep + itin.legs[0].dur * .25;

  // Far away -> SIM.PLAN
  Walk.p.x = 5000; Walk.p.z = 5000;
  ok(Citizen.step(o, t0, 1 / 30, R) === SIM.PLAN, 'Far from player Citizen.step must stay at SIM.PLAN');
  const plan0 = Citizen.poseAt(itin, t0, {});
  ok(Math.hypot(o.x - plan0.x, o.z - plan0.z) < 1e-6, 'At SIM.PLAN citizen pose must match analytical itinerary');

  // Mid-range -> SIM.COARSE (starts on plan without jump)
  Walk.p.x = o.x + 150; Walk.p.z = o.z;
  const xBeforeCoarse = o.x;
  ok(Citizen.step(o, t0 + .001, 1 / 30, R) === SIM.COARSE, 'Inside coarse radius Citizen.step must enter SIM.COARSE');
  ok(Math.abs(o.x - xBeforeCoarse) < 2, 'Entering SIM.COARSE from SIM.PLAN must not jump');

  // Close -> SIM.EXACT (shared Sim.walk physics steers along itinerary + dodges oncoming vehicle)
  Walk.p.x = o.x + 10; Walk.p.z = o.z;
  let maxStep = 0, t = t0 + .002;
  for (let i = 0; i < 15; i++) {
    const px = o.x, pz = o.z;
    t += (1 / 30) / HOUR_S;
    const lv = Citizen.step(o, t, 1 / 30, R);
    ok(lv === SIM.EXACT, 'Near player Citizen.step must run SIM.EXACT');
    maxStep = Math.max(maxStep, Math.hypot(o.x - px, o.z - pz));
  }
  ok(maxStep > 0 && maxStep < 1.5, `SIM.EXACT Sim.walk step out of bounds (maxStep=${maxStep.toFixed(3)})`);

  // Deviation via oncoming car dodge, then smooth mend in COARSE, then exact reset in PLAN
  Town.cars = [{ x: o.x - 10, y: LG, z: o.z, yaw: Math.PI / 2, v: 22, wid: 4 }];
  Citizen.dodgeVeh(o, 1 / 15, (c, dx, dz) => { c.x += dx; c.z += dz; });
  Town.cars = [];
  ok(Sim.bent(o.id) && Sim.bent(o.id).dodged === 1, 'Citizen.dodgeVeh must record deviation via Sim.bend');

  Walk.p.x = o.x + 160; Walk.p.z = o.z;
  for (let i = 0; i < 90; i++) { t += (1 / 30) / HOUR_S; Citizen.step(o, t, 1 / 30, R); }
  ok(!Sim.bent(o.id), 'Bent coarse citizen must walk back to plan and clear Sim.bend (Sim.mend)');

  Walk.p.x = 9000; Walk.p.z = 9000;
  t += .01;
  ok(Citizen.step(o, t, 1 / 30, R) === SIM.PLAN, 'Returning far away must drop citizen back to SIM.PLAN');
  const planEnd = Citizen.poseAt(itin, t, {});
  ok(Math.hypot(o.x - planEnd.x, o.z - planEnd.z) < 1e-6, 'Back on SIM.PLAN citizen must match analytical pose exactly');
}

// ---- 3. SimState capture & rollback fidelity on citizens (Folk + Life) and fauna ----
{
  SimState.init();
  Walk.p.x = 0; Walk.p.z = 0;
  const cFolk = { id: 'fk:12', ag: { vMeme: 6.25 }, x: 120.5, y: 32, z: -44.25, vx: 1.5, vy: 0, vz: -2.0, yaw: 1.1, v: 2.5, lv: 2 };
  const cLife = { id: 'nb:3:0', vMeme: 4.75, x: 18.0, y: 32, z: 12.5, vx: -1.0, vy: 0, vz: .5, yaw: -.4, v: 1.12, lv: 2 };
  const fDeer = { nid: 501, x: -210.25, y: 41.5, z: 88.75, vx: 3.25, vy: 0, vz: 1.75, yaw: .85, sp: 4.5, lv: 2 };
  Folk.act.set(12, cFolk);
  Life.vis = [cLife];
  Fauna.list = [fDeer];

  ok(Folk.liveList().length === 2, 'Folk.liveList() must unify active settlement citizens and home-street neighbours');
  SimState.capture();
  SimState.snapshot(10);
  const d10 = SimState.digest();
  const sFolk = SimState.slotOf('cit.fk:12'), sLife = SimState.slotOf('cit.nb:3:0'), sDeer = SimState.slotOf('fau.501');
  ok(sFolk != null && sLife != null && sDeer != null, 'SimState.capture must allocate slots for Folk citizens, Life neighbours, and Fauna');

  const f32 = v => Math.fround(v);
  const snap = {
    fx: f32(cFolk.x), fz: f32(cFolk.z), fyaw: f32(cFolk.yaw), fvm: cFolk.ag.vMeme,
    lx: f32(cLife.x), lz: f32(cLife.z), lvm: cLife.vMeme,
    dx: f32(fDeer.x), dy: f32(fDeer.y), dz: f32(fDeer.z), dsp: fDeer.sp,
  };

  // Mutate all movers across later ticks 11..14
  for (let tk = 11; tk <= 14; tk++) {
    cFolk.x += 9.5; cFolk.z -= 4.2; cFolk.yaw = -2.1; cFolk.ag.vMeme = 2.0; cFolk.v = 9.0;
    cLife.x -= 7.0; cLife.z += 6.0; cLife.vMeme = 7.9;
    fDeer.x += 15.0; fDeer.y += 3.0; fDeer.z -= 11.0; fDeer.sp = 12.0;
    SimState.capture();
    SimState.snapshot(tk);
  }

  // Rollback to tick 10 and verify digest + live world entities
  ok(SimState.rollback(10) === true, 'SimState.rollback(10) must succeed within 64-tick ring buffer');
  ok(SimState.digest() === d10, 'SimState digest after rollback(10) must match tick-10 digest exactly');
  ok(cFolk.x === snap.fx && cFolk.z === snap.fz && cFolk.yaw === snap.fyaw && cFolk.ag.vMeme === snap.fvm, 'Rollback failed to restore settlement citizen pose & vMeme bit-for-bit');
  ok(cLife.x === snap.lx && cLife.z === snap.lz && cLife.vMeme === snap.lvm, 'Rollback failed to restore home-street citizen pose & vMeme bit-for-bit');
  ok(fDeer.x === snap.dx && fDeer.y === snap.dy && fDeer.z === snap.dz && fDeer.sp === snap.dsp, 'Rollback failed to restore fauna pose & speed bit-for-bit');
}

// ---- 4. Zero Movers.debt, worker parity & file size ceiling ----
{
  const debt = Movers.list();
  ok(MOVERS.length >= 29 && debt.length === 0, `Movers.debt must be 0 (got ${debt.length}: ${debt.map(m => m.id).join(', ')})`);
  ok(WK_KEEP.has('77_citizen.js') && WK_KEEP.has('79_bldg_civic.js'), 'build/worker.mjs WK_KEEP must include 77_citizen.js and 79_bldg_civic.js');
  for (const f of ['74_town.js', '74_town_spawn.js', '74_town_draw.js', '77_folk.js', '77_citizen.js', '78_drive.js', '78_drive_board.js', '79_bldg.js', '79_bldg_civic.js']) {
    const bytes = fs.statSync(path.join(SRC, f)).size;
    ok(bytes < 85 * 1024, `${f} exceeds 85 KB split ceiling (${(bytes / 1024).toFixed(1)} KB)`);
  }
}

if (bad.length) {
  console.error('citizen_v2.test FAILED:\n  ✗ ' + bad.join('\n  ✗ '));
  process.exit(1);
}
console.log('citizen_v2.test ok: unified Citizen determinism & Spiral Dynamics, multi-modal Sim.step (PLAN->COARSE->EXACT->PLAN), SimState capture/rollback fidelity, Movers.debt = 0');
