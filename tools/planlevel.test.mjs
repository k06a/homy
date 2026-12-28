// The room of the manoeuvre planner (Plan.room, src/game/73_plan.js) is one floor, not all that can be got to:   node tools/planlevel.test.mjs
// (no page, a second). The room is grown from under the car, column to column, and a way down to the ground beside a bank leads under a
// bridge too. A column was "free" when it was free at any height: the rails of a bank were free, for there is air under the deck, and a car
// that turned round on a track between two rails had a plan straight through them. It pressed against the rail, slid along it, gave up and
// had the same plan again, for good (the track into Leeuwijk, seed 20261129). Held here:
//   1. on a deck with rails, a ramp down to the ground at one end: no pose crosses a rail, though the ground beyond it and under it is reached;
//   2. the same bank without rails: its edge is no way either (a drop is not a step);
//   3. from the ground: under the deck and out of it again is one floor, and room;
//   4. a slope of a cell in a cell, a kerb and the ramp stay a way: nothing is lost that the wheels climb;
//   5. a thing that stands about is its body, not a person about to walk the way it faces;
//   6. the floor is the ground under the car, not the height the car is written down at: driven by its route a car is a cell or two over the
//      road for a moment, and the ground all round it was a drop (a pickup at the end of a track found no way for two minutes).
const { load } = await import('./city.mjs');
const WALK = { w: null };
const X = load(['10_shape', '71_ground', '73_plan'], { Walk: WALK, Town: { cars: [] }, Nav: { bodies: [] }, DRIVE_STEP: 2 }, 'X.Plan = Plan; X.Nav = Nav;');
const { Plan } = X, bad = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad.push(m); };
const H = 9;   // the deck: a slab with its top at H, x -40..40, |z| <= 8; the ramp from x 41 down
const world = rails => {
  const top = x => x > 40 ? Math.max(0, H - Math.floor((x - 40) / 4)) : H;
  const solid = (x, y, z) => {
    if (y < 0) return true; if (Math.abs(z) > 8 || x < -40) return false; const t = top(x);
    if (x > 40) { if (y < t) return true; } else if (y === H - 1) return true;
    return rails && Math.abs(z) === 8 && t > 0 && y >= t && y < t + 4; };
  return WALK.w = { solid, transp: new Uint8Array(4), get: (x, y, z) => solid(x, y, z) ? 1 : 0, cols: { get: () => ({ ready: true }) } };
};
const room = (x, y) => Plan.room(-60, -40, 120, 40, y, null, { x, y, z: 0, wid: 8, units: [] }), at = (R, x, z) => R.at(x + .5, z + .5) > 0;
// how many rows let a body from the deck out over its side
const out = R => { let n = 0; for (const s of [-1, 1]) for (let x = -30; x <= 36; x++) { let shut = false; for (let z = 6; z <= 10; z++) if (!at(R, x, s * z)) shut = true; if (!shut) n++; } return n; };
{ world(true); const R = room(0, H); let deck = 0, far = 0; for (let x = -30; x <= 30; x++) for (let z = -5; z <= 5; z++) if (at(R, x, z)) deck++; for (let x = -30; x <= 30; x++) if (at(R, x, 20)) far++;
  ok(deck === 61 * 11 && far > 50, `the deck is room (${deck} of ${61 * 11}), and the ground beside it is got to by the ramp (${far} of 61)`); ok(!out(R), `rails: ${out(R)} of 134 rows lead through them`); }
{ world(false); const R = room(0, H); ok(!out(R), `no rails: ${out(R)} of 134 rows lead over the edge`); }
{ world(true); const R = room(0, 0); let under = 0; for (let x = -30; x <= 30; x++) { let free = true; for (let z = -20; z <= 20; z++) if (!at(R, x, z)) free = false; if (free) under++; } ok(under === 61, `under the deck and out on both sides: ${under} of 61 rows`); }
{ world(true); const R = room(0, H); let n = 0; for (let x = 0; x < 100; x++) if (at(R, x, 0)) n++; ok(n === 100, `down the ramp: ${n} of 100 columns are room`);
  WALK.w = { solid: (x, y, z) => y < (x < 0 ? 0 : x < 12 ? x : 12) + (z > 5 ? 1 : 0), transp: new Uint8Array(4), get(x, y, z) { return this.solid(x, y, z) ? 1 : 0; }, cols: { get: () => ({ ready: true }) } };
  const S = Plan.room(-30, -30, 40, 30, 0, null, { x: -10, y: 0, z: 0, units: [] }); let k = 0; for (let x = -28; x < 38; x++) for (let z = -28; z < 28; z++) if (at(S, x, z)) k++; ok(k === 66 * 56, `a slope of one in one and a kerb of one along it: ${k} of ${66 * 56} columns are room`); }
// 5. who stands by the car: a thing (a post box, a cart of a feast) is its body, and nothing before it; a person keeps the way ahead free
{ WALK.w = { solid: (x, y, z) => y < 0, transp: new Uint8Array(4), get(x, y, z) { return y < 0 ? 1 : 0; }, cols: { get: () => ({ ready: true }) } };
  const taken = (o, th) => { X.Nav.bodies = [{ o: { x: 0, y: 0, z: 0, yaw: -.6, ...o }, th }]; const S = Plan.room(-30, -30, 40, 30, 0, null, { x: 20, y: 0, z: 10, units: [] }); X.Nav.bodies = []; let n = 0, far = 0; for (let x = -28; x < 38; x++) for (let z = -28; z < 28; z++) if (!at(S, x, z)) { n++; far = Math.max(far, Math.hypot(x + .5, z + .5)); } return [n, far]; };
  const [n, far] = taken({ len: 3, wid: 3 }, 1), [c, cf] = taken({ len: 12, wid: 6 }, 1), [p, pf] = taken({}, 0);
  ok(n > 4 && far < 4, `a post box takes ${n} cells, the farthest ${far.toFixed(1)} from its middle: no way ahead of it is kept free`);
  ok(c > 60 && cf > 5 && cf < 8, `a cart of 12 by 6 takes ${c} cells up to ${cf.toFixed(1)} from its middle: its whole body`);
  ok(p > n && pf > 6, `a person keeps the way ahead: ${p} cells, up to ${pf.toFixed(1)}`); }
{ const count = y => { const S = Plan.room(-30, -30, 30, 30, y, null, { x: 0, y, z: 0, wid: 8, units: [] }); let n = 0; for (let x = -28; x < 28; x++) for (let z = -28; z < 28; z++) if (at(S, x, z)) n++; return n; };
  WALK.w = { solid: (x, y, z) => y < 0, transp: new Uint8Array(4), get(x, y, z) { return y < 0 ? 1 : 0; }, cols: { get: () => ({ ready: true }) } }; const all = count(0);
  for (const y of [-1, 1, 2, 3]) ok(count(y) === all && all === 56 * 56, `written down ${y} cells off the ground: ${count(y)} of ${all} columns are room`);
  world(true); const R = room(0, H + 2); let deck = 0; for (let x = -30; x <= 30; x++) for (let z = -5; z <= 5; z++) if (at(R, x, z)) deck++; ok(deck === 61 * 11 && !out(R), `two cells over a deck: the deck is room (${deck} of ${61 * 11}), its rails are not`); }
console.log(bad.length ? bad.length + ' FAILED' : 'ok'); process.exit(bad.length ? 1 : 0);
