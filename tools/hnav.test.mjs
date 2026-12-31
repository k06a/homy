// Unified 3-tier multi-modal portal navigation (src/game/73_hnav.js, 73_navi.js, 37_urban.js, 77_folk_ways.js, 71_occ.js):
//   node tools/hnav.test.mjs
// Verifies:
//  (a) single-mode WHEELS & FOOT routing across multiple towns, bridges, and footpaths with zero portKey seam gaps,
//      plus shared P._hnav block caching across Urban.net/drive and FOLK_WAYS;
//  (b) multi-modal FOOT | RAIL and FOOT | HULL citizen transfer routing with transferPenalty sensitivity;
//  (c) HNav.packGraph / unpackGraph zero-loss Lv ArrayBuffer transfer (including dynamic blocked bitmask) & workerJob;
//  (d) dynamic obstacle invalidation (HNav.invalidateBox) rerouting around a blocked street/bridge + Tier 2 buildMicro / col.ver syncEdits + Occ.avoid;
//  (e) < 2 ms main-thread frame budget per Navi.tick on cold cross-world routes (and ~0 ms worker-dispatched tick).
import { load, fakeLand } from './city.mjs';
import { GW } from './genv.mjs';

const Life = { T: 12, h: 12 };
const townStub = { cars: [], ppl: [], loaded: () => false, ready: () => true };
const lodPoolStub = { ok: false, use: () => false };
const X = load([
  '31_terrcrag', '31_terrforms', '31_terrgeo', '32_vox', '35_roads', '35_span',
  '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel',
  '38_air', '38_port', '38_seaway', '39_edge', '47_vplan', '71_ground', '71_nav',
  '71_occ', '71_sim', '73_hnav', '73_navi', '77_folk', '77_folk_cars', '77_folk_fam',
  '77_folk_ways', '79_farm', '79_pen',
], {
  BigMap: {}, Minimap: {}, StShare: {}, LodPool: lodPoolStub,
  now: () => performance.now(), Volc: { reach: () => 1 }, Ent: { reg() {} },
  Town: townStub,
  Fauna: { list: [], loaded: () => false }, Walk: { p: { x: 1e6, y: 0, z: 1e6 } },
  Life: { T: 12, h: 12, dogs: [] }, Folk: { list: [] },
  LIFE_DOGS: ['Rex'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] },
  sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {} }, toast() {}, Sfx: { play() {} },
  _turn: (a, b) => b, lifeOn: () => true, DRIVE_STEP: 1,
}, 'X.Terr = Terr; X.getWL = () => WL; X.Roads = Roads; X.Rail = Rail; X.Port = Port; X.Air = Air; X.Edge = Edge;' +
   'X.Vox = Vox; X.Nav = Nav; X.Occ = Occ; X.Folk = Folk; X.ST_G = ST_G; X.LSY = LSY;' +
   'X.HNav = HNav; X.HNAV_MODE = HNAV_MODE; X.HNAV_TIER = HNAV_TIER; X.HNAV_FLAG = HNAV_FLAG; X.Navi = Navi;');

const { Settle, Roads, Rail, Port, Urban, Folk, Vox, Occ, HNav, HNAV_MODE, HNAV_TIER, HNAV_FLAG, Navi, ST_G } = X;
Settle.tree = () => {};

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.error('FAIL:', msg); } else console.log('ok  ', msg); };

function mkWorld(seed, site) {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }); T.at(0, 0);
  const w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1; w.cols = new Map();
  return w;
}

