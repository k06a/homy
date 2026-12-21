// One queue builds the world (src/game/29_jobs.js, docs/ARCHITECTURE.md "One queue builds the world"), without a browser:
//  1. the queue itself against a plain model, thousands of random steps: the job due first comes first, equals in the order asked;
//     a job asked twice is one job; a deadline moved moves the job; a ticket given back by the last asker cancels it; keys pack and unpack;
//  2. the budget: run makes at least one job a call and stops when the time is up; a job that waits for another comes back later and
//     does not hold the queue; a late job nobody pushes still comes to the front as time passes (no starving);
//  3. a worker's queue (99_main.js) through its real messages: a cancelled job is not made and is answered with its number, one made
//     already is answered as ever; a new deadline changes the order; settlements still go first;
//  4. the page's side (LodPool): a cancel frees the hand that held the job and the land forgets it; the urgent hands; only deadlines
//     that moved for real are sent;
//  5. the land's own queue: chunks are meshed nearest first, not in the order they got dirty; the mesher never makes a column; an edit
//     goes before every loading column; after a jump to another place nothing of the old place is made.
//   node tools/jobs.test.mjs
import { game, land, Report } from './gen/lib.mjs';
const R = new Report('jobs'), W = await game(), { JobQ, Jobs, JOB, JOB_WHO } = W, ckey = (a, b) => (a + 32768) * 65536 + (b + 32768);
const ok = (c, m) => R.ok(c, m);

// ---- 1. the queue against a model ----
{
  let x = 12345; const rnd = n => { x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((x >>> 8) % n + n) % n; };
  const Q = new JobQ(), M = new Map(); let seq = 0, bad = 0, steps = 0;
  const first = () => { let b = null; for (const j of M.values()) if (!b || j.due < b.due || (j.due === b.due && j.q < b.q)) b = j; return b; };
  for (let n = 0; n < 20000 && !bad; n++) {
    const op = rnd(10), key = rnd(300), due = rnd(50) / 4;
    if (op < 4) { const who = 1 << rnd(3), m = M.get(key); if (m) { m.w |= who; if (due < m.due) m.due = due; } else M.set(key, { key, due, w: who, q: ++seq }); Q.put(key, due, undefined, who); }
    else if (op < 6) { const m = M.get(key); if (m) m.due = due; if (Q.aim(key, due) !== !!m) bad = 'aim of a job that ' + (m ? 'waits answered false' : 'does not wait answered true'); }
    else if (op < 8) { const who = rnd(3) ? 1 << rnd(3) : 0, m = M.get(key); let gone = false; if (m) { if (who) m.w &= ~who; if (!who || !m.w) { M.delete(key); gone = true; } } if (!!Q.cut(key, who) !== gone) bad = 'cut answered wrongly'; }
    else { const m = first(), j = Q.take(); if (m) M.delete(m.key); if ((j && j.key) !== (m && m.key)) bad = `take gave ${j && j.key} (due ${j && j.due}), the job due first is ${m && m.key} (due ${m && m.due})`; }
    if (Q.size !== M.size) bad = `size ${Q.size}, the model holds ${M.size}`;
    steps++;
  }
  ok(!bad, () => `the queue left its model after ${steps} steps: ${bad}`);
  for (let i = 0; i < Q.h.length && !bad; i++) if (Q.h[i].i !== i || Q.by.get(Q.h[i].key) !== Q.h[i]) bad = 'a job does not know its place';
  ok(!bad, 'the heap keeps the place of every job');
  let last = -1e9, sorted = true; while (Q.size) { const j = Q.take(); if (j.due < last) sorted = false; last = j.due; } ok(sorted, 'emptying the queue gives the deadlines in rising order');
  // one job per key, the earlier deadline, both askers
  const A = new JobQ(); A.put(7, 5, 'a', JOB_WHO.plan); const j = A.put(7, 3, undefined, JOB_WHO.near);
  ok(A.size === 1 && j.due === 3 && j.d === 'a' && j.w === (JOB_WHO.plan | JOB_WHO.near) && A.st.hit === 1, 'a job asked twice is one job, due at the earlier time, held by both');
  ok(A.cut(7, JOB_WHO.plan) === null && A.size === 1, 'one asker of two gives the ticket back: the job stays');
  ok(A.cut(7, JOB_WHO.near) === j && A.size === 0 && A.st.cut === 1, 'the last asker gives the ticket back: the job is cancelled');
  for (const [k, l, a, b] of [[1, 0, 0, 0], [2, 0, -32768, 32767], [3, 15, 32767, -32768], [4, 7, -1, 1], [7, 3, 12345, -23456]]) { const key = Jobs.key(k, l, a, b); ok(Number.isSafeInteger(key) && Jobs.kind(key) === k && Jobs.lv(key) === l && Jobs.x(key) === a && Jobs.z(key) === b, `the key of kind ${k} level ${l} at ${a},${b} unpacks to ${[Jobs.kind(key), Jobs.lv(key), Jobs.x(key), Jobs.z(key)]}`); }
  ok(new Set([Jobs.key(1, 0, 3, 4), Jobs.key(2, 0, 3, 4), Jobs.key(1, 1, 3, 4), Jobs.key(1, 0, 4, 3)]).size === 4, 'keys of different jobs differ');
}

