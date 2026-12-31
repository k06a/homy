// ---------- the pool of workers: who makes what the page asks for (far tiles, columns, plans, facts), their memory and their faults ----------
// LodPool is the page's side of the workers (99_worker.js is theirs). Its numbers (WK_CAP, POOLW, WK_MB) stand in 32_land.js.

const LodPool = {
  ws: null, ok: false, seq: 0, nid: 0, jobs: new Map(), ms: 0, cnt: 0, reT: 0, back: 0, upT: 0, downs: 0, made: 0,
  count(hc, mb) { return Math.min(clamp(hc >> 1, 2, 6), Math.floor(mb / 3 / WK_MB)); },
  init() {
    this.ws = [];
    if (IN_WORKER || !SELF_SRC || typeof Worker === 'undefined' || store.get('nowork', 0)) return;
    try {
      const n = this.count(navigator.hardwareConcurrency || 4, Mem.budget); if (n < 1) return;
      const url = URL.createObjectURL(new Blob([wkSrc(SELF_SRC)], { type: 'text/javascript' }));
      for (let i = 0; i < n; i++) {
        const w = new Worker(url); w.busy = 0; w.gb = 0; w.lb = 0; w.ll = 0;
        w.onmessage = e => this.done(w, e.data);
        w.onerror = e => {
          if (e && e.preventDefault) e.preventDefault();
          const msg = (e && e.message || 'error') + (e && e.lineno ? ' @' + e.lineno : '');
          Log.add('worker', 'far tiles: ' + msg);
          Guard.fail('worker:far tiles', new Error(msg));
          this.fail();
        };
        this.ws.push(w);
      }
      this.ok = true; this.upT = now();
    } catch (e) { Log.add('worker', 'far tiles: ' + Log.str(e)); this.fail(); }
  },
  fail() {
    this.ok = false; if (!IN_WORKER) Crash.jobs.clear();
    for (const w of this.ws || []) try { w.terminate(); } catch (e) {}
    this.ws = []; this.jobs.clear();
    if (IN_WORKER) return;
    for (const L of Mem.lands()) if (L.pid) this.forget(L);
    Facts.ask.clear(); Facts.n = {}; Mem.wk = 0;
    const t = now();
    this.back = this.upT && t - this.upT > POOLW.calm * 1000 ? POOLW.t0 : Math.min(POOLW.max, this.back ? this.back * 2 : POOLW.t0);
    this.reT = t + this.back * 1000; this.downs++;
    Log.add('worker', `far tiles: the workers are down, started again in ${this.back} s`);
  },
  nap() {
    if (IN_WORKER || !this.ok || !this.ws.length || this.jobsHeld()) return false;
    this.ok = false; for (const w of this.ws) try { w.terminate(); } catch (e) {}
    this.ws = []; this.jobs.clear();
    for (const L of Mem.lands()) if (L.pid) this.forget(L);
    Facts.ask.clear(); Facts.n = {}; Mem.wk = Mem.wover = 0; this.reT = now(); this.naps = (this.naps || 0) + 1;
    Log.add('mem', 'the workers rest while the page is hidden'); return true;
  },
  forget(L) {
    StShare.end(L); FarShare.end(L); RdShare.end(L); MemoShare.end(L); L.pid = 0; L._bpend = null;
    L.lpend.clear(); L.gpend.clear(); L.gneed.clear(); L.gmaps.clear(); L.lready.length = 0;
  },
  bad(w, m) {
    console.warn('far tile worker: ' + m.err);
    Guard.fail('worker:far tiles', Object.assign(new Error(String(m.err).split('\n')[0]), { stack: String(m.err) }));
    const q = m.q, J = this.jobs.get(m.j);
    if (q === 'land') { this.fail(); return; }
    if (q === 'mem') { w.memQ = 0; return; }
    if (q === 'gen') { if (J) this.done(w, { j: m.j, gen: 1, bad: 'failed: ' + m.err, at: 0, add: null, told: 1 }); return; }
    if (q === 'lod') {
      if (!J) return; w.busy--; w.lb--; this.jobs.delete(m.j); if (J.late) w.ll--;
      if (J.L.lpend.get(J.id) === m.j) { J.L.lpend.delete(J.id); J.L.lbad.add(J.id); J.L.lloc.push([J.k, J.tx, J.tz]); J.L.lodFeed(); }
      return;
    }
    if (q === 'st') { this.jobs.delete(m.j); return; }
    if (q === 'fall') { if (Crash.jobs.delete(m.j)) w.busy--; return; }
    if (q === 'plan') { w.busy = Math.max(0, w.busy - 1); Settle.pgot({ j: m.j, err: m.err }); return; }
    if (q === 'ship' || q === 'fact' || q === 'rdh' || q === 'ffk') w.busy = Math.max(0, w.busy - 1);
  },
  // what a worker is told of a land to make it too (use → serve1 't: land'): the seed and the options, what the making of the
  // page's terrain worked out (Terr.pre), what the page has made of the world so far
  hello(L, gs) {
    const m = L.meta, sp = m.spawn, T0 = L.T;
    const tPre = T0 ? T0.pre() : null;
    // NOTHING IS BUILT ON THE MAIN THREAD: the home lot goes to the workers too (its blocks as runs, a hundredth of their size, and
    // its palette), so the columns of the lot are made there like every other column (Land.genOk). A lot that is a hole has no blocks.
    const lr = L.lot.blk && !L.opt.hole && typeof rle16 === 'function' ? L.lotRle || (L.lotRle = rle16(L.lot.blk)) : null;
    L.lotOut = !!lr;
    return {
      t: 'land', lr, lp: lr ? L.lot.pal : null, sy: L.lot.sy, mb: Mem.budget, st: StShare.all(L.T), fr: FarShare.all(L.T), rd: RdShare.all(L.T), mm: MemoShare.all(L.T), gs: gs && gs.length ? gs : null, id: L.pid = ++this.nid,
      seed: L.seed, opt: tPre ? Object.assign({}, L.opt, { tPre }) : L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz,
      meta: {
        ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees,
        flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw },
      },
    };
  },
  use(L) {
    if (!this.ws) this.init();
    else if (!this.ok && this.reT && now() >= this.reT && !(document.hidden && !Bg.want())) {
      this.reT = 0; this.init();
      if (this.ok) Log.add('worker', 'far tiles: ' + this.ws.length + ' workers started again');
    }
    if (!this.ok || !L.inf) return false;
    if (!L.pid) {
      const m = L.meta, sp = m.spawn;
      const gsInit = [];
      if (typeof GenStore !== 'undefined' && GenStore.on && GenStore.map.size) {
        for (const [gk, rec] of GenStore.map) if (rec && rec.buf && GEN_DISK_LV[rec.lv]) {
          gsInit.push([gk, rec.buf, rec.lv, rec.x, rec.z]);
        }
      }
      try {   // (a land that cannot be told is a pool that is down: thrown on, it would stop every frame before the world's step)
        const msg = this.hello(L, gsInit);
        L.wpal = L.pal.length;
        FarCache.begin(msg);
        msg.fc = FarCache.on ? 1 : 0;
        StShare.begin(L); FarShare.begin(L); RdShare.begin(L); MemoShare.begin(L);
        for (const w of this.ws) {
          if (gsInit.length) {
            const sent = w._genSent || (w._genSent = new Set());
            for (const g of gsInit) sent.add(g[0]);
          }
          w.postMessage(msg);
        }
      } catch (e) { Guard.fail('worker:land', e); this.fail(); return false; }
    }
    return true;
  },
  land(id) { for (const L of Mem.lands()) if (L.pid === id) return L; return null; },
  drop(L) {
    if (!L.pid || !this.ok) return;
    for (const [jid, J] of this.jobs) if (J && (J.L === L || J.pid === L.pid)) {
      J.cut = 1;
      if (J.w) {
        if (J.g !== undefined) J.w.gb = Math.max(0, J.w.gb - 1);
        else if (J.tx !== undefined) { J.w.lb = Math.max(0, J.w.lb - 1); if (J.late) J.w.ll = Math.max(0, J.w.ll - 1); }
        J.w.busy = Math.max(0, J.w.busy - 1);
      }
      this.jobs.delete(jid);
    }
    for (const w of this.ws) w.postMessage({ t: 'drop', id: L.pid });
    this.forget(L);
  },
  // Spatial settlement-cell affinity worker picker: routes nearby columns/tiles of one 320m cell to the same worker
  // (eliminating W-way duplicate region/town/road planning across workers) while spilling over if queued > min + slack.
  pickGen(per, wx, wz) {
    const ws = this.ws, n = ws.length; if (!n) return null;
    let min = null;
    for (let i = 0; i < n; i++) { const w = ws[i]; if (w.gb < per && (!min || w.gb < min.gb)) min = w; }
    if (!min || n === 1 || min.gb === 0) return min;
    const rx = Math.floor(wx / ST_G), rz = Math.floor(wz / ST_G);
    const aff = ws[(((rx * 73856093) ^ (rz * 19349663)) >>> 0) % n];
    return aff.gb === min.gb ? aff : min;
  },
  // the town plans a worker finished since its last answer (Settle.step notes them): the page counts them (`made`, and per town in a
  // perf report: `plans.made` over `plans.towns` says how many times a town was planned among the workers)
  plOut(T) { const o = T._plOut; if (!o || !o.length) return null; T._plOut = []; return o; },
  gen(L, cx, cz, p, urgent) {
    const per = GENW.per + (urgent ? GENW.urg : 0);
    const b = this.pickGen(per, cx * 16 + 8, cz * 16 + 8);
    if (!b) return false;
    const j = ++this.seq, k = ckey(cx, cz);
    this.jobs.set(j, { L, pid: L.pid, g: k, cx, cz, T: Farm.T, w: b, p: p || 0 });
    L.gpend.set(k, j); b.busy++; b.gb++;
    if ((p || 0) > (L._maxDue || 0)) L._maxDue = p || 0;
    b.postMessage({ t: 'gen', id: L.pid, j, cx, cz, T: Farm.T, K: Wx.k(), p: p || 0, pk: 1 });
    return true;
  },
  baseGen(L, cx, cz) {
    if (!this.ok || !this.ws) return false;
    const b = this.pickGen(GENW.per, cx * 16 + 8, cz * 16 + 8);
    if (!b) return false;
    const j = ++this.seq, k = ckey(cx, cz);
    this.jobs.set(j, { L, pid: L.pid, g: k, cx, cz, T: Farm.T, w: b, p: 30, base: 1 });
    b.busy++; b.gb++;
    if (30 > (L._maxDue || 0)) L._maxDue = 30;
    b.postMessage({ t: 'gen', id: L.pid, j, cx, cz, T: Farm.T, K: Wx.k(), p: 30, pk: 1 });
    return true;
  },
  send(L, t, id, p) {
    if (p == null) p = L.lodDue(t[0], t[1], t[2]);
    if (p > (L._maxDue || 0)) L._maxDue = p;
    const isStart = !!(L.opt && L.opt.hole);
    const late = !isStart && p >= LODW.late, per = L.vs > LEAD.v0 ? LODW.fast : LODW.per, ws = this.ws, n = ws.length;
    let b = null, any = false;
    for (let i = 0; i < n; i++) {
      const w = ws[i];
      if (w.lb < per) { any = true; if ((!late || w.ll < LODW.lh) && (!b || w.lb < b.lb)) b = w; }
    }
    if (!b) return any ? 2 : 0;
    if (n > 1 && !isStart) {
      const sz = LODT * (2 << t[0]), rx = Math.floor((t[1] * sz + (sz >> 1)) / ST_G), rz = Math.floor((t[2] * sz + (sz >> 1)) / ST_G);
      const aff = ws[(((rx * 73856093) ^ (rz * 19349663)) >>> 0) % n];
      if (aff.lb < per && (!late || aff.ll < LODW.lh) && aff.lb === b.lb) b = aff;
    }
    const ed = L.packModTile ? L.packModTile(t[0], t[1], t[2]) : null;
    const j = ++this.seq, c = ed ? '' : FarCache.want(L, t);
    this.jobs.set(j, { L, id, k: t[0], tx: t[1], tz: t[2], late, w: b, p, c });
    L.lpend.set(id, j); b.busy++; b.lb++; if (late) b.ll++;
    b.postMessage({ t: 'lod', id: L.pid, j, k: t[0], tx: t[1], tz: t[2], f: L.rayK(t[0]), p, c, ed });
    return 1;
  },
  cut(j) { const J = this.jobs.get(j); if (!J || J.cut || !J.w) return false; J.cut = 1; (J.w.xq || (J.w.xq = [])).push(j); this.xn = (this.xn || 0) + 1; return true; },
  aim(j, p) { const J = this.jobs.get(j); if (!J || J.cut || !J.w) return false; if (Math.abs(p - J.p) < Math.max(.1, J.p * .25)) return false; J.p = p; (J.w.pq || (J.w.pq = [])).push(j, p); return true; },
  flush() {
    if (!this.ok || !this.ws) return;
    for (const w of this.ws) {
      try { if (w.xq && w.xq.length) w.postMessage({ t: 'x', j: w.xq }); if (w.pq && w.pq.length) w.postMessage({ t: 'p', a: w.pq }); } catch (e) {}
      w.xq = w.pq = null;
    }
  },
  gave(w, list) {
    const Ls = new Set();
    for (const j of list) {
      const J = this.jobs.get(j); if (!J) continue;
      this.jobs.delete(j); w.busy--; this.cutN = (this.cutN || 0) + 1; Ls.add(J.L);
      if (J.g != null) { w.gb--; if (J.L.gpend.get(J.g) === j) { J.L.gpend.delete(J.g); J.L.gneed.delete(J.g); } }
      else { w.lb--; if (J.late) w.ll--; if (J.L.lpend.get(J.id) === j) J.L.lpend.delete(J.id); }
    }
    for (const L of Ls) if (L.pid) { L.genFeed(); L.lodFeed(); }
  },
  fall(m, tr) {
    if (!this.ok || !this.ws || !this.ws.length) return 0;
    let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    m.t = 'fall'; m.j = ++this.seq; try { b.postMessage(m, tr); } catch (e) { return 0; }
    b.busy++; return m.j;
  },
  lava(m) {
    if (!this.ok || !this.ws || !this.ws.length) return 0;
    m.t = 'lava'; m.j = ++this.seq; try { this.ws[0].postMessage(m); } catch (e) { return 0; }
    return m.j;
  },
  ship(id, n) {
    if (!this.ok || !this.ws || !this.ws.length) return 0;
    let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    const j = ++this.seq; try { b.postMessage({ t: 'ship', j, id, n }); } catch (e) { return 0; }
    b.busy++; return j;
  },
  // a model too big for a frame, drawn and meshed by the least busy worker (Bake, 62_items.js)
  bake(k, key) {
    if (!this.ok || !this.ws || !this.ws.length) return 0;
    let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    const j = ++this.seq; try { b.postMessage({ t: 'bake', j, k, key }); } catch (e) { return 0; }
    b.busy++; return j;
  },
  // the plan of a town for the page, made by the least busy worker (Settle.ask → serve1 't: plan' → Settle.pgot): the page's palette
  // goes with the job, the plan comes back in the page's ids
  plan(L, s) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0;
    let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    const j = ++this.seq; try { b.postMessage({ t: 'plan', id: L.pid, j, gx: s.gx, gz: s.gz, pal: L.pal.slice(1), p: 0 }); } catch (e) { return 0; }
    b.busy++; return j;
  },
  fact(L, kind, gx, gz, due) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0;
    const b = this.ws[this.ws.length - 1], j = ++this.seq;
    try { b.postMessage({ t: 'fact', k: kind, id: L.pid, j, gx, gz, p: due == null ? L.dueAll() : due }); } catch (e) { return 0; }
    b.busy++; return j;
  },
  roadH(L, r) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0;
    let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    const j = ++this.seq; try { b.postMessage({ t: 'rdh', id: L.pid, j, key: r.key, b: [r.x0, r.z0, r.x1, r.z1], p: 2 }); } catch (e) { return 0; }
    b.busy++; return j;
  },
  farmFolk(L, k, a, b, c) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0;
    let w = this.ws[0]; for (const x of this.ws) if (x.busy < w.busy) w = x;
    const j = ++this.seq; try { w.postMessage({ t: 'ffk', id: L.pid, j, k, a, b, c, p: 1 }); } catch (e) { return 0; }
    w.busy++; return j;
  },
  ask() {
    if (!this.ok) { Mem.wk = 0; return; }
    for (const w of this.ws) if (!w.memQ) { w.memQ = 1; try { w.postMessage({ t: 'mem', j: 0 }); } catch (e) {} }
  },
  renew() {
    if (!this.ok || !this.ws.length) return;
    let n = 0; for (const w of this.ws) n += w.mland || 0;
    const cap = Mem.share() * this.ws.length, t = now();
    const idle = !this.jobs.size && t - (this.jobT || 0) > WK_CAP.idle * 1000 && n > cap * WK_CAP.low && Mem.over() > WK_CAP.tight;
    if ((n <= cap && !idle) || t - (this.renT || 0) < WK_CAP.rest * 1000 || this.jobsHeld()) return;
    this.renT = t; this.renN = (this.renN || 0) + 1;
    Log.add('mem', `workers hold ${Math.round(n / 1048576)} MB for the land: renewed${n <= cap ? ' (nothing to make)' : ''}`);
    for (const L of Mem.lands()) if (L.pid) { this.drop(L); this.use(L); }
    Facts.ask.clear(); Facts.n = {};
    for (const w of this.ws) w.mland = 0;
    Mem.wover = 0;
  },
  jobsHeld() { for (const j of this.jobs.values()) if (!j.L) return true; return Crash.jobs.size > 0; },
  lavaFree() { if (this.ok && this.ws && this.ws.length) try { this.ws[0].postMessage({ t: 'lava', free: 1 }); } catch (e) {} },
  done(w, m) {
    if (typeof GenStore !== 'undefined' && GenStore.handleMsg(m, (ans, tr) => { try { w.postMessage(ans, tr || []); } catch (e) {} })) {
      if (m.t === 'genPut' && m.b && this.ws) {
        for (const o of this.ws) if (o !== w) try { const cp = m.b.slice(0); o.postMessage({ t: 'genPut', k: m.k, b: cp, lv: m.lv, x: m.x, z: m.z, disk: 1 }, [cp]); } catch (e) {}
      }
      return;
    }
    if (!m.mem) this.jobT = now();
    if (m.x) return this.gave(w, m.x);
    if (m.st) { const J = this.jobs.get(m.j); if (J && J.L.pid) StShare.got(J.L, m.st, w); }
    if (m.fr) { const J = this.jobs.get(m.j); if (J && J.L.pid) FarShare.got(J.L, m.fr, w); }
    if (m.rd) { const J = this.jobs.get(m.j); if (J && J.L.pid) RdShare.got(J.L, m.rd, w); }
    if (m.pl) this.made += m.pl.length;
    if (m.mm) { const J = this.jobs.get(m.j); if (J && J.L.pid) MemoShare.got(J.L, m.mm, w); }
    if (m.stj) { this.jobs.delete(m.j); return; }
    if (m.mem) {
      if (m.dbg) w.mdbg = m.dbg; w.mem = m.js + m.cpu; w.mland = m.land; w.mtop = m.top; w.mheld = m.held; w.memQ = 0;
      let n = 0, ov = 0; const sh = Mem.share();
      for (const o of this.ws) { n += o.mem || 0; ov += Math.max(0, (o.mland || 0) - sh); }
      Mem.wk = n; Mem.wover = ov; this.renew(); return;
    }
    if (m.lava) { Lava.got(m); return; }
    if (m.ship) { w.busy--; Ships.got(m); return; }
    if (m.bake) { w.busy--; Bake.got(m); return; }
    if (m.fact) { w.busy--; Facts.took(m); return; }
    if (m.plan) { w.busy--; Settle.pgot(m); return; }
    if (m.rdh) { w.busy--; RdFar.got(m); return; }
    if (m.ffk) { w.busy--; FarmFolk.got(m); return; }
    if (m.fall) { w.busy--; Crash.solved(m.j, m.fall); return; }
    if (m.err) { this.bad(w, m); return; }
    // A HAND IS FREED WHERE ITS JOB LEAVES THE LIST, AND NOWHERE ELSE. An answer to a job the list no longer holds (its land was
    // dropped: the preview of the start screen at every start; the hand was freed there) freed a hand again, the counts went
    // under zero for the whole visit (-10 far hands on a phone), and that many far tiles more than a worker's hands went out.
    if (m.gen) {
      const J = this.jobs.get(m.j);
      if (J) {
        w.busy--; w.gb--;
        this.jobs.delete(m.j);
        if (J.pid === J.L.pid) { if (J.base) J.L.gotBase(J, m, w); else J.L.gotGen(J, m, w); }
        J.L.genFeed();
      }
      return;
    }
    const j = this.jobs.get(m.j); if (!j) return; w.busy--; w.lb--; this.jobs.delete(m.j); if (j.late) w.ll--;
    if (m.gone || j.L.lpend.get(j.id) !== m.j) return;
    if (m.c) FarCache.note(j.c, m.d);
    j.L.lready.push({ k: j.k, tx: j.tx, tz: j.tz, d: m.d, j: m.j });
    j.L.lodMs += m.ms; this.ms += m.ms; this.cnt++; j.L.lodFeed();
  },
  lands: new Map(),
  gland(id) { return this.lands.get(id) || null; },
  wfree(L) { Settle.forget(L); if (Lava.wk && Lava.wk.T === L.T) { Lava.wk = null; LavaW.free(); } },
  held() {
    const live = new Set(this.lands.values()), old = new Set();
    for (const s of Settle.lru) if (s.plan && s.plan.L && !live.has(s.plan.L)) old.add(s.plan.L);
    if (Lava.wk && ![...live].some(L => L.T === Lava.wk.T)) old.add(Lava.wk.T);
    return old.size;
  },
  wtrim() { const sh = Mem.share(); for (const L of this.lands.values()) { Settle.fit(L.T, sh * ST_KEEP.part); Roads.fit(L.T, sh * RD_KEEP.part); L.T.karstFit(sh * KARST_KEEP.part); } },
  serve(m) {
    if (typeof GenStore !== 'undefined' && GenStore.handleMsg(m, (ans, tr) => postMessage(ans, tr || []))) return null;
    Settle.now = performance.now() / 1000;
    const r = this.serve1(m);
    if (m.t !== 'land' && m.t !== 'drop' && m.t !== 'mem') this.wtrim();
    return r;
  },
  serve1(m) {
    if (m.t === 'land') {
      if (m.gs && typeof GenStore !== 'undefined') {
        for (const [gk, buf, lv, gx, gz] of m.gs) if (GenStore.peek(gk) === undefined) GenStore.put(gk, buf, lv, gx, gz, true);
      }
      if (m.fc) FarCache.wopen(); if (m.mb) Mem.budget = m.mb;
      StShare.pre = m.st || null; const pal = m.pal || [];
      const L = new Land(m.seed, Land.wlot(m), pal, m.opt);
      L.meta.outs = m.meta.outs; L.gsent = pal.length + 1; StShare.pre = null;
      if (m.st) StShare.put(L.T, m.st);   // (the terrain came with the settlements of its making, so the page's other ones are added to them)
      L.T._stOut = StShare.on ? StShare.since(L.T, m.st) : null;
      FarShare.put(L.T, m.fr); L.T._frOut = FarShare.on ? [] : null;
      RdShare.put(L.T, m.rd); L.T._rdOut = RdShare.on ? [] : null;
      L.T._plOut = [];
      MemoShare.put(L.T, m.mm); L.T._mmOut = MemoShare.on ? [] : null;
      this.lands.set(m.id, L); return null;
    }
    if (m.t === 'gen') {
      const L = this.gland(m.id), t0 = now(); let col = null;
      let why = !L ? 'land' : !L.lot.blk && !L.lot.rle && !(L.opt && L.opt.hole) && L.lotCol(m.cx, m.cz) ? 'lot' : '';
      if (L && L.lot.rle) Land.wlotUse(L, L.lotCol(m.cx, m.cz));
      if (!why) {
        try { Farm.T = m.T || 0; Wx.kw = m.K || 0; col = L.gen(m.cx, m.cz); }
        catch (e) { col = null; why = 'failed: ' + String(e && e.stack || e); }
        if (col && col.vq) { col = null; why = 'volcano'; }
      }
      const at = L ? L.gsent : 0, add = L && L.pal.length > at ? L.pal.slice(at) : null;
      if (add) L.gsent = L.pal.length;
      if (!col) return { j: m.j, gen: 1, bad: why, at, add, st: L ? StShare.take(L.T) : null, fr: L ? FarShare.take(L.T) : null, rd: L ? RdShare.take(L.T) : null, pl: L ? this.plOut(L.T) : null, mm: L ? MemoShare.take(L.T) : null };
      if (m.pk) {
        const zmeta = new Int32Array(LNCY), parts = [], map = Cold.map || (Cold.map = new Uint16Array(65536));
        let wlen = 0;
        for (let cy = 0; cy < LNCY; cy++) {
          const a = col.ch[cy];
          if (typeof a === 'number') { zmeta[cy] = a; continue; }
          const w = coldEnc(a, map);
          zmeta[cy] = -(wlen + 1); parts.push(w); wlen += w.length;
        }
        const zwords = new Uint32Array(wlen); let o = 0;
        for (const w of parts) { zwords.set(w, o); o += w.length; }
        const tr = [zwords.buffer, zmeta.buffer];
        if (col.top) tr.push(col.top.buffer);
        return {
          j: m.j, gen: 1, zwords, zmeta, top: col.top || null, yMin: col.yMin, yMax: col.yMax,
          at, add, ms: now() - t0, tr, st: StShare.take(L.T), fr: FarShare.take(L.T), rd: RdShare.take(L.T), pl: this.plOut(L.T), mm: MemoShare.take(L.T),
        };
      }
      const tr = []; for (const a of col.ch) if (typeof a !== 'number') tr.push(a.buffer);
      if (col.top) tr.push(col.top.buffer);
      return { j: m.j, gen: 1, ch: col.ch, top: col.top || null, yMin: col.yMin, yMax: col.yMax, at, add, ms: now() - t0, tr, st: StShare.take(L.T), fr: FarShare.take(L.T), rd: RdShare.take(L.T), pl: this.plOut(L.T), mm: MemoShare.take(L.T) };
    }
    if (m.t === 'drop') { const L = this.lands.get(m.id); this.lands.delete(m.id); if (L) this.wfree(L); return null; }
    if (m.t === 'mem') {
      for (const L of this.lands.values()) Settle.trim(L.T, performance.now() / 1000);
      this.wtrim();
      return {
        j: m.j, mem: 1, js: Mem.all(), cpu: Mem.cpu,
        land: (Mem.jsv.terrain || 0) + (Mem.jsv.lots || 0) + (Mem.jsv.plans || 0),
        top: Mem.heavy(5), lands: this.lands.size, held: this.held(), dbg: m.dbg ? Mem.dbg() : null,
      };
    }
    if (m.t === 'stc') { const L = this.gland(m.id); if (L) StShare.put(L.T, m.c); return null; }
    if (m.t === 'frc') { const L = this.gland(m.id); if (L) FarShare.put(L.T, m.c); return null; }
    if (m.t === 'rdc') { const L = this.gland(m.id); if (L) RdShare.put(L.T, m.c); return null; }
    if (m.t === 'mmc') { const L = this.gland(m.id); if (L) MemoShare.put(L.T, m.c); return null; }
    if (m.t === 'st') {
      const L = this.gland(m.id);
      if (L) for (const c of m.cells) { try { Settle.cell(L.T, c[0], c[1]); } catch (e) {} }
      return { j: m.j, stj: 1, st: L ? StShare.take(L.T) : null };
    }
    if (m.t === 'lava' && m.free) { Lava.wk = null; LavaW.free(); return null; }
    if (m.t === 'lava') { try { return Lava.serve(this.lands.get(m.id), m); } catch (e) { Lava.wk = null; return { j: m.j, lava: 1, err: String(e && e.stack || e) }; } }
    if (m.t === 'bake') { try { return Bake.serve(m); } catch (e) { return { j: m.j, bake: 1, err: String(e && e.stack || e) }; } }
    if (m.t === 'ship') { try { return Ships.serve(m); } catch (e) { return { j: m.j, ship: 1, err: String(e && e.stack || e) }; } }
    if (m.t === 'fact') {
      const a = { j: m.j, fact: 1, k: m.k, id: m.id, gx: m.gx, gz: m.gz, r: null };
      try { const L = this.gland(m.id); if (L) a.r = Facts.kinds[m.k].make(L.T, m.gx, m.gz); else a.gone = 1; } catch (e) { a.err = String(e && e.stack || e); }
      return a;
    }
    if (m.t === 'plan') {
      const L = this.gland(m.id); if (!L) return { j: m.j, plan: 1, P: null };
      return Settle.wplan(L, m);   // (a failure goes back as an error of the job 'plan': LodPool.bad hands the town to the page's steps)
    }
    if (m.t === 'ffk') {
      let v = null; const L = this.gland(m.id);
      try { if (L) v = FarmFolk.answer(L, m); } catch (e) { v = null; }
      return { j: m.j, ffk: 1, id: m.id, k: m.k, v, gone: L ? 0 : 1 };
    }
    if (m.t === 'rdh') {
      let hy = null, isl = null;
      try {
        const L = this.gland(m.id), b = m.b, r = L && Roads.list(L.T, b[0], b[1], b[2], b[3], 0).find(r => r.key === m.key);
        if (r) { isl = Xing.isl1(L.T, L.T._rn || Roads.init(L.T), r).map(s => Object.assign({}, s)); hy = Float32Array.from(Roads.hy(L.T, r)); }
      } catch (e) { hy = null; }
      return { j: m.j, rdh: 1, key: m.key, hy, isl: hy ? isl : null, tr: hy ? [hy.buffer] : [], gone: this.gland(m.id) ? 0 : 1 };
    }
    if (m.t === 'fall') { const r = Fall.solve(m.g, m.nx, m.ny, m.nz, m.hit); return { j: m.j, fall: r, tr: [r.idx.buffer, r.comp.buffer, r.att.buffer] }; }
    const L = this.lands.get(m.id); if (!L) return { j: m.j, gone: 1 };
    const st = 2 << m.k, t0 = now(), d = L.lodData(m.tx, m.tz, LODT * st, st, Math.max(1, st >> 1), m.f, m.ed || null);
    return { j: m.j, d, c: m.c && !m.ed ? FarCache.wput(d, m.c) : 0, ms: now() - t0, st: StShare.take(L.T), fr: FarShare.take(L.T), rd: RdShare.take(L.T), pl: this.plOut(L.T), mm: MemoShare.take(L.T) };
  },
};
