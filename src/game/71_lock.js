// ---------- Lock: the same world on every screen ----------
// In multiplayer whatever lives by rules (the taxi, the police, the builders; later the townsfolk, the animals, the traffic) must be in
// the same place on every screen. It is not sent 15 times a second: every device steps it itself, here, and only the decisions travel.
//  - The tick. LOCK.HZ steps per second of the owner's clock (a guest keeps its clock within a few ms of the owner's: Lq/Lr, like NTP).
//    Never the frame's dt: 30 and 60 frames per second give the same states.
//  - The math. + - * / and Math.sqrt are exact (IEEE-754) and give the same bits in every engine. Math.sin, cos, tan, atan2, exp, log and
//    hypot do not: V8 (Chrome) and JavaScriptCore (Safari) differ in the last bit for 2..10 % of arguments (hypot: ~40 %), and a rule that
//    steers by them drifts apart. A state is stepped with Dm.* (same bits everywhere) and chance comes from Dm.h (integer hash of the seed).
//  - The inputs. Nothing but events. A decision a rule cannot make the same way everywhere (it looks at a player, at land that is loaded on
//    one device and not on another, at a way found by a search spread over frames) is made once, by the agent's owner, and travels as an
//    event stamped with the tick it takes effect at, usually now + LOCK.lead so that it reaches everybody in time. One that comes late is not
//    lost: within the 64-tick snapshot window, Lock restores SimState + Lock.S + agent checkpoints and replays every tick up to the present,
//    recomputing per-tick hashes so peer digests match bit-for-bit; older events fall back to per-agent checkpoints.
//  - Dead reckoning. On its owner's device a vehicle's body meets what the others do not see (the player, the local traffic, land that is
//    not loaded elsewhere). The owner compares its body with the rule's state and sends an `at` event (where it really is, at a tick) only
//    when they part: a car that drives freely costs nothing.
//  - The check. Every LOCK.hash ticks a guest sends a hash of every agent; where it differs from the owner's, the owner of the world sends
//    that agent's state at that tick and the guest steps it forward from there. A divergence is a bug, but never a lasting one.
// An agent: { id, k (kind), o (owner: the pid of the player whose decisions drive it, 0 the owner of the world), t0, s (state: numbers,
// strings and arrays that are replaced, never changed in place, so that a shallow copy is a checkpoint), ev (its events), cp (checkpoints
// [tick, state]), at (its last tick stepped), p (the state a tick before: drawing goes between p and s), v (whatever its drawing keeps) }.
// A kind: Lock.reg(k, { make(d, a) -> state, step(s, a, t) (returns 'end' to end the agent), on(s, e, a), hash?(s) -> numbers, view?(a, f), gone?(a) }).
// make/step/on must be pure: the state, the event, the tick and functions of the seed; no Math.random, Date, frame dt, player, Walk.w.
const LOCK = { HZ: 20, lead: 6, cp: 4, keep: 240, hash: 40, burst: 400, sync: 2000, late: 2 };
const LOCK_WIN = 64; // matches SIM_SNAPSHOT_TICKS (71_sim_state.js loads after 71_lock.js alphabetically)

// ---- the math that gives the same bits everywhere ----
const DM_S = [-1.66666666666666324348e-01, 8.33333333332248946124e-03, -1.98412698298579493134e-04, 2.75573137070700676789e-06, -2.50507602534068634195e-08, 1.58969099521155010221e-10];
const DM_C = [4.16666666666666019037e-02, -1.38888888888741095749e-03, 2.48015872894767294178e-05, -2.75573143513906633035e-07, 2.08757232129817482790e-09, -1.13596475577881948265e-11];
const DM_AT = [
  3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
  9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
  4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02
];
const DM_HI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const DM_LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const Dm = {
  // the kernels of fdlibm on [-pi/4, pi/4] (the same polynomials as the C library, evaluated in a fixed order: no engine may fuse them)
  _s(r) { const z = r * r; return r + z * r * (DM_S[0] + z * (DM_S[1] + z * (DM_S[2] + z * (DM_S[3] + z * (DM_S[4] + z * DM_S[5]))))); },
  _c(r) { const z = r * r; return 1 - .5 * z + z * z * (DM_C[0] + z * (DM_C[1] + z * (DM_C[2] + z * (DM_C[3] + z * (DM_C[4] + z * DM_C[5]))))); },
  // x -> r in [-pi/4, pi/4] and the quadrant (pi/2 in two parts, Cody-Waite: k*part is exact while |k| < 2^20, i.e. |x| < 1.6e6)
  _k: 0,
  _r(x) { const k = Math.round(x * .63661977236758134308); this._k = k & 3; return (x - k * 1.57079632673412561417) - k * 6.07710050650619224932e-11; },
  sin(x) { const r = this._r(x), q = this._k; return q === 0 ? this._s(r) : q === 1 ? this._c(r) : q === 2 ? -this._s(r) : -this._c(r); },
  cos(x) { const r = this._r(x), q = this._k; return q === 0 ? this._c(r) : q === 1 ? -this._s(r) : q === 2 ? -this._c(r) : this._s(r); },
  atan(x) {
    const neg = x < 0; let t = neg ? -x : x, id = -1;
    if (!(t < 1e300)) return neg ? -DM_HI[3] : DM_HI[3];
    if (t >= .4375) { if (t < .6875) { id = 0; t = (2 * t - 1) / (2 + t); } else if (t < 1.1875) { id = 1; t = (t - 1) / (t + 1); } else if (t < 2.4375) { id = 2; t = (t - 1.5) / (1 + 1.5 * t); } else { id = 3; t = -1 / t; } }
    const z = t * t, w = z * z, A = DM_AT;
    const s1 = z * (A[0] + w * (A[2] + w * (A[4] + w * (A[6] + w * (A[8] + w * A[10]))))), s2 = w * (A[1] + w * (A[3] + w * (A[5] + w * (A[7] + w * A[9]))));
    const r = id < 0 ? t - t * (s1 + s2) : DM_HI[id] - ((t * (s1 + s2) - DM_LO[id]) - t);
    return neg ? -r : r;
  },
  atan2(y, x) {
    if (x > 0) return this.atan(y / x);
    if (x < 0) return y >= 0 ? this.atan(y / x) + 3.14159265358979311600 : this.atan(y / x) - 3.14159265358979311600;
    return y > 0 ? 1.57079632679489655800 : y < 0 ? -1.57079632679489655800 : 0;
  },
  hyp(x, z) { return Math.sqrt(x * x + z * z); },   // never Math.hypot (its rounding is the engine's own)
  wrap(a) { return a - 6.28318530717958623200 * Math.round(a / 6.28318530717958623200); },   // to [-pi, pi]
  // chance: an integer hash of whole numbers (Math.imul is exact everywhere) -> [0, 1)
  h(a, b, c) { return hash2(a | 0, b | 0, c | 0); },
  q(x) { return Math.round(x * 1024); },   // a number as the hash sees it: 1/1024 of a cell
};

