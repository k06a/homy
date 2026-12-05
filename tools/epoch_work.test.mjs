// 4D historical city growth (src/game/34_epoch.js, EPOCH_GW) and profession & workplace agency (src/game/77_folk_work.js):
//   node tools/epoch_work.test.mjs
import assert from 'node:assert';
import { load, fakeLand, town } from './city.mjs';

const Life = { T: 24 + 10.5, h: 10.5, time: () => '10:30', person: (R, role, sex) => ({ role, sex, x: 0, y: 70, z: 0, yaw: 0, gait: 0, inst: { hip: 11, legs: 0, arms: 0, slots: [[0], [0], ['#888888']] } }) };
const said = [];
const X = load(
  ['71_sim', '71_drop', '73_navi', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '77_folk_work', '79_mind', '79_caravan', '79_circus', '79_fair', '79_fest', '79_icevan', '79_post'],
  {
    Roads: { into: () => [], feetInto: () => [], ok: () => false, on: () => false },
    RD_CLS: [],
    StShare: { pre: null },
    Walk: { p: { x: 2000, y: 70, z: 2000 }, w: null },
    Life,
    LIFE_DOGS: ['Rex', 'Bim'],
    LIFE_FUR: [['#a0a0a0', '#808080']],
    TOWN_COL: { skin: ['#e8b89a'], hair: ['#4a3324'], car: ['#b8443c'] },
    sexed: (s, t) => t,
    Sit: { on: null },
    Evt: { list: [], on: {}, body() {} },
    Boom: { sink: (c, x, z, gy) => gy, recent: () => false },
    Wx: { storm: 0 },
    Fire: { list: [] },
    Side: { hand: () => 1 },
    Leash: { follow() {} },
    instColors() {},
    defSlots: () => [[0]],
    toast() {},
    Sfx: { play() {}, from() {}, tone() {} },
    Town: { cars: [], ready: () => true, loaded: () => false, it: () => null, pathOf: p => ({ x: [p[0]], z: [p[1]], n: 1 }) },
    FarmFolk: { busy: () => null, at: () => null },
    _turn: (a, b, s) => a + Math.max(-s, Math.min(s, ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI)),
    _ang: a => a,
    lifeOn: () => true,
  },
  'X.Folk = Folk; X.Sim = Sim; X.Mind = Mind; X.Post = Post; X.Fest = Fest; X.Circus = Circus; X.FOLK_DO = FOLK_DO;'
);
X.Settle.tree = () => {};
X.Circus && (X.Circus.towns = (T, s) => ({ list: [{ gx: s.gx + 1, gz: s.gz, x: s.x + 400, z: s.z + 150 }], off: 0 }));
const origSay = X.Mind.say.bind(X.Mind);
X.Mind.say = (c, k) => { said.push([c.ag && c.ag.i, k]); return origSay(c, k); };

const { Epoch, EPOCH_GW, Settle, Folk, FolkWork, Sim } = X;
assert.ok(EPOCH_GW >= 120, 'EPOCH_GW is gated at >= 120');

