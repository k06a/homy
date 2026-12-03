// The record of a command's cell changes (Recs, src/game/68_hist.js), no browser: node tools/recs.test.mjs
// Anton, build 461 on an iPhone: the page died right after a blast of power 13-14 (×12 ➕). Such a blast changes 1.4 million cells and
// its record kept 16 bytes a change and the doubling slack (42 MB after the gravity of the blast). Now:
// 1. the changes come back exactly as pushed (rows, x/y/z/was/to, move, set), near and far from the first one, negative too;
// 2. a command in one place costs 10 bytes a change (16-bit offsets from its first cell); one cell beyond 32767 cells away switches the
//    record to 32 bits without losing any change;
// 3. do and undo write the world as before (undo walks backwards: the last change of a cell wins on undo, the first one's old id);
// 4. size and pack keep the changes and drop the slack;
// 5. a row that changes nothing (a landing that never happened) writes nothing on undo and redo.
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
console.log(`\n✅ ${ok} checks passed`);
