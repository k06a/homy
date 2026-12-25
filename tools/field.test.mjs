// The fields of the world (src/game/19_field.js, Terr.crop, 79_farm.js): node tools/field.test.mjs   (plain node, no build; PART=1..5)
//  1. a field is one crop: the plots of a block (4 × 3 of them, laid like bricks) all grow the same thing and are worked one after another
//     by one machine: block() and plotOf() are inverse, box() is where the plots are, in the new layout and in the old one;
//  2. a plot is a field whole or not at all: every cell of it off the grass margin of its block tells the crop of the plot, where the biome is mild;
//  3. farmland lies by the people: round the home street and round settlements in open mild country a good part of the dry land is worked, far more than
//     away from them; and it is a function of the place alone (another order, another copy, the point asked for before stays);
//  4. a world before FIELD_GW keeps its layout: plots of their own crop, every second row shifted;
//  5. one field near and far: the shader's account of a field (fieldAt of FIELD_GLSL, run here as it is written) gives the kind, the stage and the
//     progress that Farm.at gives the plants, over whole cycles; and the standing corn is a closed canopy.
import { game } from './gen/load.mjs';
import { land } from './gen/lib.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + (typeof m === 'function' ? m() : m)); } };
const on = n => !process.env.PART || process.env.PART.split(',').includes(String(n));
const A = await game(), B = on(3) ? await game() : null, { Field: F, FIELD, FIELD_GW, FARM, Farm } = A;
const make = (M, seed, gw) => { const h = land(M, { seed, site: [], biome: 'meadow', trees: 1 }); if (gw) { h.L.T.gw = gw; } return h.L; };
const SEEDS = [7, 323441721];

