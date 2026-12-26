// The crown of a tree planted in a settlement is foliage, whatever the land it stands in (Settle.tree in src/game/34_settle.js):
//   node tools/treesoft.test.mjs
// Foliage is passable (docs/ARCHITECTURE.md "Nothing is inside anything"), so whoever walks a street or stands in a yard may have a low
// crown round the head, and the walking grid of the residents (Folk.nav) counts the trunk alone as a wall. In the land of mushrooms the
// leaves of the planted trees were made of the block of a mushroom cap, a hard one: a resident of a village stood under a tree with the
// head inside a block (tools/occ.test.mjs, world 777). Checked here on the real blocks of the land, for every land and every variant of
// a tree: outside the wood of the tree every block of it is one a body passes through, and what the crown is made of keeps its colour.
import { game } from './gen/load.mjs';
import { land } from './gen/lib.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const W = await game(), { MAT, Settle, GENV } = W, SPEC = { seed: 777, type: 'cottage', site: ['island'], biome: 'meadow', ...GENV };
const { L } = land(W, SPEC), SOFT = new Set([MAT.leaves, MAT.petal, MAT.biolum]), LANDS = 9, BIG = 40;
const hex = id => L.pal[id][1], hard = new Map(); let trees = 0, cells = 0;
for (let b = 0; b < LANDS; b++) for (let k = 0; k < 5; k++) for (let H = 12; H <= 30; H += 3) {
  const t = { x: 0, z: 0, y: 80, H, k, b, palm: b === 2 ? 1 : 0, seed: Math.imul(b * 1000 + k * 100 + H, 83492791) | 0 }; trees++;
  Settle.tree(L, t, -BIG, -BIG, BIG, BIG, (x, y, z, id) => { if (!id) return; cells++; const m = L.pm[id]; if (m !== MAT.wood && !SOFT.has(m)) { const q = `land ${b}, ${hex(id)}`; hard.set(q, (hard.get(q) || 0) + 1); } });
}
ok(trees && cells > 10000, `${trees} trees of ${LANDS} lands drawn, ${cells} blocks`);
ok(!hard.size, 'a planted tree is wood and foliage, nothing else' + (hard.size ? ': hard blocks in the crown ' + [...hard].map(([q, n]) => `${q} (${n})`).join('; ') : ''));
// the colours of the mushroom land stay: its trees are told from those of a meadow
const leaf = (b, k) => { let c = null; Settle.tree(L, { x: 0, z: 0, y: 80, H: 20, k, b, seed: 5 }, -BIG, -BIG, BIG, BIG, (x, y, z, id) => { if (id && L.pm[id] !== MAT.wood) c = hex(id); }); return c; };
const caps = [0, 1, 2].map(k => leaf(8, k)), want = L.B.cap3.map(hex);
ok(caps.join() === want.join(), `the crowns of the mushroom land have the colours of its caps (${caps.join(', ')})`);
console.log(bad ? `treesoft: ${bad} failed` : 'treesoft: ok'); process.exit(bad ? 1 : 0);
