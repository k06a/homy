// Worldgen DAG v2 end-to-end verification (docs/WORLDGEN.md, src/game/30_lv.js, src/game/30_genstore.js):
//  (a) all M/R/D/B/L + 'cross' border defs registered in Lv with valid upward DAG reads and pack/unpack codecs;
//  (b) Lv.audit = true produces 0 padding or undeclared-read violations across multi-chunk queries of every level;
//  (c) binary Lv.pack / Lv.unpack round-trip equality through GenStore (and Settle.farRec binary round-trip);
//  (d) order & multi-worker copy determinism across shuffled multi-chunk queries on 3 independent VM copies,
//      plus H_M/H_R/H_D error bounds, zero lavaPlan leaks on Level R, and Lot Reserve-then-fill invariants.
//   node tools/lv_v2.test.mjs
import { game } from './gen/load.mjs';

let bad = 0, checks = 0;
const fail = m => { bad++; console.log('FAIL', m); };
const ok = (c, m) => { checks++; if (!c) fail(typeof m === 'function' ? m() : m); };
const t0 = performance.now();

const A = await game();
const { Lv, GenStore, LV_S, LV_G } = A;

// ---- (a) DAG registration & cone structure ----
{
  const want = [
    ['macro', 'M', 0],
    ['rank', 'R', 0],
    ['region', 'R', 0],
    ['dist', 'D', 0],
    ['cross', 'B', 1],
    ['block', 'B', 0],
    ['lot', 'L', 0],
  ];
  for (const [id, lv, edge] of want) {
    const d = Lv.defs.get(id);
    ok(!!d, `missing Lv def '${id}'`);
    if (!d) continue;
    ok(d.lv === lv, `${id}: lv is ${d.lv}, want ${lv}`);
    ok(!!d.edge === !!edge, `${id}: edge flag is ${!!d.edge}, want ${!!edge}`);
    ok(typeof d.pack === 'function' && typeof d.unpack === 'function', `${id}: missing binary pack/unpack codec`);
  }
  const rDef = Lv.defs.get('region'), dDef = Lv.defs.get('dist'), cDef = Lv.defs.get('cross'), bDef = Lv.defs.get('block'), lDef = Lv.defs.get('lot');
  ok(rDef.reads.macro === 0 && rDef.reads.rank === LV_S.R && rDef.reads.region === 3 * LV_G, 'region reads contract mismatch');
  ok(dDef.reads.region === 4 * LV_G && dDef.reads.macro === 0, 'dist reads contract mismatch');
  ok(cDef.reads.dist === LV_G && cDef.reads.region === 4 * LV_G, 'cross edge reads contract mismatch');
  ok(bDef.reads.cross === 0 && bDef.reads.dist === LV_G && bDef.reads.region === LV_S.R, 'block reads contract mismatch');
  ok(lDef.reads.block === LV_G && lDef.reads.dist === 320, 'lot reads contract mismatch');

  const cone = Lv.cone('lot', 0, 0, 319, 319);
  const byId = {};
  for (const c of cone) byId[c.id] = (byId[c.id] || 0) + 1;
  ok(byId.macro >= 1 && byId.macro <= 4, `cone macro count ${byId.macro}`);
  ok(byId.region >= 1 && byId.region <= 16, `cone region count ${byId.region}`);
  ok(byId.dist >= 1 && byId.dist <= 16, `cone dist count ${byId.dist}`);
  ok(byId.cross >= 4 && byId.block === 9 && byId.lot === 1, `cone block/cross/lot counts: ${JSON.stringify(byId)}`);
  for (let i = 1; i < cone.length; i++) {
    ok(cone[i].li > cone[i - 1].li || (cone[i].li === cone[i - 1].li && cone[i].edge <= cone[i - 1].edge), 'Lv.cone not ordered coarse-to-fine');
  }
  console.log('defs & cone:', JSON.stringify(byId));
}

const mkT = (W, seed = 777, relief = ['volcano', 'canyon']) =>
  new W.Terr(seed, 120, 140, { site: ['town', 'sea'], gw: W.GENV.gw, relief });

