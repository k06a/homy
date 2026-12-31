// Where a road crosses a railway, both are at the heights the crossing decided (src/game/35_track.js Rail.junc, Rail.chain;
// src/game/35_span.js Xing.band; worlds since GENV.gw XB_GW):
// node tools/railx.test.mjs            (SEEDS=…, SITES='town;river;island,sea', V=1 lists every finding)
// The rule (2026-12-03): a railway decides how a road crosses it (level, over, under) only at a height the road can come to. What
// holds a road is asked whole before the crossing is decided: the streets of its towns at any distance, a greater road it runs
// alongside, its junctions; and the crossings of one road with one line are settled together, so the road can get from each to
// the next. A crossing decided at a height its road never reaches is a road through an embankment or a storey over the barriers.
//   1. the named faults, each on its own seed: decided and built heights agree there;
//   2. over the worlds of the list: every crossing counted, the ones off by more than a cell against a ceiling that only falls
//      (tools/railx.known.json; UPDATE=1 lowers it): what is left is roads that cannot meet their own towns and decks of main roads
//      held by their interchanges, counted by kind so a new kind shows; the places known to be open are named one by one, with the cause;
//   3. a level crossing is level: decided and built, the road and the track within 1.05 cells (counted with the rest, ceiling 0).
//   4. what a crossing may never be: a road under a track below the water's edge (it was decided 15 cells under a lake), a level
//      crossing inside a tunnel of the road (a road tunnel and a railway met on the level 39 cells inside a mountain),
//      a level crossing on a double line.
// @parts RX=0,1,2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './roads.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), KNOWN = path.join(ROOT, 'tools/railx.known.json');
const X = load(), R = X.Roads, RL = X.Rail, Xg = X.Xing, G = X.ST_G, GW = +(process.env.GW || (await import('./genv.mjs')).GW);
const RX = process.env.RX == null || process.env.RX === '' ? null : +process.env.RX, part = l => RX == null ? l : l.filter((_, i) => i % 3 === RX);   // RX=0..2: every third seed (alone it is 25 min on GitHub, the limit of a test)
const seeds = part((process.env.SEEDS || '1,2,3,4,5,6,8,20261129,20261139,7,123456,99,4242').split(',').map(Number)), sites = (process.env.SITES || 'town;river;island,sea').split(';').map(s => s.split(','));
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };
const scan = (seed, site) => {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }), out = [], N0 = RL.list(T, -2 * G, -2 * G, 3 * G, 3 * G, 1), N = T._rn;
  for (const r of N0) for (const o of R.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) if (!o.rail) for (const j of Xg.pair(T, N, r, o)) {
    if (j.sg) continue;   // (a road that crosses as the greater road of its corridor does: that one is counted)
    const me = j.A === r, ir = me ? j.iA : j.iB, io = me ? j.iB : j.iA; R.prof(T, N, o);
    out.push({ seed, site: site.join(), r: r.key, o: o.key, cls: o.cls, x: Math.round(j.x), z: Math.round(j.z), lc: j.lc, yr: me ? j.yA : j.yB, yo: me ? j.yB : j.yA, hr: Xg.hy(r, ir), ho: Xg.hy(o, io), tk: r.tk, wl: X.wl(T, j.x, j.z), nat: T.nat(j.x, j.z), gnd: X.Span.gnd(T, j.x, j.z), tn: o.tn ? o.tn[Math.floor(io)] | o.tn[Math.min(o.n - 1, Math.ceil(io))] : 0 });
  }
  return out;
};
const off = c => Math.max(Math.abs(c.hr - c.yr), Math.abs(c.ho - c.yo), c.lc ? Math.abs(c.hr - c.ho) : 0);
const say = c => `seed ${c.seed} ${c.site} ${c.r} × ${c.o} (class ${c.cls}) at ${c.x},${c.z} ${c.lc ? 'level' : c.yo > c.yr ? 'road over' : 'road under'}: track ${c.hr.toFixed(1)} (decided ${c.yr.toFixed(1)}), road ${c.ho.toFixed(1)} (decided ${c.yo.toFixed(1)})`;

// 1. the named faults (main of build 494, world version 80: each was off by the cells in brackets)
// (and a level crossing on a pontoon: the deck came down to the water and left the crossing 5 cells over it, the track 14 cells under water there)
// (worlds since RD_FIT_GW: a dirt road under a motorway, held level 10 points either side by that flyover, and a track that crosses it
// 4 points on, on a bank 6 high: decided "road over" 24 above the track, built on the ground, the bank of the track across the road.
// The lower road of a grade separation takes the level it meets the track from, Xplan.lev, Rail.meet)
// (worlds since RL_CTL_GW: a dirt road held by its junction two points off, the track on a bank 7.5 cells over it with no slack to come
// down, a bridge over the next road 11 points on: decided "road over" a storey above the track, built on the ground under the bank. A
// road that cannot come to a track is a control point of the track's line, Rail.ctl)
for (const [seed, site, x, z, was] of part([[2, ['town'], -3728, 3517, 22.2], [567378838, ['town', 'river'], 1632, 1588, 30.2], [2096413595, ['river', 'mount'], -2795, 3031, 5], [8, ['town'], -1744, -2368, 28]])) {
  const L = scan(seed, site), c = L.filter(c => Math.hypot(c.x - x, c.z - z) < 60);
  for (const q of c) if (off(q) > 1.05) fail(`${say(q)} (was ${was} off)`);
  if (!c.length) console.log(`  (seed ${seed} ${site}: no crossing at ${x},${z} in this world version: the named fault is not looked at)`);
}

