// The gravity kernel (src/game/77_fall.js) on small hand-made scenes: node tools/fall.test.mjs
import fs from 'node:fs';
import assert from 'node:assert';
const src = fs.readFileSync(new URL('../src/game/77_fall.js', import.meta.url), 'utf8');
const MAT = new Proxy({}, { get: (t, k) => (t[k] ??= 1 + Object.keys(t).length) });
const B64 = fs.readFileSync(new URL('../wasm/homy_fall.wasm', import.meta.url)).toString('base64');
const { Fall, FALL } = new Function('MAT', 'FALL_B64', src + '; return { Fall, FALL };')(MAT, B64);
// every scene is solved by both twins: the Rust one (wasm/fall) must give the same cells, pieces, order and grid as the JS one
let twins = 0;
const both = (g, nx, ny, nz, hit) => {
  const g1 = g.slice(), g2 = g.slice(), a = Fall.js(g1, nx, ny, nz, hit), b = Fall.rust(g2, nx, ny, nz, hit);
  assert(b, 'the Rust twin runs'); assert.deepEqual(b.idx, a.idx, 'the same cells'); assert.deepEqual(b.comp, a.comp, 'the same pieces'); assert.deepEqual(b.att, a.att, 'the same touching'); assert.equal(b.lean, a.lean, 'the same leaning on the edge');
  assert(g1.every((v, i) => v === g2[i]), 'the same grid after'); twins++; return a;
};
// a scene: ground at y = 1 (anchors), blocks of limit 3 put by box(); the outer layer stays empty
const scene = (nx, ny, nz) => {
  const g = new Uint8Array(nx * ny * nz), I = (x, y, z) => (y * nz + z) * nx + x;
  for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) g[I(x, 1, z)] = 255;
  const box = (x0, y0, z0, x1, y1, z1, v = 3) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) g[I(x, y, z)] = v; };
  const cut = (x0, y0, z0, x1, y1, z1) => { const h = []; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (g[I(x, y, z)]) h.push(I(x, y, z)); return Int32Array.from(h); };
  const run = hit => { const r = both(g, nx, ny, nz, hit); const by = new Map(); for (const i of r.idx) { const y = Math.floor(i / (nx * nz)); by.set(y, (by.get(y) || 0) + 1); } return { r, n: r.idx.length, by, pieces: r.att.length }; };
  return { g, I, box, cut, run };
};
{ // a wall 40 long, 30 high, one block thick, with a hole 10 wide and 7 high at its foot: a triangle of masonry comes down, the rest stands
  const s = scene(50, 40, 12); s.box(5, 2, 5, 44, 31, 5);
  const a = s.run(s.cut(20, 2, 5, 29, 8, 5));
  assert(a.n >= 8 && a.n <= 40, 'arch size ' + a.n); assert.equal(a.pieces, 1);
  const rows = [...a.by.keys()].sort((p, q) => p - q); assert.equal(rows[0], 9); assert(a.by.get(rows[0]) >= a.by.get(rows[rows.length - 1]), 'the arch narrows upwards');
  for (let i = 1; i < rows.length; i++) assert(a.by.get(rows[i]) <= a.by.get(rows[i - 1]));
  assert.deepEqual(s.run(s.cut(20, 2, 5, 29, 8, 5)).r.idx, a.r.idx, 'the same answer every time');
  console.log('hole in a wall: arch of', a.n, 'blocks,', rows.length, 'courses');
  // a narrow hole (4 wide): nothing falls
  assert.equal(s.run(s.cut(20, 2, 5, 23, 8, 5)).n, 0);
  // the wall cut along its whole foot: all of it comes down as one piece that touches nothing
  const b = s.run(s.cut(5, 2, 5, 44, 4, 5)); assert.equal(b.n, 40 * 27); assert.equal(b.pieces, 1); assert.equal(b.r.att[0], 0);
}
{ // a room: four walls and a flat roof 20 × 20 (a span the model alone would not allow). Nothing falls without a reason; a wall cut away
  // over most of its length brings down a triangle of brick up to the roof; the roof slab holds on to the other three walls
  const s = scene(40, 30, 40), wall = () => { s.box(10, 2, 10, 29, 15, 10); s.box(10, 2, 29, 29, 15, 29); s.box(10, 2, 10, 10, 15, 29); s.box(29, 2, 10, 29, 15, 29); s.box(10, 16, 10, 29, 16, 29, 5); }; wall();
  assert.equal(s.run(new Int32Array(0)).n, 0, 'an untouched house stands');
  assert.equal(s.run(s.cut(18, 2, 10, 19, 5, 10)).n, 0, 'a small hole changes nothing');
  const a = s.run(s.cut(11, 2, 10, 28, 8, 10)); let roof = 0, far = 0; for (const i of a.r.idx) { const y = Math.floor(i / 1600), z = Math.floor(i / 40) % 40; if (y === 16) { roof++; if (z > 20) far++; } }
  assert(a.n > 40, 'the wall above the cut falls: ' + a.n); assert.equal(far, 0, 'the far half of the roof stays');
  // the whole front wall cut through at its foot, corners included: it still hangs on the side walls at the corners (they are bonded),
  // the middle of it comes down as a triangle
  const b = s.run(s.cut(10, 2, 10, 29, 4, 10)); let rb = 0; for (const i of b.r.idx) if (Math.floor(i / 1600) === 16) rb++; assert(b.n > 50, 'the wall falls: ' + b.n); console.log('front wall cut at its foot:', b.n, 'blocks fall,', rb, 'of them roof');
  console.log('wall cut under a roof:', a.n, 'blocks fall,', roof, 'of them roof');
}
{ // a tree: a trunk with a crown, cut through near the ground: everything above the cut is one loose piece; the stump stays
  const s = scene(30, 50, 30); s.box(15, 2, 15, 15, 30, 15, 5); s.box(10, 24, 10, 20, 34, 20, 5);
  const a = s.run(s.cut(15, 3, 15, 15, 8, 15)); assert.equal(a.n, 22 + 11 * 11 * 11 - 7); assert.equal(a.pieces, 1); assert.equal(a.r.att[0], 0);
  console.log('tree:', a.n, 'blocks in one loose piece');
}
{ // Build 466: within a blast and twice as far out nothing may hang. Support passes through faces only: a cube that
  // touches the rest at an edge or a corner alone looks as if it hangs in the air, so it falls (the sponge a ragged cut used to leave)
  const s = scene(20, 20, 20); s.box(5, 2, 5, 14, 9, 14);   // a block of rock
  // after the cut only edges and corners join these cells to the rock: (9, 10, 9) on the edge of (10, 9, 9), (12, 10, 12) on a corner
  s.box(9, 10, 9, 9, 10, 9); s.box(12, 10, 12, 12, 10, 12); s.box(9, 9, 9, 9, 9, 9);
  const a = s.run(Int32Array.from([s.I(9, 9, 9), s.I(12, 9, 12), s.I(11, 9, 12), s.I(12, 9, 11), s.I(11, 9, 11)]));
  const fell = new Set(a.r.idx); assert(fell.has(s.I(9, 10, 9)), 'a cube on the edge of another falls'); assert(fell.has(s.I(12, 10, 12)), 'a cube on the corner of another falls');
  assert.equal(a.n, 2, 'nothing else falls: ' + a.n);
}
{ // a corbel inside a wall still holds (the cell beside both closes the corner): a stair of brick stepping out of a wall stands
  const s = scene(20, 20, 8); s.box(2, 2, 3, 6, 12, 3);   // a wall 5 wide
  for (let k = 1; k <= 3; k++) s.box(7, 12 - k + 1, 3, 6 + k, 12 - k + 1, 3);   // a corbelled ledge: each course one further out, on the one under it
  assert.equal(s.run(new Int32Array(0)).n, 0, 'an untouched corbel stands');
}
{ // a leaf a tree touches at a corner only (nothing held it even before): it goes with the crown when the trunk is cut; the same leaf
  // on a tree nobody touched stays where it is
  const s = scene(30, 40, 30); s.box(10, 2, 10, 10, 20, 10, 5); s.box(8, 18, 8, 12, 22, 12, 5); s.box(13, 23, 13, 13, 23, 13, 5);   // the leaf at the corner of the crown
  s.box(22, 2, 22, 22, 20, 22, 5); s.box(20, 18, 20, 24, 22, 24, 5); s.box(25, 23, 25, 25, 23, 25, 5);   // the same tree beside it
  const a = s.run(s.cut(10, 4, 10, 10, 5, 10)), fell = new Set(a.r.idx);
  assert(fell.has(s.I(13, 23, 13)), 'the corner leaf goes with the crown'); assert(!fell.has(s.I(25, 23, 25)), 'the other tree keeps its leaf');
  assert.equal(a.pieces, 1, 'one piece');
}
{ // speed: a region as large as the game takes (126 × 126 × 80), a building of thin walls in it
  const s = scene(126, 80, 126); for (let k = 0; k < 6; k++) { s.box(20, 2, 20 + k * 16, 105, 60, 20 + k * 16); s.box(20 + k * 16, 2, 20, 20 + k * 16, 60, 105); } for (let f = 0; f < 4; f++) s.box(20, 15 + f * 14, 20, 105, 15 + f * 14, 105, 5);
  const hit = s.cut(40, 2, 20, 80, 8, 60), t = performance.now(), a = s.run(hit); console.log('large region:', a.n, 'blocks fall in', a.pieces, 'pieces,', Math.round(performance.now() - t), 'ms');
  for (const w of ['js', 'rust']) { Fall[w](s.g.slice(), 126, 80, 126, hit); const t = performance.now(); for (let i = 0; i < 3; i++) Fall[w](s.g.slice(), 126, 80, 126, hit); console.log('  ' + w + ':', Math.round((performance.now() - t) / 3), 'ms'); }
}
{ // random rubble in random rooms: the twins agree on whatever comes
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let t = 0; t < 30; t++) {
    const s = scene(24 + (t % 5) * 6, 30, 20 + (t % 3) * 8), nx = 24 + (t % 5) * 6, nz = 20 + (t % 3) * 8;
    for (let b = 0; b < 12; b++) { const x = 1 + Math.floor(rnd() * (nx - 8)), z = 1 + Math.floor(rnd() * (nz - 8)), y = 2 + Math.floor(rnd() * 15); s.box(x, y, z, x + Math.floor(rnd() * 6), y + Math.floor(rnd() * 10), z + Math.floor(rnd() * 6), [2, 3, 4, 5, 9][Math.floor(rnd() * 5)]); }
    const x = 2 + Math.floor(rnd() * (nx - 10)), z = 2 + Math.floor(rnd() * (nz - 10)); s.run(s.cut(x, 2, z, x + 6, 2 + Math.floor(rnd() * 12), z + 6));
  }
}
// ---- a picture smaller than the world (78_grav.js): its edge is an anchor 254, and the answer says whether it leans on that edge ----
// A world: ground at y = 1; win cuts a picture out of it as Crash.snapG does (the sides are edge anchors, the top one too when the world
// goes on above it, the bottom layer is the ground); grow doubles the picture round the cut while the answer leans on its edge
const world = (NX, NY, NZ) => {
  const s = scene(NX, NY, NZ), at = (x, y, z) => x < 1 || y < 1 || z < 1 || x > NX - 2 || y > NY - 2 || z > NZ - 2 ? 0 : s.g[s.I(x, y, z)];
  const win = (x0, z0, nx, ny, nz) => {
    const g = new Uint8Array(nx * ny * nz), J = (x, y, z) => (y * nz + z - z0) * nx + x - x0;
    for (let y = 1; y <= ny - 2; y++) for (let z = z0 + 1; z <= z0 + nz - 2; z++) for (let x = x0 + 1; x <= x0 + nx - 2; x++) {
      let v = at(x, y, z); if (!v) continue;
      if (v !== 255 && (x === x0 + 1 || x === x0 + nx - 2 || z === z0 + 1 || z === z0 + nz - 2 || y === ny - 2 && ny < NY)) v = 254;
      g[J(x, y, z)] = v;
    }
    return { g, J, nx, ny, nz, x0, z0 };
  };
  // the cells that fall in the world for a cut [x0, y0, z0, x1, y1, z1], as "x,y,z"
  const whole = c => { const g = s.g.slice(), hit = s.cut(...c), r = both(g, NX, NY, NZ, hit); assert.equal(r.lean, 0, 'a picture without an edge leans on none'); return new Set([...r.idx].map(i => [i % NX, Math.floor(i / (NX * NZ)), Math.floor(i / NX) % NZ].join())); };
  const grow = (c, r0 = 4) => {
    for (let r = r0, n = 1; ; r *= 2, n++) {
      const x0 = Math.max(0, c[0] - r - 2), z0 = Math.max(0, c[2] - r - 2), x1 = Math.min(NX - 1, c[3] + r + 2), z1 = Math.min(NZ - 1, c[5] + r + 2), ny = Math.min(NY, c[4] + r + 3);
      const W = win(x0, z0, x1 - x0 + 1, ny, z1 - z0 + 1), hit = [];
      for (let y = c[1]; y <= c[4]; y++) for (let z = c[2]; z <= c[5]; z++) for (let x = c[0]; x <= c[3]; x++) if (at(x, y, z)) hit.push(W.J(x, y, z));
      const R = both(W.g, W.nx, W.ny, W.nz, Int32Array.from(hit));
      const all = x0 === 0 && z0 === 0 && x1 === NX - 1 && z1 === NZ - 1 && ny === NY;
      if (R.lean && !all) continue;
      assert(!R.lean, 'the whole world leans on no edge');
      return { n, r, cells: W.nx * W.ny * W.nz, fell: new Set([...R.idx].map(i => [i % W.nx + x0, Math.floor(i / (W.nx * W.nz)), Math.floor(i / W.nx) % W.nz + z0].join())) };
    }
  };
  const same = (c, what) => { const a = whole(c), b = grow(c); assert.equal(b.fell.size, a.size, what + ': as many cells as in the whole world (' + b.fell.size + ' / ' + a.size + ')'); for (const k of a) assert(b.fell.has(k), what + ': the same cells'); return b; };
  return { ...s, at, win, whole, grow, same, NX, NY, NZ };
};
{ // a viaduct: a deck 5 wide on piers every 64 cells, 7 spans, its ends on the ground. One pier cut through: what it carried comes down,
  // some 25 cells of deck to each side; a small picture alone would say 3 (the deck "holds on" to the edge of the picture)
  const w = world(480, 40, 30), deck = () => { w.box(10, 20, 12, 469, 21, 16, 5); for (let k = 0; k < 8; k++) w.box(14 + k * 64, 2, 13, 16 + k * 64, 19, 15, 5); }; deck();
  const cut = [14 + 3 * 64, 8, 13, 16 + 3 * 64, 10, 15], small = w.win(cut[0] - 10, 0, 23, 25, w.NZ), hit = [];
  for (let y = cut[1]; y <= cut[4]; y++) for (let z = cut[2]; z <= cut[5]; z++) for (let x = cut[0]; x <= cut[3]; x++) hit.push(small.J(x, y, z));
  const S = both(small.g, small.nx, small.ny, small.nz, Int32Array.from(hit)); assert.equal(S.lean, 1, 'a picture that cuts the deck off leans on its edge');
  const a = w.same(cut, 'a pier of a viaduct'), xs = [...a.fell].filter(k => +k.split(',')[1] >= 20).map(k => +k.split(',')[0]), len = Math.max(...xs) - Math.min(...xs) + 1;
  assert(len >= 40 && len <= 60, 'the deck over the cut pier comes down, the next piers keep theirs: ' + len); assert(a.n > 2, 'the picture grew: ' + a.n);
  console.log('viaduct: a cut pier takes', len, 'cells of deck along (a small picture alone:', S.idx.length, 'blocks), after', a.n, 'pictures, the last of', a.cells, 'cells');
  // every pier gone: the whole deck between the banks comes down
  const all = w.whole([10, 8, 13, 469, 10, 15]); let dk = 0; for (const k of all) if (+k.split(',')[1] >= 20) dk++; assert(dk > 460 * 2 * 5 * .9, 'no pier, no deck: ' + dk);
}
{ // a tap of the pickaxe on a hillside, a hole in a house wall, a cell of a floor: the first small picture is the answer (no growth)
  const w = world(120, 60, 120); w.box(1, 2, 1, 118, 20, 118);   // rock
  w.box(40, 21, 40, 60, 34, 40); w.box(40, 21, 60, 60, 34, 60); w.box(40, 21, 40, 40, 34, 60); w.box(60, 21, 40, 60, 34, 60); w.box(40, 35, 40, 60, 35, 60, 5);   // a house on it
  for (const [c, what, n] of [[[80, 20, 80, 80, 20, 80], 'a cell of the hillside', 1], [[80, 14, 80, 82, 16, 82], 'a hole in the rock', 1], [[48, 24, 40, 49, 26, 40], 'a hole in a wall', 1], [[50, 35, 50, 50, 35, 50], 'a cell of the roof', 3]]) {
    const a = w.same(c, what); assert(a.n <= n, what + ': ' + a.n + ' pictures'); assert.equal(a.fell.size, 0, what + ': nothing falls');
  }
  // the wall under the roof cut along its foot: the picture grows up to the roof and the answer is that of the whole world
  const a = w.same([41, 21, 40, 59, 23, 40], 'a wall cut along its foot'); assert(a.fell.size > 50, 'the wall comes down: ' + a.fell.size);
  // a tall tree cut at its foot: the first picture ends below its crown
  w.box(90, 21, 90, 90, 50, 90, 5); w.box(86, 44, 86, 94, 54, 94, 5);
  const t = w.same([90, 22, 90, 90, 22, 90], 'a tree cut at its foot'); assert.equal(t.fell.size, 28 + 9 * 11 * 9 - 7, 'the whole tree above the cut'); assert(t.n >= 3);
}
{ // What was put into the air stands in the air: a platform that holds on to nothing; a block taken out of it takes nothing along,
  // a block put on it stays. A platform that got a post and lost it falls: that is a loss of support
  const s = scene(30, 30, 30); s.box(8, 12, 8, 20, 12, 20);
  assert.equal(s.run(new Int32Array(0)).n, 0, 'a platform in the air stands'); assert.equal(s.run(s.cut(14, 12, 14, 14, 12, 14)).n, 0, 'a block taken out of it takes nothing along');
  s.box(14, 13, 14, 14, 15, 14); assert.equal(s.run(s.cut(14, 15, 14, 14, 15, 14)).n, 0, 'nor does one taken off a tower on it');
  s.box(10, 2, 10, 10, 11, 10); const a = s.run(s.cut(10, 5, 10, 10, 5, 10)); assert(a.n > 150, 'a platform that lost its only post comes down: ' + a.n);
}
{ // random worlds, random cuts: whenever the answer of a picture leans on no edge, it is the answer of the whole world
  let seed = 11, grown = 0, first = 0; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  for (let t = 0; t < 60; t++) {
    const w = world(70, 40, 60);
    for (let b = 0; b < 4; b++) { const x = ri(2, 50), z = ri(2, 40); w.box(x, 2, z, x + ri(2, 14), ri(3, 12), z + ri(2, 14), 3); }   // hills
    for (let b = 0; b < 10; b++) { const x = ri(2, 55), z = ri(2, 45), y = ri(2, 30); w.box(x, y, z, Math.min(67, x + ri(0, 3) * ri(0, 8)), Math.min(37, y + ri(0, 10)), Math.min(57, z + ri(0, 3) * ri(0, 8)), [2, 3, 5, 9][ri(0, 3)]); }   // slabs, walls, posts
    for (let b = 0; b < 3; b++) { const z = ri(3, 55), y = ri(8, 30); w.box(2, y, z, 67, y, z + ri(0, 2), [3, 5, 9][ri(0, 2)]); for (let x = ri(4, 20); x < 66; x += ri(8, 30)) w.box(x, 2, z, x, y - 1, z, 5); }   // decks on posts
    for (let k = 0; k < 4; k++) { const x = ri(3, 60), z = ri(3, 50), y = ri(2, 25); const a = w.same([x, y, z, x + ri(0, 5), y + ri(0, 3), z + ri(0, 5)], 'world ' + t + ' cut ' + k); if (a.n > 1) grown++; else first++; }
  }
  console.log('random worlds: 240 cuts, the first picture was the answer for', first, ', the picture grew for', grown);
}
console.log('the Rust twin agreed on', twins, 'regions');
console.log('ok');
