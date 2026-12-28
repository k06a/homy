// The plan of a resident's car waits for its body (Folk.carsTick in src/game/77_folk_cars.js; docs/ARCHITECTURE.md "The plan waits
// for its body"): node tools/carheld.test.mjs   (no browser, a few seconds)
// The defect, as it stood in a town: a car that backed out of its garage struck the jamb, Occ.keep (71_occ.js) put the body back
// every frame, and the plan drove on without it: the driver sat in the air half a street away, the car stood at the door for good.
// The rules, on a hand-made town (tools/city.mjs) with the game's own Folk.carsTick, frame after frame:
//   free   — nothing in the way: the body is where the plan has it and ends in the stall of the leg;
//   waits  — blocks in the way (what Occ.keep does: the pose before, c.hit): the body never passes them and the plan never runs on
//            without it (the plan's place stays a step from the body), however long it lasts;
//   left   — after FOLK_HELD hours the car is left where it stands: it is nobody's body any more, its owner does without a car for
//            the rest of that day (as when the player took it), and has one again the day after;
//   jump   — the clock moved (a tool, a sleep): the body is put on the plan with the plan's heading at once, it does not turn towards
//            it over several frames (it stood across its garage and was held by the walls). The jump is no speed: the way of one frame
//            over its time made a parked car one of 1000 cells a second, and the drivers near it stood waiting for it.
const GW = String((await import('./genv.mjs')).GW); process.env.GW = process.env.GW || GW;
const city = await import('./city.mjs');
let D = 3; const TAU = Math.PI * 2, Life = { T: D * 24 + 8.2, h: 8.2, person: () => null }, Town = { cars: [], ready: () => true, loaded: () => false, place() {} }, Walk = { p: { x: 0, z: 0 } };
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };
const X = city.load(['71_sim', '73_navi', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_mind'], { Roads: { into: () => [], ok: () => false }, RD_CLS: [], Walk, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']],
  TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {}, body() {} }, toast() {}, Sfx: { play() {} }, Town, FarmFolk: { busy: () => null }, _turn: turn, lifeOn: () => true, Boom: { sink: (c, x, z, y) => y } },
  'X.Folk = Folk; X.K = { HELD: FOLK_HELD, HOUR_S };'); X.Settle.tree = () => {};
const F = X.Folk, { HELD, HOUR_S } = X.K; F.body = () => null;
F.carBody = (ag, st) => { const c = { x: st.x, z: st.z, yaw: st.yaw, len: 24, mode: 'park', empty: true, dist: 0, v: 0, steer: 0, res: ag, still: 1 }; Town.cars.push(c); return c; };   // (no models here: a body is its pose)
let fails = 0; const fail = m => { fails++; console.log('✗', m); };
const L = city.fakeLand(X, null), s = city.town(X, L, { style: 'modern', kind: 2, layout: 'grid', seed: 17 }), P = X.Settle.plan(L, s); X.Settle.at = () => s; F.reset();
// a driven leg of some day, long enough to stand in the middle of (the people, their cars and the stalls of the day first: Folk.warm)
let leg = null; for (; D < 12 && !leg; D++) { Life.T = D * 24 + 8.2; while (!F.warm(P, s, D, 0)) { /* in steps */ } F.budget = 1e9; F.due = Infinity;
  for (const ag of P.own || []) { const day = F.day(P, ag, D); for (let j = 0; j < day.V.length && !leg; j++) { if (!day.V[j].car) continue; const ed = F.left(P, ag, day, j), tp = ed === undefined ? null : F.trip(P, ag, day, j); if (tp && tp.r2 && tp.r2.len > 250) leg = { ag, ed, tp, b: day.V[j].car.b }; } if (leg) break; } if (leg) break; }
if (!leg) { console.log('✗ no driven leg in the sample'); process.exit(1); }
const { ag, ed, tp } = leg, t0 = ed + tp.t1, t1 = t0 + tp.t2, dt = 1 / 30, dh = dt / HOUR_S, y = 60, o = {}, da = (u, v) => Math.abs(turn(u, v, 9) - u);
const at = h => ({ ...F.carAt(P, ag, D, h, null, o) }), W = at(t0 + tp.t2 * .45), pl = Walk.p = { x: W.x, y: y + 60, z: W.z };   // W: where the wall stands; the player looks on from above, over the place the plan has the car at
const fresh = () => { F.carsOff(); Town.cars.length = 0; F.h0 = null; ag.lag = ag.held = ag.push = 0; ag.noCar = null; };
// run the clock from h0 to h1; wall: Occ.keep's part (a pose within 8 cells of W is not taken: the pose before, c.hit)
const run = (h0, h1, wall, each) => { for (let h = h0; h < h1; h += dh) { const c0 = F.cb.get(ag.i), was = c0 && { x: c0.x, z: c0.z, yaw: c0.yaw }, e = at(h - (ag.lag || 0)); pl.x = e.x; pl.z = e.z; F.carsTick(dt, pl, P, D, h, y, pl); const c = F.cb.get(ag.i);
  if (c && wall && Math.hypot(c.x - W.x, c.z - W.z) < 8) { if (was) { c.x = was.x; c.z = was.z; c.yaw = was.yaw; } c.hit = 1; } if (each && each(h, c, c0) === false) return h; } return h1; };

