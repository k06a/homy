// Everything that moves goes through one pipeline (src/game/73_veh.js, docs/ARCHITECTURE.md "Everything that moves"): node tools/movers.test.mjs
// No browser. Fails when:
//  1. a vehicle the game knows (TOWN_VEH, DRIVE_TOP, VCLS_ID, TOWN_KINDS, the cars of the generator) has no archetype in VEH;
//  2. the traits of VEH answer differently from the lists of names they replaced (kept here as they were in build 455; the planes of other kinds are planes);
//  3. a file puts something into Town.cars or Fauna.list, or places members of the night life, and no row of MOVERS names it;
//     a branch of Town.update's dispatch has no row; a row names a file that does not exist;
//  4. the ratchet (tools/rules/ratchet.json) went up: the movers with debt (not on the one physics of their body, or with nobody at the
//     controls) and the checks by name of a vehicle in the code (`.kind === 'plane'`). They may only go down: when one goes down, lower
//     the number in the file in the same PR (the test says so).
// --list prints the inventory: every mover, its physics, its agent, its task, its owner.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
const { CAR } = await import(pathToFileURL(path.join(ROOT, 'build/items/71_cars.mjs')));
const { VEH, Veh, MOVERS, Movers, MOVE_PHYS, MOVE_AGENT } = new Function('CAR', src('73_veh.js') + '\nreturn { VEH, Veh, MOVERS, Movers, MOVE_PHYS, MOVE_AGENT };')(CAR);
const bad = [], say = s => bad.push(s);

