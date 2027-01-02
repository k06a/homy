// Saved trailers on hitches and main-thread region waits (74_town.js, 78_hitch.js, 79_bloom.js, 38_air*.js, 77_plane.js):
//   node tools/revive.test.mjs
// Checks in a Node vm (no browser):
//  1. Town.build builds every kind of TOWN_KINDS and every trailer of TOWN_VEH (caravan, camper, trailer_boat, trailer_horse)
//     without seats: c.empty is set, slot 0 (body or galvanized frame) is kept, and the stripe follows deterministically from seed;
//  2. Ent('cars') save -> cols -> rows -> load -> Town.update with loaded columns (Occ.ready true) revives street cars towing
//     caravan, camper and an empty trailer_boat (inst.on = 1), and a street car_tow with a lifted car: 2 units (no duplicate from seed,
//     not shoved off the hitch by Occ), and unhitched trailers stay unhitched on reload while crane-hooked cars emit no self-hitch row;
//  2c. with workers the saved vehicles wait for their models (Town.back): nothing is drawn on the page, what has not come yet is in the save as it
//     was, each rig comes whole, the same vehicles as without workers; the car of the player comes at once; a worker that is silent is not waited for
//     for ever; nobody new takes the place of one on its way;
//     A car park fills the same way (Garage.cars): the same cars as without workers, none drawn in a frame, no more than it holds;
//  3. Bloom.update waits for w.readyAt before calling T.lairs0 (no multi-second main-thread Settle/Roads build);
//  4. Plane.scan, Air.near, Air.at and Air.dat ask Facts('air') instead of running Air.site / Air.dsite on the page when workers live,
//     and Air.places -> Air.take hydrates both airport and seaplane dock descriptors (including settlement kind sk for Air.type).
import { game } from './gen/load.mjs';

const W = await game();
const { G } = W;
const { Town, Hitch, Drive, Ent, Occ, Spawn, Slip, SLIP, Bloom, Plane, Air, Facts, LodPool, Walk, Life, Wx, Fauna, Night } = G;

const bad = [], say = s => { bad.push(s); console.log('✗ ' + s); };
const ok = (c, m) => { if (!c) say(m); else console.log('✓ ' + m); };

// Real seed 10116552 terrain from the error report; mockW overrides ground at (0, 0) to a flat loaded street
const WT = new W.Terr(10116552, 120, 124, { site: ['town', 'lake', 'mount', 'forest'], biome: 'autumn', gw: 123 });
const Y = 64, pal = [[0, '#000000'], [G.MAT.stone, '#888888']], pm = new Uint8Array([0, G.MAT.stone]), transp = new Uint8Array([0, 0]);
const cols = new Map(); for (let cz = -20; cz <= 20; cz++) for (let cx = -20; cx <= 20; cx++) cols.set(G.ckey(cx, cz), { ready: 1, mod: 0 });
const mockT = Object.assign(Object.create(WT), {
  wl: 50, pop: 1, rdx0: -500, rdx1: 500, q: 0, link: null,
  at(_x, _z) { this.wl = 50; return Y; },
  natC() { return Y; },
  road: () => 1,
  deck: () => 0,
  built: () => false,
  crop: () => 0,
  isles: () => [],
  lifts: () => [],
});
const mockW = {
  seed: 10116552, inf: 1, pid: 1, opt: { people: 0, wild: 1 }, cols, pal, pm, transp, shp: null, insts: [],
  readyAt: () => false,
  get: (_x, y, _z) => (y < Y ? 1 : 0),
  solid: (_x, y, _z) => y < Y,
  occAt: () => 0,
  T: mockT,
};
Walk.w = mockW;
Walk.p = { x: 0, y: Y, z: -13.5, vy: 0, yaw: 0, pitch: 0, fly: false };
Walk.ride = null;
Fauna.w = mockW;
Fauna.loaded = () => true;
Town.reset(mockW);
Hitch.reset();
Occ.reset();