// ---- Part 1: 4D Historical City Growth (Epoch) ----
{
  // 1. Version gating: gw < EPOCH_GW leaves P.ep off; gw >= EPOCH_GW enables P.ep on towns and cities, never villages
  const Lold = fakeLand(X, true); Lold.opt.gw = 117; Lold.T.gw = 117;
  const sold = town(X, Lold, { style: 'euro', cu: 'fachwerk', kind: 2, layout: 'mixed', seed: 42 });
  const Pold = Settle.plan(Lold, sold);
  assert.ok(!Pold.ep, 'worlds below EPOCH_GW do not build P.ep');

  const Lvil = fakeLand(X, null); Lvil.opt.gw = EPOCH_GW; Lvil.T.gw = EPOCH_GW;
  const svil = town(X, Lvil, { style: 'rustic', cu: 'cotswold', kind: 0, layout: 'organic', seed: 19 });
  const Pvil = Settle.plan(Lvil, svil);
  assert.ok(!Pvil.ep && Pvil.bld.length >= 8, 'villages stay rural without P.ep and build cleanly');

  // 2. Step-budgeted Settle.planG execution & determinism across village, town, and city
  for (const spec of [
    { style: 'rustic', cu: 'cotswold', kind: 0, layout: 'organic', seed: 23, link: false },
    { style: 'euro', cu: 'paris', kind: 1, layout: 'radial', seed: 37, link: true },
    { style: 'modern', cu: 'downtown', kind: 2, layout: 'grid', seed: 53, link: true },
    { style: 'brick', cu: 'brownstone', kind: 2, layout: 'mixed', seed: 71, link: true },
  ]) {
    const mk = stepMode => {
      const L = fakeLand(X, spec.link || null); L.opt.gw = EPOCH_GW; L.T.gw = EPOCH_GW;
      const s = town(X, L, spec);
      let stages = [];
      if (stepMode) {
        while (!Settle.step(L, s, 0)) {
          assert.equal(s.plan, null, 'half-made plan stays hidden between steps');
          stages.push(s.pj.at);
        }
      } else Settle.plan(L, s);
      return { L, s, P: s.plan, stages };
    };
    const A = mk(false), B = mk(true);
    if (spec.kind > 0) {
      assert.ok(B.stages.includes('epoch'), `kind ${spec.kind} yields 'epoch' stage inside Settle.planG`);
      assert.ok(A.P.ep && B.P.ep, `kind ${spec.kind} has P.ep`);
      assert.deepEqual(Array.from(A.P.ep.V), Array.from(B.P.ep.V), 'Epoch.value is identical one-shot vs step-by-step');
      assert.deepEqual(Array.from(A.P.ep.E), Array.from(B.P.ep.E), 'Epoch.epochOf grid is identical one-shot vs step-by-step');
    }
    assert.deepEqual(Array.from(A.P.m), Array.from(B.P.m), `plan mask deterministic for ${spec.cu} kind ${spec.kind}`);
    assert.equal(A.P.bld.length, B.P.bld.length, `building count deterministic for ${spec.cu} kind ${spec.kind}`);

    // 3. Monotonic land-value gradient & 4D morphological rings on towns and cities
    if (spec.kind > 0) {
      const P = A.P, s = A.s, ep = Epoch.value(P, s);
      const pk0 = ep.peaks[0], cx = P.ox + pk0.x, cz = P.oz + pk0.z;
      let vCore = 0, nCore = 0, vMid = 0, nMid = 0, vOut = 0, nOut = 0;
      const epochsSeen = new Set();
      for (let a = 0; a < 24; a++) {
        const th = a / 24 * Math.PI * 2, ca = Math.cos(th), sa = Math.sin(th);
        vCore += Epoch.valueAt(P, cx + ca * 24, cz + sa * 24); nCore++;
        vMid += Epoch.valueAt(P, cx + ca * (s.R * .45), cz + sa * (s.R * .45)); nMid++;
        vOut += Epoch.valueAt(P, cx + ca * (s.R * .82), cz + sa * (s.R * .82)); nOut++;
        for (const f of [.05, .32, .55, .75, .88]) epochsSeen.add(Epoch.epochOf(P, cx + ca * (s.R * f), cz + sa * (s.R * f)));
      }
      assert.ok(vCore / nCore > vMid / nMid && vMid / nMid > vOut / nOut,
        `monotonic land-value gradient from civic core (${(vCore / nCore).toFixed(3)}) -> mid (${(vMid / nMid).toFixed(3)}) -> edge (${(vOut / nOut).toFixed(3)})`);
      assert.equal(Epoch.epochOf(P, cx, cz), 0, 'Founding Core around central civic peak is Epoch 0');
      assert.ok(epochsSeen.size >= (spec.kind === 2 ? 4 : 3), `morphological rings span multiple historical epochs (${[...epochsSeen].sort().join(',')})`);

      for (const zn of P.zones) {
        const b = Epoch.band(P, zn, zn.x, zn.z);
        assert.ok(b === 0 || b === 1 || b === 2, `valid building band ${b}`);
      }
      if (spec.kind === 2) {
        let nRed = 0;
        for (let k = 0; k < ep.red.length; k++) if (ep.red[k]) nRed++;
        assert.ok(nRed > 0 && nRed <= ep.M * ep.M * .3, `selective high-value city redevelopment (${nRed} cells)`);
      }
    }
  }
}

