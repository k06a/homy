// Plants that stand in water, and whoever goes through them (Land.still, Grass.show in 79_grass.js, Blade.strip in 23_blade.js):
//   node tools/reedway.test.mjs            (plain node, no build)
// A walker goes through the reeds of lakes, three cells wide, in real land:
//  1. a plant goes down whole: nothing of it is left hanging over the water, however tall it was (a reed on the bed of a lake is taller than
//     one on land by the depth: its glowing head stayed in the air as a cube);
//  2. water closes where a stem stood: no cell of air under the level of the lake, neither after the walker nor round a stem that stands
//     (the copy the mesher reads: the water round every reed had a square shaft in it);
//  3. the plants grow back and the land is cell for cell what it was; beside falling water and over dry ground nothing becomes water;
//  4. no plant of the land is taller than what is trodden as one (GRASS.tall).
import fs from 'node:fs';
import { game } from './gen/load.mjs';
import { land } from './gen/lib.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } };
const W = await game(), { MAT, PADB, PADN, LNCY, Vox } = W, LSY = LNCY * 16, Life = { T: 100 };
const code = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8');
const env = { MAT, LNCY, LSY, PADB, Vox, Life, HOUR_S: 60, ckey: W.ckey, clamp: W.clamp, vnoise: W.vnoise, Shape: { base: (L, g) => g, id: () => 0 }, TILL_KM: 0xf00, TILL_V: 0x1000, TILL: {}, Till: {}, Walk: {}, Town: {}, Net: {}, Ent: { reg() {} }, WAVE: W.WAVE, WIND_GLSL: '', SWAY_GLSL: '', LEAF_LV: 5, FS_MAIN: '#version 300 es' };
const { Grass, GRASS, Blade } = new Function(...Object.keys(env), code('79_grass.js') + '\n' + code('23_blade.js') + '\nreturn { Grass, GRASS, Blade };')(...Object.values(env));
const pad = (L, cx, cy, cz) => { const P = new Uint16Array(PADN); for (let y = 0, o = 0; o < PADN; y++) for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) { const Y = cy * 16 - PADB + y; P[o++] = Y < 0 ? L.B.stone : L.get(cx * 16 - 1 + x, Y, cz * 16 - 1 + z); } return P; };
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let tallest = 0, through = 0;
for (const [seed, site, biome] of [[5, ['lake', 'forest'], 'meadow'], [323441721, [], 'meadow'], [11, [], 'mushroom']]) {
  const { L } = land(W, { seed, site, biome, trees: 1 }), pl = L.plant, tr = L.transp, R = 10; Grass.reset(L);
  for (let cz = -R; cz < R; cz++) for (let cx = -R; cx < R; cx++) { const c = L.col(cx, cz); L.cols.set(c.key, c); }
  const wet = (x, y, z) => tr[L.get(x, y, z)] === 2, N = (R - 1) * 16, stack = (x, y, z) => { let n = 0; while (pl[L.get(x, y + n, z)]) n++; return n; };
  // the plants with a root in water, and how the land stands now: y of the root, cells
  const reeds = new Map(); let low = 1e9, high = -1;
  for (let z = -N; z < N; z++) for (let x = -N; x < N; x++) { const g = Math.floor(L.T.at(x, z)); for (let y = Math.max(1, g - 2); y < g + 3; y++) { const n = pl[L.get(x, y - 1, z)] || !L.holds(L.get(x, y - 1, z)) ? 0 : stack(x, y, z); if (!n) continue; tallest = Math.max(tallest, n); if (SIDES.some(([a, b]) => wet(x + a, y, z + b))) { reeds.set(x + ',' + z, [x, y, z, n]); low = Math.min(low, y); high = Math.max(high, y + n); } break; } }
  const was = new Map(), lanes = [...reeds.values()].filter((r, i) => i % 7 === 0).slice(0, 60), cells = new Set();
  for (const [x, , z] of lanes) for (let a = -1; a <= 1; a++) for (let b = -6; b <= 6; b++) cells.add((x + a) + ',' + (z + b));
  const each = fn => { for (const k of cells) { const [x, z] = k.split(',').map(Number); for (let y = low - 2; y <= high + 1; y++) fn(x, y, z, k + ',' + y); } };
  // a cell of air with water beside it
  const holes = () => { let n = 0; each((x, y, z) => { if (!L.get(x, y, z) && SIDES.some(([a, b]) => wet(x + a, y, z + b))) n++; }); return n; };
  const hung = () => { let n = 0; each((x, y, z) => { if (pl[L.get(x, y, z)] && !L.get(x, y - 1, z)) n++; }); return n; };
  each((x, y, z, k) => was.set(k, L.get(x, y, z))); const h0 = holes(), u0 = hung();
  // the picture of the plants that stand: what the mesher reads once the blades took theirs
  let shaft = 0, seen = 0; const cols = new Set(lanes.map(([x, , z]) => (x >> 4) + ',' + (z >> 4)));
  for (const k of cols) { const [cx, cz] = k.split(',').map(Number); for (let cy = low - 1 >> 4; cy <= high >> 4; cy++) { const A = pad(L, cx, cy, cz), P = A.slice(); Blade.strip(L, P, [cx * 16 - 1, cy * 16 - PADB, cz * 16 - 1]);
    for (let y = PADB; y < PADB + 16; y++) for (let z = 1; z < 17; z++) for (let x = 1; x < 17; x++) { const o = (y * 18 + z) * 18 + x; if (P[o] === A[o]) continue; seen++; if (!P[o] && [1, -1, 18, -18].some(d => tr[P[o + d]] === 2)) shaft++; if (P[o] && tr[P[o]] !== 2) ok(0, 'a stem became ' + L.pal[P[o]]); } } }
  // somebody goes through
  for (const k of cells) { const [x, z] = k.split(',').map(Number), r = reeds.get(k); Grass.mark(x, r ? r[1] : Math.floor(L.T.at(x, z)), z, Life.T, 1, 0); }
  for (const r of Grass.pend) Grass.show(r, Life.T); Grass.pend = [];
  let left = 0, dry = 0; for (const k of cells) { const r = reeds.get(k); if (!r) continue; through++; for (let i = 0; i < r[3]; i++) if (pl[L.get(r[0], r[1] + i, r[2])]) left++; }
  each((x, y, z, k) => { if (wet(x, y, z) && tr[was.get(k)] !== 2 && !pl[was.get(k)]) dry++; });
  const h1 = holes(), u1 = hung();
  console.log(`  ${biome} ${site}: ${reeds.size} plants in water, ${cells.size} cells walked; holes in the water ${h0} → ${h1}, hanging ${u0} → ${u1}, left standing ${left}; round the stems that stand ${shaft} dry cells of ${seen}`);
  ok(h1 <= h0, `${biome}: ${h1 - h0} holes in the water where somebody went`); ok(u1 <= u0, `${biome}: ${u1 - u0} pieces of plants hang over the water`); ok(!left, `${biome}: ${left} cells of trodden plants stand`);
  ok(!shaft, `${biome}: ${shaft} dry cells in the water round stems`); ok(!dry, `${biome}: ${dry} cells that held no plant became water`);
  // half way back, and back
  Life.T += GRASS.grow * 4.5; for (const r of [...Grass.cells.values()]) Grass.show(r, Life.T); ok(holes() <= h0, `${biome}: holes while the plants grow`);
  Life.T += GRASS.grow * 40; for (const r of [...Grass.cells.values()]) Grass.show(r, Life.T); let other = 0; each((x, y, z, k) => { if (L.get(x, y, z) !== was.get(k)) other++; });
  ok(!other, `${biome}: ${other} cells are not what they were when all is grown back`); ok(!Grass.cells.size, `${biome}: ${Grass.cells.size} marks never end`);
}
ok(through > 100, `only ${through} plants in water were walked through`);
ok(tallest <= GRASS.tall, `a plant of ${tallest} cells, more than what is trodden as one (${GRASS.tall})`); console.log(`  the tallest plant ${tallest} cells`);
{   // beside water that falls or stands higher, and with a bank between: no water; through a clump: water
  const { L } = land(W, { seed: 7, site: [], biome: 'meadow', trees: 0 }), M = new Map(), B = L.B, K = (x, y, z) => x + ',' + y + ',' + z, get = (x, y, z) => M.get(K(x, y, z)) || (y < 0 ? B.stone : 0), put = (x, y, z, id) => M.set(K(x, y, z), id), wat = B.water, at = (x, y, z) => L.still ? L.still(x, y, z, get) : 0;
  for (let y = 0; y < 9; y++) put(0, y, 0, wat); put(1, 0, 0, B.reed); put(1, 1, 0, B.reed); ok(at(1, 0, 0) === 0, 'grass at the foot of a fall became water');
  M.clear(); put(0, 0, 0, wat); put(1, 0, 0, B.stone); put(2, 0, 0, B.reed); ok(at(2, 0, 0) === 0, 'water went through a bank');
  M.clear(); for (let y = 0; y < 2; y++) { put(0, y, 0, wat); for (let x = 1; x < 4; x++) put(x, y, 0, B.reed); } for (let x = 1; x < 4; x++) put(x, 2, 0, B.reed);
  ok(at(3, 1, 0) === wat && at(3, 0, 0) === wat, 'no water inside a clump of reeds'); ok(at(3, 2, 0) === 0, 'water over the level of the lake');
}
console.log(fails ? `reedway.test: ${fails} failed` : 'reedway.test ok'); process.exit(fails ? 1 : 0);
