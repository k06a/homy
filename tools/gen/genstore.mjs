// Records of the generator a system of the frame asks for (GenStore, 32_land.js): the chairlifts near the player (77_lift.js) were planned
// on the main thread every time the player came to a new cell of their grid: single frames of 620…860 ms at speed (build 515). Now the
// frame reads the records that are there and asks the workers for the rest. Here, on a world with lifts:
//  · a read with `miss` plans nothing and lists the cells that are not there;
//  · a worker asked for a cell answers with its record, the same as the one the page would make;
//  · with that record the page gives the same lifts as a page that planned them itself, still planning nothing;
//  · a worker that got the record from another makes the same column over the lift's station as a worker that planned it, without planning;
//  · Lift.update inside a frame plans nothing: it asks each missing cell once (single flight) and has the lift when the answer is in;
//  · a record made on the page inside a frame is counted (the 'frame plans' of the perf report).
import { game, land } from './lib.mjs';
const plain = v => JSON.stringify(v, (k, x) => ArrayBuffer.isView(x) ? Array.from(x) : x);
const msgOf = L => { const m = L.meta, sp = m.spawn; return { t: 'land', id: 1, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } }; };
export async function run(R, W) {
  const spec = { seed: 20261129 }, L = land(W, spec).L, T = L.T, G = W.SKI_G;
  if (!R.ok(T.gw >= W.SKI_GW, 'the world of the test has ski lifts (its generator version)')) return;
  // the nearest cell of the grid with a lift, planned here the plain way (outside a frame a read may plan)
  let ref = null; for (let d = 0; d <= 6 && !ref; d++) for (let gz = -d; gz <= d && !ref; gz++) for (let gx = -d; gx <= d && !ref; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== d) continue; const key = (gx + 32768) * 65536 + gz + 32768, r = T.liftCell(gx, gz, key); if (r) ref = { gx, gz, key, r }; }
  if (!R.ok(ref, `seed ${spec.seed}: a lift within 6 cells of the grid around home`)) return;
  const r = ref.r, box = [Math.min(r.x, r.x2) - 40, Math.min(r.z, r.z2) - 40, Math.max(r.x, r.x2) + 40, Math.max(r.z, r.z2) + 40], want = plain(T.lifts(...box, []));
  // ---- a page that has planned no lift: the read with miss plans nothing ----
  const P = await game(), LP = land(P, spec).L, TP = LP.T; TP.skc = new Map(); let made = 0; const lift0 = TP.lift; TP.lift = function (...a) { made++; return lift0.apply(this, a); };
  const miss = [], got0 = TP.lifts(...box, [], miss);
  R.ok(made === 0, `a read with miss planned ${made} cells (0)`);
  R.ok(got0.length === 0 && miss.some(c => c[2] === ref.key), `the read lists the cell of the lift as missing (${miss.length} missing, ${got0.length} lifts)`);
  // ---- a worker answers the question with the record ----
  const msg = structuredClone(msgOf(L)), A = await game(), B = await game(), C0 = await game();
  for (const K of [A, B, C0]) K.LodPool.serve(structuredClone(msg));
  A.out.length = 0; A.post({ t: 'ask', id: 1, j: 41, kind: 'lift', c: miss }); const ans = A.pump().find(m => m.j === 41);
  const rec = ans && ans.gs && ans.gs.find(e => e[0] === 'lift' && e[1] === ref.key);
  if (!R.ok(rec, 'the worker answers the question with the record of the cell')) return;
  R.ok(ans.gs.length >= miss.length, `every cell asked for comes back, also the empty ones (${ans.gs.length} of ${miss.length})`);
  R.ok(plain(rec[2]) === plain(r), 'the record of the worker is the record the page makes');
  // asked again (the page dropped it from its cache): the worker has it and still sends it
  A.out.length = 0; A.post({ t: 'ask', id: 1, j: 42, kind: 'lift', c: [[ref.gx, ref.gz, ref.key]] }); const again = A.pump().find(m => m.j === 42);
  R.ok(again && again.gs && again.gs.some(e => e[1] === ref.key), 'a record the worker already has goes back when asked for again');
  // ---- the page with the answer: the same lifts, nothing planned ----
  P.GenStore.put(TP, structuredClone(ans.gs)); const miss2 = [], got1 = TP.lifts(...box, [], miss2);
  R.ok(made === 0 && !miss2.length, `with the worker's records the read is whole and plans nothing (${made} planned, ${miss2.length} missing)`);
  R.ok(plain(got1) === want, 'the lifts from the records are the lifts a page plans itself');
  // ---- another worker gets the record and makes the same column over the bottom station without planning ----
  B.LodPool.serve(structuredClone({ t: 'gsc', id: 1, c: ans.gs })); const TB = B.LodPool.gland(1).T; let madeB = 0; const liftB = TB.lift; TB.lift = function (...a) { if (a[2] === ref.key) madeB++; return liftB.apply(this, a); };
  const cx = r.x >> 4, cz = r.z >> 4, pb = [null, ...msg.pal], pc = [null, ...msg.pal], key = (Pl, id) => { const p = Pl[id]; return id ? (p ? p[0] * 16777216 ^ parseInt(String(p[1]).slice(1, 7), 16) : -1e9 - id) : 0; };
  const rb = B.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 3, cx, cz, T: 0 })), rc = C0.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 3, cx, cz, T: 0 }));
  if (rb.add) rb.add.forEach((p, i) => pb[rb.at + i] = p); if (rc.add) rc.add.forEach((p, i) => pc[rc.at + i] = p);
  if (R.ok(rb.ch && rc.ch, `both workers make the column of the bottom station (${rb.bad || ''} ${rc.bad || ''})`)) {
    let diff = 0; for (let cy = 0; cy < rc.ch.length; cy++) { const a = rb.ch[cy], b = rc.ch[cy]; for (let i = 0; i < 4096; i++) if (key(pb, typeof a === 'number' ? a : a[i]) !== key(pc, typeof b === 'number' ? b : b[i])) diff++; }
    R.ok(!diff, `the column over the station differs in ${diff} cells between a worker with the shared record and one that planned it`);
    R.ok(madeB === 0, `the worker with the shared record planned the lift again ${madeB} times (0)`);
    R.ok(rc.gs && rc.gs.some(e => e[1] === ref.key), 'a worker that planned a lift for its column sends the record with the column');
  }
  // ---- Lift.update inside a frame: asks, plans nothing, has the lift when the answer is in ----
  const Q = await game(), LQ = land(Q, spec).L, TQ = LQ.T; TQ.skc = new Map(); let madeQ = 0; const liftQ = TQ.lift; TQ.lift = function (...a) { madeQ++; return liftQ.apply(this, a); };
  const sent = [], wk = { postMessage: m => sent.push(m), busy: 0 }, Lf = Q.Lift, Tn = Q.Town;
  Q.LodPool.ok = true; Q.LodPool.ws = [wk]; LQ.pid = 1; LQ.inf = true; Q.GenStore.begin(LQ);
  Tn.ready = () => true; Lf.ski = () => {}; Lf.make = () => null; Lf.reset(LQ);
  const p = { x: (r.x + r.x2) / 2, z: (r.z + r.z2) / 2 }, fp0 = Q.GenStore.fp;
  Q.Land.fr = 1; Lf.update(1, p);
  R.ok(madeQ === 0, `Lift.update inside a frame planned ${madeQ} cells of lifts on the main thread (0: it asks the workers)`);
  const asks = sent.filter(m => m.t === 'ask' && m.kind === 'lift');
  R.ok(asks.length > 0 && asks.some(m => m.c.some(c => c[2] === ref.key)), `Lift.update asked the workers for the missing cells (${asks.length} questions)`);
  Lf.t = 0; Lf.update(1, p); R.ok(sent.filter(m => m.t === 'ask').length === asks.length, 'a cell on its way is not asked for again (single flight)');
  R.ok(Q.GenStore.fp === fp0, 'no frame plans counted');
  for (const m of asks) Q.LodPool.done(wk, { j: m.j, stj: 1, gs: structuredClone(ans.gs.filter(e => m.c.some(c => c[2] === e[1]))) });
  Lf.t = 0; Lf.update(1, p);
  R.ok(madeQ === 0 && Lf.Q.has(ref.key), `after the answers Lift.update has the lift (${Lf.Q.size} lifts, ${madeQ} planned on the main thread)`);
  R.ok(!Q.LodPool.jobs.size, `the answered questions are off the list of jobs (${Q.LodPool.jobs.size} left)`);
  // no workers: one cell a call, made here; and such a record made inside a frame is counted
  Q.LodPool.ws = []; TQ.skc = new Map(); Lf.Q.clear(); Lf.t = 0; Lf.update(1, p);
  R.ok(madeQ === 1 && Q.GenStore.fp === fp0 + 1, `with no workers a call makes one cell, counted as a frame plan (${madeQ} made, ${Q.GenStore.fp - fp0} counted)`);
  Q.Land.fr = 0;
  R.log(`lift of cell ${ref.gx},${ref.gz}: asked of a worker, shared with the page and another worker, the same record and column`);
}
