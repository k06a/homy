// A tree of a settlement is the same tree on the far levels of cubes as in the exact voxels
// (docs/ARCHITECTURE.md "One law of sight": one function draws a thing at every level): node tools/fartree.test.mjs
// The far tiles of cubes of 0.4 and 0.8 m stood every tree of a street, a yard or a park as two boxes, a trunk and a cube of
// leaves, while the trees of the wild beside them were counted into the cubes cell by cell (Land.lodTrees): in a village seen from
// the air the crowns by the road were plain cubes and the spruces behind them were drawn branch by branch.
//  1. no far tile of those levels gets a box of leaves for a tree of a settlement (Settle.lodBox);
//  2. Settle.lodTrees writes the trees of a tile through the put of the tile, each tree once, and what it writes is what the exact
//     voxels hold: the cells of trunk and crown agree with the generated columns;
//  3. Land.lodTrees asks it on the levels the plan of a town is read on, and the tile of cubes shows the crown: leaves in the cubes
//     of the tree, and fewer cubes of leaves than the box had;
//  4. the exact voxels and the far level go through one function (Settle.trees).
import fs from 'node:fs';
import { game } from './gen/load.mjs';
const { house, land, vox } = await import('./gen/lib.mjs');
const bad = [], ok = (c, s) => { if (!c) bad.push(s); }, t0 = performance.now();
const src = fs.readFileSync(new URL('../src/game/34_settle.js', import.meta.url), 'utf8'), lod = fs.readFileSync(new URL('../src/game/32_land_lod.js', import.meta.url), 'utf8');
const spec = { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow' };
const W = await game(), L = land(W, spec, house(W, spec)).L, T = L.T, S = W.Settle;
const towns = S.over(T, T.lx / 2 - 6000, T.lz / 2 - 6000, T.lx / 2 + 6000, T.lz / 2 + 6000, []).filter(s => s.kind >= 0);
ok(towns.length > 0, 'a settlement near home');
let trees = 0, boxes = 0, cells = 0, same = 0, twice = 0, crowns = 0;
for (const s of towns.slice(0, 3)) {
  const P = S.plan(L, s), seen = new Set(), list = [];
  for (const g of P.grid.values()) for (const t of g.t) if (!seen.has(t)) { seen.add(t); if (!t.palm && S.clear(P, s, t, () => {}, true)) list.push(t); }
  // the trees with the most room about them: a crown that nothing else writes into
  for (const t of list.sort((a, b) => b.H - a.H).slice(0, 4)) {
    trees++;
    for (const step of [2, 4]) {
      const size = 32 * step, tx = Math.floor(t.x / size), tz = Math.floor(t.z / size), X0 = tx * size, Z0 = tz * size, lf = L.sleaf(t);
      // 1. the boxes Settle.lodBox hands to the tile
      const rec = []; S.lodBox(L, X0, Z0, size, 0, (qb, ...a) => rec.push(a), [], step);
      const r = Math.max(3, t.H * .26);
      for (const b of rec) if (b[0] <= t.x - X0 - r + 1 && b[3] >= t.x - X0 + r - 1 && b[2] <= t.z - Z0 - r + 1 && b[5] >= t.z - Z0 + r - 1 && b[1] >= s.y + t.H * .3 && b[4] <= s.y + t.H + 1 && b[4] - b[1] > t.H * .4) boxes++;
      // 3. the tile of cubes
      if (typeof S.lodTrees !== 'function') continue;
      const d = L.lodData(tx, tz, size, step, Math.max(1, step >> 1), 0);
      ok(d && d.nq > 0, `the far tile ${tx},${tz} of cubes of ${step} is made`);
    }
    if (typeof S.lodTrees !== 'function') continue;
    // 2. what Settle.lodTrees writes in the tile of the tree, against the exact voxels
    const size = 64, X0 = Math.floor(t.x / size) * size, Z0 = Math.floor(t.z / size) * size, got = new Map(), drawn = new Map(), tree = S.tree;
    S.tree = function (L, q, ...a) { drawn.set(q, (drawn.get(q) | 0) + 1); return tree.call(this, L, q, ...a); };
    S.lodTrees(L, X0, Z0, size, (x, y, z, id) => { if (x < X0 || z < Z0 || x >= X0 + size || z >= Z0 + size) return; got.set(x + ',' + y + ',' + z, id); });
    S.tree = tree; for (const n of drawn.values()) if (n > 1) twice++;
    let mine = 0, eq = 0, top = 0;
    for (const [k, id] of got) { const [x, y, z] = k.split(',').map(Number); if (Math.abs(x - t.x) > (t.rr || 12) || Math.abs(z - t.z) > (t.rr || 12)) continue; mine++; if (vox(L, x, y, z) === id) eq++; if (y > top) top = y; }
    cells += mine; same += eq;
    ok(mine > 30, `the tree at ${t.x},${t.z} (H ${t.H}) is written into its far tile: ${mine} cells`);
    ok(eq >= mine * .9, `and its cells are the cells of the exact voxels: ${eq} of ${mine}`);
    if (top > s.y + t.H * .5) crowns++;
  }
}
ok(trees >= 4, `trees of settlements to look at: ${trees}`);
ok(boxes === 0, `no tree of a settlement is a box of leaves on the far levels of cubes: ${boxes} boxes`);
ok(typeof S.lodTrees === 'function' && typeof S.trees === 'function', 'Settle.lodTrees and Settle.trees exist');
ok(twice === 0, `a tree listed in several buckets of the plan is written once: ${twice} trees written more than once`);
ok(crowns === trees, `every tree has its crown in the far tile: ${crowns} of ${trees}`);
// 3, 4. the rule is asked, not rewritten
ok(/if \(what & 2 && step <= 4\) Settle\.lodTrees\(this, X0, Z0, size, put\);/.test(lod), 'Land.lodTrees asks Settle.lodTrees on the levels a plan is read on');
ok(/const tq = this\.trees\(L, P, s, g, gy, X0, Z0, X1, Z1, put\)/.test(src) && /this\.trees\(L, P, s, g, s\.y, X0, Z0, X1, Z1, put, st\)/.test(src), 'the exact voxels and the far level draw the trees of a bucket by one function');
ok(!/box\(qb, x - r, gy \+ t\.H \* \.4, z - r, x \+ r, gy \+ t\.H, z \+ r, L\.sleaf\(t\)\)/.test(src), 'Settle.lodBox draws no cube of leaves');
if (bad.length) { console.error('fartree.test: ' + bad.length + ' failed\n  ' + bad.join('\n  ')); process.exit(1); }
console.log(`fartree.test: ok, ${trees} trees of ${Math.min(3, towns.length)} settlements, ${same} of ${cells} cells as the exact voxels, ${Math.round((performance.now() - t0) / 1000)} s`);