// ---- 1. Building seatless trailers & keeping base slot 0 intact ----
{
  for (const id of ['caravan', 'camper', 'trailer_boat', 'trailer_horse']) {
    const def0 = G.Lib.byId[id].meta.slots[0][1];
    let c = null, err = null;
    try { c = Town.build(id, 10, -13.5, 0, { seed: 424242, solo: true }); } catch (e) { err = e; }
    ok(!err && c, `Town.build('${id}') succeeds without seats` + (err ? ': ' + err.message : ''));
    if (c) {
      ok(c.empty === true, `${id}: c.empty is true`);
      ok(c.inst.slots[0][0] === def0, `${id}: base slot 0 kept (${c.inst.slots[0][0]} === ${def0})`);
      if (c.veh.tr) {
        const si = id === 'trailer_boat' ? SLIP.sl + 1 : 1;
        const c2 = Town.build(id, 10, -13.5, 0, { seed: 424242 });
        ok(c2 && c.inst.slots[si][0] === c2.inst.slots[si][0], `${id}: stripe slot ${si} is deterministic from seed (${c.inst.slots[si][0]})`);
      }
    }
  }
}

// Helper: full Ent('cars') round-trip -> Town.pend revival on loaded columns
const roundTrip = () => {
  const K = Ent.kinds.cars, saved = K.save(mockW), packed = Ent.cols(saved, K.q), rows = Ent.rows(packed);
  Town.cars.length = 0; Hitch.reset(); Occ.reset(); Walk.ride = null;
  K.load(rows);
  Town.carT = 1e9; Town.rdN = 1e9; Town.lotT = 1e9; Town.routeT = 1e9;
  Town.update(0, Walk.p);
  return { saved, rows };
};

// ---- 2a. Street cars with caravan, camper, and empty trailer_boat survive save -> revive ----
{
  const mkStreet = (kind, seed, x = 20) => {
    const R = G.RNG(seed); R.chance(.5); R.chance(.5); R(); R();
    return Town.build(kind, x, -13.5, Math.PI / 2, { R, seed });
  };
  const found = {};
  for (let s = 1; s < 4000 && Object.keys(found).length < 3; s++) {
    let c = null;
    try { c = mkStreet(s & 1 ? 'car_xl' : 'car_pickup', s * 7919, 0); } catch { continue; }
    const u = c && c.units[1];
    if (u && u.hk && !found[u.id]) found[u.id] = { seed: s * 7919, kind: c.kind };
  }
  ok(found.caravan && found.camper && found.trailer_boat, 'street seeds found for caravan, camper, trailer_boat: ' + Object.keys(found).join(','));

  for (const [tid, info] of Object.entries(found)) {
    Town.cars.length = 0; Hitch.reset(); Occ.reset();
    const a = mkStreet(info.kind, info.seed, 20);
    a.y = Y; for (const u of a.units) u.y = Y;
    Spawn.place(a, 'must');
    const t0 = a.units[1], si = tid === 'trailer_boat' ? SLIP.sl + 1 : 1, stripe0 = t0.inst.slots[si][0];
    if (tid === 'trailer_boat') Slip.empty(t0, 1);
    let err = null;
    try { roundTrip(); } catch (e) { err = e; }
    ok(!err, `save -> revive of ${info.kind} towing ${tid} does not throw` + (err ? ': ' + err.message : ''));
    const a1 = Town.cars.find(c => c.seed === (info.seed >>> 0));
    const t1 = a1 && a1.units[1];
    ok(a1 && a1.units.length === 2 && Town.cars.length === 1, `${tid}: revived rig has 2 units (got ${a1 && a1.units.length}) and 1 street entry (got ${Town.cars.length})`);
    ok(t1 && t1.id === tid && t1.hk && t1.hk.k === 'ball', `${tid}: trailer relinked on ball hitch`);
    if (t1 && t1.hk) {
      const P = [a1.x + Math.sin(a1.yaw) * Hitch.spot(a1), a1.z + Math.cos(a1.yaw) * Hitch.spot(a1)];
      const Q = [t1.x + Math.sin(t1.yaw) * t1.hk.hb, t1.z + Math.cos(t1.yaw) * t1.hk.hb];
      ok(Math.hypot(P[0] - Q[0], P[1] - Q[1]) < .35, `${tid}: coupling stays on ball (gap ${Math.hypot(P[0] - Q[0], P[1] - Q[1]).toFixed(3)})`);
      ok(t1.inst.slots[si][0] === stripe0, `${tid}: stripe colour preserved (${t1.inst.slots[si][0]} === ${stripe0})`);
      if (tid === 'trailer_boat') ok(t1.inst.on === 1, 'trailer_boat: launched state (inst.on = 1) preserved');
    }
  }
}

