// What a worker thread holds for the land stays inside its share of the device's budget, and letting things go never changes the land.
//   node tools/wkmem.test.mjs        (PART=bound|same|budget|lava, VIEW=<cells> the reach of the view, default 60000 as at quality 13.5)
// @parts PART=bound,same,budget,lava
// The report behind it: a phone at quality 13.5 (a view of 12 km) was killed after its one worker had grown to 161 MB by the game's own
// count. A worker makes the far tiles of every ring of the view, and the caches it fills on the way (the ground records of the
// settlements, the buckets of the road cells) were let go only by age, or all at once when the sum passed a constant: the worker held
// what the whole view had asked, 73 to 107 MB between two such renewals, and was renewed for ever.
// The worker is driven here through its own protocol (LodPool.serve, no browser and no build): the far tiles of all eight levels around
// a standing player, ring by ring as Land.lodPlan asks them, with the page's question for the memory in between.
//  bound: the land a worker holds (terrain, plans, lots: the `land` of its 'mem' answer) never passes its share of a phone's budget,
//         measured after every tile, and what is kept is what was read last;
//  same:  a worker that keeps next to nothing (a budget of 1 MB) makes the same far tiles, byte for byte, as one that keeps everything;
//  budget: a worker's share is a part of the device's budget, and what the workers hold beyond their shares weighs on the sum the
//         quality keeps under it (Mem.over);
//  lava:  the kernel of the lava flow (23 MB) is held while an eruption runs and let go once the flow has set.
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { game } from './gen/load.mjs';
import { land, fnv } from './gen/lib.mjs';
const PART = process.env.PART || '', VIEW = +(process.env.VIEW || 60000), LODC = 83, MB = 1048576;
const SPEC = { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow' };
let bad = 0; const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) bad++; return ok; };
// the tiles of a standing player's view: level k from its inner ring 2^(k+1)·lodC out to twice that, nearest first inside a level
function tiles(px, pz, view) {
  const out = [];
  for (let k = 0; k < 8; k++) { const size = 32 * (2 << k), r0 = k ? (2 << k) * LODC : 0, r1 = Math.min(view, 2 * (2 << k) * LODC), cx = Math.floor(px / size), cz = Math.floor(pz / size), n = Math.ceil(r1 / size) + 1, lv = [];
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const d = Math.hypot((cx + a + .5) * size - px, (cz + b + .5) * size - pz); if (d >= r0 - size && d <= r1) lv.push({ k, tx: cx + a, tz: cz + b, d }); }
    lv.sort((p, q) => p.d - q.d); out.push(...lv); }
  return out;
}
async function worker(mb, spec = SPEC) {
  const W = await game(), h = land(W, spec), L = h.L, m = L.meta, sp = m.spawn, P = W.LodPool;
  P.serve(structuredClone({ t: 'land', id: 1, mb, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } }));
  return { W, P, mem: () => P.serve({ t: 'mem', j: 0 }), tile: q => P.serve({ t: 'lod', id: 1, j: 0, k: q.k, tx: q.tx, tz: q.tz, f: 0 }).d };
}
const hashTile = (f, d) => { for (const v of Object.values(d)) { if (v instanceof ArrayBuffer) { const u = new Int32Array(v, 0, v.byteLength >> 2); for (let i = 0; i < u.length; i++) f(u[i]); } else if (typeof v === 'number') f(v); } };

