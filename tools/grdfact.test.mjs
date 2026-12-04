// The ground record of a settlement comes from a worker ahead of the player: node tools/grdfact.test.mjs
// Where a village or a grown town stands, the land is levelled by its ground record (Vill s.vg, Weave s.wv): 30 to 350 ms to grow.
// The first read of the ground inside a settlement grew it on the spot, so walking or driving into one was a frame of that length
// (Vill.pad → Vill.make, 855 ms measured on a phone; a third of the freeze of a new cell of the road net). The record is a fact of
// the seed (Facts 'grd', 34_settle.js): a worker grows it, the page copies it. Two games here, a "worker" and a "page":
// 1. the worker's fact is plain data (it crosses threads) and there is one for every village and grown town, none where nothing stands;
// 2. the page that took them reads the same ground as the worker over every settlement, and for those beside the player grows nothing;
// 3. Settle.warm asks for the settlements around the player, the nearest first, never for one that has its record or for a cell the
//    page does not know, and a record that came is the settlement's (not kept twice);
// 4. with every record there, a frame that reads the ground of those settlements grows none (Settle.late stays 0); a record that
//    did not come is grown by the frame, as before, and counted;
// 5. a record beside the player is never let go by Settle.trim; one farther out (it served the roads that run to the player's cells)
//    goes by its age and is not asked for again while the player stays.
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';
const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Vill, Weave, Facts, ST_REC,');
const spec = { seed: 42 }, mk = async () => { const W = await game({ patch }); return { W, L: land(W, spec, house(W, spec)).L }; };
const A = await mk(), B = await mk(), WA = A.W, WB = B.W, TA = A.L.T, TB = B.L.T, G = WA.ST_G, R = WA.ST_REC;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
assert.ok(WB.Facts.kinds.grd, 'the ground record is a kind of fact');
const cells = []; for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) cells.push([gx, gz]);
const key = (gx, gz) => (gx + 32768) * 65536 + (gz + 32768), siteB = (gx, gz) => WB.Settle.cell(TB, gx, gz).s;
for (let gz = -R - 8; gz <= R + 8; gz++) for (let gx = -R - 8; gx <= R + 8; gx++) WA.Settle.cell(TA, gx, gz);
WB.StShare.put(TB, structuredClone(WA.StShare.all(TA)));   // (the page knows the cells as in the game: made by a worker, StShare)
let grown = 0; for (const [M, f] of [[WB.Vill, 'grow'], [WB.Weave, 'grow']]) { const g = M[f]; M[f] = function () { grown++; return g.apply(this, arguments); }; }
// 1
const facts = new Map(); let nrec = 0, bytes = 0;
for (const [gx, gz] of cells) { const s = WA.Settle.cell(TA, gx, gz).s, r = WA.Facts.kinds.grd.make(TA, gx, gz), want = !!s && (s.kind === 0 || WA.Weave.on(TA, s));
  assert.equal(!!r, want, `cell ${gx},${gz}: a record where a village or a grown town stands, and only there`);
  const c = r ? structuredClone(r) : null; facts.set(key(gx, gz), c); if (c) { nrec++; bytes += JSON.stringify(c, (k, v) => ArrayBuffer.isView(v) ? v.length : v).length; } }
assert.ok(nrec >= 4, `the place has settlements to try (${nrec})`);
pass(`${nrec} records of ${cells.length} cells cross threads as plain data`);
// 3
const asked = []; let seq = 0; WB.Facts.reset(B.L); WB.LodPool.use = () => true; WB.LodPool.fact = (L, kind, gx, gz, due) => { asked.push({ kind, gx, gz, due, j: ++seq }); return seq; }; B.L.pid = B.L.pid || 1;
const answer = a => WB.Facts.took({ k: a.kind, id: B.L.pid, gx: a.gx, gz: a.gz, j: a.j, r: facts.get(key(a.gx, a.gz)) });
const px = G * .5, pz = G * .5; let rounds = 0;
B.L.px = px; B.L.pz = pz; for (; rounds < 60; rounds++) { const n0 = asked.length; WB.Settle.warm(B.L, px, pz); const fresh = asked.slice(n0);
  if (rounds === 0) { assert.ok(fresh.length > 0 && fresh.length <= 3, `a scan asks a few at a time (${fresh.length})`); const d = fresh.map(a => Math.hypot(a.gx, a.gz)); assert.ok(d.every((v, i) => !i || v >= d[i - 1]), 'the nearest first'); assert.ok(fresh.filter(a => Math.max(Math.abs(a.gx), Math.abs(a.gz)) <= 1).every(a => a.due <= 1), 'the cells beside the player are due at once'); }
  for (const a of fresh) answer(a);
  if (!fresh.length) break; }