// ---- (b) Lv.audit = true produces 0 padding violations across multi-chunk queries ----
{
  GenStore.clear();
  const T = mkT(A, 777, ['volcano', 'canyon']);
  let lavaDuringR = 0;
  const origLP = T.lavaPlan;
  T.lavaPlan = function (f) { if (Lv.stack.some(s => s.d.lv === 'R' || s.d.lv === 'M')) lavaDuringR++; return origLP.call(this, f); };

  Lv.audit = true;
  Lv.viol.length = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) Lv.get(T, 'macro', i, j);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) Lv.get(T, 'region', i, j);
  ok(lavaDuringR === 0, `Level M/R coarse site placement triggered ${lavaDuringR} Terr.lavaPlan calls`);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) Lv.get(T, 'dist', i, j);
  for (let ax = 0; ax < 2; ax++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) Lv.border(T, 'cross', ax, i, j);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) Lv.get(T, 'block', i, j);
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const lot = Lv.get(T, 'lot', i, j);
    // Verify Reserve, then fill: every emitted tree and prop lies strictly in unreserved nature (pri === 1)
    const PN = 16, PS = (lot.s / PN) | 0;
    for (let q = 0; q < lot.trees.length; q += 5) {
      const px = lot.trees[q], pz = lot.trees[q + 1];
      const pv = lot.pri[Math.floor((pz - lot.z0) / PS) * PN + Math.floor((px - lot.x0) / PS)];
      ok(pv === 1, `lot ${i},${j} tree at ${px},${pz} placed on reserved cell pri=${pv}`);
    }
    for (let q = 0; q < lot.props.length; q += 4) {
      const px = lot.props[q], pz = lot.props[q + 1];
      const pv = lot.pri[Math.floor((pz - lot.z0) / PS) * PN + Math.floor((px - lot.x0) / PS)];
      ok(pv === 1, `lot ${i},${j} prop at ${px},${pz} placed on reserved cell pri=${pv}`);
    }
  }
  Lv.audit = false;
  ok(Lv.viol.length === 0, () => `Lv.audit caught ${Lv.viol.length} violation(s): ${Lv.viol.slice(0, 5).join('; ')}`);

  // Verify band-limited field error bounds |natC - H_L| <= eps_L
  for (const [x, z] of [[420, -610], [3500, 8100], [-4200, 2900], [11200, -7300]]) {
    const hn = T.withProbe(0, 1, () => T.natC(x, z));
    ok(Math.abs(hn - T.hM(x, z)) <= T.epsM(x, z), `H_M bound exceeded at ${x},${z}: |${hn} - ${T.hM(x, z)}| > ${T.epsM(x, z)}`);
    ok(Math.abs(hn - T.hR(x, z)) <= T.epsR(x, z), `H_R bound exceeded at ${x},${z}: |${hn} - ${T.hR(x, z)}| > ${T.epsR(x, z)}`);
    ok(Math.abs(hn - T.hD(x, z)) <= T.epsD(x, z), `H_D bound exceeded at ${x},${z}: |${hn} - ${T.hD(x, z)}| > ${T.epsD(x, z)}`);
  }
  console.log(`audit: 0 violations across M/R/D/cross/B/L, GenStore entries=${GenStore.map.size}, bytes=${GenStore.bytes}`);
}

