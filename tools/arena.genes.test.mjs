// The search of the training (tools/arena.genes.mjs) as a unit test: node tools/arena.genes.test.mjs
//  - the strategy finds the bottom of a bowl whose axes differ a thousand times in steepness, from a far corner, and of a bowl with its
//    bottom on a bound; the same seed gives the same answer;
//  - genes ↔ point: there and back gives the same numbers; the numbers of the driver of the game (PILOT_PACE, PILOT_CTL) lie inside their bounds.
import fs from 'node:fs';
import { GENES, KEYS, cma, toX, toG } from './arena.genes.mjs';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const lcg = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const solve = (f, n, seed, gens = 150) => { const S = cma(n, new Array(n).fill(.9), .2, 12, lcg(seed)); for (let g = 0; g < gens; g++) { const X = S.ask(); S.tell(X, X.map(f)); } return S.mean; };
{ const n = 10, f = x => x.reduce((a, v, i) => a + 10 ** (3 * i / (n - 1)) * (v - .3) ** 2, 0), m = solve(f, n, 7);
  ok(f(m) < 1e-4, 'an ellipsoid bowl: ' + f(m)); ok(JSON.stringify(m) === JSON.stringify(solve(f, n, 7)), 'the same seed, another answer'); }
{ const n = 6, f = x => x.reduce((a, v) => a + (v + .2) ** 2, 0), m = solve(f, n, 3); ok(Math.max(...m) < .02, 'a bottom on the bound: ' + m.map(v => v.toFixed(3))); }
{ const src = fs.readFileSync(new URL('../src/game/73_pilot.js', import.meta.url), 'utf8'), tab = n => (0, eval)('(' + src.match(new RegExp('const ' + n + ' = (\\{[^}]*\\})'))[1] + ')'), g = { pace: tab('PILOT_PACE'), ctl: tab('PILOT_CTL') };
  for (const [t, k] of KEYS) { const [lo, hi] = GENES[t][k], v = g[t][k]; ok(v >= lo && v <= hi, `${t}.${k} = ${v} outside ${lo} … ${hi}`); }
  const b = toG(toX(g)); for (const [t, k] of KEYS) ok(Math.abs(b[t][k] - g[t][k]) <= Math.abs(g[t][k]) * .006 + 1e-9, `${t}.${k}: ${g[t][k]} → ${b[t][k]}`);
  for (const k in g.pace) ok(GENES.pace[k], 'PILOT_PACE.' + k + ' has no gene'); }
console.log(bad ? 'FAIL' : 'ok: arena.genes'); process.exit(bad ? 1 : 0);
