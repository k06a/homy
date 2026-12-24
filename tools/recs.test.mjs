// The record of a command's cell changes (Recs, src/game/68_hist.js), no browser: node tools/recs.test.mjs
// Anton, build 461 on an iPhone: the page died right after a blast of power 13-14 (×12 ➕). Such a blast changes 1.4 million cells and
// its record kept 16 bytes a change and the doubling slack (42 MB after the gravity of the blast). Now:
// 1. the changes come back exactly as pushed (rows, x/y/z/was/to, move, set), near and far from the first one, negative too;
// 2. a command in one place costs 10 bytes a change (16-bit offsets from its first cell); one cell beyond 32767 cells away switches the
//    record to 32 bits without losing any change;
// 3. do and undo write the world as before (undo walks backwards: the last change of a cell wins on undo, the first one's old id);
// 4. size and pack keep the changes and drop the slack;
// 5. a row that changes nothing (a landing that never happened) writes nothing on undo and redo;
// 6. a finished record is packed (seal): under a byte a cell for a crater with its rubble, undo and redo write the same world, it stays
//    packed after them, a cell taken and filled again keeps both of its changes, and a row added later joins the ones before it;
// 7. random records in every kind of place, with few and with very many different blocks: packed and spread out they do the same.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const tr = (ru, en) => en, instDims = () => [1, 1, 1], instColors = () => {}, Net = {};
const { Recs } = new Function('tr', 'instDims', 'instColors', 'Net', 'Flood', read('68_hist.js') + '; return { Recs };')(tr, instDims, instColors, Net, { cancel() {}, reset() {} });
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 2 ** 32;

{ const E = new Recs(); E.pack(); E.push(3, 4, 5, 6, 7); assert.deepEqual(E.rows(), [[3, 4, 5, 6, 7]], 'a row after an empty record was packed'); }
// 1 + 2: a blast-like record around a far place
const R = new Recs(), rows = [], X0 = -1998, Z0 = 665;
for (let i = 0; i < 50000; i++) { const r = [X0 + Math.floor((rnd() - .5) * 240), Math.floor(rnd() * 380), Z0 + Math.floor((rnd() - .5) * 240), Math.floor(rnd() * 65536), Math.floor(rnd() * 65536)]; rows.push(r); assert.equal(R.push(...r), i); }
assert.deepEqual(R.rows(), rows, 'the changes come back as pushed');
assert.equal(R.length, rows.length); for (const i of [0, 777, 49999]) { const r = rows[i]; assert.deepEqual([R.x(i), R.y(i), R.z(i), R.was(i), R.to(i)], r); }
R.move(10, X0 + 100, 5, Z0 - 100); rows[10] = [X0 + 100, 5, Z0 - 100, rows[10][3], rows[10][4]]; R.set(11, 9); rows[11][4] = 9;
assert.deepEqual(R.row(10), rows[10], 'move'); assert.deepEqual(R.row(11), rows[11], 'set');
R.pack(); assert.equal(R.bytes, rows.length * 10, 'one place: 10 bytes a change'); assert.deepEqual(R.rows(), rows, 'pack keeps the changes');
pass('a record in one place keeps every change in 10 bytes');
// one far change: 32 bits from then on, nothing lost
const far = [X0 + 40000, 3, Z0 - 50000, 1, 2]; R.push(...far); rows.push(far);
R.push(1e6, 300, -1e6, 4, 5); rows.push([1e6, 300, -1e6, 4, 5]);
assert.deepEqual(R.rows(), rows, 'a far change switches to 32 bits and keeps all the others');
R.pack(); assert.equal(R.bytes, rows.length * 16, '32 bits: 16 bytes a change'); assert.deepEqual(R.rows(), rows);
const Q = new Recs(4); Q.push(0, 0, 0, 1, 2); Q.move(0, -32768, 0, 32767); assert.deepEqual(Q.row(0), [-32768, 0, 32767, 1, 2], 'the edges of 16 bits');
Q.move(0, -32769, 0, 0); assert.deepEqual(Q.row(0), [-32769, 0, 0, 1, 2], 'one past them');
pass('one change far away switches the record to 32 bits, losing nothing');

// 3. do / undo against a map world
const W = () => { const m = new Map(); return { m, set(x, y, z, v) { m.set(x + ',' + y + ',' + z, v); }, get(x, y, z) { return m.get(x + ',' + y + ',' + z) || 0; } }; };
const w = W(), C = new Recs(), init = [];
for (let i = 0; i < 4000; i++) { const x = 100 + Math.floor(rnd() * 30), y = Math.floor(rnd() * 30), z = -50 + Math.floor(rnd() * 30), was = w.get(x, y, z), to = 1 + Math.floor(rnd() * 900); init.push([x, y, z]); C.push(x, y, z, was, to); w.set(x, y, z, to); }
const after = new Map(w.m); C.undo(w); for (const [x, y, z] of init) assert.equal(w.get(x, y, z), 0, 'undo gives every cell its first old id');
C.do(w); assert.deepEqual(new Map([...w.m].filter(([, v]) => v)), new Map([...after].filter(([, v]) => v)), 'do gives the world after');
pass('do and undo write the world as before and after');

