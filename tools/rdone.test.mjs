// One road is one object for whoever asks the page for the roads around: node tools/rdone.test.mjs
// The page of a streamed world holds its road net cell by cell: a cell it made itself holds its own roads, a cell that came from a
// worker holds the copies that came with it (Roads.take). A road that runs through one of each was given by Roads.listAvail as the
// one object or the other, by the cell the asked rectangle met first. The makers of the stream of cars hang the lanes on the road
// (r.tp) and the far look of that stream hangs its own state on those lanes: asked with two rectangles they held two roads, and a
// car came alive on a lane whose far look knew nothing of it (tools/rdfar.test.mjs, part 2: a living car out of nowhere, a car
// that left with no far look to take its place).
// Rule (docs/ARCHITECTURE.md, "Roads"): the object that was given first is the road from then on.
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';
const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Facts,');
const spec = { seed: 42 }, mk = async () => { const W = await game({ patch }); return { W, L: land(W, spec, house(W, spec)).L }; };
const A = await mk(), B = await mk(), WA = A.W, WB = B.W, TA = A.L.T, TB = B.L.T, G = WA.ST_G;
for (let gz = -10; gz <= 10; gz++) for (let gx = -10; gx <= 10; gx++) WA.Settle.cell(TA, gx, gz);
WB.StShare.put(TB, structuredClone(WA.StShare.all(TA)));
// the page: the cells of column 0 and to the west came from the worker, the cells of column 1 it made itself
const NB = TB._rn || WB.Roads.init(TB);
for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 0; gx++) WB.Roads.take(TB, gx, gz, structuredClone(WA.Facts.kinds.rdc.make(TA, gx, gz)));
for (let gz = -2; gz <= 2; gz++) WB.Roads.cell(TB, NB, 1, gz);
WB.LodPool.ok = true; B.L.inf = true; B.L.pid = B.L.pid || 1; B.L._deferPool = false;
const cellOf = (gx, gz) => NB.cells.get(WB.Roads.key(gx, gz)), ok = r => r && !r.rail && r.cls !== 5 && !r.stub && !r.ring;
let two = 0, n = 0;
for (let gz = -2; gz <= 2; gz++) {
  const west = cellOf(0, gz), east = cellOf(1, gz), X = G, Z0 = gz * G, Z1 = Z0 + G;
  for (const a of west.roads) if (ok(a)) {
    const b = east.roads.find(r => r.key === a.key); if (!b || !ok(b)) continue;
    if (a !== b) two++;
    // asked from the west, from the east, and with a rectangle over both
    const pick = (x0, x1) => WB.Roads.listAvail(B.L, x0, Z0, x1, Z1, 0).filter(r => r.key === a.key);
    const w = pick(X - G + 1, X - 1), e = pick(X + 1, X + G - 1), all = pick(X - G + 1, X + G - 1), e2 = pick(X + 1, X + G - 1);
    for (const [L, t] of [[w, 'from the west'], [e, 'from the east'], [all, 'over both cells'], [e2, 'from the east again']]) assert.ok(L.length <= 1, `road ${a.key} is listed ${L.length} times ${t}`);
    const got = [w, e, all, e2].filter(L => L.length).map(L => L[0]); if (got.length < 2) continue; n++;
    assert.ok(got.every(r => r === got[0]), `road ${a.key} (cells 0,${gz} and 1,${gz}) is ${new Set(got).size} objects for ${got.length} askers`);
  }
}
assert.ok(two > 0, 'the place has roads through a cell of the page and a cell that came (' + two + ')');
assert.ok(n > 0, 'and they were asked for from both sides');
console.log(`rdone: ok, ${n} roads through a made cell and a cell that came (${two} held as two objects): one object for every asker`);
