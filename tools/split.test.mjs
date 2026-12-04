// One concept, one way (docs/ARCHITECTURE.md "One concept, one way"): node tools/split.test.mjs   (--list prints the inventory)
// Anton (2026-12-02): the taxi should open the door the player gets in by, and he asked whether there are many more such inconsistencies in the game
// The same concept (getting into a vehicle, the height of the ground under a foot, whether a body fits somewhere, falling, sitting, a route,
// a network row, damage) must have one code path that every actor goes through: the player, a resident, a taxi, the police, a repair crew.
// An actor adds agency (what it wants and when), never a second way of doing the thing itself.
// This test is the inventory of the second ways still in the code and a ratchet that only lets their number go down:
//  1. every entry of SPLIT names a function that still exists (when one is folded into the shared way, delete its entry and lower the number),
//     and a function that was folded in (`gone`) does not come back;
//  2. the detectors (loops that scan down a column for the ground, places that integrate gravity) count no more than the ratchet says; the
//     file of a shared way is not counted (`home`: the column is walked in 71_ground.js and nowhere else);
//  3. tools/rules/ratchet.json: split.<concept> and split.<detector> may only go down.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();

// concept: the shared way (what every actor should go through), then the second ways ('file:function — who uses it')
const SPLIT = {
  enter: {
    seen: 'a person gets into or out of a vehicle',
    rule: 'to the way in, then the place. Drive.board / Drive.through: walk to the opening of the door of the seat (Drive.doorP), that door opens, then sit; the player, residents, police and builders. Walk.lead: the player led along points to the way in of a big vehicle (the gangway of a ship; the hall, the stairs and the aisle of a plane, then the seat by Drive.enter)',
    shared: ['78_drive.js:board', '78_drive.js:through', '78_drive.js:doorP', '70_walk.js:lead'],
    apart: [
      '74_town.js:board — bus passengers appear in a seat, no door',
      '79_law.js:ride — the prisoner of the SWAT team is winched up to their helicopter and carried by a rule of its own',
      '79_train.js:board — train passengers walk to the door of a coach by a path of their own',
      '79_coaster.js:ride — coaster riders appear in a seat',
      '81_net.js:aboard — other players in a vehicle: placed, no door',
    ],
    // the led walk was written out twice (the plane's, the ship's): it is Walk.lead
    gone: ['77_plane.js:walk', '77_ship.js:walk'],
  },
  ground: {
    seen: 'the height a foot or a wheel stands on (ground, floor, bridge deck)',
    rule: 'Ground (71_ground.js): the one finder of the standing height at (x, z) near y, for people, animals and wheels alike; who asks says what it needs as data (GROUND)',
    shared: ['71_ground.js:at', '71_ground.js:drop', '71_ground.js:top', '71_ground.js:sky', '71_ground.js:land', '71_ground.js:under', '71_ground.js:road', '71_ground.js:cell', '71_ground.js:roof', '71_ground.js:room'],
    apart: [],
    // the finders that were folded in (build 493): none may come back under its old name
    gone: ['72_fauna.js:drop', '74_town.js:ground', '78_drive.js:floor', '78_drive.js:bed', '78_roll.js:top', '78_rotor.js:floor', '79_arm.js:floor', '79_art.js:floor', '79_law.js:ground', '79_taxi.js:gnd'],
  },
  free: {
    seen: 'whether a body can stand at a place or move to it',
    rule: 'on foot, one step for everybody: Nav.feet with the body as data (step up and down, height, the water it wades), Nav.foot for a walker; a vehicle at a pose: Occ.free / Occ.solid; the column in the way of any body is looked at by Ground.hit',
    shared: ['71_nav.js:feet', '71_nav.js:foot', '71_nav.js:free', '71_occ.js:free', '71_occ.js:solid', '71_occ.js:foot', '71_occ.js:fit', '71_occ.js:stand'],
    apart: [
      '78_drive.js:free — a vehicle that moves, among the vehicles and the people: rectangles of its own (Drive.rects), not the bodies of Occ',
      '78_drive.js:worldFree — the ground near the wheels of a vehicle that moves and a sparse look over it',
      '77_hull.js:free — a hull that moves: six points of water, the vessels by their mass',
      '78_hitch.js:fits — a body that is dragged: its own points and its own step',
    ],
    // folded in (PR 2 of the refactor): animals, the residents' lots and the birds of a square ask Nav.feet; Ufo.free put an abductee down
    // and was never a test of a body (now Ufo.release)
    gone: ['72_fauna.js:foot', '76_life.js:feet', '79_plaza_life.js:free', '79_ufo.js:free'],
  },
  sit: {
    seen: 'a person sits on a bench, a chair, a seat',
    rule: 'Sit (the player\'s seat points in item meta) and one claim of a seat for anybody',
    shared: ['78_sit.js:sit'],
    apart: ['76_life.js:take — residents claim seats', '77_folk.js:claim — townsfolk claim benches', '74_town.js:seat — bus seats'],
  },
  path: {
    seen: 'the way from here to there',
    rule: 'Nav (on foot) and the road graph (on wheels) for everybody; a task only picks the goal',
    shared: ['71_nav.js:find', '73_pilot.js:plan'],
    apart: ['74_town.js:path — the street graph of town cars, apart from Navi.way', '77_folk_ways.js:route — townsfolk clock paths', '79_law.js:chase — police pursuit steering'],
  },
  row: {
    seen: 'how a moving thing is sent over the network',
    rule: 'one row of a mover (kind, seed, pose, occupants) for every vehicle and agent',
    shared: ['74_town.js:row'],
    apart: ['78_hitch.js:row — towed things', '77_plane.js:row — planes', '76_life.js:row — residents', '81_net.js:pose — players'],
  },
  harm: {
    seen: 'damage from a hit',
    rule: 'Crash: energy ½mv² of the hit decides the damage of any body',
    shared: ['78_crash.js:hit'],
    apart: ['79_boom.js:hurt — explosions', '79_law.js:harm — people hurt by people', '78_glide.js:hit — boards and skates'],
  },
  // (who still falls by a step of its own is counted by the detectors below: `gravity`, a speed that gravity is added to on the spot,
  // and `sink`, a height that comes down at a rate written on the spot. Until build 517 an animal came down at 22 cells a second, a
  // resident at 24 or 16, a townsperson and a parked car under a gravity of 45, and only the player, a rider and a vehicle under 62)
  drop: {
    seen: 'how a body with nothing under it comes down',
    rule: 'Drop (71_drop.js): one gravity of the world (GRAV, 00_util.js) and one step of falling; a body brings its height, its speed and the floor under it',
    shared: ['71_drop.js:under', '71_drop.js:v', '71_drop.js:to', '71_drop.js:feet'],
    apart: [],
  },
  // (vehicles come into the world through Spawn; animals, people and the player take the level they appear at from Spawn.life:
  // tools/spawn.test.mjs fails on any other door, on any maker of an animal it does not know and on a known place of people that
  // stops asking. What a track carries (a school of fish, a legend, the life of the night, townsfolk at the place of their hour, an
  // officer on the rope) is put by its track every frame, and the player at the start of a world is where they were left: named in
  // that test, not apart. What is still asked of the ground by a module for a body of its own is counted below: `stand`)
  spawn: {
    seen: 'where somebody appears in the world, and at which level',
    rule: 'Spawn (71_spawn.js): the place follows from the world and from the subject: its body (the door), its medium (water or a floor), what it belongs to (a way, a place, a track)',
    shared: ['71_spawn.js:level', '71_spawn.js:way', '71_spawn.js:on', '71_spawn.js:place', '71_spawn.js:track', '71_spawn.js:life'],
    apart: [],
  },
};
// detectors: second ways that are written inline rather than as a named function
const DETECT = {
  // (until build 493 it only saw a loop whose body began with `if (w.solid(` and counted 18; all of those went into Ground. The wider form
  // also sees a body that begins with `const id = w.get(`: the 7 left ask something else of the column (the soil under plants, the water
  // over a swimmer, every floor of it for a jump) and are next)
  scan: { seen: 'loops that walk down a column of blocks', home: '71_ground.js', re: /for \((?:let )?\w*[yY]\w* ?=[^;\n]*;[^;\n]*; ?\w*[yY]\w*--\)[^\n]{0,120}?(?:solid\(|\.get\()/g },
  // loops that look up a column (or through a box of cells) for something solid in the way of a body. The column is looked at by Ground.hit /
  // clear / room, with what the body goes through as data; the ones left ask more of each cell (water too, every second cell, a box)
  room: { seen: 'loops that look for solid cells in the way of a body by hand', home: '71_ground.js', re: /for \((?:let )?\w+ ?=[^;\n]*;[^;\n]*; ?\w+(?:\+\+| ?\+= ?\d+)\)[^\n]{0,80}?if \(!?(?:w\.)?solid\(/g },
  // the bricks of a column (col.ch: a number or 4096 ids for each 16 cells of height) walked by hand outside the land. A region is read by
  // Land.box (32_vox.js, docs/VOXTREE.md): the ones left are next, so the land can keep its bricks any way it likes
  // (the bricks are seen by who holds them, `c.ch`, `col.ch`, `gen(…).ch`, not by one spelling of a walk: `const ch = c.ch` hid seven)
  bricks: { seen: 'places that walk the bricks of a column by hand', home: '32_land.js', re: /\b(?:c|c0|col|g)\.ch\b|\)\.ch\b/g },
  // a column is kept packed or spread out as the land sees fit (32_cold.js): every read is the same over both forms, so nobody outside
  // asks which one it is, spreads one by hand or skips a packed one (the water once left packed columns dry, the minimap and the sea's
  // mask left them unread: packed was "far away" then, and is every idle column now)
  packed: { seen: 'places that spread a column, pack it or ask whether it is packed', home: '32_land.js', re: /(?<!Object)\.(?:thaw|freeze|cfree)\(|\b(?:col|c0)\.z\b(?! ?[-+*\/<>=!,;)\]])|[!&|] ?!?c\.z\b(?= ?[)?;&|])/g },
  gravity: { seen: 'places that integrate gravity', re: /\bvy\s*-=\s*[^;\n]*\b(?:dt|q|h)\b/g },
  // a height that comes down to a floor at a rate written on the spot (`Math.max(g, o.y - dt * 16)`): a fall with a law of its own. The
  // one left is not a fall: a climber on its 3D way lowers itself over an edge (72_etho.js walk3). On main before build 517 this saw 8
  // a way asked of a column with nothing known about who asks (`Ground.road(x, z)`): the highest way there, which is the wrong one
  // under a bridge and over a bore. Who is put somewhere brings its level, its road or its heading (Spawn, Ground.way); the ones left
  // are the helicopters and the officers of the police and the player put at home (79_law.js) and the look of a repair site (79_fix.js)
  bare: { seen: 'ways asked of a column with no level, no road and no heading', home: '71_ground.js', re: /\bGround\.road\([^,()]+,[^,()]+\)/g },
  // a floor asked of the blocks by a module outside the shared layer of the world (71_*: Ground, Nav, Occ, Drop, Spawn). Each one is a
  // step, a fall or a place of appearing with a rule of its own: the wheels of the player's vehicles (78_drive.js, 78_glide.js,
  // 78_susp.js), a walk along a path of its own (a ferry's gangway, a platform, a repair site), a work put on the ground. The known
  // places where somebody appears went into Spawn.life; this number only goes down
  stand: { seen: 'floors asked of the blocks outside the shared layer of the world', home: /^71_/, re: /\bGround\.(?:at|drop|under|land)\(/g },
  sink: { seen: 'heights that come down at a rate written on the spot', home: '71_drop.js', re: /Math\.max\(\s*[\w.\[\]]+,\s*[\w.]+\.y\s*-\s*(?:dt\s*\*\s*[\d.]+|[\d.]+\s*\*\s*dt|[\w.]+\s*\*\s*dt)/g },
};

const bad = [], say = s => bad.push(s), fn = (f, n) => new RegExp(`^\\s*${n}\\s*\\([^)\\n]*\\)\\s*\\{`, 'm').test(src(f));
const count = {};
for (const [k, C] of Object.entries(SPLIT)) {
  for (const e of [...C.shared, ...C.apart]) { const [f, n] = e.split(' — ')[0].split(':'); if (!files.includes(f)) say(`${k}: ${f} does not exist (${e})`); else if (!fn(f, n)) say(`${k}: no function ${n} in ${f}: if it went into the shared way, delete its entry in SPLIT and lower split.${k}`); }
  for (const e of C.gone || []) { const [f, n] = e.split(':'); if (files.includes(f) && fn(f, n)) say(`${k}: ${f} has a function ${n} again: it was folded into the shared way (${C.shared[0].split(':')[0]}), go through that`); }
  count['split.' + k] = C.apart.length;
}
// A function that is gone is not called from the tools either. Tests and screenshot recipes reach the game through `G` and one-letter
// names of its modules (`const T = G.Town` … `T.ground(x, z, y)`), which no check of the game's own source sees: build 493 took
// Town.ground away and a test that still called it through such a name failed only in the whole run.
{
  const here = path.join(ROOT, 'tools'), root = ROOT, tools = [...fs.readdirSync(here).filter(f => f.endsWith('.mjs')).map(f => path.join(here, f)), ...fs.readdirSync(path.join(here, 'shots')).filter(f => f.endsWith('.mjs')).map(f => path.join(here, 'shots', f))];
  const own = new Set(['split.test.mjs', 'ground.test.mjs']);   // this list, and the old finders kept as the reference the new one is compared with
  for (const [k, C] of Object.entries(SPLIT)) for (const e of C.gone || []) {
    const [f, n] = e.split(':'), M = f.slice(3, -3).replace(/^./, c => c.toUpperCase());
    for (const t of tools) {
      if (own.has(path.basename(t))) continue;
      const s = fs.readFileSync(t, 'utf8'), names = new Set([M, ...[...s.matchAll(new RegExp(`(?<![\\w$.])(\\w+) ?= ?(?:window\\.)?G\\.${M}\\b`, 'g'))].map(m => m[1])]);
      for (const a of names) if (new RegExp(`(?<![\\w$.])(?:G\\.)?${a}\\.${n}\\(`).test(s)) say(`${k}: ${path.relative(root, t)} calls ${M}.${n} (as ${a}.${n}), which went into the shared way (${C.shared[0].split(':')[0]})`);
    }
  }
}
const hits = {};
for (const [k, D] of Object.entries(DETECT)) { let n = 0; hits[k] = []; for (const f of files) { if (D.home instanceof RegExp ? D.home.test(f) : f === D.home) continue; const m = src(f).match(D.re); if (m) { n += m.length; hits[k].push(`${f} ${m.length}`); } } count['split.' + k] = n; }

const RF = path.join(ROOT, 'tools/rules/ratchet.json'), R = JSON.parse(fs.readFileSync(RF, 'utf8'));
for (const [k, n] of Object.entries(count)) {
  if (R[k] == null) say(`${k} has no number in tools/rules/ratchet.json: add "${k}": ${n}`);
  else if (n > R[k]) say(`${k} went up: ${n} > ${R[k]}. A second way of a shared concept was added: go through the shared one instead`);
  else if (n < R[k]) say(`${k} went down to ${n} (was ${R[k]}): good, lower it in tools/rules/ratchet.json`);
}
if (process.argv.includes('--list')) {
  let total = 0;
  for (const [k, C] of Object.entries(SPLIT)) { total += C.apart.length; console.log(`\n${k} (${C.seen}): ${C.apart.length} apart\n  shared: ${C.rule}`); for (const e of C.apart) console.log('  - ' + e); }
  for (const [k, D] of Object.entries(DETECT)) { total += count['split.' + k]; console.log(`\n${k} (${D.seen}): ${count['split.' + k]}\n  ${hits[k].join(', ')}`); }
  console.log(`\ntotal second ways: ${total}`);
}
if (bad.length) { console.error(bad.map(s => '✗ ' + s).join('\n')); process.exit(1); }
console.log('split ok: ' + Object.entries(count).map(([k, n]) => `${k.slice(6)} ${n}`).join(', '));