const Lock = {
  DT: 1 / LOCK.HZ,
  n: 0,          // the last tick stepped
  f: 0,          // where the moment drawn is between tick n-1 and n (0..1)
  gt: 0, gs: 0, B: null, rate: LOCK.HZ, rtt: [], qT: 0, synced: false,
  K: Object.create(null),   // kinds
  A: new Map(),             // agents by id
  S: new Map(),             // deterministic state riders by id (synced with A + standalone riders)
  H: new Map(),             // the owner of the world: hashes by tick (to compare the guests' with)
  inpRing: Array.from({ length: LOCK_WIN }, () => ({ t: -1, evs: [] })),
  sRing: Array.from({ length: LOCK_WIN }, () => ({ t: -1, a: null, s: null })),
  hRing: new Uint32Array(LOCK_WIN),
  hTicks: new Int32Array(LOCK_WIN).fill(-1),
  seq: 0, re: 0, rollbacks: 0, live: false, J: null, asked: new Set(), sent: 0, got: 0, fixes: 0, trace: null, cap: Infinity, simWorld: null,
  reg(k, K) { this.K[k] = K; },
  // ---- the clock ----
  // the world clock in ticks: the game time of the owner of the world (the frames' dt, so a paused game stops it and a test may run it
  // faster than real time); a guest runs the owner's clock as its answers say: the quickest answer of the last eight, at the owner's
  // pace measured between answers in the guest's own game seconds
  at() { const B = this.B; return B && this.synced && this.me() !== 0 && this.net() ? B.k + (this.gs - B.t) * this.rate : this.gt; },
  reset() {
    this.A.clear(); this.S.clear(); this.H.clear();
    this.n = 0; this.f = 0; this.gt = 0; this.gs = 0; this.B = null; this.rate = LOCK.HZ; this.rtt = [];
    this.synced = false; this.J = null; this.seq = 0; this.rollbacks = 0; this.live = true; this.asked.clear();
    for (let i = 0; i < LOCK_WIN; i++) {
      this.inpRing[i] = { t: -1, evs: [] };
      this.sRing[i] = { t: -1, a: null, s: null };
    }
    this.inpRing[0] = { t: 0, evs: [] };
    this.hRing.fill(0);
    this.hTicks.fill(-1);
    if (typeof SimState !== 'undefined') {
      SimState.reset();
      SimState.capture(this.simWorld || null);
      SimState.snapshot(0);
    }
    this.saveSnap(0);
    this.hashTick(0);
  },
  stop() { for (const a of this.A.values()) this.unview(a); this.A.clear(); this.S.clear(); this.live = false; },
  me() { return typeof Net !== 'undefined' && Net.role === 'guest' ? Net.pid : 0; },
  net() { return typeof Net !== 'undefined' && !!Net.role && (Net.role === 'guest' ? Net.inWorld : Net.peers.size > 0); },
  // the agent's decisions are made on this device: its owner, or the owner of the world for an owner who has left
  mine(a) { const me = this.me(); return a.o === me || me === 0 && a.o !== 0 && !(typeof Net !== 'undefined' && Net.role && Net.players.has(a.o)); },
  // ---- every frame: step to the tick of the clock, then draw ----
  tick(dt) {
    if (!this.live) return;
    if (this.J) { this.join(this.J); this.J = null; }
    const g = Math.min(Math.max(dt || 0, 0), .25);
    this.gs += g; this.gt += g * LOCK.HZ;
    const T = this.at(); if (T > this.gt) this.gt = T;   // (a guest that loses the owner goes on from the owner's time)
    let to = Math.floor(T); if (to - this.n > LOCK.burst) to = this.n + LOCK.burst;   // far behind: caught up over a few frames
    if (to > this.cap) to = this.cap;   // (pictures: every device stops at one tick)
    while (this.n < to) this.step(this.n + 1);
    this.f = clamp(this.at() - this.n, 0, 1);
    for (const a of this.A.values()) { const K = this.K[a.k]; if (K && K.view && !a.gone) K.view(a, this.f); }
    this.netTick();
  },
  step(t) {
    this.n = t;
    const idx = ((t % LOCK_WIN) + LOCK_WIN) % LOCK_WIN;
    const slot = this.inpRing[idx];
    const tickEvs = slot && slot.t === t ? slot.evs : null;
    if (!slot || slot.t !== t) this.inpRing[idx] = { t, evs: [] };

    for (const a of [...this.A.values()]) {
      while (a.at < t) this.adv(a, a.at + 1);
      if (a.gone && t - a.gone > LOCK.keep) { this.A.delete(a.id); this.S.delete(a.id); this.unview(a); }
      else if (a.s && !a.gone) this.S.set(a.id, a.s);
      else this.S.delete(a.id);
    }

    // Step standalone deterministic riders registered directly in Lock.S
    for (const [id, s] of this.S) {
      if (!s || this.A.has(id)) continue;
      if (tickEvs) {
        for (let i = 0; i < tickEvs.length; i++) {
          const e = tickEvs[i];
          if (e.a !== id || !e.d || typeof e.d !== 'object') continue;
          for (const k in e.d) {
            const v = e.d[k];
            if (typeof v !== 'number' || !Number.isFinite(v)) continue;
            if (k === 'dvx') s.vx = (s.vx || 0) + v;
            else if (k === 'dvy') s.vy = (s.vy || 0) + v;
            else if (k === 'dvz') s.vz = (s.vz || 0) + v;
            else s[k] = v;
          }
        }
      }
      if (s.r) this.ride(s, this.DT);
      else if ('vx' in s || 'vy' in s || 'vz' in s) {
        s.x = (s.x || 0) + (s.vx || 0) * this.DT;
        if ('y' in s || 'vy' in s) s.y = (s.y || 0) + (s.vy || 0) * this.DT;
        s.z = (s.z || 0) + (s.vz || 0) * this.DT;
      }
    }

    this.hashTick(t);
    if (typeof SimState !== 'undefined') {
      SimState.capture(this.simWorld || null);
      SimState.snapshot(t);
    }
    this.saveSnap(t);
    if (this.trace && this.trace.size > 6000) this.trace.delete(this.trace.keys().next().value);
  },
  // Save Lock.A + Lock.S rider state into the 64-tick snapshot ring
  saveSnap(t) {
    const idx = ((t % LOCK_WIN) + LOCK_WIN) % LOCK_WIN;
    const am = new Map(), sm = new Map();
    for (const [id, a] of this.A) {
      am.set(id, {
        id: a.id, k: a.k, o: a.o, t0: a.t0,
        s: a.s && this.copy(a.s), p: a.p && this.copy(a.p),
        at: a.at, gone: a.gone, ev: a.ev
      });
    }
    for (const [id, s] of this.S) {
      if (s && !this.A.has(id)) sm.set(id, this.copy(s));
    }
    this.sRing[idx] = { t, a: am, s: sm };
  },
  hasSnap(t) {
    if (t < 0) return false;
    const idx = ((t % LOCK_WIN) + LOCK_WIN) % LOCK_WIN;
    const sn = this.sRing[idx];
    if (!sn || sn.t !== t) return false;
    if (typeof SimState !== 'undefined' && !SimState.hasSnapshot(t)) return false;
    return true;
  },
  // one tick of one agent: its events of that tick, then its rule
  adv(a, t) {
    const K = this.K[a.k], E = a.ev;
    while (a.i < E.length && E[a.i].t <= t) this.apply(a, E[a.i++], K, t);
    a.p = a.s && this.copy(a.s);
    if (a.s && K && K.step(a.s, a, t) === 'end') { a.s = null; a.gone = t; this.unview(a); }   // (a rule may end its agent: the same tick everywhere)
    a.at = t;
    if (this.trace) { let m = this.trace.get(t); if (!m) this.trace.set(t, m = new Map()); if (a.s) m.set(a.id, this.hashOf(a)); else m.delete(a.id); }
    if (t % LOCK.cp === 0) { a.cp.push([t, a.s && this.copy(a.s)]); this.trim(a); }
    if (this.re && t % LOCK.hash === 0) {
      const H = this.H.get(t);
      if (H) { if (a.s) { H.h.set(a.id, this.hashOf(a)); H.s.set(a.id, this.copy(a.s)); } else H.h.delete(a.id); }
    }
  },
  apply(a, e, K, t) {
    if (e.k === 'new') { a.s = K.make(e.d.d || {}, a, e); a.gone = 0; }
    else if (e.k === 'end') { if (a.s && !a.gone) { a.s = null; a.gone = t; this.unview(a); } }
    else if (a.s && K.on) K.on(a.s, e, a);
  },
  copy(s) { return Object.assign({}, s); },
  trim(a) {
    const old = this.n - LOCK.keep; while (a.cp.length > 2 && a.cp[1][0] < old) a.cp.shift();
    const t0 = a.cp[0][0]; let k = 0; while (k < a.i && a.ev[k].t <= t0) k++; if (k) { a.ev.splice(0, k); a.i -= k; }
  },
  // ---- events & deterministic rollback ----
  // Record an input/event in inpRing at tick; returns true if the tick's inputs changed from predicted/empty
  _recInp(tick, e) {
    const idx = ((tick % LOCK_WIN) + LOCK_WIN) % LOCK_WIN;
    let slot = this.inpRing[idx];
    if (!slot || slot.t !== tick) slot = this.inpRing[idx] = { t: tick, evs: [] };
    const evs = slot.evs;
    for (let i = 0; i < evs.length; i++) {
      const x = evs[i];
      if (!x.pred && x.o === e.o && x.n === e.n && x.n > 0) return false;
      if (x.pred && x.a === e.a && x.o === e.o && x.k === e.k) {
        if (JSON.stringify(x.d) === JSON.stringify(e.d)) { x.pred = false; x.n = e.n; return false; }
        evs.splice(i, 1);
        break;
      }
    }
    let j = evs.length;
    while (j > 0 && this.ord(evs[j - 1], e) > 0) j--;
    evs.splice(j, 0, e);
    return true;
  },
  _insAgentEv(e) {
    let a = this.A.get(e.a);
    if (!a) {
      if (e.k === 'new' && this.K[e.d && e.d.k]) {
        a = { id: e.a, k: e.d.k, o: e.o, t0: e.t, s: null, p: null, ev: [], i: 0, cp: [[e.t - 1, null]], at: Math.min(e.t - 1, this.n), gone: 0, v: null };
        this.A.set(e.a, a);
      } else if (this.S.has(e.a)) {
        return { rider: true };
      } else {
        return null;
      }
    }
    const E = a.ev;
    if (E.some(x => !x.pred && x.o === e.o && x.n === e.n && x.n > 0)) return null;
    for (let i = E.length - 1; i >= 0; i--) {
      const x = E[i];
      if (x.pred && x.t === e.t && x.o === e.o && x.k === e.k) { E.splice(i, 1); if (i < a.i) a.i--; }
    }
    let j = E.length;
    while (j > 0 && this.ord(E[j - 1], e) > 0) j--;
    E.splice(j, 0, e);
    if (e.t > a.at && j < a.i) a.i = j;
    return a;
  },
  // Restore SimState + Lock.S + Lock.A to before `tick`, replay `tick .. currentTick`, recompute hashTick and apply state
  rollbackTo(tick) {
    const cur = this.n;
    const want = tick | 0;
    if (want > cur) return false;
    let base = want - 1;
    if (!this.hasSnap(base)) {
      if (this.hasSnap(want)) base = want;
      else return false;
    }
    const snap = this.sRing[((base % LOCK_WIN) + LOCK_WIN) % LOCK_WIN];
    if (typeof SimState !== 'undefined') {
      SimState.restore(base);
      SimState.apply(this.simWorld || null, true);
    }

    for (const [id, sa] of snap.a) {
      if (!this.A.has(id)) {
        this.A.set(id, {
          id: sa.id, k: sa.k, o: sa.o, t0: sa.t0,
          s: null, p: null, ev: sa.ev || [], i: 0, cp: [[base, sa.s && this.copy(sa.s)]], at: base, gone: sa.gone, v: null
        });
      }
    }
    for (const [id, a] of this.A) {
      const sa = snap.a.get(id);
      if (sa) {
        a.s = sa.s ? this.copy(sa.s) : null;
        a.p = sa.p ? this.copy(sa.p) : null;
        a.gone = sa.gone && sa.gone <= base ? sa.gone : 0;
        a.at = sa.at;
        while (a.cp.length > 1 && a.cp[a.cp.length - 1][0] > base) a.cp.pop();
        if (a.cp.length === 1 && a.cp[0][0] > base) a.cp[0] = [base, a.s && this.copy(a.s)];
        a.i = 0; while (a.i < a.ev.length && a.ev[a.i].t <= a.at) a.i++;
      } else {
        a.s = null; a.p = null; a.gone = 0;
        a.at = Math.max(base, a.t0 - 1);
        a.cp = [[a.t0 - 1, null]];
        a.i = 0; while (a.i < a.ev.length && a.ev[a.i].t <= a.at) a.i++;
      }
    }

    const addedRiders = [];
    for (const [id, s] of this.S) if (!this.A.has(id) && !snap.s.has(id)) addedRiders.push([id, s]);
    this.S.clear();
    for (const [id, a] of this.A) if (a.s && !a.gone) this.S.set(id, a.s);
    for (const [id, st] of snap.s) this.S.set(id, this.copy(st));
    for (const [id, st] of addedRiders) this.S.set(id, st);

    this.n = base;
    this.rollbacks++;
    this.re++;
    try {
      for (let u = base + 1; u <= cur; u++) this.step(u);
    } finally {
      this.re--;
    }
    if (typeof SimState !== 'undefined') SimState.apply(this.simWorld || null, !this.simWorld);
    return true;
  },
  // Handle an arriving input/command stamped for `tick` (triggers deterministic rollback-and-replay when tick <= this.n)
  onLateInput(tick, ev, mine = false) {
    const t = tick | 0;
    if (!(t > 0) || !ev || typeof ev !== 'object') return false;
    const id = typeof ev.a === 'string' ? ev.a : typeof ev.id === 'string' ? ev.id : '';
    if (!id) return false;
    if (!this.A.has(id) && !this.S.has(id) && !(ev.k === 'new' && this.K[ev.d && ev.d.k])) return false;
    const e = {
      t,
      o: ev.o != null ? ev.o | 0 : (mine ? this.me() : 0),
      n: ev.n != null ? ev.n | 0 : ++this.seq,
      a: id,
      k: ev.k || 'in',
      d: ev.d === undefined ? 0 : ev.d
    };
    const changed = this._recInp(t, e);
    const a = this._insAgentEv(e);
    if (!changed && !a) return false;
    if (mine) this.send([e]); else this.got++;
    if (t <= this.n) {
      if (this.hasSnap(t - 1) || this.hasSnap(t)) return this.rollbackTo(t);
      if (a && !a.rider) {
        if (t <= a.at) this.back(a, t);
        if (a.at < this.n) { this.re++; try { while (a.at < this.n) this.adv(a, a.at + 1); } finally { this.re--; } }
        return true;
      }
      return false;
    }
    if (a && !a.rider && a.at < this.n) { this.re++; try { while (a.at < this.n) this.adv(a, a.at + 1); } finally { this.re--; } }
    return false;
  },
  // Record a local predicted input at `tick` (if authoritative network input matches, no rollback is needed)
  predictInput(tick, ev) {
    const t = tick | 0;
    if (!(t > 0) || !ev || typeof ev !== 'object') return false;
    const id = typeof ev.a === 'string' ? ev.a : typeof ev.id === 'string' ? ev.id : '';
    if (!id) return false;
    const e = { t, o: ev.o != null ? ev.o | 0 : 0, n: 0, a: id, k: ev.k || 'in', d: ev.d === undefined ? 0 : ev.d, pred: true };
    this._recInp(t, e);
    this._insAgentEv(e);
    return true;
  },
  // a decision of this device: agent id, kind of event, data; at — the tick (default: now + lead when playing together, the next tick alone)
  ev(id, k, d, at) {
    const e = { t: Math.max(this.n + 1, at != null ? at | 0 : this.n + 1 + (this.net() ? LOCK.lead : 0)), o: this.me(), n: ++this.seq, a: id, k, d: d == null ? 0 : d };
    this.put(e, true); return e;
  },
  // a new agent of kind k (its owner: this device), made from d; returns its id
  add(k, d, id, at) { id = id || this.me() + '.' + k + '.' + (this.seq + 1); this.ev(id, 'new', { k, d }, at); return id; },
  end(id, at) { const a = this.A.get(id); if (a && !a.gone) this.ev(id, 'end', 0, at); },
  // an event from here or from the net: into its agent's list in order; a late one steps back and replays
  put(e, mine, deferRb) {
    if (!e || typeof e.a !== 'string' || !(e.t > 0)) return false;
    if (!this.A.has(e.a) && !this.S.has(e.a) && (e.k !== 'new' || !this.K[e.d && e.d.k])) return false;
    const t = e.t | 0;
    const changed = this._recInp(t, e);
    const a = this._insAgentEv(e);
    if (!a && !changed) return false;
    if (mine) this.send([e]); else this.got++;
    if (t <= this.n) {
      if (deferRb) return true;
      if (this.hasSnap(t - 1)) return this.rollbackTo(t);
      if (a && !a.rider) {
        if (t <= a.at) this.back(a, t);
        if (a.at < this.n) { this.re++; try { while (a.at < this.n) this.adv(a, a.at + 1); } finally { this.re--; } }
      }
      return true;
    }
    if (a && !a.rider && a.at < this.n) { this.re++; try { while (a.at < this.n) this.adv(a, a.at + 1); } finally { this.re--; } }
    return false;
  },
  ord(x, y) { return x.t - y.t || x.o - y.o || x.n - y.n; },
  // step agent a back to before tick t and forward again to where it was (fallback beyond the 64-tick SimState window)
  back(a, t) {
    let c = a.cp.length - 1; while (c > 0 && a.cp[c][0] >= t) c--;
    const cp = a.cp[c]; if (cp[0] >= t) { this.ask(a); return; }   // older than every checkpoint: the owner of the world puts it right
    const end = a.at; a.cp.length = c + 1; a.s = cp[1] && this.copy(cp[1]); a.at = cp[0]; if (a.gone > cp[0]) a.gone = 0;
    a.i = 0; while (a.i < a.ev.length && a.ev[a.i].t <= a.at) a.i++;
    this.re++; try { for (let u = a.at + 1; u <= end; u++) this.adv(a, u); } finally { this.re--; }
    if (a.s && !a.gone) this.S.set(a.id, a.s); else this.S.delete(a.id);
  },
  // ---- the check ----
  // the hash of a state as the check sees it (null: gone)
  hashOf(a, s) {
    if (s === undefined) s = a.s; if (!s) return 1; const K = this.K[a.k], v = K && K.hash ? K.hash(s) : this.vals(s);
    let h = 0x811c9dc5 | 0;
    for (const x of v) {
      const q = typeof x === 'number' ? Dm.q(x) : typeof x === 'string' ? x.length * 131 + (x.charCodeAt(0) | 0) : 0;
      h = Math.imul(h ^ (q | 0), 16777619);
      h = Math.imul(h ^ (Math.floor(q / 4294967296) | 0), 16777619);
    }
    return h >>> 0;
  },
  vals(s) { const out = []; for (const k of Object.keys(s).sort()) { const x = s[k]; out.push(Array.isArray(x) ? x.length : x); } return out; },
  // the state of agent a after tick k (undefined: not known any more, or not born yet)
  stAt(a, k) {
    if (a.at === k) return a.s || (a.gone ? null : undefined);
    for (let c = a.cp.length - 1; c >= 0; c--) if (a.cp[c][0] === k) return a.cp[c][1] || (a.gone && a.gone <= k ? null : undefined);
    return undefined;
  },
  hashes(k) { const out = []; for (const a of this.A.values()) { const s = this.stAt(a, k); if (s) out.push([a.id, this.hashOf(a, s)]); } return out; },
  // Recomputes and stores deterministic per-tick digest; on LOCK.hash periods runs owner/guest desync verification
  hashTick(t) {
    const idx = ((t % LOCK_WIN) + LOCK_WIN) % LOCK_WIN;
    const pairs = [];
    for (const a of this.A.values()) {
      const s = t === this.n ? (a.gone ? null : a.s) : this.stAt(a, t);
      if (s) pairs.push([a.id, this.hashOf(a, s)]);
    }
    for (const [id, s] of this.S) {
      if (s && !this.A.has(id)) pairs.push([id, this.hashOf({ k: '' }, s)]);
    }
    pairs.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    let dg = Math.imul((0x811c9dc5 ^ (t | 0)) | 0, 16777619);
    for (let p = 0; p < pairs.length; p++) {
      const id = pairs[p][0], h = pairs[p][1];
      for (let i = 0; i < id.length; i++) dg = Math.imul(dg ^ id.charCodeAt(i), 16777619);
      dg = Math.imul(dg ^ (h | 0), 16777619);
    }
    const u = dg >>> 0;
    this.hRing[idx] = u;
    this.hTicks[idx] = t;

    if (this.net()) {
      if (this.me() === 0) {
        if (t % LOCK.hash === 0) {
          const h = this.hashes(t);
          this.H.set(t, { h: new Map(h), s: new Map([...this.A.values()].map(a => [a.id, a.s && this.copy(a.s)])) });
          for (const k of this.H.keys()) if (k < t - LOCK.keep) this.H.delete(k);
        }
      } else if (!this.re && this.synced && t % LOCK.hash === LOCK.hash / 2 && t > LOCK.hash) {
        const k = t - LOCK.hash / 2;
        this.tx({ t: 'Lh', k, h: this.hashes(k) });
      }
    }
    return u;
  },
  hashAt(t) {
    const idx = ((t % LOCK_WIN) + LOCK_WIN) % LOCK_WIN;
    return this.hTicks[idx] === t ? this.hRing[idx] >>> 0 : this.hashTick(t);
  },
  // the owner of the world: a guest's hashes at tick k against its own; whatever differs goes back as state
  hashIn(P, o) {
    const mine = this.H.get(o.k); if (!mine || !Array.isArray(o.h)) return;
    const theirs = new Map(o.h.filter(x => Array.isArray(x)).map(x => [String(x[0]), x[1] >>> 0])), fix = [], x = [];
    for (const [id, h] of mine.h) if (theirs.get(id) !== h) fix.push(id);
    for (const id of theirs.keys()) if (!mine.h.has(id)) x.push(id);
    if (fix.length || x.length) { this.fixes++; Net.tx(P, { t: 'Ls', k: o.k, a: fix.map(id => this.pack1(this.A.get(id), o.k, mine.s.get(id))).filter(Boolean), x }); }
  },
  pack1(a, k, s) { return a && [a.id, a.k, a.o, a.t0, s === undefined ? a.s : s, a.ev.filter(e => e.t > k), a.gone]; },
  // a guest: the owner's state of these agents at tick k; step them forward from there
  load(k, list, drop) {
    for (const id of drop || []) { const a = this.A.get(id); if (a) { this.A.delete(id); this.S.delete(id); this.unview(a); } }
    for (const r of list || []) {
      if (!Array.isArray(r) || typeof r[0] !== 'string' || !this.K[r[1]]) continue;
      const [id, kd, o, t0, s, ev, gone] = r; let a = this.A.get(id);
      if (!a) { a = { id, k: kd, o, t0, s: null, p: null, ev: [], i: 0, cp: [], at: k, gone: 0, v: null }; this.A.set(id, a); }
      const keep = a.ev.filter(e => e.t > k), E = (Array.isArray(ev) ? ev : []).slice();
      for (const e of keep) if (!E.some(x => x.o === e.o && x.n === e.n)) E.push(e);
      E.sort((x, y) => this.ord(x, y));
      a.o = o; a.t0 = t0; a.s = s ? this.copy(s) : null; a.gone = gone && gone <= k ? gone : 0;
      a.ev = E; a.i = 0; a.cp = [[k, a.s && this.copy(a.s)]]; a.at = k;
      if (a.gone) this.unview(a);
      for (let u = k + 1; u <= this.n; u++) this.adv(a, u);
      if (a.s && !a.gone) this.S.set(a.id, a.s); else this.S.delete(a.id);
    }
    if (typeof SimState !== 'undefined') {
      SimState.capture(this.simWorld || null);
      SimState.snapshot(this.n);
    }
    this.saveSnap(this.n);
  },
  ask(a) { if (this.me() !== 0) this.tx({ t: 'Lw', a: a.id }); },
  unview(a) { const K = this.K[a.k]; if (K && K.gone) try { K.gone(a); } catch (e) { console.error('lock gone', e); } a.v = null; },
  // ---- the wire (81_net.js passes the messages that start with L here) ----
  tx(o) { if (!this.net()) return; if (Net.role === 'host') Net.cast(o); else { const P = Net.peers.get('host'); if (P && P.open) Net.tx(P, o); } },
  send(E) { if (this.net()) { this.sent += E.length; this.tx({ t: 'Le', e: E }); } },
  // ---- what an agent needs that is too big for its events (the builders' list of work): every device works it out from what it already
  // has and checks it by the hash the event carries; a device that cannot (it came in later) asks for a copy once. The owner of the world
  // answers when it has one, else passes the question to the agent's owner and the answer back. Kind hooks: blob(a, h) -> bytes or null,
  // blobIn(a, h, bytes) ----
  want(id, h) {
    const a = this.A.get(id), k = id + '|' + h; if (!a || this.asked.has(k) || !this.net()) return; this.asked.add(k);
    if (this.me() !== 0) this.tx({ t: 'Lj', a: id, h }); else { const P = this.peer(a.o); if (P) Net.tx(P, { t: 'Lj', a: id, h, f: 0 }); }
  },
  peer(pid) { for (const P of Net.peers.values()) if (P.pid === pid && P.ready) return P; return null; },
  blob(P, o, pid) {
    const a = this.A.get(String(o.a)), K = a && this.K[a.k], h = o.h >>> 0, b = K && K.blob ? K.blob(a, h) : null;
    if (Net.role === 'host') { if (b) Net.tx(P, { t: 'LJ', a: a.id, h }, b); else { const Q = a && this.peer(a.o); if (Q && Q !== P) Net.tx(Q, { t: 'Lj', a: a.id, h, f: pid }); } }
    else if (b) Net.tx(P, { t: 'LJ', a: a.id, h, f: o.f | 0 }, b);
  },
  blobIn(P, o, bin) {
    if (Net.role === 'host' && o.f) { const Q = this.peer(o.f | 0); if (Q) Net.tx(Q, { t: 'LJ', a: o.a, h: o.h }, bin); return; }
    const a = this.A.get(String(o.a)), K = a && this.K[a.k]; if (K && K.blobIn && bin && bin.length) K.blobIn(a, o.h >>> 0, bin);
  },
  // a message; pid — who sent it (the owner of the world passes events on to everybody else); bin — its bytes
  rx(P, o, pid, bin) {
    if (!this.live) return;
    if (o.t === 'Le' && Array.isArray(o.e)) {
      const E = o.e.filter(e => e && typeof e === 'object').slice(0, 64);
      if (Net.role === 'host') for (const e of E) e.o = pid;   // a guest speaks for itself only
      let minRb = Infinity;
      for (const e of E) if (this.put(e, false, true) && e.t < minRb) minRb = e.t | 0;
      if (minRb <= this.n) {
        if (this.hasSnap(minRb - 1)) this.rollbackTo(minRb);
        else {
          for (const e of E) if (e.t <= this.n) {
            const a = this.A.get(e.a);
            if (a) {
              if (e.t <= a.at) this.back(a, e.t);
              if (a.at < this.n) { this.re++; try { while (a.at < this.n) this.adv(a, a.at + 1); } finally { this.re--; } }
            }
          }
        }
      }
      if (Net.role === 'host') Net.cast({ t: 'Le', e: E }, null, P);
    }
    else if (o.t === 'Li' && o.e && typeof o.e === 'object') {
      const ev = Object.assign({}, o.e);
      const tk = o.k != null ? o.k | 0 : ev.t | 0;
      if (Net.role === 'host') ev.o = pid;
      this.onLateInput(tk, ev, false);
      if (Net.role === 'host') Net.cast({ t: 'Li', k: tk, e: ev }, null, P);
    }
    else if (o.t === 'Lh' && Net.role === 'host') this.hashIn(P, o);
    else if (o.t === 'Lw' && Net.role === 'host') { const a = this.A.get(String(o.a)); if (a) Net.tx(P, { t: 'Ls', k: this.n, a: [this.pack1(a, this.n)], x: [] }); }
    else if (o.t === 'Ls' && Net.role === 'guest') this.load(o.k | 0, o.a, o.x);
    else if (o.t === 'Lj') this.blob(P, o, pid);
    else if (o.t === 'LJ') this.blobIn(P, o, bin);
  },
  // the clock: a guest asks, the owner answers at once (81_net.js frame, ahead of the queue of messages)
  netTick() {
    if (!this.net() || Net.role !== 'guest') return;
    const t = now(), every = this.rtt.length < 5 ? 300 : LOCK.sync; if (t - this.qT < every) return; this.qT = t;
    const P = Net.peers.get('host'); if (P && P.open) Net.tx(P, { t: 'Lq', a: t });
  },
  ans(o) { return { t: 'Lr', a: o.a, k: this.at(), n: this.n }; },
  sync(o) {
    const rtt = now() - o.a, t = this.gs; if (!(rtt >= 0 && rtt < 5000) || typeof o.k !== 'number') return;
    const R = this.rtt; R.push([rtt, o.k + rtt / 2000 * LOCK.HZ, t]); if (R.length > 8) R.shift();
    const q = R[Math.max(0, R.length - 4)];
    if (R.length >= 3 && t - q[2] > 1.5) {
      const r = (R[R.length - 1][1] - q[1]) / (t - q[2]);
      if (r >= 0) this.rate = clamp(this.rate * .5 + r * .5, 0, LOCK.HZ * 1.5);
    }
    const b = R.reduce((x, y) => y[0] < x[0] ? y : x), want = b[1] + (t - b[2]) * this.rate;
    const cur = this.synced && this.B ? this.at() : want, d = want - cur;
    this.B = { k: cur + (Math.abs(d) > LOCK.late ? d : d * .3), t }; this.synced = true;
  },
  // a guest that comes in: the agents as the owner had them (the message 'w' carries Lock.pack())
  pack() { return { n: this.n, a: [...this.A.values()].map(a => this.pack1(a, a.at, a.s)) }; },
  join(J) {
    if (!J || !Array.isArray(J.a)) return; this.n = Math.max(this.n, J.n | 0); this.gt = Math.max(this.gt, this.n);
    for (const a of this.A.values()) this.unview(a); this.A.clear(); this.S.clear();
    this.load(this.n, J.a.map(r => (r[5] = Array.isArray(r[5]) ? r[5] : [], r)));
  },
  // ---- a vehicle along a way: the rule every service car shares ----
  // A way: [x0, z0, x1, z1, ...] in cells, on a 1/8 grid (whole binary fractions: the same numbers everywhere). Its lengths are worked out
  // once (Lock.line, cached by the array). Rider state fields: r (way), s (along it), v, V (cruise), ac, br (cells/s^2), h (1: stop).
  // e: points closer than e cells to the line through their neighbours are left out
  way(pts, e) { const out = []; for (const p of e ? this.thin(pts, e) : pts) out.push(Math.round(p[0] * 8) / 8, Math.round(p[1] * 8) / 8); return out; },
  thin(P, e) {
    const n = P.length; if (n < 3) return P; const keep = new Uint8Array(n), st = [0, n - 1]; keep[0] = keep[n - 1] = 1;
    while (st.length) {
      const b = st.pop(), a = st.pop(), ax = P[a][0], az = P[a][1], dx = P[b][0] - ax, dz = P[b][1] - az, L = Math.sqrt(dx * dx + dz * dz); let k = -1, dm = e;
      for (let i = a + 1; i < b; i++) {
        const px = P[i][0] - ax, pz = P[i][1] - az, d = L > 0 ? Math.abs(px * dz - pz * dx) / L : Math.sqrt(px * px + pz * pz);
        if (d > dm) { dm = d; k = i; }
      }
      if (k > 0) { keep[k] = 1; st.push(a, k, k, b); }
    }
    return P.filter((p, i) => keep[i]);
  },
  _L: new WeakMap(),
  line(r) {
    if (!r || r.length < 2) return null; let l = this._L.get(r); if (l) return l;
    const n = r.length >> 1, C = new Float64Array(n);
    for (let i = 1; i < n; i++) C[i] = C[i - 1] + Dm.hyp(r[2 * i] - r[2 * i - 2], r[2 * i + 1] - r[2 * i - 1]);
    l = { r, C, n, L: C[n - 1] }; this._L.set(r, l); return l;
  },
  // the point at s and the unit direction of the way there: into o ({ x, z, dx, dz, i })
  pt(l, s, o) {
    const r = l.r, C = l.C; o = o || {};
    if (l.n < 2) { o.x = r[0]; o.z = r[1]; o.dx = 0; o.dz = 1; o.i = 0; return o; }
    s = s < 0 ? 0 : s > l.L ? l.L : s; let lo = 0, hi = l.n - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C[m] <= s) lo = m; else hi = m - 1; }
    const ax = r[2 * lo], az = r[2 * lo + 1], bx = r[2 * lo + 2], bz = r[2 * lo + 3], d = C[lo + 1] - C[lo], f = d > 0 ? (s - C[lo]) / d : 0;
    o.x = ax + (bx - ax) * f; o.z = az + (bz - az) * f; o.dx = d > 0 ? (bx - ax) / d : 0; o.dz = d > 0 ? (bz - az) / d : 1; o.i = lo; return o;
  },
  _a: {}, _b: {},
  // the speed a car may have at s: slower before a bend (the angle between the way here and LOCK_LOOK ahead) and before the end
  limit(l, s, V, br) {
    const a = this.pt(l, s, this._a), b = this.pt(l, s + 14, this._b);
    const db = Math.abs(Dm.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz)), rest = l.L - s;
    return rest <= .05 ? 0 : Math.min(V * Math.max(.35, 1 - db * .55), Math.sqrt(2 * br * .7 * Math.max(0, rest)) + 1);
  },
  ride(s, dt) {
    const l = this.line(s.r); if (!l) return;
    const tv = s.h ? 0 : this.limit(l, s.s, s.V, s.br);
    s.v = s.v < tv ? Math.min(tv, s.v + s.ac * dt) : Math.max(tv, s.v - s.br * dt);
    s.s = Math.min(l.L, s.s + s.v * dt);
  },
  // where a rider is drawn: between the tick before and this one
  drawn(a, f) { const p = a.p || a.s, s = a.s; return p && s && p.r === s.r ? p.s + (s.s - p.s) * f : s ? s.s : 0; },
  // dead reckoning: the owner's body is at sb with speed vb on the agent's way; tell everybody when the rule has it elsewhere
  reckon(a, sb, vb, ds, dv, x) {
    if (!a || !a.s || !this.mine(a) || this.re) return false;
    const s = a.s, f = this.f * this.DT;
    let off = Math.abs(s.s - s.v * (this.DT - f) - sb) > (ds || 1.5) || Math.abs(s.v - vb) > (dv || 3);
    if (!off && x) for (const k in x) if (Math.abs((s[k] || 0) - x[k]) > .3) { off = true; break; }
    if (!off || a.rk && this.n - a.rk < 3) return false; a.rk = this.n + 1;
    this.ev(a.id, 'at', Object.assign({ s: Math.round((sb + vb * (this.DT - f)) * 64) / 64, v: Math.round(vb * 64) / 64 }, x), this.n + 1);
    return true;
  },
  // the `at` event of a rider (and the other numbers it carries)
  onAt(s, e) {
    if (e.k === 'at' && e.d) {
      for (const k in e.d) if (typeof e.d[k] === 'number' && Number.isFinite(e.d[k])) s[k] = e.d[k];
      return true;
    }
    return false;
  },
};
