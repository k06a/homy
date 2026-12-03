// One way into the world (src/game/71_spawn.js; the level of a way: Ground.way in src/game/71_ground.js) without a browser:
//   node tools/spawn.test.mjs   (env SEEDS: worlds, R: cells round the home)
// Where a subject appears, and at which level it stays while no block is made under it, follows from the world and from the subject.
// A critic over worlds: three fixed seeds and one drawn anew on every run (printed: SEEDS=<it> runs it again). On every road of the
// network round the home, at every point of its profile and half-way between two, wherever the world lays that road (on the land, as a
// deck, as a bore):
//  1. a subject that keeps to the road by its level, by the road itself or by its heading alone is given the level of the road, with no
//     block made (the answer where the land is not loaded yet);
//  2. a car that drives the road from end to end by the level under its wheels (as every driver does: Ground.road(x, z, its own level))
//     never leaves it by more than 3 cells (a step of a wheel): over a bridge it stays on the deck, in a tunnel in the bore;
//  3. the rules before, kept here, are counted next to it. Until build 517: the land of the column, which under a deck is the river and
//     over a bore the mountain (a taxi that crossed a bridge whose blocks were not made yet came down to the water under it). From build
//     518 until this law: the land, or a deck of the road of the column no higher than a climb from the level (the bores, and a deck over another
//     road, were still missed).
// And the door:
//  4. Spawn alone opens it: Occ.add and Town.cars.push are called from 71_spawn.js (and 71_occ.js itself) only; who makes vehicles asks
//     Spawn; nobody takes the level of a driver from the land under it;
//  5. Spawn by itself: a hull is asked the water of its own place, a vehicle of the ways gets its level before its units are laid out
//     and before the door, one that is in the world already is left as it is, a track is entered once.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { load } from './roads.mjs';
import { GW } from './genv.mjs';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(ROOT, 'src/game'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const bad = [], say = s => { bad.push(s); if (bad.length <= 30) console.log('FAIL ' + s); };

// ---- 1..3: the critic ----
const X = load('var Walk = { w: null }, Town = { loaded: () => false };\n' + read('71_ground.js') + '\n;globalThis.XT = { Ground, Walk };');
const { Ground, Walk } = X.XT, RAD = +(process.env.R || 3000), drawn = (Date.now() % 2000000000) | 0;
const SEEDS = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : [20261129, 7, 5150, drawn];
const tot = { pts: 0, deck: 0, bore: 0, isle: 0, oldDeck: 0, oldBore: 0, mid: 0, twin: 0, drive: 0, seam: 0 }; let seam = '', twin = '', fixedTwin = 0;
for (const seed of SEEDS) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }); T.at(0, 0); Walk.w = { T };
  const st = { roads: 0, pts: 0, deck: 0, bore: 0, isle: 0, oldDeck: 0, oldBore: 0, mid: 0, twin: 0, drive: 0, seam: 0 }; let worst = 0;
  // does the world lay road r at this column, and how: 1 on the land, 2 as a deck, 3 as a bore (0: not there — the island of a
  // roundabout, a crossing that the other road carries)
  const laid = (r, x, z) => { Ground.land(x, z); if (T.tn && T.tnr === r) return 3; if (T.dk) for (const e of T.dk) if (e.r === r && e.d <= e.r.w + 1) return 2; return T.rdg && T.rdr === r ? 1 : 0; };
  for (const r of X.Roads.list(T, -RAD, -RAD, RAD, RAD, 1)) {
    if (r.cls > 4 || r.rail) continue; st.roads++;
    const at = (i, t) => [r.px[i] + (r.px[i + 1] - r.px[i]) * t, r.pz[i] + (r.pz[i + 1] - r.pz[i]) * t, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t, Math.atan2(r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i])];
    const where = (x, z) => `seed ${seed} road ${r.key} (class ${r.cls}) at ${Math.round(x)}, ${Math.round(z)}`;
    for (let i = 0; i < r.n - 1; i++) for (const t of [0, .5]) {
      const [x, z, hy, yaw] = at(i, t), k = laid(r, x, z); if (!k) { st.isle++; continue; }
      st.pts++; if (k === 2) st.deck++; if (k === 3) st.bore++;
      const old = Ground.land(x, z); if (Math.abs(old - hy) > 3) { if (k === 2) st.oldDeck++; if (k === 3) st.oldBore++; }
      { let dk = -1e9; if (T.dk) for (const e of T.dk) if (e.d <= e.r.w + 1 && (!T.rdr || e.r === T.rdr)) dk = Math.max(dk, Math.ceil(e.y)); if (Math.abs((dk <= hy + 3 ? Math.max(old, dk) : old) - hy) > 3) st.mid++; }   // (the rule from build 518 until this law)
      const a = Ground.road(x, z, hy), b = Ground.road(x, z, null, 0, { r }), c = Ground.road(x, z, null, 0, { yaw });
      // (on the land the level of a road is the land the generator lays for it. Where that is not its profile the world disagrees with
      // itself: a seam of the generator, counted and shown here, and the business of the tests of the roads: grade, seam)
      if (k === 1 && Math.abs(old - hy) > 1.5) { st.seam++; if (!seam) seam = `${where(x, z)}: the land is at ${old}, the profile of the road at ${hy.toFixed(1)}`; if (a !== old) say(`${where(x, z)}: on the land of a road the level is ${a.toFixed(1)}, the land is at ${old}`); }
      else if (Math.abs(a - hy) > 1.5) say(`${where(x, z)}: who keeps level ${hy.toFixed(1)} is given ${a.toFixed(1)} (${['', 'land', 'deck', 'bore'][k]})`);
      if (k > 1 && Math.abs(b - hy) > 1.5) say(`${where(x, z)}: who keeps to the road (${hy.toFixed(1)}) is given ${b.toFixed(1)} (${['', 'land', 'deck', 'bore'][k]})`);
      // (two ways along each other at one column, one over the other, cannot be told apart by a heading: where two roads of the network
      // lie on one line at two heights the world disagrees with itself. Counted and shown; it fails only in the fixed worlds)
      if (Math.abs(c - hy) > 1.5) { st.twin++; if (!twin) twin = `${where(x, z)}: the way along the heading is at ${c.toFixed(1)}, this road at ${hy.toFixed(1)}`; if (seed !== drawn || process.env.SEEDS) fixedTwin++; }
    }
    // the drive: a step of 4 cells, the level eased by half a step as the drivers ease theirs
    let y = null;
    for (let i = 0; i < r.n - 1; i++) for (let t = 0; t < 1; t += .25) {
      const [x, z, hy] = at(i, t), k = laid(r, x, z); if (!k || k === 1 && Math.abs(Ground.land(x, z) - hy) > 1.5) { y = null; continue; }   // (not laid, or a seam of the generator: the drive goes on behind it)
      if (y == null) y = hy; y += (Ground.road(x, z, y) - y) * .5;
      const d = Math.abs(y - hy); if (d > worst) worst = d; if (d > 3) { st.drive++; if (st.drive <= 3) say(`${where(x, z)}: a car driving the road is at ${y.toFixed(1)}, the road at ${hy.toFixed(1)}`); y = hy; }
    }
  }
  for (const k in tot) tot[k] += st[k];
  console.log(`seed ${seed}${seed === drawn && !process.env.SEEDS ? ' (drawn for this run)' : ''}: ${st.roads} roads, ${st.pts} points (${st.deck} on decks, ${st.bore} in bores; ${st.isle} where the road is not laid), a drive leaves its road by ${worst.toFixed(1)} cells at most; ` +
    `the heading alone misses ${st.twin}, the land is off the profile at ${st.seam}; the land alone missed ${st.oldDeck} of the decks and ${st.oldBore} of the bores, the rule of build 518 ${st.mid} points`);
}
if (seam) console.log(`note: ${tot.seam} points where the land of a road is not at its profile, the first: ${seam}`);
if (tot.deck < 200) say(`only ${tot.deck} points on decks in these worlds: the critic has nothing to look at`);
if (tot.oldDeck < tot.deck * .5) say(`the old rule kept in the test misses only ${tot.oldDeck} of ${tot.deck} deck points: it is not the rule that put a taxi under a bridge`);
if (twin) console.log(`note: ${tot.twin} points where the heading alone does not tell the way, the first: ${twin}`);
if (!process.env.SEEDS && fixedTwin > tot.pts * .005) say(`the heading alone misses ${fixedTwin} points of the fixed worlds`);

