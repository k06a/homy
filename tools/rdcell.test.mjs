// A cell of the road net comes from a worker ahead of the player: node tools/rdcell.test.mjs
// The first read of the ground in a new cell of 320 m made its whole net on the page (the lines of the roads, railways and
// footpaths, their heights, their junctions): 0.5 to 1.9 s in whatever frame the read fell, the longest frames of a walk into a town
// (Town.update → Terr.at → Roads.near → Roads.cell). A cell is a fact of the seed (Facts 'rdc'): a worker makes it, the page keeps a
// copy (Roads.pack, Roads.take). Two games here, a "worker" and a "page" that never makes a net:
// 1. a packed cell is plain data: it crosses threads, with no function in it, and it is small (the roads of other cells go by key);
// 2. the page that took the cells reads the same land as the worker at every point of them: the height, the road and the place
//    along it, the decks and the tunnels over and under the point; in whatever order the cells came;
// 3. … and made no net for it: no Roads.all, no line, no profile, and no ground record grown (those came as facts too);
// 4. one road is one object on the page across the cells it crosses, and a vehicle on its own line of that road is on that road
//    (Roads.same: the way under a taxi on a bridge is the deck of its road, tools/taxiground.test.mjs);
// 5. the columns the page makes from such cells are the worker's, block for block;
// 6. Roads.warm asks for the cells around the player, the nearest first, never for one the page has; a cell that did not come is
//    made by the read as before and counted (Roads.late), and an answer that comes after changes nothing.
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import { game, house, land, colHash } from './gen/lib.mjs';
const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Vill, Weave, Facts, RD_WARM, Ground: typeof Ground === "undefined" ? undefined : Ground,');
const spec = { seed: +(process.env.SEED || 42) }, mk = async () => { const W = await game({ patch }); return { W, L: land(W, spec, house(W, spec)).L }; };
const A = await mk(), B = await mk(), WA = A.W, WB = B.W, TA = A.L.T, TB = B.L.T, G = WA.ST_G, R = WA.RD_WARM;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
assert.ok(WB.Facts.kinds.rdc, 'a cell of the road net is a kind of fact');
const cells = []; for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) cells.push([gx, gz]);
const key = (gx, gz) => gx + ',' + gz;
// the page: the sites of the settlements are known (StShare), and it counts whatever it makes itself
for (let gz = -R - 8; gz <= R + 8; gz++) for (let gx = -R - 8; gx <= R + 8; gx++) WA.Settle.cell(TA, gx, gz);
const sites = () => structuredClone(WA.StShare.all(TA)); WB.StShare.put(TB, sites());   // (as the page gets them: made by a worker)
assert.equal((TB._rn ? TB._rn.cells.size : 0), 0, 'the page has no cell of the net yet');
const made = { all: 0, mk: 0, prof: 0, grow: 0 };
for (const [o, f, k] of [[WB.Roads, 'all', 'all'], [WB.Roads, 'mk', 'mk'], [WB.Roads, 'prof', 'prof'], [WB.Vill, 'grow', 'grow'], [WB.Weave, 'grow', 'grow']]) { const g = o[f]; o[f] = function () { made[k]++; return g.apply(this, arguments); }; }
// 1
const packs = new Map(); let bytes = 0, nroads = 0, most = 0;
const size = m => v8.serialize(m).length;   // (structuredClone would have refused a function)
for (const [gx, gz] of cells) { const m = structuredClone(WA.Facts.kinds.rdc.make(TA, gx, gz)), b = size(m); packs.set(key(gx, gz), m); bytes += b; nroads += m.roads.length; if (b > most) most = b; }
const recs = new Map(); for (let gz = -R - 3; gz <= R + 3; gz++) for (let gx = -R - 3; gx <= R + 3; gx++) { const r = WA.Facts.kinds.grd.make(TA, gx, gz); if (r) recs.set(key(gx, gz), structuredClone(r)); }
assert.ok(nroads > 40, `the place has roads to try (${nroads})`);
assert.ok(most < 1.5e6, `a packed cell is small: the largest ${Math.round(most / 1024)} KB`);
pass(`${cells.length} cells with ${nroads} roads cross threads as plain data: ${Math.round(bytes / 1024)} KB, the largest ${Math.round(most / 1024)} KB`);
// 2, 3
WB.Facts.reset(B.L); for (const [k, r] of recs) { const [gx, gz] = k.split(',').map(Number); WB.Settle.put(TB, gx, gz, r); }
const probe = (T, x, z) => { const h = T.at(x, z), dk = T.dk; return [h, T.rd, T.rd ? T.rdl : 0, T.rd ? T.rdt : 0, T.rdb, T.rdg | 0, T.tn | 0, T.rd && T.rdr ? T.rdr.key : '',   // (where no road is, the place along it is what the read before left)
  T.tn && T.tnr ? T.tnr.key : '', dk ? dk.map(e => e.r.key + ':' + e.i + ':' + e.y.toFixed(3)).join('|') : ''].join(' '); };
const lattice = (T, gx, gz, st, o) => { const out = []; for (let z = gz * G + o; z < (gz + 1) * G; z += st) for (let x = gx * G + o; x < (gx + 1) * G; x += st) out.push(probe(T, x, z)); return out; };
const order = cells.slice().sort((a, b) => WA.hash2(a[0], a[1], 77) - WA.hash2(b[0], b[1], 77)); let pts = 0, onroad = 0, decks = 0;
for (const [gx, gz] of order) assert.ok(WB.Roads.take(TB, gx, gz, packs.get(key(gx, gz))), `the cell ${gx},${gz} is taken`);
const inner = cells.filter(c => Math.max(Math.abs(c[0]), Math.abs(c[1])) < R);   // (a read at the edge of a cell looks into the next one: the cells around the player are all there)
WB.Land.fr = 1;
try { for (const [gx, gz] of inner) { const a = lattice(TA, gx, gz, 9, 3), b = lattice(TB, gx, gz, 9, 3); pts += a.length;
  for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) assert.fail(`cell ${gx},${gz}, point ${i}: the page reads "${b[i]}", the worker "${a[i]}"`); const f = a[i].split(' '); if (+f[1]) onroad++; if (f[9]) decks++; } } } finally { WB.Land.fr = 0; }
