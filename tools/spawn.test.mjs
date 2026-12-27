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
//  4b. who makes an animal asks Spawn.life for its level, or is named with what its place follows from (a track, a place);
//  5. Spawn by itself: a hull is asked the water of its own place, a vehicle of the ways gets its level before its units are laid out
//     and before the door, one that is in the world already is left as it is, a track is entered once;
//  6. somebody alive (Spawn.life) over a small world of blocks with the real Ground, Occ and Nav: the water of its own place (a
//     mountain lake after the sea was asked), the air over land and water, the dry floor nearest to its level (under a crown and under
//     a roof, in a burrow under a hill), free for its body (a wall, a car), nobody where the land is not made.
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

// who makes an animal asks Spawn.life for its level (so many times at least), or is named here with what its place follows from
const lifeOf = { '72_fauna.js': 6, '72_herd.js': 1, '79_pen.js': 2, '78_drive.js': 1 };
// people and the player: the places where somebody appears on foot ask the same Spawn.life (so many times at least in a file)
const manOf = { '76_life.js': [2, 'a resident at the door of their home'], '79_law.js': [3, 'officers out of their car, the player brought home, the player in the cell'], '79_fix.js': [1, 'a repair crew out of its truck'],
  '79_fire.js': [1, 'a fire crew seen from afar'], '79_train.js': [1, 'passengers on a platform'], '81_net.js': [2, 'a player who joins a shared world'], '79_pen.js': [2, 'the keeper of a pen'] };