// 2, 3. the worlds of the list
const all = []; for (const seed of seeds) for (const site of sites) for (const c of scan(seed, site)) all.push(c);
const uniq = new Map(); for (const c of all) uniq.set(c.seed + ':' + c.r + ':' + c.o + ':' + c.x + ':' + c.z + ':' + c.site, c);
// (the places of `open` in the list of known: a road that cannot come to the height its crossing decided, for a junction holds it a few points
// away. Each by its seed, its place and how far it is off, never a number of them: a place that is not named fails, one that got worse too, and
// a place that is no longer off is said, to be taken from the list)
const OPEN = (fs.existsSync(KNOWN) ? JSON.parse(fs.readFileSync(KNOWN, 'utf8')).open : 0) || [], at = (o, c) => o.seed === c.seed && Math.hypot(o.x - c.x, o.z - c.z) < 30, isOpen = c => OPEN.some(o => at(o, c) && off(c) <= o.off + .3);
for (const o of OPEN) if (seeds.includes(o.seed)) { const L = all.filter(c => at(o, c) && off(c) > 1.05); console.log(`  (open: seed ${o.seed} at ${o.x},${o.z}, ${L.length ? 'off by ' + Math.max(...L.map(off)).toFixed(1) + ': ' + o.why : 'no longer off: take it from the list'})`); }
const offs = all.filter(c => off(c) > 1.05 && !isOpen(c)), kinds = { level: 0, over: 0, under: 0 };
for (const c of offs) { kinds[c.lc ? 'level' : c.yo > c.yr ? 'over' : 'under']++; if (process.env.V) console.log('  ' + say(c)); }
const known = fs.existsSync(KNOWN) ? JSON.parse(fs.readFileSync(KNOWN, 'utf8')) : {}, key = 'gwnew' + (process.env.SEEDS || process.env.SITES ? ':' + seeds.join() + ':' + sites.join(';') : '');
const cap = known[key];
console.log(`${all.length} crossings of roads and railways in ${seeds.length * sites.length} worlds (${all.filter(c => c.lc).length} level); off their decided heights by more than a cell: ${offs.length} (level ${kinds.level}, road over ${kinds.over}, road under ${kinds.under})${cap ? `, ceiling ${cap.level + cap.over + cap.under}` : ''}`);
if (cap) for (const k of ['level', 'over', 'under']) if (kinds[k] > cap[k]) fail(`${kinds[k]} crossings (${k}) off their decided heights, the ceiling is ${cap[k]} (V=1 lists them)`);
if (RX != null) { /* a part writes no ceiling: the ceilings of the whole hold for it */ } else if (process.env.UPDATE || !cap && !(process.env.SEEDS || process.env.SITES)) { known[key] = cap ? { level: Math.min(cap.level, kinds.level), over: Math.min(cap.over, kinds.over), under: Math.min(cap.under, kinds.under) } : kinds; fs.writeFileSync(KNOWN, JSON.stringify(known, null, 1) + '\n'); console.log('ceilings written: ' + JSON.stringify(known[key])); }   // (a run over some seeds only writes no ceiling of its own)

// 4. where a crossing may not be what it is, whatever the road can reach
{
  const sub = all.filter(c => !c.lc && c.yo < c.yr && c.yo < c.wl + 3 - .01), deep = all.filter(c => c.lc && c.tn), dbl = all.filter(c => c.lc && c.tk === 2);
  for (const c of sub) fail(`${say(c)}: the road passes under the track below the water's edge (water ${c.wl.toFixed(1)}, land ${c.nat.toFixed(1)})`);
  for (const c of deep) fail(`${say(c)}: a level crossing inside the road's tunnel, ${(c.gnd - c.yr).toFixed(1)} cells under the land`);
  for (const c of dbl) fail(`${say(c)}: a level crossing on a double line`);
  console.log(`roads under a track: ${all.filter(c => !c.lc && c.yo < c.yr).length}, below the water's edge ${sub.length}; level crossings inside a road tunnel: ${deep.length}, on a double line: ${dbl.length}`);
}
if (bad) { console.log(`✗ railx: ${bad} failures`); process.exit(1); }
console.log('✓ railx');