// free
{ fresh(); let far = 0, n = 0; run(t0 - .01, t1 + .01, 0, (h, c) => { if (!c) return; n++; const p = at(h - (ag.lag || 0)); far = Math.max(far, Math.hypot(p.x - c.x, p.z - c.z)); });
  const c = F.cb.get(ag.i), b = leg.b; if (!c) fail('free: the car has no body'); else { if (far > .01) fail(`free: the body is ${far.toFixed(2)} cells from its plan`); if (Math.hypot(c.x - b.x - .5, c.z - b.z - .5) > .5) fail(`free: the drive ends ${Math.hypot(c.x - b.x - .5, c.z - b.z - .5).toFixed(1)} cells from its stall`); if (ag.lag) fail('free: the plan is late with nothing in the way'); }
  console.log(`free: ${n} frames of a leg of ${tp.r2.len.toFixed(0)} cells, the body on its plan, in its stall at the end`); }

// waits, left
{ fresh(); let far = 0, near = 1e9, heldAt = null, body = null, gone = null;
  const end = run(t0 - .01, t1 + HELD + .1, 1, (h, c, c0) => {
    if (!c) { if (c0) { gone = h; body = c0; } return gone == null; }
    const p = at(h - (ag.lag || 0)); far = Math.max(far, Math.hypot(p.x - c.x, p.z - c.z)); near = Math.min(near, Math.hypot(c.x - W.x, c.z - W.z)); if (heldAt == null && ag.held > 0) heldAt = h; });
  if (heldAt == null) fail('waits: the wall held nobody');
  if (near < 8) fail(`waits: the body came ${near.toFixed(1)} cells from the middle of the wall`);
  if (far > 2) fail(`waits: the plan ran on without its body: ${far.toFixed(1)} cells ahead of it`);
  if (gone == null) fail(`left: after ${((end - (heldAt || end)) * 60).toFixed(0)} minutes before a wall the car is still its owner's body (FOLK_HELD is ${(HELD * 60).toFixed(0)})`);
  else { const w = gone - heldAt; if (w < HELD * .9 || w > HELD * 1.2) fail(`left: the car was left after ${(w * 60).toFixed(1)} minutes, not ${(HELD * 60).toFixed(0)}`);
    if (ag.noCar !== D) fail('left: its owner still has a car that day'); if (body.res) fail('left: the car left behind is still the body of a resident'); if (Town.cars.indexOf(body) < 0) fail('left: the car left behind is gone');
    if (Math.hypot(body.x - W.x, body.z - W.z) > 12) fail('left: the car left behind does not stand before the wall');
    const x0 = body.x; run(gone, gone + .02, 0); if (F.cb.get(ag.i)) fail('left: the owner has a body of a car again the same day'); if (body.x !== x0) fail('left: the car left behind moved');
    ag.lag = ag.held = 0; F.h0 = null; Life.T = (D + 1) * 24 + 3; while (!F.warm(P, s, D + 1, 0)) { /* the stalls of the day after */ } F.budget = 1e9; F.due = Infinity; pl.x = ag.car.st.x; pl.z = ag.car.st.z; for (let k = 0; k < 30; k++) F.carsTick(dt, pl, P, D + 1, 3 + k * dh, y, pl);   // (two bodies are made a frame: its neighbours' come first)
    if (ag.noCar === D + 1 || !F.cb.get(ag.i)) fail('left: no car the day after');
    console.log(`waits: held at ${heldAt.toFixed(3)} h, the plan never more than ${far.toFixed(2)} cells from the body; left after ${(w * 60).toFixed(1)} minutes, a car again the day after`); } }

// jump
{ fresh(); let hj = null; const a0 = at(t0 - .005); for (let h = t0; h < t1; h += dh * 10) { const p = at(h); if (p.mv && da(p.yaw, a0.yaw) > 1.2 && Math.hypot(p.x - a0.x, p.z - a0.z) > 30) { hj = h; break; } }
  if (hj == null) fail('jump: the leg has no place with the car turned away from its stall');
  else { run(t0 - .005, t0 - .005 + dh * 3, 0); F.carsTick(dt, pl, P, D, hj, y, pl); { const e = at(hj - (ag.lag || 0)); pl.x = e.x; pl.z = e.z; } const c = F.cb.get(ag.i), p = at(hj - (ag.lag || 0));
    if (!c) fail('jump: no body'); else if (Math.hypot(c.x - p.x, c.z - p.z) > .01 || da(c.yaw, p.yaw) > .01) fail(`jump: the body is turned ${da(c.yaw, p.yaw).toFixed(2)} from the heading of its plan after the clock moved`);
    else if (Math.abs(c.v) > 60) fail(`jump: a body put ${Math.hypot(p.x - a0.x, p.z - a0.z).toFixed(0)} cells further has a speed of ${c.v.toFixed(0)} cells a second: everybody gives way to it`);
    else console.log(`jump: the clock moved ${((hj - t0) * 60).toFixed(1)} minutes, the body stands on its plan with the plan's heading`); } }
console.log(fails ? 'FAILED' : 'ok: the plan of a car waits for its body, a car held for good is left, a moved clock puts the body on the plan');
process.exit(fails ? 1 : 0);