// ---- 2. the budget ----
{
  let T = 0; const clock = () => T, Q = new JobQ(), made = [];
  for (let i = 0; i < 10; i++) Q.put(i, i);
  let n = Q.run(0, j => { made.push(j.key); T += 3; }, clock);
  ok(n === 1 && made.length === 1, `a call with no time left made ${n} jobs (want 1: the queue always moves)`);
  n = Q.run(7, j => { made.push(j.key); T += 3; }, clock);
  { // jobs that are due now may take a bounded time over the budget; a job due later may not
    let T = 0; const clock = () => T, U = new JobQ(), made = []; for (let i = 0; i < 10; i++) U.put(i, i < 6 ? 100 + i * .01 : 200 + i);   // six due now (t = 100, soon .5), four due later
    let n = U.run(3, j => { made.push(j.key); T += 3; }, clock, 100, 9, .5);
    ok(n === 4 && made.join() === '0,1,2,3', `a budget of 3 ms and 9 ms over for jobs due now made ${n} jobs of 3 ms (want 4: one in the budget, three over it)`);
    T = 0; made.length = 0; n = U.run(3, j => { made.push(j.key); T += 3; }, clock, 100, 30, .5);
    ok(n === 2 && made.join() === '4,5', `with time over left and the next job due later, ${n} jobs were made (want the 2 due now: the time over is not for work that can wait)`);
    T = 0; n = U.run(3, j => { T += 3; }, clock, 100);
    ok(n === 1, `without time over a call made ${n} jobs (want 1)`);
  }
  ok(n === 3 && made.join() === '0,1,2,3', `7 ms of jobs of 3 ms: ${n} made, in the order ${made} (want 3 more, 0 to 3)`);
  // a job that waits for another: put aside for this call, back with the time it gave
  const B = new JobQ(), log = []; B.put(1, 0); B.put(2, 1); B.put(3, 2); let wait = true;
  n = B.run(100, j => { log.push(j.key); if (j.key === 1 && wait) return 5; }, clock);
  ok(n === 2 && log.join() === '1,2,3' && B.size === 1 && B.get(1).due === 5, `a job that waits was tried once (${log}), did not stop the two behind it (${n} made) and is due again at ${B.get(1) && B.get(1).due}`);
  wait = false; n = B.run(100, j => { log.push(j.key); }, clock); ok(n === 1 && !B.size, 'the job that waited is made on a later call');
  { // a job that waits is counted once, when it is made: neither as made nor as late while it waits
    const C = new JobQ(); let w = 3; C.put(1, 2, null, 1, 1);
    for (let i = 0; i < 4; i++) C.run(1, () => w-- > 0 ? 0 : undefined, clock, 6);
    ok(C.st.run === 1 && C.st.late === 1 && C.st.wait === 5, 'a job that waited three calls is counted made and late once (' + C.st.run + ', ' + C.st.late + ', ' + C.st.wait + ')');
  }
  const E = new JobQ(); for (let i = 0; i < 400; i++) E.put(i, i); let tries = 0; n = E.run(1e9, () => { tries++; return 1e6; }, clock);
  ok(n === 0 && tries < 400 && E.size === 400, `a queue where everything waits is left after ${tries} tries with all ${E.size} jobs in it`);
  // no starving: a job due late, asked at time 0, against urgent jobs that keep coming (each due .5 s after it is asked)
  const S = new JobQ(); let t = 0, at = -1; S.put(1e6, 3);
  for (let f = 0; f < 600 && at < 0; f++) { t = f / 60; for (let i = 0; i < 3; i++) S.put(f * 10 + i, t + .5); for (let i = 0; i < 2 && S.size; i++) if (S.take(t).key === 1e6) at = t; }
  ok(at >= 2.5 && at <= 4, `a job due at 3 s was made at ${at.toFixed(2)} s while urgent jobs kept coming faster than they were made (want it in its turn, by 4 s: the urgent jobs due before it go first, those due after it do not)`);
}

