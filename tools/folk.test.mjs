// Every home has its residents, and the traffic of a town is their cars (since build 443, src/game/77_folk.js, 77_folk_cars.js, 37_urban.js).
//   node tools/folk.test.mjs          — the checks (CI)
// Anton, 2026-12-02: towns felt as if they had no drivers; somebody should live in every home and be somewhere by the plan of their life.
// Checked without a browser over towns and cities of several styles:
//   · every storey people can live on holds flats and every flat a household: no building with a way in to flats stands empty,
//     a tall building holds at least a household a storey, the flats over a shop are lived in, the census is the same twice;
//   · offices and workshops give work by the floor they have, so people commute;
//   · the kerb bays are stalls of the residents: a car leaves one forwards and comes into one from behind, nose with the traffic;
//   · the rush hour has cars on the move (the root of "no drivers": a city had 14 to 22 cars for 60 households, 2 to 5 on the move);
//   · a driver keeps a body as far as the car does (Folk.far): no car is seen driving with nobody at the wheel;
//   · a way is driven by the axles of the car on it (Urban.at2): a drive begins and ends in the middle of its stall with the nose where
//     the stall has it, and the body never jumps or spins between, not where backing out ends either;
// Towns of planned streets (worlds of gw 65), as tools/streets.test.mjs: the fake land of city.mjs is for those (docs/ARCHITECTURE.md,
// the generator version floor). The towns were built with gw 49 until the floor deleted its rules; with a number the game still makes,
// a town with a road in has its wide avenue, and the lanes check below found one place (town euro): a block stands on the far half of
// a street 38 cells wide, its yard along the middle of the roadway, and a resident's car that backed out of its stall swung its tail
// over the corner of that yard, 12 of 35418 points (Urban.lane now looks on both sides of the lane and from where the tail comes to)
import { GW as GENV_GW } from './genv.mjs';
process.env.GW = process.env.GW || String(GENV_GW); const GW = +process.env.GW;
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const X = load(['71_sim', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways'], { Walk: { p: { x: 0, z: 0 } }, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true, Mind: { like: () => 1 } },
  'X.SM = SM; X.URB_HW = typeof URB_HW !== "undefined" ? URB_HW : 4.5; X.Folk = Folk; X.FLAT_DESK = FLAT_DESK; X.FOLK_CAR_R = FOLK_CAR_R; X.SIM = SIM; X.FOLK_CAP = FOLK_CAP; X.CAR_LEAST = CAR_LEAST; X.VENUES = VENUES;');
const { Folk, Urban, Settle, ST_LAYOUTS, VENUES } = X;
Settle.tree = () => {};
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
const mk = (o, gw) => { const L = fakeLand(X, o.link || null); L.opt.gw = gw; const s = town(X, L, o), P = Settle.plan(L, s); return { L, s, P }; };
const fail = m => { throw new Error(m); };
const RUSH_CITY = .08, RUSH_ALL = .15;
const TOWNS = [['euro', 1, 0], ['brick', 2, 0], ['modern', 2, 0], ['asian', 2, 1], ['medit', 1, 2], ['nordic', 1, 1]].map(([style, kind, li], i) => ({ style, kind, layout: ST_LAYOUTS[kind][li % ST_LAYOUTS[kind].length], seed: 7 + i * 5, link: i % 2 === 0 }));
const T = { poses: 0, lanePts: 0, laneHits: 0, towns: 0, flats: 0, hh: 0, people: 0, cars: 0, kerbCars: 0, peak: 0, peakOf: 0, tall: 0, shopFlats: 0, desks: 0 };
for (const o of TOWNS) {
  const id = `${o.style} ${o.kind} ${o.layout} ${o.seed}`;
  const { P, s } = mk(o, GW), A = Folk.pop(P, s), DW = P.dws;
  // every way in to flats has its households, and no more people than flats allow
  const flats = DW.reduce((a, d) => a + d.n, 0);
  if (P.hh.length !== flats && A.length < X.FOLK_CAP[s.kind] - 6) fail(`${id}: ${flats} flats but ${P.hh.length} households`);
  const byD = new Map(); for (const hh of P.hh) byD.set(hh.home.d, (byD.get(hh.home.d) || 0) + 1);
  for (const d of DW) if (!byD.get(d)) fail(`${id}: a building of ${d.n} flats stands empty`);
  for (const h of P.homes) if (!DW.some(d => d.hm === h)) fail(`${id}: a house with nobody living in it`);
  // a tall building: a household a storey at least
  for (const d of DW) { let top = 0; for (const v of d.b.vols) if (v.slab) top = Math.max(top, Math.round(v.h / v.fh)); if (top >= 4) { T.tall++; if (d.n < top - (d.b.shop ? 1 : 0)) fail(`${id}: ${top} storeys but ${d.n} flats`); } if (!d.hm) T.shopFlats++; }
  // offices give work by their floors
  for (const sh of P.shops) if (sh.wa && !sh.v.y0) { const n = A.filter(a => a.job.sh === sh).length; T.desks += n; if (n < 1) fail(`${id}: an office with nobody at work`); }
  // the census is a function of the seed
  const B = Folk.pop(mk(o, GW).P, s), sig = L => L.map(a => a.seed + ':' + (a.job.sh ? a.job.sh.x * 7 + a.job.sh.z : a.job.k) + ':' + (a.hh.car ? a.hh.car.st.id : '-')).join();
  if (sig(A) !== sig(B)) fail(`${id}: the census is not deterministic`);
  // who somebody is follows from the seed of the home and the place in the family alone (Folk.kin: a farmer at the wheel of a machine
  // of the fields is named from afar by those two numbers, with no plan of the village: 79_farm_folk.js)
  for (const a of A) { const K = Folk.kin(a.hh.seed), m = K.mem[a.hh.mem.indexOf(a)]; if (!m || K.sur !== a.hh.sur || K.mem.length !== a.hh.mem.length || ['seed', 'role', 'sex', 'name', 'full', 'age', 'sp', 'soc', 'go', 'wake', 'ox', 'oz', 'bike'].some(k => m[k] !== a[k])) fail(`${id}: ${a.full} of home ${a.hh.no} is not who the seed of the home gives`); }
  // cars: kerb bays hold residents' cars; drives from and to a bay go forwards with the traffic
  const own = P.own, kerb = own.filter(a => a.car.st.kerb);
  T.cars += own.length; T.kerbCars += kerb.length; T.flats += flats; T.hh += P.hh.length; T.people += A.length; T.towns++;
  if (P.kl.length >= P.hh.length * .3 && own.length < P.hh.length * .2) fail(`${id}: only ${own.length} cars for ${P.hh.length} households with ${P.kl.length} kerb bays`);   // (an old town without parking strips has few cars: they have nowhere to stand)
  const lots = P.lots.filter(l => !l.kerb && l.stalls.some(q => q.g));
  for (const ag of kerb.slice(0, 12)) {
    const a = ag.car.st, b = lots[ag.i % lots.length].stalls.find(q => q.g), r = Urban.drive(P, a, b), back = b && Urban.drive(P, b, a);
    if (!r || !back) fail(`${id}: no drive between a kerb bay and a car park`);
    if (r.rev > 0) fail(`${id}: a car backs out of a kerb bay`);
    const h0 = Math.atan2(r.p[2] - r.p[0], r.p[3] - r.p[1]), n = back.p.length, h1 = Math.atan2(back.p[n - 2] - back.p[n - 4], back.p[n - 1] - back.p[n - 3]);
    if (Math.cos(h0 - a.yaw) < .5) fail(`${id}: a car leaves a kerb bay against its nose`);
    if (Math.cos(h1 - a.yaw) < .5) fail(`${id}: a car comes into a kerb bay the wrong way round`);
  }
  // the lanes the cars drive keep a car's body clear of buildings, yards, parks and water (Urban.lane with the plan, Urban.hits; build 452:
  // a lane laid over a wide street ran into the corner of a kiosk built on it, and a visitor's car stood there for good)
  { const SMb = new Set([11, 10, 8, 9]), m = P.m, S = P.S; for (const ag of own.slice(0, 40)) for (const lt of lots.slice(0, 6)) {
    const a = ag.car.st; if (lt === a.lot) continue; const b = lt.stalls.find(q => q.g); if (b && Math.hypot(b.x - a.x, b.z - a.z) < X.CAR_LEAST) continue; /* (nobody drives there: Folk.carDay) */ const r = b && Urban.drive(P, a, b); if (!r) continue; const n = r.p.length >> 1;
    // (a way is driven by the axles of the car on it, Urban.at2: the body begins in its stall with its nose where the stall has it and ends
    // in the other, and between them it never jumps and never spins, not where backing out ends and going on begins either)
    { const o = {}, q = {}, dt = .05, da = (u, v) => Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v))); Urban.at2(r, 0, o); const y0 = r.rev > 0 ? Math.atan2(r.p[0] - r.p[2], r.p[1] - r.p[3]) : Math.atan2(r.p[2] - r.p[0], r.p[3] - r.p[1]);
      if (Math.hypot(o.x - a.x - .5, o.z - a.z - .5) > .1 || da(o.yaw, y0) > .05) fail(`${id}: a drive begins ${Math.hypot(o.x - a.x - .5, o.z - a.z - .5).toFixed(2)} cells from the middle of its stall, turned ${da(o.yaw, y0).toFixed(2)} from it`);
      for (let t = dt; t <= r.dur + dt; t += dt) { Urban.at2(r, t, q); T.poses++; const d = Math.hypot(q.x - o.x, q.z - o.z), w = da(q.yaw, o.yaw);
        if (d > 28 * dt + .3 || w > .2) fail(`${id}: a car jumps ${d.toFixed(2)} cells and turns ${w.toFixed(2)} in ${dt} s, ${t.toFixed(2)} s into a drive of ${r.dur.toFixed(1)} s (backing ends at ${r.revT.toFixed(2)} s)`);
        o.x = q.x; o.z = q.z; o.yaw = q.yaw; }
      const k = r.p.length, y1 = Math.atan2(r.p[k - 2] - r.p[k - 4], r.p[k - 1] - r.p[k - 3]); if (Math.hypot(o.x - b.x - .5, o.z - b.z - .5) > .1 || da(o.yaw, y1) > .05) fail(`${id}: a drive ends ${Math.hypot(o.x - b.x - .5, o.z - b.z - .5).toFixed(2)} cells from the middle of its stall, turned ${da(o.yaw, y1).toFixed(2)} from it`); }
    for (let i = 0; i + 1 < n; i++) { if (r.L[i] < Math.max(30, r.rev + 2) || r.L[i] > r.len - Math.max(30, (b.out || 20) + 26)) continue; const x = r.p[i * 2], z = r.p[i * 2 + 1], dx = r.p[i * 2 + 2] - x, dz = r.p[i * 2 + 3] - z, l = Math.hypot(dx, dz); if (l < .3) continue;
      T.lanePts++; for (const w of [-3, 0, 3]) { const ci = Math.round(x - dz / l * w - P.ox), cj = Math.round(z + dx / l * w - P.oz); if (ci >= 0 && cj >= 0 && ci < S && cj < S && SMb.has(m[cj * S + ci])) { T.laneHits++; break; } } } } }
  // the rush hour: cars of the residents on the move. (The peak of one city is how many of its drivers happen to be on the way in the
  // same three minutes: one town gave 13 and 9 of 85 for two censuses with as many morning drives, 14, so a city has a low floor,
  // RUSH_CITY of its cars, and the cities together the number that holds, RUSH_ALL.)
  if (s.kind === 2) { Folk.rc = new Map(); let peak = 0; for (let h = 7.2; h < 9; h += .05) { setH(1, h); let mv = 0; for (const ag of own) { Folk.budget = 1e9; const c = Folk.carAt(P, ag, 1, h, null, {}); if (c && c.mv) mv++; } peak = Math.max(peak, mv); } T.peak += peak; T.peakOf += own.length; console.log(`  ${id}: households ${P.hh.length}, cars ${own.length}, on the move at the rush hour ${peak}`); if (peak < Math.max(2, own.length * RUSH_CITY)) fail(`${id}: only ${peak} of ${own.length} cars on the move in the rush hour`); }
}
// a lane keeps a car's body off what was built on the street (Urban.lane with the plan; build 452: a kiosk on a wide street near the square
// of Königsstadt, seed 20261129, held a visitor's car at its corner): a street 38 cells wide, a building 8 cells into it on the right
{ const S = 200, SMx = X.SM, m = new Uint8Array(S * S).fill(SMx.ROAD); for (let z = 90; z < 100; z++) for (let x = 80; x < 88; x++) m[z * S + x] = SMx.BLD;
  const P = { m, S, ox: 0, oz: 0 }, pts = [[100, 10, 19, null], [100, 190, 19, null]];
  const hit = r => { let k = 0; for (let i = 0; i + 3 < r.p.length; i += 2) { const L = Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]); for (let t = 0; t < L; t++) { const x = r.p[i] + (r.p[i + 2] - r.p[i]) * t / L, z = r.p[i + 1] + (r.p[i + 3] - r.p[i + 1]) * t / L; for (let w = -X.URB_HW; w <= X.URB_HW; w += 1) if (m[Math.round(z) * S + Math.round(x + w)] === SMx.BLD) { k++; break; } } } return k; };
  const r0 = Urban.lane(pts, null, null), r1 = Urban.lane(pts, null, null, P);
  if (!hit(r0)) fail('the lane test does not reproduce: the plain lane misses the building');
  if (hit(r1)) fail(`a lane runs a car into a building on the street at ${hit(r1)} points`);
  const r2 = Urban.lane(pts, null, null, { m: new Uint8Array(S * S).fill(SMx.ROAD), S, ox: 0, oz: 0 }); if (r2.p.some((v, i) => Math.abs(v - r0.p[i]) > .01)) fail('a lane moved over where nothing is in the way');
}
// a driver has a body as far as the car does
{ const p = { x: 0, z: 0 }; Folk.Rv = 230; for (const keep of [0, 1]) { const r = X.FOLK_CAR_R[1] * (keep ? 1 + X.SIM.H : 1) - 1;   // (the player of this test stands at 0, 0: the level of a car is Sim.level's)
    if (Folk.far({ x: r, z: 0, drv: 1 }, p, keep)) fail('a driving car without its driver at ' + r + ' cells'); if (!Folk.far({ x: r, z: 0, drv: 0 }, p, keep)) fail('walkers reach as far as cars (no reason for FOLK_CAR_R)'); } }
console.log(`towns ${T.towns}: flats ${T.flats}, households ${T.hh}, people ${T.people}, tall buildings ${T.tall}, ways in over shops ${T.shopFlats}, at desks ${T.desks}`);
if (T.peak < T.peakOf * RUSH_ALL) fail(`only ${T.peak} of the ${T.peakOf} cars of the cities on the move in the rush hour`);
console.log(`cars ${T.cars} (${(100 * T.cars / T.hh) | 0}% of households, ${(100 * T.kerbCars / T.cars) | 0}% at the kerb), on the move at the rush hour of cities ${T.peak} of ${T.peakOf}`);
console.log(`lanes: ${T.laneHits} of ${T.lanePts} points of the residents' drives have a car's body on a building, yard, park or water`);
console.log(`axles: ${T.poses} poses of those drives, none jumps or spins, every drive begins and ends in the middle of its stall`);
if (T.laneHits) fail(`lanes run into buildings: ${T.laneHits} of ${T.lanePts} points`);
console.log('ok');
