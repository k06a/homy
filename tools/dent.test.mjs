// Dents in the models of the vehicles (src/game/59_dent.js), without a browser: node tools/dent.test.mjs
// Every class of the car generator (several looks each) and the hand-made vehicles get a blow at the front, the rear, each side, a corner and
// the roof. Checked: the model keeps its size and its parts; the skin in the middle of the patch is pushed in by about the depth asked for and
// nowhere outside the patch and its margin; the cabin closed before stays closed (no hole opens between the columns of a dent, glass aside);
// the same dents give the same voxels; two dents in one place go deeper than one; a dent costs a few milliseconds.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Model, bakeItem, itemDef } from '../build/dsl.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { CAR } = await import('../build/items/71_cars.mjs');
const { dentModel } = new Function(fs.readFileSync(path.join(ROOT, 'src/game/59_dent.js'), 'utf8') + '; return { dentModel };')();

const defs = [];
for (const c in CAR.body) for (let n = 0; n < 4; n++) { const mk = CAR.make(CAR.look(c, n * 5 + 1)); defs.push({ id: c + '~' + (n * 5 + 1), meta: { name: c, cat: 'cars', size: mk.size, slots: mk.slots }, fn: mk.draw }); }
for (const id of ['car_bus', 'tractor', 'car_fire', 'motorcycle', 'quad', 'golf_cart', 'scooter', 'cart_hay']) { const d = itemDef(id); if (d) defs.push(d); }
assert(defs.length > 30, 'vehicles to test: ' + defs.length);

const draw = (def, D, glass) => { const m = new Model(def.id, def.meta); def.fn(m); if (D) dentModel(m, D, glass); return m; };
const solid = (m, x, y, z) => m.parts.some(p => p.g && !(p.anim && (p.anim.t === 'spin' || p.anim.t === 'wheel')) && p.g[(y * m.D + z) * m.W + x]);
const any = (m, x, y, z) => m.parts.some(p => p.g && p.g[(y * m.D + z) * m.W + x]);
// the empty voxels reachable from outside the box (6-neighbours), as a mask
const outside = m => {
  const W = m.W, H = m.H, D = m.D, o = new Uint8Array(W * H * D), st = [];
  const go = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) return; const i = (y * D + z) * W + x; if (o[i] || any(m, x, y, z)) return; o[i] = 1; st.push(x, y, z); };
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) { go(0, y, z); go(W - 1, y, z); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { go(x, y, 0); go(x, y, D - 1); }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { go(x, 0, z); go(x, H - 1, z); }
  while (st.length) { const z = st.pop(), y = st.pop(), x = st.pop(); go(x + 1, y, z); go(x - 1, y, z); go(x, y + 1, z); go(x, y - 1, z); go(x, y, z + 1); go(x, y, z - 1); }
  return o;
};
// the first solid voxel of the body from outside along an axis through (a, b): A 0 — along x at (y a, z b), 1 — down from the top at (x a, z b), 2 — along z at (x a, y b)
const first = (m, A, sg, a, b) => {
  const L = [m.W, m.H, m.D][A];
  for (let t = 0; t < L; t++) { const p = sg > 0 ? t : L - 1 - t, x = A === 0 ? p : a, y = A === 1 ? p : A === 0 ? a : b, z = A === 2 ? p : b; if (solid(m, x, y, z)) return t; }
  return -1;
};