assert.ok(asked.every(a => a.kind === 'grd' && facts.get(key(a.gx, a.gz))), 'only settlements with a record to grow were asked for');
assert.equal(new Set(asked.map(a => key(a.gx, a.gz))).size, asked.length, 'none was asked for twice');
assert.equal(asked.length, nrec, `every settlement around was asked for (${asked.length} of ${nrec})`);
assert.equal(grown, 0, 'the page grew nothing to ask');
assert.equal([...WB.Facts.got.keys()].filter(k => k.startsWith('grd')).length, 0, 'a record that came is not kept among the facts');
const n1 = asked.length; siteB(R + 3, 0); WB.Settle.warm(B.L, px, pz); assert.equal(asked.length, n1, 'nothing more is asked while the player stays');
pass(`Settle.warm asked for ${asked.length} records in ${rounds} scans, the nearest first, none twice`);
// 2, 4 (the cells of the road net came from the worker as well, tools/rdcell.test.mjs: the page makes no road, so it reads no ground farther out)
for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) WB.Roads.take(TB, gx, gz, structuredClone(WA.Facts.kinds.rdc.make(TA, gx, gz)));
const read = (W, T, s) => { const o = []; for (let z = s.z - s.R - 30; z <= s.z + s.R + 30; z += 13) for (let x = s.x - s.R - 30; x <= s.x + s.R + 30; x += 13) o.push(T.at(x, z)); return o; };
let pts = 0; WB.Settle.late = 0; WB.Land.fr = 1;
const near = (gx, gz) => Math.max(Math.abs(gx), Math.abs(gz)) <= 1; let nn = 0;
try { for (const [gx, gz] of cells) { if (!near(gx, gz) || !facts.get(key(gx, gz))) continue; const sb = siteB(gx, gz); nn++;
  assert.ok(sb.vg || sb.wv, `the settlement of ${gx},${gz} holds the record that came`);
  WA.Land.fr = 0; const a = read(WA, TA, WA.Settle.cell(TA, gx, gz).s), b = read(WB, TB, sb); pts += a.length; assert.deepEqual(b, a, `the ground of the settlement of ${gx},${gz} is the worker's`); } } finally { WB.Land.fr = 0; }
assert.equal(grown, 0, 'the page grew no record'); assert.equal(WB.Settle.late, 0, 'and none inside a frame');
assert.ok(nn > 0, 'there are settlements beside the player');
pass(`${pts} points of the ${nn} settlements beside the player read inside a frame: the worker's ground, nothing grown`);
{ let n = 0; for (const [gx, gz] of cells) { if (near(gx, gz) || !facts.get(key(gx, gz))) continue; const sb = siteB(gx, gz); assert.ok(sb.vg || sb.wv, `the settlement of ${gx},${gz} holds the record that came`); assert.deepEqual(read(WB, TB, sb), read(WA, TA, WA.Settle.cell(TA, gx, gz).s), `the ground of the settlement of ${gx},${gz} is the worker's`); n++; }
  pass(`the ${n} settlements farther out: the worker's ground too`); grown = 0; WB.Settle.late = 0; }
const hc = cells.find(c => near(c[0], c[1]) && facts.get(key(c[0], c[1]))), sh = siteB(hc[0], hc[1]); sh.vg = sh.wv = null;   // (one that did not come)
WB.Land.fr = 1; try { TB.at(sh.x, sh.z); } finally { WB.Land.fr = 0; }
assert.equal(grown, 1, 'the record that did not come is grown by the read'); assert.equal(WB.Settle.late, 1, 'and counted as late');
const mine = sh.vg || sh.wv; WB.Settle.put(TB, hc[0], hc[1], structuredClone(facts.get(key(hc[0], hc[1])))); assert.equal(sh.vg || sh.wv, mine, 'an answer that comes late changes nothing');
assert.deepEqual(read(WB, TB, sh), read(WA, TA, WA.Settle.cell(TA, hc[0], hc[1]).s), 'the page\'s own record gives the same ground');
pass('a record that did not come in time is grown by the frame and counted (Settle.late)');
// 5
const far = []; for (let gz = 6; gz < 40 && far.length < 60; gz++) for (let gx = 6; gx < 40 && far.length < 60; gx++) { const s = siteB(gx, gz); if (s && s.kind === 0) { s.vg = { stub: 1 }; far.push(s); } }
assert.ok(far.length > 48, `more records than are kept (${far.length})`);
WB.Settle.now = 1000; WB.Settle.warm(B.L, px, pz);   // (the records beside the player are in use at this moment)
let cut = 0; for (let t = 1000; t <= 1200; t += 40) { cut += WB.Settle.trim(TB, t); WB.Settle.warm(B.L, px, pz); }   // (the game trims every few seconds)
assert.ok(cut > 0 && far.some(s => !s.vg), 'records nobody reads are let go');
let kept = 0; for (const [gx, gz] of cells) if (Math.max(Math.abs(gx), Math.abs(gz)) <= 1 && facts.get(key(gx, gz))) { const s = siteB(gx, gz); kept++; assert.ok(s.vg || s.wv, `the record of ${gx},${gz}, beside the player, stays`); }
assert.ok(kept > 0, 'there are settlements beside the player');
{ const n = asked.length; for (let i = 0; i < 20; i++) WB.Settle.warm(B.L, px, pz); assert.ok(asked.slice(n).every(a => Math.max(Math.abs(a.gx), Math.abs(a.gz)) <= 1), 'a far record that was let go is not asked for again while the player stays'); }
pass(`Settle.trim let ${cut} far records go and kept the ${kept} records beside the player`);
console.log(`\n${ok} checks passed`);