if (!PART || PART === 'bound') {
  console.log(`bound: the far tiles of a view of ${VIEW} cells, a phone's budget (260 MB)`);
  const w = await worker(260), T = tiles(0, 0, VIEW), t0 = performance.now(); let peak = 0, top = [], at = 0;
  for (let i = 0; i < T.length; i++) { w.tile(T[i]); if (i % 8 === 7 || i === T.length - 1) { const m = w.mem(); if (m.land > peak) { peak = m.land; top = m.top; at = i; } } }
  const share = w.W.Mem.share ? w.W.Mem.share() : 45 * MB, end = w.mem();
  console.log(`  ${T.length} tiles in ${Math.round((performance.now() - t0) / 1000)} s; the most held ${Math.round(peak / MB)} MB after tile ${at} (${top.join(', ')}); at the end ${Math.round(end.land / MB)} MB; the share ${Math.round(share / MB)} MB`);
  check(peak <= share, `the land a worker holds stays inside its share of the budget: ${Math.round(peak / MB)} MB of ${Math.round(share / MB)} MB`);
}
if (!PART || PART === 'same') {
  const view = +(process.env.SAME || 9000);
  console.log(`same: a worker that keeps next to nothing against one that keeps everything, a view of ${view} cells and the columns of a way through the town`);
  const run = async mb => { const w = await worker(mb), f = fnv(), g = fnv(), pal = [null], T = tiles(0, 0, view), t0 = performance.now(); let cuts = 0;
    const S = w.W.Settle, R = w.W.Roads, sf = S.fit, rf = R.fit; S.fit = function (...a) { const n = sf.apply(this, a); cuts += n; return n; }; R.fit = function (...a) { const n = rf.apply(this, a); cuts += n; return n; };
    for (const q of T) hashTile(f, w.tile(q));
    for (let i = 0; i < 60; i++) { const r = w.P.serve({ t: 'gen', id: 1, j: 0, cx: -30 + i, cz: 14 + (i >> 3), T: 0 }); if (r.add) r.add.forEach((p, k) => pal[r.at + k] = p);
      const key = id => { const p = pal[id]; return id ? (p ? p[0] * 16777216 ^ parseInt(String(p[1]).slice(1, 7), 16) : -id) : 0; };
      if (r.ch) for (const c of r.ch) { if (typeof c === 'number') g(key(c)); else for (let k = 0; k < 4096; k++) g(key(c[k])); } else g(-7); }
    return { tiles: f.hex(), cols: g.hex(), n: T.length, cuts, s: Math.round((performance.now() - t0) / 1000), land: w.mem().land }; };
  const a = await run(100000), b = await run(1);
  console.log(`  keeps everything: ${a.n} tiles ${a.tiles}, columns ${a.cols}, ${a.cuts} things let go, ${a.s} s, ${Math.round(a.land / MB)} MB; keeps nothing: tiles ${b.tiles}, columns ${b.cols}, ${b.cuts} things let go, ${b.s} s, ${Math.round(b.land / MB)} MB`);
  check(a.cuts === 0 && b.cuts > 50, `the second worker did let its records and cells go (${b.cuts} times; the first ${a.cuts})`);
  check(a.tiles === b.tiles, `the far tiles are the same, byte for byte (${a.tiles} and ${b.tiles})`);
  check(a.cols === b.cols, `the columns are the same, colour for colour (${a.cols} and ${b.cols})`);
}
if (!PART || PART === 'budget') {
  console.log('budget: one budget for the page and its workers');
  const W = await game(), M = W.Mem, sh = b => { M.budget = b; return Math.round(M.share() / MB); };
  check(sh(260) === 65 && sh(165) === 41 && sh(420) === 105 && sh(2048) === 110, `a worker's share follows the budget of the device: ${sh(260)} MB of 260, ${sh(165)} of 165 (after deaths of the page), ${sh(420)} of 420, ${sh(2048)} of 2048`);
  M.budget = 260; M.gpu = 130 * MB; M.cpu = M.tex = M.world = 0; M.wover = 0; const o0 = M.over(); M.wover = 26 * MB; const o1 = M.over(); M.wover = 0; M.gpu = 0;
  check(Math.abs(o0 - .5) < 1e-9 && Math.abs(o1 - .6) < 1e-9, `what the workers hold beyond their shares weighs on the budget the quality keeps: ${o0.toFixed(2)} without, ${o1.toFixed(2)} with 26 MB over`);
  // the page's side of LodPool: the answers of two workers, one inside its share and one 30 MB over it
  const P = W.LodPool, keep = { ok: P.ok, ws: P.ws, renew: P.renew }; P.ok = true; P.renew = () => {}; P.ws = [{}, {}];
  P.done(P.ws[0], { mem: 1, js: 50 * MB, cpu: 0, land: 40 * MB, top: [], held: 0 }); P.done(P.ws[1], { mem: 1, js: 100 * MB, cpu: 0, land: 95 * MB, top: [], held: 0 });
  check(M.wk === 150 * MB && M.wover === 30 * MB, `the pool sums it from the workers' answers: ${Math.round(M.wk / MB)} MB held, ${Math.round(M.wover / MB)} MB over the shares`);
  Object.assign(P, keep); M.wover = 0;
  // the count itself: a sample that reaches what many entries share is not multiplied by the size of its map
  // (made inside the game's own realm: the count knows a map and an array by the realm's classes)
  const T = vm.runInContext(VM_FAST + '(() => { const town = { rec: new Uint8Array(200000) }, T = { _stm: new Map([[0, town]]), ports: new Map() }; for (let i = 0; i < 1000; i++) T.ports.set(i, { i, s: town }); return T; })()', W.ctx);
  const seen = new Set(), a = M.weigh(T._stm, 6, 1000, seen), e1 = M.est(T, 3, ['_stm'], 0, seen), e0 = M.est(T, 3, ['_stm']);
  check(a >= 200000 && e1 < 200000 && e0 > 100 * MB, `a thing weighed already counts for nothing in the sampled part: the town ${Math.round(a / 1024)} KB, the thousand ports that point at it ${Math.round(e1 / 1024)} KB (${Math.round(e0 / MB)} MB when it is not told)`);
}
if (!PART || PART === 'lava') {
  console.log('lava: the kernel of the flow in a worker, through an eruption and after it');
  const w = await worker(260, { seed: 11, type: 'cottage', site: ['town'], biome: 'meadow', relief: ['volcano'] }), W = w.W, L = w.P.lands.get(1), v = L.T.hfm && L.T.hfm[0];
  if (!check(!!v, 'the world has a volcano')) process.exit(1);
  const lava = () => (W.Mem.all(), W.Mem.jsv.lava || 0), ask = k => w.P.serve({ t: 'lava', id: 1, j: 1, x: v.x, z: v.z, sd: v.sd, k }), END = W.Lava.last();
  const a = ask(400), mid = lava(), b = ask(END), end = lava();
  console.log(`  held in the eruption (step 400): ${Math.round(mid / MB)} MB; after the last step (${END}): ${Math.round(end / MB)} MB; pictures ${a.pic && a.pic.w}×${a.pic && a.pic.h} and ${b.pic && b.pic.w}×${b.pic && b.pic.h}`);
  check(!a.err && !b.err && b.pic.k === END && b.pic.w > 0, `both questions are answered with a picture${a.err || b.err ? ': ' + (a.err || b.err) : ''}`);
  check(mid > 10 * MB, `while the lava moves the worker holds its kernel (${Math.round(mid / MB)} MB)`);
  check(end < MB, `once the flow has set nothing of it is held (${Math.round(end / 1024)} KB)`);
  // the page: with the picture of the step wanted nothing is asked; a new step is
  const Lv = W.Lava, P = W.LodPool, asked = []; const o = { ok: P.ok, lava: P.lava, lavaFree: P.lavaFree }, t0 = Lv.target;
  P.ok = true; P.lava = q => { asked.push(q.k); return 1; }; P.lavaFree = () => {}; Lv.redraw = () => {}; Lv.flush = () => {}; Lv.reset();
  const land = { pid: 7, regen() {} }, vv = { act: 1, lp: v.lp, sd: v.sd, x: v.x, z: v.z };
  Lv.target = () => END; Lv.update(1, land, vv); const n1 = asked.length; Lv.got({ pic: b.pic }); for (let i = 0; i < 10; i++) Lv.update(1, land, vv); const n2 = asked.length;
  Lv.target = () => 3; for (let i = 0; i < 3; i++) { Lv.update(1, land, vv); Lv.job = 0; } const n3 = asked.length;
  Object.assign(P, o); Lv.target = t0;
  check(n1 === 1 && n2 === 1, `the page asks once for a flow that has set and not again while it holds that picture (${n1}, then ${n2 - n1} more in ten seconds)`);
  check(n3 > n2 && asked[asked.length - 1] === 3, `a new eruption is asked for from its first steps (${n3 - n2} questions, step ${asked[asked.length - 1]})`);
}
process.exit(bad ? 1 : 0);
