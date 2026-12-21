// ---------- Worker thread request queue and dispatcher (LodPool, 32_land.js) ----------
// Runs only inside Web Workers (`IN_WORKER`); answers column ('gen'), far-tile ('lod'), settlement ('st'),
// road-height ('rdh'), farm-folk ('ffk'), seed-fact ('fact'), town-plan ('plan'), lava, ship, fall and memory requests.
if (IN_WORKER) {
  globalThis.G = { LodPool, Mem };   // what a test reaches in a worker, as window.G on the page (tools/poolwatch.test.mjs)
  const one = m => {
    let r; try { r = LodPool.serve(m); } catch (err) { r = { j: m.j, q: m.t, err: String(err && err.stack || err) }; }
    if (!r) return;
    try { postMessage(r, r.tr ? r.tr : r.d ? ([r.d.buf, r.d.sbuf, r.d.gbuf].filter(Boolean)) : []); }
    catch (err) { postMessage({ j: m.j, q: m.t, err: String(err && err.stack || err) }); }   // (an answer that cannot cross is an answer too: the asker must not wait for ever)
  };
  // two queues, each due first, and the thread's time divided between them (Shares, 29_jobs.js): the far tiles ('lod') never hold the
  // columns, the plans and the facts back for more than their share
  const Q = new JobQ(), F = new JobQ(), SH = new Shares(LODW.share, LODW.owe), ch = new MessageChannel(); let on = false, seq = 0;
  const kick = () => { if ((Q.size || F.size) && !on) { on = true; ch.port2.postMessage(0); } };
  ch.port1.onmessage = () => { on = false; const far = SH.pick(Q.size, F.size); if (far < 0) return; const j = (far ? F : Q).take(), t0 = now(); if (j) { one(j.d); SH.done(far, now() - t0); } kick(); };
  globalThis.onmessage = e => {
    const m = e.data;
    if (m.t === 'x') { const g = []; for (const j of m.j) if (Q.cut(j) || F.cut(j)) g.push(j); if (g.length) postMessage({ x: g }); return; }
    if (m.t === 'p') { const t = now() / 1000, a = m.a; for (let i = 0; i < a.length; i += 2) { if (!Q.aim(a[i], t + a[i + 1])) F.aim(a[i], t + a[i + 1]); } return; }
    if (m.t !== 'gen' && m.t !== 'lod' && m.t !== 'st' && m.t !== 'rdh' && m.t !== 'ffk' && m.t !== 'fact' && m.t !== 'plan') return one(m);
    const pri = m.t === 'st' ? now() / 1000 + (m.p != null ? +m.p : -5) : now() / 1000 + (m.p != null ? +m.p || 0 : LODW.due);
    (m.t === 'lod' ? F : Q).put(m.j, pri, m); kick();
  };
}
