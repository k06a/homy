// The far look of a town from its record (Settle.far, 34_settle.js; docs/WORLDGEN.md phase 6), without a browser.
// 1. The far tiles of cubes of 8 cells and more over towns are the same bytes drawn from a record as drawn from the plan (Settle.farOn off).
// 2. A record made in one copy of the game and handed to another (structured clone: the way between threads, FarShare in 32_land.js) gives
//    that copy the same tiles, without the copy planning the town at all.
//   node tools/farrec.test.mjs
import { game } from './gen/load.mjs';
const { house, land, fnv, hashArr } = await import('./gen/lib.mjs');
const WORLDS = [[{ seed: 20261202, site: ['town'], biome: 'desert' }, null], [{ seed: 20261129, site: ['town'], relief: ['canyon'] }, [55, 2641]], [{ seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 2, gl: 2, gw: 9 }, null]];
let bad = 0, n = 0; const fail = m => { bad++; console.log('FAIL', m); }, t0 = performance.now();
const mk = async (spec, farOn) => { const W = await game(), L = land(W, spec, house(W, spec)).L; W.Settle.farOn = farOn; return { W, L }; };
const hash = d => { const f = fnv(); for (const b of [d.buf, d.sbuf, d.gbuf]) if (b) hashArr(new Uint8Array(b.buffer || b), f); f(d.nq | 0); f(d.ns | 0); f(d.no | 0); f(d.nt | 0); return f.hex(); };
for (const [spec, at] of WORLDS) {
  const A = await mk(spec, false), T = A.L.T, cx = at ? at[0] : T.lx / 2, cz = at ? at[1] : T.lz / 2;
  // the towns within 2 km and a tile of every far level 2..5 over each (its middle, and its edge where the tiles of two levels meet)
  const towns = A.W.Settle.over(T, cx - 10000, cz - 10000, cx + 10000, cz + 10000, []).filter(s => s.kind >= 0).slice(0, 4), tiles = [];
  for (const s of towns) for (let k = 2; k <= 5; k++) { const sz = 32 * (2 << k); for (const [x, z] of [[s.x, s.z], [s.x + s.R, s.z - s.R * .7]]) tiles.push([k, Math.floor(x / sz), Math.floor(z / sz)]); }
  const tile = (L, [k, tx, tz]) => { const st = 2 << k; return hash(L.lodData(tx, tz, 32 * st, st, Math.max(1, st >> 1), 0)); };
  const ref = tiles.map(t => tile(A.L, t));
  const B = await mk(spec, true), got = tiles.map(t => tile(B.L, t));
  tiles.forEach((t, i) => { n++; if (got[i] !== ref[i]) fail(`${spec.seed}: far tile ${t} from the record ${got[i]}, from the plan ${ref[i]}`); });
  // another copy that gets B's records before it draws: the same tiles, and no town of them planned there
  const C = await mk(spec, true); let plans = 0; const pf = C.W.Settle.plan; C.W.Settle.plan = function (L, s) { if (!s.plan) plans++; return pf.call(this, L, s); };
  C.L.T._fr = new Map(structuredClone([...B.L.T._fr]));
  const got2 = tiles.map(t => tile(C.L, t));
  tiles.forEach((t, i) => { n++; if (got2[i] !== ref[i]) fail(`${spec.seed}: far tile ${t} from a record of another copy ${got2[i]}, from the plan ${ref[i]}`); });
  n++; if (plans) fail(`${spec.seed}: ${plans} town plans made though every record was there`);
  console.log(`${spec.seed}: ${towns.length} towns (${towns.map(s => ['village', 'town', 'city'][s.kind]).join(', ')}), ${tiles.length} far tiles, records ${B.L.T._fr.size}, plans in the copy with records ${plans}`);
}
console.log(bad ? `${bad} of ${n} failed` : `OK ${n} checks`, Math.round((performance.now() - t0) / 1000) + ' s'); process.exit(bad ? 1 : 0);