// ---- 1. every vehicle has an archetype ----
const names = new Set(Object.keys(CAR.cat));
const block = (f, re) => { const m = src(f).match(re); if (!m) throw new Error(`cannot find ${re} in ${f}: update tools/movers.test.mjs`); return m[1]; };
for (const m of block('74_town.js', /const TOWN_VEH = \{([\s\S]*?)\n\};/).matchAll(/(?:^|[\s,{])([a-z_]+): \{ (?:wr|hip|seats)\b/g)) names.add(m[1]);
for (const m of block('74_town.js', /const TOWN_KINDS = (\[[^\n]*\]);/).matchAll(/\['([a-z_]+)'/g)) names.add(m[1]);
for (const m of block('73_vcls.js', /const VCLS_ID = (\{[^}]*\})/).matchAll(/([a-z_]+): '[a-z]+'/g)) names.add(m[1]);
for (const m of block('78_drive.js', /for \(const id of \[([^\]]*)/).matchAll(/'([a-z_]+)'/g)) names.add(m[1]);
for (const n of names) if (!VEH[n]) say(`no archetype for the vehicle '${n}': add it to VEH in src/game/73_veh.js`);

// ---- 2. the traits answer as the lists of names did (build 413) ----
const OLD = {
  dry: n => ['boat', 'ferry', 'ship', 'dragon', 'plane', 'train', 'coaster', 'lift', 'plane_prop', 'plane_sea', 'rowboat', 'kayak'].includes(n),   // Drive.sunk (kinds and ids)
  solo: n => ['bicycle', 'kick_scooter', 'escooter', 'horse', 'unicorn', 'camel', 'dragon', 'rowboat', 'kayak'].includes(n),   // Drive.solo (ids)
  steed: n => ['horse', 'unicorn', 'camel'].includes(n),   // Drive.steed
  roam: n => ['dragon', 'plane', 'plane_prop', 'plane_sea', 'ship', 'train', 'coaster', 'lift'].includes(n),   // Town.update: never dropped by distance
  apart: n => ['dragon', 'plane', 'plane_prop', 'plane_sea', 'ship', 'train', 'coaster', 'lift', 'ski', 'ferry', 'boat'].includes(n),   // Town.rows: not in the rows of the street
  fly: n => ['dragon', 'plane', 'plane_prop', 'plane_sea'].includes(n),   // Drive.leave / Drive.aim
  unlit: n => ['plane', 'plane_prop', 'plane_sea'].includes(n),   // Lamps.engine
};
const items = new Set([...names, 'boat', 'ferry', 'ship', 'dragon', 'plane', 'train', 'coaster', 'lift', 'ski', 'plane_prop', 'plane_sea', 'rowboat', 'kayak', 'horse', 'unicorn', 'camel', 'bicycle', 'kick_scooter', 'escooter']);
for (const n of items) for (const t in OLD) {
  // the new traits may only add a name that the old lists forgot and that is the same thing (the riders kind is a horse; the town's
  // kinds of solo bikes); everything the old lists said must still hold
  const was = OLD[t](n), is = Veh.has(n, t);
  if (was && !is) say(`VEH lost '${t}' for '${n}' (the code before 73_veh.js had it)`);
  const ok = { solo: ['bike', 'scoot', 'rider', 'skateboard', 'longboard', 'roller_skates'], steed: ['rider'] }[t] || [];
  if (!was && is && !ok.includes(n)) say(`VEH gives '${t}' to '${n}', which the code before 73_veh.js did not: check every place that asks for '${t}'`);
}

// ---- 3. every mover is in the register ----
const named = new Set(MOVERS.flatMap(m => m.src));
for (const f of named) if (!files.includes(f)) say(`MOVERS names ${f}, which does not exist`);
for (const f of files) {
  if (f === '73_veh.js') continue; const s = src(f);
  const makes = /Town\.cars\.push\(|Spawn\.(?:way|on|place|track)\(|Fauna\.list\.push\(|Night\.place(\.call)?\(/.test(s)   // (a vehicle comes into the world through Spawn, 71_spawn.js)
    || f === '74_town.js' && /this\.cars\.push\(/.test(s);
  if (makes && !named.has(f) && !/@not-a-mover/.test(s)) say(`${f} puts something that moves into the world and no row of MOVERS (src/game/73_veh.js) names it`);
}
const disp = block('74_town.js', /\n(\s+if \(c\.mode === 'ferry'\)[^\n]*)/);
const modes = new Set(MOVERS.map(m => m.mode).filter(Boolean));
for (const m of disp.matchAll(/c\.mode (?:===|!==) '([a-z]+)'/g)) if (!modes.has(m[1])) say(`Town.update moves the mode '${m[1]}' and no row of MOVERS has it`);
for (const m of MOVERS) {
  if (m.body !== '*' && !MOVE_PHYS[m.body]) say(`mover ${m.id}: no physics for the body '${m.body}'`);
  if (m.body !== '*' && !MOVE_AGENT[m.body]) say(`mover ${m.id}: no agent for the body '${m.body}'`);
  // a special job (taxi fares, police chases, repairs) is a task of the shared agent: with a bypass of the shared rules it is debt with an
  // owner, never a design (Anton, 2026-12-02)
  if (m.task && m.agent !== 'none' && m.body !== '*' && !MOVE_AGENT[m.body].includes(m.agent)) say(`mover ${m.id}: its task '${m.task}' has an agent of its own ('${m.agent}'): make it a task of ${MOVE_AGENT[m.body].join('/')}`);
  if (Movers.debt(m) && !m.owner) say(`mover ${m.id} has debt (${m.phys}, agent ${m.agent}) and no owner`);
}

// ---- 4. the ratchet ----
const debt = Movers.list();
const vre = new RegExp(`\\.(?:id|kind) *[!=]== *'(${[...new Set([...Object.keys(VEH), ...names])].join('|')})'`, 'g');
const checks = {}; let nchk = 0;
for (const f of files) { if (f === '73_veh.js') continue; const n = (src(f).match(vre) || []).length; if (n) { checks[f] = n; nchk += n; } }
const RF = path.join(ROOT, 'tools/rules/ratchet.json'), R = JSON.parse(fs.readFileSync(RF, 'utf8'));
const now = { 'movers.debt': debt.length, 'movers.namechecks': nchk }, lower = [];
for (const k in now) {
  if (R[k] == null) { say(`tools/rules/ratchet.json has no '${k}': add it (${now[k]})`); continue; }
  if (now[k] > R[k]) say(`${k} went up: ${R[k]} → ${now[k]}. Use the archetypes (Veh.has, Veh.body) and the pipeline instead of a new special case`);
  else if (now[k] < R[k]) lower.push(`${k}: ${R[k]} → ${now[k]}`);
}

if (process.argv.includes('--list')) {
  for (const m of MOVERS) console.log(`${Movers.debt(m) ? '✗' : '✓'} ${m.id.padEnd(12)} ${m.body.padEnd(7)} ${m.phys.padEnd(6)} ${m.agent.padEnd(7)} ${(m.task || '').padEnd(32)} ${(m.owner || '').padEnd(48)} ${m.what}`);
  console.log('\nname checks by file:', JSON.stringify(checks));
}
console.log(`movers: ${MOVERS.length}, with debt ${debt.length} (${debt.map(m => m.id).join(', ')}); checks by vehicle name in the code: ${nchk}; archetypes: ${Object.keys(VEH).length}`);
if (lower.length) console.log(`the ratchet can go down, lower it in tools/rules/ratchet.json: ${lower.join(', ')}`);
if (bad.length) { for (const b of bad) console.log('✗ ' + b); console.log('FAIL'); process.exit(1); }
console.log('ok');
