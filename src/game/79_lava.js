// ---------- lava that flows: a cellular automaton of a heavy liquid over the land ----------
// During an eruption the vents on the flanks of a volcano pour out lava, and the lava runs down over the real relief cell by cell:
// it follows the steepest way down, fills hollows and spills over their lowest edge, spreads into lobes on gentle ground, slows and
// grows a crust as it cools, and stops as stone. Where it reaches water it freezes at once into black stone (with steam), and the
// stone it leaves builds a delta out into the water that later lava runs over.
//
// The rule is one kernel for any liquid on flat typed arrays and whole numbers only (heights in 1/64 of a cell), so it gives the same
// numbers on every device: in JS here (LavaK) and in Rust compiled to WebAssembly (wasm/flow, the same algorithm line by line). What
// makes lava lava are its numbers (FLOW_LAVA): a yield stress (a liquid only moves when the slope of its surface overcomes it; cold
// lava needs a steeper one), a mobility that falls as it cools, and cooling that is faster where the flow is thin. Water would be the
// same rule with no yield, high mobility and no cooling.
//
// The flow is not stored: an eruption starts from the land the seed made, at the hour Volc says, and is replayed step by step from
// there (LavaSim), in a worker thread when there is one (see LodPool.serve). The main thread only draws the latest picture (Lava):
// every column of the land reads the lava and the new stone over it, the shader moves the surface along the flow.
//
// One step: 1) every wet cell works out how much it gives to each of its four neighbours from the state at the start of the step
// (the excess of its surface over theirs above the yield, a share of it by its mobility and its depth, never more than half the largest excess,
// so nothing oscillates); 2) the givings are summed into the receivers; 3) every cell takes its new depth, mixes the temperature of
// what came in, cools, freezes in water, turns to stone below the solid temperature. Only sums of whole numbers: the order of the
// cells changes nothing.
// cl: the extra cooling from ch hours after the vents stop, so that the deep pools too are stone before the next eruption
const FLOW_LAVA = { yb: 8, yk: 300, kb: 250, c0: 0, c1: 4, ts: 1500, tmax: 4096, cl: 2, ch: 2 };
const LavaK = {
  W: 0, H: 0, N: 0, na: 0,
  // g — ground with the new stone, d — depth of the liquid, t — its temperature (0..tmax), wl — the level of standing water (0: none),
  // r — the stone it left, q — how much froze in water (for the steam, the reader resets it), out — four givings per cell (W, E, N, S)
  init(W, H) {
    const N = W * H; this.W = W; this.H = H; this.na = 0;
    if (!this.g || this.g.length < N) for (const k of ['g', 'd', 't', 'wl', 'r', 'q', 'ind', 'inT', 'act', 'nact']) this[k] = new Int32Array(N);
    if (!this.out || this.out.length < N * 4) { this.out = new Int32Array(N * 4); this.on = new Uint8Array(N); }
    this.N = N; for (const k of ['d', 't', 'r', 'q', 'ind', 'inT']) this[k].fill(0, 0, N); this.out.fill(0, 0, N * 4); this.on.fill(0, 0, N);
  },
  // let the arrays of a wide volcano go (LavaW.free: no flow is near)
  drop() { if (this.g && this.g.length > LAVA.max) { for (const k of ['g', 'd', 't', 'wl', 'r', 'q', 'ind', 'inT', 'act', 'nact', 'out', 'on']) this[k] = null; this.N = this.na = 0; } },
  // pour a liquid of temperature tt into cell i
  add(i, a, tt) {
    const d = this.d, d0 = d[i], dn = d0 + a; this.t[i] = ((this.t[i] * d0 + tt * a) / dn) | 0; d[i] = dn;
    if (!this.on[i]) { this.on[i] = 1; this.act[this.na++] = i; }
  },
  step(yb, yk, kb, c0, c1, ts, tmax) {
    const W = this.W, H = this.H, g = this.g, d = this.d, t = this.t, wl = this.wl, r = this.r, q = this.q, out = this.out, ind = this.ind, inT = this.inT, on = this.on;
    let act = this.act; const n0 = this.na;
    // 1. what every wet cell gives to its neighbours
    for (let a = 0; a < n0; a++) {
      const i = act[a], o = i << 2, di = d[i]; out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0;
      const x = i % W; if (di <= 0 || x === 0 || x === W - 1 || i < W || i >= W * (H - 1)) continue;
      // the yield stress: a layer moves when its weight along the slope overcomes it, so the threshold falls with depth (a thick flow
      // runs on gentle ground where a thin sheet stops) and grows as the lava cools
      const ti = t[i], hi = g[i] + di - ((((yb + (((tmax - ti) * yk) >> 12)) << 6) / (di + 16)) | 0);
      let e0 = hi - g[i - 1] - d[i - 1], e1 = hi - g[i + 1] - d[i + 1], e2 = hi - g[i - W] - d[i - W], e3 = hi - g[i + W] - d[i + W];
      if (e0 < 0) e0 = 0; if (e1 < 0) e1 = 0; if (e2 < 0) e2 = 0; if (e3 < 0) e3 = 0;
      const S = e0 + e1 + e2 + e3; if (S === 0) continue;
      let mx = e0; if (e1 > mx) mx = e1; if (e2 > mx) mx = e2; if (e3 > mx) mx = e3;
      // deeper lava runs faster (a viscous flow speeds up with its depth)
      let F = (S * ((((kb * ti) >> 12) * (64 + (di < 256 ? di : 256))) >> 6)) >> 8; if (F > mx >> 1) F = mx >> 1; if (F > di) F = di; if (F <= 0) continue;
      out[o] = (F * e0 / S) | 0; out[o + 1] = (F * e1 / S) | 0; out[o + 2] = (F * e2 / S) | 0; out[o + 3] = (F * e3 / S) | 0;
    }
    // 2. into the receivers (a dry one becomes wet)
    let na = n0;
    for (let a = 0; a < n0; a++) {
      const i = act[a], o = i << 2, ti = t[i];
      for (let j = 0; j < 4; j++) {
        const v = out[o + j]; if (!v) continue;
        const n = j === 0 ? i - 1 : j === 1 ? i + 1 : j === 2 ? i - W : i + W;
        ind[n] += v; inT[n] += v * ti; if (!on[n]) { on[n] = 1; act[na++] = n; }
      }
    }
    // 3. the new state of every cell that was wet or got some
    const nx = this.nact; let nn = 0;
    for (let a = 0; a < na; a++) {
      const i = act[a], o = i << 2, os = a < n0 ? out[o] + out[o + 1] + out[o + 2] + out[o + 3] : 0, d0 = d[i] - os;
      let dn = d0 + ind[i];
      if (dn > 0) t[i] = ((t[i] * d0 + inT[i]) / dn) | 0;
      ind[i] = 0; inT[i] = 0;
      const x = i % W; if (x === 0 || x === W - 1 || i < W || i >= W * (H - 1)) dn = 0;   // over the border of the region: gone
      if (dn > 0) {
        if (wl[i] > g[i]) { q[i] += dn; g[i] += dn; r[i] += dn; dn = 0; t[i] = 0; }   // into water: it freezes at once
        else {
          let tn = t[i] - c0 - ((c1 * 64 / (dn + 64)) | 0); if (tn < 0) tn = 0; t[i] = tn;
          if (tn < ts) { g[i] += dn; r[i] += dn; dn = 0; }   // cold enough to stand: stone
        }
      }
      d[i] = dn;
      if (dn > 0) nx[nn++] = i; else { on[i] = 0; out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0; }
    }
    this.act = nx; this.nact = act; this.na = nn;
  },
};