// ---- 2b. Street car_tow with lifted car survives save -> revive on loaded columns without duplicating ----
{
  const mkStreet = (kind, seed, x = 30) => {
    const R = G.RNG(seed); R.chance(.5); R.chance(.5); R(); R();
    return Town.build(kind, x, -13.5, Math.PI / 2, { R, seed });
  };
  let towSeed = 0;
  for (let s = 1; s < 500; s++) {
    const c = mkStreet('car_tow', s * 7919, 0);
    if (c && c.units.length === 2 && c.units[1].hk) { towSeed = s * 7919; break; }
  }
  Town.cars.length = 0; Hitch.reset(); Occ.reset();
  const a = mkStreet('car_tow', towSeed, 30);
  a.y = Y; for (const u of a.units) u.y = Y;
  Spawn.place(a, 'must');
  const bSeed = a.units[1].seed >>> 0;
  let err = null;
  try { roundTrip(); } catch (e) { err = e; }
  const a1 = Town.cars.find(c => c.seed === (towSeed >>> 0)), b1 = a1 && a1.units[1];
  ok(!err && a1 && a1.units.length === 2 && Town.cars.length === 1, `car_tow: revived with 2 units (got ${a1 && a1.units.length}) and 1 street entry (got ${Town.cars.length})`);
  if (a1 && b1) {
    const C = Hitch.cradle(a1), g = G.Kin.geo(b1), ax = b1.hk.rv ? g.ar : g.af;
    const P = [b1.x + Math.sin(b1.yaw) * ax, b1.z + Math.cos(b1.yaw) * ax];
    ok(b1.seed >>> 0 === bSeed && Math.hypot(P[0] - C[0], P[1] - C[1]) < .6, `car_tow: lifted car stays on cradle (gap ${Math.hypot(P[0] - C[0], P[1] - C[1]).toFixed(3)})`);
    const extra = Town.build('car', 60, -13.5, 0, { seed: 99, solo: true });
    ok(!Hitch.join(a1, extra, 'lift', false, 1) && a1.units.length === 2, 'Hitch.join refuses a second hitched unit on the same vehicle');
  }

  // Unhitched before save: car_tow stays solo after reload, and an unhitched street caravan stands parked in Town.cars
  Town.cars.length = 0; Hitch.reset(); Occ.reset();
  const cxl = Object.values(
    (() => { for (let s = 1; s < 4000; s++) { const c = mkStreet('car_xl', s * 7919, -20); if (c && c.units[1] && c.units[1].id === 'caravan') return { c }; } return {}; })()
  )[0];
  cxl.y = Y; for (const u of cxl.units) u.y = Y;
  Spawn.place(cxl, 'must');
  const tr = cxl.units[1]; tr.x = -55; tr.z = -13.5;
  Hitch.part(cxl, tr);
  let err2 = null;
  try { roundTrip(); } catch (e) { err2 = e; }
  const cxl1 = Town.cars.find(c => c.seed === (cxl.seed >>> 0));
  const tr1 = Town.cars.find(c => c.id === 'caravan');
  ok(!err2 && cxl1 && cxl1.units.length === 1 && tr1 && tr1.units.length === 1, 'unhitched street caravan stays unhitched and towing car does not regrow a duplicate');

  // Crane-hooked vehicle (v.hk = crane on v itself) does not emit a self-referencing Hitch.row
  Town.cars.length = 0; Hitch.reset(); Occ.reset();
  const crane = Drive.own('car_crane', null, 0, Y, -13.5, 0, 1);
  const lifted = Town.build('car', 8, -13.5, 0, { seed: 12345, solo: true }); lifted.y = Y; Spawn.place(lifted, 'must');
  lifted.mode = 'hook'; lifted.hk = crane;
  const rows = Ent.kinds.cars.save(mockW);
  ok(!rows.some(r => r.tw), 'crane-hooked car emits no bogus Hitch.row (rows: ' + rows.length + ')');
}