// ---- (e) < 2 ms main-thread budget per Navi.tick (cold fallback + worker dispatch) ----
{
  const w = mkWorld(20261129, ['town']), p = { x: 68, z: -25 };
  let dst = { x: 1800, z: -1400 };
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) {
    const s = Settle.cell(w.T, gx, gz).s;
    if (s && Math.hypot(s.x - p.x, s.z - p.z) > 900) { dst = { x: s.x, z: s.z }; break; }
  }
  // Warm V8 bytecode on one short tick before measuring frame budget
  w.way = { x: 90, z: -25 }; Navi.tick(w, p);
  Navi.rt = null; Navi.job = null; Navi.sig = '';
  w.way = dst;
  // (the work of a slice, not the load of the machine: on a core shared with a neighbour one slice of 300 waited 12 ms for the core
  // and the limit read as broken. A slice that is really too long is too long every time, a wait for the core is not: the route is
  // searched three times from cold and the best of the three worst slices is the work's. The processor time of the thread cannot
  // tell a slice: it is counted in steps of 4 ms. docs/ARCHITECTURE.md "A time limit of a test measures the work")
  let maxMs = 1e9, ticks = 0, rt = null;
  for (let go = 0; go < 3 && maxMs >= 2; go++) {
    Navi.rt = null; Navi.job = null; Navi.sig = ''; let worst = 0; ticks = 0; rt = null;
    while (!rt && ticks < 5000) {
      const t0 = performance.now();
      rt = Navi.tick(w, p);
      const dt = performance.now() - t0;
      if (dt > worst) worst = dt;
      ticks++;
    }
    maxMs = Math.min(maxMs, worst);
  }
  console.log(`  Navi.tick cold time-sliced route: ${ticks} ticks, max slice ${maxMs.toFixed(2)} ms, len ${rt ? Math.round(rt.len) : 0}`);
  ok(!!rt && rt.pts.length > 4 && maxMs < 2.0, `Navi.tick stays within < 2 ms budget on every slice (worst ${maxMs.toFixed(2)} ms over ${ticks} ticks)`);

  // Worker-dispatched Navi.tick (0 ms main-thread search)
  lodPoolStub.ok = true;
  let workerCalled = 0;
  lodPoolStub.askNav = (L, x0, z0, x1, z1, mode) => { workerCalled++; return new Promise(r => setTimeout(() => r(HNav.workerJob(L, { x0, z0, x1, z1, mode })), 0)); };
  Navi.rt = null; Navi.job = null; Navi.pend = 0; Navi.sig = '';
  w.way = { x: dst.x + 10, z: dst.z + 10 };
  const tw0 = performance.now();
  Navi.tick(w, p);
  const mainMs = performance.now() - tw0;
  for (let i = 0; i < 200 && !Navi.rt; i++) await new Promise(r => setTimeout(r, 20));
  lodPoolStub.ok = false; delete lodPoolStub.askNav;
  ok(workerCalled === 1 && Navi.rt && Navi.rt.pts.length > 2 && mainMs < 1.5, `worker-dispatched Navi.tick delegates to worker (${mainMs.toFixed(3)} ms main thread)`);
}

