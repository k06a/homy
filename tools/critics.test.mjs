// @parts RUN=p0,p1,p2,rand
// The critics of the world generators: node tools/critics.test.mjs      (no build, no browser: the whole game in a Node vm, as a worker has it)
// A critic looks at a made world and lists what must never be there (docs/ARCHITECTURE.md "Critics of the worlds"): a town no vehicle
// can drive to, a wall or a tree on a road, a road under water, a step a wheel does not climb, a sea lane through a bridge. Every run
// makes the worlds of a small fixed panel of seeds AND one world of a seed nobody has seen: the seed is drawn anew each run and printed,
// and SEED=<n> makes that world again. The map has no end, so a critic looks at the home and at squares far from it, drawn from the seed.
//   reach — tools/critics/reach.mjs: from the home to every settlement, station, airport and port around, a car on the real blocks
//   roads — tools/critics/roads.mjs: every road of the squares, as the generator answers and as it is built
//   rails — tools/critics/rails.mjs: every track of the squares, as the generator answers, and what stands on it
//   towns — tools/critics/towns.mjs: the plan of every settlement of the squares, as a resident and a driver use it
//   homes — tools/critics/homes.mjs: every building, storey, room and garden of the settlements of the squares, walked by a bot from the streets
//   sea   — tools/critics/sea.mjs: the lanes of the ships over open deep water, clear of land, piers and bridges
//   air   — tools/critics/air.mjs: the obstacle limitation surfaces of every runway, on the real blocks: no land, tree or thing over them
// What is found is counted per kind. Two rules decide the run:
//   · the panel is a ratchet (tools/critics.known.json: per world the destinations not reached, the faults in all, the obstacles in the
//     approaches of runways (air.*, counted apart) and the kinds seen, as at the last change). More of either, or a kind not seen there before, fails; fewer asks for UPDATE=1 in the same PR, which
//     lowers the numbers and never raises one. The numbers belong to one version of the generators ("gw" in the file): after a gate the
//     ceilings still hold, the kinds do not, and UPDATE=1 writes the numbers of the new version;
//   · a kind in the file's "strict" list has been clean over the panel and many random worlds: one case of it in a random world fails
//     the nightly run (SEEDS) and a replay (SEED). In the run that judges a change the random world is a scout: its finding is printed
//     as FOUND with the seed and fails nothing, for that world is not of the change's making (what a change breaks, the panel shows).
//     The other kinds of the random world are listed with their worst places, to be fixed in the generators and then made strict.
// A failure names the seed and the place: SEED=<n> AT=<x,z> node tools/critics.test.mjs shows that world again, V=1 every finding.
// Knobs: RUN=p0|p1|…|rand (one world of the default run), SEED=<n>[,<n>] (these worlds only, nothing held to the file), AT=<x,z> (with SEED: the
// three settlement cells round that place instead of the squares, no reach), SITE=any|town+sea (the site of the home, not drawn from the seed), SEEDS=<n> (that many
// random worlds: the nightly run), CRITICS=reach,roads (some critics), R, DEST, LANE, FAR (far squares per world, default 2), OUT=<dir>
// (a JSON report per world), UPDATE=1 (lower the panel's numbers; with SEEDS=<n ≥ 12> instead: add the kinds clean in the panel and in all those random worlds to "strict"),
// INIT=1 (with UPDATE: write the numbers of a panel world the file does not have yet).
// Prior art: generate-and-test with separate critics and playability by an agent that plays the level (Togelius et al., Search-Based
// Procedural Content Generation, 2011; Shaker, Togelius, Nelson, Procedural Content Generation in Games, 2016, ch. 12; Withington,
// Cook, Tokarchuk, On the Evaluation of Procedural Level Generation Systems, 2024), probes sent over generated planets (Hello Games,
// No Man's Sky, GDC 2017), and for the seeds the practice of property-based testing: a fresh random input each run, the failing one
// printed and replayed, kept as a regression example (Hypothesis, "Reproducing failures"; QuickCheck).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { game, ROOT } from './gen/load.mjs';
import { world, squares, Critic } from './critics/lib.mjs';
const FILE = path.join(ROOT, 'tools/critics.known.json'), known = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { gw: null, panel: {}, strict: [] };
const PANEL = [20261129, 7, 987654321], E = process.env, V = !!E.V, ALL = ['reach', 'roads', 'rails', 'towns', 'homes', 'sea', 'air'], pick = E.CRITICS ? E.CRITICS.split(',') : ALL;
for (const c of pick) if (!ALL.includes(c)) { console.error(`no such critic: ${c} (${ALL.join(', ')})`); process.exit(2); }
const rand = () => crypto.randomInt(1, 2 ** 31 - 1);
// the worlds of this run: [seed, held to the panel's numbers?]
let runs;
if (E.SEED) runs = E.SEED.split(',').map(s => [+s, false]);
else if (E.SEEDS) runs = Array.from({ length: +E.SEEDS }, () => [rand(), false]);
else if (E.RUN) runs = E.RUN === 'rand' ? [[rand(), false]] : [[PANEL[+E.RUN.slice(1)], true]];
else runs = PANEL.map(s => [s, true]).concat([[rand(), false]]);
const mods = {}; for (const c of pick) mods[c] = await import(`./critics/${c}.mjs`);
// the critic a kind belongs to (each module lists its kinds: KINDS)
const owner = k => ALL.find(c => mods[c] ? mods[c].KINDS.includes(k) : k.startsWith(c + '.')) || k.split('.')[0];
const W = await game(); let fails = 0, found = 0; const fail = m => { fails++; console.log('FAIL ' + m); };
const total = {}, clean = new Map(), lower = []; let rewrote = null, seenGw = null;
for (const [seed, held] of runs) {
  if (!seed) { fail(`no such panel world: ${E.RUN}`); continue; }
  const t0 = performance.now(); let K; try { K = world(W, seed, E.SITE ? { spec: { site: E.SITE === 'any' ? 'any' : E.SITE.split('+') } } : {}); } catch (e) { fail(`seed ${seed}: the world threw ${e && e.stack || e}`); continue; }
  seenGw = K.T.gw;
  console.log(`\n== ${held ? 'panel' : E.SEED ? 'asked' : 'random'} world: ${K.id}   (again: SEED=${seed} node tools/critics.test.mjs)`);
  let reach = null; const AT = E.AT && E.AT.split(',').map(Number), sq = AT ? [{ gx: Math.floor(AT[0] / K.ST), gz: Math.floor(AT[1] / K.ST), r: 1, home: false }] : squares(K, +(E.FAR ?? 2)), counts = {}, report = { seed, site: K.spec.site, gw: K.T.gw, critics: {} };
  for (const c of pick) {
    const C = new Critic(c), t1 = performance.now(); if (c === 'reach') reach = C;
    try {
      if (c === 'reach') { if (!AT) mods[c].run(K, C, { R: E.R, dest: E.DEST && +E.DEST, body: E.BODY }); }
      else for (const s of sq) mods[c].run(K, C, s, { lane: E.LANE });
    } catch (e) { C.add(mods[c].KINDS.find(k => k.endsWith('.throw')), 0, 0, `the critic threw: ${String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')}`, 99); }
    const kinds = [...C.kinds.keys()].sort(), sec = ((performance.now() - t1) / 1000).toFixed(0);
    console.log(`  ${c}: ${Object.entries(C.units).map(([u, n]) => `${n} ${u}`).join(', ') || 'nothing to look at'}; ${kinds.length ? kinds.map(k => `${k} ${C.count(k)}`).join(', ') : 'clean'} (${sec} s)`);
    for (const n of C.notes) console.log('    ' + n);
    for (const k of kinds) { counts[k] = C.count(k); for (const f of C.worst(k, V ? 50 : 2)) console.log(`    ${k} at ${f.x},${f.z}${f.y == null ? '' : ' y ' + f.y}: ${f.msg}`); }
    report.critics[c] = { units: C.units, notes: C.notes, kinds: Object.fromEntries(kinds.map(k => [k, { n: C.count(k), worst: C.worst(k, 8) }])) };
  }
  for (const k in counts) total[k] = (total[k] || 0) + counts[k];
  for (const k of known.strict || []) if (!counts[k]) clean.set(k, (clean.get(k) || 0) + 1);
  const unreached = reach ? reach.dests - reach.reached : 0;
  report.counts = counts; report.unreached = unreached; report.s = Math.round((performance.now() - t0) / 1000);
  if (E.OUT) { fs.mkdirSync(E.OUT, { recursive: true }); fs.writeFileSync(path.join(E.OUT, `critics-${seed}.json`), JSON.stringify(report, null, 1)); }
  // the two rules
  const strict = new Set(known.strict || []);
  if (held) {
    // (the obstacles in the approaches of the runways, air.*, have a ceiling of their own: hills under a glide path are a debt of the
    // choice of the sites, 38_air.js, hundreds of findings for one hill; among the rest they would hide a road that got worse)
    // one world, three ceilings and the kinds seen (the form of tools/drive.known.json: any change of a generator moves findings between
    // kinds while the whole gets no worse, so the kinds are not held one by one): `unreached` destinations and `faults` in all. A part
    // of the critics (CRITICS=…) is not held to the file
    const gw = K.T.gw, moved = known.gw != null && known.gw !== gw, lim = known.panel[seed], sum = own => Object.entries(counts).reduce((a, [k, n]) => a + (k.startsWith('air.') === own ? n : 0), 0), faults = sum(false), air = sum(true), kinds = Object.keys(counts).sort(), whole = pick.length === ALL.length;
    if (!whole) console.log('  (some critics only: not held to tools/critics.known.json)');
    // the numbers are those of one version of the generators (known.gw). A gate makes other worlds of the same seeds: the two ceilings
    // still hold (a gate does not make the worlds worse in all), the kinds are not held, and UPDATE=1 writes the numbers of the new
    // version as they are (the one time a number may rise: the diff of the file shows it)
    else if (moved && E.UPDATE) { known.panel[seed] = { unreached, faults, air, kinds }; rewrote = gw; lower.push(`panel ${seed}: world version ${known.gw} → ${gw}: unreached ${lim ? lim.unreached : '–'} → ${unreached}, faults ${lim ? lim.faults : '–'} → ${faults}, air ${lim && lim.air != null ? lim.air : '–'} → ${air}`); }
    else if (!lim) { if (E.UPDATE && E.INIT) { known.panel[seed] = { unreached, faults, air, kinds }; lower.push(`panel ${seed}: written`); } else fail(`panel world ${seed} has no numbers in tools/critics.known.json (INIT=1 UPDATE=1 writes them)`); }
    else {
      for (const [what, n] of [['unreached', unreached], ['faults', faults], ['air', air]]) {
        if (n > lim[what]) fail(`panel world ${seed}: ${what} ${n}, more than the ${lim[what]} known`);
        else if (n < lim[what]) { if (E.UPDATE) { lower.push(`panel ${seed} ${what}: ${lim[what]} → ${n}`); lim[what] = n; } else console.log(`  panel world ${seed}: ${what} ${n} < ${lim[what]} known: lower it (UPDATE=1 node tools/critics.test.mjs)`); }
      }
      const fresh = kinds.filter(k => !lim.kinds.includes(k)), gone = lim.kinds.filter(k => !kinds.includes(k));
      if (moved) console.log(`  panel world ${seed}: the numbers are of world version ${known.gw}, this is ${gw}: the kinds are not held (UPDATE=1 writes the numbers of this version)`);
      else if (fresh.length) fail(`panel world ${seed}: kinds of fault not seen there before: ${fresh.map(k => `${k} ${counts[k]}`).join(', ')}`);
      if (gone.length) { if (E.UPDATE) { lim.kinds = kinds; lower.push(`panel ${seed}: no more ${gone.join(', ')}`); } else console.log(`  panel world ${seed}: no more ${gone.join(', ')}: take them off the list (UPDATE=1)`); }
    }
  } else for (const k in counts) if (strict.has(k)) {
    // the random world of a run that judges a change (no SEED, no SEEDS) is a scout: the world is not of that change's making, so its
    // finding is printed with the seed and does not fail the run. The nightly run (SEEDS) and a replay (SEED) fail on it
    const m = `seed ${seed}: ${counts[k]} of ${k}, a kind that was clean in every world looked at before`;
    if (E.SEED || E.SEEDS) fail(m); else { found++; console.log('FOUND ' + m + ` (not this change's fault unless it made it: SEED=${seed} node tools/critics.test.mjs on main tells)`); }
  }
  console.log(`  (${report.s} s)`);
}
if (runs.length > 1) console.log(`\nall ${runs.length} worlds: ` + (Object.keys(total).sort().map(k => `${k} ${total[k]}`).join(', ') || 'clean'));
if (E.UPDATE) {
  // a kind no world of the panel and none of at least 12 random worlds of this run shows is held strictly from now on (never taken back here)
  if (E.SEEDS && +E.SEEDS >= 12) { const seenKinds = new Set(Object.keys(total)); for (const lim of Object.values(known.panel)) for (const k of lim.kinds) seenKinds.add(k); for (const c of pick) for (const k of mods[c].KINDS) if (!seenKinds.has(k) && !known.strict.includes(k)) { known.strict.push(k); lower.push(`strict: ${k}`); } known.strict.sort(); }
  if (rewrote != null && !E.RUN) known.gw = rewrote; else if (known.gw == null && seenGw != null) { known.gw = seenGw; lower.push('world version ' + seenGw); }
  if (lower.length) { fs.writeFileSync(FILE, JSON.stringify(known, null, 1) + '\n'); console.log('tools/critics.known.json: ' + lower.join('; ')); }
}
console.log(fails ? `\ncritics: ${fails} failed` : found ? `\ncritics: ok, ${found} found in the random world (work for the generators' owners)` : '\ncritics: ok');
process.exit(fails ? 1 : 0);
