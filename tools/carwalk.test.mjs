// A stall is the stall of a place by the walk between the two (Folk.walk in src/game/77_folk_ways.js, Folk.walkOk and Folk.nearLot in
// src/game/77_folk_cars.js; docs/ARCHITECTURE.md "How far is asked of the net, not of a ruler"): node tools/carwalk.test.mjs
// (no browser, half a minute)
// The defect, as it stood in a town: a restaurant 96 cells from a car park, the wall of the town between the two. The census gave
// its cook a stall there by the straight line; the way on foot was 783 cells, and the plan, which counts the walk of a driven leg
// as CAR_WALKX times the straight line and a little, had her at work 50 minutes before she came.
// The rules:
//   walk   — on a net made by hand: over open ground the walk is the straight line (as the net steps it), round a wall it is the
//            way round, it is Infinity when that is more than was asked for, and a search of a way that is under way (Folk.route,
//            made in steps) ends as it would have without the question;
//   stalls — in towns (the one of the defect among them), of every car: the way a walker takes (Folk.route) from the stall it sleeps
//            in to the door of its home, and from the stall at work to the door of the job, is no longer than the plan counts for
//            it; so is the way from the car park of a place (Folk.lotOf) to the place, for every shop and every home of the town;
//   asked  — the sample has places whose nearest car park by the ruler is not their car park (else the rule is not asked anything);
//   parked — no way between two doors runs through a stall or a kerb bay (Folk.stands): the body near the eye follows its way and does
//            not look for cars, and residents crossed a row of stalls through the cars that stood there;
//   steps  — the census gives the cars in steps (Folk.popG): made at once and made a step a call, the cars and their stalls are the same.
const GW = String((await import('./genv.mjs')).GW); process.env.GW = process.env.GW || GW;
const city = await import('./city.mjs');
const Life = { T: 3 * 24 + 8.2, h: 8.2, person: () => null }, Town = { cars: [], ready: () => true, loaded: () => false, place() {}, it: () => null }, Walk = { p: { x: 0, z: 0 } };
const X = city.load(['71_sim', '73_navi', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_mind'], { Roads: { into: () => [], ok: () => false }, RD_CLS: [], Walk, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']],
  TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {}, body() {} }, toast() {}, Sfx: { play() {} }, Town, FarmFolk: { busy: () => null }, _turn: (a, b) => b, lifeOn: () => true, Boom: { sink: (c, x, z, y) => y } },
  'X.Folk = Folk; X.K = { WALKX: CAR_WALKX, REACH: CAR_REACH };'); X.Settle.tree = () => {};
const F = X.Folk, { WALKX, REACH } = X.K, V = +(process.env.V || 0); let fails = 0; const fail = m => { fails++; console.log('✗', m); };

// walk: a net of 100 × 100 nodes (200 × 200 cells) of open ground, then a wall across it with its end at node 80
{ const W = 100, P = { ox: 0, oz: 0, S: 200, m: new Uint8Array(200 * 200), nav: { W, c: new Uint8Array(W * W).fill(10) } }, A = { x: 61, z: 81 }, B = { x: 141, z: 81 }, C = { x: 101, z: 141 };
  const open = F.walk(P, A, B, 300), diag = F.walk(P, A, C, 300);
  if (Math.abs(open - 80) > 1) fail(`walk: 80 cells of open ground are ${open} cells on foot`);
  if (!(diag >= Math.hypot(40, 60) - 1 && diag <= 40 * 1.42 + 20 + 2)) fail(`walk: 72 cells across open ground are ${diag} cells on foot`);
  for (let z = 0; z < 80; z++) P.nav.c[z * W + 50] = 0;   // the wall: x = 100, z = 0 … 160
  const round = F.walk(P, A, B, 400), least = 2 * Math.hypot(40, 80);
  if (!(round >= least - 2 && round < least * 1.15)) fail(`walk: the way round a wall is ${round} cells (the least is ${least.toFixed(0)})`);
  if (F.walk(P, A, B, 150) !== Infinity) fail('walk: a way of 150 cells was found round a wall that takes 180');
  if (F.walk(P, A, B, 80 * WALKX + 30) > 80 * WALKX + 30) fail('walk: the way round the wall is within what the plan counts and was not found');
  for (let z = 80; z < W; z++) P.nav.c[z * W + 50] = 0;
  if (F.walk(P, A, B, 2000) !== Infinity) fail('walk: a way through a wall with no end');
  for (let z = 80; z < W; z++) P.nav.c[z * W + 50] = 10;
  // a search of a way under way is not touched
  F.rc.clear(); F.budget = 1e9; F.due = Infinity; const whole = F.route(P, A, B); F.rc.clear();
  const g = F.routeG(P, A, B); let r = g.next(), n = 0; while (!r.done) { if (!(n++ & 1)) F.walk(P, { x: 21 + n % 50, z: 150 }, { x: 180, z: 20 + n % 90 }, 500); r = g.next(); }
  if (!n) fail('walk: the search of the way round the wall took one step: nothing was asked in the middle of it');
  if (!r.value || Math.abs(r.value.len - whole.len) > 1e-6 || r.value.p.join() !== whole.p.join()) fail(`walk: a search that was asked about walks in the middle ended with another way (${r.value && r.value.len.toFixed(1)} against ${whole.len.toFixed(1)})`);
  console.log(`walk: open ${open.toFixed(0)}, across ${diag.toFixed(0)}, round the wall ${round.toFixed(0)} (least ${least.toFixed(0)}), none within 150; a search in ${n} steps is not touched`); }

