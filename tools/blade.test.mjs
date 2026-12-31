// Grass as blades (src/game/23_blade.js):  node tools/blade.test.mjs   (plain node, no build; PART=1..7)
//  1. one picture of a plant: the mesher leaves out exactly the cells the blades draw. In a real land every plant cell with a root is out of the
//     padded copy (Blade.strip) and stands in a record (Blade.scan) that is as tall as the stack; what hangs in the air stays a cube, whole;
//  2. a glowing flower on a pale stem is a plant, a mushroom with a glow under its cap is not;
//  3. the height of the turf comes from the ground and the place alone: moss < a lawn < a meadow < sedge < standing rye, and no jump between
//     two cells of one ground;
//  4. a blade keeps its length however far it leans (arc of the shader, run here as it is written), and its foot stays;
//  6. what the blades draw as a flower is no obstacle: the land (Land.stem) and the blades (Blade.scan) name the same pale stems, and a body
//     passes them (Land.solid), while the stem of a mushroom stands;
//  7. the one pass of Blade.strip takes out what the plain rule does, column by column, in real land and in noise, and asks nothing of bare ground;
//  5. far off there are fewer blades and each is wider: the number falls continuously, and never to nothing.
import fs from 'node:fs';
import { game } from './gen/load.mjs';
import { land } from './gen/lib.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } };
const on = n => !process.env.PART || process.env.PART.split(',').includes(String(n));
const W = await game(), { MAT, PADB, PADN, LNCY, Vox } = W;
const src = fs.readFileSync(new URL('../src/game/23_blade.js', import.meta.url), 'utf8');
const Grass = { L: null, tint: new Map() }, env = { MAT, PADB, LNCY, Vox, vnoise: W.vnoise, clamp: W.clamp, ckey: W.ckey, WAVE: W.WAVE, WIND_GLSL: '', SWAY_GLSL: '', LEAF_LV: 5, FS_MAIN: '#version 300 es', Grass };
const { Blade, BLADE, BLADE_K, BLADE_ID, VS_BLADE } = new Function(...Object.keys(env), src + '\nreturn { Blade, BLADE, BLADE_K, BLADE_ID, VS_BLADE };')(...Object.values(env));
const KN = Object.keys(BLADE_K), rec = (a, i) => ({ x: a[i] & 15, z: a[i] >>> 5 & 15, y: a[i] >>> 10 & 511, k: KN[a[i] >>> 19 & 15], h: a[i] >>> 31 ? (a[i] >>> 23 & 31) / 4 : (a[i] >>> 23) / BLADE.q, lf: a[i] >>> 31 ? a[i] >>> 28 & 7 : 0 });   // (lf: how high the leaf it stands on is over what holds it)
// the padded copy of a chunk, made the way Land.meshChunk makes it, all of it from the cells
const pad = (L, cx, cy, cz) => { const P = new Uint16Array(PADN); for (let y = 0, o = 0; o < PADN; y++) for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) { const Y = cy * 16 - PADB + y; P[o++] = Y < 0 ? L.B.stone : L.get(cx * 16 - 1 + x, Y, cz * 16 - 1 + z); } return P; };