// ---- 3. a worker's queue through its messages ----
const spec = { seed: 20261203, site: 'forest' }, w0 = land(W, spec), L0 = w0.L, m0 = L0.meta, sp0 = m0.spawn;
const landMsg = id => structuredClone({ t: 'land', id, seed: L0.seed, opt: L0.opt, pal: L0.pal.slice(1), sx: L0.lot.sx, sz: L0.lot.sz, meta: { ox: m0.ox, oz: m0.oz, nf: m0.nf, box: m0.box, trees: m0.trees, flora: m0.flora || null, outs: m0.outs || null, spawn: { x: sp0.x, y: sp0.y - L0.ly, z: sp0.z, yaw: sp0.yaw } } });
{
  const K = await game(); K.post(landMsg(1)); K.pump(); K.out.length = 0;
  const gen = (j, cx, p) => K.post({ t: 'gen', id: 1, j, cx, cz: 30, T: 0, p });
  gen(11, 20, 1); gen(12, 21, 2); gen(13, 22, 3); gen(14, 23, 4);
  K.post({ t: 'x', j: [12, 14, 99] });
  ok(K.out.length === 1 && K.out[0].x && K.out[0].x.join() === '12,14', () => `cancelling jobs 12, 14 and one that is not there was answered ${JSON.stringify(K.out.map(r => r.x || r.j))} (want the two that waited)`);
  K.out.length = 0; const got = K.pump().filter(r => r.gen).map(r => r.j);
  ok(got.join() === '11,13', () => `after the cancel the worker made columns ${got} (want 11, 13: a cancelled job is never made)`);
  K.out.length = 0; K.post({ t: 'x', j: [11] }); ok(K.out.length === 0, 'the cancel of a job made already is answered with nothing (its answer went out as ever)');
  // a new deadline changes the order
  gen(21, 30, 1); gen(22, 31, 2); gen(23, 32, 3); K.post({ t: 'p', a: [23, .1, 21, 9] });
  K.out.length = 0; const o2 = K.pump().filter(r => r.gen).map(r => r.j);
  ok(o2.join() === '23,22,21', () => `with job 23 aimed first and job 21 last the worker made ${o2} (want 23, 22, 21)`);
  // settlements first, as ever; equals in the order they came
  gen(31, 40, 1); K.post({ t: 'st', id: 1, j: 32, cells: [[40, 40]] }); gen(33, 41, 1); K.post({ t: 'st', id: 1, j: 34, cells: [[41, 40]] });
  K.out.length = 0; const o3 = K.pump().map(r => r.j);
  ok(o3.indexOf(32) < o3.indexOf(34) && o3.indexOf(34) < o3.indexOf(31), () => `settlement jobs 32, 34 and columns 31, 33 were answered in the order ${o3} (want the settlements first, in their order)`);
}

