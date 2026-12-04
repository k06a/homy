// A read of the column just read asks no map: node tools/lookcol.test.mjs
// Whoever feels the world cell by cell (the body of a vehicle against the ground, a walker against a wall, a ray) reads the same
// column of 16 × 16 cells many times running. Land.get knew its last column; Land.look, the door of every read inside a frame
// (occAt, and through it solid, raycast, has), asked the map of columns each time before it came to it: a key and a lookup a read,
// 12% of a frame in a town with traffic (the profile of the taxi scene, build 599). The last column is the answer at once:
// 1. inside a frame, reads of cells of one column (get, occAt, solid) ask the map of columns once at most;
// 2. the answers are those of a land that forgets its last column before every read;
// 3. a column that is not loaded still reads as nothing and makes nothing inside a frame (the rule of tools/readgen.test.mjs).
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';
const W = await game(), spec = { seed: 20261129 }, L = land(W, spec, house(W, spec)).L, LandC = W.Land;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
const cx = 40, cz = 40; L.col(cx, cz); L.col(cx + 1, cz);   // (made outside a frame, 600 cells from the lot)
const cells = []; for (let i = 0; i < 4000; i++) cells.push([cx * 16 + (i * 7 & 15), 40 + (i * 13) % 60, cz * 16 + (i * 11 & 15)]);
const count = f => { const M = L.cols, has = M.has, get = M.get; let n = 0; M.has = function (k) { n++; return has.call(this, k); }; M.get = function (k) { n++; return get.call(this, k); };
  LandC.fr = 1; try { f(); } finally { LandC.fr = 0; delete M.has; delete M.get; } return n; };
// 1
L.lastCol = null; const asks = count(() => { for (const c of cells) { L.get(c[0], c[1], c[2]); L.occAt(c[0], c[1], c[2]); L.solid(c[0], c[1], c[2]); } });
assert.ok(asks <= 2, `12000 reads of cells of one column asked the map of columns ${asks} times (at most 2)`);
pass(`12000 reads of one column: the map of columns asked ${asks} times`);
// 2
const a = [], b = []; LandC.fr = 1;
try { for (const c of cells) a.push(L.get(c[0], c[1], c[2]), L.occAt(c[0], c[1], c[2]), +L.solid(c[0], c[1], c[2]));
  for (const c of cells) { L.lastCol = null; const g = L.get(c[0], c[1], c[2]); L.lastCol = null; const o = L.occAt(c[0], c[1], c[2]); L.lastCol = null; b.push(g, o, +L.solid(c[0], c[1], c[2])); } } finally { LandC.fr = 0; }
assert.deepEqual(a, b, 'the same answers with and without the last column');
assert.ok(a.some(v => v > 0) && a.some(v => v === 0), 'solid cells and air were both read');
pass('every answer is that of a land without a last column');
// 3
const n0 = L.cols.size; LandC.fr = 1; let far;
try { far = [L.get(90000, 60, 90000), L.occAt(90000, 60, 90000), L.solid(90000, 60, 90000), L.get(cx * 16 + 3, 50, cz * 16 + 3) >= 0]; } finally { LandC.fr = 0; }
assert.deepEqual(far, [0, 0, false, true], 'a column that is not loaded reads as nothing inside a frame');
assert.equal(L.cols.size, n0, 'and no column was made');
pass('inside a frame a column that is not loaded reads as nothing and makes nothing');
console.log(`\n${ok} checks passed`);