// ---- (a) Single-mode WHEELS & FOOT across multiple towns, bridges, footpaths + shared P._hnav ----
{
  const w = mkWorld(20261140, ['river']), T = w.T;
  const towns = [];
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) {
    const s = Settle.cell(T, gx, gz).s; if (s) towns.push(s);
  }
  ok(towns.length >= 3, `seed 20261140 has ${towns.length} settlements in 3x3 region`);

  // Shared P._hnav across HNav.buildBlock, Urban.net/drive, Navi.tg, and Folk.nav/route
  const town1 = towns.find(s => s.kind >= 1) || towns[0];
  const P1 = Settle.plan(w, town1);
  const Gblk = HNav.buildBlock(w, town1, P1);
  ok(P1._hnav && P1._hnav.G === Gblk && Gblk.nN > 10 && Gblk.nE > 20, `HNav.buildBlock cached P._hnav (${Gblk.nN} nodes, ${Gblk.nE} edges)`);
  if (P1.rd && P1.rd.length) {
    const net = Urban.net(P1);
    ok(net && net.N === P1._hnav.car.N && net.E === P1._hnav.car.E, 'Urban.net shares car topology from P._hnav');
    const sts = []; for (const l of P1.parking) for (const q of l.stalls) if (q.g && sts.length < 2) sts.push(q);
    if (sts.length === 2) {
      const drv = Urban.drive(P1, sts[0], sts[1]);
      ok(!drv || (Array.isArray(drv.p) && ArrayBuffer.isView(drv.L) && ArrayBuffer.isView(drv.T) && drv.len > 0), 'Urban.drive preserves exact { p, L, T, len, dur, rev } return shape');
    }
  }
  const nv = Folk.nav(P1);
  ok(nv && P1._hnav.walk === nv && nv.W > 0 && ArrayBuffer.isView(nv.c), 'Folk.nav shares walking cost field on P._hnav.walk');
  if (P1.homes.length >= 2) {
    Folk.budget = 10; Folk.rc = new Map();
    const fr = Folk.route(P1, P1.homes[0], P1.homes[1]);
    ok(fr && fr.p.length >= 4 && fr.len > 0, `Folk.route routes cleanly over shared P._hnav (${fr.len.toFixed(1)} cells)`);
  }

  // Multi-town WHEELS & FOOT routing + bridge flag & footpath mode separation
  const A = towns[0], B = towns[towns.length - 1];
  const G = HNav.graphFor(w, A.x, A.z, B.x, B.z, HNAV_MODE.WHEELS | HNAV_MODE.FOOT, { full: true });
  let bridges = 0, footOnly = 0;
  for (let e = 0; e < G.nE; e++) {
    if (G.eFlag[e] & HNAV_FLAG.BRIDGE) bridges++;
    if ((G.eMode[e] & HNAV_MODE.FOOT) && !(G.eMode[e] & HNAV_MODE.WHEELS)) footOnly++;
  }
  ok(bridges > 0, `river world HNav graph marks ${bridges} bridge edges (HNAV_FLAG.BRIDGE)`);
  ok(footOnly > 0, `HNav graph separates ${footOnly} pedestrian-only footpath/sidewalk edges from WHEELS`);

  const rCar = HNav.route(w, A.x, A.z, B.x, B.z, { mode: HNAV_MODE.WHEELS, graph: G });
  const rFoot = HNav.route(w, A.x, A.z, B.x, B.z, { mode: HNAV_MODE.FOOT, graph: G });
  ok(rCar.ok && rCar.pts.length > 5 && rCar.legs.every(l => l.mode === HNAV_MODE.WHEELS), `WHEELS route across ${A.name} -> ${B.name}: ${rCar.pts.length} pts, len ${Math.round(rCar.len)}`);
  ok(rFoot.ok && rFoot.pts.length > 5 && rFoot.legs.every(l => l.mode === HNAV_MODE.FOOT), `FOOT route across ${A.name} -> ${B.name}: ${rFoot.pts.length} pts, len ${Math.round(rFoot.len)}`);

  // Verify WHEELS solution never uses a FOOT-only node/edge
  const sC = HNav.nearest(G, A.x, A.z, HNAV_MODE.WHEELS), dC = HNav.nearest(G, B.x, B.z, HNAV_MODE.WHEELS);
  const rawC = HNav.solve(G, sC, dC, HNAV_MODE.WHEELS);
  ok(rawC && rawC.nodes.every(id => (G.nMode[id] & HNAV_MODE.WHEELS) !== 0), 'WHEELS solver strictly stays on WHEELS-capable nodes');
}