// ---- 4: the door is opened by Spawn alone ----
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')), code = f => read(f).replace(/\/\/[^\n]*/g, '');
for (const f of files) {
  const s = code(f);
  if (f !== '71_spawn.js' && f !== '71_occ.js' && /\bOcc\.add\(/.test(s)) say(`${f} opens the door itself (Occ.add): a vehicle comes into the world through Spawn (71_spawn.js)`);
  if (f !== '71_spawn.js' && f !== '71_occ.js' && (/\bTown\.cars\.push\(/.test(s) || f.startsWith('74_town') && /\bthis\.cars\.push\(/.test(s))) say(`${f} pushes into the street itself (Town.cars): Spawn.track for what a track carries, Spawn.way or Spawn.place for the rest`);
  if (/loaded\(x, z\) \? Ground\.under\(/.test(s)) say(`${f} takes the level of a driver from the land under it: Ground.road(x, z, its level) keeps it on its way`);
  if (f !== '71_spawn.js' && /\b[cu]\.y = Ground\.road\([^,()]+,[^,()]+\)/.test(s)) say(`${f} sets the level of a vehicle from a column with no level: Spawn.way, or Ground.road(x, z, its level)`);
}
const must = { '74_town.js': 5, '77_ferry.js': 2, '77_folk_cars.js': 1, '77_lift.js': 2, '77_plane.js': 2, '77_rent.js': 1, '77_ship.js': 1, '78_drive.js': 2, '78_hitch.js': 1, '79_coaster.js': 1, '79_farm.js': 2, '79_fix.js': 1, '79_law.js': 6, '79_slip.js': 1, '79_taxi.js': 3, '79_train.js': 1 };
for (const [f, n] of Object.entries(must)) { const m = (code(f).match(/\bSpawn\.(?:way|on|place|track|level)\(/g) || []).length; if (m < n) say(`${f} asks Spawn ${m} times, ${n} makers of vehicles are known there`); }

// ---- 5: Spawn by itself ----
{
  const ctx = vm.createContext({ console, Math }), log = [];
  vm.runInContext(VM_FAST + `var log = [], wl = 0, Town = { cars: [], place(c, dt) { log.push('place'); } },
    Occ = { hull: c => !!c.hull, rest(c, x, z) { return wl - .45; }, add(c, how) { log.push('door ' + how + ' y ' + c.y + ' units ' + c.units.map(u => u.y).join(',')); Town.cars.push(c); return c; } },
    Ground = { land(x, z) { wl = x; log.push('land ' + x); return 0; }, road(x, z, y, room, by) { log.push('road ' + [x, z, y, room, by.r || '-', by.yaw].join(' ')); return y == null ? 70 : y + .5; } },
    Navi = { at(l, s) { return { x: s, z: 2, yaw: 1 }; } };\n` + read('71_spawn.js') + '\n;globalThis.S = { Spawn, log, Town };', ctx);
  const { Spawn, log: L, Town } = ctx.S, car = o => { const c = { x: 5, z: 6, yaw: .5, y: 64, ...o }; c.units = [c, { y: 64 }]; return c; }, eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) say(`${what}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`); };
  let c = car(); Spawn.way(c, 'must'); eq('a car of the ways', [...L], ['road 5 6  1 - 0.5', 'place', 'door must y 70 units 70,70']); L.length = 0;
  Spawn.way(c, 'must'); eq('one that is in the world already', [...L], []);
  c = car(); Spawn.way(c, 'fit', { y: 80, r: 'R', put: () => L.push('put') }); eq('by its level and its road, laid out by its maker', [...L], ['road 5 6 80 1 R 0.5', 'put', 'door fit y 80.5 units 80.5,80.5']); L.length = 0;
  c = car(); Spawn.on(c, {}, 33, 'must'); eq('on a line', [...L], ['road 33 2  1 - 1', 'place', 'door must y 70 units 70,70']); L.length = 0;
  c = car({ hull: 1, x: 90 }); Spawn.place(c, 'fit'); eq('a hull at its place', [...L], ['land 90', 'place', 'door fit y 89.55 units 89.55,89.55']); L.length = 0;
  c = car(); Spawn.place(c, 'skip', 71); eq('a car of a place', [...L], ['place', 'door skip y 71 units 71,71']); L.length = 0;
  c = car({ y: 66 }); Spawn.place(c, 'must'); eq('left where it was', [...L], ['place', 'door must y 66 units 66,64']); L.length = 0;
  const n = Town.cars.length; c = car(); Spawn.track(c); Spawn.track(c); eq('a track is entered once', Town.cars.length, n + 1);
}

console.log(bad.length ? `FAILED: ${bad.length}` : `ok: ${tot.pts} points of the roads of ${SEEDS.length} worlds keep their way with no block made (${tot.deck} on decks, ${tot.bore} in bores; the land alone missed ${tot.oldDeck} and ${tot.oldBore} of them, the rule of build 518 ${tot.mid} points); Spawn alone opens the door`);
process.exit(bad.length ? 1 : 0);