if (on(1)) for (const gw of [FIELD_GW, FIELD_GW - 1]) {
  const T = { gw, s: 1234 }, o = {}; let bad = 0, mix = 0, out = 0;
  for (let bz = -5; bz < 5; bz++) for (let bx = -5; bx < 5; bx++) { const q = F.box(T, bx, bz), kinds = new Set();
    for (let j = 0; j < 12; j++) { const [gx, gz] = F.plotOf(T, bx, bz, j); F.block(T, gx, gz, o); if (o.bx !== bx || o.bz !== bz || o.j !== j) bad++; kinds.add(F.kind(T, gx, gz));
      if (gx * 64 < q[0] || gx * 64 + 64 > q[0] + 256 || gz * 112 < q[1] || gz * 112 + 112 > q[1] + 336) out++;
      const [bx0, bz0, bx1, bz1] = F.span(gx * 64 + 9, gz * 112 + 9, gx * 64 + 9, gz * 112 + 9); if (bx < bx0 || bx > bx1 || bz < bz0 || bz > bz1) out++;
      const p = j && F.plotOf(T, bx, bz, j - 1); if (p && Math.abs(p[0] - gx) + Math.abs(p[1] - gz) !== 1) bad++; }   // the next plot lies beside the last
    if (kinds.size > 1) mix++; }
  ok(!bad, `gw ${gw}: ${bad} plots are not where their block says`); ok(!out, `gw ${gw}: ${out} plots lie outside the box or the span of their block`);
  ok(gw >= FIELD_GW ? !mix : mix > 90, `gw ${gw}: ${mix} of 100 blocks grow more than one crop`);
  if (gw >= FIELD_GW) ok(F.box(T, 0, 1)[0] - F.box(T, 0, 0)[0] === -128, 'the rows of fields are not laid like bricks');
}
if (on(2) || on(3)) for (const seed of SEEDS) {
  const L = make(A, seed), T = L.T, D = FIELD, near = [0, 0], far = [0, 0]; let ragged = 0, cells = 0, plots = 0;
  const S = A.Settle.over(T, -2600, -2600, 2600, 2600, []), dist = (x, z) => Math.min(Math.hypot(x - D.HOME[0], z - D.HOME[1]) - D.HOME[2], ...S.map(s => Math.hypot(x - s.x, z - s.z) - s.R));
  for (let gz = -20; gz <= 20; gz++) for (let gx = -35; gx <= 35; gx++) {
    const x = gx * 64 + 32, z = gz * 112 + 56, h = T.at(x, z); if (T.flat || T.rd || h < T.wl + 2 || T.b !== 0 && T.b !== 4 && T.b !== 5) continue;
    const k = F.plot(T, gx, gz), d = dist(x, z), a = d < 300 ? near : d > D.REACH ? far : null; if (a) { a[0]++; if (k) a[1]++; }
    if (!k || plots > 60) continue; plots++;
    const b = F.block(T, gx, gz, {}), q = F.box(T, b.bx, b.bz);
    for (let j = 0; j < 112; j += 9) for (let i = 0; i < 64; i += 7) { const X = gx * 64 + i, Z = gz * 112 + j; T.at(X, Z); const m = X - q[0] < D.MARGIN || Z - q[1] < D.MARGIN, mild = T.b === 0 || T.b === 4 || T.b === 5; cells++; if (T.crop(X, Z, T.b, T.m, T.f) !== (m || !mild ? 0 : k)) ragged++; }
  }
  if (on(2)) { let sliver = 0; for (let gz = -20; gz <= 20; gz++) for (let gx = -35; gx <= 35; gx++) { T.at(gx * 64 + 32, gz * 112 + 56); if ((T.flat > .5 || T.rd) && F.plot(T, gx, gz)) sliver++; } ok(!sliver, `seed ${seed}: ${sliver} plots are fields though a street or a settlement took their middle`);
    ok(plots > 20, `seed ${seed}: only ${plots} plots`); ok(!ragged, `seed ${seed}: ${ragged} of ${cells} cells of whole plots tell another crop`);
    // (a plot cleared in a wood kept the bare earth of the wood in every eighth cell: holes in the corn and in the bales)
    let holes = 0, land = 0; const g = L.ffx().far; for (let gz = -20; gz <= 20; gz++) for (let gx = -35; gx <= 35; gx++) { const k = F.plot(T, gx, gz); if (!k) continue; for (let i = 0; i < 12; i++) { const x = gx * 64 + 8 + i * 4, z = gz * 112 + 10 + i * 7, h = T.at(x, z); if (T.flat || T.rd || T.rk || T.sand || T.pool || h < T.wl + 2 || T.b !== 0) continue; land++; const y = Math.floor(h); Farm.T = 0; if (!L.pm || L.surf(x, z, y, 0, T.b, T.m, T.f, 0, 0, 0, 0, false) === L.B.dirt) holes++; } }
    ok(land > 200 && !holes, `seed ${seed}: ${holes} of ${land} cells of fields are bare earth of a wood`); }
  if (!on(3)) continue;
  console.log(`  seed ${seed}: ${near[1]} of ${near[0]} plots of dry mild land within 60 m of the people are fields, ${far[1]} of ${far[0]} far from them`);
  ok(near[1] > .25 * near[0], `seed ${seed}: no fields round the settlements: ${near}`); ok(near[1] / near[0] > 2 * far[1] / Math.max(1, far[0]), `seed ${seed}: farmland does not lie by the people: ${near} near, ${far} far`);
  const L2 = make(B, seed), T2 = L2.T; let diff = 0; for (let gz = 12; gz >= -12; gz--) for (let gx = 20; gx >= -20; gx--) if (B.Field.plot(T2, gx, gz) !== F.plot(T, gx, gz)) diff++; ok(!diff, `seed ${seed}: ${diff} plots differ between two copies asked in another order`);
  let moved = 0; T._fpl = null; T._fbk = null; for (let i = 0; i < 40; i++) { const x = i * 37 - 700, z = i * 53 - 900, st = () => [T.h, T.b, T.f, T.m, T.flat, T.pool, T.run, T.rk, T.rd, T.lk, T.q, T.wl, T.sand, T.sea].join(); T.at(x, z); const a = st(); F.plot(T, i - 20, i - 30); if (st() !== a) moved++; } ok(!moved, `seed ${seed}: the land forgot the point it was asked for ${moved} times`);
}
if (on(4)) { const T = make(A, 7, FIELD_GW - 1).T; let n = 0, bad = 0;
  for (let z = -2000; z < 2000; z += 31) for (let x = -2000; x < 2000; x += 37) { T.at(x, z); const k = T.crop(x, z, T.b, T.m, T.f); if (!k) continue; n++; const gz = Math.floor(z / 112), gx = Math.floor((x + (gz & 1) * 32) / 64); if (k !== 1 + Math.floor(A.hash2(gx, gz, T.s + 141) * 6)) bad++; }
  ok(n > 50 && !bad, `an old world has ${bad} of ${n} field cells of another crop than it had`); }