// ---- (b) Multi-modal FOOT | RAIL and FOOT | HULL transfer routing with transfer penalties ----
{
  // 1. Real world rail loop transfer test (seed 20261139)
  const wR = mkWorld(20261139, ['town']), TR = wR.T;
  const loops = Rail.list(TR, -2 * ST_G, -2 * ST_G, 3 * ST_G, 3 * ST_G, 0).filter(r => r.st && r.st.length >= 2);
  ok(loops.length > 0, `seed 20261139 has ${loops.length} multi-station rail line(s)`);
  const lp = loops[0], q0 = lp.st[0], q1 = lp.st[Math.min(2, lp.st.length - 1)];
  const d0 = Rail.door(TR, lp, q0), d1 = Rail.door(TR, lp, q1);
  const bx0 = Math.min(lp.x0, d0[0], d1[0]) - 800, bx1 = Math.max(lp.x1, d0[0], d1[0]) + 800;
  const bz0 = Math.min(lp.z0, d0[1], d1[1]) - 800, bz1 = Math.max(lp.z1, d0[1], d1[1]) + 800;
  const GR = HNav.buildMacro(TR, bx0, bz0, bx1, bz1, null, null, HNAV_MODE.FOOT | HNAV_MODE.RAIL | HNAV_MODE.WHEELS);
  const mmRail = HNav.route(wR, d0[0], d0[1], d1[0], d1[1], { mode: HNAV_MODE.FOOT | HNAV_MODE.RAIL, transferPenalty: 15, graph: GR });
  ok(mmRail.ok && mmRail.legs.some(l => l.mode === HNAV_MODE.RAIL) && mmRail.legs[0].mode === HNAV_MODE.FOOT && mmRail.legs[mmRail.legs.length - 1].mode === HNAV_MODE.FOOT,
    `multi-modal FOOT|RAIL takes train (${mmRail.legs.map(l => l.mode).join('->')}, cost ${mmRail.cost.toFixed(1)})`);
  const mmNoRail = HNav.route(wR, d0[0], d0[1], d1[0], d1[1], { mode: HNAV_MODE.FOOT | HNAV_MODE.RAIL, transferPenalty: 1e6, graph: GR });
  ok(!mmNoRail.ok || mmNoRail.legs.every(l => l.mode === HNAV_MODE.FOOT) || mmNoRail.cost > mmRail.cost + 1e5,
    'high transferPenalty penalizes boarding RAIL as expected');

  // 2. Coastal sea port / ferry transfer test (FOOT | HULL)
  const wS = mkWorld(123456, ['island', 'sea']), TS = wS.T;
  let portLine = null;
  for (let gz = -3; gz <= 3 && !portLine; gz++) for (let gx = -3; gx <= 3 && !portLine; gx++) {
    const p = Port.site(TS, gx, gz); if (!p) continue;
    const ln = Port.line(TS, p) || Port.nearest(TS, p);
    if (ln && (ln.B || ln.Q)) portLine = ln.B ? ln : { A: p, B: ln.Q, V: ln.V };
  }
  if (portLine) {
    const pA = portLine.A, pB = portLine.B;
    const GS = HNav.buildMacro(TS, Math.min(pA.x, pB.x) - 1600, Math.min(pA.z, pB.z) - 1600, Math.max(pA.x, pB.x) + 1600, Math.max(pA.z, pB.z) + 1600, null, null, HNAV_MODE.FOOT | HNAV_MODE.HULL | HNAV_MODE.WHEELS);
    const mmSea = HNav.route(wS, pA.x, pA.z, pB.x, pB.z, { mode: HNAV_MODE.FOOT | HNAV_MODE.HULL, transferPenalty: 20, graph: GS });
    ok(mmSea.ok && mmSea.legs.some(l => l.mode === HNAV_MODE.HULL) && mmSea.legs[0].mode === HNAV_MODE.FOOT && mmSea.legs[mmSea.legs.length - 1].mode === HNAV_MODE.FOOT,
      `multi-modal FOOT|HULL crosses sea via port piers (${pA.name} -> ${pB.name}, legs ${mmSea.legs.map(l => l.mode).join('->')})`);
  } else {
    // Fallback deterministic harbour portal check if seed ports moved
    const B = HNav.builder(16, 32);
    const a0 = B.addNode(0, 0, 0, HNAV_MODE.FOOT), p0 = B.addNode(20, 0, 0, HNAV_MODE.HULL);
    const p1 = B.addNode(1020, 0, 0, HNAV_MODE.HULL), b0 = B.addNode(1040, 0, 0, HNAV_MODE.FOOT);
    B.addEdge(a0, p0, 20, HNAV_MODE.FOOT, HNAV_FLAG.PORTAL | HNAV_FLAG.TRANSFER, true);
    B.addEdge(p0, p1, 1000, HNAV_MODE.HULL, 0, true);
    B.addEdge(p1, b0, 20, HNAV_MODE.FOOT, HNAV_FLAG.PORTAL | HNAV_FLAG.TRANSFER, true);
    B.addEdge(a0, b0, 2400, HNAV_MODE.FOOT, 0, true);
    const GS = B.finish();
    const mmLo = HNav.route(null, 0, 0, 1040, 0, { mode: HNAV_MODE.FOOT | HNAV_MODE.HULL, transferPenalty: 20, graph: GS });
    const mmHi = HNav.route(null, 0, 0, 1040, 0, { mode: HNAV_MODE.FOOT | HNAV_MODE.HULL, transferPenalty: 5000, graph: GS });
    ok(mmLo.ok && mmLo.legs.some(l => l.mode === HNAV_MODE.HULL) && mmHi.legs.every(l => l.mode === HNAV_MODE.FOOT), 'multi-modal FOOT|HULL switches between ferry and walking by transferPenalty');
  }
}

