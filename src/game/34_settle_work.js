// ---------- the plan of a town comes to the page from a worker ----------
// Extends Settle (34_settle.js, 34_settle_plan.js) with the hand-over of a whole plan between threads: the page asks
// (Settle.ask, from Settle.step), a worker plans in the page's ids (Settle.pageLand, Settle.wplan), the page takes the
// answer (Settle.pgot). The job travels through LodPool (plan, serve1 't: plan', 32_land.js).
const SettleWork = {
  // NOTHING IS BUILT ON THE MAIN THREAD.
  // A plan is half a second to three of work, and the page needs it as an object (streets, lots, volumes: every system of a town
  // reads it), so it was the page that made it, in steps of a frame's spare time. A worker makes it whole instead and sends it: a plan
  // is plain data but for three things, and each has its answer here.
  //   · It holds block ids, and an id is the place of a colour in the palette of the land that asked for it: the page's palette and a
  //     worker's grow apart. So the worker plans on a land that answers in the PAGE's ids (pageLand: the page's palette comes with the
  //     job). A colour the page has not met gets the next free id, in the order the plan meets them, and the list goes back with
  //     the plan: the page gives them the same ids if its palette stood still meanwhile (pgot). If it grew, the plan is let go and
  //     asked again: every colour has its id then, so the second answer always fits.
  //   · What the making marks in the land's tables (which ids are trees, which are made ground: treeId, madeId) is noted in the
  //     order it happened and done again on the page's land.
  //   · What cannot cross (the land, the settlement, the function of the districts, the frames of the dwellings, lazy caches) is taken off and put back.
  // The worker's own plan of that town, whole or half made, is set aside for the job and put back after it. The page still makes a
  // plan itself where nobody can wait (Settle.plan) or no worker lives; a worker that fails hands the town back to the page's steps.
  // (Web Workers: structured clone of typed arrays and Maps, web.dev "Use web workers to run JavaScript off the browser's main thread".)
  // page: the answer of a worker to the job j
  pgot(m) {
    const q = this.wq.get(m.j); if (!q) return; this.wq.delete(m.j);
    const s = q.s, L = q.L; q.j = 0;
    if (s.pq !== q) return;
    if (s.plan || q.pid !== L.pid) { s.pq = null; return; }   // (made meanwhile by who could not wait, or the land left the workers)
    if (m.err || !m.P) { q.bad = 1; return; }
    let ok = true;
    for (let i = 0; i < m.need.length; i++) if (L.bid(m.need[i][0], m.need[i][1]) !== m.n0 + i) ok = false;
    if (!ok) { this.again = (this.again | 0) + 1; return; }   // (the palette grew while the worker planned: the next step asks again)
    const j = s.pj;
    if (j) { if (j.run) return; if (j.pk) this.unpark(j); if (this.pj === j) this.pj = null; s.pj = null; }   // (the page's own half-made plan)
    const o = m.ops; for (let i = 0; i < o.length; i += 2) { if (o[i + 1]) L.nat[o[i]] = o[i + 1]; else madeId(L, o[i]); }
    const P = m.P; P.L = L; P.s = s;
    if (P.zones && P.urb) P.zoneAt = Urban.zoneFn(P);
    if (typeof Dwell !== 'undefined') for (const b of P.bld) Dwell.wake(b.dw);
    if (P._hnav) P._hnav.byFn = Urban.bypass;
    if (P.sqp && s.wv && s.wv.sq) P.sqp = s.wv.sq;
    s.plan = P; s.pq = null; this.came = (this.came | 0) + 1; this.kept(s);
  },
  // worker: the land the plan of the page is made on: the terrain of the worker's land L, the ids of the page's palette pal
  pageLand(L, pal) {
    const key = new Map(), need = [], ops = [], n0 = pal.length + 1, vp = [null];
    for (let i = 0; i < pal.length; i++) { key.set(pal[i][0] + pal[i][1], i + 1); vp.push(pal[i]); }
    const bid = (mat, hex) => { const k = mat + hex; let id = key.get(k); if (!id) { id = vp.length; key.set(k, id); vp.push([mat, hex]); need.push([mat, hex]); } return id; };
    const idOf = v => typeof v === 'number' ? bid(L.pal[v][0], L.pal[v][1]) : Array.isArray(v) ? v.map(idOf) : v, B = {};
    for (const k in L.B) B[k] = idOf(L.B[k]);
    return {
      _standin: 1, T: L.T, inf: L.inf, opt: L.opt, seed: L.seed, pal: vp, bid, B, need, ops, n0, clash: 0,
      nat: new Proxy({}, { get: () => 0, set: (t, k, v) => { ops.push(+k, v); return true; } }),
      made: new Proxy({}, { get: () => 0, set: (t, k) => { ops.push(+k, 0); return true; } }),
      sleaf(t) { return Land.prototype.sleaf.call(this, t); },
    };
  },
  // worker: the plan of the settlement of the cell (m.gx, m.gz) for the page → the answer (LodPool.serve1 't: plan')
  wplan(L, m) {
    const a = { j: m.j, plan: 1, P: null, need: null, ops: null, n0: 0 };
    const c = this.cell(L.T, m.gx, m.gz), s = c && c.s; if (!s) return a;
    const U = this.pj; if (U && U.run) return a;
    const V = this.pageLand(L, m.pal), own = { plan: s.plan, pj: s.pj, at: this.lru.indexOf(s) };
    if (own.at >= 0) this.lru.splice(own.at, 1);
    if (U && U.s === s) this.pj = null;
    s.plan = null; s.pj = null;
    let P = null;
    try {
      P = this.plan(V, s);
      // what the page works out of a plan at its first look goes with it, so the page does not build that either: the net of the
      // cars, the sewers under the streets, the census and the net of the walkers (made while the plan is the settlement's own, as
      // on the page: Under.own asks). They hold the buildings of the plan, so they cross in the same message; the few functions in
      // them are worked out again from what they keep (Dwell.wake, Settle.pgot)
      if (P && typeof Folk !== 'undefined' && typeof Under !== 'undefined') {
        Urban.net(P); Under.lay(P); Folk.pop(P, s); Folk.nav(P);
        for (const b of P.bld) Dwell.sleep(b.dw);
        if (P._hnav) delete P._hnav.byFn;
      }
    }
    finally {
      const i = this.lru.lastIndexOf(s); if (i >= 0) this.lru.splice(i, 1);
      if (s.pj && this.pj === s.pj) this.pj = null;
      s.plan = own.plan; s.pj = own.pj;
      if (own.at >= 0) this.lru.splice(Math.min(own.at, this.lru.length), 0, s);
      if (U && U.s === s && !this.pj) this.pj = U;
    }
    if (!P) return a;
    P.L = null; P.s = null; delete P.zoneAt; delete P._pk; if (P.urb) delete P.urb.R;
    a.P = P; a.need = V.need; a.ops = V.ops; a.n0 = V.n0;
    return a;
  },
};
Object.assign(Settle, SettleWork);