// 4. size
const S = new Recs(2); for (let i = 0; i < 9; i++) S.push(i, i, -i, i, i + 1); S.size(5); assert.equal(S.length, 5); assert.deepEqual(S.row(4), [4, 4, -4, 4, 5]); S.size(100); S.push(7, 7, 7, 7, 7); assert.deepEqual(S.row(5), [7, 7, 7, 7, 7]); S.pack(); assert.equal(S.bytes, 6 * 10);
pass('size and pack keep the changes and drop the slack');
// 5. a landing that never happened writes nothing (a blast of power 10 on a beach: two pieces of thrown water came to the same cell, the
// second found it taken and its row was set to 0; a redo then emptied the cell the first had filled)
{ const w = W(), R = new Recs(); w.set(5, 5, 5, 7);
  R.push(5, 5, 5, 7, 0); w.set(5, 5, 5, 0);                       // the blast takes the cell
  const a = R.push(5, 5, 5, 0, 83); w.set(5, 5, 5, 83);           // a piece comes to lie in it
  const b = R.push(5, 5, 5, 0, 83); R.set(b, 0);                  // another was aimed there: it is gone, its row is 0 > 0
  R.undo(w); assert.equal(w.get(5, 5, 5), 7, 'undo gives the cell back'); R.do(w); assert.equal(w.get(5, 5, 5), 83, 'redo: the cell holds what came to lie in it'); assert.equal(R.to(a), 83);
  pass('a row that changes nothing writes nothing on undo and redo'); }
// 6. a crater: layers of earth taken from a ball, half of it thrown round about; some of it lies in the crater again
{ const w = W(), R = new Recs(), r = 20, X = -5000, Z = 7001, earth = y => y > 12 ? 3 : y > 8 ? 4 : 5, land = [];
  for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (x * x + y * y + z * z <= r * r) { w.set(X + x, 60 + y, Z + z, earth(y)); land.push([X + x, 60 + y, Z + z, earth(y)]); }
  const h0 = new Map(w.m); for (const [x, y, z, id] of land) { R.push(x, y, z, id, 0); w.set(x, y, z, 0); }
  for (let i = 0; i < land.length; i += 2) { const x = X + Math.floor((rnd() - .5) * 90), z = Z + Math.floor((rnd() - .5) * 90); let y = 40; while (w.get(x, y, z)) y++; R.push(x, y, z, 0, land[i][3]); w.set(x, y, z, land[i][3]); }
  const full = m => new Map([...m].filter(([, v]) => v)), h1 = full(w.m), n = R.length, raw = R.bytes, set0 = new Set(R.rows().map(String)); R.seal();
  assert.ok(R.zip && !R.p && !R.a && !R.b, 'only the bytes are kept'); assert.ok(R.bytes < n, `${n} changes in ${R.bytes} bytes (${raw} before)`); const b = R.bytes;
  for (let k = 0; k < 2; k++) { R.undo(w); assert.deepEqual(full(w.m), full(h0), 'undo'); R.do(w); assert.deepEqual(full(w.m), h1, 'redo'); } assert.equal(R.bytes, b, 'packed still');
  let c = 0; R.net((x, y, z, was, to) => { assert.notEqual(was, to); c++; }); assert.ok(c > 0 && R.zip, 'the net changes are read without spreading it out');
  assert.equal(R.length, n, 'the number of changes is known'); assert.deepEqual(new Set(R.rows().map(String)), set0, 'the same changes, a cell taken and filled again keeps both'); assert.ok(!R.zip);
  assert.ok(R.rows().findIndex(q => !q[3]) > R.rows().findLastIndex(q => q[3]), 'what was taken comes before what came to lie');
  R.seal(); const i = R.push(X, 200, Z, 0, 9); assert.equal(i, n, 'a step that grows again: its new row is the next one'); w.set(X, 200, Z, 9); R.seal(); R.undo(w); assert.deepEqual(full(w.m), full(h0));
  const e = new Recs(); e.seal(); assert.equal(e.length, 0); e.do(w); e.push(1, 2, 3, 4, 5); assert.deepEqual(e.rows(), [[1, 2, 3, 4, 5]]);
  pass(`a crater of ${n} changes is ${b} bytes, ${(b / n).toFixed(2)} a change, and undone and redone exactly`); }
// 7.
for (const [ids, size, cx, cz] of [[1, 6, 0, 0], [3, 18, -17, 15], [40, 20, 1e6, -1e6], [65535, 24, -3e7, 3e7], [5, 400, 31, -33]]) {
  const w = W(), h0 = () => new Map([...w.m].filter(([, v]) => v)), P = [], R = new Recs(), Q = new Recs();
  for (let i = 0; i < 3000; i++) { const x = cx + Math.floor(rnd() * size), y = Math.floor(rnd() * Math.min(size, 380)), z = cz + Math.floor(rnd() * size); w.set(x, y, z, Math.floor(rnd() * (ids + 1))); }
  const a = h0(); for (let i = 0; i < 6000; i++) { const x = cx + Math.floor(rnd() * size), y = Math.floor(rnd() * Math.min(size, 380)), z = cz + Math.floor(rnd() * size), o = w.get(x, y, z), to = rnd() < .5 ? 0 : Math.floor(rnd() * (ids + 1)); R.push(x, y, z, o, to); Q.push(x, y, z, o, to); w.set(x, y, z, to); if (i % 1500 === 700) R.seal(); }
  const b = h0(); R.seal(); assert.ok(R.zip); R.undo(w); assert.deepEqual(h0(), a, `undo, ${ids} kinds of blocks at ${cx}`); R.do(w); assert.deepEqual(h0(), b, 'redo'); R.open(); R.undo(w); assert.deepEqual(h0(), a, 'and spread out'); Q.do(w); assert.deepEqual(h0(), b); assert.ok(R.length <= Q.length);
}
{ const R = new Recs(); R.push(4e7, 1, 0, 1, 2); R.seal(); assert.ok(!R.zip, 'past the reach of the packer it stays as it is'); assert.deepEqual(R.rows(), [[4e7, 1, 0, 1, 2]]); }
pass('random records, few and many kinds of blocks, near and far: packed they do the same');
console.log(`\n✅ ${ok} checks passed`);