// ---- 4. the page's side: hands, cancel, deadlines ----
{
  const P = W.LodPool, keep = { ws: P.ws, ok: P.ok }, mk = () => { const w = { busy: 0, gb: 0, lb: 0, ll: 0, sent: [] }; w.postMessage = m => w.sent.push(m); return w; };
  const Lp = { pid: 7, gpend: new Map(), gneed: new Set(), lpend: new Map(), rayK: () => 0, genFeed() { this.fed = (this.fed | 0) + 1; }, lodFeed() {} };
  P.ws = [mk(), mk()]; P.ok = true;
  try {
    let n = 0; while (n < 100 && P.gen(Lp, n, 0, 3)) n++;
    ok(n === 2 * W.GENW.per, `${n} columns went out to 2 workers (want ${2 * W.GENW.per})`);
    let u = 0; while (u < 100 && P.gen(Lp, 200 + u, 0, .1, true)) u++;
    ok(u === 2 * W.GENW.urg && W.GENW.urg > 0, `with every hand full, ${u} urgent columns still went out (want ${2 * W.GENW.urg}: a column under the player never waits in the page)`);
    const k0 = ckey(0, 0), j0 = Lp.gpend.get(k0), J = P.jobs.get(j0), wk = J.w, gb = wk.gb; Lp.gneed.add(k0);
    ok(P.cut(j0) === true && P.cut(j0) === false, 'a job is cancelled once');
    ok(!wk.sent.some(m => m.t === 'x'), 'the cancels of a frame wait for flush'); P.flush();
    const xm = wk.sent.filter(m => m.t === 'x'); ok(xm.length === 1 && xm[0].j.join() === String(j0), 'flush sends the cancel to the worker that holds the job');
    ok(Lp.gpend.has(k0) && wk.gb === gb, 'until the worker answers, the column is still on its way and the hand is taken (the worker may have made it already)');
    P.done(wk, { x: [j0] });
    ok(!Lp.gpend.has(k0) && !Lp.gneed.has(k0) && wk.gb === gb - 1 && !P.jobs.has(j0) && Lp.fed === 1, 'the worker dropped it: the land forgets the column, the hand is free and goes out again at once');
    // a deadline is sent only when it moved for real
    const j1 = Lp.gpend.get(ckey(1, 0)); for (const w of P.ws) w.sent.length = 0;
    ok(P.aim(j1, 3.2) === false && P.aim(j1, 1) === true && P.aim(j1, 1.05) === false, 'a deadline that moved by a hair is not sent, one that moved by two thirds is'); P.flush();
    const pm = P.ws.flatMap(w => w.sent).filter(m => m.t === 'p'); ok(pm.length === 1 && pm[0].a.join() === j1 + ',1', () => `the new deadline went out as ${JSON.stringify(pm)}`);
    // a far tile: the cancel frees its hand (and the hand for late tiles)
    for (const w of P.ws) w.sent.length = 0;
    Lp.lodDue = () => W.LODW.late; ok(P.send(Lp, [1, 5, 5], 777) === 1, 'a late far tile went out'); const jt = Lp.lpend.get(777), wt = P.jobs.get(jt).w;
    P.cut(jt); P.flush(); P.done(wt, { x: [jt] }); ok(!Lp.lpend.has(777) && wt.lb === 0 && wt.ll === 0, 'a cancelled far tile leaves the land\'s list and frees both of its hands');
    // a land is dropped with jobs on their way (the preview of the start screen, at every start): their hands are free at once, and
    // the answers that still come free nothing a second time
    const Ld = { pid: 9, T: {}, gmaps: new Map(), lready: [], gwait: new Set(), lbad: new Set(), lloc: [], gpend: new Map(), gneed: new Set(), lpend: new Map(), rayK: () => 0, genFeed() {}, lodFeed() {}, lodDue: () => 0 };
    for (const w of P.ws) { w.busy = w.gb = w.lb = w.ll = 0; }
    const gs = []; for (let i = 0; i < 4; i++) { P.gen(Ld, 500 + i, 0, 3); gs.push(Ld.gpend.get(ckey(500 + i, 0))); }
    const ts = []; for (let i = 0; i < 3; i++) { P.send(Ld, [1, 40 + i, 5], 900 + i); ts.push(Ld.lpend.get(900 + i)); }
    const held = gs.concat(ts).map(j => [j, P.jobs.get(j).w]);
    ok(P.ws.reduce((n, w) => n + w.gb + w.lb, 0) === 7, 'four columns and three far tiles of a land are on their way');
    P.drop(Ld);
    ok(P.ws.every(w => w.busy === 0 && w.gb === 0 && w.lb === 0), 'the land is dropped: every hand is free');
    for (const [j, w] of held) P.done(w, gs.includes(j) ? { j, gen: 1, at: 0, add: null } : { j, k: 1, tx: 0, tz: 0, d: null });
    ok(P.ws.every(w => w.busy === 0 && w.gb === 0 && w.lb === 0 && w.ll === 0), () => `the answers that still come free no hand a second time (${P.ws.map(w => [w.busy, w.gb, w.lb, w.ll].join('/')).join(' ')})`);
  } finally { for (const [j, J] of [...P.jobs]) if (J.L === Lp) P.jobs.delete(j); P.ws = keep.ws; P.ok = keep.ok; }
}

