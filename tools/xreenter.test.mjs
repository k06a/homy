// A junction asked while it is planned: node tools/xreenter.test.mjs      (no build, no browser: the game in a Node vm)
// The heights of a junction wait for the railways beside it, a railway waits for the sea lanes over its line, a lane waits for its
// harbour, and a harbour reads the footpaths round it (Port.plans), whose lines go round the islands of the junctions: of the very
// junction that is being planned when it lies near that harbour. Its node was in the map before its plan was made (Xplan.node), so the
// footpath got a junction that was not there: "Cannot read properties of undefined (reading 'x')" in Xing.near4, on every read of that
// place, in the frame and in the far tiles (seed 4242 at -7822,12246; seed 7084201 desert at 35128,-2789, build 609).
// The law (src/game/35_span.js Xplan.junc): a junction asked by a harbour that is being worked out is planned then and there, as it is
// when the harbour is asked first, and that plan stands. So the world is one world whichever is asked first.
//   1. the named reads: in a fresh land each of them returns (it threw);
//   2. one world: the same place read with the harbours asked first is the same land, cell for cell, and the same junctions;
//   3. nobody is handed a junction that is not there: Xplan.void stays 0 (a junction asked while planned by anything but a harbour).
//   4. a cell that cannot be made fails once (Roads.cell): on the page of a running game the roads of a cell that throw are told to the
//      guard once and the cell is kept without roads, so no later read makes it again (an error in every frame, 1331 in 70 s); in a
//      worker and in a test the throw goes on.
// Knobs: V=1 lists every finding.
import { game, land, house } from './gen/lib.mjs';
const W = await game(), { Roads, Xplan, Seaway, Seed } = W, E = process.env, V = !!E.V;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };
const CASES = [
  { name: 'seed 4242, the village at -7472,11932', spec: { seed: 4242, gw: 122 }, at: [-7822, 12246] },
  { name: 'seed 7084201 desert, the flight of build 609', code: '01eaa9186c0000431c200020a1804208020e000000000000000000009645260080', at: [35128, -2789] },
];
const sig = N => { const o = []; if (N.xn) for (const [k, nd] of N.xn) { const j = nd.J.get(k); o.push(k + ' ' + (j ? [j.ty, j.up, j.yA.toFixed(2), j.yB.toFixed(2), j.isl.length].join(',') : 'none')); } return o.sort(); };
for (const c of CASES) {
  let spec = c.spec; if (c.code) { const d = Seed.dec(c.code); if (!d.ok) { fail(`${c.name}: the seed string does not read`); continue; } spec = { seed: d.seed, ...d.P }; for (const k of ['gh', 'gl', 'gw']) spec[k] = Math.max(spec[k] | 0, W.GFLOOR[k]); }   // (its version is below the floor now: the same place in the oldest world there is)
  const hs = house(W, spec), [x, z] = c.at, R = 480, S = 96, t0 = Date.now(); Xplan.void = 0;
  const read = first => { const T = land(W, spec, hs).L.T; T.q = 0; const N = T._rn || Roads.init(T); if (first) first(T); const h = []; for (let dz = -R; dz <= R; dz += S) for (let dx = -R; dx <= R; dx += S) h.push(T.at(x + dx, z + dz)); return { T, N, h }; };
  let a = null, b = null;
  try { a = read(null); } catch (e) { fail(`${c.name}: the first read of ${x},${z} throws: ${String(e.stack).split('\n').slice(0, 4).map(s => s.trim().replace(/\s*\(.*$/, '')).join(' < ')}`); }
  // (the harbours first: every port whose lanes may pass a way of the place, as Seaway.near asks them)
  try { b = read(T => Seaway.ok(T) && Seaway.near(T, x - 4000, z - 4000, x + 4000, z + 4000)); } catch (e) { fail(`${c.name}: the read after the harbours throws: ${String(e.stack).split('\n').slice(0, 4).map(s => s.trim().replace(/\s*\(.*$/, '')).join(' < ')}`); }
  if (a && b) {
    let d = 0, mx = 0; for (let i = 0; i < a.h.length; i++) if (a.h[i] !== b.h[i]) { d++; mx = Math.max(mx, Math.abs(a.h[i] - b.h[i])); }
    if (d) fail(`${c.name}: ${d} of ${a.h.length} cells round ${x},${z} are another land when the harbours are asked first (up to ${mx.toFixed(1)} cells)`);
    const sa = sig(a.N), sb = new Set(sig(b.N)), ka = new Set(sa.map(s => s.split(' ')[0])); let dj = 0, first = '';
    for (const s of sa) if (!sb.has(s) && [...sb].some(o => o.split(' ')[0] === s.split(' ')[0])) { dj++; if (!first) first = s; }
    if (dj) fail(`${c.name}: ${dj} junctions are planned another way when the harbours are asked first: ${first}`);
    if (V) console.log(`  ${c.name}: ${a.h.length} cells and ${ka.size} junctions the same either way (${Date.now() - t0} ms)`);
  }
  if (Xplan.void) fail(`${c.name}: ${Xplan.void} junctions asked while they were planned by something that is no harbour`);
}
{ // 4. the cell that fails once
  const spec = { seed: 4242, gw: 122 }, T = land(W, spec).L.T; T.q = 0; const N = T._rn || Roads.init(T), all = Roads.all, page = Roads.page, fl = W.Guard.fail; let calls = 0, told = 0, threw = 0;
  Roads.all = function (T2, N2, x0) { if (x0 === 3 * W.ST_G) { calls++; throw new Error('a cell that cannot be made'); } return all.apply(this, arguments); };
  try { T.at(3 * W.ST_G + 500, 500); } catch (e) { threw++; }
  if (!threw || calls !== 1) fail(`in a test the throw of a cell goes on: ${threw} throws in ${calls} calls`);
  Roads.page = () => true; W.Guard.fail = () => { told++; }; calls = 0; threw = 0;
  try { for (let i = 0; i < 5; i++) T.at(3 * W.ST_G + 500 + i * 16, 500); } catch (e) { threw++; }
  if (threw || calls !== 1 || told !== 1) fail(`on the page a cell that cannot be made is made ${calls} times, told ${told} times and throws ${threw} times in 5 reads (1, 1, 0)`);
  else if (V) console.log('  a cell that cannot be made: one try, told once, 5 reads return');
  Roads.all = all; Roads.page = page; W.Guard.fail = fl;
}
console.log(bad ? `\n${bad} FAILED` : '\n✓ xreenter'); process.exit(bad ? 1 : 0);
