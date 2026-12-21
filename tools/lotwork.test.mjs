// The columns of the home lot are made by a worker (docs/ARCHITECTURE.md "Nothing is built on the main thread"): node tools/lotwork.test.mjs
// The page made every column of the lot itself, because the workers were never given the blocks of the house: 231 columns and 5.5 s of
// the main thread in the first minute of a world (the cloud machine), and through them the whole generator ran on the page.
// Two realms of one seed: one plays the page, the other the worker that is told of the land (LodPool.hello → serve1).
// 1. the page tells the workers the lot as runs (a small part of its blocks) with its palette, and asks them for its columns;
// 2. the worker makes a column of the lot: no refusal, and block for block the column the page makes itself;
// 3. a worker holds the blocks spread out only while it makes columns of the lot (LOT_IDLE);
// 4. a land whose lot is a hole (the start screen draws the lot on its own) sends no blocks.
import assert from 'node:assert/strict';
import { game, house, land, colHash } from './gen/lib.mjs';
const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { LOT_IDLE, GENW, ckey,');
const spec = { seed: +(process.env.SEED || 42) }, mk = async () => { const W = await game({ patch }); return { W, L: land(W, spec, house(W, spec)).L }; };
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
const P = await mk(), K = await mk(), W = P.W, L = P.L, WK = K.W;
const hello = W.LodPool.hello(L);
assert.ok(hello.lr && hello.lr.byteLength * 8 < L.lot.blk.byteLength, `the lot goes as runs: ${hello.lr && hello.lr.byteLength} bytes of ${L.lot.blk.byteLength}`);
assert.equal(hello.lp.length, L.lot.pal.length); assert.equal(hello.sy, L.lot.sy);
const cx = (L.lot.sx >> 1) >> 4, cz = (L.lot.sz >> 1) >> 4, k = W.ckey(cx, cz);
assert.ok(L.lotCol(cx, cz), 'a column in the middle of the lot');
W.LodPool.ok = true; W.GENW.on = true;
assert.ok(L.genOk(cx, cz, k), 'the page asks a worker for a column of the lot');
pass(`the page tells the workers the lot (${hello.lr.byteLength} bytes for ${L.lot.blk.byteLength} of blocks) and asks them for its columns`);
WK.LodPool.serve1(structuredClone(hello));
const LW = WK.LodPool.lands.get(hello.id);
assert.ok(LW && LW.lot.rle && !LW.lot.blk, 'the worker holds the runs only');
let n = 0;
for (const [x, z] of [[cx, cz], [0, 0], [(L.lot.sx - 1) >> 4, (L.lot.sz - 1) >> 4], [cx + 1, cz]]) {
  const r = WK.LodPool.serve1({ t: 'gen', id: hello.id, cx: x, cz: z, j: ++n });
  assert.ok(r && !r.bad, `the worker makes the column (${x}, ${z}) of the lot` + (r && r.bad ? ': ' + r.bad : ''));
  assert.equal(colHash(LW, x, z).hex(), colHash(L, x, z).hex(), `the column (${x}, ${z}) is the page's, block for block`);
}
let house0 = 0; { const c = L.col(cx, cz); for (let y = L.ly + 1; y < L.ly + L.lot.sy; y++) if (L.get(cx * 16 + 8, y, cz * 16 + 8)) house0++; }
assert.ok(house0 > 0, 'and the house stands in it');
pass(`a worker makes the columns of the lot, block for block the page's own (${n} columns, the house in the middle one)`);
assert.ok(LW.lot.blk, 'spread out while the lot is being made');
const far = 40; WK.LodPool.serve1({ t: 'gen', id: hello.id, cx: far, cz: far, j: ++n }); assert.ok(LW.lot.blk, 'kept for a while after');
LW.lot.t -= WK.LOT_IDLE + 1; WK.LodPool.serve1({ t: 'gen', id: hello.id, cx: far + 1, cz: far, j: ++n });
assert.equal(LW.lot.blk, null, 'given back when no column of the lot was asked for LOT_IDLE');
const r2 = WK.LodPool.serve1({ t: 'gen', id: hello.id, cx, cz, j: ++n }); assert.ok(r2 && !r2.bad && LW.lot.blk, 'and spread out again when one is');
pass('the blocks are spread out in a worker only while it makes columns of the lot');
{ const H = await game({ patch }), hs = house(H, spec), Lh = new H.Land(spec.seed | 0, hs.lot, null, { site: hs.PP.site, biome: hs.PP.biome, hole: true });
  const h = H.LodPool.hello(Lh); assert.equal(h.lr, null, 'a lot that is a hole sends no blocks'); assert.ok(!Lh.lotOut); pass('a land whose lot is a hole sends no blocks'); }
