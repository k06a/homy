// Audit of how full the towns are: homes, households, people, cars, and at a few hours of a working day who is away from home, walking, driving.
//   node tools/folk.audit.mjs   (GW=<n> for the generator version of the towns)
process.env.GW = process.env.GW || String((await import('./genv.mjs')).GW);
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways'], { Life, LIFE_DOGS: ['Rex'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true, Mind: { like: () => 1 } }, 'X.Folk = Folk; X.HOUR_S = HOUR_S;');
const { Folk, Settle, ST_LAYOUTS } = X; Settle.tree = () => {};
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
for (const [style, kind] of [['euro', 0], ['euro', 1], ['modern', 2], ['brick', 2]]) {
  const layout = ST_LAYOUTS[kind][0], L = fakeLand(X, null), s = town(X, L, { style, kind, layout, seed: 7 }), P = Settle.plan(L, s), t0 = performance.now(), A = Folk.pop(P, s), tc = performance.now() - t0;
  const occ = new Set(P.hh.map(h => h.no));
  console.log(`${style} kind ${kind} ${layout}: R ${s.R}, homes ${P.homes.length}, households ${P.hh.length} (${(100 * occ.size / P.homes.length) | 0}% of homes), people ${A.length}, cars ${(P.own || []).length}, shops ${P.shops.length}, census ${tc | 0} ms${P.dws ? ', ways in ' + P.dws.length + ', flats ' + P.dws.reduce((a, d) => a + d.n, 0) : ''}`);
  if (P.parking) { let st = 0, vis = 0; for (const l of P.parking) for (const q of l.stalls) { st++; if (q.vis) vis++; } console.log(`  stalls ${st} (for strangers ${vis}), households with a car ${P.hh.filter(h => h.car).length}/${P.hh.length}`); }
  for (const h of [7.6, 8.3, 12, 15, 17.6, 20]) { const t1 = performance.now();
    setH(1, h); Folk.rc = new Map(); let out = 0, walk = 0, drv = 0, inside = 0;
    for (const ag of A) { Folk.budget = 1e9; const st = Folk.state(P, ag, 1, h); if (!st) continue; out++; if (st.drv) drv++; else if (st.move) walk++; }
    let mv = 0; if (P.own) for (const ag of P.own) { const c = Folk.carAt(P, ag, 1, h, null, {}); if (c && c.mv) mv++; }
    console.log(`  ${h}h (${(performance.now() - t1) | 0} ms): away from home ${out}, walking ${walk}, driving ${drv}, cars moving ${mv}; per km² of town: walkers ${(walk / (Math.PI * (s.R / 5000) ** 2)).toFixed(0)}`);
  }
}
