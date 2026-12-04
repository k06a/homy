// @parts PART=1,2,3,4
// The inside of every building the town generators make, measured against the building codes (tools/inside.mjs: the blocks the game
// draws and the furniture the game puts in; docs/ARCHITECTURE.md "A building is as large as what is inside it needs").
// The report behind it: a timber town house four storeys high was 2.4 m wide outside, its stairs 0.4 m wide at 45 degrees, its rooms
// too small to turn in, and the storeys upstairs stood empty.
//   1  the arithmetic of the rule: Dwell.stairs, Dwell.fits (the least building that holds stairs to the codes and a room)
//   2  the measure catches the defect: the same towns made with stairs 3 cells wide and a tread of 1 are full of findings
//   3  the panel, seeds 1-6:  no stair narrower than 1.0 m, steeper than 27 degrees or with a tread missing; no room to live in
//   4  the panel, seeds 7-12: under 2.4 m, no storey without furniture or without stairs to it; rooms with too little furniture within BARE
//   node tools/inside.test.mjs [list]        GW=n another generator version, SEEDS=a,b other worlds, list: every finding printed
import path from 'node:path';
import { game } from './gen/load.mjs';
import { fakeLand } from './doors.test.mjs';
import { GW as GW0 } from './genv.mjs';
import { measure, buildings, lost, NEED } from './inside.mjs';
const E = process.env, PART = E.PART ? +E.PART : 0, list = process.argv[2] === 'list', GW = +(E.GW || GW0);
const SEEDS = [20261139, 20261140, 7, 123456, 99, 20261133, 4242, 31337, 555, 8080, 2718, 161803], SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
const BARE = .02;   // the share of rooms that may hold less furniture than a room wants (a room cut by doorways on three sides)
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else if (E.V) console.log('  ok ' + m); };
const land = (W, seed, n, gw = GW) => { const L = fakeLand(W); L.T = new W.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw }); L.opt = { gw }; return L; };
// the findings of the towns of some worlds: { by: kind → count, n: buildings, st: with stairs, rooms }
function panel(W, seeds, opt, gw) {
  const by = {}, R = { by, n: 0, st: 0, rooms: 0, worst: {} };
  for (const seed of seeds) {
    const L = land(W, seed, SEEDS.indexOf(seed) < 0 ? 0 : SEEDS.indexOf(seed), gw);
    const seen = new Set();
    for (const { s, P, b, d } of buildings(W, L)) {
      if (!seen.has(P)) { seen.add(P); for (const o of lost(W, P)) { by['storey.lost'] = (by['storey.lost'] || 0) + 1; if (list) console.log(`  seed ${seed} ${s.name} ${o.x0},${o.z0}..${o.x1},${o.z1}: storey.lost`); } }
      R.n++; if (d.st) R.st++; if (!b.out) for (const rm of d.rooms) R.rooms += rm.rs.length;
      for (const f of measure(W, L, s, P, b, d, opt)) {
        by[f.k] = (by[f.k] || 0) + 1; const w = R.worst[f.k]; if (!w || (typeof f.v === 'number' && f.v < w.v)) R.worst[f.k] = f;
        if (list) console.log(`  seed ${seed} ${s.name} (kind ${s.kind}) ${b.x0},${b.z0}..${b.x1},${b.z1} len ${d.len} dep ${d.dep} n ${d.n}: ${f.k} storey ${f.i}${f.t ? ' ' + f.t : ''} ${f.v} (${f.need})`);
      }
    }
  }
  return R;
}
const t0 = performance.now();
if (!PART || PART === 1) {
  const W = await game(), D = W.Dwell, s = D.stairs(18);
  ok(s.h1 === 8 && s.n1 === 8 && D.stairs(19).n1 === 9 && s.run === 8 * NEED.T + NEED.W && s.across === 2 * NEED.W + 2, `the stairs of a storey 3.6 m high: two flights of 8 treads of ${NEED.T} cells and a landing ${NEED.W} long, ${NEED.W} wide each (${JSON.stringify(s)})`);
  ok(D.fits(28, 27, 18) === 1 && D.fits(27, 27, 18) !== 1 && D.fits(28, 26, 18) === 0, 'the least house with its stairs along the back wall is 28 x 27 cells (5.6 x 5.4 m)');
  ok(D.fits(19, 41, 18) === 2 && D.fits(18, 41, 18) === 0 && D.fits(19, 40, 18) === 0, 'the least narrow house with its stairs along a side wall is 19 x 41 cells (3.8 x 8.2 m)');
  ok(D.fits(12, 30, 18) === 0 && D.fits(16, 24, 18) === 0, 'the houses of the report (2.4 and 3.2 m wide) hold no stairs');
  ok(D.roomy({ opt: { gw: W.ROOMY_GW } }) && !D.roomy({ opt: { gw: W.ROOMY_GW - 1 } }) && !D.roomy({}), 'the rule is on from its world version');
}
if (!PART || PART === 2) {
  // the measure on towns of the world version before the rule: narrow steep stairs and small rooms must be found (a measure that
  // finds nothing proves nothing)
  const W = await game(), R = panel(W, [SEEDS[2], SEEDS[3]], { bare: 1 }, W.ROOMY_GW - 1);
  ok(R.by['stair.width'] > 10 && R.by['stair.going'] > 10, `stairs under 1.0 m wide and at 45 degrees are found: ${R.by['stair.width'] | 0} narrow, ${R.by['stair.going'] | 0} steep among ${R.st} buildings with stairs`);
  ok(R.by['room.small'] > 0, `rooms under 2.4 m are found: ${R.by['room.small'] | 0}`);
}
for (const part of [3, 4]) if (!PART || PART === part) {
  const W = await game(), seeds = E.SEEDS ? E.SEEDS.split(',').map(Number) : SEEDS.slice((part - 3) * 6, (part - 2) * 6), R = panel(W, seeds), by = R.by;
  if (E.SEEDS && part === 4) continue;
  console.log(`  part ${part}: ${R.n} buildings, ${R.st} with stairs, ${R.rooms} rooms: ${JSON.stringify(by)}`);
  ok(R.st > 50, `the towns have buildings with upper storeys (${R.st})`);
  for (const k of ['stair.width', 'stair.going', 'stair.riser', 'stair.foot']) ok(!by[k], `${k}: ${by[k] | 0} (worst ${by[k] ? JSON.stringify(R.worst[k]) : '-'})`);
  ok(!by['room.small'], `rooms smaller than their kind wants: ${by['room.small'] | 0} (worst ${by['room.small'] ? JSON.stringify(R.worst['room.small']) : '-'})`);
  ok((by['built.cut'] | 0) <= Math.ceil(.005 * R.n), `planned buildings the world does not draw whole (at the edge of the ground of a settlement): ${by['built.cut'] | 0} of ${R.n}`);
  ok(!by['storey.lost'], `storeys on top of another building that no stairs reach (a door turned to a side the stairs do not serve): ${by['storey.lost'] | 0}`);
  ok(!by['storey.bare'], `storeys with rooms and no furniture: ${by['storey.bare'] | 0}`);
  ok((by['room.bare'] | 0) <= Math.ceil(BARE * R.rooms), `rooms with too little furniture: ${by['room.bare'] | 0} of ${R.rooms} (at most ${Math.ceil(BARE * R.rooms)})`);
}
console.log(`${fails ? 'FAILED' : 'ok'}: inside${PART ? ' part ' + PART : ''} (GW ${GW}) ${Math.round((performance.now() - t0) / 1000)} s`);
process.exit(fails ? 1 : 0);