// ---- 2c. The saved vehicles wait for their models ----
{
  const { Bake, Cars, Garage } = G, ask0 = Bake.ask, mk0 = Bake.kinds.car, K = Ent.kinds.cars, kinds = ['car', 'car_mini', 'car_van', 'car_xl', 'car_pickup', 'car_tow', 'car', 'car_mini'];
  const park = () => { Town.cars.length = 0; Hitch.reset(); Occ.reset(); Walk.ride = null; };
  const make = (k, seed, x) => { const R = G.RNG(seed); R.chance(.5); R.chance(.5); R(); R(); return Town.build(k, x, -13.5, Math.PI / 2, { R, seed }); };
  park(); kinds.forEach((k, i) => { let n = i + 3; while (/tow|xl/.test(k) && make(k, n * 7919, 0).units.length < 2) n++;   // (two of them tow something)
    const c = make(k, n * 7919, -140 + i * 42); for (const u of c.units) u.y = Y; Spawn.place(c, 'must'); });
  const packed = Ent.cols(K.save(mockW), K.q), rows = () => Ent.rows(structuredClone(packed)), look = () => Town.cars.map(c => c.seed + ':' + c.units.map(u => u.id + '~' + (u.it.vn ?? '')).join('+') + '@' + Math.round(c.x) + ',' + Math.round(c.z)).sort().join(' ');
  let drawn = 0, inFrame = 0, jobs = []; Bake.kinds.car = k => { if (inFrame) drawn++; return mk0(k); };
  const frame = () => { inFrame = 1; Town.carT = Town.rdN = Town.lotT = Town.routeT = 1e9; Town.update(0, Walk.p); inFrame = 0; }, cold = () => { Cars.m.clear(); Cars.A.clear(); Bake.held.clear(); Bake.jobs.clear(); jobs = []; drawn = 0; };
  // without workers
  park(); cold(); K.load(rows()); let f0 = 0; while (Town.pend && f0++ < 50) frame(); const want = look(), nRows = rows().length;
  ok(!Town.pend && drawn > 5 && nRows > kinds.length, `without workers ${nRows} rows are back after ${f0} frames (${drawn} models drawn here)`);
  // with workers: each answers when it is told to
  Bake.ask = (k, key, done) => { if (k !== 'car') return 0; jobs.push({ key, done }); Bake.jobs.set(key, 1); return jobs.length; };
  const answer = () => { const J = jobs.shift(); Bake.jobs.delete(J.key); J.done(Bake.make('car', J.key)); };
  park(); cold(); K.load(rows()); frame();
  ok(Town.cars.length === 0 && drawn === 0 && jobs.length >= 6, `the first frame draws nothing (${drawn}) and asks for the models of all at once (${jobs.length} of ${kinds.length} vehicles)`);
  ok(Town.hold === true, 'nobody new comes while they are on their way');
  let f = 0, cut = 0, part = 0, sv = () => Ent.rows(Ent.cols(K.save(mockW), K.q)), key = L => L.map(r => r.seed + ':' + r.kind + (r.tw ? '<' + L[r.tw - 1].seed : '')).sort().join(' '), all = key(rows());
  while (Town.pend && f++ < 200) { if (jobs.length) answer(); Bake.held.clear(); frame(); if (Town.pend && Town.cars.length) part++; if (key(sv()) !== all) cut++; for (const c of Town.cars) if (/tow|xl/.test(c.kind) && c.units.some(u => !u)) cut++; }
  ok(!Town.pend && drawn === 0 && part > 2, `they come as their models do (${f} frames, ${part} with some of them there), ${drawn} drawn in a frame`);
  ok(!cut, `a save on the way holds every vehicle and who tows whom (${cut} times not)`);
  ok(look() === want, 'the same vehicles as without workers' + (look() === want ? '' : ': ' + look() + ' / ' + want)); ok(Town.hold === false, 'others may come again');
  // a silent worker
  park(); cold(); K.load(rows()); frame(); Town.pendT -= 9000; frame(); ok(!Town.pend && look() === want, 'after some seconds they come without the workers');
  // the player's own
  park(); cold(); const L = rows(), at = L.findIndex(r => r.kind === 'car_van'); L[at].you = 1; K.load(L); frame(); ok(Walk.ride && Walk.ride.car.seed === L[at].seed && Town.pend && Town.pend.length === nRows - L.filter((r, i) => i === at || r.tw === at + 1).length, 'the car of the player is there in the first frame, the rest wait'); Walk.ride = null;
  // a car park (40 cars at most)
  { const stalls = []; for (let i = 0; i < 90; i++) stalls.push({ x: -200 + (i % 30) * 14, z: 40 + (i / 30 | 0) * 30, y: 0, k: 0, yaw: 0 });
    const P = () => ({ zones: [{ role: 'work' }], garages: [{ x: 0, z: 0, zn: 0, K: 1, stalls }] }), s = { y: Y }, at = { x: 0, y: Y, z: 0 }, ask1 = Bake.ask, fill = P => { let n = 0; Garage.pend = null; do { inFrame = 1; Garage.cars(P, s, at, 12, 3, 27); inFrame = 0; n++; if (jobs.length) answer(); if (jobs.length) answer(); Bake.held.clear(); } while (Garage.pend && n < 400); return n; };
    Bake.ask = () => 0; park(); cold(); fill(P()); const w = look(), n = Town.cars.length; Bake.ask = ask1; park(); cold(); const fr = fill(P());
    ok(!Garage.pend && n > 20 && n <= 40 && drawn === 0 && look() === w, `a car park fills with the same ${n} cars in ${fr} frames, ${drawn} drawn in a frame (${Town.cars.length})`); }
  Bake.ask = ask0; Bake.kinds.car = mk0; park(); cold();
}

