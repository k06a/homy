// ---------- villages that grew ----------
// A village is not a disc filled with houses. It starts at a core (a crossing, a church, a ford, a well) and grows along the ways people
// already walk: the road through, the river bank, the lanes to the fields, unevenly, a house here and a gap there, a farm far out on its own.
// Real villages keep a handful of plans, and every culture keeps its own mix of them (VIL_TW):
//   strasse — a street village (Straßendorf, the Russian single street): one long street, houses on both sides, long strips of field behind
//   river   — a row along a river or a lake: a street along the bank, the houses on the land side face the water
//   haufen  — a clustered village (Haufendorf, a hill village of the south): short crooked lanes branching from the core, dense, every way
//   anger   — a green village (Angerdorf, an English green): the street splits round a long green with a pond, the houses face the green
//   cross   — a crossroads hamlet (America): two straight roads cross at the store and the church, houses thin out along the four arms
//   grid    — a railroad or highway town: a main street off the highway and a few blocks of a grid, only partly built
//   scatter — farmsteads (Streusiedlung, the American countryside): a tiny core, then farms on long drives along the roads
//   fork    — a fork village: two roads part at the core, houses along both and along the stem
// The streets follow the land: every step of a street turns the way the ground stays nearest the village level (along a valley, round a
// hill, along the bank), a lane ends where the slope gets steep, a road in from the network (35_roads.js) winds its way to the nearest street.
// THE PLAN (Vill.make) is a pure function of the seed, the land (Terr.nat) and the roads that come in, made once per world, without a Land:
// streets as polylines, the slots of the houses, the strips of field behind them, the square or the green. From it a distance field D
// (cells outside the levelled ground, negative inside) on an 8-cell grid: Settle.pad levels only where the plan stands (the land between the
// arms keeps its relief and its forest, which comes up to the gardens), Settle.plan draws only inside it.
const VIL_TY = ['strasse', 'river', 'haufen', 'anger', 'cross', 'grid', 'scatter', 'fork'];
// the mix of plans of a culture (36_cult.js ids), else of its family: weights in the order of VIL_TY
const VIL_TW = {
  slavic: [6, 4, 1, 0, 1, 0, 1, 2], fachwerk: [3, 1, 4, 2, 1, 0, 1, 2], baroque: [3, 1, 4, 2, 1, 0, 0, 2], hanse: [4, 2, 2, 2, 1, 0, 1, 1], dutch: [5, 3, 1, 1, 1, 0, 1, 1],
  cotswold: [2, 1, 2, 5, 1, 0, 1, 1], georgian: [2, 1, 2, 4, 1, 0, 0, 1], croft: [2, 2, 0, 0, 1, 0, 5, 1],
  farm: [1, 1, 0, 0, 4, 3, 5, 1], frontier: [3, 1, 0, 0, 2, 4, 2, 1], mill: [1, 1, 1, 0, 3, 4, 1, 1], brownstone: [1, 1, 1, 0, 3, 4, 1, 1], loft: [1, 1, 1, 0, 3, 4, 1, 1],
  alpine: [1, 2, 3, 0, 1, 0, 3, 2], fjord: [2, 5, 1, 0, 0, 0, 2, 1], svea: [2, 2, 1, 1, 2, 0, 3, 1], iceland: [1, 3, 1, 0, 1, 0, 3, 0],
  euro: [3, 1, 3, 2, 1, 0, 1, 2], medit: [1, 1, 5, 0, 1, 0, 0, 2], nordic: [2, 2, 2, 1, 1, 0, 3, 1], asian: [3, 2, 3, 0, 1, 0, 1, 1], adobe: [1, 1, 5, 0, 1, 0, 0, 1],
  modern: [2, 1, 1, 0, 2, 4, 1, 1], brick: [1, 1, 1, 1, 3, 3, 1, 1], rustic: [2, 1, 1, 1, 3, 2, 3, 1], tropic: [3, 3, 2, 0, 1, 0, 2, 1],
};
const VIL_SK = 56;    // the skirt: cells over which the land blends back from the village level
const VIL_TOL = 10;    // how far (blocks) the land may lie from the village level and still be levelled for a house or a field
const VIL_FS = 16, VIL_G = 8;
// VIL_NET_GW: worlds since it join the pieces of a village's streets into one net (Vill.grow)
const VIL_IN_GW = 82;   // since VIL_IN_GW every road that ends at a village gets its way in (Vill.grow)
const VIL_NET_GW = 71;   // the grids of the land's fit and of the distance field
// VIL_EST_GW: a road that comes to an estate goes round its wall to the gate. An estate takes the whole of its village: one street runs
// from its gate out to the first road, and every other road wound its way in towards the gate straight across the estate, where the
// plan of the estate was laid over it: the lane ended at the wall, a part of the net by itself (seed 20261139, Dar Wahat at 3626,-445
// and Akurnes: two of the three roads each; the navigator then crossed the grounds, tools/navi.test.mjs). Now such a way is the
// shortest one round the wall (the corners of the estate, set off by the width of a lane: a visibility graph of one rectangle, de Berg
// et al., Computational Geometry, ch. 15), over land only, and it ends on the street of the gate
const VIL_EST_GW = 95;
// GATE_IN_GW: the street a road comes in by is kept. (1) The way round the wall of an estate (VIL_EST_GW) had six points to go by,
// the end of the road, the four corners and the gate, and asked the land as nature left it at each: where the road came in over a pond
// on its own embankment, or a corner stood on a bank, there was no way round, the lane went straight at the gate and ended at the wall
// (3 of 379 roads into villages of 12 worlds, all at villages that are one estate: Gründorf, seed 933894223 at -3852,4537). Now the
// way is the cheapest one over the land (Vill.grow, over). (2) An estate beside the streets of a village (Estate.parcels) cut back
// every lane it lay on but the main street, the lane a road comes in by among them: the piece left outside its fence was too short to
// keep, and the road ended with no street. A way in is no side lane: an estate stands beside it
const GATE_IN_GW = 110;
// VIL_MID_GW: the well, the cross or the old tree of a village stands beside the way of its streets, not in it. The middle of a village
// is where its streets meet, and its centrepiece stood on that very point: every car through the village drove into the well or the
// trunk, and the benches round it (the critics of the worlds: the way to most villages ended in a wall there). It now stands on the
// nearest free spot VIL_OFF cells off the middle line of every piece the car net is made of (the streets, the avenue from the home and
// its roundabout; as far from the edge of a street broader than a village lane): on the corner of the crossing, as a village cross
// or a linden does (38_plaza.js Plaza.aside). A village whose streets leave no such spot within 30 m has no centrepiece (an estate:
// its streets are lanes between walls, and the court at its gate stays clear)
const VIL_MID_GW = 95;
const VIL_OFF = 22;   // cells from the middle line of a street to the middle of the centrepiece: half a bus (6.5), the bench and the beds round it (up to 12), and room to pass
const Vill = {
  force: null,   // tests: a plan type by name
  // the half width of a street of level lv (0 main, 1 street, 2 lane, 4 a road coming in) as Settle.plan will draw it
  wid(lv) { const p = Street.set(0); return (p[lv] || p[1]).w; },
  make(T, s) {
    s.wt = Settle.now; if (s.vg) return s.vg; if (typeof Land !== 'undefined' && Land.fr) Settle.late++;   // (grown inside a frame: no worker had sent it, Settle.warm)
    const q0 = T.q, w0 = WL; T.q = 0;
    try { s.vg = this.grow(T, s); Settle.took(T, s, s.vg); } finally { T.q = q0; WL = w0; }
    return s.vg;
  },
  // Settle.pad for a village of these worlds: level where the plan stands, blend over VIL_SK cells, leave the rest of the land as it is
  pad(T, s, x, z, h) {
    let V = s.vg; if (!V) { V = this.make(T, s); T.nat(x, z); } else s.wt = Settle.now;   // making it sampled other points: restore the fields of this one
    const d = this.d(V, x, z); if (d >= VIL_SK) return false;
    const w = d <= 0 ? 1 : 1 - sstep(0, VIL_SK, d);
    T.flat = w > .5 ? w : 0; T.h = w >= 1 ? s.y : h + (s.y - h) * w; if (w > .97) T.sand = 0;
    return true;
  },
  // the distance field at a world point (bilinear; far outside = 1e9)
  d(V, x, z) {
    const G = V.G, fx = (x - G.x0) / VIL_G, fz = (z - G.z0) / VIL_G, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= G.n - 1 || j >= G.n - 1) return 1e9;
    const u = fx - i, v = fz - j, D = G.D, k = j * G.n + i;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + G.n] * (1 - u) + D[k + G.n + 1] * u) * v;
  },

  // ---- the plan ----
  grow(T, s) {
    const R = s.R, R1 = Math.max(R * .5, 110), X = s.x, Z = s.z, Y = s.y, rnd = RNG(s.seed ^ 0x6a09e667), nat = typeof T.nat === 'function';
    const HAM = s.ham ? 1 : 0;   // SIZE_GW (34_settle.js): a hamlet, a handful of farmsteads on a lane (German Weiler, Drubbel: about 3 to 15), with no church, school or shop
    const adf = (a, b) => Math.abs(((a - b) % TAU + 3 * Math.PI) % TAU - Math.PI);
    // the fit of the land: how far it lies from the village level (blocks), 99 for water
    const FN = Math.ceil(2 * R / VIL_FS) + 2, fx0 = X - R - VIL_FS, fz0 = Z - R - VIL_FS, F = new Float32Array(FN * FN);
    if (nat) for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const h = T.nat(fx0 + i * VIL_FS, fz0 + j * VIL_FS); F[j * FN + i] = h < WL + 1.5 ? 99 : Math.abs(h - Y); }
    const fit = (x, z) => {
      const fx = (x - fx0) / VIL_FS, fz = (z - fz0) / VIL_FS, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= FN - 1 || j >= FN - 1) return 99;
      const u = fx - i, v = fz - j, k = j * FN + i; return (F[k] * (1 - u) + F[k + 1] * u) * (1 - v) + (F[k + FN] * (1 - u) + F[k + FN + 1] * u) * v;
    };
    const wet = (x, z) => fit(x, z) > 40;
    // the roads that come in, and the road from home (it comes in from +z as the avenue: Settle.plan draws it)
    const E = []; if (typeof Roads !== 'undefined' && Roads.ok(T)) for (const e of Roads.into(T, s)) E.push({ x: e.x, z: e.z, cls: e.cls, a: Math.atan2(e.z - Z, e.x - X), used: 0 });
    const lk = T.link && T.link.s === s ? 1 : 0;
    // how far the land stays near the village level in 32 directions, and where the water is
    const NA = 32, RC = [], WD = [];
    for (let k = 0; k < NA; k++) { const a = k / NA * TAU, ca = Math.cos(a), sa = Math.sin(a); let d = 12, w = 0; for (; d < R - 20; d += 12) { const f = fit(X + ca * d, Z + sa * d); if (f > 40 && !w) w = d; if (f > VIL_TOL + 2) break; } RC.push(d); if (!w) for (let e = d; e < R - 10; e += 12) if (wet(X + ca * e, Z + sa * e)) { w = e; break; } WD.push(w); }
    let wk = -1; for (let k = 0; k < NA; k++) if (WD[k] && WD[k] < R * .75 && (wk < 0 || WD[k] < WD[wk])) wk = k;
    const a0Of = () => { let bv = -1, a = 0; for (let k = 0; k < NA; k++) if (RC[k] > bv) { bv = RC[k]; a = k / NA * TAU; } return a; };   // the way the land stays level the farthest
    // the plan type
    const W = (VIL_TW[s.cu] || VIL_TW[s.style] || VIL_TW.euro).slice();
    if (wk < 0 || lk) W[1] = 0; else W[1] *= 2.5;
    if (lk) W[3] = W[5] = 0;   // the avenue of the road from home runs into the core: no green and no highway grid there
    if (HAM) { W[2] = W[3] = W[5] = 0; W[6] += 2; }   // a hamlet: a row along a lane, a fork, a crossing or loose farms; never a heap of lanes, a green or a grid
    // gw 72: a village may be one estate (37_estate.js, Estate.whole): a dacha partnership, a cottage village, … (EST_VW: the share of them)
    W.push(typeof Estate !== 'undefined' && (T.gw | 0) >= EST_GW && !lk && !HAM ? W.reduce((a, b) => a + b, 0) * (EST_VW[s.cu] != null ? EST_VW[s.cu] : EST_VW[s.style] != null ? EST_VW[s.style] : EST_VW.euro) : 0);
    let ty = 0; { let tot = 0; for (const w of W) tot += w; let r = rnd() * tot; for (let i = 0; i < W.length; i++) { r -= W[i]; if (r < 0) { ty = i; break; } } }
    if (this.force && VIL_TY.indexOf(this.force) >= 0 && (this.force !== 'river' || wk >= 0)) ty = VIL_TY.indexOf(this.force);
    if (typeof Estate !== 'undefined' && Estate.force && W[8] > 0) ty = 8;
    let EW = null;
    if (ty === 8) {   // the estate is laid out round the middle, its gate towards a road that comes in (else the way the land stays level)
      const e0 = E.length ? E[0] : null; EW = Estate.whole({ s, R, X, Z, fit, TOL: VIL_TOL, a: e0 ? e0.a : a0Of(), SW: Street.set(0, T.gw | 0) });
      if (!EW) { W[8] = 0; ty = 0; let tot = 0; for (const w of W) tot += w; let r = rnd() * tot; for (let i = 0; i < W.length; i++) { r -= W[i]; if (r < 0) { ty = i; break; } } }
    }
    const TY = ty === 8 ? 'est' : VIL_TY[ty];
    // the axis: through two roads that come in from opposite sides, along the bank, or the way the land stays level the farthest
    let a0 = 0, thr = null;
    if (lk) a0 = -Math.PI / 2;
    else if (TY === 'river') { const aw = wk / NA * TAU; a0 = aw + Math.PI / 2; }
    else {
      let bd = 0; for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const d = adf(E[i].a, E[j].a); if (d > 2.1 && d > bd) { bd = d; thr = [E[i], E[j]]; } }
      if (thr) a0 = thr[0].a; else { let bv = -1; for (let k = 0; k < NA / 2; k++) { const v = RC[k] + RC[k + NA / 2] + rnd() * 30; if (v > bv) { bv = v; a0 = k / NA * TAU; } } }
    }

    // ---- streets: polylines in world cells; an occupancy grid finds the street a new one runs into ----
    const st = [], OG = new Map(), ok = (x, z) => ((Math.floor(x / 16) + 4096) << 13) + (Math.floor(z / 16) + 4096);
    const reg = (p, i) => { for (let k = 0; k < p.length; k += 2) { const key = ok(p[k], p[k + 1]); let a = OG.get(key); if (!a) OG.set(key, a = []); a.push(p[k], p[k + 1], i); } };
    const near = (x, z, r, self) => {   // the nearest point of another street within r
      let best = null, bd = r * r; const n = Math.ceil(r / 16);
      for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { const a = OG.get(ok(x + dx * 16, z + dz * 16)); if (a) for (let k = 0; k < a.length; k += 3) { if (a[k + 2] === self) continue; const d = (a[k] - x) ** 2 + (a[k + 1] - z) ** 2; if (d < bd) { bd = d; best = [a[k], a[k + 1], a[k + 2]]; } } }
      return best;
    };
    const add = (p, lv, o) => { if (p.length < 4) return null; if (HAM && lv !== 'ave' && lv < 2) lv = 2; const i = st.length, q = Object.assign({ p, lv, w: this.wid(lv === 'ave' ? 0 : lv), i }, o || {}); st.push(q); reg(p, i); return q; };
    // a street from (x, z) heading a: every step takes, of five headings, the one whose ground stays nearest the village level (looking one
    // and three steps ahead), turning as little as it can; to: a point it is drawn to; road: a way in, it never stops for the land
    const trace = (x, z, a, len, o) => {
      o = o || {}; const p = [x, z], stp = 12, tw = o.tw == null ? 1 : o.tw, self = st.length, a1 = a, fr = o.free || 24;
      for (let d = 0; d < len; d += stp) {
        let ba = a, bc = 1e9;
        for (const da of [-.36, -.18, 0, .18, .36]) {
          const b = a + da * (o.curl || 1), nx = x + Math.cos(b) * stp, nz = z + Math.sin(b) * stp;
          let c = (Math.max(0, fit(nx, nz) - 2) + .5 * Math.max(0, fit(x + Math.cos(b) * stp * 3, z + Math.sin(b) * stp * 3) - 2)) * tw + Math.abs(da) * (o.stiff || 4) + rnd() * (o.jit == null ? 1.5 : o.jit);
          if (o.to) c += adf(b, Math.atan2(o.to[1] - nz, o.to[0] - nx)) * (o.pull || 6);
          else c += Math.max(0, adf(b, a1) - 1.3) * 20;   // a lane does not turn back on itself
          if (d >= fr && near(nx, nz, 56, self)) c += 7;   // nor runs alongside another street: it keeps away, or meets it

          if (o.bank) { const nx2 = -Math.sin(b) * o.bank[0], nz2 = Math.cos(b) * o.bank[0]; if (!wet(nx + nx2 * o.bank[1], nz + nz2 * o.bank[1])) c += 5; if (wet(nx + nx2 * o.bank[1] * .55, nz + nz2 * o.bank[1] * .55)) c += 25; }
          if (c < bc) { bc = c; ba = b; }
        }
        a = ba; const nx = x + Math.cos(a) * stp, nz = z + Math.sin(a) * stp, dc = Math.hypot(nx - X, nz - Z);
        let loop = false; for (let k = 0; k < p.length - 8; k += 2) if (Math.abs(p[k] - nx) < 26 && Math.abs(p[k + 1] - nz) < 26) { loop = true; break; }
        if (loop) break;   // it came round to itself: a street does not knot
        if (o.road ? dc > R - 14 : (fit(nx, nz) > VIL_TOL + 3 || dc > R - 30)) break;
        if (d >= fr) { const j = near(nx, nz, 32, self); if (j) { p.push(j[0], j[1]); o.joined = j[2]; return p; } }
        p.push(nx, nz); x = nx; z = nz;
        if (o.to && Math.hypot(o.to[0] - x, o.to[1] - z) < stp) { if (Math.hypot(o.to[0] - x, o.to[1] - z) > 1) p.push(o.to[0], o.to[1]); break; }
      }
      return p;
    };
    const rev = p => { const q = []; for (let k = p.length - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]); return q; };
    const len = p => { let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); return L; };
    // straight from a point in a direction (a grid street): stops at bad ground, at the edge, or where it meets a street
    const line = (x, z, a, L) => { const p = [x, z]; for (let d = 12; d <= L; d += 12) { const nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d; if (fit(nx, nz) > VIL_TOL + 3 || Math.hypot(nx - X, nz - Z) > R - 30) break; p.push(nx, nz); } return p; };   // (it may cross other streets: the net of the plan cuts crossings, Urban.graph)

    const cx = X, cz = Z, sl = [], fl = [];
    let sq = { x: cx, z: cz, r: HAM ? rnd.int(6, 8) : rnd.int(10, 16) }, gr = null;
    // the arms of the main street from the core: towards a road that comes in, or along the land
    const arm = (a, o) => {
      const e = thr && (adf(a, thr[0].a) < .3 ? thr[0] : adf(a, thr[1].a) < .3 ? thr[1] : null);
      if (e) { e.used = 1; return trace(cx, cz, a, R * 1.6, Object.assign({ road: 1, to: [e.x, e.z], pull: 5 }, o)); }
      return trace(cx, cz, a, o && o.L || R, o);
    };
    const mainArms = (as, lv, o) => as.map(a => add(arm(a, o), lv));
    // the avenue of the road from home (straight along +z): a street of the plan for the slots, drawn by Settle.plan
    if (lk) add([cx, cz, cx, cz + R - 10], 'ave', { ave: 1 });

    // the plan types: streets, then the slots along them (growth: dense near the core, thinning out, gaps, farms far out)
    const G = { };   // slot parameters per street index
    if (TY === 'est') {   // one street: from the gate out to the road that comes in (or a lane out to the edge); no houses along it
      const ax = EW.dir === 3 ? 1 : EW.dir === 1 ? -1 : 0, az = EW.dir === 0 ? 1 : EW.dir === 2 ? -1 : 0, e = E.length ? E[0] : null, a = Math.atan2(-az, -ax);
      if (e) e.used = 1;
      add(e ? trace(EW.sx, EW.sz, a, R * 1.6, { road: 1, to: [e.x, e.z], pull: 5, free: 40 }) : line(EW.sx, EW.sz, a, R), 1, { est: 1 });
      sq = { x: EW.sx, z: EW.sz, r: 0 };
    }
    else if (TY === 'strasse' || TY === 'river' || TY === 'anger' || TY === 'scatter' || TY === 'fork') {
      let arms;
      if (TY === 'river') { const bank = a => [adf(a, a0) < 1 ? -1 : 1, 46]; arms = [a0, a0 + Math.PI].map(a => add(trace(cx, cz, a, R, { bank: bank(a), stiff: 3 }), 0)); }   // bank: the water side of the heading and how far the water is kept
      else if (TY === 'fork') { const sp = rnd.range(.35, .6); arms = mainArms(lk ? [a0 + sp, a0 - sp] : [a0 + Math.PI, a0 + sp, a0 - sp], 0); }
      else if (TY === 'anger') {
        // the green: a lens along the axis, the street parts round it and meets again at its two ends
        const Lg = clamp(Math.min(RC[Math.round(a0 / TAU * NA) & (NA - 1)], RC[(Math.round(a0 / TAU * NA) + NA / 2) & (NA - 1)]) * 1.4, 100, 200), Wg = rnd.int(34, 54), ux = Math.cos(a0), uz = Math.sin(a0), w = this.wid(0);
        gr = { x: cx, z: cz, ux, uz, L: Lg, W: Wg }; sq = null;
        const ends = [[cx - ux * (Lg / 2 + 14), cz - uz * (Lg / 2 + 14)], [cx + ux * (Lg / 2 + 14), cz + uz * (Lg / 2 + 14)]];
        for (const sd of [1, -1]) { const p = []; for (let k = 0; k <= 16; k++) { const t = -1 + k / 8, off = (Wg / 2 + w + 2) * Math.sqrt(Math.max(0, 1 - t * t)) * sd, a = t * (Lg / 2 + 14); p.push(cx + ux * a - uz * off, cz + uz * a + ux * off); } add(p, 0, { green: sd }); }
        arms = [];
        for (const [k, a] of [[0, a0 + Math.PI], [1, a0]]) { const e = thr && (adf(a, thr[0].a) < .3 ? thr[0] : adf(a, thr[1].a) < .3 ? thr[1] : null); if (e) e.used = 1; arms.push(add(e ? trace(ends[k][0], ends[k][1], a, R * 1.6, { road: 1, to: [e.x, e.z], pull: 5, free: 30 }) : trace(ends[k][0], ends[k][1], a, R, { free: 30 }), 0)); }
      }
      else arms = mainArms(lk ? [a0] : [a0, a0 + Math.PI], 0);
      arms = arms.filter(Boolean);
      // how far each arm is built: the village grew further one way than the other
      for (const q of arms) {
        const L = len(q.p);
        if (TY === 'scatter') G[q.i] = { core: rnd.int(30, 70), p: .9, fall: 40, tail: .55, step: [86, 150], far: 1, fd: [70, 110] };
        else G[q.i] = { core: L * rnd.range(.7, 1), p: .95, fall: rnd.range(80, 160), tail: .25, step: TY === 'river' ? [44, 54] : [46, 56], fd: TY === 'strasse' || TY === 'river' || TY === 'anger' ? [44, 92] : [30, 60], sides: TY === 'river' ? [q.p.length > 3 && adf(Math.atan2(q.p[3] - q.p[1], q.p[2] - q.p[0]), a0) < 1 ? 1 : -1] : null };
      }
      for (const q of st) if (q.green) G[q.i] = { core: 999, p: .95, fall: 50, tail: 0, step: [36, 43], sides: [q.green], fd: [40, 80] };
      if (lk) G[0] = { core: R * rnd.range(.4, .8), p: .85, fall: 60, tail: .1, step: [35, 42], fd: [30, 60] };
      // side lanes off the built part of the main arms: later growth, fewer houses
      const nl = HAM ? rnd.int(0, 1) : TY === 'scatter' ? rnd.int(1, 2) : rnd.int(2, 4);
      for (let k = 0; k < nl && arms.length; k++) {
        const q = rnd.pick(arms), L = len(q.p), t = rnd.range(30, Math.max(40, Math.min(L - 20, G[q.i].core + 40))), P = this.at(q.p, t); if (!P) continue;
        const a = Math.atan2(P[3], P[2]) + (rnd() < .5 ? 1 : -1) * (Math.PI / 2 + rnd.range(-.35, .35)), p = trace(P[0], P[1], a, rnd.range(80, 170), { free: 40 });
        const r = add(p, 2); if (r) G[r.i] = TY === 'scatter' ? { core: 0, p: 0, fall: 1, tail: .7, step: [90, 140], far: 1, fd: [60, 100] } : { core: rnd.range(50, 120), p: .85, fall: 60, tail: .15, step: [35, 43], fd: TY === 'strasse' || TY === 'river' ? [30, 60] : [0, 0] };
      }
      // behind the first row: a river village grew a second street (houses on both sides of it), a street village keeps a back lane behind
      // its gardens (the "back of the plots", зады: a path, no houses). Joined to the main street by a lane at its start.
      for (const q of arms.slice()) {
        const two = TY === 'river' && rnd() < .8, back = !two && (TY === 'strasse' || TY === 'river') && rnd() < (s.cu === 'slavic' ? .6 : .25); if (!two && !back) continue;
        const sd = G[q.i].sides ? G[q.i].sides[0] : rnd() < .5 ? 1 : -1, w2 = this.wid(2), off = two ? q.w + 60 + 18 + w2 + 4 : q.w + 30 + 26 + 70, L = Math.min(len(q.p), G[q.i].core + 30), p = [];
        for (let t = 30; t < L; t += 12) { const P = this.at(q.p, t); if (!P) break; const x = P[0] - P[3] * off * sd, z = P[1] + P[2] * off * sd; if (fit(x, z) > VIL_TOL + 2 || Math.hypot(x - X, z - Z) > R - 30 ) break; const j = near(x, z, off - 8, -1); if (j && j[2] !== q.i) break; p.push(x, z); }   // not across another street
        if (p.length < 8) continue;
        const r = add(p, 2, { back: 1 }); if (!r) continue; const P0 = this.at(q.p, 30); add([P0[0] - P0[3] * (q.w - 2) * sd, P0[1] + P0[2] * (q.w - 2) * sd, p[0], p[1]], 2);
        if (two) { G[r.i] = { core: 999, p: .7, fall: 1, tail: 0, step: [33, 41], fd: [0, 0] }; G[q.i].fd = [0, 0]; } else { G[r.i] = { core: 0, p: 0, fall: 1, tail: 0, step: [43, 43] }; G[q.i].fd = [50, Math.min(G[q.i].fd[1], 62)]; }
      }
    }
    else if (TY === 'haufen') {
      // crooked lanes out of the core at uneven angles, branching again; a lane that runs into another one joins it (loops)
      const n = R < 240 ? rnd.int(3, 4) : rnd.int(4, 6), as = []; for (let k = 0; k < n; k++) { let a, t = 0; do a = rnd() * TAU; while (t++ < 20 && as.some(b => adf(a, b) < .8)); as.push(a); }   // a small village has fewer lanes
      if (thr) { as[0] = thr[0].a; as[1] = thr[1].a; }
      if (lk) for (let k = as.length - 1; k >= 0; k--) if (adf(as[k], Math.PI / 2) < .6) as.splice(k, 1);
      const lanes = [];
      for (let k = 0; k < as.length; k++) { const q = add(arm(as[k], { curl: 1.2, stiff: 3, jit: 2, free: 30, L: R1 * rnd.range(.8, 1.3) }), k < 2 ? 0 : 1); if (q) { lanes.push(q); G[q.i] = { core: R1 * rnd.range(.55, .8), p: .95, fall: 70, tail: .2, step: [32, 39], fd: [0, 0] }; } }
      for (let it = 0, nb = Math.round(rnd.int(5, 9) * Math.min(1, R / 320)); it < nb && lanes.length; it++) {
        const q = rnd.pick(lanes), L = len(q.p), t = rnd.range(24, Math.max(30, L * .7)), P = this.at(q.p, t); if (!P) continue;
        const a = Math.atan2(P[3], P[2]) + (rnd() < .5 ? 1 : -1) * rnd.range(.6, 1.7), r = add(trace(P[0], P[1], a, rnd.range(60, 130), { curl: 1.2, stiff: 3, jit: 2, free: 36 }), 2);
        if (r) { G[r.i] = { core: rnd.range(40, 90), p: .9, fall: 50, tail: .1, step: [32, 39], fd: [0, 0] }; if (rnd() < .4) lanes.push(r); }
      }
      sq.r = rnd.int(12, 20);
    }
    else if (TY === 'cross') {
      // two roads cross at the core, nearly straight (a road of the plains), houses close at the crossing and fewer further out
      const a1 = a0 + Math.PI / 2 + rnd.range(-.15, .15), as = [a0, a0 + Math.PI, a1, a1 + Math.PI];
      for (const e of E) { let bk = -1, bd = .5; for (let k = 0; k < 4; k++) { const d = adf(as[k], e.a); if (d < bd) { bd = d; bk = k; } } if (bk >= 0 && !e.used) { as[bk] = e.a; e.used = 1; } }
      for (let k = 0; k < 4; k++) {
        if (lk && adf(as[k], Math.PI / 2) < .6) continue;   // the avenue is that arm
        const e = E.find(e => e.used && adf(e.a, as[k]) < .01), p = e ? trace(cx, cz, as[k], R * 1.6, { road: 1, to: [e.x, e.z], pull: 6, stiff: 10, tw: .5, jit: .4 }) : trace(cx, cz, as[k], R, { stiff: 10, tw: .5, jit: .4 });
        const q = add(p, k < 2 ? 0 : 1); if (q) G[q.i] = { core: rnd.range(60, 140), p: .9, fall: 90, tail: .3, step: [35, 46], far: 0, fd: [0, 0], farOut: 1 };
      }
      sq.r = rnd.int(10, 14);
    }
    else if (TY === 'grid') {
      // the highway through, the main street off it at the core, and a few blocks of a grid on the main street's side
      const hw = add(arm(a0, { stiff: 10, tw: .5, jit: .4 }), 0), hw2 = add(arm(a0 + Math.PI, { stiff: 10, tw: .5, jit: .4 }), 0);
      const ux = Math.cos(a0), uz = Math.sin(a0), sd = (RC[Math.round((a0 + Math.PI / 2) / TAU * NA) & (NA - 1)] >= RC[Math.round((a0 - Math.PI / 2) / TAU * NA) & (NA - 1)]) ? 1 : -1, nx = -uz * sd, nz = ux * sd;
      const B = rnd.int(96, 124), nB = rnd.int(2, 3), mB = rnd.int(1, 2), ms = add(line(cx, cz, Math.atan2(nz, nx), B * nB + 20), 0);
      for (const q of [hw, hw2]) if (q) G[q.i] = { core: B * mB + 30, p: .7, fall: 60, tail: .25, step: [36, 50], fd: [0, 0], farOut: 1 };
      if (ms) G[ms.i] = { core: 999, p: .95, fall: 50, tail: 0, step: [29, 36], fd: [0, 0] };
      for (let k = 1; k <= nB; k++) for (const s2 of [1, -1]) { const x = cx + nx * B * k, z = cz + nz * B * k, q = add(line(x, z, Math.atan2(uz * s2, ux * s2), B * mB + 10), 1); if (q) G[q.i] = { core: 999, p: k === 1 ? .8 : .5, fall: 50, tail: 0, step: [32, 40], fd: [0, 0] }; }
      for (let j = 1; j <= mB; j++) for (const s2 of [1, -1]) { const x = cx + ux * B * j * s2 + nx * 14, z = cz + uz * B * j * s2 + nz * 14, q = add(line(x, z, Math.atan2(nz, nx), B * nB), 1); if (q) G[q.i] = { core: 999, p: .55, fall: 50, tail: 0, step: [32, 40], fd: [0, 0] }; }
      sq = { x: cx + nx * 20, z: cz + nz * 20, r: 0 };
    }
    // the roads that come in and are no arm: each winds its way in to the nearest street (then turned round: it starts where it joins)
    // (worlds since VIL_EST_GW) round the wall of an estate to the street of its gate: null where there is no such way over land
    // (worlds since GATE_IN_GW) the cheapest way over the land from the end of a road to the street of the gate: a weighted shortest
    // path on a grid of VIL_G cells with eight neighbours (Galin et al., Procedural Generation of Roads, 2010: the cost of a step is
    // its length times what the land asks there). The wall with the width of a lane round it is closed, the rim of the village is
    // closed; land off the level of the village costs by how far off it is, water the most (a causeway is dear, not forbidden: the
    // village levels the land its streets stand on); the earthwork of the road that comes in is ground, whatever nature had there.
    // Then the corners the grid made are pulled straight where the straight line costs no more
    const over = (ex, ez, cls) => {
      const g = VIL_G, m = 18, n = Math.ceil(2 * R / g) + 1, gx0 = X - R, gz0 = Z - R, mg = RD_CLS[cls || 1].w / 2 + RD_CLS[cls || 1].sk;
      const cost = (x, z) => { const dg = Math.hypot(x - EW.sx, z - EW.sz), de = Math.hypot(x - ex, z - ez);
        if (x >= EW.x0 && x <= EW.x1 && z >= EW.z0 && z <= EW.z1) return -1;
        if (dg > 2 * g && x > EW.x0 - m && x < EW.x1 + m && z > EW.z0 - m && z < EW.z1 + m) return -1;
        if (de > 2 * g && Math.hypot(x - X, z - Z) > R - 8) return -1;
        return 1 + (de <= mg ? 0 : Math.max(0, fit(x, z) - VIL_TOL) / 8); };
      const C = new Float32Array(n * n), D = new Float32Array(n * n).fill(1e18), F = new Int32Array(n * n).fill(-1);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) C[j * n + i] = cost(gx0 + i * g, gz0 + j * g);
      const cell = (x, z) => Math.max(0, Math.min(n - 1, Math.round((z - gz0) / g))) * n + Math.max(0, Math.min(n - 1, Math.round((x - gx0) / g)));
      const a = cell(ex, ez), b = cell(EW.sx, EW.sz); C[a] = C[b] = 1;
      const H = [a]; D[a] = 0;   // a binary heap of cells by their distance (a cell may lie in it twice: the stale one is skipped)
      const up = k => { const v = H[k]; while (k > 0) { const q = (k - 1) >> 1; if (D[H[q]] <= D[v]) break; H[k] = H[q]; k = q; } H[k] = v; };
      const down = () => { const v = H[0], N = H.length; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= N) break; if (c + 1 < N && D[H[c + 1]] < D[H[c]]) c++; if (D[H[c]] >= D[v]) break; H[k] = H[c]; k = c; } H[k] = v; };
      const done = new Uint8Array(n * n);
      while (H.length) {
        const u = H[0], l = H.pop(); if (H.length) { H[0] = l; down(); } if (done[u]) continue; done[u] = 1; if (u === b) break;
        const ui = u % n, uj = (u - ui) / n;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const i = ui + di, j = uj + dj; if (i < 0 || j < 0 || i >= n || j >= n) continue; const v = j * n + i; if (done[v] || C[v] < 0) continue;
          if (di && dj && (C[uj * n + i] < 0 || C[j * n + ui] < 0)) continue;   // no corner of what is closed is cut
          const d = D[u] + (di && dj ? Math.SQRT2 : 1) * g * (C[u] + C[v]) / 2; if (d < D[v]) { D[v] = d; F[v] = u; H.push(v); up(H.length - 1); } }
      }
      if (!done[b]) return null;
      const W = []; for (let v = b; v >= 0; v = F[v]) W.push([gx0 + (v % n) * g, gz0 + Math.floor(v / n) * g]); W.reverse(); W[0] = [ex, ez]; W[W.length - 1] = [EW.sx, EW.sz];
      // what a straight piece costs (null: it meets what is closed), sampled every 4 cells
      const leg = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.ceil(d / 4)); let c = 0; for (let t = 0; t <= k; t++) { const w = cost(p[0] + (q[0] - p[0]) * t / k, p[1] + (q[1] - p[1]) * t / k); if (w < 0 && t > 0 && t < k) return null; c += Math.max(1, w); } return c / (k + 1) * d; };
      const way = [W[0]]; for (let i = 0; i < W.length - 1;) { let j = i + 1, c = leg(W[i], W[j]) || 0; for (let k = i + 2; k < W.length; k++) { c += leg(W[k - 1], W[k]) || 0; const s = leg(W[i], W[k]); if (s != null && s <= c * 1.02) j = k; } way.push(W[j]); i = j; }
      const p = [ex, ez]; for (let k = 1; k < way.length; k++) { const a = way[k - 1], b = way[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nn = Math.max(1, Math.round(d / 12)); for (let t = 1; t <= nn; t++) p.push(a[0] + (b[0] - a[0]) * t / nn, a[1] + (b[1] - a[1]) * t / nn); }
      return p;
    };
    const round = (ex, ez, cls) => {
      if (T.gw >= GATE_IN_GW) return over(ex, ez, cls);
      const m = 18, x0 = EW.x0 - m, z0 = EW.z0 - m, x1 = EW.x1 + m, z1 = EW.z1 + m, N = [[ex, ez], [x0 - 2, z0 - 2], [x1 + 2, z0 - 2], [x1 + 2, z1 + 2], [x0 - 2, z1 + 2], [EW.sx, EW.sz]];
      const free = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 4)); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (x > x0 && x < x1 && z > z0 && z < z1 && k > 0 && k < n || wet(x, z) || Math.hypot(x - X, z - Z) > R - 8 && k > 0) return false; } return true; };
      const D = N.map(() => 1e18), F = N.map(() => -1), done = N.map(() => false); D[0] = 0;
      for (;;) { let u = -1; for (let i = 0; i < N.length; i++) if (!done[i] && D[i] < 1e17 && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || u === 5) break; done[u] = true; for (let v = 1; v < N.length; v++) if (!done[v] && free(N[u], N[v])) { const d = D[u] + Math.hypot(N[v][0] - N[u][0], N[v][1] - N[u][1]); if (d < D[v]) { D[v] = d; F[v] = u; } } }
      if (D[5] > 1e17) return null;
      const way = []; for (let v = 5; v >= 0; v = F[v]) way.push(N[v]); way.reverse();
      const p = [ex, ez]; for (let k = 1; k < way.length; k++) { const a = way[k - 1], b = way[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 12)); for (let t = 1; t <= n; t++) p.push(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n); }
      return p;
    };
    for (const e of E) if (!e.used) {
      const o = { road: 1, to: EW ? [EW.sx, EW.sz] : [cx, cz], pull: 3, free: 12 }, p = EW && T.gw >= VIL_EST_GW && round(e.x, e.z, e.cls) || trace(e.x, e.z, Math.atan2(cz - e.z, cx - e.x), R * 1.6, o), q = add(rev(p), e.cls > 1 ? 1 : 2, { cin: 1 });
      if (q && !EW) G[q.i] = TY === 'scatter' || TY === 'cross' || TY === 'grid' ? { core: 0, p: 0, fall: 1, tail: .25, step: [90, 140], far: 1, fd: [50, 90] } : { core: rnd.range(40, 120), p: .85, fall: 60, tail: .2, step: [35, 43], fd: [30, 60] };
    }
    // (worlds since VIL_IN_GW) a way in always arrives: every road that ends at the village has a street up to its end, whichever plan
    // drew it. An arm of the main street sent to a road stops when it meets another street or comes round to itself, and a road that met
    // the edge at a slant found no first step inside it (the trace stops at the rim): either way the road ended with no street, a
    // hundred cells of open ground from the nearest one (navi.test, seed 20261139, Porto Sole at 3066,2461). Then a lane winds from the
    // nearest street out to the road's end, and closes the last steps straight
    if (T.gw >= VIL_IN_GW && st.length) for (const e of E) {
      let bd = 1e18, bx = cx, bz = cz; for (const o2 of st) for (let m = 0; m < o2.p.length; m += 2) { const d = (o2.p[m] - e.x) ** 2 + (o2.p[m + 1] - e.z) ** 2; if (d < bd) { bd = d; bx = o2.p[m]; bz = o2.p[m + 1]; } }
      if (bd < 9) continue;
      const p = trace(bx, bz, Math.atan2(e.z - bz, e.x - bx), Math.sqrt(bd) * 1.5, { road: 1, to: [e.x, e.z], pull: 12, free: 1e9 });
      for (;;) { const x = p[p.length - 2], z = p[p.length - 1], d = Math.hypot(e.x - x, e.z - z); if (d < 1) break; const k = Math.min(1, 12 / d); p.push(x + (e.x - x) * k, z + (e.z - z) * k); }
      add(p, e.cls > 1 ? 1 : 2, { cin: 1 });
    }
    // (worlds since VIL_NET_GW) a footpath of the network that ends here winds its way in to the nearest street as a lane, like a road that
    // comes in (no houses along it): the plan levels and paints it. Before, Settle.plan drew it straight in and painted only its last run on
    // level ground, so a path that met the village far from its streets stopped at the edge (navi.test, seed 20261129 at 605,-1090)
    if (T.gw >= VIL_NET_GW && typeof Roads !== 'undefined' && Roads.ok(T)) for (const f of Roads.feetInto(T, s)) {
      if (Math.hypot(f.x - cx, f.z - cz) > R + 40) continue;
      const p = trace(f.x, f.z, Math.atan2(cz - f.z, cx - f.x), R * 1.6, { road: 1, to: [cx, cz], pull: 3, free: 12 }); add(rev(p), 2, { cin: 1, foot: 1 });
    }
    // (worlds since VIL_NET_GW) one street net: the pieces that touch no other street of the core's net (a road that came in, wound along
    // another street kept 32 to 56 cells off it and stopped at the edge; an arm that met a street before its road) are joined to it by a
    // lane from their nearest point, the shortest first, as a road network generator closes its graph (a minimum spanning join). Two pieces
    // of Grindavík, 25 cells apart, made the navigator cross the village ground between them (navi.test, seed 20261140 at -2350,640)
    if (T.gw >= VIL_NET_GW && st.length > 1) {
      const up = st.map((q, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      for (const q of st) for (let k = 0; k < q.p.length; k += 2) { const j = near(q.p[k], q.p[k + 1], q.w + 8, q.i); if (j) up[f(q.i)] = f(j[2]); }
      for (let it = 0; it < st.length; it++) {
        const c0 = f(0); let best = null, bd = 1e18;
        for (const q of st) if (f(q.i) !== c0) for (let k = 0; k < q.p.length; k += 2) for (const o of st) if (f(o.i) === c0) for (let m = 0; m < o.p.length; m += 2) { const d = (q.p[k] - o.p[m]) ** 2 + (q.p[k + 1] - o.p[m + 1]) ** 2; if (d < bd) { bd = d; best = [q, k, o, m]; } }
        if (!best) break; const [q, k, o, m] = best;
        const p = [q.p[k], q.p[k + 1]], L = Math.sqrt(bd), n = Math.max(1, Math.ceil(L / 12)); for (let t = 1; t <= n; t++) p.push(q.p[k] + (o.p[m] - q.p[k]) * t / n, q.p[k + 1] + (o.p[m + 1] - q.p[k + 1]) * t / n);
        const r = add(p.length >= 4 ? p : p.concat(o.p[m], o.p[m + 1]), 2, { link: 1 }); up[f(q.i)] = c0; if (r) up[r.i] = c0;
      }
    }

    // ---- slots: where a house may stand, in the order the village grew (the core first) ----
    const tries = [], HG = { core: 999, p: .7, fall: 1, tail: 0, step: [48, 66], fd: [36, 70] };   // HG: a hamlet is built loosely along every lane it has, each farmstead with its strip of field
    for (const q of st) {
      const g = HAM ? HG : G[q.i]; if (!g) continue; const L = len(q.p);
      for (let t = q.ave || q.green ? 16 : sq && q.p[0] === cx && q.p[1] === cz ? sq.r + 22 : 20, k = 0; t < L - 14; t += rnd.int(g.step[0], g.step[1]), k++) for (const sd of g.sides || [1, -1]) {
        const far = t > g.core + g.fall * 1.5, p = t <= g.core ? g.p : Math.max(g.tail, g.p * Math.exp(-(t - g.core) / g.fall));
        const no = rnd() >= p; if (no && !HAM) continue;
        tries.push({ no, q, t: t + rnd.range(-4, 4), sd, far: HAM ? (rnd() < .4 ? 1 : 0) : g.far || (far && g.farOut) ? 1 : 0, fd: g.fd && g.fd[1] ? rnd.int(g.fd[0], g.fd[1]) : 0, ord: (no ? 1e6 : 0) + t + (q.lv === 2 ? 60 : 0) + (q.cin ? 40 : 0) + rnd() * 20, step: (g.step[0] + g.step[1]) / 2 });
      }
    }
    tries.sort((a, b) => a.ord - b.ord);
    for (const y of tries) {
      if (y.no && sl.length >= 3) break;   // (a hamlet whose land took too few of its farmsteads tries the places it had passed over: three houses make a hamlet)
      const P = this.at(y.q.p, y.t); if (!P) continue;
      const nx = -P[3] * y.sd, nz = P[2] * y.sd, o = y.q.w + 30 + (y.far ? 34 : 0), x = P[0] + nx * o, z = P[1] + nz * o;
      if (fit(x, z) > VIL_TOL || Math.hypot(x - X, z - Z) > R - 40 || sl.some(u => Math.hypot(u.x - x, u.z - z) < 30)) continue;
      if (near(x, z, TY === 'haufen' ? 26 : 32, y.q.i)) continue;   // too close to another street
      if (sq && sq.r && Math.hypot(x - sq.x, z - sq.z) < sq.r + 30) continue;
      if (gr && this.inGreen(gr, x, z, 30)) continue;
      const u = { x, z, lx: P[0] + nx * (y.q.w + 30), lz: P[1] + nz * (y.q.w + 30), bx: P[0] + nx * (y.q.w + 1), bz: P[1] + nz * (y.q.w + 1), ux: P[2], uz: P[3], nx, nz, o, far: y.far, tz: Math.hypot(x - cx, z - cz) < R * .33 && !y.far ? 1 : 2, fd: y.fd, fw: Math.round(y.step * .5), st: y.q.i };
      sl.push(u);
    }
    // gw 72: estates (37_estate.js) beside the streets: the side lanes that crossed one end at its fence, the slots on it are given up
    const est = EW ? [EW] : typeof Estate !== 'undefined' && (T.gw | 0) >= EST_GW ? Estate.parcels({ s, R, X, Z, kind: 0, fit, TOL: VIL_TOL, dC: (x, z) => Math.hypot(x - X, z - Z), st, sq: sq || { x: X, z: Z, r: 0 }, SW: Street.set(0, T.gw | 0),
      ww: q => q.w + 2, firm: q => q.ave || q.green || q.lv === 0 || q.lv === 4 || T.gw >= GATE_IN_GW && (q.cin || q.est || E.some(e => { const p = q.p, n = p.length; return Math.hypot(p[0] - e.x, p[1] - e.z) < 14 || Math.hypot(p[n - 2] - e.x, p[n - 1] - e.z) < 14; })), reindex: () => { OG.clear(); st.forEach((q, i) => { q.i = i; reg(q.p, i); }); } }) : [];
    for (const e of est) for (let i = sl.length - 1; i >= 0; i--) { const u = sl[i]; if (u.x > e.x0 - 40 && u.x < e.x1 + 40 && u.z > e.z0 - 40 && u.z < e.z1 + 40) sl.splice(i, 1); }
    // fields behind the slots: a strip the width of the plot, from behind the house to fd further back (not over another slot's house)
    for (const u of sl) if (u.fd > 12) {
      const a = u.o + 30, b = a + u.fd, mx = u.x - u.nx * u.o + u.nx * (a + b) / 2, mz = u.z - u.nz * u.o + u.nz * (a + b) / 2;
      if (fit(mx, mz) > VIL_TOL + 1 || Math.hypot(mx - X, mz - Z) > R - 30) { u.fd = 0; continue; }
      fl.push(u);
    }

    // ---- the distance field: streets (never clipped by the land: a street may cut a bank), and the land features clipped where the land
    //      lies too far from the village level ----
    const GN = Math.ceil(2 * (R + ST_SK) / VIL_G) + 2, gx0 = X - R - ST_SK - VIL_G, gz0 = Z - R - ST_SK - VIL_G, DR = new Float32Array(GN * GN).fill(1e9), DL = new Float32Array(GN * GN).fill(1e9), M = VIL_SK + VIL_G;
    const cap = (D, ax, az, bx, bz, r) => {   // a capsule of radius r round the piece a-b
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - M - gx0) / VIL_G)), x1 = Math.min(GN - 1, Math.ceil((Math.max(ax, bx) + r + M - gx0) / VIL_G)), z0 = Math.max(0, Math.floor((Math.min(az, bz) - r - M - gz0) / VIL_G)), z1 = Math.min(GN - 1, Math.ceil((Math.max(az, bz) + r + M - gz0) / VIL_G));
      const dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1;
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = gx0 + i * VIL_G, z = gz0 + j * VIL_G, t = clamp(((x - ax) * dx + (z - az) * dz) / ll, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - r, k = j * GN + i; if (d < D[k]) D[k] = d; }
    };
    for (const q of st) for (let k = 2; k < q.p.length; k += 2) cap(DR, q.p[k - 2], q.p[k - 1], q.p[k], q.p[k + 1], q.w + 5);
    for (const u of sl) { cap(DL, u.x - u.ux * 16, u.z - u.uz * 16, u.x + u.ux * 16, u.z + u.uz * 16, 62); if (u.far) cap(DL, u.bx, u.bz, u.x, u.z, 8); }
    for (const u of fl) cap(DL, u.x + u.nx * 30, u.z + u.nz * 30, u.x + u.nx * (30 + u.fd), u.z + u.nz * (30 + u.fd), u.fw + 2);
    if (sq) cap(DL, sq.x, sq.z, sq.x, sq.z, sq.r + 8);
    const EM = est.length ? Estate.land(est, { DL, gx0, gz0, GN, G: VIL_G, capsule: cap }) : null;   // (the land of an estate is graded)
    if (gr) cap(DL, gr.x - gr.ux * gr.L / 2, gr.z - gr.uz * gr.L / 2, gr.x + gr.ux * gr.L / 2, gr.z + gr.uz * gr.L / 2, gr.W / 2 + this.wid(0) * 2 + 8);
    const D = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i, x = gx0 + i * VIL_G, z = gz0 + j * VIL_G, f = fit(x, z), lnd = EM && EM[k] ? DL[k] : Math.max(DL[k], (f - VIL_TOL) * 6);
      D[k] = Math.max(Math.min(DR[k], lnd), Math.hypot(x - X, z - Z) - (R - 12));
    }
    return { ty: TY, cx, cz, st, sl, sq, gr, a0, lk, est, G: { x0: gx0, z0: gz0, n: GN, D } };
  },
  inGreen(g, x, z, m) { const a = (x - g.x) * g.ux + (z - g.z) * g.uz, b = -(x - g.x) * g.uz + (z - g.z) * g.ux, t = a / (g.L / 2 + m); return Math.abs(t) < 1 && Math.abs(b) <= (g.W / 2 + m) * Math.sqrt(1 - t * t); },
  // the point at arclength t of a polyline: [x, z, ux, uz]
  at(p, t) {
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (t <= l || k === p.length - 2) { if (l < 1e-6) continue; const f = clamp(t / l, 0, 1); return [p[k - 2] + dx * f, p[k - 1] + dz * f, dx / l, dz / l]; } t -= l; }
    return null;
  },

  // ---- Settle.plan: the streets and the square or the green (returns the plaza [x, z, r] in plan cells). A generator: a step of
  // the plan ends after every street (Settle.step) ----
  *layG(V, o) {
    const { ox, oz, road, cp, SP, RW, SF, fillDisc, m, S, PARK, WATER, snow, dry, rnd } = o;
    for (const q of V.st) {
      if (q.ave) continue;
      const k = q.lv === 4 && !SP[4] ? 1 : q.lv, pf = SP ? cp(SP[k]) : null;
      for (let i = 2; i < q.p.length; i += 2) { road(q.p[i - 2] - ox, q.p[i - 1] - oz, q.p[i] - ox, q.p[i + 1] - oz, RW[Math.min(2, k)], 0, SF, pf); if ((i & 15) === 0) yield 'streets'; }
      yield 'streets';
    }
    if (V.gr) {   // the green: grass, a pond at one end, the old tree in the middle (A.square)
      const g = V.gr, x0 = Math.max(0, Math.floor(g.x - ox - g.L / 2 - 4)), x1 = Math.min(S - 1, Math.ceil(g.x - ox + g.L / 2 + 4)), z0 = Math.max(0, Math.floor(g.z - oz - g.L / 2 - 4)), z1 = Math.min(S - 1, Math.ceil(g.z - oz + g.L / 2 + 4));
      const pond = !snow && !dry && rnd() < .7, pe = rnd() < .5 ? 1 : -1, px = g.x + g.ux * g.L * .28 * pe, pz = g.z + g.uz * g.L * .28 * pe, pr = g.W * .26;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const q = z * S + x; if (m[q] || !this.inGreen(g, x + ox, z + oz, 0)) continue; m[q] = pond && Math.hypot(x + ox - px, z + oz - pz) < pr ? WATER : PARK; }
      return [Math.round(g.x - ox), Math.round(g.z - oz), -Math.round(g.W / 2)];
    }
    const q = V.sq; if (q.r) fillDisc(Math.round(q.x - ox), Math.round(q.z - oz), q.r, SF, true);
    return [Math.round(q.x - ox), Math.round(q.z - oz), q.r || 8];
  },
  // the houses on their slots, the drives of the farms
  lots(V, o) {
    const { ox, oz, lot, m, S, YARD, PATH } = o;
    for (const u of V.sl) {
      let r = null;   // the slot, or a little along the street either way (the house the grammar picks may be wider than the slot)
      for (const dd of [0, 9, 18]) { for (const sh of [0, 10, -10, 20, -20]) if ((r = lot(Math.round(u.lx + u.ux * sh + u.nx * dd - ox), Math.round(u.lz + u.uz * sh + u.nz * dd - oz), { z: u.tz, sb: u.far ? 30 : null, fr: [-u.nx, -u.nz] }))) break; if (r) break; }   // deeper: an upright lot by a slanting street   // a farm stands back from the street by itself (sb)
      u.ok = !!r;
      if (r && u.far) {   // a drive from the street to the front of the farmhouse, over the grass only: it ends where it meets anything else (the farm's yard)
        const fx = (r.x0 + r.x1) / 2 + ox, fz = (r.z0 + r.z1) / 2 + oz, ax = u.bx - u.nx * 4, az = u.bz - u.nz * 4, L = Math.hypot(fx - ax, fz - az) || 1, n = Math.ceil(L), px = -(fz - az) / L, pz = (fx - ax) / L;
        for (let i = 0; i <= n; i++) {
          const x = ax + (fx - ax) * i / n, z = az + (fz - az) * i / n, ci = Math.round(z - oz) * S + Math.round(x - ox), cv = m[ci];
          if (i > 6 && cv !== 0 && cv !== PATH) break;
          for (let d = -1.5; d <= 1.5; d += .5) { const xi = Math.round(x + px * d - ox), zi = Math.round(z + pz * d - oz); if (xi < 0 || zi < 0 || xi >= S || zi >= S) continue; if (m[zi * S + xi] === 0) m[zi * S + xi] = PATH; }
        }
      }
    }
  },
  // the strips of field behind the houses: the width of the plot, crops in narrower bands (wheat, vegetables, a strip of meadow), a haystack
  fields(V, o) {
    const { ox, oz, m, S, FIELD, FIELD2, ins, A, I, rnd } = o;
    for (const u of V.sl) {
      if (!u.ok || u.fd <= 12) continue;
      const a0 = 30 - 4, bw = rnd.int(7, 12), crop = [rnd() < .6 ? FIELD : FIELD2, rnd() < .5 ? FIELD : FIELD2, 0]; let hay = rnd() < .35;
      for (let a = -u.fw; a <= u.fw; a += .5) {
        const band = crop[(Math.floor((a + u.fw) / bw) + (u.st & 1)) % 3];
        for (let b = a0; b <= a0 + u.fd; b += .5) {
          const x = u.x + u.ux * a + u.nx * b, z = u.z + u.uz * a + u.nz * b, xi = Math.round(x - ox), zi = Math.round(z - oz); if (xi < 0 || zi < 0 || xi >= S || zi >= S) continue;
          const q = zi * S + xi; if (m[q] || !ins(xi, zi)) continue; m[q] = band || 0;
          if (band === FIELD && hay && b > a0 + u.fd * .5 && Math.abs(a) < 2) { hay = false; A.box(Math.round(x), 0, Math.round(z), Math.round(x) + 4, 3, Math.round(z) + 3, I.hay); }
        }
      }
    }
  },
};