// ---- (c) Binary pack / unpack round-trip equality through GenStore ----
const digestRec = (W, id, r) => {
  const d = W.Lv.defs.get(id), buf = d.pack(r);
  const u = W.Lv.unpack(buf);
  return u ? u.hash + ':' + buf.byteLength : 'bad';
};
{
  GenStore.clear();
  const T1 = mkT(A, 20261205, ['volcano', 'canyon']);
  // Compute records into GenStore
  const m0 = Lv.get(T1, 'macro', 0, 0);
  const r0 = Lv.get(T1, 'region', 0, 0);
  const d0 = Lv.get(T1, 'dist', 0, 0);
  const c0 = Lv.border(T1, 'cross', 0, 0, 0);
  let settleBlk = [0, 0];
  for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
    if (A.Settle.cell(T1, gx, gz).s) { settleBlk = [gx, gz]; break; }
  }
  const b0 = Lv.get(T1, 'block', settleBlk[0], settleBlk[1]);
  const l0 = Lv.get(T1, 'lot', 1, 1);

  ok(b0.hasSettle && b0.far && b0.far.V.length > 0, `block ${settleBlk} expected a planned settlement with farRec volumes`);
  if (b0.far) {
    const fBuf = A.Settle.packFar(b0.far), fUnp = A.Settle.unpackFar(fBuf);
    ok(JSON.stringify(fUnp) === JSON.stringify(b0.far), 'Settle.packFar / unpackFar round-trip mismatch');
  }

  // Fresh Terr with identical world config hits GenStore binary buffers (zero make() calls!)
  const T2 = mkT(A, 20261205, ['volcano', 'canyon']);
  const hitsBefore = GenStore.hits;
  const m1 = Lv.get(T2, 'macro', 0, 0);
  const r1 = Lv.get(T2, 'region', 0, 0);
  const d1 = Lv.get(T2, 'dist', 0, 0);
  const c1 = Lv.border(T2, 'cross', 0, 0, 0);
  const b1 = Lv.get(T2, 'block', settleBlk[0], settleBlk[1]);
  const l1 = Lv.get(T2, 'lot', 1, 1);
  ok(GenStore.hits - hitsBefore === 6, `expected 6 GenStore cache hits, got ${GenStore.hits - hitsBefore}`);

  ok(digestRec(A, 'macro', m0) === digestRec(A, 'macro', m1), 'macro GenStore binary round-trip mismatch');
  ok(digestRec(A, 'region', r0) === digestRec(A, 'region', r1), 'region GenStore binary round-trip mismatch');
  ok(digestRec(A, 'dist', d0) === digestRec(A, 'dist', d1), 'dist GenStore binary round-trip mismatch');
  ok(JSON.stringify(c0) === JSON.stringify(c1) && digestRec(A, 'cross', c0) === digestRec(A, 'cross', c1), 'cross Edge GenStore round-trip mismatch');
  ok(digestRec(A, 'block', b0) === digestRec(A, 'block', b1) && JSON.stringify(b0.far) === JSON.stringify(b1.far), 'block GenStore round-trip mismatch');
  ok(digestRec(A, 'lot', l0) === digestRec(A, 'lot', l1), 'lot GenStore round-trip mismatch');

  // Single-flight deduplication check on GenStore.flight
  let calls = 0;
  const [fa, fb] = await Promise.all([
    GenStore.flight('test:flight:1', async () => { calls++; return Lv.pack(1, [new Uint32Array([42])]); }, 'D', 0, 0),
    GenStore.flight('test:flight:1', async () => { calls++; return Lv.pack(1, [new Uint32Array([99])]); }, 'D', 0, 0),
  ]);
  ok(calls === 1 && fa === fb && Lv.unpack(fa).secs[0][0] === 42, 'GenStore.flight single-flight deduplication failed');
  console.log('pack/unpack & GenStore hits: OK');
}

// ---- (d) Order & multi-worker copy determinism ----
{
  const B = await game(), C = await game();
  for (const W of [A, B, C]) W.GenStore.clear();
  const TA = mkT(A, 4242, ['canyon']), TB = mkT(B, 4242, ['canyon']), TC = mkT(C, 4242, ['canyon']);

  const jobs = [
    ['macro', 0, 0], ['region', 0, 0], ['region', -1, 0],
    ['dist', 0, 0], ['dist', -1, 0], ['dist', 0, 1],
    ['cross:0', 0, 0], ['cross:1', 0, 0], ['cross:0', 1, 0],
    ['block', 0, 0], ['block', 1, 0], ['block', 0, -1],
    ['lot', 0, 0], ['lot', 2, -1], ['lot', -3, 2], ['lot', 5, 4],
  ];
  const ask = (W, T, [id, i, j]) => {
    if (id.startsWith('cross:')) {
      const ax = +id.slice(6), r = W.Lv.border(T, 'cross', ax, i, j);
      return digestRec(W, 'cross', r);
    }
    const r = W.Lv.get(T, id, i, j);
    return digestRec(W, id, r);
  };

  // Raster order on copy A
  const ref = new Map();
  for (const q of jobs) ref.set(q.join(','), ask(A, TA, q));

  // Reverse order on copy B, and deterministic interleaved shuffle across copies B & C (fresh Terrs)
  for (const q of jobs.slice().reverse()) {
    const got = ask(B, TB, q), k = q.join(',');
    ok(got === ref.get(k), `reverse order in copy B differed on ${k}: ${got} vs ${ref.get(k)}`);
  }
  const sh = jobs.slice();
  for (let k = sh.length - 1, s = 1337; k > 0; k--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const p = s % (k + 1);
    [sh[k], sh[p]] = [sh[p], sh[k]];
  }
  const TB2 = mkT(B, 4242, ['canyon']), TC2 = mkT(C, 4242, ['canyon']);
  B.GenStore.clear(); C.GenStore.clear();
  sh.forEach((q, idx) => {
    const W = idx & 1 ? C : B, T = idx & 1 ? TC2 : TB2;
    const got = ask(W, T, q), k = q.join(',');
    ok(got === ref.get(k), `shuffled multi-copy query differed on ${k}: ${got} vs ${ref.get(k)}`);
  });
  console.log(`determinism: ${jobs.length} multi-level records identical across raster, reverse, and shuffled 3-copy runs`);
}

console.log(bad ? `${bad} of ${checks} failed` : `OK (${checks} checks)`, Math.round((performance.now() - t0) / 1000) + ' s');
process.exit(bad ? 1 : 0);