// ---- 5. the land's own queue ----
{
  const w = land(W, { seed: 20261203, site: 'forest' }), L = w.L, X = 4000, Z = 3000;   // far from the home lot
  const order = [], gens = []; let inMesh = 0, genInMesh = 0;
  const mc = L.meshChunk, gn = L.gen;
  L.meshChunk = function (col, cy) { inMesh++; try { order.push([col.cx, col.cz, Math.hypot(col.cx * 16 + 8 - this.px, col.cz * 16 + 8 - this.pz)]); return mc.call(this, col, cy); } finally { inMesh--; } };
  L.gen = function (cx, cz) { if (inMesh) genInMesh++; gens.push([cx, cz]); return gn.call(this, cx, cz); };
  const frames = (n, x, z, ms) => { for (let i = 0; i < n; i++) L.update(x, 60, z, ms, 1, 0); };
  frames(3, X, Z, 1);
  ok(L.jq.size > 0 && L.jq.size <= 400 && L.jq.h.some(j => Jobs.kind(j.key) === JOB.here), `the first frames of a new place without workers asked ${L.jq.size} jobs of the land's queue (columns of this thread's own: those due soon, and a few of the rest ahead)`);
  ok(gens.length >= 1 && gens.length <= 12 && L.jq.size > gens.length, `the first three frames made ${gens.length} columns in 1 ms of budget each and 3 ms over for those due now, ${L.jq.size} jobs wait (want a few a frame: the rest wait as jobs)`);
  // an edit goes before every loading column
  let done = null; for (let f = 0; f < 600 && !done; f++) { frames(1, X, Z, 2); if (L.dirty.size > 24) for (const c of L.cols.values()) if (c.ready) { done = c; break; } }
  if (ok(!!done, `a column got ready while ${L.dirty.size} chunks still wait`)) {
    order.length = 0; L.dirty.add(done.key * 32 + 3); L.remesh(.001);
    ok(order.length >= 1 && order[0][0] === done.cx && order[0][1] === done.cz, () => `with ${L.dirty.size} chunks waiting, the chunk meshed next after an edit of column ${done.cx},${done.cz} was of column ${order[0] && order[0].slice(0, 2)}`);
  }
  order.length = 0; { const o = L.meshChunk; let seen = 0; for (let f = 0; f < 1500 && seen < 60; f++) { frames(1, X, Z, 2); seen = new Set(order.map(e => e[0] + ',' + e[1])).size; } }
  ok(genInMesh === 0, `${genInMesh} columns were made by the mesher (want none: a missing neighbour is asked for and the column waits)`);
  // nearest first: the first columns meshed are the ones round the player
  const cols = []; { const seen = new Set(); for (const [cx, cz, d] of order) { const k = cx + ',' + cz; if (!seen.has(k)) { seen.add(k); cols.push(d); } } }
  const q = Math.max(4, cols.length >> 2), mean = a => a.reduce((x, y) => x + y, 0) / a.length, near = mean(cols.slice(0, q)), far = mean(cols.slice(-q));
  ok(cols.length >= 40 && near < far * .75, `${cols.length} columns meshed: the first quarter ${near.toFixed(0)} cells from the player on average, the last ${far.toFixed(0)} (want the nearest first)`);
  // a jump to another place while work waits: the jobs of the old place are cancelled, nothing of it is made any more
  ok(L.jq.size > 0, `work still waits before the jump (${L.jq.size} jobs)`);
  const X2 = X + 9000; gens.length = 0; order.length = 0; const cut0 = L.jq.st.cut; frames(60, X2, Z, 2);
  const old = gens.filter(g => Math.abs(g[0] * 16 - X) < 600).length, oldM = order.filter(o => Math.abs(o[0] * 16 - X) < 600).length;
  ok(L.jq.st.cut > cut0, 'the jump cancelled jobs of the land\'s queue');
  ok(old === 0 && oldM === 0, `after a jump 9000 cells away ${old} columns and ${oldM} chunks of the place left behind were still made (want none)`);
  ok(gens.length > 0 && gens.every(g => Math.abs(g[0] * 16 - X2) < 600), `the ${gens.length} columns made after the jump are all at the new place`);
  // (the plan of a settlement is a job by the cell of its settlement, 1600 cells, not by a column: it is of the new place when the
  // player can come to its settlement soon; one that was begun is brought to its end wherever it is)
  ok(L.jq.h.every(j => Jobs.kind(j.key) === JOB.town ? !!j.d.pj || Math.hypot(j.d.x - X2, j.d.z - Z) < j.d.R + 2400 : Math.abs(Jobs.x(j.key) * 16 - X2) < 700), 'every job left in the queue is of the new place');
  // many chunks wait to be meshed: the columns the player is about to stand on are asked all the same (up to build 548 the plan
  // stopped at 400 waiting chunks, and at speed with one worker the land under the player was not asked for)
  { const X3 = X2 + 9000, tx = Math.floor(X3 / 64), tz = Math.floor(Z / 64); Object.defineProperty(L.dirty, 'size', { get() { return 1000; }, configurable: true });
    frames(2, X3, Z, 2); delete L.dirty.size;
    let asked = 0; for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) if (L.cols.has(ckey(tx * 4 + i, tz * 4 + k)) || L.jq.has(Jobs.key(JOB.here, 0, tx * 4 + i, tz * 4 + k))) asked++;
    ok(asked === 16, `with 1000 chunks waiting, ${asked} of the 16 columns of the player's tile were asked for or made in two frames`);
    // a column that is there and not yet to be drawn (made for a neighbour, or made anew after a blast took its mesh) is taken up by
    // the plan with the backlog standing too: tools/boom.test.mjs found the home column not ready in 3 runs of 4 on build 548
    { const X4 = X3 + 9000, cx = Math.floor(X4 / 16), cz = Math.floor(Z / 16); const col = L.own(cx, cz);
      Object.defineProperty(L.dirty, 'size', { get() { return 1000; }, configurable: true }); frames(2, X4, Z, 2); delete L.dirty.size;
      ok(col.ready || col.todo > 0, `with 1000 chunks waiting, the column under the player that was there already is ${col.ready ? 'ready' : col.todo ? 'to be drawn' : 'left out of the plan'}`); }
    // no exact voxels are wanted (high over the land, the big map far out): the jobs wait, no column is made
    ok(L.jq.size > 0, 'jobs wait at the new place'); L.noGen = true; gens.length = 0; order.length = 0; frames(30, X3, Z, 2);
    ok(gens.length === 0, `${gens.length} columns were made while no exact voxels are wanted (want none)`);
    L.noGen = false; frames(30, X3, Z, 2); ok(gens.length > 0, 'and they are made again when exact voxels are wanted');
  }
}
process.exit(R.done() ? 0 : 1);