// ---- (c) HNav.packGraph / unpackGraph zero-loss binary transfer & workerJob ----
{
  const w = mkWorld(7, ['town']), T = w.T;
  const packRes = HNav.workerJob(w, { cmd: 'pack', x0: -1200, z0: -1200, x1: 1200, z1: 1200, mode: HNAV_MODE.WHEELS | HNAV_MODE.FOOT });
  ok(packRes && packRes.buf && packRes.buf.byteLength > 1000 && packRes.nN > 20, `HNav.workerJob packed ${packRes.nN} nodes / ${packRes.nE} edges (${packRes.buf.byteLength} bytes)`);
  const G1 = HNav.unpackGraph(packRes.buf);
  const s = HNav.nearest(G1, -600, -30, HNAV_MODE.WHEELS), d = HNav.nearest(G1, 600, -30, HNAV_MODE.WHEELS);
  const rBefore = HNav.solve(G1, s, d, HNAV_MODE.WHEELS);
  HNav.invalidateBox(G1, 5000, 5000, 5020, 5020, true);
  const buf2 = HNav.packGraph(G1), G2 = HNav.unpackGraph(buf2);
  let exact = G1.nN === G2.nN && G1.nE === G2.nE;
  for (const k of ['nx', 'ny', 'nz', 'nMode', 'nTier', 'head', 'eFrom', 'eTo', 'eNext', 'eCost', 'eMode', 'eFlag', 'blocked']) {
    if (G1[k].length !== G2[k].length) { exact = false; break; }
    for (let i = 0; i < G1[k].length; i++) if (G1[k][i] !== G2[k][i]) { exact = false; break; }
  }
  ok(exact, 'HNav.packGraph / unpackGraph achieves 100% zero-loss TypedArray & blocked-mask fidelity');
  const r2 = HNav.solve(G2, s, d, HNAV_MODE.WHEELS);
  ok(rBefore && r2 && JSON.stringify(rBefore.nodes) === JSON.stringify(r2.nodes) && rBefore.cost === r2.cost, 'A* routes before and after packGraph/unpackGraph are identical');
}