for (const [f, [n, who]] of Object.entries(manOf)) { const m = (code(f).match(/\bSpawn\.life\(/g) || []).length; if (m < n) say(`${f} asks Spawn.life ${m} times, ${n} places where somebody appears are known there (${who})`); }
// what is no place of appearing though somebody is put there: a function named here must still exist, and says what the place follows from
const manBy = { '77_folk.js:place': 'a track: the hour of the day is their pose every frame (Folk.state)', '79_law.js:swat': 'a track: the rope of the helicopter carries them down',
  '70_walk.js:enter': 'a place: the player is where they were left, or at the door the plan of the home gives' };
for (const k of Object.keys(manBy)) { const [f, n] = k.split(':'); if (!new RegExp(`^\\s*${n}\\s*\\([^)\\n]*\\)\\s*\\{`, 'm').test(code(f))) say(`${k} is named as ${manBy[k]} and does not exist any more: take it out of the list`); }
// what a maker sets in the world it sets before who appears there: a body asks the world as it is made, and a thing never asks who
// stands in its place (World.canPlace knows cells, not bodies). The kennel of a new home goes down before its dog
{ const s = code('72_fauna.js'), a = s.indexOf('  starter(m, P) {'), t = a < 0 ? '' : s.slice(a, s.indexOf('\n  },', a)), k = t.indexOf('addInst('), d = t.indexOf("put('pet_dog'");
  if (k < 0 || d < 0) say('Fauna.starter no longer sets a kennel and a dog as this rule knows them: look at the order again and rewrite it');
  else if (k > d) say('Fauna.starter sets the kennel after the dog: it may come down on the dog (the thing first, then who appears by Spawn.life)'); }
// nobody on foot takes the level they appear at from the ground by hand any more where they did
for (const [f, re, who] of [['76_life.js', /settle\(a\) \{[^\n]*\n[^\n]*Ground\.at\(/, 'a resident'], ['81_net.js', /spawnFor\(w\) \{[\s\S]{0,900}?Ground\.(?:at|under)\(/, 'a player who joins'], ['79_law.js', /Drive\.board\([^;\n]*Ground\.road\(/, 'an officer out of the car'], ['79_fix.js', /Drive\.board\([^;\n]*Ground\.road\(/, 'a crew out of its truck']])
  if (re.test(code(f))) say(`${f}: ${who} takes the level from the ground by hand again: Spawn.life (71_spawn.js)`);
const lifeBy = { '72_aqua.js': 'a track: the school is its pose every frame', '72_legend.js': 'a track: the legend is its pose every frame', '72_night.js': 'a track: the program of the night is its pose every frame',
  '81_net.js': 'a track: the device of its owner is its pose', '70_walk.js': 'a place: the player set the animal there (Fauna.adopt)' };
for (const f of files) {
  const s = code(f), mk = (s.match(f === '72_fauna.js' ? /\bthis\.make\(/g : /\bFauna\.(?:make|adopt)\(/g) || []).length, ask = (s.match(/\bSpawn\.life\(/g) || []).length;
  if (mk && lifeOf[f] == null && !lifeBy[f]) say(`${f} makes an animal and is not known here: its level comes from Spawn.life (71_spawn.js), or the file is named with what its place follows from`);
  if (lifeOf[f] != null && ask < lifeOf[f]) say(`${f} asks Spawn.life ${ask} times, ${lifeOf[f]} places where an animal appears are known there`);
  if (mk && /Ground\.drop\([^;\n]*\bT\.at\(/.test(s)) say(`${f} looks for the floor of an animal from the land by hand: Spawn.life`);
  if (mk && /\bmake\([^;\n]*\bWL\b/.test(s)) say(`${f} writes the level of an animal from the water level by hand (whose column was asked last?): Spawn.life`);
}

// ---- 5: Spawn by itself ----
{
  const ctx = vm.createContext({ console, Math }), log = [];
  vm.runInContext(VM_FAST + `var log = [], wl = 0, kept = 0, Town = { cars: [], keptAt: () => !!kept, place(c, dt) { log.push('place'); } },
    Occ = { hull: c => !!c.hull, rest(c, x, z) { return wl - .45; }, add(c, how) { log.push('door ' + how + ' y ' + c.y + ' units ' + c.units.map(u => u.y).join(',')); Town.cars.push(c); return c; } },
    Ground = { land(x, z) { wl = x; log.push('land ' + x); return 0; }, road(x, z, y, room, by) { log.push('road ' + [x, z, y, room, by.r || '-', by.yaw].join(' ')); return y == null ? 70 : y + .5; } },
    Navi = { at(l, s) { return { x: s, z: 2, yaw: 1 }; } };\n` + read('71_spawn.js') + '\n;globalThis.S = { Spawn, log, Town };', ctx);
  const { Spawn, log: L, Town } = ctx.S, car = o => { const c = { x: 5, z: 6, yaw: .5, y: 64, ...o }; c.units = [c, { y: 64 }]; return c; }, eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) say(`${what}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`); };
  let c = car(); Spawn.way(c, 'must'); eq('a car of the ways', [...L], ['road 5 6  1 - 0.5', 'place', 'door must y 70 units 70,70']); L.length = 0;
  Spawn.way(c, 'must'); eq('one that is in the world already', [...L], []);
  c = car(); Spawn.way(c, 'fit', { y: 80, r: 'R', put: () => L.push('put') }); eq('by its level and its road, laid out by its maker', [...L], ['road 5 6 80 1 R 0.5', 'put', 'door fit y 80.5 units 80.5,80.5']); L.length = 0;
  c = car(); Spawn.on(c, {}, 33, 'must'); eq('on a line', [...L], ['road 33 2  1 - 1', 'place', 'door must y 70 units 70,70']); L.length = 0;
  ctx.kept = 1; c = car(); eq('nobody new in a lane kept free (74_town_kept.js)', [Spawn.way(c, 'skip'), Spawn.way(car(), 'fit'), Town.cars.includes(c)], [null, null, false]); L.length = 0;
  c = car(); Spawn.way(c, 'must'); eq('but who must be there is', Town.cars.includes(c), true); ctx.kept = 0; L.length = 0;
  c = car({ hull: 1, x: 90 }); Spawn.place(c, 'fit'); eq('a hull at its place', [...L], ['land 90', 'place', 'door fit y 89.55 units 89.55,89.55']); L.length = 0;
  c = car(); Spawn.place(c, 'skip', 71); eq('a car of a place', [...L], ['place', 'door skip y 71 units 71,71']); L.length = 0;
  c = car({ y: 66 }); Spawn.place(c, 'must'); eq('left where it was', [...L], ['place', 'door must y 66 units 66,64']); L.length = 0;
  const n = Town.cars.length; c = car(); Spawn.track(c); Spawn.track(c); eq('a track is entered once', Town.cars.length, n + 1);
}

// ---- 6: somebody alive (Spawn.life) over a small world of blocks, with the real Ground, Occ and Nav ----
// Columns along x (z = 0): what is in them is said here, and what the law has to answer. The rule before (the first floor from 8 cells
// over the land down, water looked for at the level of the column somebody asked last) is kept here and counted next to it.
let lifeN = 0, lifeOld = 0, lifeCmp = 0;
{
  const ctx = vm.createContext({ console, Math });
  vm.runInContext(VM_FAST + `var WL = 60, LG = 64, DRIVE_STEP = 2, RD_STEP = 4, TAU = Math.PI * 2, PH = 8.6, MAT = { leaves: 7, petal: 8, biolum: 9 }, CRASH_DUST = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    var cells = new Map(), lands = new Map(), unmade = new Set(), ways = new Set(), K = (X, Y, Z) => X + ',' + Y + ',' + Z;
    var w = { get: (X, Y, Z) => cells.get(K(X, Y, Z)) || 0, solid: (X, Y, Z) => { const id = cells.get(K(X, Y, Z)); return id === 1 || id === 3; }, transp: [0, 0, 2, 1], pm: [0, 1, 2, 7],
      T: { q: 0, rd: 0, lk: 0, road: x => ways.has(x) ? 1 : 0, deck: () => 0, at(x, z) { const l = lands.get(Math.floor(x)) || [70, 60]; WL = l[1]; this.wl = l[1]; return l[0]; } } };
    var Shape = { lift: () => 0, h: () => 1 }, Walk = { w, p: { x: 1e6, y: 0, z: 0 }, ride: null }, Town = { cars: [], loaded: (x, z) => !unmade.has(Math.floor(x)), nearU: (u, x, z) => Math.abs(u.x - x) < 4 && Math.abs(u.z - z) < 4, topU: () => 4 },
      Drive = { inside: (u, ux, uz, yaw, x, z) => Math.abs(ux - x) < 3 && Math.abs(uz - z) < 3 }, Fauna = { list: [], loaded: (x, z) => Town.loaded(x, z) };
    // a column: stone up to land - 1 (from 40), then water up to its level - 1, then what is said: [y, id] cells (1 stone, 2 water, 3 leaves, 0 air)
    var col = (X, land, wl, more) => { lands.set(X, [land, wl]); for (const Z of [-1, 0, 1]) { for (let Y = 40; Y < land; Y++) cells.set(K(X, Y, Z), 1); for (let Y = land; Y < wl; Y++) cells.set(K(X, Y, Z), 2); if (Z === 0) for (const [y, id] of more || []) id ? cells.set(K(X, y, Z), id) : cells.delete(K(X, y, Z)); } };\n`
    + read('71_ground.js') + '\n' + read('71_nav.js') + '\n' + read('71_occ.js') + '\n' + read('71_spawn.js') + '\n;globalThis.S = { Spawn, Ground, col, w, unmade, ways, Town, cells, K, get WL() { return WL; } };', ctx);
  const { Spawn, Ground, col, w, unmade, ways, Town, cells, K } = ctx.S;
  const cow = { id: 'cow', model: { size: [10, 12, 22] }, meta: { animal: { move: 'walk' } } }, duck = { id: 'duck', model: { size: [3, 3, 4] }, meta: { animal: { move: 'swim' } } },
    crow = { id: 'crow', model: { size: [3, 2, 3] }, meta: { animal: { move: 'fly' } } }, man = { id: 'npc', model: { size: [4, 34, 4] } };
  // the rule before: the first floor from 8 over the land of the generator down (a crown, a roof), water at the level asked last
  const old = (it, x) => { const g = Math.floor(w.T.at(x, 0)), mv = it.meta.animal.move; if (mv === 'swim') return null; const y = Ground.drop(x, 0, g + 8, 14); return y == null || w.get(Math.floor(x), y + 1, 0) === 2 ? null : y; };
  const ask = (what, it, X, o, want, was) => { lifeN++; const x = X + .5, got = Spawn.life(it, x, .5, o); if (got == null ? want != null : want == null || Math.abs(got - want) > 1e-9) say(`somebody alive, ${what}: ${got}, expected ${want}`);
    if (was !== undefined) { lifeCmp++; const b = old(it, x); if (b !== was) say(`somebody alive, ${what}: the rule before gives ${b} here, the test says ${was}`); if (b !== want) lifeOld++; } };
  col(0, 70, 60); ask('a cow on open land', cow, 0, null, 70, 70); ask('a duck on dry land', duck, 0, null, null); ask('a crow over the land', crow, 0, { alt: 12 }, 82); ask('a crow over its nest', crow, 0, { y: 91, alt: 4 }, 95);
  col(1, 50, 60); ask('a duck on the sea', duck, 1, null, 59.88); ask('a fish in the sea', duck, 1, { deep: 2.5 }, 57.5); ask('a cow in the sea', cow, 1, null, null, null); ask('a crow over the water', crow, 1, { alt: 5 }, 65);
  // (the water of its own place: the column asked last was the sea at 60, the lake lies at 100)
  col(2, 90, 100); w.T.at(1.5, 0); ask('a duck on a mountain lake after the sea was asked', duck, 2, null, 99.88);
  col(3, 59, 60); ask('a cow in water a cell deep', cow, 3, null, 59, 59);
  col(4, 58, 60); ask('a cow in water two cells deep', cow, 4, null, null, null);
  col(5, 70, 60, [[73, 3], [74, 3], [75, 3], [76, 3]]); ask('a cow under a crown stands on the ground', cow, 5, null, 70, 77);
  col(6, 70, 60, [[76, 1]]); ask('a cow under a roof stays under it', cow, 6, null, 70, 77);
  col(7, 70, 60, [[71, 1]]); ask('a cow where the land is built over stands on what is built', cow, 7, null, 72, 72);
  col(8, 80, 60, [[72, 0], [73, 0], [74, 0], [75, 0]]); for (const Z of [-1, 1]) for (let y = 72; y < 76; y++) cells.delete(K(8, y, Z)); ask('a fox of a burrow under a hill: the floor of its home', cow, 8, { y: 72 }, 72); ask('and a passer-by on the hill over it', cow, 8, null, 80, 80);
  col(9, 70, 60); cells.set(K(10, 70, 0), 1); cells.set(K(10, 71, 0), 1); col(10, 72, 60);
  { lifeN++; const got = Spawn.life(cow, 9.8, .5), free = Spawn.life(cow, 9.8, .5, { body: 0 }); if (got != null || free !== 70) say(`somebody alive, a cow with its side in a wall: ${got} (expected nobody), and where the place is its own ${free} (expected 70)`); }
  col(11, 70, 60); Town.cars.push({ kind: 'car', units: [{ x: 11.5, z: .5, y: 70, ht: 6, yaw: 0, len: 11 }] }); ask('a cow where a car stands', cow, 11, null, null); ask('a mount that becomes an animal again where it stands', cow, 11, { y: 70, body: 0 }, 70); Town.cars.length = 0;
  col(12, 70, 60); unmade.add(12); ask('a cow where the land is not made yet', cow, 12, null, null); ask('a duck there', duck, 12, null, null); ask('a crow there', crow, 12, { alt: 9 }, null);
  col(13, 70, 60, [[69, 0], [68, 0], [67, 0], [66, 0], [65, 0], [64, 0], [63, 0], [62, 0]]); ask('a cow over a pit eight cells deep', cow, 13, null, null);
  col(14, 70, 60, [[78, 1]]); ask('a person under a ceiling', man, 14, null, 70); col(15, 70, 60, [[75, 1]]); ask('a person where the ceiling is too low for them stands on it', man, 15, null, 76);
  // a low bush: leaves are no floor, and no body is put into them; the place that is its own already (the door of a lair of leaves) is
  col(22, 70, 60, [[70, 3], [71, 3]]); ask('a hen where a low bush stands: nobody', cow, 22, null, null); ask('and a hedgehog at the door of its lair of leaves', cow, 22, { y: 70, body: 0 }, 70);
  // a way of vehicles (Ground.drive): an animal on legs that belongs to no place does not appear on it; one whose place it is (a mount
  // let go where it stands), a bird, a person out of a car do
  col(23, 70, 60); ways.add(23); ask('a stray dog on a carriageway: nobody', cow, 23, null, null, 70); ask('a mount let go on a carriageway', cow, 23, { y: 70, body: 0 }, 70); ask('a crow over a carriageway', crow, 23, { alt: 6 }, 76); ask('a person on a carriageway', man, 23, null, 70);
  // people with no item of their own (a resident of a plan, a player who joins): a person, on foot
  col(16, 70, 60); ask('a person of a plan (no item) on open land', null, 16, null, 70); ask('at the door of a home two cells over the land', null, 16, { y: 72, body: 0 }, 70);
  // a pond of a garden: the generator has no water there (its level is 60 under land at 70), the blocks have: a duck asked at the level of the garden is on the pond
  col(17, 69, 60, [[69, 2]]); ask('a duck on a pond of a garden', duck, 17, { y: 70 }, 69.88); ask('a duck there by the water of the generator alone', duck, 17, null, null); ask('a duck asked at a dry garden', duck, 16, { y: 70 }, null);
  // a platform five cells over the bed of the rails: one who waits is on the platform, never on the bed beside it
  col(18, 75, 60); col(19, 70, 60); ask('one who waits, on the platform', null, 18, { y: 75, near: 3, body: 0 }, 75); ask('one who waits where the platform is not built: nobody (the record of the station answers)', null, 19, { y: 75, near: 3, body: 0 }, null); ask('and with no such bound the bed of the rails is a floor', null, 19, { y: 75, body: 0 }, 70);
  // seen from afar: the land of the generator where no block is made, and where no floor is found
  col(20, 70, 60); unmade.add(20); ask('a crew at a fire on the horizon, the land not made', null, 20, { body: 0, far: 1 }, 70); unmade.delete(20); ask('and the same crew when it is made', null, 20, { body: 0, far: 1 }, 70);
  // on a way: the level of the way, made or not (Ground.road): somebody out of a car stands where the car stands
  col(21, 70, 60); ask('an officer out of the car, the blocks made', null, 21, { y: 70, way: 1 }, 70); unmade.add(21); ask('and the blocks not made', null, 21, { y: 70, way: 1 }, 70);
}

console.log(bad.length ? `FAILED: ${bad.length}` : `ok: ${tot.pts} points of the roads of ${SEEDS.length} worlds keep their way with no block made (${tot.deck} on decks, ${tot.bore} in bores; the land alone missed ${tot.oldDeck} and ${tot.oldBore} of them, the rule of build 518 ${tot.mid} points); Spawn alone opens the door; somebody alive: ${lifeN} places asked, the rule before answers ${lifeOld} of the ${lifeCmp} it is compared at otherwise (a crown, a roof)`);
process.exit(bad.length ? 1 : 0);
