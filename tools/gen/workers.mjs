// The two other ways the same world is built in the game:
//  · far tiles in worker threads (LodPool in 32_land_pool.js): a fresh copy of the game gets the land the way LodPool.use posts it (a structured
//    clone of the message) and builds tiles of every level through LodPool.serve; the bytes must equal the tiles of the main thread;
//  · chunk meshes in the Rust core (wasm/, 09_core.js) against the JS mesher they port: every chunk of the home, of a town and of the wild
//    is meshed by both and compared byte for byte (Core.verify).
import { game, land, seeds, many } from './lib.mjs';
const SITES = [['town', 'sea'], ['forest', 'river'], ['mount', 'lake'], 'any'];
export async function run(R, W) {
  const LW = W.LODW || { per: 6, due: .5, late: 3 };
  const D1 = LW.due * (1 + (LW.far || 0));   // a hole of the 0.8 m level (the level the checks below use)   // (the sources of build 441 and before have no LODW: the test still runs on them and fails)
  const list = seeds(many(2), 31).map((seed, i) => ({ seed, site: SITES[i % SITES.length], relief: i % 2 ? [] : ['volcano', 'sink'] }));
  // the levels the workers build: every level, and the near levels over the street row with the neighbours' houses in their real shape
  // (slotSky). Up to build 407 those were kept on the main thread (lodLocal), up to 130 ms a tile in a frame, though a worker builds them
  // byte for byte the same: only tiles the player has changed and the lava stay on the main thread.
  const base = [[1, 3, 7], [2, -2, 4], [3, 1, -2], [4, -1, 1], [5, 1, -1], [6, -1, 0]];
  let n = 0, chunks = 0;
  for (const spec of list) {
    const w = land(W, spec), L = w.L, m = L.meta, sp = m.spawn, id = JSON.stringify(spec);
    // the message of LodPool.use, through a structured clone as postMessage does
    const msg = structuredClone({ t: 'land', id: 1, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } });
    const K = await game(); K.LodPool.serve(msg);
    const tiles = base.slice(), SLOT = 176; for (const k of [0, 1]) { const size = 32 * (2 << k);   // a built neighbour on each side of home
      for (const dir of [1, -1]) for (let i = dir; Math.abs(i) <= 12; i += dir) if (L.T.built(i)) { tiles.push([k, Math.floor((i * SLOT + 60) / size), 0]); break; } }
    for (const [k, tx, tz] of tiles) {
      if (L.lodLocal(k, tx, tz)) { R.fail(`${id}: tile ${[k, tx, tz]} (level ${k}) is built on the main thread only (lodLocal): only edited tiles and lava may be`); continue; }
      const st = 2 << k, a = L.lodData(tx, tz, 32 * st, st, Math.max(1, st >> 1), 0), r = K.LodPool.serve(structuredClone({ t: 'lod', id: 1, j: 1, k, tx, tz, f: 0 }));
      if (!R.ok(r && r.d, `${id}: the worker gave no tile for ${[k, tx, tz]}`)) continue; n++;
      const b = r.d; for (const f of ['nq', 'ns', 'no', 'nt', 'x0', 'z0', 'x1', 'z1', 'y0', 'y1']) R.ok(a[f] === b[f], () => `${id}: far tile ${[k, tx, tz]} (level ${k}): ${f} is ${a[f]} on the main thread and ${b[f]} in a worker`);
      for (const f of ['buf', 'sbuf', 'gbuf']) { const x = a[f] && new Uint8Array(a[f].buffer || a[f]), y = b[f] && new Uint8Array(b[f].buffer || b[f]); let same = !x === !y && (!x || x.length === y.length); if (same && x) for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { same = false; break; } R.ok(same, () => `${id}: far tile ${[k, tx, tz]} (level ${k}): ${f} differs between the main thread and a worker (${x && x.length} / ${y && y.length} bytes)`); }
    }
    // columns from the same worker land that has just built the far tiles (one Land per world per thread, 32_land.js): colour for colour the
    // columns of the main thread, the worker's ids mapped through the palette it sends along
    const wpal = [null, ...msg.pal], key = (P, id) => { const p = P[id]; return id ? (p ? p[0] * 16777216 ^ parseInt(String(p[1]).slice(1, 7), 16) : -1e9 - id) : 0; };
    for (const [cx, cz] of [[9, 13], [-14, 6], [30, -20], [3, 40]]) {   // away from the lot and the street row (those are made on the main thread)
      const r = K.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 2, cx, cz, T: 0 })); if (r.add) r.add.forEach((p, i) => wpal[r.at + i] = p);
      if (r.bad) continue; const c = L.col(cx, cz); let diff = 0;
      for (let cy = 0; cy < c.ch.length; cy++) { const a = c.ch[cy], b = r.ch[cy]; for (let i = 0; i < 4096; i++) if (key(L.pal, typeof a === 'number' ? a : a[i]) !== key(wpal, typeof b === 'number' ? b : b[i])) diff++; }
      n++; R.ok(!diff, () => `${id}: column ${cx},${cz} from the worker that built far tiles differs from the main thread in ${diff} cells`);
    }
    // the worker's own job queue (onmessage in 99_main.js): every job posted is answered, the urgent first. Build 421 lost every job here
    // (a comment swallowed the push to the queue: the page waited for far tiles forever) while the calls to serve above all passed
    if (n < 40) {
      // One clock of urgency for columns and far tiles (earliest deadline first): a far tile is due LODW.due seconds after it came, a
      // column p seconds after (Land.due). Up to build 441 far tiles came after every column: on the move new columns kept coming, and
      // the far tiles of a fresh region waited for ever (Anton over a canyon, 2026-12-02: the far rings had holes, and their dithered
      // borders hung as see-through curtains). A column due sooner than a far tile still goes first.
      K.out.length = 0; K.post({ t: 'gen', id: 1, j: 32, cx: 9, cz: 14, T: 0, p: 5 }); K.post({ t: 'gen', id: 1, j: 35, cx: 9, cz: 15, T: 0, p: 4 }); K.post({ t: 'lod', id: 1, j: 31, k: 1, tx: 2, tz: -2, f: 0, p: LW.due });
      K.post({ t: 'st', id: 1, j: 33, cells: [[40, 40]] }); K.post({ t: 'gen', id: 1, j: 34, cx: 10, cz: 14, T: 0, p: LW.due * .3 });
      const got = K.pump().map(r => r.j);
      R.ok([31, 32, 33, 34, 35].every(j => got.includes(j)), () => `${id}: the worker's queue answered jobs ${got} of 31 to 35`);
      // two queues, each due first, share the thread's time (Shares, 29_jobs.js): the near work keeps its order by urgency, and the far
      // tile does not wait behind the columns due after it (it may go first of all while the thread owes the near work nothing)
      const near = got.filter(j => j !== 31); R.ok(near.join() === '33,34,35,32' && got.indexOf(31) < got.indexOf(35), () => `${id}: the worker's queue answered in the order ${got}: settlements and columns by urgency, the far tile before the columns due after it`);
    }
    // The page's side: the hands of a worker. Far tiles have hands of their own (LODW.per), apart from the columns (GENW.per): up to build 441
    // a far tile went out only to a worker with fewer than 6 jobs of any kind, and a worker holds up to 12 columns, so on the move (columns
    // ahead keep coming) not one far tile went out
    if (!list.indexOf(spec)) {
      const P = W.LodPool, keep = { ws: P.ws, ok: P.ok }, sent = [], fake = () => ({ busy: 0, gb: 0, lb: 0, ll: 0, postMessage: m => sent.push(m) });
      const Lp = { pid: 7, gpend: new Map(), lpend: new Map(), rayK: () => 0, lods: [], lodHole: W.Land.prototype.lodHole, lodDue: W.Land.prototype.lodDue, tunNeedLod: W.Land.prototype.tunNeedLod, fineReady: () => false }; for (let k = 0; k < 8; k++) Lp.lods.push(new Map());
      P.ws = [fake(), fake()]; P.ok = true;
      try {
        let cols = 0; while (cols < 100 && P.gen(Lp, cols, 0, 3)) cols++;
        R.ok(cols === 2 * W.GENW.per, () => `${id}: ${cols} columns went out to 2 workers with ${W.GENW.per} hands for columns each`);
        let tiles = 0; while (tiles < 100 && P.send(Lp, [1, tiles, 0], tiles)) tiles++;
        R.ok(tiles === 2 * LW.per, () => `${id}: with every worker's hands full of columns, ${tiles} far tiles went out (want ${2 * LW.per}): far tiles starve on the move`);
        // a far tile over a place no coarser tile shows yet is due soon, one that only refines is due late (behind the columns due sooner)
        if (Lp.lodDue) { const tl = sent.filter(m => m.t === 'lod'); R.ok(tl.length && tl.every(m => m.p === D1), () => `${id}: far tiles over nothing went out due ${tl.map(m => m.p)} (want ${D1})`);
          for (const w of P.ws) w.lb = w.ll = 0; sent.length = 0;
          const S3 = W.LODT * (2 << 3), ck = (a, b) => (a + 32768) * 65536 + (b + 32768); Lp.lods[3].set(ck(0, 0), {});   // a level-3 tile over (0, 0)…
          P.send(Lp, [1, 0, 0], 900); P.send(Lp, [1, Math.ceil(S3 / (W.LODT * 4)) + 1, 0], 901);   // …covers level-1 tile (0, 0), not one beyond it
          R.ok(sent[0] && sent[0].p === LW.late && sent[1] && sent[1].p === D1, () => `${id}: a far tile under a coarser one went out due ${sent[0] && sent[0].p}, one beyond it ${sent[1] && sent[1].p} (want ${LW.late}, ${D1})`);
          // a tile whose four finer tiles are all built (the inner edge of its ring) is no hole either
          for (const [a, b] of [[20, 0], [21, 0], [20, 1], [21, 1]]) Lp.lods[0].set(ck(a, b), {});
          sent.length = 0; P.send(Lp, [1, 10, 0], 902); P.send(Lp, [1, 11, 0], 903);
          R.ok(sent[0] && sent[0].p === LW.late && sent[1] && sent[1].p === D1, () => `${id}: a far tile over its four finer ones went out due ${sent[0] && sent[0].p}, its neighbour ${sent[1] && sent[1].p} (want ${LW.late}, ${D1})`);
          // late tiles take only LODW.lh hands of a worker: the rest stay free for tiles over holes
          for (const w of P.ws) w.lb = w.ll = 0; let nl = 0; while (nl < 50 && P.send(Lp, [1, 0, 0], 1000 + nl) === 1) nl++;
          R.ok(nl === 2 * (LW.lh || 0), () => `${id}: ${nl} late far tiles went out to 2 workers (want ${2 * LW.lh}: the other hands stay for holes)`);
          R.ok(P.send(Lp, [1, 40, 0], 1100) === 1, `${id}: a far tile over a hole still goes out when the late hands are full`);
          // a field of the ray horizon is drawn only in its own ring: under it the finer levels are holes, not refinements (after a fast
          // flight the coarse fields are everywhere, and every finer tile under them waited 3 s behind the columns)
          for (const w of P.ws) w.lb = w.ll = 0; sent.length = 0; Lp.lods[4].set(ck(-3, -3), { f: 1 }); P.send(Lp, [1, -3 * 8, -3 * 8], 1200);
          R.ok(sent[0] && sent[0].p === D1, () => `${id}: a far tile under a field of the ray horizon went out due ${sent[0] && sent[0].p} (want ${D1}: nothing shows there)`);
          // the land fills in from the player outwards: a hole of a finer level is due before a hole of a coarser one, and all of them before a late tile
          { const d = [0, 1, 2, 5].map(k => Lp.lodDue(k, 300 + k, 300)); R.ok(d[0] < d[1] && d[1] < d[2] && d[2] < d[3] && d[3] < LW.late, () => `${id}: holes of levels 0, 1, 2, 5 are due ${d} (want rising, under ${LW.late})`); }
          // a field of the ray horizon is a hole exactly when it reaches into its own ring: there nothing else shows (not its four finer
          // fields, not a coarser one over it), and inside the ring's inner margin it is seen nowhere
          { const ray = { lods: [], rayK: k => k >= 3 ? 4 : 0, px: 0, pz: 0, lodC: 64, lodR: k => (2 << k) * 64, lodTop: () => 5, farR: () => 9000 }, H = W.Land.prototype.lodHole; for (let k = 0; k < 8; k++) ray.lods.push(new Map());
            for (const [a, b] of [[2, 0], [3, 0], [2, 1], [3, 1]]) ray.lods[3].set(ck(a, b), { f: 1 }); ray.lods[5].set(ck(0, 0), { f: 1 });
            R.ok(H.call(ray, 4, 1, 0) === true, `${id}: a field in its ring is a hole although its four finer fields and a coarser one are there`);
            R.ok(H.call(ray, 3, 0, 0) === false, `${id}: a field wholly inside the inner margin of its ring is no hole (nothing shows it)`);
            R.ok(H.call(ray, 3, 2, 0) === true && H.call(ray, 3, 9, 0) === false, `${id}: a field of the first ray level is a hole in its ring and none beyond it`); }
          }
        // a tile that came back stays asked for until lodPump takes it: a plan made meanwhile must not ask for it again (up to build 442
        // it did, and a slow page piled up copies of the same tiles while the workers built them twice)
        { const fogR = L.fogR, lodC = L.lodC, pid = L.pid, px0 = L.px, pz0 = L.pz; L.fogR = 700; L.lodC = 64; L.pid = 9; L.px = L.pz = 0; for (const w of P.ws) w.lb = w.ll = 0; sent.length = 0;
          try {
            L.lodPlan(); const t = L.ltodo[L.ltodo.length - 1], tid = t[0] + ((t[1] + 32768) * 65536 + t[2] + 32768) * 8;
            R.ok(P.send(L, t, tid) === 1, `${id}: a far tile of the plan went out`); const m = sent[sent.length - 1];
            P.done(P.ws.find(w => w.lb), { j: m.j, d: L.lodData(t[1], t[2], W.LODT * (2 << t[0]), 2 << t[0], Math.max(1, (2 << t[0]) >> 1), 0), ms: 1 });
            L.ltodo.length = 0; L.lodPlan();
            R.ok(L.lready.length === 1 && !L.ltodo.some(u => u[0] === t[0] && u[1] === t[1] && u[2] === t[2]), () => `${id}: far tile ${t} came back and waits to be taken (${L.lready.length}), and the next plan asks for it again`);
            L.lodPump(50, performance.now()); R.ok(L.lods[t[0]].size === 1 && !L.lpend.has(tid), () => `${id}: lodPump took the tile (${L.lods[t[0]].size}) and it is no longer asked for (${L.lpend.has(tid)})`);
            // the ray horizon changes the size of its texture (the frame-rate controller moved the view radius) and the tiles that wait to be
            // taken are thrown away: they must be asked for again. In builds 460 to 502 they stayed "asked for" for ever, so after a fast
            // flight the land under the player never came until the page was loaded again (Anton, 2026-12-03)
            for (const m of L.lods) m.clear(); L.ltodo.length = 0; L.lodPlan(); const t2 = L.ltodo[L.ltodo.length - 1], tid2 = t2[0] + ((t2[1] + 32768) * 65536 + t2[2] + 32768) * 8;
            for (const w of P.ws) w.lb = w.ll = 0; sent.length = 0; P.send(L, t2, tid2); const m2 = sent[sent.length - 1];
            P.done(P.ws.find(w => w.lb), { j: m2.j, d: L.lodData(t2[1], t2[2], W.LODT * (2 << t2[0]), 2 << t2[0], Math.max(1, (2 << t2[0]) >> 1), 0), ms: 1 });
            L.rayDrop(); L.ltodo.length = 0; L.lodPlan();
            R.ok(!L.lpend.has(tid2) && L.ltodo.some(u => u[0] === t2[0] && u[1] === t2[1] && u[2] === t2[2]), () => `${id}: far tile ${t2} waited to be taken when the ray horizon dropped its tiles: it is still asked for (${L.lpend.has(tid2)}) and the plan never asks again`);
            // nobody holds a tile that is asked for: the plan finds it, says so and asks again (a guard: such a tile would be a hole for good)
            if (L.lodLost) { L.lpend.set(tid2, 987654321); R.ok(L.lodLost() === 1 && L.lodLost(1) === 1 && !L.lpend.has(tid2), () => `${id}: a far tile asked for that no worker, no read and no finished tile holds is found and let go`); }
            else R.ok(false, `${id}: Land.lodLost is missing`);
            // The land round a player at rest (just arrived, or stopped after a flight) comes before any far tile: the 3×3 and the ring of
            // columns round it, which the mesher of its border columns reads, also behind the camera (there the plan counted them 3.2
            // times later, after the far tiles: up to build 502 exact voxels stood on the 3×3 of a new place after 3.2 s on one worker)
            { const s = {}; for (const f of ['ft', 'vs', 'vx', 'vz', 'fx', 'fz', 'xt', 'lead', 'noGen', 'queue', 'want', 'wantK', 'qT', 'cols', 'gneed', 'gpend', 'rway']) s[f] = L[f];
              try {
                const T0 = 100, c0 = T0 * 4; L.ft = [T0, T0]; L.px = L.pz = T0 * 64 + 32; L.vs = L.vx = L.vz = 0; L.fx = 0; L.fz = 1; L.noGen = false; L.lead = new Set(); L.rway = new Map(); L.xt = [[T0, T0 - 2], [T0, T0 + 2]]; L.cols = new Map(); L.gneed = new Set(); L.gpend = new Map();
                if (L.dueCol) {
                  L.plan(0); const due = new Map(L.queue.map(q => [q[0] + ',' + q[1], q[3]])), d = (a, b) => due.get((c0 + a) + ',' + (c0 + b));
                  const core = Math.max(...L.queue.filter(q => q[0] >= c0 - 4 && q[0] < c0 + 8 && q[1] >= c0 - 4 && q[1] < c0 + 8).map(q => q[3]));
                  R.ok(L.queue.length === 9 * 16 + 2 * 16 && core < LW.due, () => `${id}: at rest the ${L.queue.length} columns of the plan have the 3×3 due within ${core} s (want under ${LW.due}, the first far tile)`);
                  R.ok(d(0, -5) < LW.due && d(0, 8) < LW.due && d(0, -6) > LW.late, () => `${id}: the ring of columns round the 3×3 is due ${d(0, -5)} behind the camera and ${d(0, 8)} ahead (want under ${LW.due}), the next column behind ${d(0, -6)}`);
                  L.vs = L.vz = 100; R.ok(L.dueCol(c0, c0 - 4, true) === L.due(c0 * 16 + 8, (c0 - 4) * 16 + 8, true), `${id}: on the move a column of the 3×3 is due by the way ahead (Land.due), not before the far tiles`); L.vs = L.vz = 0;
                  // the hands go out in the order of the plan: a neighbour of a far column waits while a column of the plan due sooner has no hand yet
                  for (const w of P.ws) w.gb = 0; sent.length = 0; L.queue = [[c0, c0, 0, .05]]; L.gtest(c0 + 40, c0 + 40, 1); const n0 = sent.filter(m => m.t === 'gen').length;
                  L.queue = []; L.gtest(c0 + 40, c0 + 40, 1); const n1 = sent.filter(m => m.t === 'gen').length;
                  R.ok(n0 === 0 && n1 === 8, () => `${id}: the eight neighbours of a far column went out ${n0} times before a column of the plan due sooner and ${n1} times once the plan was empty (want 0, 8)`);
                } else R.ok(false, `${id}: Land.dueCol is missing`);
              } finally { for (const f in s) L[f] = s[f]; for (const w of P.ws) w.gb = w.busy = 0; }
            }
          } finally { L.fogR = fogR; L.lodC = lodC; L.pid = pid; L.px = px0; L.pz = pz0; L.lready.length = 0; L.lpend.clear(); L.ltodo.length = 0; for (const m of L.lods) { for (const l of m.values()) l.mesh && l.mesh.free && l.mesh.free(); m.clear(); } }
        }
      } finally { P.ws = keep.ws; P.ok = keep.ok; for (const [j, J] of [...P.jobs]) if (J.L === Lp || J.L === L) P.jobs.delete(j); }
    }
    // the settlements of the region made once (StShare, 32_land.js): one worker plans the cells around in 'st' jobs, another gets them as
    // copies ('stc') and must make the same columns as a worker that planned everything itself, colour for colour, and sooner
    {
      // A and Bw start with the cells the page made while it built the home (they come with 'land'); C0 starts with nothing, as before
      const A = await game(), Bw = await game(), C0 = await game(), mst = Object.assign({}, msg, { st: W.StShare.all(L.T) });
      R.ok(mst.st && mst.st.length > 0, `${id}: the page sends the settlement cells it has with the land`);
      A.LodPool.serve(structuredClone(mst)); Bw.LodPool.serve(structuredClone(mst)); C0.LodPool.serve(structuredClone(msg));
      R.ok(!Bw.StShare.take(Bw.LodPool.gland(1).T), `${id}: a worker that got the page's cells with the land plans none of them again`);
      const cx = 37, cz = -32, gx = Math.floor(cx * 16 / 1600), gz = Math.floor(cz * 16 / 1600), cells = [];
      for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) cells.push([gx + dx, gz + dz]);
      const got = [], ra = A.LodPool.serve(structuredClone({ t: 'st', id: 1, j: 9, cells })); if (ra.st) got.push(...ra.st);
      const AM = A.LodPool.gland(1).T._stm, miss = cells.filter(([x, z]) => !AM.has((x + 32768) * 65536 + (z + 32768))).length;
      R.ok(!miss, () => `${id}: an 'st' job of ${cells.length} cells left ${miss} unplanned`);
      Bw.LodPool.serve(structuredClone({ t: 'stc', id: 1, c: got }));
      let t = performance.now(); const rb = Bw.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 3, cx, cz, T: 0 })), tb = performance.now() - t;
      t = performance.now(); const rc = C0.LodPool.serve(structuredClone({ t: 'gen', id: 1, j: 3, cx, cz, T: 0 })), tc = performance.now() - t;
      const pb = [null, ...msg.pal], pc = [null, ...msg.pal]; if (rb.add) rb.add.forEach((p, i) => pb[rb.at + i] = p); if (rc.add) rc.add.forEach((p, i) => pc[rc.at + i] = p);
      let diff = 0; if (!rb.bad && !rc.bad) for (let cy = 0; cy < rc.ch.length; cy++) { const a = rb.ch[cy], b = rc.ch[cy]; for (let i = 0; i < 4096; i++) if (key(pb, typeof a === 'number' ? a : a[i]) !== key(pc, typeof b === 'number' ? b : b[i])) diff++; }
      R.ok(!rb.bad === !rc.bad && !diff, () => `${id}: a column made with the settlements of another worker differs in ${diff} cells (${rb.bad || ''} ${rc.bad || ''})`);
      R.ok(!rc.st || rc.st.length > 50, () => `${id}: the worker that planned alone sent its cells along (${rc.st ? rc.st.length : 0})`);
      R.ok(!rb.st || rb.st.length < 10, () => `${id}: the worker that got the cells made ${rb.st ? rb.st.length : 0} again`);
      R.log(`${id}: first column ${tc.toFixed(0)} ms planning alone, ${tb.toFixed(0)} ms with the settlements of another worker`);
    }
    // the Rust mesher against the JS one
    const C = W.Core; if (!R.ok(C.x, 'the Rust core did not load (wasm/homy_core.wasm)')) continue;
    C.on = true; C.verify = true; C.bad = 0; C.n = 0;
    const town = W.Settle.over(L.T, -3000, -3000, 3000, 3000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0], areas = [[-1, -1, 4], [150, -110, 2]];
    if (town) areas.push([Math.floor(town.x / 16) - 1, Math.floor(town.z / 16) - 1, 3]);
    try { for (const [cx, cz, s] of areas) for (let z = cz; z < cz + s; z++) for (let x = cx; x < cx + s; x++) { const col = L.col(x, z); for (let cy = 0; cy < col.ch.length; cy++) L.meshChunk(col, cy); } }
    finally { C.on = false; C.verify = false; }
    chunks += C.n; R.ok(C.n > 0, `${id}: no chunk went through the Rust mesher`);
    R.ok(!C.bad, () => `${id}: ${C.bad} of ${C.n} chunks are meshed differently by the Rust core and by JS`);
  }
  R.log(`${n} far tiles built by a worker and by the main thread, ${chunks} chunks meshed by Rust and by JS`);
}