// ---- 3. Bloom.update waits for w.readyAt before calling T.lairs0 ----
{
  let lairsCalled = 0, ready = false;
  const bw = {
    ...mockW,
    readyAt: () => ready,
    T: Object.assign(Object.create(mockW.T), { lairs0() { lairsCalled++; return []; }, lairsTold: () => true }),   // (the lairs of this made-up land are known: none)
  };
  Bloom.reset(bw); G.Farm.reset(bw);
  Life.h = 12; Life.T = 12; Wx.r = 0; Wx.snow = 0;
  Bloom.update(1 / 60, Walk.p, true);
  ok(lairsCalled === 0, 'Bloom.update skips T.lairs0 while w.readyAt is false');
  ready = true;
  Bloom.update(1 / 60, Walk.p, true);
  ok(lairsCalled === 1, 'Bloom.update calls T.lairs0 once w.readyAt is true');
}

// ---- 4. Plane.scan / Air ask Facts('air') instead of running Air.site / Air.dsite on the page ----
{
  const MT = new W.Terr(10116552, 120, 124, { site: ['town', 'lake', 'mount', 'forest'], biome: 'autumn', gw: 123 });
  let mainFindCalls = 0, mainDfindCalls = 0;
  const origFind = Air.find, origDfind = Air.dfind, origUse = LodPool.use, origGet = Facts.get;
  const asked = [];
  Air.find = function (T, rx, rz) { if (T === MT) mainFindCalls++; return origFind.call(this, T, rx, rz); };
  Air.dfind = function (T, rx, rz) { if (T === MT) mainDfindCalls++; return origDfind.call(this, T, rx, rz); };
  const mw = { inf: 1, pid: 7, T: MT };
  Walk.w = mw; Facts.reset(mw);
  LodPool.use = L => L === mw;
  Facts.get = (kind, rx, rz) => { asked.push([kind, rx, rz]); return undefined; };

  Plane.reset(mw);
  Plane.scan(MT, { x: 196, z: -11 });
  Air.at(MT, 196, -11);
  Air.dat(MT, 196, -11);
  ok(mainFindCalls === 0 && mainDfindCalls === 0 && asked.length > 0, `Plane.scan / Air.at / Air.dat make 0 main-thread Air.find/dfind calls while Facts are pending (asked ${asked.length})`);

  // Deliver worker Facts('air') on demand as Facts.get asks for regions, and verify routes build with 0 main-thread find/dfind calls
  Facts.get = (kind, rx, rz) => {
    const k = Air.key(rx, rz);
    if (!(MT._airp && MT._airp.has(k))) Air.take(MT, rx, rz, structuredClone(Air.places(WT, rx, rz)));
    return MT._airp.get(k);
  };
  let scanErr = null;
  try {
    for (let i = 0; i < 30; i++) Plane.scan(MT, { x: 196, z: -11 });
  } catch (e) { scanErr = e; }
  ok(!scanErr && mainFindCalls === 0 && mainDfindCalls === 0 && Plane.rts.length > 0, `after Air.take from worker, Plane.scan builds ${Plane.rts.length} routes with 0 main-thread Air.find/dfind calls` + (scanErr ? ': ' + scanErr.message : ''));

  Air.find = origFind; Air.dfind = origDfind; LodPool.use = origUse; Facts.get = origGet;
}

if (bad.length) { console.log(`FAILED: ${bad.length}`); process.exit(1); }
console.log('revive: ok');
