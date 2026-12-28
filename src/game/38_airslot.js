// ---------- the timetable of an airport is made as one: no two aircraft share ground ----------
// An aircraft of a route is wherever the clock puts it (Air.when), so on the day nobody can wait for anybody: the waiting is put into
// the timetable, as for the ships of a harbour (Ships.slot, 77_ship.js). What is asked of a timetable:
//   · the outlines of two aircraft (AIR_K.box: fuselage, wings, tailplane; Outline.hit, 30_outline.js) never come nearer than AIR_GAP
//     while either of them moves: on the stands, behind them, on the taxiway and its connectors;
//   · the runway holds one aircraft at a time: from AIR_RWB seconds before it touches down until it is off the strip (AIR_HOLD from the
//     centre line, the holding point), from the moment it comes onto the strip to line up until AIR_RWA seconds after it has lifted off
//     (the separation of the runway in ICAO Doc 4444, 7.10: no landing over the threshold and no take-off begun before the one before
//     has left the runway).
// HOW. Every route of the world goes round in a whole number of AIR_P0 (Air.raw), its two aircraft half a round trip apart, so what an
// airport sees of a route repeats every half of its round trip: a profile (prof), the poses of its aircraft on the ground of that
// airport sample by sample. The start of a route (ph) is the one number left free, and it counts at both of its airports. The routes
// are put in one after another (the periodic event scheduling problem of Serafini and Ukovich, 1989, solved by insertion; the routing
// of aircraft on the ground one after another, each round the time windows of those before it: Ravizza, Atkin and Burke, 2013): a
// route takes the first start, from the one its hash gives, AIR_SLOT seconds at a time, at which it meets none of the routes of its
// two airports that went in before it (fits).
// THE ORDER is what keeps it local: the airports are endless, a route shares its airports with up to six others and those with six
// more. A route along a row of regions has the rank of its western end's column mod 4, one along a column 4 + its northern end's row
// mod 4. A route is at most AIR_HOP = 3 regions long, so two routes of one kind that meet at an airport never have the same rank, and
// a route waits only for neighbours of a lower rank (before): the chain of what must be known first ends within three airports along
// its row or column, for every seed.
// Where the ground of a busy airport is given out nearly whole, a route that finds no start in steps of AIR_SLOT looks again in steps of
// AIR_FINE (AIR_FINE_GW), as the ships of a harbour do that go between trains (SHIP_FINE): the gaps left over are shorter than AIR_SLOT.
// A route that finds no start at all is not flown (out: 1; tools/airground.test.mjs counts them and holds a floor on what flies).
// The parked aircraft of the pilots (AIR_PU) stand still for ever and are part of every profile's check (park).
const AIR_P0 = 900, AIR_GMIN = AIR_GATE, AIR_SLOT = 5, AIR_GAP = 5, AIR_RWB = 10, AIR_RWA = 6, AIR_HOLD = 5, AIR_FINE = 1, AIR_FINE_GW = 152;
Object.assign(Air, {
  rank(R) { return R.k ? 4 + ((R.A.rz % 4) + 4) % 4 : ((R.A.rx % 4) + 4) % 4; },
  // the routes of airport X, with or without their place in the timetable (the facts: Air.raw)
  at4(T, X) { const o = []; for (let k = 0; k < 4; k++) { const O = k < 2 ? X : this.nb(T, X, k), Q = O ? this.raw(T, O, k % 2) : null; if (Q) o.push(Q); } return o; },
  // the routes that share an airport with R and are put into the timetable before it
  before(T, R) { const r = this.rank(R), o = []; for (const X of [R.A, R.B]) for (const Q of this.at4(T, X)) if (Q !== R && this.rank(Q) < r) o.push(Q); return o; },
  kind(ty) { const K = AIR_K[ty]; if (!K.r) K.r = Outline.reach(K.box); return K; },
  // ---- a piece at a time (Plane.scan, Plane.grow: a region, the two flights of a route or its place take tens of milliseconds) ----
  // the regions from X in direction k are known up to the next airport; else one more of them is worked out (→ false)
  near(T, X, k) {
    const M = X.dock ? T._dock : T._air, S = X.dock ? this.dsite : this.site;
    for (let j = 1; j <= AIR_HOP; j++) { const rx = X.rx + AIR_DIR[k][0] * j, rz = X.rz + AIR_DIR[k][1] * j, B = M && M.get(this.key(rx, rz) + (X.dock ? DOCK_K : 0)); if (B === undefined) { if (!this.askRegion(T, rx, rz)) S.call(this, T, rx, rz); return false; } if (B) break; }
    return true;
  },
  // the facts of the route of X in direction k are known (Air.raw); else one piece of them is worked out (→ false)
  fact(T, X, k) {
    if (!this.near(T, X, k)) return false;
    if (k >= 2) { const B = this.nb(T, X, k); return B ? this.fact(T, B, k - 2) : true; }
    if (X.rw && X.rw[k] !== undefined) return true; this.raw(T, X, k); return false;
  },
  // ---- the places come from a worker (Facts kind 'air', 77_plane.js): the chain of a route (the flights of up to sixty routes round
  // it, a second of work) is not made in a frame. A region's fact: the places of the routes its airport and its dock own (east and
  // south), [out, ph, g] or null each, and the plain descriptors of both fields; the page then makes only the two flights it shows ----
  places(T, rx, rz) {
    const A0 = this.site(T, rx, rz), D0 = this.dok(T) ? this.dsite(T, rx, rz) : null, o = [];
    for (const A of [A0, D0]) for (let k = 0; k < 2; k++) { const R = A ? (this.route(T, A, k), A.rw[k]) : null; o.push(R ? [R.out, R.ph, R.g] : null); }
    o.push(this.plainField(A0), this.plainField(D0));
    return o;
  },
  take(T, rx, rz, r) {
    if (!r) return; const k = this.key(rx, rz), M = T._air || (T._air = new Map()), DM = T._dock || (T._dock = new Map());
    (T._airp || (T._airp = new Map())).set(k, r);
    if (r.length > 4 && !M.has(k)) M.set(k, this.fromPlain(r[4]));
    if (r.length > 5 && !DM.has(k + DOCK_K)) DM.set(k + DOCK_K, this.fromPlain(r[5]));
  },
  askRegion(T, rx, rz) {
    if (typeof Facts === 'undefined' || !Facts.w || Facts.w.T !== T || !LodPool.use(Facts.w)) return false;
    Facts.get('air', rx, rz); return true;
  },
  // the place a worker gave the route of A in direction k (0, 1), or undefined
  given(T, A, k) { const r = T._airp && T._airp.get(this.key(A.rx, A.rz)); return r ? r[(A.dock ? 2 : 0) + k] || undefined : undefined; },
  // whether the places of A's routes are told: true, undefined while a worker is at it, null where nobody tells (no workers, another
  // land, a failure there: the page makes the chain itself, a piece at a time)
  asked(T, A) {
    if (T._airp && T._airp.has(this.key(A.rx, A.rz))) return true;
    if (typeof Facts === 'undefined' || !Facts.w || Facts.w.T !== T || !LodPool.use(Facts.w)) return null;
    const r = Facts.get('air', A.rx, A.rz); return r === undefined ? undefined : r && T._airp && T._airp.has(this.key(A.rx, A.rz)) ? true : null;
  },
  // a route whose place is told: known once its two flights are made (one piece)
  told(T, A, k) { if (this.asked(T, A) === undefined) return false; this.route(T, A, k); return true; },
  // route(T, A, k) is known; else one piece of what it needs is worked out (→ false): a fact of a route of its two airports, or the
  // place of a route that goes into the timetable before it
  step(T, A, k) {
    if (!this.near(T, A, k)) return false;
    if (k < 2 && A.rt[k] === undefined && this.asked(T, A) !== null) return this.told(T, A, k);
    if (!this.fact(T, A, k)) return false;
    if (k >= 2) { const B = this.nb(T, A, k); return B ? this.step(T, B, k - 2) : true; }
    if (A.rt[k] !== undefined) return true;
    const R = A.rw[k]; if (!R) { A.rt[k] = null; return true; }
    for (const X of [R.A, R.B]) for (let j = 0; j < 4; j++) if (!this.fact(T, X, j)) return false;
    for (const Q of this.before(T, R)) if (Q.A.rt[Q.k] === undefined) { this.step(T, Q.A, Q.k); return false; }
    this.route(T, A, k); return true;
  },
  // What airport X (R.A or R.B) sees of route R in half a round trip: one aircraft leaves (d) and one comes in (a). A move is the
  // samples of the flight while the aircraft is on the ground of X or the runway is its own: n of them, AIR_H apart, each x, z,
  // heading (q) and whether the runway is its own (f: 3, else 2); it begins t0 + cg · g seconds after the start of the route (g: what
  // the route stays longer at B and shorter at A, Air.slot)
  moves(R, X) {
    const e = X === R.A ? 0 : 1; if (R.mv[e]) return R.mv[e];
    const cut = (p, k0, k1, t0, cg) => {
      const n = k1 - k0 + 1, q = new Float32Array(n * 3), f = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const k = k0 + i, v = (p.x[k] - X.x) * X.nx + (p.z[k] - X.z) * X.nz; q[i * 3] = p.x[k]; q[i * 3 + 1] = p.z[k]; q[i * 3 + 2] = p.yaw[k]; f[i] = !p.gnd[k] || v < X.tw - AIR_HOLD ? 3 : 2; }
      return { n, q, f, t0, cg };
    };
    const out = p => Math.min(p.n - 1, Math.ceil((p.tOff + AIR_RWA) / AIR_H)), inn = p => Math.max(0, Math.floor((p.tTd - AIR_RWB) / AIR_H)), ab = R.ab, ba = R.ba;
    return R.mv[e] = e ? { a: cut(ab, inn(ab), ab.n - 1, inn(ab) * AIR_H, 0), d: cut(ba, 0, out(ba), ab.dur + R.G, 1) } : { d: cut(ab, 0, out(ab), 0, 0), a: cut(ba, inn(ba), ba.n - 1, ab.dur + R.G + inn(ba) * AIR_H, 1) };
  },
  // move E of an aircraft of kind K, begun at second s, and move F (kind C, begun at u) meet, both repeating every H seconds: at one
  // moment the runway is the own of both, or their outlines come nearer than AIR_GAP
  meet(K, E, s, C, F, u, H) {
    const d = ((u - s) % H + H) % H, R2 = (K.r + C.r + AIR_GAP) ** 2;
    for (let m = -1; m <= 1; m++) {
      const o = Math.round((d + m * H) / AIR_H), i0 = Math.max(0, o), i1 = Math.min(E.n, F.n + o);
      for (let i = i0; i < i1; i++) {
        const j = i - o; if (E.f[i] === 3 && F.f[j] === 3) return true;
        const dx = F.q[j * 3] - E.q[i * 3], dz = F.q[j * 3 + 1] - E.q[i * 3 + 1]; if (dx * dx + dz * dz > R2) continue;
        if (Outline.hit(K.box, E.q[i * 3], E.q[i * 3 + 1], E.q[i * 3 + 2], C.box, F.q[j * 3], F.q[j * 3 + 1], F.q[j * 3 + 2], AIR_GAP)) return true;
      }
    }
    return false;
  },
  // the aircraft that stand still on the field of X while those of stand k move: one at every other stand (of either kind that may
  // stand there), and the pilots' own by the hangar: [x, z, heading, kind]
  parked(X, k) {
    const o = [], kinds = X.dock ? ['sea'] : ['jet', 'prop'], y = this.yaw(X, 0, 1);
    for (let j = 0; j < 4; j++) if (j !== k) for (const ty of kinds) { const p = this.xz(X, AIR_ST[j], AIR_K[ty].sv); o.push([p[0], p[1], y, this.kind(ty)]); }
    if (!X.dock) { const p = this.xz(X, AIR_PU, AIR_PV); o.push([p[0], p[1], this.yaw(X, 0, -1), this.kind('jet')]); }
    return o;
  },
  // the way of route R over the ground of its two airports is clear of everything that stands there
  roomy(R) {
    if (R.rm !== undefined) return R.rm; const K = this.kind(R.ty);
    for (const X of [R.A, R.B]) {
      const M = this.moves(R, X), L = this.parked(X, X === R.A ? R.k : R.k + 2);
      for (const E of [M.d, M.a]) for (let i = 0; i < E.n; i++) for (const p of L) {
        const dx = p[0] - E.q[i * 3], dz = p[1] - E.q[i * 3 + 1]; if (dx * dx + dz * dz > (K.r + p[3].r + AIR_GAP) ** 2) continue;
        if (Outline.hit(K.box, E.q[i * 3], E.q[i * 3 + 1], E.q[i * 3 + 2], p[3].box, p[0], p[1], p[2], AIR_GAP)) return R.rm = false;
      }
    }
    return R.rm = true;
  },
  // the two aircraft of route R keep out of each other's way at both airports when it stays g longer at B
  alone(R, g) {
    const K = this.kind(R.ty), H = R.P / 2;
    for (const X of [R.A, R.B]) { const M = this.moves(R, X); if (this.meet(K, M.d, M.d.t0 + M.d.cg * g, K, M.a, M.a.t0 + M.a.cg * g, H)) return false; }
    return true;
  },
  // route R, begun at ph and staying g longer at B, keeps clear of route D (placed) at the airport they share
  clear(R, ph, g, D) {
    const X = R.A === D.A || R.A === D.B ? R.A : R.B === D.A || R.B === D.B ? R.B : null; if (!X) return true;
    const M = this.moves(R, X), N = this.moves(D, X), K = this.kind(R.ty), C = this.kind(D.ty), H = Math.min(R.P, D.P) / 2;
    for (const E of [M.d, M.a]) for (const F of [N.d, N.a]) if (this.meet(K, E, ph + E.t0 + E.cg * g, C, F, D.ph + F.t0 + F.cg * D.g, H)) return false;
    return true;
  },
  // the place of route R in the timetable of its two airports, among the routes put in before it (put): its start ph and what it
  // stays longer at B than at A (g: the nearest to none first, the gate of either airport never shorter than AIR_GMIN)
  slot(T, R, put) {
    const H = R.P / 2, h = hash2(R.A.rx * 2 + R.k, R.A.rz, T.s + 931), gm = Math.floor((R.G - AIR_GMIN) / AIR_SLOT / 2);
    if (this.roomy(R)) for (const st of T.gw >= AIR_FINE_GW ? [AIR_SLOT, AIR_FINE] : [AIR_SLOT]) for (let j = 0; j <= gm * 2; j++) {
      const n = Math.round(H / st), m0 = Math.floor(h * n), g = j ? (j & 1 ? (j + 1) / 2 : -j / 2) * AIR_SLOT * 2 : 0; if (!this.alone(R, g)) continue;
      for (let m = 0; m < n; m++) { const ph = (m0 + m) % n * st; if (put.every(D => this.clear(R, ph, g, D))) { R.ph = ph; R.g = g; return R; } }
    }
    R.out = 1; return R;
  },
});
// the places of the routes of an airport region in the timetable, worked out by a worker (Air.places)
if (typeof Facts !== 'undefined') Facts.kind('aol', (T, rx, rz) => Air.olPlain(T, rx, rz), (T, rx, rz, r) => Air.olTake(T, rx, rz, r));
if (typeof Facts !== 'undefined') Facts.kind('air', (T, rx, rz) => Air.places(T, rx, rz), (T, rx, rz, r) => Air.take(T, rx, rz, r));
