// A copy of the land is told of every write (docs/ARCHITECTURE.md "A copy of the world follows the world"): node tools/twin.test.mjs
// The land's twin (w.twin: in the game the box of chunks the blasts keep in the Rust core, 79_boom.js) is stood in for by one that keeps
// a column as it was told of it. Every door the land is written through is used once and the copy is compared with the land: a block set,
// blocks cleared, a chunk written past set (arr: running water, grass, a field, the turf growing back), a chunk put back as the world
// made it (back), a chunk that came from another device or a save (brickIn), a column made anew (regen).
// Why: the turf that grows back 20 s after an edit (79_relax.js) told nobody, so a blast aimed its rubble by a land that was not there any
// more: three to six landings of some thousands in two runs of three of tools/boomw.test.mjs, never at the same place.
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';
const W = await game({}), spec = { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', town: 2 }, { L } = land(W, spec, house(W, spec));
const CX = 40, CZ = 40, X = CX * 16 + 5, Z = CZ * 16 + 7, H = 256;
const read = () => { const a = new Uint16Array(256 * H); for (let y = 0; y < H; y++) for (let i = 0; i < 256; i++) a[y * 256 + i] = L.get(CX * 16 + (i & 15), y, CZ * 16 + (i >> 4)); return a; };
L.own(CX, CZ); let copy = read(), stale = 0;
L.twin = {
  put(w, x, y, z, id) { if (x >> 4 === CX && z >> 4 === CZ) copy[y * 256 + ((z & 15) << 4 | x & 15)] = id; },
  occ() {}, touch(w) { assert.equal(w, L); stale++; },
};
const same = what => {
  if (stale) { copy = read(); stale = 0; }   // (what the blasts do before their next question: BoomCore.fresh)
  const a = read(); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== copy[i]) n++;
  assert.equal(n, 0, `${what}: ${n} blocks of the land the copy was not told of`); console.log('✓ ' + what);
};
const top = () => { let y = H - 1; while (y > 0 && !L.get(X, y, Z)) y--; return y; }, y0 = top(), B = L.B.stone || L.B.brick || 1, cy = y0 >> 4;
L.set(X, y0 + 1, Z, B); same('a block set');
L.clear([X, y0 + 1, Z, B, X, y0, Z, L.get(X, y0, Z)]); same('blocks cleared');
{ const c = L.own(CX, CZ), a = L.arr(c, cy); a[(y0 & 15) << 8 | (Z & 15) << 4 | (X & 15)] = B; same('a chunk written past set (arr)'); }
{ const c = L.own(CX, CZ); assert.ok(!L.asBase(c, cy)); L.back(c, cy); same('a chunk put back as the world made it (back)'); }
L.brickIn(CX, CZ, cy, new Uint16Array(4096).fill(B)); same('a chunk that came from a save or another device (brickIn)');
{ const c = L.own(CX, CZ); L.back(c, cy); same('back again'); c.mod = 0; L._arr(c, 15)[0] = B; copy = read(); assert.ok(L.regen(CX, CZ)); same('a column made anew (regen)'); }
console.log('twin: ok');
