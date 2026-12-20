// A site of the seed is worked out once among the threads (MemoShare, src/game/32_land_lod.js): node tools/memoshare.test.mjs
// The place of a windmill or of a wind farm is a search over the whole land of a place (Terr.millSpot at a hundred points, each with
// the ways, the giant trees and the pens round it), and every thread kept its own memo of it: in a flight of 12 s four workers sited
// 15 mills 51 times. Now the thread that works a site out notes it, the page keeps the notes of a worker and passes them on.
// The page of a world and three copies of the game as its workers, wired as LodPool wires them (a message is a structured clone):
//   once    the far tiles round the villages of the world go to worker 0; its answers carry its sites; the page passes them to the
//           others; the same tiles made by workers 1 and 2 then site nothing (MemoShare.made stays where it was)
//   same    their tiles are the bytes of worker 0's tiles: a site that came from another thread draws the same land
//   page    the page holds the sites too: its own generator asked for them works nothing out
//   start   a worker that starts later gets what the page holds with its land and sites nothing
//   fresh   a site is passed on once: the same note again sends no message
import { game } from './gen/load.mjs';
const { house, land, fnv, hashArr } = await import('./gen/lib.mjs');
const WORLDS = [{ seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow' }, { seed: 20261129, site: ['town'], biome: 'meadow' }];
let bad = 0, n = 0, sites = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } }, t0 = performance.now();
const hash = d => { const f = fnv(); for (const b of [d.buf, d.sbuf, d.gbuf]) if (b) hashArr(new Uint8Array(b.buffer || b), f); f(d.nq | 0); f(d.ns | 0); f(d.no | 0); f(d.nt | 0); return f.hex(); };
for (const spec of WORLDS) {
  const W = await game(), L = land(W, spec, house(W, spec)).L, T = L.T, m = L.meta, sp = m.spawn, id = `seed ${spec.seed}`;
  if (!W.MemoShare) { ok(false, 'MemoShare is not there'); break; }
  const msg = () => ({ t: 'land', id: 1, st: W.StShare.all(T), mm: W.MemoShare.all(T), seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } });
  // the workers: what the page posts to one is served there at once
  const mk = async () => { const K = await game(), w = { K, got: [], postMessage(q) { w.got.push(q.t); K.LodPool.serve(structuredClone(q)); } }; w.postMessage(msg()); w.got.length = 0; return w; };
  const ws = [await mk(), await mk(), await mk()];
  W.LodPool.ws = ws; W.LodPool.ok = true; L.pid = 1; W.MemoShare.begin(L);
  // the villages and small towns round the home (the settlements that may have a mill) and a far tile of levels 2 and 3 over each and
  // beside each: the trees of those tiles ask where the mill of the place stands (Terr.millYard)
  const cx = T.lx / 2, cz = T.lz / 2, towns = W.Settle.over(T, cx - 6000, cz - 6000, cx + 6000, cz + 6000, []).filter(s => s.kind <= 1).slice(0, 6), tiles = [], seen = new Set();
  for (const s of towns) for (const k of [2, 3]) { const sz = 32 * (2 << k); for (const [x, z] of [[s.x, s.z], [s.x + s.R + 60, s.z], [s.x, s.z - s.R - 60]]) { const t = [k, Math.floor(x / sz), Math.floor(z / sz)]; if (!seen.has(t.join())) { seen.add(t.join()); tiles.push(t); } } }
  const serve = (w, t, j) => w.K.LodPool.serve({ t: 'lod', id: 1, j, k: t[0], tx: t[1], tz: t[2], f: 0 });
  // once: worker 0 makes the tiles; each answer goes through the page as LodPool.done passes it
  const ref = []; let sent = 0;
  tiles.forEach((t, i) => { const r = serve(ws[0], t, i + 1); ref.push(hash(r.d)); if (r.mm) { sent += r.mm.length; W.MemoShare.got(L, structuredClone(r.mm), ws[0]); } });
  const made0 = ws[0].K.MemoShare.made, got = ws[0].K.MemoShare.all(ws[0].K.LodPool.gland(1).T) || [], full = got.filter(e => e[2]).length; sites += full;
  ok(made0 > 0 && sent === made0, `${id}: worker 0 worked out ${made0} sites and sent ${sent} of them with its answers (once)`);
  ok(ws[1].got.filter(q => q === 'mmc').length > 0 && ws[0].got.every(q => q !== 'mmc'), `${id}: the page passed the sites of worker 0 to the others and not back to it (once)`);
  for (const i of [1, 2]) {
    const K = ws[i].K, b = K.MemoShare.made, h = tiles.map((t, j) => hash(serve(ws[i], t, 100 * i + j).d));
    ok(K.MemoShare.made === b, `${id}: worker ${i} worked out ${K.MemoShare.made - b} sites that worker 0 had already worked out (once)`);
    const d = h.findIndex((x, j) => x !== ref[j]); ok(d < 0, `${id}: far tile ${tiles[d]} of worker ${i}, made with the sites of worker 0, is not the tile worker 0 made (same)`);
  }
  // page: the page's own generator asks for every site worker 0 sent
  { const b = W.MemoShare.made; for (const [kind, key] of got) { const gx = Math.floor(key / 65536) - 32768, gz = key % 65536 - 32768; kind === 'mill' ? T.millOf(gx, gz) : T.farmOf(gx, gz); }
    ok(W.MemoShare.made === b, `${id}: the page worked out ${W.MemoShare.made - b} of the ${got.length} sites a worker had sent it (page)`); }
  // start: a worker that starts now
  { const w = await mk(), K = w.K, b = K.MemoShare.made, h = tiles.map((t, j) => hash(serve(w, t, 900 + j).d));
    ok(K.MemoShare.made === b, `${id}: a worker started later worked out ${K.MemoShare.made - b} sites the page already held (start)`);
    ok(h.every((x, j) => x === ref[j]), `${id}: the tiles of a worker started later are not the tiles of worker 0 (start)`); }
  // fresh: the same notes again
  { for (const w of ws) w.got.length = 0; W.MemoShare.got(L, structuredClone(got), ws[0]); ok(ws.every(w => !w.got.length), `${id}: sites the page already had were passed on again (fresh)`); }
  console.log(`  ${id}: ${towns.length} settlements, ${tiles.length} far tiles, ${made0} sites worked out by worker 0 (${full} with a mill or a farm, the rest empty)`);
  W.LodPool.ws = null; W.LodPool.ok = false;
}
ok(sites > 0, 'no world of the test has a mill or a wind farm near its home: the test shows nothing');
console.log(bad ? `✗ ${bad} of ${n} failed` : `✓ memoshare: ${n} checks`, Math.round((performance.now() - t0) / 1000) + ' s'); process.exit(bad ? 1 : 0);