// The same kernel in WebAssembly (wasm/flow → wasm/homy_flow.wasm, carried as base64): one instance per thread that runs a flow.
// Its arrays live in its own static memory; the views below are the same names as in LavaK, so LavaSim uses either one.
const LavaW = {
  x: null, tried: false, one: undefined,
  // the instance of this thread (its memory is about 23 MB, so there is only one); null: no WebAssembly here
  get() { if (this.one === undefined) this.one = this.make(); return this.one; },
  // let the instance go with its memory (the next flow makes a new one): kept only while some flow uses it
  free() { if (this.one) this.one = undefined; LavaK.drop(); },
  make() {
    if (!this.tried) {
      this.tried = true;
      try { if (typeof FLOW_B64 === 'string' && FLOW_B64 && typeof WebAssembly !== 'undefined' && store.get('lavaw', 1)) this.mod = new WebAssembly.Module(typeof wasmBytes !== 'undefined' ? wasmBytes(FLOW_B64) : Uint8Array.from(atob(FLOW_B64), c => c.charCodeAt(0))); } catch (e) { this.mod = null; }
    }
    if (!this.mod) return null;
    try {
      const x = new WebAssembly.Instance(this.mod, {}).exports, M = x.memory.buffer, MAX = x.max_cells(), v = (p, n) => new Int32Array(M, p, n);
      const K = { wasm: true, x, MAX, W: 0, H: 0, N: 0,
        init(W, H) { if (W * H > MAX) throw new Error('lava region too big'); this.W = W; this.H = H; this.N = W * H; x.init(W, H); },
        add(i, a, tt) { x.add(i, a, tt); },
        step(yb, yk, kb, c0, c1, ts, tmax) { x.step(yb, yk, kb, c0, c1, ts, tmax); },
        get na() { return x.active(); } };
      K.g = v(x.g_ptr(), MAX); K.d = v(x.d_ptr(), MAX); K.t = v(x.t_ptr(), MAX); K.wl = v(x.wl_ptr(), MAX); K.r = v(x.r_ptr(), MAX); K.q = v(x.q_ptr(), MAX); K.out = v(x.out_ptr(), MAX * 4);
      return K;
    } catch (e) { return null; }
  },
};

