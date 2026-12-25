// The store of far tiles that does not answer holds nothing up: node tools/farsilent.test.mjs
// A far tile made before is read from IndexedDB instead of being made again (FarCache). A browser may leave such a read without any
// answer, neither the value nor an error: WebKit ends the process that holds the database when the page was in the background or memory
// is short (WebKit bugs 197050, 273827, 277615). The tiles asked for then counted as on their way for the whole visit, and with 48 of
// them out nothing far was asked for at all, of the store or of the workers.
// RULE (docs/ARCHITECTURE.md, "Who is asked has a time to answer"): after FarCache.wait steps of a living page a read is given up, its
// tile is made by a worker, the next read goes over a new connection, and a store silent twice is left alone for the visit.
// Node, the game in a vm, the store played by hand:
//  1. a silent read is given up, the tiles are asked for again and not of the store;  2. an answer that comes late changes nothing;
//  3. an answer in time is taken, and no tile of it is asked for twice;  4. twice silent: the store is not read any more;
//  5. a page that stood still is not a store that is silent: the wait is counted in steps the page has lived through.
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
const W = await game(); W.ctx.setTimeout = setTimeout;
const F = W.G.FarCache, sleep = ms => new Promise(r => setTimeout(r, ms));
let say = 'none', asked = 0, opened = 0; const late = [];
const store = { transaction: () => ({ objectStore: () => ({ get: k => { asked++; const g = {}; if (say === 'now') setTimeout(() => { g.result = { x0: 0, k }; g.onsuccess(); }, 0); else late.push(() => { g.result = { x0: 0, k }; g.onsuccess(); }); return g; } }) }) };
F.db = function () { if (!this.p) { opened++; this.p = Promise.resolve(store); } return this.p; };
const land = () => ({ lpend: new Map(), lready: [], ltodo: [], fed: 0, rayK: () => 0, lodFeed() { this.fed++; } });
const reset = () => { F.end(); F.on = true; F.ns = 'n'; F.dumb = 0; F.p = null; F.have = new Set(); for (let i = 0; i < 48; i++) F.have.add(F.key(0, i, 0, 0)); };
const ask = (L, n) => { for (let i = 0; i < n; i++) F.ask(L, [0, i, 0], i * 8); };
const step = F.step || 1000; F.step = 20; const T = 20 * ((F.wait || 4) + 6);
assert.ok(step * (F.wait || 0) >= 2000, 'a slow store has two seconds and more');
{ reset(); const L = land(); ask(L, 48); await sleep(T);
  assert.equal(L.lpend.size, 0, '1. no tile waits for a store that does not answer'); assert.equal(F.rd, 0, 'no read counts as out'); assert.equal(F.out.size, 0);
  assert.equal(L.ltodo.length, 48, 'every tile is wanted again'); assert.ok(L.fed > 0, 'and the feeder is told'); assert.ok(L.ltodo.every(t => !F.kept(L, t)), 'not of the store a second time');
  console.log('ok 1 48 reads without an answer: given up, their tiles go to the workers');
  for (const f of late.splice(0)) f(); assert.equal(L.lready.length, 0, '2. a late answer is no tile'); assert.equal(L.ltodo.length, 48); assert.equal(F.rd, 0, 'and frees no read twice');
  console.log('ok 2 an answer that comes late changes nothing');
  say = 'now'; for (let i = 0; i < 48; i++) F.have.add(F.key(0, i, 0, 0)); const M = land(), o = opened; ask(M, 10); await sleep(T);
  assert.equal(M.lready.length, 10, '3. a store that answers is read'); assert.equal(M.ltodo.length, 0, 'no tile twice'); assert.equal(opened, o + 1, 'over a new connection');
  console.log('ok 3 the next read goes over a new connection and is taken');
  say = 'none'; const N = land(); ask(N, 5); await sleep(T); F.have.add(F.key(0, 1, 0, 0)); assert.equal(N.ltodo.length, 5); assert.ok(!F.kept(N, [0, 1, 0]), '4. silent twice: left alone');
  console.log('ok 4 silent twice in a visit: the store is not read any more'); late.length = 0; }
{ reset(); say = 'none'; const L = land(); ask(L, 3); await sleep(5); await sleep(1); const t = Date.now(); while (Date.now() - t < T); await sleep(1);
  assert.equal(L.ltodo.length, 0, '5. the page stood still, the store was not silent'); for (const f of late.splice(0)) f(); assert.equal(L.lready.length, 3);
  console.log('ok 5 a page that stood still gives the store its time'); }
console.log('farsilent: ok'); process.exit(0);