assert.ok(onroad > 300 && decks > 5, `roads (${onroad} points) and decks (${decks}) were read`);
pass(`${pts} points of the ${inner.length} cells around the player, ${cells.length} taken in a mixed order: the land of the worker (${onroad} points on a road, ${decks} under or on a deck)`);
assert.deepEqual(made, { all: 0, mk: 0, prof: 0, grow: 0 }, 'the page made no net and grew no record for it');
assert.equal(WB.Roads.late, 0, 'no cell was made inside a frame');
pass('the page made nothing for it: no line, no profile, no ground record');
// 4
{ const N = TB._rn, by = new Map(); let shared = 0, stubs = 0; for (const c of N.cells.values()) for (const r of c.roads) { const h = by.get(r.key); if (h) { assert.equal(h, r, `the road ${r.key} is one object in every cell`); shared++; } else by.set(r.key, r); assert.ok(r.px && r.hy && !r.stub, `the road ${r.key} is whole`); }
  for (const r of N.sh.values()) if (r.stub) stubs++;
  assert.ok(shared > 10, `roads cross cells (${shared} times)`);
  const r = [...by.values()].find(r => r.cls < 5 && !r.rail), mine = { key: r.key }; assert.ok(WB.Roads.same(r, mine) && WB.Roads.same(r, r) && !WB.Roads.same(r, { key: 'x' }) && !WB.Roads.same(r, null), 'one key is one road');
  pass(`${by.size} roads, each one object across its cells (${shared} crossings; ${stubs} roads of cells beyond are named, not there yet)`); }
// 5
{ const cols = []; const N = TB._rn; for (const c of N.cells.values()) for (const r of c.roads) { if (cols.length >= 14) break; for (let i = 0; i < r.n && cols.length < 14; i += 9) { const x = r.px[i], z = r.pz[i]; if (Math.floor(x / G) !== c.gx || Math.floor(z / G) !== c.gz || Math.abs(x) < 400 && Math.abs(z) < 400) continue; if (r.br && r.br[i] || r.rail || i % 27 === 0) { cols.push([x >> 4, z >> 4]); break; } } }
  assert.ok(cols.length >= 8, `columns on the roads to compare (${cols.length})`);
  for (const [cx, cz] of cols) assert.equal(colHash(B.L, cx, cz).hex(), colHash(A.L, cx, cz).hex(), `the column ${cx},${cz} is the worker's`);
  pass(`${cols.length} columns on roads, bridges and railways made from the cells that came: block for block the worker's`); }
// 6
{ const C = await mk(), W = C.W, T = C.L.T; W.StShare.put(T, sites());
  const asked = []; let seq = 0; W.Facts.reset(C.L); W.LodPool.use = () => true; W.LodPool.fact = (L, kind, gx, gz, due) => { if (kind !== 'rdc') return ++seq; asked.push({ kind, gx, gz, due, j: ++seq }); return seq; }; C.L.pid = C.L.pid || 1;
  const answer = a => W.Facts.took({ k: 'rdc', id: C.L.pid, gx: a.gx, gz: a.gz, j: a.j, r: structuredClone(WA.Facts.kinds.rdc.make(TA, a.gx, a.gz)) });
  const px = G * .5, pz = G * .5; let rounds = 0, held = null;
  C.L.px = px; C.L.pz = pz; for (; rounds < 60; rounds++) { const n0 = asked.length; W.Roads.warm(C.L, px, pz); const fresh = asked.slice(n0);
    if (rounds === 0) { assert.ok(fresh.length > 0 && fresh.length <= 3, `a scan asks a few at a time (${fresh.length})`); assert.ok(fresh[0].gx === 0 && fresh[0].gz === 0 && fresh[0].due <= 1, 'the player\'s own cell first, due at once'); held = fresh[1]; }
    for (const a of fresh) if (a !== held) answer(a); if (!fresh.length) break; }
  assert.equal(asked.length, cells.length, `every cell around was asked for (${asked.length} of ${cells.length})`);
  assert.equal(new Set(asked.map(a => key(a.gx, a.gz))).size, asked.length, 'none twice');
  assert.equal([...W.Facts.got.keys()].filter(k => k.startsWith('rdc')).length, 0, 'a cell that came is not kept among the facts');
  assert.equal(W.Roads.late, 0, 'nothing was made in a frame so far');
  const x = held.gx * G + G / 2, z = held.gz * G + G / 2; W.Land.fr = 1; let own; try { own = probe(T, x, z); } finally { W.Land.fr = 0; }
  assert.equal(W.Roads.late, 1, 'the cell that did not come is made by the read and counted'); assert.equal(own, probe(TA, x, z), 'the page\'s own cell reads the same land');
  const c0 = T._rn.cells.get(W.Roads.key(held.gx, held.gz)); answer(held); assert.equal(T._rn.cells.get(W.Roads.key(held.gx, held.gz)), c0, 'an answer that comes late changes nothing');
  pass(`Roads.warm asked for ${asked.length} cells in ${rounds} scans, the nearest first; a late one is made by the read and counted`); }
console.log(`\n${ok} checks passed`);