// One eruption of one volcano, replayed from its start. The region is a square around the cone in cells of LAVA.cs world cells;
// vents sit on the flanks where the beds of the traced flows (Terr.lavaPlan) leave the rim. Step k is the moment k / LAVA.sph hours
// after the eruption began.
const LAVA = { cs: 2, sph: 500, q: 500, cap: 64 * 40, pad: 40, max: 600 * 600, fk: 3 };   // fk: the coarsest far level that shows the flow (cubes of 16 cells)
class LavaSim {
  constructor(T, v, K) {
    this.T = T; this.v = v; this.k = 0; this.prep = 0; this.ms = 0;
    const cs = LAVA.cs, half = Math.ceil(v.R + LAVA.pad);
    this.x0 = v.x - half; this.z0 = v.z - half; this.W = this.H = Math.ceil(2 * half / cs);
    // (the memory of the WebAssembly kernel is laid out for MAX cells; a wider volcano runs on the JS one, whose arrays grow: the same numbers, slower)
    this.K = K && !(K.MAX < this.W * this.H) ? K : LavaK;
    this.g0 = new Int32Array(this.W * this.H); this.wl0 = new Int32Array(this.W * this.H);
  }
  // the land under the region, a few rows at a time (ms — the time it may take; Infinity: all of it); true when it is done
  sample(ms) {
    const T = this.T, W = this.W, H = this.H, cs = LAVA.cs, t0 = now(), q0 = T.q; T.q = 0;
    while (this.prep < H && now() - t0 < ms) {
      const k = this.prep++, z = this.z0 + k * cs + (cs >> 1);
      for (let i = 0; i < W; i++) {
        const x = this.x0 + i * cs + (cs >> 1), h = Math.floor(T.at(x, z)), w = Math.max(T.pool, T.wl);
        this.g0[k * W + i] = h * 64; this.wl0[k * W + i] = w > h ? Math.floor(w) * 64 : 0;
      }
    }
    T.q = q0; if (this.prep < H) return false;
    if (!this.src) this.vents(); return true;
  }
  vents() {
    const v = this.v, cs = LAVA.cs; this.src = [];
    (v.lp || []).forEach((F, j) => {
      const P = F.P; let s = -1;
      for (let i = 0; i < F.n; i++) if (Math.hypot(P[i * 4] - v.x, P[i * 4 + 1] - v.z) >= v.rc + 14) { s = i; break; }
      if (s < 0) return;
      const ci = Math.floor((P[s * 4] - this.x0) / cs), ck = Math.floor((P[s * 4 + 1] - this.z0) / cs);
      if (ci > 0 && ck > 0 && ci < this.W - 1 && ck < this.H - 1) this.src.push({ i: ck * this.W + ci, w: j ? 1 : 1.6 });
    });
  }
  // the land as the seed made it, no lava yet
  reset() { const K = this.K; K.init(this.W, this.H); K.g.set(this.g0); K.wl.set(this.wl0); this.k = 0; }
  // how hard the vents pour at a moment (hours since the start): the eruption swells, holds and fades (the same curve as Volc.power)
  rate(a) { return a < VOLC.dur ? sstep(0, .1 * VOLC.dur, a) * (1 - sstep(.8 * VOLC.dur, VOLC.dur, a)) : 0; }
  // run on up to step `to` (ms — the time it may take); true when it got there
  run(to, ms) {
    if (!this.sample(ms)) return false;
    if (to < this.k || this.k === 0) this.reset();
    const K = this.K, P = FLOW_LAVA, t0 = now();
    while (this.k < to) {
      const pw = this.rate(this.k / LAVA.sph);
      if (pw > 0) for (const s of this.src) { const a = Math.round(LAVA.q * s.w * pw); if (a > 0 && K.d[s.i] < LAVA.cap) K.add(s.i, a, P.tmax); }
      K.step(P.yb, P.yk, P.kb, this.k >= (VOLC.dur + P.ch) * LAVA.sph ? P.c0 + P.cl : P.c0, P.c1, P.ts, P.tmax); this.k++;
      if ((this.k & 15) === 0 && now() - t0 > ms) break;
    }
    this.ms += now() - t0;
    return this.k >= to;
  }
  // The picture of the flow for drawing, over the box of the cells it touched: top — the surface of the liquid in whole cells (0: none),
  // rk — the top of the new stone (0: none), ht — heat 0..255, dir — where it runs (0 still, 1..8 = east, south-east, … by 45°) + 9 × speed 0..3;
  // steam — [x, y, z, amount, …] of the cells where lava froze in water since the last picture.
  pic() {
    const K = this.K, W = this.W, H = this.H, cs = LAVA.cs, g = K.g, d = K.d, t = K.t, r = K.r, q = K.q, out = K.out;
    let i0 = W, k0 = H, i1 = -1, k1 = -1;
    for (let k = 0; k < H; k++) for (let i = 0, o = k * W; i < W; i++, o++) if (d[o] > 0 || r[o] > 0) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (k < k0) k0 = k; if (k > k1) k1 = k; }
    const pw = i1 >= i0 ? i1 - i0 + 1 : 0, ph = k1 >= k0 ? k1 - k0 + 1 : 0, n = pw * ph;
    const top = new Int16Array(n), rk = new Int16Array(n), ht = new Uint8Array(n), dir = new Uint8Array(n), steam = [];
    for (let k = 0; k < ph; k++) for (let i = 0; i < pw; i++) {
      const o = (k + k0) * W + i + i0, p = k * pw + i, dd = d[o];
      if (r[o] > 0) rk[p] = (g[o] + 20) >> 6;   // a film under a third of a cell is not drawn
      if (q[o] > 0) { steam.push(this.x0 + (i + i0) * cs + cs / 2, this.wl0[o] >> 6, this.z0 + (k + k0) * cs + cs / 2, q[o]); q[o] = 0; }
      if (dd <= 0) continue;
      top[p] = (g[o] + dd + 20) >> 6; ht[p] = t[o] >> 4;
      const b = o << 2, vx = out[b + 1] - out[b], vz = out[b + 3] - out[b + 2], f = Math.abs(vx) + Math.abs(vz);
      if (f > 0) { const a = Math.round(Math.atan2(vz, vx) / (Math.PI / 4)), sp = Math.min(3, (f * 12 / dd) | 0); dir[p] = 1 + ((a % 8) + 8) % 8 + 9 * sp; }
    }
    return { x0: this.x0 + i0 * cs, z0: this.z0 + k0 * cs, w: pw, h: ph, top, rk, ht, dir, steam, k: this.k, sd: this.v.sd, na: K.na, ms: this.ms };
  }
}

