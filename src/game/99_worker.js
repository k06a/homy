// ---------- Worker thread request queue and dispatcher (LodPool, 32_land.js) ----------
// Runs only inside Web Workers (`IN_WORKER`); answers column ('gen'), far-tile ('lod'), settlement ('st'),
// road-height ('rdh'), farm-folk ('ffk'), seed-fact ('fact'), lava, ship, fall and memory requests.
if (IN_WORKER) {
  globalThis.G = { LodPool, Mem };   // what a test reaches in a worker, as window.G on the page (tools/poolwatch.test.mjs)
  const one = m => {
    let r; try { r = LodPool.serve(m); } catch (err) { r = { j: m.j, q: m.t, err: String(err && err.stack || err) }; }
    if (r) postMessage(r, r.tr ? r.tr : r.d ? ([r.d.buf, r.d.sbuf, r.d.gbuf].filter(Boolean)) : []);
  };
  const Q = new JobQ(), ch = new MessageChannel(); let on = false, seq = 0;
  const kick = () => { if (Q.size && !on) { on = true; ch.port2.postMessage(0); } };
  ch.port1.onmessage = () => { on = false; const j = Q.take(); if (!j) return; one(j.d); kick(); };
  globalThis.onmessage = e => {
    const m = e.data;
    if (m.t === 'x') { const g = []; for (const j of m.j) if (Q.cut(j)) g.push(j); if (g.length) postMessage({ x: g }); return; }
    if (m.t === 'p') { const t = now() / 1000, a = m.a; for (let i = 0; i < a.length; i += 2) Q.aim(a[i], t + a[i + 1]); return; }
    if (m.t !== 'gen' && m.t !== 'lod' && m.t !== 'st' && m.t !== 'rdh' && m.t !== 'ffk' && m.t !== 'fact') return one(m);
    const pri = m.t === 'st' ? now() / 1000 + (m.p != null ? +m.p : -5) : now() / 1000 + (m.p != null ? +m.p || 0 : LODW.due);
    Q.put(m.j, pri, m); kick();
  };
}