if (on(5)) {
  // the text of the shader as a function: the declarations lose their types, vectors become lists
  const src = A.FIELD_GLSL, i = src.indexOf('vec4 fieldAt(vec2 p) {'), body = src.slice(i + 'vec4 fieldAt(vec2 p) {'.length, src.indexOf('\n}\n', i))
    .replace(/ivec2 b = ivec2\(([^)]*)\)/g, 'let b = [$1]').replace(/\b(float|int|bool) (?=\w+ =)/g, 'let ');
  const at = new Function('p', 'uFarm', 'uFarmS', 'fdH', 'const { floor } = Math, mod = (a, b) => a - b * Math.floor(a / b), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), vec4 = (...a) => a;' + body);
  const fdH = (p, s) => Math.floor(A.hash2(p[0], p[1], s) * 16777216) / 16777216; let bad = 0, n = 0; const seen = new Set();
  for (const s of [7, 20261129]) { const T = { gw: FIELD_GW, s }; for (let i = 0; i < 6000; i++) {
    const x = Math.floor(A.hash2(i, 1, 5) * 9000 - 4500), z = Math.floor(A.hash2(i, 2, 5) * 9000 - 4500), t = A.hash2(i, 3, 5) * 24 * 80; if (((x % 64) + 64) % 64 < 2 || ((z % 112) + 112) % 112 < 2) continue;
    Farm.T = t; const o = Farm.at(T, x, z, t), g = at({ x, y: z }, Farm.day(), s, fdH); n++; seen.add(o.k + ':' + o.st); if (g[0] !== o.k || g[1] !== o.st || Math.abs(g[2] - o.g) > 1e-3 && (o.st === 1 && (o.k === 4 || o.k === 6) || o.st >= 4)) { if (bad++ < 3) console.log('  ', x, z, t, g, { ...o }); } } }
  ok(!bad, `${bad} of ${n} cells look like another field from afar`); ok(seen.size >= 5 * 3, 'the test met few stages: ' + [...seen]);
  // a closed canopy: a ripe wheat plot has a stem in nearly every cell off its tramlines
  const L = make(A, 7), T = L.T; Farm.reset(L); let p = null; for (let gz = -8; gz < 8 && !p; gz++) for (let gx = -12; gx < 12 && !p; gx++) if (F.plot(T, gx, gz) === 1) p = [gx, gz]; ok(p, 'no wheat near the start'); if (p) {
    Farm.T = 24 * (Farm.start(T, p[0], p[1], 1) + 8 * FARM.L - .2); let stems = 0, all = 0; const X0 = p[0] * 64 + 10, Z0 = p[1] * 112 + 10;
    for (let z = Z0; z < Z0 + 60; z++) for (let x = X0; x < X0 + 14; x++) { let top = 0; Farm.plant(L, x, z, 0, A.hash2(x, z, 77), (a, y, b, id) => { if (id && a === x && b === z) top = Math.max(top, y + 1); }); all++; if (top >= 3) stems++; }
    ok(stems > .97 * all, `the ripe wheat is no closed canopy: ${stems} of ${all} cells`); }
}
if (fails) { console.log(fails + ' failed'); process.exit(1); } console.log('field: ok');