// The main thread: which eruption is near, asking for its picture (from a worker, or running it here a little every frame when there is
// no worker), drawing it into the land, redrawing the columns where it changed.
const Lava = {
  w: null, sim: null, wk: null, pic: null, hold: false,   // hold: keep the picture as it is (pictures and tests)
  v: null, want: 0, job: 0, jt: 0, ready: false, tick: 0, q: [], qs: new Set(),
  reset() {
    const had = !!this.v; this.sim = null; this.pic = null; this.v = null; this.ready = false; this.job = 0; this.q.length = 0; this.qs.clear();
    if (!this.wk) LavaW.free();   // the 23 MB of the flow kernel are not kept for a volcano that is gone (a worker is told to let its own go)
    if (had) LodPool.lavaFree();
  },
  // the step an eruption is at now: the whole of it (the stone it left) between eruptions
  target(v) { const a = Volc.age(v), end = VOLC.dur + VOLC.cool; return Math.floor(Math.min(a, end) * LAVA.sph); },
  // the step at which a flow has set: stone from there on, until the next eruption begins again from step 0
  last() { return Math.floor((VOLC.dur + VOLC.cool) * LAVA.sph); },
  // is the flow of this volcano drawn from the simulation (then its traced beds are plain stone)
  on(v) { return this.ready && !!this.v && this.v.sd === v.sd; },
  update(dt, w, v) {
    this.w = w;
    if (!v || !v.act || !v.lp) { if (this.v) { const old = this.pic; this.reset(); this.redraw(w, old, null); } return; }
    if (!this.v || this.v.sd !== v.sd) { const old = this.pic; this.reset(); this.v = v; this.redraw(w, old, null); }
    this.want = this.target(v);
    // THE KERNEL LIVES WHILE THE LAVA MOVES. A picture of the step wanted is all there is to know until the clock moves the step on:
    // nothing is asked and nothing is run for it. Between two eruptions (17 hours of every 24) the step stands at last(), and the
    // simulation with the kernel's 23 MB is let go on the thread that ran it (here, or in serve): up to build 579 the page asked the
    // worker for the same picture twice a second for as long as a volcano was near, and the worker kept the kernel for the answer.
    const have = !!this.pic && this.pic.sd === v.sd && this.pic.k === this.want;
    if (this.hold) ;
    else if (have) { if (this.sim && this.want >= this.last()) { this.sim = null; LavaW.free(); } }
    else if (LodPool.ok && w.pid) {   // in a worker: one question at a time, about twice a second (a lost answer is given up after 20 s)
      if (this.sim) { this.sim = null; LavaW.free(); }   // a flow begun here before the land had its worker: the worker has its own
      if (this.job && now() - this.jt > 20000) this.job = 0;
      if (!this.job && (this.tick -= dt) <= 0) { this.tick = .45; this.jt = now(); this.job = LodPool.lava({ id: w.pid, x: v.x, z: v.z, sd: v.sd, k: this.want }); }
    } else {
      if (!this.sim || this.sim.v !== v) this.sim = new LavaSim(w.T, v, LavaW.get() || LavaK);
      const done = this.sim.run(this.want, this.ready ? 4 : 8);
      if ((this.tick -= dt) <= 0 && this.sim.src) { this.tick = .45; if (done || this.ready) this.take(w, this.sim.pic()); }
    }
    this.flush(w);
    for (let i = 0; i < 3 && this.q.length; i++) { const k = this.q.shift(); this.qs.delete(k); w.regen(Math.floor(k / 65536) - 32768, k % 65536 - 32768); }
  },
  // inside a worker (LodPool.serve): run the eruption of the land L on to step m.k and answer with its picture. The simulation stays
  // here between questions, so most answers cost a few steps; a new volcano or a step back (a new eruption) replays from the start.
  serve(L, m) {
    if (!L) return { j: m.j, lava: 1, err: 'no land' };
    let S = this.wk;
    if (!S || S.T !== L.T || S.v.sd !== m.sd) {
      const v = Volc.around(L.T, m.x, m.z, 60).find(f => f.sd === m.sd); if (!v) return { j: m.j, lava: 1, err: 'no volcano' };
      L.T.at(v.x + v.rc + 20, v.z);   // traces its flows (Terr.lavaReady): the vents sit on them
      S = this.wk = new LavaSim(L.T, v, LavaW.get() || LavaK);
    }
    S.run(m.k, Infinity); const p = S.pic();
    if (m.k >= this.last()) { this.wk = null; LavaW.free(); }   // the flow has set: the next question comes with the next eruption, from step 0 (Lava.update)
    return { j: m.j, lava: 1, pic: p, tr: [p.top.buffer, p.rk.buffer, p.ht.buffer, p.dir.buffer] };
  },
  // an answer of the worker
  got(m) { this.job = 0; if (m.err) { console.warn('lava: ' + m.err); return; } if (this.w && this.v && m.pic.sd === this.v.sd) this.take(this.w, m.pic); },
  take(w, p) {
    const old = this.pic; this.pic = p;
    if (!this.ready) { this.ready = true; this.redraw(w, old, p, true); }   // from now on the beds are drawn as stone and the flow as it is
    else this.redraw(w, old, p, false);
    if (p.steam.length) Volc.steamAt(p.steam);
  },
  // Far tiles. A tile the picture covers is built on the main thread (Land.lodLocal) with the lava and the new stone laid over the
  // generated heights (lay); where the picture changes, its tiles of every level are rebuilt, a batch every 3 s (one tile a frame, Land.modPump)
  over(p, x0, z0, x1, z1) { return !!p && x1 > p.x0 && x0 < p.x0 + p.w * LAVA.cs && z1 > p.z0 && z0 < p.z0 + p.h * LAVA.cs; },
  far(L, size, tx, tz) { return size <= LODT * (2 << LAVA.fk) && L === this.w && this.ready && this.over(this.pic, tx * size, tz * size, tx * size + size, tz * size + size); },
  lay(L, X0, Z0, step, quant, N, hs, hf, sf, wsf, wls) {
    const p = this.pic, x0 = X0 - step, z0 = Z0 - step; if (step > 2 << LAVA.fk || L !== this.w || !this.ready || !this.over(p, x0, z0, x0 + N * step, z0 + N * step)) return;
    const R = L.rfx(), cs = LAVA.cs;
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const x = Math.floor(x0 + i * step + step / 2), z = Math.floor(z0 + k * step + step / 2), pi = Math.floor((x - p.x0) / cs), pk = Math.floor((z - p.z0) / cs);
      if (pi < 0 || pk < 0 || pi >= p.w || pk >= p.h) continue;
      const o = pk * p.w + pi, tp = p.top[o], rk = p.rk[o], y = Math.max(tp, rk) - 1, q = k * N + i; if (y <= hf[q]) continue;
      hs[q] = Math.floor(y / quant) * quant; hf[q] = y; sf[q] = tp > rk && p.ht[o] > 150 ? L.lavaId(p.dir[o]) : R.cool; if (y >= wls[q]) wsf[q] = 0;
    }
  },
  tiles: new Map(), tt: 0,
  // the far tiles of every level over a box of the world (the lava changed there)
  mark(x0, z0, x1, z1) { for (let k = 0; k <= LAVA.fk; k++) { const sz = LODT * (2 << k); for (let tz = Math.floor(z0 / sz); tz <= Math.floor(z1 / sz); tz++) for (let tx = Math.floor(x0 / sz); tx <= Math.floor(x1 / sz); tx++) this.tiles.set(k + ckey(tx, tz) * 8, [k, tx, tz]); } },
  flush(w) { if (!this.tiles.size || now() - this.tt < 3000) return; this.tt = now(); const Q = w.modQ || (w.modQ = new Map()); for (const [k, t] of this.tiles) Q.set(k, t); this.tiles.clear(); },
  // queue the loaded columns where the picture changed (all of the region when the flow is first shown or goes away)
  redraw(w, a, b, all) {
    const mark = (x, z) => { const k = ckey(x >> 4, z >> 4); if (!this.qs.has(k) && w.cols.has(k)) { this.qs.add(k); this.q.push(k); } };
    for (const p of [a, b]) if (p && (all || !a || !b)) this.mark(p.x0, p.z0, p.x0 + p.w * LAVA.cs, p.z0 + p.h * LAVA.cs);
    if (all || !a || !b) {
      for (const p of [a, b]) if (p) for (const c of w.cols.values()) { const X = c.cx * 16, Z = c.cz * 16; if (X + 16 > p.x0 && X < p.x0 + p.w * LAVA.cs && Z + 16 > p.z0 && Z < p.z0 + p.h * LAVA.cs) mark(X, Z); }
      if (all) for (const c of w.cols.values()) if (c.vq && c.vq.sd === b.sd) mark(c.cx * 16, c.cz * 16);
      return;
    }
    const cs = LAVA.cs, at = (p, x, z) => { const i = Math.floor((x - p.x0) / cs), k = Math.floor((z - p.z0) / cs); return i < 0 || k < 0 || i >= p.w || k >= p.h ? -1 : k * p.w + i; };
    const ch = new Set();   // far tiles of the finest level (64 cells) where something changed
    const x0 = Math.min(a.x0, b.x0), z0 = Math.min(a.z0, b.z0), x1 = Math.max(a.x0 + a.w * cs, b.x0 + b.w * cs), z1 = Math.max(a.z0 + a.h * cs, b.z0 + b.h * cs);
    for (let z = z0; z < z1; z += cs) for (let x = x0; x < x1; x += cs) {
      const i = at(a, x, z), j = at(b, x, z);
      const ta = i < 0 ? 0 : a.top[i], tb = j < 0 ? 0 : b.top[j], ra = i < 0 ? 0 : a.rk[i], rb = j < 0 ? 0 : b.rk[j];
      if (ta !== tb || ra !== rb || (ta && ((a.dir[i] !== b.dir[j]) || (a.ht[i] >> 5) !== (b.ht[j] >> 5)))) { mark(x, z); ch.add(ckey(x >> 6, z >> 6)); if ((x & 15) === 14) mark(x + 2, z); if ((z & 15) === 14) mark(x, z + 2); }   // a neighbour column shows the side of a changed cell too
    }
    for (const k of ch) { const tx = Math.floor(k / 65536) - 32768, tz = k % 65536 - 32768; this.mark(tx * 64, tz * 64, tx * 64 + 63, tz * 64 + 63); }
  },
  // Land.gen hook: the new stone and the lava over the cells of a column. hs(i, k) — the height of the ground there (-1: leave the cell as it is)
  draw(L, X0, Z0, put, hs) {
    const p = this.pic; if (!p || !this.ready || X0 + 16 <= p.x0 || X0 >= p.x0 + p.w * LAVA.cs || Z0 + 16 <= p.z0 || Z0 >= p.z0 + p.h * LAVA.cs) return;
    const R = L.rfx(), cs = LAVA.cs;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const x = X0 + i, z = Z0 + k, pi = Math.floor((x - p.x0) / cs), pk = Math.floor((z - p.z0) / cs); if (pi < 0 || pk < 0 || pi >= p.w || pk >= p.h) continue;
      const o = pk * p.w + pi, h = hs(i, k), rk = p.rk[o], tp = p.top[o]; if (h < 0) continue;
      for (let y = h; y < rk; y++) put(x, y, z, R.cool);
      const b = Math.max(h, rk); if (tp <= b) continue;
      // crust: as the lava cools, more and more of its surface is dark; underneath it stays molten
      const ht = p.ht[o], cr = 1 - sstep(130, 215, ht), id = hash2(x, z, 77) < cr ? R.cool : L.lavaId(p.dir[o]);
      for (let y = b; y < tp - 1; y++) put(x, y, z, R.lava);
      put(x, tp - 1, z, id);
    }
  },
};