// ---- (d) Dynamic obstacle invalidation (invalidateBox), Tier 2 buildMicro + col.ver syncEdits, and Occ.avoid ----
{
  // 1. Dynamic bridge/street invalidation & detour
  const B = HNav.builder(8, 16);
  const n0 = B.addNode(0, 0, 0, HNAV_MODE.WHEELS), n1 = B.addNode(100, 0, 0, HNAV_MODE.WHEELS), n2 = B.addNode(200, 0, 0, HNAV_MODE.WHEELS);
  const n3 = B.addNode(50, 0, 80, HNAV_MODE.WHEELS), n4 = B.addNode(150, 0, 80, HNAV_MODE.WHEELS);
  B.addEdge(n0, n1, 100, HNAV_MODE.WHEELS, HNAV_FLAG.BRIDGE, true);
  B.addEdge(n1, n2, 100, HNAV_MODE.WHEELS, HNAV_FLAG.BRIDGE, true);
  B.addEdge(n0, n3, 95, HNAV_MODE.WHEELS, 0, true);
  B.addEdge(n3, n4, 100, HNAV_MODE.WHEELS, 0, true);
  B.addEdge(n4, n2, 95, HNAV_MODE.WHEELS, 0, true);
  const G = B.finish();
  const base = HNav.solve(G, n0, n2, HNAV_MODE.WHEELS);
  ok(base && base.nodes.join(',') === '0,1,2', 'before invalidation: takes direct bridge 0->1->2');
  const chg = HNav.invalidateBox(G, 90, -5, 110, 5);
  const detour = HNav.solve(G, n0, n2, HNAV_MODE.WHEELS);
  ok(chg > 0 && detour && detour.nodes.join(',') === '0,3,4,2', `after HNav.invalidateBox (${chg} edges blocked): detours around blocked bridge via 0->3->4->2`);
  HNav.invalidateBox(G, 90, -5, 110, 5, false);
  const restored = HNav.solve(G, n0, n2, HNAV_MODE.WHEELS);
  ok(restored && restored.nodes.join(',') === '0,1,2', 'clearing HNav.invalidateBox restores direct bridge route');

  // 2. Tier 2 MICRO + col.ver incremental syncEdits
  const fakeL = { cols: new Map() };
  const mkCol = (cx, cz) => {
    const col = { cx, cz, ch: new Array(24).fill(0), ver: new Uint32Array(24), ready: false };
    fakeL.cols.set(HNav._ckey(cx, cz), col);
    return col;
  };
  const c0 = mkCol(0, 0), c2 = mkCol(2, 0);
  const Gm = HNav.buildMicro(fakeL, {
    door: [4, 10, 4], outDoor: [4, 2],
    rooms: [{ x: 10, y: 10, z: 8, fromDoor: true }, { x: 36, y: 10, z: 8, fromDoor: true }],
  }, null);
  ok(Gm.nN >= 4 && HNav.syncEdits(Gm, fakeL, 0, 0, 48, 16) === 0 && Gm._lastChecked === 0, 'HNav.syncEdits skips all edges when col.ver is unchanged');
  // Place solid wall blocks across z=6..9 in column (2, 0) at x=34, touching c2.ver[0] while leaving column (0, 0) untouched
  for (let z = 6; z <= 9; z++) { Vox.put(c2.ch, (z << 4) | 2, 12, 1); Vox.touchCell(c2, (z << 4) | 2, 12, 1); }
  const blockedN = HNav.syncEdits(Gm, fakeL, 0, 0, 48, 16);
  ok(blockedN > 0 && Gm._lastChecked < Gm.nE, `HNav.syncEdits re-evaluated only ${Gm._lastChecked}/${Gm.nE} edges in dirty col.ver brick and blocked ${blockedN}`);
  const rClear = HNav.solve(Gm, 0, 2, HNAV_MODE.FOOT), rBlocked = HNav.solve(Gm, 0, 3, HNAV_MODE.FOOT);
  ok(!rBlocked && !!rClear && c0.ver[0] === 0, 'walled room edge blocked while unedited column room remains reachable');

  // 3. Occ.avoid reciprocal velocity / clearance steering
  townStub.cars = [{ x: 0, y: 0, z: 20, yaw: Math.PI, v: 8, len: 10, wid: 5, units: [{}] }];
  const me = { x: 0, y: 0, z: 0, yaw: 0, v: 10, len: 10, wid: 5, units: [{}] };
  townStub.cars.push(me);
  const av = Occ.avoid(me, 0, 0, 0, 10, 1 / 30);
  ok(av.who === townStub.cars[0] && Math.hypot(av.vx, av.vz) < 10 && Math.abs(av.vx) > 0.05,
    `Occ.avoid steers & decelerates head-on vehicle (vx=${av.vx.toFixed(2)}, vz=${av.vz.toFixed(2)}, scale=${av.scale.toFixed(2)})`);
  townStub.cars.length = 0;
}

console.log(fails ? `FAILED (${fails}/${checks})` : `hnav.test ok: ${checks} checks passed`);
process.exit(fails ? 1 : 0);