// ---- Part 2: Profession & Workplace Agency + Spiral Dynamics ----
{
  const L = fakeLand(X, true); L.opt.gw = EPOCH_GW; L.T.gw = EPOCH_GW;
  const s = town(X, L, { style: 'euro', cu: 'paris', kind: 2, layout: 'grid', seed: 101 });
  const P = Settle.plan(L, s);
  const pop = Folk.pop(P, s);
  Folk.nav(P);
  if (X.Fest) X.Fest.site(P);

  // 1. Determinism of census and daily schedules
  const L2 = fakeLand(X, true); L2.opt.gw = EPOCH_GW; L2.T.gw = EPOCH_GW;
  const s2 = town(X, L2, { style: 'euro', cu: 'paris', kind: 2, layout: 'grid', seed: 101 });
  const P2 = Settle.plan(L2, s2), pop2 = Folk.pop(P2, s2);
  Folk.nav(P2); if (X.Fest) X.Fest.site(P2);

  for (let i = 0; i < Math.min(40, pop.length); i++) {
    const d1 = Folk.day(P, pop[i], 1).V.map(v => `${v.tx}@${v.s.toFixed(3)}-${v.dep.toFixed(3)}`).join('|');
    const d2 = Folk.day(P2, pop2[i], 1).V.map(v => `${v.tx}@${v.s.toFixed(3)}-${v.dep.toFixed(3)}`).join('|');
    assert.equal(d1, d2, `deterministic schedule for resident ${i}`);
  }

  // 2. Workers commute to workplaces, move across active duty stations, stand on open ground, and take lunch/evening leisure breaks
  const workers = pop.filter(a => a.role === 'a' && Folk.works(a, 1));
  assert.ok(workers.length >= 25, `city has active workforce (${workers.length})`);

  let onDuty = 0, multiPost = 0, withBreak = 0, closedStuck = 0;
  Folk.budget = 1e9;
  for (const ag of workers.slice(0, 60)) {
    const dy = Folk.day(P, ag, 1);
    const jobVisits = dy.V.filter(v => v.job);
    assert.ok(jobVisits.length >= 1, `worker ${ag.name} (${ag.job.k}) has scheduled workplace shift`);
    if (dy.V.some(v => !v.job && !v.hm && !v.esc)) withBreak++;

    // Sample across shift hours to verify arrival at workplace, open walkable ground, and multi-station duty activity
    const v0 = jobVisits[0], hMid1 = v0.s + Math.min(.45, v0.d * .28), hMid2 = v0.s + Math.min(1.35, v0.d * .72);
    Life.h = hMid1; Life.T = 24 + hMid1;
    const st1 = Object.assign({}, Folk.state(P, ag, 1, hMid1));
    Life.h = hMid2; Life.T = 24 + hMid2;
    const st2 = Object.assign({}, Folk.state(P, ag, 1, hMid2));
    if (st1 && st1.x != null) {
      onDuty++;
      if (!st1.drv && !v0.p.sh && !Folk.open(P, st1.x, st1.z)) closedStuck++;
      if (v0.N && v0.N.length > 5 || (st2 && st2.x != null && Math.hypot(st2.x - st1.x, st2.z - st1.z) > .5)) multiPost++;
    }
  }
  assert.equal(closedStuck, 0, 'zero outdoor workers stuck on closed non-walkable cells');
  assert.ok(onDuty >= 40, `workers reliably commute and take up duty posts (${onDuty})`);
  assert.ok(multiPost >= 15, `workers actively rotate across workplace stations/rounds (${multiPost})`);
  assert.ok(withBreak >= 15, `workers take lunch and/or evening leisure breaks before returning home (${withBreak})`);

  // 3. Village farmers work multiple field strips + lunch break
  const Lv = fakeLand(X, null); Lv.opt.gw = EPOCH_GW; Lv.T.gw = EPOCH_GW;
  const sv = town(X, Lv, { style: 'rustic', cu: 'slavic', kind: 0, layout: 'linear', seed: 15 });
  const Pv = Settle.plan(Lv, sv), popV = Folk.pop(Pv, sv); Folk.nav(Pv);
  const farmer = popV.find(a => a.job && a.job.k === 'farm');
  if (farmer) {
    const fDay = Folk.day(Pv, farmer, 1);
    const fJobs = fDay.V.filter(v => v.job);
    assert.ok(fJobs.length >= 2, 'farmer has active morning & afternoon field shifts');
    for (const fj of fJobs) assert.ok(Folk.open(Pv, fj.p.x, fj.p.z), 'farmer field post is on open walkable ground');
  }

  // 4. Fix (79_fix.js) binds repair builders to real town craftsmen when town plan is ready
  const worksShop = P.shops.find(q => q.kind === 'works');
  if (worksShop) {
    const fakeBuilder = { sex: 'm', name: 'Anon' };
    FolkWork.bindFix({ id: 3, yd: { st: s, sh: worksShop } }, 0, fakeBuilder);
    assert.ok(fakeBuilder.ag && fakeBuilder.name === fakeBuilder.ag.full, 'Fix builder bound to real workshop craftsman');
  }

  // 5. Spiral Dynamics Workplace Integration: Stress (shelter vs brisk duty) & Calm (warm greetings & tending)
  const florist = pop.find(a => a.job && a.job.sh && (a.job.sh.kind === 'flowers' || a.job.sh.kind === 'cafe' || a.job.sh.kind === 'bakery')) || workers[0];
  const responder = pop.find(a => a.job && a.job.sh && (a.job.sh.kind === 'fire' || a.job.sh.kind === 'police' || a.job.sh.kind === 'hospital' || a.job.sh.kind === 'works'));
  assert.ok(florist && responder, 'found both non-emergency shopkeeper and emergency/repair responder');

  const cShop = Folk.body(florist, florist.job.sh.x + 4, florist.job.sh.z + 4, 1);
  const cResp = Folk.body(responder, responder.job.sh.x + 4, responder.job.sh.z + 4, 1);
  const stShop = { x: cShop.x, z: cShop.z, yaw: 0, move: 0, go: 0, v: { job: 1, tx: 'work', p: Folk.shopPl(florist.job.sh) } };
  const stResp = { x: cResp.x, z: cResp.z, yaw: 0, move: 0, go: 0, v: { job: 1, tx: 'work', p: Folk.shopPl(responder.job.sh) } };

  // Under high stress (explosion / storm): non-emergency worker seeks doorway shelter; Blue/Orange responder steps up briskly toward duty!
  const incident = { x: cResp.x + 20, z: cResp.z + 15 };
  for (let k = 0; k < 4; k++) {
    FolkWork.spiral(P, cShop, 0.25, { danger: true, ev: incident });
    Folk.place(cShop, stShop, s.y, 0.25);
    FolkWork.spiral(P, cResp, 0.25, { danger: true, ev: incident });
    Folk.place(cResp, stResp, s.y, 0.25);
  }
  assert.equal(florist.spiral.mode, 'shelter', 'non-emergency worker switches to shelter mode under high stress');
  assert.equal(cShop.run, 1, 'sheltering worker hurries toward shelter');
  assert.equal(cShop.inst.arms, 5, 'sheltering worker raises protective posture');
  const distBefore = Math.hypot(florist.job.sh.x + .5 - stShop.x, florist.job.sh.z + .5 - stShop.z);
  const distAfter = Math.hypot(florist.job.sh.x + .5 - cShop.x, florist.job.sh.z + .5 - cShop.z);
  assert.ok(distAfter < distBefore, `sheltering worker stepped closer to doorway (${distBefore.toFixed(2)} -> ${distAfter.toFixed(2)})`);

  assert.equal(responder.spiral.mode, 'duty', 'Blue/Orange emergency/repair worker switches to brisk duty mode under stress');
  assert.ok(responder.vMeme >= 4, `duty responder maintains order/duty vMeme (${responder.vMeme} >= 4)`);
  assert.equal(cResp.run, 1, 'duty responder steps up briskly');
  assert.equal(cResp.inst.arms, 1, 'duty responder holds active ready posture');

  // Calm recovery & elevation (Green/Yellow/Turquoise): warm greeting & tending plants/books
  florist.stress = 0; florist.calm = 0;
  Folk.pp = { x: stShop.x + 3, z: stShop.z + 2 };
  said.length = 0;
  for (let k = 0; k < 12; k++) {
    Life.T = 30 + k * 0.05;
    FolkWork.spiral(P, cShop, 0.4, { peaceful: true });
    Folk.place(cShop, stShop, s.y, 0.4);
  }
  assert.ok(florist.vMeme >= 6 && florist.spiral.mode === 'warm', `calm elevates shopkeeper to Green/Yellow (${florist.vMeme}, mode ${florist.spiral.mode})`);
  assert.equal(cShop.stroll, 1, 'calm worker adopts relaxed stroll demeanour');
  assert.equal(cShop.inst.arms, 3, 'calm shopkeeper waves warmly to nearby passerby');
  assert.ok(said.some(q => q[0] === florist.i && q[1] === 'hi'), 'calm shopkeeper greets passerby deterministically');
}

console.log('epoch_work: all 4D historical city growth and profession agency checks passed');