let all = 0;
if (on(1)) for (const [seed, biome] of [[323441721, 'meadow'], [7, 'swamp'], [11, 'mushroom']]) {
  const { L } = land(W, { seed, site: [], biome, trees: 1 }), pl = L.plant; let stacks = 0, turf = 0, cells = 0, hung = 0, bad = { left: 0, gone: 0, tall: 0, bare: 0, float: 0, leaf: 0 }, leaves = 0;
  for (let cz = -6; cz < 6; cz += 2) for (let cx = 14; cx < 22; cx += 2) {
    const col = L.col(cx, cz), r = Blade.scan(L, col), at = new Map(); ok(Blade.scan(L, col) === r, 'the records of a column are not kept');
    for (let i = 0; i < r.p.length; i += 2) { const q = rec(r.p, i); let n = 0; while (pl[L.get(cx * 16 + q.x, q.y + n, cz * 16 + q.z)] || L.get(cx * 16 + q.x, q.y + n, cz * 16 + q.z) === L.B.dot) n++; at.set(q.x + q.z * 16 + q.y * 256, n); stacks++;
      let u = 0; for (let b; u < 5 && (!(b = L.get(cx * 16 + q.x, q.y - 1 - u, cz * 16 + q.z)) || L.soft[b]); u++); if (q.lf !== u) bad.leaf++; if (u) leaves++; if (Math.abs(q.h - Math.min(n, BLADE.up)) > .3) bad.tall++; }
    for (let i = 0; i < r.t.length; i += 2) { const q = rec(r.t, i), g = L.get(cx * 16 + q.x, q.y - 1, cz * 16 + q.z); turf++; if (L.pm[g] !== MAT.grass) bad.bare++; if (!(q.h > 0)) bad.bare++; }
    let y0 = 0; for (let cy = 0; cy < LNCY; cy++) {
      const c = (col.ch || col.z)[cy]; if (c === 0) continue; const A = pad(L, cx, cy, cz), P = A.slice(); Blade.strip(L, P, [cx * 16 - 1, cy * 16 - PADB, cz * 16 - 1]);
      for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const o = ((y + PADB) * 18 + z + 1) * 18 + x + 1, id = A[o], Y = cy * 16 + y; if (P[o] !== id && !pl[id] && id !== L.B.dot) bad.gone++;
        if (P[o] === 65535) bad.gone++; if (!pl[id]) continue; cells++;
        let f = Y; while (f > 0 && (pl[L.get(cx * 16 + x, f, cz * 16 + z)] || L.get(cx * 16 + x, f, cz * 16 + z) === L.B.dot && at.has(x + z * 16 + f * 256) === false && f > 0 && at.has(x + z * 16 + (f - 1) * 256))) f--; f++;
        const drawn = at.has(x + z * 16 + f * 256) || at.has(x + z * 16 + (f - 1) * 256);
        if (P[o] === id) { if (drawn) bad.left++; else hung++; }   // drawn twice, or a plant that hangs in the air: a cube
      }
    }
  }
  console.log(`  ${biome}: ${stacks} plants, ${turf} cells of turf, ${cells} plant cells, ${hung} of them hang and stay cubes`);
  ok(stacks > 300 && turf > 1000, `${biome}: too little grew to tell`); ok(!bad.gone, `${biome}: ${bad.gone} cells that are no plants left the mesh`);
  ok(!bad.left, `${biome}: ${bad.left} plant cells are drawn twice`); ok(!bad.tall, `${biome}: ${bad.tall} plants are not as tall as their stacks`); ok(!bad.leaf, `${biome}: ${bad.leaf} plants do not know the leaf they stand on`); all += leaves; ok(!bad.bare, `${biome}: ${bad.bare} cells of turf on no grass`);
}
if (on(2)) {
  const { L } = land(W, { seed: 7, site: [], biome: 'meadow', trees: 0 }), B = L.B, bio = B.bio[1], put = (P, x, y, z, id) => { P[((y + PADB) * 18 + z) * 18 + x] = id; };
  const P = new Uint16Array(PADN), at = (x, y) => P[((y + PADB) * 18 + 5) * 18 + x]; for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) put(P, x, 0, z, B.grass);
  put(P, 3, 1, 5, B.dot); put(P, 3, 2, 5, B.dot); put(P, 3, 3, 5, bio);                                          // a flower
  put(P, 8, 1, 5, B.dot); put(P, 8, 2, 5, B.dot); put(P, 8, 3, 5, bio); put(P, 8, 4, 5, B.cap); put(P, 7, 3, 5, bio); put(P, 7, 4, 5, B.cap);   // a mushroom with a glow under its cap
  put(P, 13, 1, 5, B.dot); put(P, 13, 2, 5, B.cap);                                                               // a small mushroom
  put(P, 15, 6, 5, bio);                                                                                             // hangs in the air
  Blade.strip(L, P); ok(!at(3, 1) && !at(3, 2) && !at(3, 3), 'the pale stem of a glowing flower stays a cube');
  ok(at(8, 1) === B.dot && at(8, 2) === B.dot && at(8, 3) === bio && at(7, 3) === bio && at(8, 4) === B.cap, 'a mushroom lost its stem or the glow under its cap');
  ok(at(13, 1) === B.dot && at(13, 2) === B.cap, 'a small mushroom was taken for a flower'); ok(at(15, 6) === bio, 'a plant in the air is gone');
}
if (on(1)) ok(all > 2, `only ${all} flowers stand on bushes`);
if (on(6)) for (const [seed, biome] of [[323441721, 'meadow'], [11, 'mushroom'], [5, 'autumn'], [7, 'swamp']]) {
  const { L } = land(W, { seed, site: [], biome, trees: 1 }), dot = L.B.dot; let n = 0, bad = 0, held = 0, other = 0, open = 0;
  for (let cz = -40; cz < 40; cz += 5) for (let cx = -40; cx < 40; cx += 5) {
    const r = Blade.scan(L, L.col(cx, cz)), at = new Set(), x0 = cx * 16, z0 = cz * 16; for (let i = 0; i < r.p.length; i += 2) { const q = rec(r.p, i); for (let y = q.y; L.get(x0 + q.x, y, z0 + q.z) === dot; y++) at.add(q.x + q.z * 16 + y * 256); }
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const g = Math.floor(L.T.at(x0 + x, z0 + z)); for (let y = Math.max(1, g - 6); y < g + 40; y++) if (L.get(x0 + x, y, z0 + z) === dot) {
      const s = L.stem(x0 + x, y, z0 + z), solid = L.solid(x0 + x, y, z0 + z); if (s !== at.has(x + z * 16 + y * 256)) bad++; if (s) { n++; if (solid) held++; } else { other++; if (!solid) open++; } } }
  }
  console.log(`  ${biome}: ${n} cells of pale stems, ${other} other cells of that flesh`); ok(!bad, `${biome}: the land and the blades disagree about ${bad} stems`); ok(!held && !open, `${biome}: ${held} stems of flowers stop a body, ${open} cells of mushrooms do not`);
  if (biome !== 'swamp') ok(n > 20, `${biome}: too few flowers to tell`);
}
if (on(3)) {
  const { L } = land(W, { seed: 7, site: [], biome: 'meadow', trees: 0 }), mean = g => { let s = 0, n = 0, j = 0, p = null; for (let z = 400; z < 520; z++) for (let x = 400; x < 520; x++) { const [k, h] = Blade.turf(L, g, x, z); s += h; n++; if (p && x > 400 && p[0] === k) j = Math.max(j, Math.abs(p[1] - h)); p = [k, h]; } return [s / n, j]; };
  let moss = 0, mn = 0; for (let z = 400; z < 520; z++) for (let x = 400; x < 520; x++) { const [k, h] = Blade.turf(L, 3, x, z); if (k === BLADE_ID.moss) { moss += h; mn++; } } moss /= mn;
  const lawn = mean(1)[0], mead = mean(2)[0], steppe = mean(4)[0], sedge = mean(5)[0]; console.log(`  heights, cells of 20 cm: moss ${moss.toFixed(2)}, a lawn ${lawn.toFixed(2)}, a meadow ${mead.toFixed(2)}, the steppe ${steppe.toFixed(2)}, sedge ${sedge.toFixed(2)}, rye 6`);
  ok(mn > 500 && moss < lawn && lawn < mead && mead < steppe && steppe < sedge && sedge < 5, 'the heights are not in order');
  for (const g of [1, 2, 3, 4, 5, 6, 7]) ok(mean(g)[1] < .75, `the turf of ground ${g} jumps by ${mean(g)[1].toFixed(2)} cells between neighbours`);
  const a = Blade.turf(L, 2, 450, 450).slice(); Blade.turf(L, 4, 1, 1); ok(Blade.turf(L, 2, 450, 450).every((v, i) => v === a[i]), 'the height depends on what was asked before');
  Grass.L = L; Grass.tint.set(-9999, 1); Grass.L = null;
}
if (on(4)) {   // arc() of the shader as it is written: vectors in the plane of U and D as pairs
  const body = VS_BLADE.match(/vec3 arc\(vec3 U, vec3 D, float L, float a, float b, float st, float t\)\{([\s\S]*?)\n\}/)[1].replace(/float /g, 'let ').replace(/return \(D\*x \+ U\*y\)\*L;/, 'return [x*L, y*L];').replace(/(\d)\.(?!\d)/g, '$1.0');
  const arc = new Function('L', 'a', 'b', 'st', 't', 'const { min, abs, max, sin, cos } = Math;' + body); let worst = 0;
  for (const a of [0, .3, .4]) for (const b of [0, 1e-4, .4, 1.1]) for (const st of [0, .3, .8]) { let s = 0, p = arc(6, a, b, st, 0); ok(!p[0] && !p[1], 'the foot moved'); for (let i = 1; i <= 400; i++) { const q = arc(6, a, b, st, i / 400); s += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } worst = Math.max(worst, Math.abs(s - 6)); }
  ok(worst < .01, `a blade of 6 cells changes its length by ${worst.toFixed(3)} as it leans`);
}
if (on(5)) {
  const n = (d, A) => Math.min(A, Math.max(A * Math.min(1, Math.pow(BLADE.full / Math.max(d, 1), BLADE.pow)), BLADE.least)), A = BLADE_K.turf.n; let p = n(0, A);
  ok(p === A, 'not all the blades at the feet'); for (let d = .5; d < 400; d += .5) { const q = n(d, A); ok(q <= p + 1e-9 && p - q < .3, `the blades jump at ${d}`); p = q; } ok(p >= 1, 'the grass thins out to nothing');
  ok(/clamp\(pow\(26\.0\/max\(d, 1\.\), 1\.15\), 0\., 1\.\)/.test(VS_BLADE), 'the shader counts the blades by another law'); for (let q = 0; q < 5; q++) ok(BLADE.dens(q) < BLADE.dens(q + 1) && BLADE.dens(q) >= .5, 'the density does not follow the quality');
  ok(BLADE.seg.every((s, i) => !i || s[0] > BLADE.seg[i - 1][0] && s[1] < BLADE.seg[i - 1][1]), 'the pieces of a blade do not fall with the distance');
}
if (on(7)) {
  // the rule as it reads: every column from its lowest cell up, a cell of a plant goes when what it stands on holds it, then what touches one that went
  const plain = (L, P, at) => {
    const pl = L.plant, dot = L.B.dot, n = P.length, low = 324 * (PADB - 3); let any = false; for (let i = 324 * (PADB - 1); i < n; i++) if (pl[P[i]] || P[i] === dot) { any = true; break; } if (!any) return 0;
    const over = o => { if (o < n && o >= low) return P[o] || 0; const c = (o % 324 + 324) % 324; return L.get(at[0] + c % 18, at[1] + Math.floor(o / 324), at[2] + (c / 18 | 0)); };
    let k = 0; const loose = [];
    for (let c = 0; c < 324; c++) {
      const x = c % 18, z = c / 18 | 0, rim = !x || !z || x > 16 || z > 16;   // (the rows deep under the chunk are copied for its own cells only: Land.meshChunk)
      let ok = true;
      for (let o = rim ? c + 324 * (PADB - 3) : c; o < n; o += 324) {
        const id = P[o], stem = id === dot;
        if (!pl[id] && !(stem && ok && L.stem(0, 0, 0, k => over(o + 324 * k)))) { ok = L.holds(id); continue; }
        if (!stem && L.pm[id] === MAT.biolum && L.holds(over(o + 324))) { ok = true; continue; }
        if (ok) { P[o] = 65535; k++; } else loose.push(o);
      }
    }
    for (const o of loose) { const x = o % 18, z = (o / 18 | 0) % 18; if (x && P[o - 1] === 65535 || x < 17 && P[o + 1] === 65535 || z && P[o - 18] === 65535 || z < 17 && P[o + 18] === 65535) { P[o] = 0; k++; } }
    if (k) for (let i = 0; i < n; i++) if (P[i] === 65535) P[i] = 0;
    return k;
  };
  for (const [seed, biome] of [[323441721, 'meadow'], [11, 'mushroom']]) {
    const { L } = land(W, { seed, site: [], biome, trees: 1 }), pl = []; for (let i = 1; i < L.pal.length; i++) if (L.plant[i]) pl.push(i); let r = seed % 1000 + 1, bad = 0, took = 0, asked = 0; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, holds = L.holds;
    for (let cx = 14; cx < 20; cx += 2) { const col = L.col(cx, 2); for (let cy = 0; cy < LNCY; cy++) if ((col.ch || col.z)[cy] !== 0) for (const noise of [0, 1500]) {
      const A = pad(L, cx, cy, 2), at = [cx * 16 - 1, cy * 16 - PADB, 31]; for (let k = 0; k < noise; k++) A[rnd() * PADN | 0] = rnd() < .4 ? L.B.dot : pl[rnd() * pl.length | 0];
      const a = A.slice(), b = A.slice(), ka = plain(L, a, at); let q = 0; L.holds = id => { q++; return holds.call(L, id); }; const kb = Blade.strip(L, b, at); delete L.holds;
      took += ka; if (ka !== kb || a.some((v, i) => v !== b[i])) bad++; if (q > A.reduce((s, id) => s + (pl.includes(id) || id === L.B.dot ? 4 : 0), 0)) asked++;
    } }
    // the chunks of rock under rock are passed over (col.bur, Land.meshChunk): the records of the column are the same
    for (let cx = 14; cx < 20; cx += 2) { const col = L.col(cx, 2), read = b => { col.bur = b; col.tf = null; const o = Blade.scan(L, col); return [...o.p, 7, ...o.t].join(); }; let b = 0; for (let cy = 0; cy < LNCY; cy++) if ((col.ch || col.z)[cy] !== 0 && L.buried(col, cy)) b |= 1 << cy;
      ok(b, `${biome}: no chunk of the column is buried`); ok(read(0) === read(b), `${biome}: other plants when the buried chunks are passed over`); }
    ok(took > 5000, `${biome}: too few plants to tell`); ok(!bad, `${biome}: ${bad} chunks lose other cells than the rule says`); ok(!asked, `${biome}: ${asked} chunks where cells that are no plants are asked what they hold`);
  }
}
console.log(fails ? `blade.test: ${fails} failed` : 'blade.test ok'); process.exit(fails ? 1 : 0);