let n = 0, ms = 0, leaks = 0, worst = '';
for (const def of defs) {
  const [W, H, D] = def.meta.size, base = draw(def), out0 = outside(base);
  const glass = def.meta.slots.map(s => s[2] === 'glass'), mid = H * .45;
  // front (+z), rear (−z), left (−x), right (+x), the front-right corner, the roof: [the dent, the axis, which way the skin goes, where to look]
  const d = Math.max(3, Math.round(Math.min(W, D) * .12));
  const cases = [
    ['front', [W / 2, mid, D - 3, W * .3, H * .2, 3, 0, 0, -100, d], 2, -1],
    ['rear', [W / 2, mid, 3, W * .3, H * .2, 3, 0, 0, 100, d], 2, 1],
    ['left', [2, mid, D / 2, 2, H * .2, D * .15, 100, 0, 0, d], 0, 1],
    ['right', [W - 2, mid, D / 2, 2, H * .2, D * .15, -100, 0, 0, d], 0, -1],
    ['corner', [W - 3, mid, D - 3, 3, H * .2, 3, -70, 0, -70, d], 2, -1],
    ['roof', [W / 2, H - 2, D / 2, W * .25, 2, D * .2, 0, -100, 0, d], 1, -1],
  ];
  for (const [name, q, A, sg] of cases) {
    const t0 = performance.now(), m = draw(def, [q], null); ms += performance.now() - t0; n++;
    // the size and the parts stay: the model bakes as before
    const b = bakeItem({ id: def.id, meta: def.meta, fn: mm => { def.fn(mm); dentModel(mm, [q], glass); } });
    assert.equal(b.meta.parts.length, bakeItem(def).meta.parts.length, def.id + ' ' + name + ': the same parts');
    // pushed in where it was hit, by about the depth: the deepest move of a column of the patch
    { const U = A === 0 ? 1 : 0, V = A === 2 ? 1 : 2, dims = [W, H, D]; let best = 0, seen = 0;
      for (let v = Math.max(0, Math.ceil(q[V] - q[3 + V])); v < Math.min(dims[V], q[V] + q[3 + V]); v++) for (let u = Math.max(0, Math.ceil(q[U] - q[3 + U])); u < Math.min(dims[U], q[U] + q[3 + U]); u++) {
        const a = A === 1 ? u : A === 0 ? u : u, b = v, f0 = first(base, A, sg, a, b), f1 = first(m, A, sg, a, b); if (f0 < 0 || f1 < 0) continue; seen++; best = Math.max(best, f1 - f0);
      }
      if (seen) assert(best >= Math.round(d * .6) && (name === 'corner' || best <= Math.ceil(d * 1.45)), `${def.id} ${name}: in by ${best}, asked ${d}`); }
    // nothing else moved: far from the patch (beyond the margin) every voxel is as it was
    const R = Math.max(3, d * 1.3) + 1;
    for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const p = [x + .5, y + .5, z + .5]; let far = false;
      for (let k = 0; k < 3; k++) { const n3 = [q[6], q[7], q[8]][k]; if (Math.abs(n3) > 1e-6) continue; if (Math.abs(p[k] - q[k]) > q[3 + k] + R) far = true; }
      if (far && solid(base, x, y, z) !== solid(m, x, y, z)) assert.fail(`${def.id} ${name}: a voxel changed far from the dent at ${x},${y},${z}`);
    }
    // no hole into a closed cabin (without shattering the glass)
    const o1 = outside(m); let leak = 0;   // (the voids of the crushed part itself are outside now, rightly: only a cabin opened beyond the dent counts)
    for (let i = 0; i < o1.length; i++) if (o1[i] && !out0[i] && !base.parts.some(p => p.g && p.g[i])) { const c = [i % W + .5, Math.floor(i / (W * D)) + .5, Math.floor(i / W) % D + .5]; if (c.some((v, k) => Math.abs(v - q[k]) > q[3 + k] + R + 2 + (q[6 + k] ? d * 1.6 + 2 : 0))) leak++; }
    leaks += leak; if (leak > 0) worst += ` ${def.id}/${name}:${leak}`;
    // the same dents, the same voxels
    const m2 = draw(def, [q], null); assert(m.parts.every((p, i) => !p.g || p.g.every((v, j) => v === m2.parts[i].g[j])), def.id + ' ' + name + ': deterministic');
  }
  // two blows in one place go deeper than one: the outermost skin of the patch is further in
  const q = [W / 2, mid, D - 3, W * .3, H * .2, 3, 0, 0, -100, d], front = mm => { let f = 1e9; for (let y = Math.ceil(q[1] - q[4]); y < q[1] + q[4]; y++) for (let x = Math.ceil(q[0] - q[3]); x < q[0] + q[3]; x++) { const t = first(mm, 2, -1, x, y); if (t >= 0) f = Math.min(f, t); } return f; };
  assert(front(draw(def, [q, q], null)) > front(draw(def, [q], null)), def.id + ': a second blow goes deeper');
}
console.log(`${defs.length} vehicles, ${n} dents, ${(ms / n).toFixed(2)} ms a dent, cells opened into closed cabins: ${leaks}${worst ? ' (most:' + worst + ')' : ''}`);
assert(!worst, 'holes into the cabin:' + worst);
console.log('ok');