// stalls, asked, steps: in towns
{ let cars = 0, jobs = 0, places = 0, other = 0, none = 0, worst = -1e9, walled = 0, ways = 0, through = 0;
  const key = P => P.own.map(a => [a.i, a.car.st.id, a.car.kind, a.job.st ? a.job.st.id : '-'].join(':')).join(' ');
  for (const o of [{ style: 'medit', kind: 2, layout: 'grid', seed: 10 }, { style: 'modern', kind: 2, layout: 'grid', seed: 11 }, { style: 'nordic', kind: 2, layout: 'organic', seed: 5 }, { style: 'euro', kind: 1, layout: 'grid', seed: 3 }]) {
    const name = `${o.style} ${o.kind} ${o.layout} ${o.seed}`, mk = () => { const L = city.fakeLand(X, null), s = city.town(X, L, o); return { s, P: X.Settle.plan(L, s) }; };
    const { P, s } = mk(); F.reset(); F.pop(P, s); F.budget = 1e9; F.due = Infinity;
    const far = (q, pl, what) => { const d = Math.hypot(q.x - pl.x, q.z - pl.z), r = F.route(P, F.stallPl(q), pl), over = r.len - d * WALKX - 30; F.rc.clear(); if (over > worst) worst = over; if (over > 0) fail(`${name}: ${what}: ${r.len.toFixed(0)} cells on foot, ${d.toFixed(0)} in a straight line (${Math.round(pl.x)}, ${Math.round(pl.z)})`); };
    for (const a of P.own) { const st = a.car.st; cars++; if (!st.lot.home) far(st, a.hh.pl, `the car of household ${a.hh.i} sleeps far from its door`); if (a.job.st) { jobs++; far(a.job.st, F.shopPl(a.job.sh), `the stall at work of person ${a.i} is far from the job`); } }
    for (const pl of P.shops.map(sh => F.shopPl(sh)).concat(P.hh.map(hh => hh.pl))) {
      const lot = F.lotOf(P, pl); let near = null, bd = REACH; for (const l of P.pools) { const d = Math.hypot(l.x - pl.x, l.z - pl.z); if (d < bd) { bd = d; near = l; } }
      if (!near) continue; places++; if (!lot) { none++; continue; } if (lot !== near) other++; far(lot.pool[0], pl, 'the car park of a place is far from it'); }
    // parked: no way between two doors runs through the place of a car
    { const pls = P.shops.map(sh => F.shopPl(sh)).concat(P.hh.map(hh => hh.pl)), own = [...P.parking.flatMap(l => l.stalls.map(q => [q.x + .5, q.z + .5, l.dir & 1 ? Math.PI / 2 : 0])), ...(P.kerb || []).map(b => [b.x, b.z, b.yaw])], o = {};
      for (let i = 0; i < 240; i++) { const A = pls[i * 7 % pls.length], B = pls[(i * 13 + 5) % pls.length]; if (A === B) continue; const r = F.route(P, A, B); F.rc.clear(); if (!r || r.bad) continue; ways++; let hit = null;
        for (let d = 0; d < r.len && !hit; d += .5) { F.along(r, d, o, 0, 0); hit = own.find(([x, z, yaw]) => { const dx = o.x - x, dz = o.z - z, fx = Math.sin(yaw), fz = Math.cos(yaw); return Math.abs(dx * fx + dz * fz) < 9 && Math.abs(dx * fz - dz * fx) < 3.5; }); }
        if (hit) { through++; if (V) console.log(`  ${name}: a way from (${Math.round(A.x)}, ${Math.round(A.z)}) to (${Math.round(B.x)}, ${Math.round(B.z)}) runs through the stall at (${hit[0]}, ${hit[1]})`); } } }
    // asked: the car parks of the plan within reach of a shop by the ruler and out of it on foot
    for (const sh of P.shops) for (const l of P.parking) { const q = l.stalls[0], pl = F.shopPl(sh); if (!q || !l.ok) continue; const d = Math.hypot(q.x - pl.x, q.z - pl.z); if (d > REACH) continue; const r = F.route(P, F.stallPl(q), pl); F.rc.clear();
      if (r.len > d * WALKX + 30) { walled++; if (V) console.log(`  ${name}: ${sh.kind} (${Math.round(pl.x)}, ${Math.round(pl.z)}) and the car park at (${q.x}, ${q.z}): ${d.toFixed(0)} cells by the ruler, ${r.len.toFixed(0)} on foot`); } }
    // made a step a call: the same cars in the same stalls
    const k0 = key(P), T = mk(); F.reset(); const g = F.popG(T.P, T.s); let n = 0; while (!g.next().done) n++; const k1 = key(T.P);
    if (k0 !== k1) fail(`${name}: the cars of a census made in ${n} steps are not the cars of one made at once`);
  }
  if (!ways || through) fail(`parked: ${through} of ${ways} ways between two doors run through the place of a parked car`); else console.log(`parked: none of ${ways} ways between two doors runs through the place of a parked car`);
  if (!walled) fail('asked: no car park of the sample is near a shop by the ruler and far from it on foot: the rule was asked nothing');
  console.log(`stalls: ${cars} cars and ${jobs} stalls at work, ${places} places with a stall in reach (${other} have another one than the nearest by the ruler, ${none} none near on foot), all within the count (the nearest to it by ${(-worst).toFixed(0)} cells); ${walled} times a car park is near a shop by the ruler and far on foot, and is nobody's for it`); }
console.log(fails ? 'FAILED' : 'ok: a stall is the stall of a place by the walk between the two');
process.exit(fails ? 1 : 0);
