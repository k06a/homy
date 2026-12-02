// Every home has its residents, and the traffic of a town is their cars (since build 443, src/game/77_folk.js, 77_folk_cars.js, 37_urban.js).
//   node tools/folk.test.mjs          — the checks (CI)
// Anton, 2026-12-02: "Почему ощущение что в городах нет водителей? В каждом доме должен кто-то жить и он должен быть где-то по своему плану жизни".
// Checked without a browser over towns and cities of several styles:
//   · every storey people can live on holds flats and every flat a household: no building with a way in to flats stands empty,
//     a tall building holds at least a household a storey, the flats over a shop are lived in, the census is the same twice;
//   · offices and workshops give work by the floor they have, so people commute;
//   · the kerb bays are stalls of the residents: a car leaves one forwards and comes into one from behind, nose with the traffic;
//   · the rush hour has cars on the move (the root of "no drivers": a city had 14 to 22 cars for 60 households, 2 to 5 on the move);
//   · a driver keeps a body as far as the car does (Folk.far): no car is seen driving with nobody at the wheel;
process.env.GW = String((await import('./genv.mjs')).GW);
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const X = load(['77_folk', '77_folk_cars'], { Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true, Mind: { like: () => 1 }, Sim: { r: x => x } },
  'X.Folk = Folk; X.FLAT_DESK = FLAT_DESK; X.FOLK_CAR_R = FOLK_CAR_R; X.FOLK_CAP = FOLK_CAP; X.VENUES = VENUES;');
const { Folk, Urban, Settle, ST_LAYOUTS, VENUES } = X;
Settle.tree = () => {};
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
const mk = (o, gw) => { const L = fakeLand(X, o.link || null); L.opt.gw = gw; const s = town(X, L, o), P = Settle.plan(L, s); return { L, s, P }; };
const fail = m => { throw new Error(m); };
const TOWNS = [['euro', 1, 0], ['brick', 2, 0], ['modern', 2, 0], ['asian', 2, 1], ['medit', 1, 2], ['nordic', 1, 1]].map(([style, kind, li], i) => ({ style, kind, layout: ST_LAYOUTS[kind][li % ST_LAYOUTS[kind].length], seed: 7 + i * 5, link: i % 2 === 0 }));
const T = { towns: 0, flats: 0, hh: 0, people: 0, cars: 0, kerbCars: 0, peak: 0, peakOf: 0, tall: 0, shopFlats: 0, desks: 0 };
for (const o of TOWNS) {
  const id = `${o.style} ${o.kind} ${o.layout} ${o.seed}`;
  const { P, s } = mk(o, 49), A = Folk.pop(P, s), DW = P.dws;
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
  const B = Folk.pop(mk(o, 49).P, s), sig = L => L.map(a => a.seed + ':' + (a.job.sh ? a.job.sh.x * 7 + a.job.sh.z : a.job.k) + ':' + (a.hh.car ? a.hh.car.st.id : '-')).join();
  if (sig(A) !== sig(B)) fail(`${id}: the census is not deterministic`);
  // cars: kerb bays hold residents' cars; drives from and to a bay go forwards with the traffic
  const own = P.own, kerb = own.filter(a => a.hh.car.st.kerb);
  T.cars += own.length; T.kerbCars += kerb.length; T.flats += flats; T.hh += P.hh.length; T.people += A.length; T.towns++;
  if (P.kl.length >= P.hh.length * .3 && own.length < P.hh.length * .2) fail(`${id}: only ${own.length} cars for ${P.hh.length} households with ${P.kl.length} kerb bays`);   // (an old town without parking strips has few cars: they have nowhere to stand)
  const lots = P.lots.filter(l => !l.kerb && l.stalls.some(q => q.g));
  for (const ag of kerb.slice(0, 12)) {
    const a = ag.hh.car.st, b = lots[ag.i % lots.length].stalls.find(q => q.g), r = Urban.drive(P, a, b), back = b && Urban.drive(P, b, a);
    if (!r || !back) fail(`${id}: no drive between a kerb bay and a car park`);
    if (r.rev > 0) fail(`${id}: a car backs out of a kerb bay`);
    const h0 = Math.atan2(r.p[2] - r.p[0], r.p[3] - r.p[1]), n = back.p.length, h1 = Math.atan2(back.p[n - 2] - back.p[n - 4], back.p[n - 1] - back.p[n - 3]);
    if (Math.cos(h0 - a.yaw) < .5) fail(`${id}: a car leaves a kerb bay against its nose`);
    if (Math.cos(h1 - a.yaw) < .5) fail(`${id}: a car comes into a kerb bay the wrong way round`);
  }
  // the rush hour: cars of the residents on the move
  if (s.kind === 2) { Folk.rc = new Map(); let peak = 0; for (let h = 7.2; h < 9; h += .05) { setH(1, h); let mv = 0; for (const ag of own) { Folk.budget = 1e9; const c = Folk.carAt(P, ag, 1, h, null, {}); if (c && c.mv) mv++; } peak = Math.max(peak, mv); } T.peak += peak; T.peakOf += own.length; console.log(`  ${id}: households ${P.hh.length}, cars ${own.length}, on the move at the rush hour ${peak}`); if (peak < Math.max(2, own.length * .12)) fail(`${id}: only ${peak} of ${own.length} cars on the move in the rush hour`); }
}
// a driver has a body as far as the car does
{ const p = { x: 0, z: 0 }; Folk.Rv = 230; for (const keep of [0, 1]) { const r = X.FOLK_CAR_R[keep] - 1; if (Folk.far({ x: r, z: 0, drv: 1 }, p, keep)) fail('a driving car without its driver at ' + r + ' cells'); if (!Folk.far({ x: r, z: 0, drv: 0 }, p, keep)) fail('walkers reach as far as cars (no reason for FOLK_CAR_R)'); } }
console.log(`towns ${T.towns}: flats ${T.flats}, households ${T.hh}, people ${T.people}, tall buildings ${T.tall}, ways in over shops ${T.shopFlats}, at desks ${T.desks}`);
console.log(`cars ${T.cars} (${(100 * T.cars / T.hh) | 0}% of households, ${(100 * T.kerbCars / T.cars) | 0}% at the kerb), on the move at the rush hour of cities ${T.peak} of ${T.peakOf}`);
console.log('ok');
