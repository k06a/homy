// The cone of the first column (docs/WORLDGEN.md §1, §8), without a browser: what one first look at a fresh area makes before it can
// answer, in a fresh copy of the game (the path of a worker). For a few pinned worlds it counts the calls of the full-detail relief
// (Terr.nat), the settlement cells looked up, the roads planned and the time, and prints where the time went (sites, look, road lines,
// profiles, bridges, junctions, lava).
// `goal`: the ceilings before the towns were tied together by railways (which ask for the land round every town they pass). They are what the
// staged generator is to come back to (docs/WORLDGEN.md §1, §8); what is asked for today is printed beside them, so the debt stays in sight.
// Also the near ring of far tiles (see below). A ratchet: the counts may not grow past tools/cone.known.json (10% over the numbers it was set from, since a world legitimately changes a
// little with every generator rule). Each phase of the generator migration must make them smaller; `UPDATE=1 node tools/cone.test.mjs`
// then lowers the ceilings (it never raises one). Raised once by hand, gw 154: a cell of the deep caves (832 cells) reads the old caves round it,
// so the near ring of the canyon world looks at a strip of land past its edge (399 798 -> 445 000; the search of the old caves was made to look at up to half as many spots for it). Times are printed, not gated: they differ between machines.
//   node tools/cone.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { game, ROOT } from './gen/load.mjs';
const FILE = path.join(ROOT, 'tools/cone.known.json'), known = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}, UPD = !!process.env.UPDATE;
const WORLDS = [{ seed: 20261129, relief: ['canyon'] }, { seed: 777, relief: ['volcano', 'canyon'] }, { seed: 4242, relief: [] }];
const AT = [4000, 9000];   // a point well away from home (the home neighbourhood is planned with the world, not on the first look)
const cap = v => Math.ceil(v * 1.1), low = (got, lim) => Object.assign(Object.fromEntries(Object.keys(got).map(k => [k, lim ? Math.min(lim[k], cap(got[k])) : cap(got[k])])), lim && lim.goal ? { goal: lim.goal } : {});
const debt = (got, lim) => { if (lim && lim.goal) console.log('   times the goal: ' + Object.keys(got).filter(k => lim.goal[k]).map(k => `${k} ${(got[k] / lim.goal[k]).toFixed(1)}`).join(' · ')); };
let bad = 0; const fail = m => { bad++; console.log('FAIL', m); }, next = {};
const t0 = performance.now();
for (const w of WORLDS) {
  const W = await game(), gw = W.GENV.gw, T = new W.Terr(w.seed, 120, 140, { site: ['town'], gw, relief: w.relief });
  const prof = {}, wrap = (o, name, label) => { const f = o[name]; if (typeof f !== 'function') return; let depth = 0; o[name] = function (...a) { const p = prof[label] || (prof[label] = { n: 0, ms: 0 }); p.n++; if (depth++) { try { return f.apply(this, a); } finally { depth--; } } const t = performance.now(); try { return f.apply(this, a); } finally { depth--; p.ms += performance.now() - t; } }; };
  wrap(T, 'nat', 'Terr.nat'); wrap(W.Settle, 'site', 'Settle.site'); wrap(W.Settle, 'look', 'Settle.look'); wrap(W.Roads, 'edge', 'Roads.edge');
  wrap(W.Roads, 'prof', 'Roads.prof'); wrap(W.Span, 'prof', 'Span.prof'); wrap(W.Xing, 'near4', 'Xing.near4'); wrap(T, 'lavaPlan', 'Terr.lavaPlan'); wrap(W.Roads, 'feet', 'Roads.feet');
  const ta = performance.now(); T.at(AT[0], AT[1]); const ms = performance.now() - ta;
  const got = { nat: prof['Terr.nat'] ? prof['Terr.nat'].n : 0, cells: T._stm ? T._stm.size : 0, roads: T._rn ? T._rn.roads.size : 0 };
  const key = `${w.seed}/${w.relief.join('+') || 'plain'}`, lim = known[key];   // not by gw: a new generator version must not grow the cone either
  console.log(`${key}: first look ${Math.round(ms)} ms · Terr.nat ${got.nat} · settlement cells ${got.cells} · roads ${got.roads}`);
  console.log('   ' + Object.entries(prof).sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => `${k} ${Math.round(v.ms)} ms/${v.n}`).join(' · '));
  if (lim) for (const k in got) { if (got[k] > lim[k]) fail(`${key}: ${k} ${got[k]} over the ceiling ${lim[k]} (the first column's cone grew: docs/WORLDGEN.md)`); }
  next[key] = low(got, lim); debt(got, lim);
  if (!lim) console.log(`   (no ceiling for ${key} yet: ${UPD ? 'set' : 'run with UPDATE=1 to set it'})`);
  else if (Object.keys(got).some(k => cap(got[k]) < lim[k])) console.log(`   smaller than the ceiling: UPDATE=1 lowers it`);
}
// The near ring of far tiles around home in a fresh copy (Anton's scene of 2026-12-02: a desert with holes 50–200 m out): the first
// level 2 tile (51 m) pays the cone, the 9 tiles of level 4 (205 m) plan the towns they show. Gated like the first look: Terr.nat calls,
// settlement cells, town plans; times printed.
{
  const { house, land } = await import('./gen/lib.mjs');
  // and Anton's second scene: the walls of a canyon 510 m from home (cell 55, 2641 of seed 20261129), the worst case
  for (const [spec, at] of [[{ seed: 20261202, site: ['town'], biome: 'desert' }, null], [{ seed: 20261129, site: ['town'], relief: ['canyon'] }, [55, 2641]]]) {
  const W = await game(), L = land(W, spec, house(W, spec)).L, T = L.T, cx = at ? at[0] : T.lx / 2, cz = at ? at[1] : T.lz / 2;
  let nat = 0; const nf = T.nat; T.nat = function (x, z) { nat++; return nf.call(this, x, z); };
  let plans = 0; const pf = W.Settle.plan; W.Settle.plan = function (L, s) { if (!s.plan) plans++; return pf.call(this, L, s); };
  const tile = (k, dx, dz) => { const st = 2 << k, sz = 32 * st; L.lodData(Math.floor(cx / sz) + dx, Math.floor(cz / sz) + dz, sz, st, Math.max(1, st >> 1), 0); };
  const t1 = performance.now(); tile(2, 0, 0); const ms1 = performance.now() - t1, n1 = nat;
  const t4 = performance.now(); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) tile(4, dx, dz); const ms4 = performance.now() - t4;
  const got = { nat: n1, cells: T._stm ? T._stm.size : 0, plans }, key = 'ring/' + spec.seed + '/' + (spec.biome || spec.relief.join('+')), lim = known[key];
  console.log(`${key}: first tile ${Math.round(ms1)} ms · Terr.nat ${n1} · ring of 205 m tiles ${Math.round(ms4)} ms · settlement cells ${got.cells} · town plans ${plans}`);
  if (lim) for (const k in got) { if (got[k] > lim[k]) fail(`${key}: ${k} ${got[k]} over the ceiling ${lim[k]} (the near ring's cone grew: docs/WORLDGEN.md)`); }
  next[key] = low(got, lim); debt(got, lim);
  }
}
// The coarse decisions (where a town, an airport, the line of a road goes) read the land without what the finer levels add to it
// (Terr.natC): no lava flow of a volcano is traced for them (docs/WORLDGEN.md rule 1). Its flows are traced only when the land around
// the volcano itself or the heights of a road over its flank are made. Before build 431 the first sample near any awake volcano traced them all.
{
  const W = await game(), T = new W.Terr(777, 120, 140, { site: ['town'], gw: W.GENV.gw, relief: ['volcano', 'canyon'] }), N = W.Roads.init(T);
  let lava = 0, cells = 0, edges = 0; const lp = T.lavaPlan; T.lavaPlan = function (f) { lava++; return lp.call(this, f); };
  for (let gz = 20; gz < 32; gz++) for (let gx = 4; gx < 16; gx++) { if (W.Settle.cell(T, gx, gz).s) cells++; for (const e of W.Roads.own(T, N, gx, gz)) { W.Roads.edge(T, N, e); edges++; } }
  if (lava) fail(`777/volcano+canyon: the town sites and road lines of 144 cells traced ${lava} lava plans (the coarse decisions must read Terr.natC)`);
  console.log(`coarse decisions: ${cells} towns, ${edges} road lines, ${lava} lava plans traced`);
}
if (UPD) { const out = Object.assign({}, known, next); fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n'); console.log('wrote', path.relative(ROOT, FILE)); }
console.log(bad ? `${bad} failure(s)` : 'OK', Math.round((performance.now() - t0) / 1000) + ' s'); process.exit(bad ? 1 : 0);
