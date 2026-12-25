// ---------- settlement planning: street networks, lot subdivision, architecture & Lv block ----------
// Extends Settle (34_settle.js) with incremental generator planning (Settle.plan, Settle.step, planG),
// architectural volume/civic/landmark assembly (Settle.arch), and Lv level B (block) records.
const LMK_HALL_GW = 138;   // worlds where the hall of a place without stilts is built (its floor had no height: nothing of it was drawn)
// worlds where nothing made stands across the way out of a door (docs/ARCHITECTURE.md "Every door and every yard has its way"):
// the gate of an allotment is before the door of its arbour, the apron of a car wash is a floor, the pallets and the lorry of a warehouse
// keep off its door (37_estate.js, 79_bldg.js), a bus stop stands clear of the doors of the street
const DOOR_FREE_GW = 139, DOOR_WAY = 12;
const SettlePlan = {
  // the way out of a door: four cells before it, two wider than the door on each side [x0, z0, x1, z1]
  doorRect(v) {
    const s = 4, w = (v.dw || 3) + 4, cs = Math.cos(v.door), sn = Math.sin(v.door);
    const mx = (v.x0 + v.x1) / 2, mz = (v.z0 + v.z1) / 2, fx = mx + cs * (v.x1 - v.x0) / 2, fz = mz + sn * (v.z1 - v.z0) / 2;
    const ax = fx + cs * (s / 2), az = fz + sn * (s / 2), dx = Math.abs(cs) * s / 2 + Math.abs(sn) * w / 2, dz = Math.abs(sn) * s / 2 + Math.abs(cs) * w / 2;
    return [Math.floor(ax - dx), Math.floor(az - dz), Math.ceil(ax + dx), Math.ceil(az + dz)];
  },
  // function kept as a generator ("Using generators to split work", C. Bell 2022), the budget of a frame owned by the one queue (29_jobs.js).
  plan(L, s) {
    if (L && !L._standin && L.T) L.T._L = L;
    if (s.plan && s.plan.L && s.plan.L._standin && L && !L._standin) s.plan = null;
    if (!s.plan) this.step(L, s, Infinity);
    return s.plan;
  },
  // the plan when it is whole, else null: nothing is made
  ready(s) { return s.pj ? null : s.plan; },
  // plan is not whole, else null: who makes columns inside a frame waits for that plan first (Land.jmake, Walk.arriving)
  owed(T, X0, Z0) { const s = this.at(T, X0, Z0); return s && !s.plan && s.x + s.R >= X0 && s.x - s.R <= X0 + 15 && s.z + s.R >= Z0 && s.z - s.R <= Z0 + 15 ? s : null; },
  // without a whole plan and without a far record the tile can be drawn from, else null
  farOwed(L, X0, Z0, size, step) {
    const T = L.T, far = this.farOk(X0, Z0, step);
    for (const s of this.over(T, X0 - step, Z0 - step, X0 + size + step, Z0 + size + step, [])) if (!s.plan && !(far && (s.fr && s.fr.pal === L.pal || T._fr && T._fr.has(this.fkey(s))))) return s;
    return null;
  },
  // a walk into a town keeps at 0 (tools/townwalk.test.mjs).
  soon(L, s) { if (s.plan) return s.plan; if (!this.fr() || !L.townAsk || s.pj && s.pj.run) return this.plan(L, s); L.townAsk(s, 0); return null; },
  fr() { return typeof Land !== 'undefined' && Land.fr; },
  // make the plan for ms milliseconds, at least one stage → true when it is whole. upto 'built': no further than the far look of the
  // town reads it (planFar); a plan that stopped there is parked: it is not the plan under way, another may be made meanwhile
  step(L, s, ms, upto) {
    if (s.plan) return true;
    const U = this.pj;
    if (ms !== Infinity && !upto && !(U && U.run) && this.ask(L, s)) return false;   // (who can come again waits for a worker's plan)
    if (U && U.run) { ms = Infinity; upto = null; }
    else if (upto && s.pj && s.pj.far) return false;
    if (ms === Infinity && !upto && this.fr() && !(U && U.run)) { this.late++; if (this.spy) this.spy(s); }
    if (U && U.run) ms = Infinity;
    else if (U && U.s !== s) { if (ms !== Infinity) return this.step(U.L, U.s, ms), false; this.step(U.L, U.s, Infinity); }
    const j = s.pj || (s.pj = { s, L, g: this.planG(L, s), P: null, run: 0, n: 0, at: '', far: 0, pk: 0 });
    if (j.pk) this.unpark(j);
    if (!this.pj) this.pj = j;
    const t0 = now(), T = L.T, q0 = T.q, cut = j.n > 0; let r, ok = false;
    s.plan = j.P; j.run++; if (cut) T.q = j.q;
    try { do { r = j.g.next(); j.n++; j.at = r.value; if (r.value === 'built') j.far = 1; } while (!r.done && now() - t0 < ms && !(upto && j.far)); ok = true; }
    finally { j.run--; if (!ok || r.done) { s.pj = null; if (this.pj === j) this.pj = null; } if (!ok) { s.plan = null; if (cut) T.q = q0; } }   // (a plan cut half way is not the plan: a failure ends the generator, Land.tryCol)
    if (r.done) { if (cut) T.q = q0; if (T._plOut) T._plOut.push(this.fkey(s)); return true; }   // (a worker tells the page which plans it finished: LodPool.plOut)
    j.P = s.plan; s.plan = null; j.q = T.q; T.q = q0;
    if (upto && j.far && this.pj === j && !j.run) { this.pj = null; this.park(j); }
    return false;
  },
  wq: new Map(), PLAN_TRY: 3, PLAN_WAIT: 30000,
  // page: is a worker making the plan of s for the land L (asked now if not; 34_settle_work.js) → false: the page makes it
  ask(L, s) {
    if (IN_WORKER || L._standin || !L.pid || typeof LodPool === 'undefined' || !LodPool.ok) return false;
    let q = s.pq;
    if (q && q.L !== L) q = s.pq = null;
    if (q && q.bad) return false;
    if (q && q.j && q.pid === L.pid && now() - q.t < this.PLAN_WAIT) return true;
    if (q && q.j) { this.wq.delete(q.j); if (q.pid === L.pid) { q.bad = 1; return false; } }   // (no answer in time: the page's steps)
    const n = q ? q.n + 1 : 1;
    if (n > this.PLAN_TRY) { q.bad = 1; return false; }
    const j = LodPool.plan(L, s); if (!j) return false;
    q = s.pq = { j, s, L, pid: L.pid, n, t: now(), bad: 0 }; this.wq.set(j, q); this.asked = (this.asked | 0) + 1;
    return true;
  },
  // ---- the plan as far as the far look of a town reads it ----
  // A far tile draws a town from its streets, grounds and volumes (Settle.farRec); the plants of the town, its doors and the insides
  // behind them are half of the work of a plan and none of them is in that picture. So the far look takes the plan as it stands at
  // the stage 'built' (planFinishG: from there on nothing farRec reads changes) and leaves the rest undone: the generator is kept
  // (s.pj, parked) and whoever needs the whole plan (Settle.plan, Settle.step) goes on from there. A few parked plans are kept, the
  // oldest is let go (its record is made; the plan is made from the start if somebody comes close).
  pk: [], PARK: 4,
  planFar(L, s) {
    if (L && !L._standin && L.T) L.T._L = L;
    if (s.plan && s.plan.L && s.plan.L._standin && L && !L._standin) s.plan = null;
    if (!s.plan) this.step(L, s, Infinity, 'built');
    return s.plan || (s.pj && s.pj.far ? s.pj.P : this.plan(L, s));
  },
  park(j) { j.pk = 1; this.pk.push(j); const n = typeof Mem !== 'undefined' && Mem.small() ? 1 : this.PARK; while (this.pk.length > n) { const o = this.pk.shift(); o.pk = 0; if (o.s.pj === o && !o.run) o.s.pj = null; } },
  unpark(j) { j.pk = 0; const i = this.pk.indexOf(j); if (i >= 0) this.pk.splice(i, 1); },
  *planG(L, s) {
    const cx = this.planInit(L, s);
    yield 'grown';
    yield* this.planStreetsG(cx);
    yield* this.planWaysG(cx);
    yield* this.planDistrictsG(cx);
    yield* this.planLotsG(cx);
    return yield* this.planFinishG(cx);
  },
  planInit(L, s) {
    const { ROAD, WALK, PLAZA, LINE, PATH, FIELD, FIELD2, PARK, WATER } = SM;
    const R = s.R, S = 2 * R + 1, m = new Uint8Array(S * S), rnd = RNG(s.seed), st0 = ST_STYLES[s.style], c = R, kind = s.kind, B = L.B;
    const GV = Arch.G[s.style];
    const GA = s.cu ? Cult.make(s) : GV[Math.min(GV.length - 1, Arch.force != null ? Arch.force : (hash2(s.seed & 65535, 5, 77) * GV.length) | 0)];
    const st = tallSt(Object.assign({}, st0, GA.st, { A: GA }));
    const WVON = kind > 0, FACED = true, URB = kind > 0;
    const Re = R - 10, Rb = s.wall && !WVON ? Re - 14 : Re - 2, ox = s.x - R, oz = s.z - R, id = p => L.bid(p[0], p[1]);
    const snow = s.b === 1, dry = s.b === 2 || s.b === 6;
    const I = {
      walls: (st.A.walls || st.walls).map(id), w2: id(st.w2), roofs: st.roofs.map(id),
      road: madeId(L, id(st.road)), walk: madeId(L, id(st.walk)), plaza: madeId(L, id(st.plaza)), path: madeId(L, id(st.path)), line: B.line,
      glass: L.bid(MAT.glass, '#bfe3f2'), lit: B.glow, floor: L.bid(MAT.wood, '#a47b52'), slab: L.bid(MAT.concrete, '#b9b6ae'),
      stone: L.bid(MAT.stone, '#9a968f'), dark: L.bid(MAT.metal, '#3a3a40'), soil: L.bid(MAT.dirt, '#6e5238'), flowers: B.flower,
      wheat: L.bid(MAT.leaves, '#d8b84a'), veg: L.bid(MAT.leaves, '#4f9a3c'), lodWheat: L.bid(MAT.plain, '#cdb04a'),
      lodVeg: L.bid(MAT.plain, '#6f9a3c'), lodGlass: L.bid(MAT.plain, '#5f7f9c'),
      park: snow ? B.snow : dry ? B.bg[s.b] : L.bid(MAT.grass, '#58b04a'), red: L.bid(MAT.plain, '#b8372c'),
      gold: L.bid(MAT.metal, '#d8b040'), white: L.bid(MAT.plain, '#f4f1e8'), hay: L.bid(MAT.sand, '#d8b84a'),
      tints: ['#7fb0d0', '#6fa8a0', '#8090a8', '#a0c4d8', '#5a7890'].map(h => L.bid(MAT.glass, h)), teal: L.bid(MAT.tile, '#2f9a9a'),
      water: B.water, dark2: L.bid(MAT.wood, '#4a3324'),
      awn: ['#d8443c', '#3a7fa8', '#3e8948', '#e8a030', '#f4f1ea'].map(h => L.bid(MAT.fabric, h)),
      wallC: st.wallC ? id(st.wallC) : 0, leaf: snow ? B.snowleaf : B.leaf[0],
    };
    const ug = kind > 0 && typeof Under !== 'undefined' ? Math.max(1, (L.opt || 0).gw | 0) : 0;
    const P = s.plan = {
      s, m, S, ox, oz, y: s.y, bld: [], boxes: [], trees: [], grid: new Map(), I, sf: new Uint16Array(16), lf: new Uint16Array(16),
      wallR: s.wall && !WVON ? Re - 4 : 0, bx: Math.floor(ox / 32) * 32, bz: Math.floor(oz / 32) * 32, L,
      shops: [], parking: [], grow: [], parks: [], homes: [], seats: [], play: [], sw: 0, ug,
    };
    P.neon = typeof Neon !== 'undefined' && Neon.on(L) ? Neon.town(GA, s.style, kind) : 0;
    P.sf[ROAD] = I.road; P.sf[WALK] = I.walk; P.sf[PLAZA] = I.plaza; P.sf[LINE] = I.line; P.sf[PATH] = I.path;
    P.sf[FIELD] = I.soil; P.sf[FIELD2] = I.soil; P.sf[PARK] = I.park; P.sf[SM.LOT] = I.road;
    P.lf.set(P.sf); P.lf[LINE] = I.road; P.lf[FIELD] = I.lodWheat; P.lf[FIELD2] = I.lodVeg; P.lf[WATER] = B.water;
    const V = kind === 0 ? Vill.make(L.T, s) : null, WV = WVON ? Weave.make(L.T, s) : null, VD = V || WV;
    const disc = VD ? (x, z, r) => (x - c) * (x - c) + (z - c) * (z - c) <= r * r && Vill.d(VD, ox + x, oz + z) <= -3 : (x, z, r) => (x - c) * (x - c) + (z - c) * (z - c) <= r * r;
    const onRd = VD ? (x, z) => (x - c) * (x - c) + (z - c) * (z - c) <= Re * Re && Vill.d(VD, ox + x, oz + z) <= 0 : (x, z) => disc(x, z, Re);
    const SP = Street.set(kind, 1), RW = SP.slice(0, 3).map(p => p.w), blvd = kind > 0 && rnd() < (GA.blvd == null ? .88 : GA.blvd);
    const SW = kind === 0 ? 0 : st.sw ? (kind === 1 ? 2 : st.sw + 1) : 0, SF = kind === 0 ? PATH : ROAD;
    const stTrees = [], lamps = [], benches = [], stops = [], streets = [], segs = [], own = new Uint16Array(S * S);
    P.sg = segs; P.sqp = WV ? WV.sq : 0;
    return { L, s, P, m, S, R, c, kind, ox, oz, Re, Rb, snow, dry, rnd, st, GA, I, V, WV, VD, URB, FACED, disc, onRd, SP, RW, SW, SF, blvd, stTrees, lamps, benches, stops, streets, segs, own };
  },
  *planStreetsG(cx) {
    const { L, s, P, m, S, R, c, kind, ox, oz, Re, Rb, snow, dry, rnd, st, GA, V, WV, VD, disc, onRd, SP, RW, SW, SF, blvd, stTrees, lamps, benches, stops, streets, segs, own } = cx;
    const { ROAD, WALK, PLAZA, LINE, PATH, PARK, WATER } = SM;
    let sid = 0, cur = 0, oldOn = kind > 0 && s.layout !== 'grid' && s.layout !== 'radial';
    const mkL = kind === 0 ? 0 : st.road[0] === MAT.stone || st.road[0] === MAT.concrete ? 2 : 1, cp = p => Object.assign({}, p, { id: ++sid, mk: mkL });
    const owS = kind > 0 ? clamp((GA.ow != null ? GA.ow : STR_OW[s.style] || 0) * (.6 + hash2(s.seed & 65535, 41, 7) * .7), 0, .95) : 0, oldR = Re * (s.layout === 'mixed' ? .44 : .46);
    const prof = (w, x, z, lvl) => {
      let k = RW.indexOf(w); if (k < 0) { k = 0; for (let i = 1; i < 3; i++) if (Math.abs(RW[i] - w) < Math.abs(RW[k] - w)) k = i; }
      if (oldOn && Math.hypot(x - c, z - c) < oldR) return cp(SP[lvl || k ? hash2(Math.round(x), Math.round(z), s.seed & 65535 ^ 0x5157) < owS ? 3 : 2 : s.layout === 'mixed' ? 2 : 1]);
      return cp(SP[k]);
    };
    // --- streets: thick segments rasterised into the mask ---
    const piece = (ax, az, bx, bz, w, sw, sf) => {
      const e = w + sw + 1, x0 = Math.max(0, Math.floor(Math.min(ax, bx) - e)), x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx) + e)), z0 = Math.max(0, Math.floor(Math.min(az, bz) - e)), z1 = Math.min(S - 1, Math.ceil(Math.max(az, bz) + e));
      const dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1, len = Math.sqrt(ll), el = (e + 1) * len, sl = Math.abs(dz) > .5;
      for (let z = z0; z <= z1; z++) {
        let xa = x0, xb = x1; if (sl) { const u = ax + (z - az) * dx / dz, h = el / Math.abs(dz); xa = Math.max(x0, Math.floor(u - h)); xb = Math.min(x1, Math.ceil(u + h)); }
        for (let x = xa; x <= xb; x++) {
        const t = clamp(((x - ax) * dx + (z - az) * dz) / ll, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d > w + sw || !onRd(x, z)) continue;
        const q = z * S + x, v = m[q];
        if (d <= w) { if (v === LINE) m[q] = sf; else if (v !== ROAD && v !== PATH) m[q] = sf; if (own) { const o = own[q]; own[q] = !o || o === cur ? cur : 65535; } }
        else if (v === 0 || v === PARK) m[q] = WALK;
      } }
    };
    const road = (ax, az, bx, bz, w, sw, sf, pf) => {
      const len = Math.hypot(bx - ax, bz - az); if (len < .5) return;
      if (!pf) pf = prof(w, ax, az, 0); w = pf.w; sw = SW ? pf.sw : 0; cur = pf.id;
      const n = Math.abs(bx - ax) < .01 || Math.abs(bz - az) < .01 ? 1 : Math.ceil(len / 40);
      for (let i = 0; i < n; i++) piece(lerp(ax, bx, i / n), lerp(az, bz, i / n), lerp(ax, bx, (i + 1) / n), lerp(az, bz, (i + 1) / n), w, sw, sf);
      if (sw && sf === ROAD && len > 8) streets.push([ax, az, bx, bz, w, len]);
      segs.push([ax, az, bx, bz, w, sw, len, pf]);
      if (kind > 0 && sw) {
        const nx = -(bz - az) / len, nz = (bx - ax) / len, off = w + Math.max(1, sw - 1.5), hz = Math.abs(bx - ax) >= Math.abs(bz - az), at = (t, sd) => [Math.round(ax + (bx - ax) * t / len + nx * off * sd), Math.round(az + (bz - az) * t / len + nz * off * sd), hz, (hz ? nz * sd : nx * sd) < 0 ? -1 : 1];
        for (let t = 50 + rnd() * 30, i = 0; t < len - 16; t += rnd.int(70, 120), i++) benches.push(at(t, i & 1 ? -1 : 1));
        if (w >= RW[1] && len > 150 && Math.abs(Math.abs(bx - ax) - Math.abs(bz - az)) > len * .5) stops.push(at(len * rnd.range(.35, .65), rnd() < .5 ? 1 : -1));
        else if (w >= RW[0] && len < 20 && rnd() < .12) stops.push(at(len / 2, rnd() < .5 ? 1 : -1));
      }
      if (blvd && sw && sf === ROAD && w >= RW[1]) { const nx = -(bz - az) / len, nz = (bx - ax) / len, off = w + 1.2; for (let t = 10 + rnd() * 6; t < len - 6; t += 20) for (const sd of [1, -1]) stTrees.push([Math.round(ax + (bx - ax) * t / len + nx * off * sd), Math.round(az + (bz - az) * t / len + nz * off * sd)]); }
      if (kind > 0) { const nx = -(bz - az) / len, nz = (bx - ax) / len, off = w + (sw ? 1.5 : -1); for (let t = 26 + rnd() * 20, i = 0; t < len - 10; t += 62, i++) { const sd = i & 1 ? 1 : -1; lamps.push([Math.round(ax + (bx - ax) * t / len + nx * off * sd), Math.round(az + (bz - az) * t / len + nz * off * sd)]); } }
    };
    const isRoad = (x, z) => { x = Math.round(x); z = Math.round(z); if (x < 0 || z < 0 || x >= S || z >= S) return false; const v = m[z * S + x]; return v === ROAD || v === PATH || v === LINE; };
    const walk = (x, z, a, len, w, sw, sf, lim, curl, pf, lvl) => {
      const pts = [[x, z, a]], stp = 14;
      if (!pf) pf = prof(w, x, z, lvl); w = pf.w; sw = SW ? pf.sw : 0;
      for (let d = 0, n = 0; d < len; d += stp, n++) {
        a += (rnd() - .5) * curl;
        const nx = x + Math.cos(a) * stp, nz = z + Math.sin(a) * stp;
        if (n >= 2) for (const da of [0, .45, -.45]) { const hx = x + Math.cos(a + da) * (stp + w + 12), hz = z + Math.sin(a + da) * (stp + w + 12); if (isRoad(hx, hz)) { road(x, z, hx, hz, w, sw, sf, pf); return pts; } }
        road(x, z, nx, nz, w, sw, sf, pf); x = nx; z = nz; pts.push([x, z, a]);
        if (!disc(x, z, lim)) break;
      }
      if (pf && pf.ow) Object.assign(pf, Street.two(pf));
      return pts;
    };
    const grow = (pts, lvl, max, lim) => {
      if (lvl > max) return;
      for (let i = 2 + rnd.int(0, 3); i < pts.length - 1; i += 7 + rnd.int(0, 3)) {
        const p = pts[i], sd = rnd() < .5 ? 1 : -1;
        for (const k of rnd() < .45 ? [sd, -sd] : [sd]) grow(walk(p[0], p[1], p[2] + k * (Math.PI / 2 + (rnd() - .5) * .5), rnd.range(110, 260) / (lvl * .5 + .5), RW[Math.min(2, lvl)], SW && lvl < 2 ? SW : SW ? SW - 1 : 0, SF, lim, .32, null, lvl), lvl + 1, max, lim);
      }
    };
    const organic = (lim, max) => {
      const a0 = rnd() * TAU, A = walk(c, c, a0, 2 * R, RW[0], SW, SF, lim, .3), Bk = walk(c, c, a0 + Math.PI + (rnd() - .5) * .6, 2 * R, RW[0], SW, SF, lim, .3);
      grow(A, 1, max, lim); grow(Bk, 1, max, lim);
    };
    const fillRect = (x0, z0, x1, z1, v, only) => { for (let z = Math.max(0, z0); z <= Math.min(S - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(S - 1, x1); x++) { const q = z * S + x; if ((only ? m[q] === only - 1 : m[q] === 0) && disc(x, z, Rb)) m[q] = v; } };
    const fillDisc = (cx, cz, r, v, over) => { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && z >= 0 && x < S && z < S && Math.hypot(x - cx, z - cz) <= r && (over || m[z * S + x] === 0)) m[z * S + x] = v; };
    const ring = (r, w, sw, sf) => { const n = Math.max(12, Math.round(TAU * r / 22)), pf = cp(SP[Math.max(0, RW.indexOf(w))]); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; road(c + Math.cos(a) * r, c + Math.sin(a) * r, c + Math.cos(b) * r, c + Math.sin(b) * r, w, sw, sf, pf); } };
    const owG = [0, 0];
    const grid = rin => {
      const lines = () => { const a = []; let p = c - Re + rnd.int(8, 40); while (p < c + Re - 8) { const av = rnd() < .22; a.push([p, av ? RW[0] : RW[1], av ? SW : Math.max(0, SW - 1)]); p += rnd.int(112, 160) * (rnd() < .15 ? 1.5 : 1) + 2 * a[a.length - 1][1]; } return a; };
      const xs = lines(), zs = lines();
      const run = (p, w, sw, vert, others) => {
        const hc = Math.sqrt(Math.max(0, Re * Re - (p - c) * (p - c))); let a = c - hc, b = c + hc;
        if (rnd() < .2 && others.length > 2) { const o = rnd.pick(others)[0]; if (rnd() < .5) a = Math.max(a, o); else b = Math.min(b, o); }
        const segs = []; const hi = rin && Math.abs(p - c) < rin ? Math.sqrt(rin * rin - (p - c) * (p - c)) : 0;
        if (hi) { if (a < c - hi) segs.push([a, c - hi]); if (b > c + hi) segs.push([c + hi, b]); } else segs.push([a, b]);
        let pf = null, flip = false;
        pf = cp(SP[w === RW[0] ? 0 : 1]); if (kind > 0 && w !== RW[0] && Math.abs(p - c) < Re * .4 && hash2(p, vert ? 1 : 2, s.seed & 65535 ^ 0x77) < owS * .6) { pf = cp(SP[4]); flip = !!(owG[vert ? 1 : 0]++ & 1); }
        for (const g of segs) if (g[1] - g[0] > 20) { const u = flip ? g[1] : g[0], v = flip ? g[0] : g[1]; vert ? road(p, u, p, v, w, sw, SF, pf) : road(u, p, v, p, w, sw, SF, pf); }
      };
      for (const l of xs) run(l[0], l[1], l[2], true, zs); for (const l of zs) run(l[0], l[1], l[2], false, xs);
      if (!rin && rnd() < .4) { const a = rnd() * Math.PI; road(c - Math.cos(a) * Re, c - Math.sin(a) * Re, c + Math.cos(a) * Re, c + Math.sin(a) * Re, RW[0], SW, SF); }
      if (!rin) {
        const br = arr => { let a = c - 60, b = c + 60; for (const l of arr) { if (l[0] <= c) a = l[0]; else { b = l[0]; break; } } return [a, b]; }, bx = br(xs), bz = br(zs);
        fillRect(Math.round(bx[0]), Math.round(bz[0]), Math.round(bx[1]), Math.round(bz[1]), s.style === 'modern' || rnd() < .4 ? PARK : PLAZA);
      }
    };
    let plaza = null;
    const lay = s.layout;
    if (V) plaza = yield* Vill.layG(V, { ox, oz, road, cp, SP, RW, SF, fillDisc, m, S, PARK, WATER, snow, dry, rnd });
    else if (WV) plaza = yield* Weave.layG(WV, { ox, oz, road, cp, SP, RW, SF, m, S, PLAZA, fillDisc, oneWay: q => q.core && q.ends === 3 && hash2(Math.round(q.p[0]), Math.round(q.p[1]), s.seed & 65535 ^ 0x5157) < owS });
    else if (lay === 'grid') { grid(0); plaza = [c, c, 20]; }
    else if (lay === 'radial') {
      const rp = rnd.int(26, 40), n0 = rnd.int(5, 8), a0 = rnd() * TAU, stepR = Math.round(rnd.int(84, 110) * 1.35), rings = [];
      fillDisc(c, c, rp, PLAZA, true); plaza = [c, c, rp];
      for (let r = rp + stepR; r < Re - 30; r += stepR) rings.push(r);
      for (const r of rings) ring(r, RW[1], Math.max(0, SW - 1), SF);
      for (let lv = 0, n = n0; lv < 3; lv++, n *= 2) {
        const from = lv === 0 ? rp - 2 : rings.find(r => TAU * r / n > 150); if (from == null) break;
        for (let i = 0; i < n; i++) { if (lv > 0 && !(i & 1)) continue; const a = a0 + i / n * TAU + (rnd() - .5) * (lv ? .06 : .14); road(c + Math.cos(a) * from, c + Math.sin(a) * from, c + Math.cos(a) * Re, c + Math.sin(a) * Re, lv ? RW[1] : RW[0], lv ? Math.max(0, SW - 1) : SW, SF); }
      }
    }
    else if (lay === 'organic') { organic(Re, kind + 1); plaza = [c, c, 0]; }
    else if (lay === 'mixed') { const rin = Math.round(Re * .42); organic(rin - 6, 2); oldOn = false; ring(rin, RW[0], SW, SF); grid(rin); plaza = [c, c, 0]; }
    else if (lay === 'linear') {
      const a0 = rnd() * TAU, A = walk(c, c, a0, 2 * R, RW[0], 0, SF, Re, .22), Bk = walk(c, c, a0 + Math.PI, 2 * R, RW[0], 0, SF, Re, .22);
      for (const pts of [A, Bk]) for (let i = 3; i < pts.length - 2; i += 4 + rnd.int(0, 3)) {
        const p = pts[i]; walk(p[0], p[1], p[2] + (rnd() < .5 ? 1 : -1) * Math.PI / 2, rnd.range(50, 110), RW[2], 0, SF, Re, .2);
      }
      plaza = [c, c, 0];
    }
    else if (lay === 'green') {
      const rg = rnd.int(26, 40), n = rnd.int(3, 5), a0 = rnd() * TAU; fillDisc(c, c, rg, PARK, true); ring(rg + RW[1] + 1, RW[1], 0, SF);
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + (rnd() - .5) * .4; grow(walk(c + Math.cos(a) * (rg + 4), c + Math.sin(a) * (rg + 4), a, 2 * R, RW[0], SW, SF, Re, .25), 2, kind + 1, Re); }
      if (rnd() < .6 && !snow && !dry) fillDisc(c + rnd.int(-6, 6), c + rnd.int(-6, 6), rg * .45, WATER, true);
      plaza = [c, c, -rg];
    }
    else { const a0 = rnd() * TAU; for (let i = 0; i < 4; i++) grow(walk(c, c, a0 + i * Math.PI / 2 + (rnd() - .5) * .3, 2 * R, RW[0], SW, SF, Re, .2), 2, kind + 1, Re); plaza = [c, c, 0]; }
    yield 'streets';
    if (plaza[2] === 0) { const rp = kind === 0 ? rnd.int(10, 16) : rnd.int(18, 30); fillDisc(c, c, rp, kind === 0 ? PATH : PLAZA, true); plaza[2] = rp; }
    Object.assign(cx, { plaza, cp, piece, road, walk, isRoad, fillRect, setCur: v => { cur = v; } });
  },
  *planWaysG(cx) {
    const { L, s, P, m, S, R, c, kind, ox, oz, Re, WV, VD, onRd, SP, RW, SW, SF, plaza, cp, piece, walk, isRoad, setCur } = cx;
    const { ROAD, WALK, PLAZA, LINE, PATH, WATER } = SM;
    // --- the roads of the network (35_roads.js) come in at the edge and run on as streets towards the square until they
    //     meet a street of the plan: a motorway becomes a main street, a road a side street, a track a lane ---
    if (typeof Roads !== 'undefined' && !VD) for (const e of Roads.into(L.T, s)) {
      const dx = s.x - e.x, dz = s.z - e.z, d = Math.hypot(dx, dz) || 1, r0 = Re - 1, w = kind === 0 ? RW[e.cls > 1 ? 0 : 1] : e.cls > 2 ? RW[0] : e.cls === 2 ? Math.max(RW[1], 6) : RW[2];
      walk(c - dx / d * r0, c - dz / d * r0, Math.atan2(dz, dx), r0 - Math.max(8, Math.abs(plaza[2]) - 2), w, e.cls > 1 ? SW : 0, SF, Re, .1, cp(SP[Math.max(0, RW.indexOf(w))]));
    }
    yield 'roads in';
    // --- a footpath of the network that ends here runs on as a path to the nearest street (straight in, no draw of the town's dice),
    //     then every cell a road, a ramp or a footpath of the network paints is kept: no lot is put over it (Roads.keepG) ---
    if (typeof Roads !== 'undefined' && Roads.ok(L.T)) {
      // (P.fp: the pieces painted, world cells: [ax, az, bx, bz, half width]; the navigator's ways of the town, Navi.tg)
      if (WV && WV.feet) for (const p of WV.feet) {
        const n = (p.length >> 1) - 1, way = (x, z) => { const v = m[Math.round(z) * S + Math.round(x)]; return v === ROAD || v === LINE || v === WALK || v === PLAZA || v === PATH; }; let i0 = 0;
        for (let i = 0; i <= n; i++) { const x = Math.round(p[i * 2] - ox), z = Math.round(p[i * 2 + 1] - oz); if (x < 0 || z < 0 || x >= S || z >= S || !onRd(x, z) || m[z * S + x] === WATER) i0 = i + 1; }
        for (let i = i0; i < n; i++) { const ax = p[i * 2] - ox, az = p[i * 2 + 1] - oz, bx = p[i * 2 + 2] - ox, bz = p[i * 2 + 3] - oz; const end = way(bx, bz); piece(ax, az, bx, bz, 1.5, 0, PATH); (P.fp || (P.fp = [])).push([p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], 1.5]); if (end) break; }
      }
      else for (const f of Roads.feetInto(L.T, s)) {
        if (VD) {
          let bx = c, bz = c, bd = 1e9; for (const q of VD.st) for (let i = 0; i < q.p.length; i += 2) { const d = Math.hypot(q.p[i] - f.x, q.p[i + 1] - f.z); if (d < bd) { bd = d; bx = q.p[i] - ox; bz = q.p[i + 1] - oz; } }
          const ax = f.x - ox, az = f.z - oz, n = Math.max(1, Math.ceil(bd / 4)); let i0 = 0;
          for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (isRoad(x, z)) break; if (!onRd(Math.round(x), Math.round(z)) || m[Math.round(z) * S + Math.round(x)] === WATER) i0 = i + 1; }
          for (let i = i0; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (isRoad(x, z)) break; piece(x, z, ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n, 1.5, 0, PATH); }
          continue;
        }
        let x = f.x - ox, z = f.z - oz; const d = Math.hypot(c - x, c - z) || 1, ux = (c - x) / d, uz = (c - z) / d;
        for (let k = 0; k < d - Math.abs(plaza[2]) && !isRoad(x + ux * 5, z + uz * 5) && !isRoad(x + ux * 5 - uz * 3, z + uz * 5 + ux * 3) && !isRoad(x + ux * 5 + uz * 3, z + uz * 5 - ux * 3); k += 4) {
          const q = Math.round(z + uz * 4) * S + Math.round(x + ux * 4); if (m[q] === WATER) break;
          piece(x, z, x + ux * 4, z + uz * 4, 1.5, 0, PATH); x += ux * 4; z += uz * 4;
        }
        if (isRoad(x + ux * 5, z + uz * 5) || isRoad(x + ux * 5 - uz * 3, z + uz * 5 + ux * 3) || isRoad(x + ux * 5 + uz * 3, z + uz * 5 - ux * 3)) piece(x, z, x + ux * 6, z + uz * 6, 1.5, 0, PATH);
      }
yield 'footpaths';
      yield* Roads.keepG(L.T, m, S, ox, oz, SM.KEEP);
      if (typeof Rail !== 'undefined' && Rail.keep) Rail.keep(L.T, m, S, ox, oz, SM.KEEP);
    }

    yield 'roads kept';
    // --- the road from the player's home street (Terr.mkLink) comes in from the +z edge and becomes the main avenue: two lanes, in a town
    const stopOk = (x, z, hz, sg) => { for (let a = -5; a <= 7; a++) for (let d = 0; d <= 1; d++) { const i = hz ? x + a : x + d * sg, j = hz ? z + d * sg : z + a; if (i < 0 || j < 0 || i >= S || j >= S) return false; const v = m[j * S + i]; if (v === ROAD || v === LINE) return false; } return true; };
    const stopAt = (n, ok) => { for (let k = 0; k <= n; k++) for (const a of k ? [-4 * k, 4 * k] : [0]) if (ok(a)) return a; return null; }, KERB = true;
    let aveStops = [];
    { const lk = L.T.link; if (lk && lk.s === s) {
      const big = kind > 0, w = big ? 31 : 20, lane = 10, sw = big ? Math.max(SW, 3) : 0, rr = Math.max(Math.abs(plaza[2]) + 9, 24), zo = c + rr, zg = c + Re, n = Math.max(16, Math.round(TAU * rr / 14)); setCur(65535);
      for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; piece(c + Math.cos(a) * rr, c + Math.sin(a) * rr, c + Math.cos(b) * rr, c + Math.sin(b) * rr, 7, sw, SF); }
      for (let z = zo; z < c + R; z += 40) piece(c, z, c, Math.min(c + R, z + 40), w, sw, SF);
      if (big) for (let z = zo + 12; z < zg; z++) { const q = z * S + c; if ((z % 20 + 20) % 20 < 10) { m[q] = LINE; m[q - 1] = LINE; } if ((z % 6 + 6) % 6 < 3) { m[q + 2 * lane - 1] = LINE; m[q - 2 * lane + 1] = LINE; } }
      const zc = zo + 70, zs = zg - 60, off = w + 2, spots = [];
      for (let z of zs - zc > 120 ? [zc, zs] : [zc]) {
        if (KERB) { const z0 = z, a = stopAt(15, a => z0 + a > zo + 30 && z0 + a < zg - 30 && stopOk(c + off, z0 + a, false, 1) && stopOk(c - off, z0 + a, false, -1) && !aveStops.some(b => Math.abs(b[1] - z0 - a) < 80)); if (a === null) continue; z += a; }
        aveStops.push([c + off, z, false, 1], [c - off, z, false, -1]); }
      if (big) for (const sd of [1, -1]) for (let z = zo + 34, last = -1e9; z < zg - 24; z += 4) {
        if (z - last < 40 || aveStops.some(b => Math.abs(b[1] - z) < 80)) continue;
        let ok = true; for (let d = -13; d <= 13 && ok; d++) { const v = m[(z + d) * S + c + sd * (w + 1)]; ok = v !== ROAD && v !== LINE && v !== PATH; }
        if (ok) { spots.push({ x: ox + c + sd * (w - 4.5), z: oz + z, sd }); last = z; }
      }
      P.ave = { x: ox + c, w, rr, lane, bay: big ? w - 5.2 : lane, z0: oz + zo, z1: oz + zg, stops: aveStops.filter(b => b[3] > 0).map(b => oz + b[1]), spots };
    } }

    yield 'avenue';
    Object.assign(cx, { aveStops, stopOk, stopAt, KERB });
  },
  *planDistrictsG(cx) {
    const { L, s, P, m, S, c, kind, ox, oz, Re, Rb, rnd, st, I, V, WV, VD, URB, FACED, disc, SP, RW, SW, SF, lamps, benches, stops, stTrees, streets, segs, own, plaza, aveStops, cp, road } = cx;
    const { ROAD, WALK, PLAZA, LINE, PATH, YARD, BLD } = SM;
    // --- buildings: axis-aligned lots pushed up against the nearest street ---
    const W1 = S + 1, rp = new Int32Array(S * W1), satS = new Int32Array(W1 * W1), satF = FACED ? new Int32Array(W1 * W1) : null;
    const sh = new Uint8Array(S * S), m32 = m.byteOffset % 4 ? null : new Uint32Array(m.buffer, m.byteOffset, (S * S) >> 2), sh32 = new Uint32Array(sh.buffer, 0, (S * S) >> 2);
    const rpRow = (z, xs) => { let n = rp[z * W1 + xs]; for (let x = xs, q = z * S + xs, o = z * W1 + xs + 1; x < S; x++, q++, o++) { if (m[q]) n++; rp[o] = n; } };
    const resat = own => {
      if (own && m32 && resat.done) {
        let lo = S * S, hi = -1; for (let i = 0; i < m32.length; i++) if (m32[i] !== sh32[i]) { if (lo > i * 4) lo = i * 4; hi = i * 4 + 3; }
        for (let i = m32.length * 4; i < S * S; i++) if (m[i] !== sh[i]) { if (lo > i) lo = i; hi = i; }
        if (hi < 0) return; if (hi >= S * S) hi = S * S - 1;
        for (let z = Math.floor(lo / S), z1 = Math.floor(hi / S); z <= z1; z++) { const b = z * S; let xs = -1; for (let x = 0; x < S; x++) if (m[b + x] !== sh[b + x]) { xs = x; break; } if (xs >= 0) rpRow(z, xs); }
        sh.set(m.subarray(lo, hi + 1), lo); return;
      }
      runG(resatG(own));
    };
    const resatG = function* (own) {
      for (let z = 0; z < S; z++) { rpRow(z, 0); if ((z & 255) === 255) yield 'tables'; }
      sh.set(m); resat.done = 1; if (own) return;
      if (FACED) for (let z = 0; z < S; z++) { fRow(z); if ((z & 255) === 255) yield 'tables'; }
      for (let z = 0; z < S; z++) { sRow(z); if ((z & 255) === 255) yield 'tables'; }
    };
    const fRow = z => { let n = 0; for (let x = 0, q = z * S; x < S; x++, q++) { if (FACE[m[q]]) n++; satF[(z + 1) * W1 + x + 1] = satF[z * W1 + x + 1] + n; } };
    const sRow = z => { for (let x = 0; x < S; x++) satS[(z + 1) * W1 + x + 1] = satS[z * W1 + x + 1] + rp[z * W1 + x + 1]; };
    yield* resatG();
    yield 'tables';
    const cnt = (x0, z0, x1, z1, t) => {
      if (x0 < 0) x0 = 0; if (z0 < 0) z0 = 0; if (x1 >= S) x1 = S - 1; if (z1 >= S) z1 = S - 1; if (x1 < x0 || z1 < z0) return 0;
      if (t) return t[(z1 + 1) * W1 + x1 + 1] - t[z0 * W1 + x1 + 1] - t[(z1 + 1) * W1 + x0] + t[z0 * W1 + x0];
      let n = 0; for (let z = z0; z <= z1; z++) n += rp[z * W1 + x1 + 1] - rp[z * W1 + x0]; return n;
    };
    const free = (x0, z0, x1, z1) => {
      if (x0 < 0 || z0 < 0 || x1 >= S || z1 >= S || !disc(x0, z0, Rb) || !disc(x1, z0, Rb) || !disc(x0, z1, Rb) || !disc(x1, z1, Rb)) return false;
      for (let x = x0; x <= x1; x++) if (m[z0 * S + x] >= YARD || m[z1 * S + x] >= YARD) return false;
      for (let z = z0; z <= z1; z++) if (m[z * S + x0] >= YARD || m[z * S + x1] >= YARD) return false;
      for (let z = z0 + 6; z < z1; z += 6) for (let x = x0 + 6; x < x1; x += 6) if (m[z * S + x] >= YARD) return false;
      return true;
    };
    const FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0];
    let satT = satS;
    const WALLS = Meet.six(L.T);
    const strip = (dir, x0, z0, x1, z1, a, b) => dir === 0 ? cnt(x0, z0 - b, x1, z0 - a, satT) : dir === 1 ? cnt(x1 + a, z0, x1 + b, z1, satT) : dir === 2 ? cnt(x0, z1 + a, x1, z1 + b, satT) : cnt(x0 - b, z0, x0 - a, z1, satT);
    const place1 = (px, pz, w, d, sb, g, fr) => {
      let dir = -1, bv = 0;
      for (let k = 0; k < 4; k++) { if (fr && FX[k] * fr[0] + FZ[k] * fr[1] < .6) continue; const sx = k & 1 ? d : w, sz = k & 1 ? w : d, x0 = px - (sx >> 1), z0 = pz - (sz >> 1); if (cnt(x0, z0, x0 + sx - 1, z0 + sz - 1)) continue; const v = strip(k, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, 34); if (v > bv) { bv = v; dir = k; } }
      if (dir < 0) return null;
      const sx = dir & 1 ? d : w, sz = dir & 1 ? w : d; let x0 = px - (sx >> 1), z0 = pz - (sz >> 1);
      if (sb > 8) for (let k = 0; k < sb && strip(dir, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, sb) > 0; k++) { x0 -= FX[dir]; z0 -= FZ[dir]; }
      for (let k = 0; k < 36 && strip(dir, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, sb + 1) === 0; k++) { x0 += FX[dir]; z0 += FZ[dir]; }
      const fits = (x0, z0, sx1 = sx, sz1 = sz) => { const x1 = x0 + sx1 - 1, z1 = z0 + sz1 - 1, ex0 = x0 - (dir === 3 ? sb : g), ez0 = z0 - (dir === 0 ? sb : g), ex1 = x1 + (dir === 1 ? sb : g), ez1 = z1 + (dir === 2 ? sb : g); return cnt(x0 - (dir === 3 ? sb : 1), z0 - (dir === 0 ? sb : 1), x1 + (dir === 1 ? sb : 1), z1 + (dir === 2 ? sb : 1)) === 0 && free(ex0, ez0, ex1, ez1); };
      if (!fits(x0, z0)) return null;
      const th = Math.max(4, w >> 1); if (strip(dir, x0, z0, x0 + sx - 1, z0 + sz - 1, sb + 1, sb + th) < .1 * w * th) return null;
      { const ax = dir & 1 ? 0 : -1, az = dir & 1 ? -1 : 0; let k = 0; while (k < 8 && fits(x0 + ax * (k + 1), z0 + az * (k + 1))) k++; if (k < 8) { x0 += ax * k; z0 += az * k; } }
      if (WALLS) {
        // the lot and its neighbours along the street (33_meet.js, since MEET6_GW): the side walls of both want to be whole, joined to
        // the neighbour or a yard of light apart; a crack between two walls serves neither. The patterns: aside (the lot slides
        // along its street), join (the lot takes the crack for a room and stands wall to wall), slim (a narrower house: a truce)
        const ux = dir & 1 ? 0 : 1, uz = dir & 1 ? 1 : 0, LT = MEET.light, len = ux ? sx : sz, dep = ux ? sz : sx;
        const air = (a, c0, sg) => {   // the cells of air from the side wall at a (along the street) to the nearest building, up to LT
          let g = LT;
          for (let f = 1; f < 4; f++) for (let d = 1; d <= g; d++) {
            const x = ux ? a + sg * d : c0 + (dep * f >> 2), z = ux ? c0 + (dep * f >> 2) : a + sg * d;
            if (x < 0 || z < 0 || x >= S || z >= S) break; if (m[z * S + x] === BLD) { g = d - 1; break; }
          }
          return g === 0 || g >= LT ? 1 : g / LT;
        };
        const a0 = ux ? x0 : z0, c0 = ux ? z0 : x0, F = new Map();
        const ok = v => { const k = v[0] * 4096 + v[1] * 64 + v[2]; let r = F.get(k); if (r === undefined) { const a = a0 + v[0] - v[1], l = len + v[1] + v[2]; F.set(k, r = fits(ux ? a : c0, ux ? c0 : a, ux ? l : sx, ux ? sz : l) ? 1 : 0); } return r; };
        const lo = -Math.max(0, Math.min(LT - 1, len - Math.max(20, Math.round(len * .8))));   // (a narrower house: a truce, at most a fifth of it)
        const q = Meet.seek([0, 0, 0], [ok, v => ok(v) && air(a0 + v[0] - v[1], c0, -1), v => ok(v) && air(a0 + v[0] + len - 1 + v[2], c0, 1), v => Math.min(1, (len + v[1] + v[2]) / len)],
          [{ p: 'aside', i: 0, d: [8, 4, 2, 1], lo: -8, hi: 8 }, { p: 'join', i: 1, d: [0, 4, 2, 1], lo, hi: LT - 1 }, { p: 'join', i: 2, d: [0, 4, 2, 1], lo, hi: LT - 1 }], 80);
        if (q.s[0] >= 1 && (q.v[0] || q.v[1] || q.v[2])) {
          const a = a0 + q.v[0] - q.v[1], l = len + q.v[1] + q.v[2]; if (ux) { x0 = a; return { x0, z0, x1: x0 + l - 1, z1: z0 + sz - 1, dir }; } z0 = a; return { x0, z0, x1: x0 + sx - 1, z1: z0 + l - 1, dir };
        }
      }
      return { x0, z0, x1: x0 + sx - 1, z1: z0 + sz - 1, dir };
    };
    const place = (px, pz, w, d, sb, g, fr) => {
      if (!FACED) return place1(px, pz, w, d, sb, g, fr);
      satT = satF; let r = place1(px, pz, w, d, sb, g, fr); satT = satS; if (r || kind === 0) return r || place1(px, pz, w, d, sb, g, fr);
      const ob = DOOR_SEE + 2; r = place1(px, pz, w, d, Math.max(sb, ob), g, fr); if (!r) return null;
      const fx = FX[r.dir], fz = FZ[r.dir], hz = !(r.dir & 1);
      for (let k = 1; k <= ob; k++) for (let u = hz ? r.x0 : r.z0, u1 = hz ? r.x1 : r.z1; u <= u1; u++) { const x = hz ? u : (r.dir === 1 ? r.x1 : r.x0) + fx * k, z = hz ? (r.dir === 2 ? r.z1 : r.z0) + fz * k : u; if (x >= 0 && z >= 0 && x < S && z < S && m[z * S + x] === 0) m[z * S + x] = YARD; }
      return r;
    };
    const mark = (r, yard) => {
      for (let z = r.z0 - yard; z <= r.z1 + yard; z++) for (let x = r.x0 - yard; x <= r.x1 + yard; x++) { if (x < 0 || z < 0 || x >= S || z >= S) continue; const q = z * S + x, ins = x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; if (ins) m[q] = BLD; else if (m[q] === 0) m[q] = YARD; }
    };
    P.sw = SW;
    const A = this.arch(P, s, st, I, rnd), PX = { P, s, st, I, A, L };
    yield 'grammar';
    if (URB) Urban.zone(P, s, { c, Re, plaza });
    yield 'zones';
    // full width of one, or of an alley without sidewalks)
    if (VD && typeof Estate !== 'undefined' && Estate.on(L)) {
      const lp = al => cp(Object.assign({}, SP[2], al ? { sw: 0 } : {}));
      yield* Estate.placeG(P, s, { A, st, wv: VD, resat, sf: SF,
        lane: (ax, az, bx, bz, al) => road(ax, az, bx, bz, RW[2], al ? 0 : SW ? Math.max(0, SW - 1) : 0, ROAD, lp(al)),
        lw: al => 2 * (SP[2].w + (al || !SW ? 0 : SP[2].sw)) + 3,
        clear: (x0, z0, x1, z1) => {
          for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const q = z * S + x; m[q] = 0; if (own) own[q] = 0; }
          const In = (x, z) => x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1;
          for (const list of [lamps, benches, stops, stTrees]) for (let i = list.length - 1; i >= 0; i--) if (In(list[i][0], list[i][1])) list.splice(i, 1);
          P.trees = P.trees.filter(t => !In(t.x - ox, t.z - oz));
          for (let i = segs.length - 1; i >= 0; i--) {
            const g = segs[i], dx = g[2] - g[0], dz = g[3] - g[1]; let t0 = 0, t1 = 1, ok = true;
            for (const [p, q] of [[-dx, g[0] - x0], [dx, x1 - g[0]], [-dz, g[1] - z0], [dz, z1 - g[1]]]) { if (p === 0) { if (q < 0) ok = false; continue; } const t = q / p; if (p < 0) { if (t > t1) ok = false; else if (t > t0) t0 = t; } else { if (t < t0) ok = false; else if (t < t1) t1 = t; } }
            if (!ok || t1 <= t0) continue;
            const pt = t => [g[0] + dx * t, g[1] + dz * t], parts = [];
            if (t0 * g[6] > 3) parts.push([0, t0]); if ((1 - t1) * g[6] > 3) parts.push([t1, 1]);
            segs.splice(i, 1, ...parts.map(([a, b]) => { const A = pt(a), B2 = pt(b), h = g.slice(); h[0] = A[0]; h[1] = A[1]; h[2] = B2[0]; h[3] = B2[1]; h[6] = Math.hypot(B2[0] - A[0], B2[1] - A[1]); return h; }));
          }
          for (let i = streets.length - 1; i >= 0; i--) { const g = streets[i]; if (In(g[0], g[1]) && In(g[2], g[3])) streets.splice(i, 1); }
        } });
    }
    yield 'estates';
    let aveM = 0;
    if (P.ave && kind > 0) {
      const a = P.ave, e = a.w + Math.max(SW, 3) + 2, zo = a.z0 - oz, zg = a.z1 - oz, used = [];
      for (const sd of rnd() < .5 ? [1, -1] : [-1, 1]) for (let t = 0; t < 80; t++) {
        const mk = !aveM && t < 50 ? 1 : 0, n = rnd.int(4, 6) + mk, len = n * 12 + 1, z0 = rnd.int(zo + 24, Math.max(zo + 24, zg - 24 - len)), z1 = z0 + len - 1, dep = mk ? 27 + rnd.int(42, 50) : 26;
        if (z1 > zg - 12 || aveStops.some(b => b[1] > z0 - 30 && b[1] < z1 + 30)) continue;
        const x0 = sd > 0 ? c + e : c - e - dep + 1, x1 = x0 + dep - 1, dir = sd > 0 ? 3 : 1; if (!disc(x0 - 2, z0 - 2, Rb) || !disc(x1 + 2, z0 - 2, Rb) || !disc(x0 - 2, z1 + 2, Rb) || !disc(x1 + 2, z1 + 2, Rb)) continue;
        if (WV) { let hit = 0; for (let z = z0 - 3; z <= z1 + 3 && !hit; z++) for (let x = x0 - (sd > 0 ? 0 : 3); x <= x1 + (sd > 0 ? 3 : 0); x++) { const v = m[z * S + x]; if (v === ROAD || v === LINE) { hit = 1; break; } } if (hit) continue; }
        for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - (sd > 0 ? 0 : 1); x <= x1 + (sd > 0 ? 1 : 0); x++) m[z * S + x] = 0;
        for (const list of [lamps, benches, stops]) for (let i = list.length - 1; i >= 0; i--) if (list[i][0] >= x0 - 3 && list[i][0] <= x1 + 3 && list[i][1] >= z0 - 3 && list[i][1] <= z1 + 3) list.splice(i, 1);
        if (mk) { const r = sd > 0 ? { x0: x0 + 27, z0, x1, z1, dir } : { x0, z0, x1: x1 - 27, z1, dir }; mark(r, 1); A.market(r, true); aveM = 1; } else A.carpark({ x0, z0, x1, z1, dir });
        const lot = P.parking[P.parking.length - 1]; lot.ave = sd; used.push([z0, z1]);
        a.spots = a.spots.filter(q => q.sd !== sd || q.z - oz < z0 - 18 || q.z - oz > z1 + 18);
        for (const q of lot.stalls) a.spots.push({ x: q.x + .5, z: q.z + .5, sd, dx: Math.abs(q.x + .5 - a.x), lot });
        break;
      }
      resat(1);
    }
    yield 'avenue parks';
    // supermarkets with head-in parking in front of them, and small public car parks
    if (kind > 0 && !st.stilt) for (let i = 0, nm = (kind === 2 ? 2 + (rnd() < .5 ? 1 : 0) : 1) - aveM, np = kind === 2 ? 3 : 1; i < 500 && (nm || np); i++) {
      const a = rnd() * TAU, rr = rnd.range(.22, .8) * Rb, px = Math.round(c + Math.cos(a) * rr), pz = Math.round(c + Math.sin(a) * rr); if (m[pz * S + px] || Math.hypot(px - plaza[0], pz - plaza[1]) < Math.abs(plaza[2]) + 90) continue;
      if (nm) { const sm = i > 160, bare = i > 320, r = place(px, pz, sm ? rnd.int(58, 70) : rnd.int(72, 92), sm ? rnd.int(42, 50) : rnd.int(50, 62), bare ? 2 : 27, sm ? 1 : 3); if (r) { mark(r, bare ? 1 : 3); A.market(r, !bare); nm--; continue; } }
      if (np) { const r = place(px, pz, rnd.int(4, 7) * 12 + 1, 26, 0, 1); if (r) { A.carpark(r); np--; } }
    }
    yield 'markets';
    const civic = function* (k) {
      const C = CIVIC[k]; let n = s.ham ? 0 : C.n[kind]; n = (n | 0) + (rnd() < n % 1 ? 1 : 0);
      for (let i = 0; i < 300 && n > 0; i++) {
        const a = rnd() * TAU, rr = rnd.range(kind ? .2 : .05, .8) * Rb, px = Math.round(c + Math.cos(a) * rr), pz = Math.round(c + Math.sin(a) * rr), sm = i > 120 || kind < 2 ? 1 : 0, bare = i > 240;
        if (m[pz * S + px] || Math.hypot(px - plaza[0], pz - plaza[1]) < Math.abs(plaza[2]) + (kind ? 60 : 20)) continue;
        const r = place(px, pz, rnd.int(C.w[0], C.w[1]) - sm * 10, rnd.int(C.d[0], C.d[1]) - sm * 4, bare ? 2 : C.sb, 3); if (r) { mark(r, 3); A.civic(r, k, bare ? 0 : C.sb); n--; resat(1); yield 'civic'; }
      }
    };
    const civics = function* () { resat(1); for (const k in CIVIC) if (!CIVIC[k].mid) yield* civic(k);
      if (typeof Bldg !== 'undefined') yield* Bldg.placeG(P, s, { A, place, mark, resat, c, Re, Rb, plaza }); };
    if (!V) yield* civics();
    yield 'civic';
    // parks: paths crossing in the middle, a fountain or a pond there, benches around it
    if (kind > 0) for (let i = 0, n = 0; i < 80 && n < (kind === 2 ? 5 : 2); i++) {
      const a = rnd() * TAU, rr = rnd.range(.2, .85) * Rb, w = rnd.int(44, kind === 2 ? 90 : 70), d = rnd.int(44, kind === 2 ? 90 : 70), x0 = Math.round(c + Math.cos(a) * rr - w / 2), z0 = Math.round(c + Math.sin(a) * rr - d / 2);
      if (cnt(x0, z0, x0 + w - 1, z0 + d - 1) || !free(x0, z0, x0 + w - 1, z0 + d - 1)) continue;
      Plaza.park(PX, x0, z0, w, d, n); n++;
    }
    yield 'parks';
    if (URB) yield* Urban.lotsG(P, s, { place, carpark: r => A.carpark(r), garrow: r => A.garrow(r), segs, m, S, resat });
    yield 'urban lots';
    if (URB) yield* Garage.planG(P, s, {
      place, A, m, S, segs, resat,
      clear: (x0, z0, x1, z1) => {
        for (const list of [lamps, benches, stops]) for (let i = list.length - 1; i >= 0; i--)
          if (list[i][0] >= x0 && list[i][0] <= x1 && list[i][1] >= z0 && list[i][1] <= z1) list.splice(i, 1);
        P.trees = P.trees.filter(t => t.x < ox + x0 || t.x > ox + x1 || t.z < oz + z0 || t.z > oz + z1);
      },
    });
    yield 'garages';
    Object.assign(cx, { A, PX, cnt, free, place, mark, resatG, civics });
  },
  *planLotsG(cx) {
    const { L, s, P, m, S, c, kind, ox, oz, Re, Rb, rnd, st, V, WV, URB, segs, plaza, A, PX, cnt, free, place, mark, resatG, civics } = cx;
    const { ROAD, WALK, PLAZA, LINE, PATH, YARD } = SM;
    if (typeof Epoch !== 'undefined' && Epoch.on(L, s)) yield* Epoch.planG(P, s, { c, Re, Rb, plaza, segs, WV, PX, cnt, free });
    yield* resatG();
    const rings = []; for (let z = 8; z < S - 8; z += 6) for (let x = 8; x < S - 8; x += 6) { const d = Math.hypot(x - c, z - c); if (d < Rb) (rings[d >> 3] || (rings[d >> 3] = [])).push(x, z); }
    yield 'rings';
    // the landmark first: the nearest free place to the main square
    if (st.lm && !s.ham) lm: for (let ri = 0; ri < rings.length && ri * 8 < plaza[2] + 120; ri++) { const a = rings[ri]; if (a) for (let i = 0; i < a.length; i += 2) { if (m[a[i + 1] * S + a[i]]) continue; const sz = A.lmSize(), r = place(a[i], a[i + 1], sz[0], sz[1], 2, 3); if (r) { mark(r, 3); A.landmark(r); break lm; } } }
    yield 'landmark';
    for (const k in CIVIC) if (CIVIC[k].mid && CIVIC[k].n[kind]) {
      cv: for (let ri = 0; ri < rings.length && ri * 8 < Math.abs(plaza[2]) + 170; ri++) { const a = rings[ri]; if (a) for (let i = 0; i < a.length; i += 2) { if (m[a[i + 1] * S + a[i]]) continue; const C = CIVIC[k], r = place(a[i], a[i + 1], C.w[0], C.d[0], C.sb, 3); if (r) { mark(r, 3); A.civic(r, k, 0); break cv; } } }
      yield 'landmark';
    }
    yield 'landmark';
    {
      const ZN = [[0, .5], [.3, .66], [.38, .72]][kind], lot = (px, pz, o) => {
        if (px < 4 || pz < 4 || px >= S - 4 || pz >= S - 4 || m[pz * S + px]) return null;
        const t = Math.hypot(px - c, pz - c) / Re, zn = URB ? P.zoneAt(px, pz) : null, z0 = t < ZN[0] ? 0 : t < ZN[1] ? 1 : 2;
        const z = o ? o.z : P.ep ? Epoch.band(P, zn, ox + px, oz + pz) : zn ? Urban.band(zn, z0) : z0, q = Arch.next(A.K, st.A, z, rnd, zn && A.K.shopLot ? Urban.shopLot(zn) : undefined);
        if (o && o.sb != null) q.sb = o.sb;
        const fr = o && o.fr || null;
        const r = place(px, pz, q.w, q.d, q.sb, q.g, fr) || place(px, pz, Math.max(q.nw || 20, Math.round(q.w * .62)), Math.max(q.nd || 24, Math.round(q.d * .8)), q.sb, q.g, fr);
        if (r && zn) {
          const h0 = P.homes.length, s0 = P.shops.length; P.zone = zn; P.znear = Math.hypot(px - zn.lx, pz - zn.lz) < 75; P.epX = ox + px; P.epZ = oz + pz;
          mark(r, q.g); A.lotB(r, q, z); P.zone = null; P.epX = P.epZ = 0;
          for (let i = h0; i < P.homes.length; i++) { P.homes[i].zn = zn.i; zn.homes++; } for (let i = s0; i < P.shops.length; i++) P.shops[i].zn = zn.i;
        } else if (r) { mark(r, q.g); A.lotB(r, q, z); }
        return r;
      };
      if (V) { Vill.lots(V, { ox, oz, lot, m, S, YARD, PATH }); yield 'village lots'; yield* civics(); } else {
      segs.sort((a, b) => Math.hypot((a[0] + a[2]) / 2 - c, (a[1] + a[3]) / 2 - c) - Math.hypot((b[0] + b[2]) / 2 - c, (b[1] + b[3]) / 2 - c));
      for (const [ax, az, bx, bz, w, sw, len] of segs) { const ux = (bx - ax) / len, uz = (bz - az) / len; for (let t = len < 10 ? len / 2 : 4; t < len; t += 9) for (const sd of [1, -1]) { const o = w + sw + 16; lot(Math.round(ax + ux * t - uz * o * sd), Math.round(az + uz * t + ux * o * sd)); } yield 'street lots'; }
      const FD = WV ? yield* Weave.frontG(m, S, [ROAD, LINE, WALK, PLAZA]) : null;
      yield 'fronts';
      for (let ri = 0; ri < rings.length; ri++) {
        const a = rings[ri]; if (!a) continue;
        for (let i = 0; i < a.length; i += 2) {
          if (FD && FD[a[i + 1] * S + a[i]] > WV_FRONT) continue;
          lot(a[i] + rnd.int(-2, 2), a[i + 1] + rnd.int(-2, 2));
        }
        yield 'ring lots';
      }
      }
    }
    yield 'lots';
    Object.assign(cx, { A, PX, cnt, free });
  },
  *planFinishG(cx) {
    const { L, s, P, m, S, c, kind, ox, oz, Rb, snow, dry, rnd, I, V, VD, URB, disc, SW, lamps, benches, stops, stTrees, streets, segs, own, plaza, aveStops, fillRect, stopOk, stopAt, KERB, A, PX, cnt, free } = cx;
    const { ROAD, WALK, PLAZA, LINE, PATH, FIELD, FIELD2, PARK, YARD, BLD } = SM;
    // --- fields around villages and towns, parks in cities ---
    if (V && !snow && !dry) Vill.fields(V, { ox, oz, m, S, FIELD, FIELD2, ins: (x, z) => disc(x, z, Rb), A, I, rnd });
    else if (kind < 2 && !snow && !dry) for (let i = 0, n = 0; i < 90 && n < (kind ? 7 : 5); i++) {
      const a = rnd() * TAU, rr = rnd.range(.45, .92) * Rb, w = rnd.int(50, 110), d = rnd.int(40, 80), x0 = Math.round(c + Math.cos(a) * rr - w / 2), z0 = Math.round(c + Math.sin(a) * rr - d / 2);
      if (cnt(x0 - 2, z0 - 2, x0 + w + 1, z0 + d + 1) || !free(x0 - 2, z0 - 2, x0 + w + 1, z0 + d + 1)) continue;
      const v = rnd() < .6 ? FIELD : FIELD2; fillRect(x0, z0, x0 + w - 1, z0 + d - 1, v); n++;
      for (let z = z0 - 2; z <= z0 + d + 1; z++) for (let x = x0 - 2; x <= x0 + w + 1; x++) if (m[z * S + x] === 0) m[z * S + x] = YARD;
      if (v === FIELD && rnd() < .7) for (let k = 0; k < 3; k++) { const hx = ox + x0 + rnd.int(4, w - 8), hz = oz + z0 + rnd.int(4, d - 8); A.box(hx, 0, hz, hx + 4, 3, hz + 3, I.hay); }
      else if (rnd() < .5) A.fence(x0 - 1, z0 - 1, x0 + w, z0 + d, -1);
    }
    yield 'fields';
    // --- the square: a fountain, a well, a statue, an old tree, market stalls ---
    Plaza.square(PX, plaza, kind);
    yield 'square';
    // --- trees: in parks, gardens and leftover corners ---
    const prop = Meet.three(L.T) ? [] : null;
    const near = (x, z, v, r) => m[z * S + x - r] === v || m[z * S + x + r] === v || m[(z - r) * S + x] === v || m[(z + r) * S + x] === v;
    for (let i = 0, n = Math.round(S * S / (kind === 2 ? 900 : 650)); i < n; i++) {
      const x = rnd.int(12, S - 13), z = rnd.int(12, S - 13), v = m[z * S + x]; if (!disc(x, z, Rb - 2)) continue;
      // (since MEET3_GW a tree the place plants is a proposal: where it stands and in what form is searched with everything that
      // stands there when the plan is whole, Meet.grow2; before it, a point near a house, a way or a field was refused here)
      if (prop ? (v === YARD ? rnd() < .25 : v === 0 ? rnd() < .4 : false) : v === PARK ? false : v === YARD ? rnd() < .25 && !near(x, z, BLD, 5) && !near(x, z, FIELD, 3) && !near(x, z, FIELD2, 3) : v === 0 ? rnd() < .4 && !near(x, z, ROAD, 3) && !near(x, z, PATH, 3) && !near(x, z, BLD, 5) : false)
        (prop || P.trees).push({ x: ox + x, z: oz + z, y: s.y, H: v === PARK ? rnd.int(16, 30) : rnd.int(12, 22), k: rnd.int(0, 4), seed: (s.seed ^ Math.imul(i + 1, 83492791)) | 0, b: s.b, palm: s.b === 2 || (s.b === 3 && rnd() < .6) ? 1 : 0 });
    }
    yield 'trees';
    // --- zebra crossings: where a street with sidewalks runs into another one, a few steps before the junction; one more in the middle of a long block ---
    P.zeb = []; let bit = 0;
    for (const [ax, az, bx, bz, w, len] of streets) {
      const ux = (bx - ax) / len, uz = (bz - az) / len, at = (t, d) => { const x = Math.round(ax + ux * t - uz * d), z = Math.round(az + uz * t + ux * d); return x < 0 || z < 0 || x >= S || z >= S ? 0 : m[z * S + x]; };
      const isRd = v => v === ROAD || v === LINE, jn = t => isRd(at(t, w + 2)) || isRd(at(t, -w - 2));
      let last = -99, was = jn(0), free = 0;
      const put = t => {
        if (t < 6 || t > len - 6 || t - last < 26 || at(t, w + 1) !== WALK || at(t, -w - 1) !== WALK) return; last = t; free = t;
        for (let d = -w; d <= w; d += .5) for (let a = -2; a <= 2; a += .5) { const x = Math.round(ax + ux * (t + a) - uz * d), z = Math.round(az + uz * (t + a) + ux * d), q = z * S + x; if (x >= 0 && z >= 0 && x < S && z < S && isRd(m[q])) m[q] = Math.floor((d + w) / 2) & 1 ? ROAD : LINE; }
        P.zeb.push([ox + ax + ux * t, oz + az + uz * t, ux, uz, w + 1]);
      };
      if (len <= 24) { if (++bit % 6 === 3 && !jn(len / 2)) put(len / 2); continue; }
      for (let t = 2; t <= len; t += 2) { const j = jn(t); if (j && !was) put(t - 7); else if (!j && was) put(t + 5); else if (!j && t - free > 150) put(t - 60); if (j) free = t; was = j; }
    }
    yield 'zebras';
    // --- street lamps ---
    const fore = (x, z, pad) => P.grow.some(g => ox + x >= g.fc[0] - pad && ox + x <= g.fc[2] + pad && oz + z >= g.fc[1] - pad && oz + z <= g.fc[3] + pad);
    const underRd = (x, z, pad) => typeof Roads !== 'undefined' && Roads.on && L.T && Roads.on(L.T, ox + x + .5, oz + z + .5, pad);
    { const got = [], near = (L, x, z, d) => L.some(q => Math.abs(q[0] - x) + Math.abs(q[1] - z) < d); for (const t of stTrees) { const x = t[0], z = t[1];
      if (x < 3 || z < 3 || x >= S - 3 || z >= S - 3 || m[z * S + x] !== WALK || underRd(x, z, 3) || fore(x, z, 2) || near(got, x, z, 18) || near(lamps, x, z, 6) || near(aveStops, x, z, 26)) continue;
      got.push(t); A.K.tree(ox + x, oz + z, rnd.int(13, 17)); } }
    for (const l of lamps) { const x = l[0], z = l[1]; if (x < 2 || z < 2 || x >= S - 2 || z >= S - 2) continue; const v = m[z * S + x]; if ((v === WALK || v === PLAZA || (!SW && v === 0)) && !underRd(x, z, 2) && !fore(x, z, 2)) A.lamp(ox + x, oz + z); }
    P.stops = [];
    // the way out of a door (DOOR_FREE_GW): the strip of DOOR_WAY cells straight out of every door on the ground; a stop keeps its shelter out of it
    let ways = null; const inWay = (x, z, hz, sg) => {
      if (!((P.L && P.L.T || 0).gw >= DOOR_FREE_GW)) return false;
      if (!ways) { ways = []; for (const b of P.bld) for (const v of b.vols) { if (v.lo || v.door < 0 || v.y0 > 3 || v.F && v.F.pr) continue; const d = v.door, c = d & 1 ? v.z0 + ((v.z1 - v.z0 + 1) >> 1) : v.x0 + ((v.x1 - v.x0 + 1) >> 1);
        ways.push(d === 0 ? [c - 3, v.z0 - DOOR_WAY, c + 3, v.z0 - 1] : d === 2 ? [c - 3, v.z1 + 1, c + 3, v.z1 + DOOR_WAY] : d === 1 ? [v.x1 + 1, c - 3, v.x1 + DOOR_WAY, c + 3] : [v.x0 - DOOR_WAY, c - 3, v.x0 - 1, c + 3]); } }
      const a0 = -5, a1 = 7, b0 = Math.min(-2 * sg, sg), b1 = Math.max(-2 * sg, sg), X0 = ox + x + (hz ? a0 : b0), X1 = ox + x + (hz ? a1 : b1), Z0 = oz + z + (hz ? b0 : a0), Z1 = oz + z + (hz ? b1 : a1);
      return ways.find(w => w[0] <= X1 && w[2] >= X0 && w[1] <= Z1 && w[3] >= Z0) || null;
    };
    // (the stops of an avenue are set with its bays, before the houses: one that a door came to open onto is left a sign on its post, off the way)
    const bare = b => { const w = inWay(b[0], b[1], b[2], b[3]); if (!w) return 0; const c = b[2] ? ox + b[0] + 7 : oz + b[1] + 7; return (b[2] ? c >= w[0] - 1 && c <= w[2] + 1 : c >= w[1] - 1 && c <= w[3] + 1) ? -1 : 1; };
    for (const b of aveStops) { A.stop(ox + b[0], oz + b[1], b[2], b[3], bare(b)); P.stops.push({ x: ox + b[0], z: oz + b[1], hz: b[2], sg: b[3], ave: 1 }); }
    for (const b of stops) { let x = b[0], z = b[1];
      if (KERB) { const here = a => { const X = b[2] ? x + a : x, Z = b[2] ? z : z + a; return X >= 8 && Z >= 8 && X < S - 8 && Z < S - 8 && m[Z * S + X] === WALK && !fore(X, Z, 5) && stopOk(X, Z, b[2], b[3]) && !inWay(X, Z, b[2], b[3]); }, a = stopAt(6, here); if (a === null) continue; if (b[2]) x += a; else z += a; }
      if (x < 8 || z < 8 || x >= S - 8 || z >= S - 8 || m[z * S + x] !== WALK || fore(x, z, 5) || inWay(x, z, b[2], b[3]) || P.stops.length >= (kind === 2 ? 8 : 3) || P.stops.some(q => Math.hypot(q.x - ox - x, q.z - oz - z) < 130)) continue; A.stop(ox + x, oz + z, b[2], b[3]); P.stops.push({ x: ox + x, z: oz + z, hz: b[2], sg: b[3] }); }
    for (const b of benches) { const x = b[0], z = b[1]; if (x < 4 || z < 4 || x >= S - 4 || z >= S - 4 || m[z * S + x] !== WALK || fore(x, z, 3)) continue; if (P.stops.some(q => Math.abs(q.x - ox - x) + Math.abs(q.z - oz - z) < 14)) continue; A.bench(ox + x, oz + z, b[2], b[3]); }
    yield 'lamps';
    // --- the one-way lanes that would cut a part of the town off become two-way there (Street.joinG), then the markings. After the
    // buildings: one stands now and then over a joint of two streets, and the net of the town (Urban.net) does not drive through it ---
    if (kind > 0) {
      const sqp = P.sqp, drv = (x, z) => { const i = Math.round(x - ox), j = Math.round(z - oz); return i >= 0 && j >= 0 && i < S && j < S && Urban.drv(m[j * S + i], sqp); };
      const G = yield* Street.joinG(Urban.ave(P, segs.map(g => [g[0] + ox, g[1] + oz, g[2] + ox, g[3] + oz, g[4], g[7]])), (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let k = 0; k <= n; k++) if (!drv(ax + (bx - ax) * k / (n || 1), az + (bz - az) * k / (n || 1))) return false; return true; });
      segs.length = 0; for (const g of G) if (!g[5].av) { const ax = g[0] - ox, az = g[1] - oz, bx = g[2] - ox, bz = g[3] - oz; segs.push([ax, az, bx, bz, g[4], SW ? g[5].sw : 0, Math.hypot(bx - ax, bz - az), g[5]]); }
      yield 'joints';
      Street.paint({ segs, m, S, own, ROAD, LINE });
    }
    yield 'markings';
    if (kind > 0) P.kerb = Street.bays({ P, segs, m, S, own, ROAD, LINE, WALK, LOT: SM.LOT });
    yield 'bays';
    if (URB) Urban.finish(P, s, { segs, c });
yield 'urban';
    const eRow = z => { for (let x = 0; x < S; x++) { const q = z * S + x; if (!m[q]) continue; const d = Vill.d(VD, ox + x, oz + z); if (d > 0 || (d > -1 && m[q] !== ROAD && m[q] !== LINE && m[q] !== PATH)) m[q] = 0; } };
    if (VD) for (let z = 0; z < S; z++) { eRow(z); if ((z & 127) === 127) yield 'edge'; }
    yield 'edge';
    yield* A.doorsG();
    // from here on nothing changes that the far look of the town reads (Settle.farRec: the mask, the volumes, the wall): what is left
    // are the town's plants, the land's own (Meet) and the index. A plan made for a far tile alone stops here (Settle.planFar)
    yield 'built';
    {
      const rs = [];
      for (const o of P.bld) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo) rs.push(Settle.doorRect(v));
      if (rs.length) P.trees = P.trees.filter(t => !rs.some(r => t.x >= r[0] - 2 && t.x <= r[2] + 2 && t.z >= r[1] - 2 && t.z <= r[3] + 2));
      // Ancient heritage trees & green canopy pockets grown into parks, courtyards & wide street corners AFTER all door stairs (P.boxes) & doorRects (rs) exist!
      const trnd = RNG((s.seed ^ 0x72ee55) >>> 0);
      const citySp = s.b === 1 ? ['spruce', 'birch', 'pine'] : s.b === 2 ? ['palm', 'acacia'] : s.b === 3 ? ['jtree', 'palm', 'banyan'] : s.b === 4 ? ['maple', 'oak', 'birch', 'jmaple'] : s.b === 5 ? ['sakura', 'jmaple', 'bpine'] : s.b === 6 ? ['acacia', 'palm'] : (typeof PLZ !== 'undefined' && PLZ.TREE && PLZ.TREE[s.style]) || ['oak', 'linden', 'maple', 'apple', 'birch'];
      const planted = P.trees.map(t => [t.x, t.z]);
      const spaced = (wx, wz, minD) => planted.every(p => (p[0] - wx) * (p[0] - wx) + (p[1] - wz) * (p[1] - wz) > minD * minD);
      const hitDoorOrBox = (wx, wz) => {
        for (const r of rs) if (wx >= r[0] - 3 && wx <= r[2] + 3 && wz >= r[1] - 3 && wz <= r[3] + 3) return true;
        for (const b of P.boxes) if (b[1] <= 14 && wx >= b[0] - 3 && wx <= b[3] + 3 && wz >= b[2] - 3 && wz <= b[5] + 3) return true;
        return false;
      };
      for (let i = 0, n = Math.round(S * S / (kind === 2 ? 480 : 380)); i < n; i++) {
        const x = trnd.int(12, S - 13), z = trnd.int(12, S - 13), v = m[z * S + x]; if (!disc(x, z, Rb - 2)) continue;
        const wx = ox + x, wz = oz + z;
        const inPark = v === PARK && trnd() < .52 && (prop || !near(x, z, ROAD, 3) && !near(x, z, BLD, 4));
        const inYard = v === YARD && trnd() < .38 && (prop || !near(x, z, BLD, 5) && !near(x, z, ROAD, 3) && !near(x, z, FIELD, 3) && !near(x, z, FIELD2, 3));
        const inPocket = (v === WALK || v === PLAZA) && s.b !== 2 && trnd() < .07 && (prop || !near(x, z, ROAD, 5) && !near(x, z, SM.LINE, 5) && !near(x, z, SM.LOT, 5) && !near(x, z, BLD, 5));
        const inWild = v === 0 && trnd() < .42 && (prop || !near(x, z, ROAD, 3) && !near(x, z, PATH, 3) && !near(x, z, BLD, 5));
        if (!(inPark || inYard || inPocket || inWild) || !prop && hitDoorOrBox(wx, wz)) continue;
        const veteran = (inPark || inYard || inPocket) && trnd() < .35 && s.b !== 2;
        if (!prop && !spaced(wx, wz, veteran ? 15 : inPocket ? 18 : 10)) continue;
        const spPick = citySp[trnd.int(0, citySp.length - 1)], S0 = typeof SP !== 'undefined' && SP[spPick];
        const rawH = veteran ? trnd.int(28, 46) : inPark ? trnd.int(18, 34) : inPocket ? trnd.int(20, 32) : trnd.int(14, 28);
        const H = S0 ? clamp(rawH, S0.H[0], Math.min(S0.H[1], 52)) : rawH;
        const t = {
          x: wx, z: wz, y: s.y, H, k: trnd.int(0, 4),
          seed: (s.seed ^ Math.imul(i + 501, 83492791)) | 0, b: s.b,
          palm: spPick === 'palm' || s.b === 2 || (s.b === 3 && !S0 && trnd() < .6) ? 1 : 0,
        };
        if (S0 && !t.palm) { t.sp = spPick; t.lot = 1; t.rr = Math.ceil(Sp.reach(spPick, H)); }
        if (prop) { t.ap = veteran ? 15 : inPocket ? 18 : 10; if (inPocket) t.pkt = 1; if (t.sp) t.kin = citySp; prop.push(t); continue; }
        P.trees.push(t);
        planted.push([wx, wz]);
      }
    }
    // the land's own trees and undergrowth on the levelled ground of the place, by needs and forms (33_meet.js)
    if (Meet.on(L.T)) { yield* (Meet.two(L.T) ? Meet.grow2(L, P, s, VD, prop) : Meet.grow(L, P, s, VD)); yield 'meet'; }
    if (Meet.six(L.T)) { Meet.walls(P); yield 'walls'; }   // the walls of the houses and what stands before them
    yield 'doors';
    // --- spatial index: 32-cell buckets ---
    const add = (o, x0, z0, x1, z1, und) => { for (let bz = Math.max(0, z0 - P.bz) >> 5; bz <= Math.max(0, z1 - P.bz) >> 5; bz++) for (let bx = Math.max(0, x0 - P.bx) >> 5; bx <= Math.max(0, x1 - P.bx) >> 5; bx++) { const k = bz * 1024 + bx; let a = P.grid.get(k); if (!a) P.grid.set(k, a = { b: [], x: [], t: [], u: [] }); (und ? a.u : o.vols ? a.b : o.H ? a.t : a.x).push(o); } };
    const fe = typeof Detail !== 'undefined' ? Detail.pad(P) : 0;   // (the finish of a building may reach out of its bounds: a fire escape)
    for (const b of P.bld) { const m = Math.max(b.shop ? 10 : 0, fe); add(b, b.x0 - m, b.z0 - m, b.x1 + m, b.z1 + m); }
    for (const b of P.boxes) add(b, b[0], b[2], b[3], b[5]);
    for (const t of P.trees) { const r = t.rr || 12; add(t, t.x - r, t.z - r, t.x + r, t.z + r); }
    for (const u of P.und || []) add(u, u.x - u.R, u.z - u.R, u.x + u.R, u.z + u.R, 1);
    this.kept(s);
    return P;
  },
  // a whole plan joins the few that are kept, the oldest is let go
  kept(s) { this.lru.push(s); const keep = typeof Mem !== 'undefined' && Mem.small() ? 8 : 14; while (this.lru.length > keep) this.lru.shift().plan = null; },

  // ---- the architect: turns lots into volumes and boxes ----
  arch(P, s, st, I, rnd) {
    const kind = s.kind, ox = P.ox, oz = P.oz, snow = s.b === 1, LIM = LSY - 12 - s.y;
    const box = (x0, y0, z0, x1, y1, z1, id, lod) => { const b = [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id, lod ? 1 : 0]; P.boxes.push(b); return b; };
    const vol = (x0, z0, x1, z1, y0, h, o) => Object.assign({
      x0, z0, x1, z1, y0, h, fh: st.fh, wl: I.walls[0], w2: I.w2, acc: st.acc, gl: I.glass, lit: I.lit,
      wp: st.win[0], ww: st.win[1], ws: st.win[2], wh: st.win[3], gs: st.gs || 8, rt: 'flat', rid: I.slab,
      k: st.k, o: 0, cap: 999, door: -1, dw: 2, dh: 11, gt: null, slab: 1, fl: I.floor, sl: I.slab,
      lift: 0, gf: 0, par: 1, band: 0, seed: rnd.int(0, 1e6),
    }, o);
    const fin = typeof Detail !== 'undefined' && Detail.on(P.L.T) ? 2 : 1;
    const build = (vols, lmk) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const v of vols) { const o = Math.max(v.o, v.F ? v.F.dp | 0 : 0) + fin + (v.F && v.F.bl && v.F.bk ? BALC.deep : 0);
       x0 = Math.min(x0, v.x0 - o); z0 = Math.min(z0, v.z0 - o); x1 = Math.max(x1, v.x1 + o); z1 = Math.max(z1, v.z1 + o); } const b = { x0, z0, x1, z1, vols, lmk: lmk ? 1 : 0, _t: 0 }; P.bld.push(b); return b; };
    const roofId = () => snow && rnd() < .8 ? I.park : I.roofs.length ? rnd.pick(I.roofs) : 0;
    const front = (r, dir, u, v) => dir === 0 ? [r.x0 + u, r.z0 - v] : dir === 1 ? [r.x1 + v, r.z0 + u] : dir === 2 ? [r.x0 + u, r.z1 + v] : [r.x0 - v, r.z0 + u];
    const flen = (r, dir) => dir & 1 ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1;
    const W = r => ({ x0: r.x0 + ox, z0: r.z0 + oz, x1: r.x1 + ox, z1: r.z1 + oz, dir: r.dir });
    const stilts = (r, y0) => { for (const x of [r.x0, (r.x0 + r.x1) >> 1, r.x1]) for (const z of [r.z0, (r.z0 + r.z1) >> 1, r.z1]) box(x, 0, z, x, y0 - 2, z, I.w2); };
    const stairs = (r, dir, y0) => { const len = flen(r, dir), mid = len >> 1; for (let i = 0; i < y0; i++) { const a = front(r, dir, mid - 2, i + 1), b = front(r, dir, mid + 2, i + 1); box(a[0], y0 - 1 - i, a[1], b[0], y0 - 1 - i, b[1], I.floor); } };
    const ctx = { P, s, st, I, rnd, kind, ox, oz, snow, LIM, box, vol, build, roofId, front, flen, W, stilts, stairs };
    const A = {
      box, gar: { vol, build, front, flen, W },
      // the grammar builds on lot r0 (local cells): q — what Arch.next chose; an arcade in front of the lot becomes a sidewalk
      lotB(r0, q, z) {
        if (P.ep && typeof Epoch !== 'undefined' && Epoch.tower(P, s, this, r0, q, z, rnd)) return;
        const r = W(r0), arc = this.K[q.ty](r0, r, r.dir, z, q.o);
        if (arc) for (let k = 0; k < arc; k++) for (let u = 0; u < flen(r0, r0.dir); u++) { const p = front(r0, r0.dir, u, -k); P.m[p[1] * P.S + p[0]] = SM.WALK; }
      },
      fence(x0, z0, x1, z1, dir, d2) {
        const f = I.w2, X0 = x0 + ox, Z0 = z0 + oz, X1 = x1 + ox, Z1 = z1 + oz, mx = (X0 + X1) >> 1, mz = (Z0 + Z1) >> 1;
        const side = (k, a0, a1, fixed, horiz) => { const seg = (a, b) => { if (b >= a) horiz ? box(a, 0, fixed, b, 2, fixed, f) : box(fixed, 0, a, fixed, 2, b, f); }; if (k === dir || k === d2) { const mid = horiz ? mx : mz; seg(a0, mid - 3); seg(mid + 3, a1); } else seg(a0, a1); };
        side(0, X0, X1, Z0, true); side(2, X0, X1, Z1, true); side(3, Z0, Z1, X0, false); side(1, Z0, Z1, X1, false);
      },
      // (P.seats holds its places in pairs: 2k and 2k + 1 are the two halves of one bench; one person per place, see Folk.claim)
      bench(x, z, hz, sg) {
        for (const d of [-1.5, 1.5]) P.seats.push(hz ? { x: x + d + .5, z: z + .5, yaw: sg > 0 ? Math.PI : 0 } : { x: x + .5, z: z + d + .5, yaw: -sg * Math.PI / 2 });
        const fu = st.A && st.A.fur, w = fu === 'stone' ? I.stone : fu === 'modern' ? P.L.bid(MAT.wood, '#b8946a') : I.floor, k = fu === 'stone' ? I.stone : fu === 'modern' ? I.slab : fu === 'wood' || fu === 'rustic' ? I.dark2 : I.dark;
        if (hz) { box(x - 2, 0, z, x - 2, 0, z, k); box(x + 2, 0, z, x + 2, 0, z, k); box(x - 2, 1, z - sg, x + 2, 1, z, w); box(x - 2, 2, z + sg, x + 2, 3, z + sg, w); box(x - 2, 0, z + sg, x - 2, 1, z + sg, k); box(x + 2, 0, z + sg, x + 2, 1, z + sg, k); }
        else { box(x, 0, z - 2, x, 0, z - 2, k); box(x, 0, z + 2, x, 0, z + 2, k); box(x - sg, 1, z - 2, x, 1, z + 2, w); box(x + sg, 2, z - 2, x + sg, 3, z + 2, w); box(x + sg, 0, z - 2, x + sg, 1, z - 2, k); box(x + sg, 0, z + 2, x + sg, 1, z + 2, k); }
      },
      // a bus stop: a glass shelter with a bench and a sign post; bare ±1: the sign on its post alone, at that end
      stop(x, z, hz, sg, bare) {
        const k = I.dark, g = I.glass, sign = I.awn[1], p = (a, y0, b, a1, y1, b1, id) => hz ? box(x + a, y0, z + b * sg, x + a1, y1, z + b1 * sg, id) : box(x + b * sg, y0, z + a, x + b1 * sg, y1, z + a1, id);
        if (bare) { p(7 * bare, 0, 0, 7 * bare, 13, 0, k); p(7 * bare, 11, -1, 7 * bare, 13, -1, sign); return; }
        p(-5, 0, 1, -5, 11, 1, k); p(5, 0, 1, 5, 11, 1, k); p(-4, 2, 1, 4, 10, 1, g); p(-5, 12, -2, 5, 12, 1, k);
        p(-3, 1, 0, 3, 1, 0, I.floor); p(-3, 0, 0, -3, 0, 0, k); p(3, 0, 0, 3, 0, 0, k);
        p(7, 0, 0, 7, 13, 0, k); p(7, 11, -1, 7, 13, -1, sign);
      },
      fountain(x, z, r) {
        for (let dz = -r; dz <= r; dz++) {
          const h = Math.floor(Math.sqrt(r * r - dz * dz)), q = (r - 1.2) * (r - 1.2) - dz * dz, hi = q >= 0 ? Math.floor(Math.sqrt(q)) : -1;
          if (hi < 0) { box(x - h, 0, z + dz, x + h, 2, z + dz, I.stone); continue; }
          box(x - hi, 0, z + dz, x + hi, 1, z + dz, I.water);
          if (h > hi) { box(x - h, 0, z + dz, x - hi - 1, 2, z + dz, I.stone); box(x + hi + 1, 0, z + dz, x + h, 2, z + dz, I.stone); }
        }
        box(x - 1, 0, z - 1, x + 1, 5, z + 1, I.stone); box(x - 2, 6, z - 2, x + 2, 6, z + 2, I.stone); box(x, 7, z, x, 9, z, I.water);
      },
      bed(x, z) { box(x - 2, 0, z - 1, x + 2, 0, z + 1, I.soil); for (let dx = -2; dx <= 2; dx++) for (let dz = -1; dz <= 1; dz++) if ((dx + dz) & 1) box(x + dx, 1, z + dz, x + dx, 1, z + dz, I.flowers[(dx + dz * 3 + 12) % I.flowers.length]); },
      lamp(x, z) {
        (P.lamps || (P.lamps = [])).push([x, z]);
        const fu = st.A && st.A.fur;
        if (fu) {
          const w = I.dark2, k = I.dark;
          if (fu === 'stone') { box(x, 0, z, x, 3, z, I.stone); box(x - 1, 4, z - 1, x + 1, 4, z + 1, I.stone); box(x, 5, z, x, 6, z, I.lit); box(x - 1, 7, z - 1, x + 1, 7, z + 1, I.stone); box(x, 8, z, x, 8, z, I.stone); }
          else if (fu === 'modern') { const h = lampH(fu, kind); box(x, 0, z, x, h, z, k); box(x - 2, h + 1, z, x + 2, h + 1, z, k); box(x - 2, h, z, x - 1, h, z, I.lit); box(x + 1, h, z, x + 2, h, z, I.lit); }
          else if (fu === 'wood') { const h = lampH(fu, kind); box(x, 0, z, x, h, z, w); box(x - 1, h + 1, z, x + 1, h + 1, z, w); box(x - 1, h - 1, z, x - 1, h, z, I.lit); box(x + 1, h - 1, z, x + 1, h, z, I.lit); box(x - 1, h + 2, z - 1, x + 1, h + 2, z + 1, w); }
          else if (fu === 'rustic') { const h = lampH(fu, kind); box(x, 0, z, x, h, z, w); box(x, h + 1, z, x, h + 1, z, I.lit); box(x - 1, h + 2, z - 1, x + 1, h + 2, z + 1, w); }
          else {
            const h = lampH('iron', kind);
            box(x - 1, 0, z - 1, x + 1, 1, z + 1, k); box(x, 2, z, x, h, z, k); box(x, h + 1, z, x, h + 2, z, I.lit);
            box(x - 1, h + 3, z - 1, x + 1, h + 3, z + 1, k); box(x, h + 4, z, x, h + 4, z, k);
            if (kind === 2) { box(x - 3, h - 1, z, x + 3, h - 1, z, k); box(x - 3, h - 3, z, x - 3, h - 2, z, I.lit); box(x + 3, h - 3, z, x + 3, h - 2, z, I.lit); }
          }
          return;
        }
        if (s.style === 'asian') { box(x, 0, z, x, 3, z, I.stone); box(x - 1, 4, z - 1, x + 1, 4, z + 1, I.stone); box(x, 5, z, x, 6, z, I.lit); box(x - 1, 7, z - 1, x + 1, 7, z + 1, I.stone); return; }
        const tall = s.style === 'modern' || s.style === 'brick', h = tall ? 22 : 15; box(x, 0, z, x, h, z, I.dark);
        if (tall) { box(x - 1, h + 1, z - 1, x + 1, h + 1, z + 1, I.dark); box(x - 1, h, z - 1, x + 1, h, z + 1, I.lit); box(x, h, z, x, h, z, I.dark); } else { box(x, h + 1, z, x, h + 2, z, I.lit); box(x - 1, h + 3, z - 1, x + 1, h + 3, z + 1, I.dark); }
      },
      highrise(r, F, wl, shop) {
        const fh = st.fh, gl = L_glass(I, rnd), acc = rnd.pick([3, 3, 6, 2]), dir = r.dir, vols = [];
        const pod = Math.min(F, rnd.int(1, 3)), v0 = vol(r.x0, r.z0, r.x1, r.z1, 0, pod * fh, { wl, acc: 2, gl, wp: 8, ww: 6, ws: 2, wh: 9, door: dir, dw: 3, gf: 1, par: 2, band: 1 }); vols.push(v0);
        let y = pod * fh, left = F - pod, ins = rnd.int(3, 7), x0 = r.x0, z0 = r.z0, x1 = r.x1, z1 = r.z1;
        const terraces = [];
        while (left > 0 && x1 - x0 > 24 && z1 - z0 > 24) {
          const px0 = x0, pz0 = z0, px1 = x1, pz1 = z1;
          x0 += ins; z0 += ins; x1 -= ins; z1 -= ins; const n = vols.length > 1 ? Math.min(left, rnd.int(2, 6)) : Math.max(1, left - (rnd() < .5 ? rnd.int(2, 6) : 0));
          vols.push(vol(x0, z0, x1, z1, y, n * fh, { wl, acc, gl, wp: 6, ww: 5, ws: 3, wh: 8, par: 2, band: 1 }));
          terraces.push([px0, pz0, px1, pz1, x0, z0, x1, z1, y]);
          y += n * fh; left -= n; ins = rnd.int(3, 6);
        }
        const bd = build(vols), cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1; if (shop) this.shop(bd, v0, dir, Venue.pick(P, s, rnd)); { const d = front(v0, dir, (flen(v0, dir) >> 1) + (shop ? 8 : 0), 1); P.homes.push(bd.hm = { x: d[0] + .5, z: d[1] + .5, b: bd }); }
        if (rnd() < .7) box(cx, y, cz, cx, Math.min(LIM + 8, y + rnd.int(12, 34)), cz, I.dark); else box(cx - 4, y, cz - 3, cx + 4, y + 4, cz + 3, I.dark);
        box(x0, y + 1, z0, x0, y + 1, z0, I.lit); box(x1, y + 1, z1, x1, y + 1, z1, I.lit);
        for (const [tx0, tz0, tx1, tz1, ix0, iz0, ix1, iz1, ty] of terraces) {
          for (let z = tz0; z <= tz1; z++) for (let x = tx0; x <= tx1; x++) {
            if (x >= ix0 && x <= ix1 && z >= iz0 && z <= iz1) continue;
            const edge = x === tx0 || x === tx1 || z === tz0 || z === tz1;
            if (edge) {
              box(x, ty + 1, z, x, ty + 2, z, I.dark);
              if (hash2(x, z, ty) < .32) box(x, ty, z, x, ty - 1 - (hash2(x, z, 7) * 2 | 0), z, I.leaf);
            } else if ((x + z) % 3 === 0) {
              box(x, ty + 1, z, x, ty + 2, z, I.leaf);
            }
          }
        }
      },
    };
    this.archDoors(A, ctx);
    this.archCivic(A, ctx);
    A.H = { vol, build, front, flen, W, roofId, st, rnd, LIM, box };
    A.K = Arch.kit({
      P, s, st, I, rnd, kind, vol, box, build, front, flen, LIM,
      shop: (bd, v, dir, k) => A.shop(bd, v, dir, k),
      tree: (x, z, H) => P.trees.push({ x, z, y: s.y, H, k: rnd.int(0, 4), seed: (s.seed ^ Math.imul(x + 7, 83492791) ^ z) | 0, b: s.b, palm: s.b === 2 || (s.b === 3 && rnd() < .6) ? 1 : 0 }),
      paint: (x0, z0, x1, z1, v) => { for (let z = z0 - oz; z <= z1 - oz; z++) for (let x = x0 - ox; x <= x1 - ox; x++) if (x >= 0 && z >= 0 && x < P.S && z < P.S) P.m[z * P.S + x] = v; },
    });
    return A;
  },
  archDoors(A, ctx) {
    const { P, s, st, I, rnd, kind, ox, oz, box, vol, build, roofId, front, flen, W } = ctx;
    Object.assign(A, {
      // first free side: the back, then the ends. A shop takes its sign, its kerb and its door point along
      *doorsG() {
        const S = P.S, occ = new Int32Array(S * S), bs = P.bld, m = P.m, reach = new Uint8Array(S * S), Q = new Int32Array(S * S), FACED = true, SEE = kind > 0, far = SEE ? new Uint16Array(S * S) : null;
        bs.forEach((b, i) => { for (const v of b.vols) if (!v.lo && v.y0 <= 3 && !(v.F && v.F.pr)) for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) occ.fill(i + 1, z * S + Math.max(0, v.x0 - ox), z * S + Math.min(S - 1, v.x1 - ox) + 1); });
        yield 'doors';
        const low = Dwell.roomy(P.L), wall = new Uint8Array(S * S); for (const q of P.boxes) if (q[1] <= 1 && q[4] >= q[1] + 1 || low && q[1] > 1 && q[1] < 9) for (let z = Math.max(0, q[2] - oz); z <= Math.min(S - 1, q[5] - oz); z++) wall.fill(1, z * S + Math.max(0, q[0] - ox), z * S + Math.min(S - 1, q[3] - ox) + 1);
        const pass = q => !occ[q] && !wall[q] && m[q] !== SM.WATER;
        yield 'doors';
        const hang = new Uint8Array(S * S);
        for (const q of P.boxes) if (q[1] > 1 && q[1] < 9) for (let z = Math.max(0, q[2] - oz); z <= Math.min(S - 1, q[5] - oz); z++) hang.fill(1, z * S + Math.max(0, q[0] - ox), z * S + Math.min(S - 1, q[3] - ox) + 1);
        const SS = S * S, WA = SM.WATER; let qn = 0;
        for (let q = 0; q < SS; q++) { if ((q & 262143) === 262143) yield 'doors'; const v = m[q]; if ((v === SM.ROAD || v === SM.WALK || v === SM.PLAZA || v === SM.PATH || v === SM.LINE) && pass(q)) { reach[q] = 1; Q[qn++] = q; } }
        yield 'doors';
        let fd = 0; const go = n => { if (!reach[n] && !occ[n] && !wall[n] && m[n] !== WA) { reach[n] = 1; Q[qn++] = n; if (far) far[n] = fd; } };
        const flood = (h, h1) => { for (; h < h1 && h < qn; h++) { const q = Q[h], x = q % S; if (far) fd = Math.min(65535, far[q] + 1); if (x > 0) go(q - 1); if (x < S - 1) go(q + 1); if (q >= S) go(q - S); if (q + S < SS) go(q + S); } return h; };
        for (let h = 0; h < qn;) { h = flood(h, h + 32768); if (h < qn) yield 'doors'; }
        const at = (v, d, u, k) => { const q = front(v, d, u, k), lx = q[0] - ox, lz = q[1] - oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : lz * S + lx; };
        const open = (i, v, d) => { const mid = flen(v, d) >> 1; for (let k = 1; k <= 2; k++) for (let u = mid - 1; u <= mid + 1; u++) { const q = at(v, d, u, k); if (q < 0 || (occ[q] && occ[q] !== i + 1) || m[q] === SM.WATER || hang && hang[q]) return false; } const q = at(v, d, mid, 2); return reach[q] === 1 || FACED && q >= 0 && occ[q] === i + 1; };
        const way = v => v === SM.ROAD || v === SM.WALK || v === SM.PLAZA || v === SM.PATH || v === SM.LINE;
        const look = (i, v, d) => {
          if (!open(i, v, d)) return 0; const mid = flen(v, d) >> 1; let n = 0;
          for (let k = 1; k <= DOOR_SEE; k++) {
            const q = at(v, d, mid, k); if (q < 0 || m[q] === WA) break;
            if (occ[q]) { if (occ[q] === i + 1) n = DOOR_SEE; break; }
            if (wall[q]) { for (let j = k + 1; j <= k + DOOR_GATE; j++) { const p = at(v, d, mid, j); if (p >= 0 && way(m[p])) n = DOOR_SEE; } break; }
            n = k; if (way(m[q])) { n = DOOR_SEE; break; }
          }
          const q2 = at(v, d, mid, 2); return n * 100000 + 65535 - (q2 >= 0 ? far[q2] : 65535);
        };
        const see = w => w / 100000 | 0;
        yield 'doors';
        for (let i = 0; i < bs.length; i++) { const b = bs[i]; if ((i & 1) === 1) yield 'doors'; for (const v of b.vols) {
          v.ent = 1;
          if (v.door < 0 || v.lo || v.y0 > 3 || v.gt || b.out) continue;
          let d = null; const d0 = v.door;
          const up = side => { v.door = side; delete b.dw; const n = (Dwell.lay(P, b) || 0).n | 0; v.door = d0; delete b.dw; return n; }, n0 = low ? up(d0) : 0, sides = [(d0 + 2) & 3, (d0 + 1) & 3, (d0 + 3) & 3].filter(k => n0 < 2 || up(k) >= n0);
          if (SEE) { const w0 = look(i, v, d0); if (w0 >= DOOR_SEE * 100000) continue; let bw = w0; for (const k of sides) { const w = look(i, v, k); if (see(w) > see(bw) || d != null && w > bw) { bw = w; d = k; } } if (d == null) continue; }
          else { if (open(i, v, d0)) continue; d = sides.find(d => open(i, v, d)); if (d == null) continue; }
          const was = front(v, d0, flen(v, d0) >> 1, 1); v.door = d;
          const h = P.homes.find(h => h.x === was[0] + .5 && h.z === was[1] + .5); if (h) { const q = front(v, d, flen(v, d) >> 1, 1); h.x = q[0] + .5; h.z = q[1] + .5; }
          const sh = b.shop; if (sh && sh.v === v) { const n = this.shop(b, v, d, sh.kind); P.shops.pop(); Object.assign(sh, n); b.shop = sh; }
        } }
        yield 'doors';
        if (SEE) {
          const por = new Uint8Array(SS); for (const b of bs) for (const v of b.vols) if (!v.lo && v.y0 <= 3 && v.F && v.F.pr) for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) por.fill(1, z * S + Math.max(0, v.x0 - ox), z * S + Math.min(S - 1, v.x1 - ox) + 1);
          const laid = new Set(), tread = q => { if (q >= 0 && q < SS && pass(q) && !por[q] && (m[q] === 0 || m[q] === SM.YARD)) { m[q] = SM.PATH; laid.add(q); } };
          yield 'doors';
          for (let i = 0; i < bs.length; i++) { const b = bs[i]; if ((i & 63) === 63) yield 'doors'; for (const v of b.vols) {
            if (v.door < 0 || v.lo || v.y0 > 3 || v.gt || b.out) continue; const mid = flen(v, v.door) >> 1; let q = at(v, v.door, mid, 1); if (q < 0 || !reach[q]) q = at(v, v.door, mid, 2);
            if (q < 0 || !reach[q] || far[q] < 3 || far[q] > DOOR_PATH) continue;
            let pd = 0; for (let n = far[q]; n > 0; n--) {
              const hz = pd === 1 || pd === -1; tread(q); tread(hz ? q - S : q - 1); tread(hz ? q + S : q + 1);
              let nx = -1, nd = 0; for (const d of [pd, 1, -1, S, -S]) { if (!d) continue; const r = q + d; if (r < 0 || r >= SS || (d === 1 || d === -1) && (r / S | 0) !== (q / S | 0)) continue; if (reach[r] && far[r] === n - 1 && (n > 1 || way(m[r]))) { nx = r; nd = d; break; } }
              if (nx < 0) break; q = nx; pd = nd;
            }
          } }
          if (laid.size) P.dp = Int32Array.from(laid);
          if (laid.size) P.trees = P.trees.filter(t => { const lx = Math.floor(t.x) - ox, lz = Math.floor(t.z) - oz; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (laid.has((lz + dz) * S + lx + dx)) return false; return true; });
        }
      },
      shop(bd, v, dir, kind, far) {
        const d = front(v, dir, flen(v, dir) >> 1, 1), sh = { kind, x: d[0], z: d[1], y: s.y + v.y0, dir, v, awn: st.awn ? 1 : 0, curb: null, inn: null }; bd.shop = sh; P.shops.push(sh);
        if (dir === 0) bd.z0 -= 10; else if (dir === 1) bd.x1 += 10; else if (dir === 2) bd.z1 += 10; else bd.x0 -= 10;
        for (let k = 2; k < 16 + (far || 0); k++) {
          const q = front(v, dir, flen(v, dir) >> 1, k), lx = q[0] - ox, lz = q[1] - oz;
          if (lx < 0 || lz < 0 || lx >= P.S || lz >= P.S) break;
          const mv = P.m[lz * P.S + lx];
          if (mv === SM.ROAD || mv === SM.PATH || mv === SM.LINE) {
            const c = front(v, dir, flen(v, dir) >> 1, k + 4); sh.curb = { x: c[0], z: c[1], hz: !(dir & 1) }; break;
          }
        }
        return sh;
      },
      // a supermarket: one tall floor, a wide entrance and a strip of head-in parking between it and the street
      market(r0, strip) {
        const r = W(r0), dir = r.dir, wl = rnd.pick(I.walls), rt = s.style === 'modern' || s.style === 'brick' || !st.roofs.length ? 'flat' : st.rt.indexOf('gable') >= 0 ? 'gable' : 'hip', len = flen(r, dir), mid = len >> 1;
        const v = vol(r.x0, r.z0, r.x1, r.z1, 0, 18, { wl, fh: 18, rt, rid: rt === 'flat' ? I.slab : roofId(), k: .35, o: rt === 'flat' ? 0 : 1, door: dir, dw: 4, gf: 1, slab: rt === 'flat' ? 1 : 0, par: 3, acc: s.style === 'modern' ? 2 : st.acc, lift: 0, fl: P.L.bid(MAT.checker, '#e6e2d6') });
        const sh = this.shop(build([v]), v, dir, 'market'), lot = { x: 0, z: 0, dir, hz: !(dir & 1), shop: sh, stalls: [] };
        const cv = this.canopy(r, dir, len); if (!strip) return cv;
        this.lot(r0, r, dir, sh, lot);
      },
      // the forecourt of lot r0, dep cells deep, painted into the mask: f(u, k) gives the surface
      yard(r0, dir, dep, f) { const len = flen(r0, dir); for (let k = 1; k <= dep; k++) for (let u = 0; u < len; u++) { const q = front(r0, dir, u, k); if (q[0] >= 0 && q[1] >= 0 && q[0] < P.S && q[1] < P.S) P.m[q[1] * P.S + q[0]] = f(u, k); } },
      // a strip of head-in parking between a building and the street, a walk to the door in the middle
      lot(r0, r, dir, sh, lot) {
        const len = flen(r, dir), mid = len >> 1; lot = lot || { x: 0, z: 0, dir, hz: !(dir & 1), shop: sh, stalls: [] };
        this.yard(r0, dir, 27, (u, k) => k <= 3 || Math.abs(u - mid) <= 4 ? SM.WALK : SM.LOT);
        const PIT = PIT_W, off = ((len - 1) % PIT) >> 1;
        for (let u = off; u < len; u += PIT) { if (Math.abs(u - mid) <= 5) continue; const a = front(r, dir, u, 5), b = front(r, dir, u, 27); box(a[0], -1, a[1], b[0], -1, b[1], I.line); if (u + PIT < len && Math.abs(u + PIT / 2 - mid) > 10) { const c = front(r, dir, u + PIT / 2, 16); lot.stalls.push({ x: c[0], z: c[1] }); } }
        const c = front(r, dir, mid, 16); lot.x = c[0]; lot.z = c[1]; sh.curb = { x: c[0], z: c[1], hz: lot.hz }; P.parking.push(lot); return lot;
      },
      // things of a playground: a sandbox, a swing, a slide
      play(x, z, k, hz) {
        const p = (a, y0, b, a1, y1, b1, id) => hz ? box(x + a, y0, z + b, x + a1, y1, z + b1, id) : box(x + b, y0, z + a, x + b1, y1, z + a1, id), d = I.dark, col = I.awn;
        if (k === 0) { p(-4, 0, -4, 4, 0, 4, I.w2); p(-3, 0, -3, 3, 0, 3, P.L.B.sand); p(-1, 1, 0, 0, 1, 1, P.L.B.sand); }
        else if (k === 1) { p(-5, 0, 0, -5, 10, 0, d); p(5, 0, 0, 5, 10, 0, d); p(-5, 11, 0, 5, 11, 0, d); for (const a of [-2, 2]) { p(a, 4, 0, a, 10, 0, d); p(a, 3, 0, a, 3, 0, col[0]); } }
        else { p(-5, 0, 0, -5, 7, 1, d); p(-5, 7, 0, -3, 7, 1, col[1]); p(-4, 8, 0, -4, 10, 0, d); for (let i = 0; i < 7; i++) p(-2 + i, 6 - i, 0, -2 + i, 6 - i, 1, col[3]); }
        P.play.push({ x: x + .5, z: z + .5, k: ['sand', 'swing', 'slide'][k] });
      },
      canopy(r, dir, len) { const a = front(r, dir, 2, 1), b = front(r, dir, len - 3, 3); box(a[0], 13, a[1], b[0], 13, b[1], rnd.pick(I.awn), 1); },
    });
  },
  archCivic(A, ctx) {
    const { P, s, st, I, rnd, kind, ox, oz, snow, LIM, box, vol, build, roofId, front, flen, W, stilts, stairs } = ctx;
    Object.assign(A, {
      // a public institution on lot r0 (see CIVIC and the interiors in 47_venue.js); sb — the depth of its forecourt (0: none)
      civic(r0, k, sb) {
        const C = CIVIC[k], L = P.L, r = W(r0), dir = r.dir, len = flen(r, dir), mid = len >> 1, F = C.F[kind], fh = C.fh || st.fh, top = F * fh, pl = h => L.bid(MAT.plain, h);
        const wl = C.wl ? pl(C.wl[rnd.int(0, C.wl.length - 1)]) : rnd.pick(I.walls), w2 = C.w2 ? pl(C.w2) : I.w2, flat = C.flat || s.style === 'modern' || !I.roofs.length, rt = flat ? 'flat' : st.rt.indexOf('gable') >= 0 ? 'gable' : 'hip';
        const v = vol(r.x0, r.z0, r.x1, r.z1, 0, top, { wl, w2, fh, rt, rid: flat ? I.slab : roofId(), k: .4, o: flat ? 0 : 1, door: dir, dw: C.dw || 3, dh: C.dh || 11, gt: k === 'fire' ? (len >= 78 ? [-28, -14, 0, 14, 28] : len >= 46 ? [-14, 0, 14] : [0]) : null, acc: C.acc, par: 2, fl: C.fl ? L.bid(MAT[C.fl[0]], C.fl[1]) : I.floor });
        const vols = [v], fr = (u, o) => front(r, dir, u, o), bx = (u0, o0, y0, u1, o1, y1, id) => { const a = fr(u0, o0), b = fr(u1, o1); box(a[0], y0, a[1], b[0], y1, b[1], id, 1); };
        const on = (u0, o0, u1, o1, y0, h, o) => { const a = fr(u0, o0), b = fr(u1, o1); vols.push(vol(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), y0, h, o)); };
        if (k === 'hospital') { bx(mid - 4, 1, top - 10, mid + 4, 1, top - 2, I.white); bx(mid - 1, 2, top - 9, mid + 1, 2, top - 3, I.red); bx(mid - 3, 2, top - 7, mid + 3, 2, top - 5, I.red); bx(mid - 7, 1, 12, mid + 7, 5, 12, w2); for (const d of [-7, 7]) bx(mid + d, 5, 0, mid + d, 5, 11, I.dark); }
        else if (k === 'police') { const lamp = L.bid(MAT.glow, '#3a6ff0'); for (const d of [-6, 6]) { bx(mid + d, 1, 0, mid + d, 1, 8, I.dark); bx(mid + d, 1, 9, mid + d, 1, 10, lamp); } }
        else if (k === 'fire') on(0, -(flen(r, dir ^ 1) - 1), 8, -(flen(r, dir ^ 1) - 9), top, 26, { wl, w2, acc: 2, fh: 26, gl: 0, slab: 0 });
        else if (k === 'townhall') {
          on(mid - 6, -2, mid + 6, -14, top, 24, { wl: v.wl, w2, acc: 2, fh: 24, gl: 0, slab: 0, rt: 'hip', rid: I.roofs.length ? roofId() : I.dark, k: 1.5, o: 1 });
          bx(mid - 2, -1, top + 12, mid + 2, -1, top + 16, I.white); bx(mid, 0, top + 14, mid, 0, top + 16, I.dark); bx(mid, 0, top + 14, mid + 1, 0, top + 14, I.dark);
          for (const d of [-15, -9, 9, 15]) if (mid + d > 1 && mid + d < len - 2) bx(mid + d, 2, 0, mid + d, 2, top - 1, I.white); bx(Math.max(0, mid - 17), 1, top, Math.min(len - 1, mid + 17), 3, top + 1, I.white);
        } else if (k === 'school') { bx(mid - 6, 1, 12, mid + 6, 4, 12, w2); for (const d of [-6, 6]) bx(mid + d, 4, 0, mid + d, 4, 11, I.dark); }
        const sh = this.shop(build(vols), v, dir, k, sb + 8); if (!sb) return;
        const yd = C.yard, sg = dir === 0 || dir === 3 ? 1 : -1, hz = !(dir & 1);
        if (yd === 'lot') return this.lot(r0, r, dir, sh);
        if (yd === 'apron') return this.yard(r0, dir, sb, () => SM.LOT);
        if (yd === 'yard') {
          this.yard(r0, dir, sb, () => SM.PLAZA); bx(mid - 10, sb - 3, 0, mid - 10, sb - 3, 18, I.dark); bx(mid - 9, sb - 3, 15, mid - 6, sb - 3, 17, I.red);
          for (const u of [8, len - 9]) { const b = fr(u, 3); this.bench(b[0], b[1], hz, sg); }
          for (const u of [3, len - 4]) { const t = fr(u, sb - 4); P.trees.push({ x: t[0], z: t[1], y: s.y, H: rnd.int(16, 24), k: rnd.int(0, 4), seed: (s.seed ^ Math.imul(t[0] + 7, 83492791) ^ t[1]) | 0, b: s.b, palm: s.b === 2 ? 1 : 0 }); }
          return;
        }
        this.yard(r0, dir, sb, u => Math.abs(u - mid) <= 2 ? SM.WALK : SM.PARK);
        const a = front(r0, dir, 0, 1), b = front(r0, dir, len - 1, sb); this.fence(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), dir, (dir + 2) & 3);
        for (const [u, o, i] of [[mid >> 1, 8, 0], [mid >> 1, 16, 1], [mid + (mid >> 1), 8, 2], [mid + (mid >> 1), 16, 0]]) { const q = fr(u, o); this.play(q[0], q[1], i, hz); }
      },
      // a public car park: one row of stalls entered straight from the street
      carpark(r0) {
        const r = W(r0), dir = r.dir, len = flen(r, dir), lot = { x: (r.x0 + r.x1) >> 1, z: (r.z0 + r.z1) >> 1, dir, hz: !(dir & 1), shop: null, stalls: [] };
        for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) P.m[z * P.S + x] = SM.LOT;
        const PIT = PIT_W;
        for (let u = 0; u < len; u += PIT) { const a = front(r, dir, u, 0), b = front(r, dir, u, -22); box(a[0], -1, a[1], b[0], -1, b[1], I.line); if (u + PIT < len) { const c = front(r, dir, u + PIT / 2, -12); lot.stalls.push({ x: c[0], z: c[1] }); } }
        const p = front(r, dir, 0, -25), q = front(r, dir, 2, -25); box(p[0], 0, p[1], p[0], 14, p[1], I.dark, 1); box(p[0], 11, p[1], q[0], 14, q[1], P.L.bid(MAT.plain, '#2f6fd8'), 1);
        P.parking.push(lot);
      },
      //   stalls: [{ x, z, gar: { L, W: the room, x0, z0, x1, z1: the opening, far: cells from the opening to the carriageway } }] }]
      garrow(r0) {
        const r = W(r0), dir = r.dir, len = flen(r, dir), dep = flen(r, dir ^ 1), n = Math.floor((len - 1) / GAR_PIT), u0 = (len - 1 - n * GAR_PIT) >> 1, wl = P.L.bid(MAT.concrete, '#a8a69f'), row = { x: (r.x0 + r.x1) >> 1, z: (r.z0 + r.z1) >> 1, dir, stalls: [] };
        const at = (u, v) => { const a = front(r, dir, u, v), x = a[0] - ox, z = a[1] - oz; return x < 0 || z < 0 || x >= P.S || z >= P.S ? SM.ROAD : P.m[z * P.S + x]; }, reach = u => { for (let v = 1; v < 40; v++) { const k = at(u, v); if (k === SM.ROAD || k === SM.LINE) return v; } return 40; };
        let near = 40, wide = 0; for (let u = u0; u <= u0 + n * GAR_PIT; u++) { const v = reach(u); near = Math.min(near, v); if (v < 40) wide = Math.max(wide, v); }
        const A = clamp(GAR_ROAD - near, 3, 5), D = Math.min(dep - A - 1, 36);
        for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) P.m[z * P.S + x] = SM.LOT;
        const wall = (ua, oa, ub, ob, y0, y1) => { const a = front(r, dir, ua, -oa), b = front(r, dir, ub, -ob); box(a[0], y0, a[1], b[0], y1, b[1], wl, 1); if (!y0) for (let z = Math.min(a[1], b[1]); z <= Math.max(a[1], b[1]); z++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) P.m[(z - oz) * P.S + x - ox] = SM.BLD; };
        wall(u0, A + D - 1, u0 + n * GAR_PIT, A + D - 1, 0, 13);
        for (let k = 0; k <= n; k++) wall(u0 + k * GAR_PIT, A, u0 + k * GAR_PIT, A + D - 1, 0, 13);
        for (let k = 0; k < n; k++) {
          const a0 = u0 + k * GAR_PIT, d0 = a0 + 1, d1 = a0 + GAR_PIT - 1; wall(d0, A, d1, A, EST_GDH, 13);
          const c = front(r, dir, a0 + GAR_PIT / 2, -(A + (D - 1) / 2)), p = front(r, dir, d0, -A), q = front(r, dir, d1, -A);
          row.stalls.push({ x: Math.floor(c[0]), z: Math.floor(c[1]), gar: { L: D - 2, W: GAR_PIT - 1, x0: Math.min(p[0], q[0]), z0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]), z1: Math.max(p[1], q[1]), ax: null, az: null, far: A + reach(a0 + GAR_PIT / 2) } });
        }
        wall(u0, A, u0 + n * GAR_PIT, A + D - 1, 14, 14);
        { const a = front(r, dir, u0, 0), b = front(r, dir, u0 + n * GAR_PIT, wide); row.fc = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
        P.grow.push(row);
      },
      lmSize() { return ({ onion: [44, 64], church: [40, 78], dome: [48, 60], stave: [44, 44], pagoda: [48, 48], mosque: [56, 56], tower: [64, 64], factory: [84, 60], windmill: [30, 30], longhouse: [58, 34] })[st.lm] || Vern.LM[st.lm].size; },
      // the landmark next to the main square
      landmark(r0) {
        const r = W(r0), dir = r.dir, fh = st.fh, lx = r.x1 - r.x0 + 1, lz = r.z1 - r.z0 + 1, cx = (r.x0 + r.x1) >> 1, cz = (r.z0 + r.z1) >> 1, vols = [];
        if (Vern.LM[st.lm]) return Vern.lmBuild(st.lm, { vol, box, build, I, rnd, P, st, K: this.K }, r);
        const tw = (w, back, y0, h, o) => { const p = front(r, dir, (flen(r, dir) - w) >> 1, -back), q = front(r, dir, ((flen(r, dir) - w) >> 1) + w - 1, -back - w + 1); return vol(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), y0, h, o); };
        const stone = I.stone, lm = st.lm;
        if (lm === 'church') {
          vols.push(vol(r.x0 + (dir & 1 ? 0 : 6), r.z0 + (dir & 1 ? 6 : 0), r.x1 - (dir & 1 ? 0 : 6), r.z1 - (dir & 1 ? 6 : 0), 0, 28, { wl: stone, acc: 5, w2: stone, fh: 28, wp: 9, ww: 3, ws: 7, wh: 14, rt: 'gable', rid: roofId(), k: 1.4, o: 1, slab: 0, gx: dir & 1 ? 1 : 0, fl: I.plaza }));
          vols.push(tw(16, 0, 0, Math.min(LIM - 50, 78), { wl: stone, acc: 2, w2: stone, fh: 26, wp: 8, ww: 2, ws: 12, wh: 8, rt: 'hip', rid: I.dark, k: 3.2, o: 1, slab: 0, door: dir, dw: 3, fl: I.plaza }));
        } else if (lm === 'onion') {
          const wh = I.white, dm = rnd.pick([I.gold, P.L.bid(MAT.metal, '#3a6ab8'), P.L.bid(MAT.metal, '#3a8a5a')]), mx = r.x0 + (dir & 1 ? 0 : 6), mz = r.z0 + (dir & 1 ? 6 : 0), Mx = r.x1 - (dir & 1 ? 0 : 6), Mz = r.z1 - (dir & 1 ? 6 : 0);
          vols.push(vol(mx, mz, Mx, Mz, 0, 24, { wl: wh, acc: 2, w2: I.w2, fh: 24, wp: 8, ww: 2, ws: 9, wh: 10, rt: 'gable', rid: rnd.pick(I.roofs.length ? I.roofs : [I.dark]), k: .9, o: 1, slab: 0, gx: dir & 1 ? 1 : 0, fl: I.plaza }));
          const ccx = (mx + Mx) >> 1, ccz = (mz + Mz) >> 1; vols.push(vol(ccx - 6, ccz - 6, ccx + 6, ccz + 6, 24, 14, { wl: wh, acc: 2, w2: I.w2, fh: 14, wp: 6, ww: 2, ws: 5, wh: 6, rt: 'dome', on: 1, rid: dm, slab: 0, par: 0 }));
          const th = Math.min(LIM - 30, 56); vols.push(tw(12, 0, 0, th, { wl: wh, acc: 2, w2: I.w2, fh: 14, wp: 6, ww: 2, ws: 5, wh: 6, rt: 'dome', on: 1, rid: dm, slab: 0, door: dir, dw: 2, fl: I.plaza, par: 0 }));
          const ty = 38 + Math.round(6.5 * 3.2); box(ccx, ty, ccz, ccx, ty + 5, ccz, I.gold);
        } else if (lm === 'dome') {
          vols.push(vol(r.x0 + 4, r.z0 + 4, r.x1 - 4, r.z1 - 4, 0, 30, { wl: I.white, acc: 8, fh: 30, wp: 9, ww: 3, ws: 8, wh: 12, rt: 'dome', rid: I.w2, slab: 0, door: dir, dw: 3, fl: I.plaza }));
          const p = front(r, dir, 0, -11); vols.push(vol(Math.min(p[0], p[0] + (dir === 1 ? -11 : 0)), Math.min(p[1], p[1] + (dir === 2 ? -11 : 0)), Math.min(p[0], p[0] + (dir === 1 ? -11 : 0)) + 11, Math.min(p[1], p[1] + (dir === 2 ? -11 : 0)) + 11, 0, Math.min(LIM - 30, 72), { wl: I.white, acc: 8, fh: 18, wp: 6, ww: 2, ws: 8, wh: 6, rt: 'hip', rid: rnd.pick(I.roofs), k: .9, o: 1, slab: 0 }));
        } else if (lm === 'stave') {
          const wood = I.dark2;
          for (let i = 0, y = 0; i < 4; i++) { const ins = i * 5, h = i ? 12 : 18; vols.push(vol(r.x0 + ins + 2, r.z0 + ins + 2, r.x1 - ins - 2, r.z1 - ins - 2, y, h, { wl: wood, acc: 4, w2: wood, fh: h, wp: 7, ww: 2, ws: 6, wh: 5, rt: 'hip', rid: snow ? I.park : I.dark, k: i === 3 ? 3 : 1.6, o: 2, cap: i === 3 ? 999 : Vern.skirt(P), slab: 0, door: i ? -1 : dir, fl: I.floor })); y += h + 2; }
        } else if (lm === 'pagoda') {
          const n = rnd.int(3, 5);
          for (let i = 0, y = 0; i < n; i++) { const ins = i * 4 + 3; vols.push(vol(r.x0 + ins, r.z0 + ins, r.x1 - ins, r.z1 - ins, y, 13, { wl: I.red, acc: 9, fh: 13, wp: 6, ww: 4, ws: 3, wh: 7, rt: 'hip', rid: rnd.pick(I.roofs), k: .6, o: 4, lift: 1, cap: i === n - 1 ? 999 : 4, door: i ? -1 : dir, dw: 3 })); y += 13; }
          const top = n * 13 + Math.round((lx / 2 - (n - 1) * 4 - 3 + 4) * .6); box(cx, top - 2, cz, cx, top + 10, cz, I.gold);
        } else if (lm === 'mosque') {
          const wl = rnd.pick(I.walls);
          vols.push(vol(r.x0 + 10, r.z0 + 10, r.x1 - 10, r.z1 - 10, 0, 26, { wl, acc: 2, w2: I.white, fh: 26, wp: 8, ww: 3, ws: 7, wh: 11, rt: 'dome', rid: rnd() < .5 ? I.gold : I.teal, slab: 0, door: dir, dw: 3, fl: I.plaza, par: 3 }));
          for (const [mx, mz] of rnd() < .5 ? [[r.x0, r.z0], [r.x1 - 7, r.z1 - 7]] : [[r.x0, r.z1 - 7], [r.x1 - 7, r.z0], [r.x0, r.z0], [r.x1 - 7, r.z1 - 7]]) {
            const h = Math.min(LIM - 20, 76); vols.push(vol(mx, mz, mx + 7, mz + 7, 0, h, { wl, acc: 0, gl: 0, fh: h, rt: 'dome', rid: I.gold, slab: 0, par: 0 })); box(mx - 1, h - 14, mz - 1, mx + 8, h - 13, mz + 8, I.white);
          }
        } else if (lm === 'tower') {
          const F = clamp(rnd.int(30, 46), 8, Math.floor((LIM - 40) / fh)); this.highrise(r, F, rnd.pick(I.walls)); return;
        } else if (lm === 'factory') {
          const wl = rnd.pick(I.walls);
          vols.push(vol(r.x0, r.z0 + 6, r.x1 - 22, r.z1, 0, 30, { wl, acc: 2, fh: 30, wp: 10, ww: 6, ws: 8, wh: 14, rt: 'gable', rid: I.dark, k: .45, o: 1, slab: 0, door: dir, dw: 4 }));
          const h = Math.min(LIM - 10, 96); vols.push(vol(r.x1 - 12, r.z0 + 10, r.x1 - 4, r.z0 + 18, 0, h, { wl, acc: 5, w2: I.w2, gl: 0, fh: h, slab: 0, par: 2 }));
          const tx = r.x1 - 15, tz = r.z1 - 14; for (const [a, b] of [[0, 0], [9, 0], [0, 9], [9, 9]]) box(tx + a, 0, tz + b, tx + a, 30, tz + b, I.dark); box(tx, 31, tz, tx + 9, 42, tz + 9, I.w2, 1);
        } else if (lm === 'windmill') {
          const v = vol(cx - 8, cz - 8, cx + 8, cz + 8, 0, 40, { wl: I.white, acc: 5, w2: I.stone, fh: 13, wp: 8, ww: 2, ws: 5, wh: 4, rt: 'hip', rid: roofId(), k: 1.5, o: 2, slab: 0, door: dir }); vols.push(v);
        } else {
          // (the hall of a place with no landmark of its own. Its floor is as high as the stilts of the place, and a place without
          // stilts gave it no height at all: not a cell of the hall was drawn, the lot kept for it in the middle of the town stood
          // empty. From worlds of LMK_HALL_GW it stands on the ground there)
          const y0 = st.stilt || ((P.L && P.L.T || 0).gw >= LMK_HALL_GW ? 0 : st.stilt), v = vol(r.x0, r.z0, r.x1, r.z1, y0, 16, { wl: rnd.pick(I.walls), fh: 16, wp: 9, ww: 4, ws: 5, wh: 6, rt: 'hip', rid: roofId(), k: 1.6, o: 3, slab: 0, door: dir, dw: 3 }); vols.push(v); stilts(r, y0); stairs(v, dir, y0);
        }
        build(vols, true);
      },
    });
  },
  // Level B ('block', 320 m): owns settlement plan, Epoch summary, keep-out mask, border portals & binary farRec
  mkBlock(T, gx, gz, x0, z0, s) {
    const sides = [0, 1, 2, 3].map(d => Lv.side(T, 'cross', gx, gz, d));
    const dists = [Lv.get(T, 'dist', Lv.idx('dist', x0), Lv.idx('dist', z0))];
    Lv.get(T, 'region', Lv.idx('region', x0), Lv.idx('region', z0));
    const KN = 40, KS = (s / KN) | 0, keep = new Uint8Array(KN * KN);
    const no = T.rdx0 > T.rdx1, hx0 = no ? -60 : T.rdx0 - 40, hx1 = no ? T.lx + 60 : T.rdx1 + 40;
    for (let j = 0; j < KN; j++) for (let i = 0; i < KN; i++) {
      const px = x0 + (i + 0.5) * KS, pz = z0 + (j + 0.5) * KS;
      if (px >= hx0 && px <= hx1 && pz >= ROAD.side0 - 20 && pz <= Math.max(T.lz + 40, SLOT + 20)) keep[j * KN + i] = 5;
    }
    for (const d of dists) if (d && d.pts && d.pts.length) {
      const pts = d.pts;
      for (let p = 0; p < pts.length; p += 5) {
        const px = pts[p], pz = pts[p + 2], w = pts[p + 3] + 24;
        if (px + w < x0 || px - w > x0 + s || pz + w < z0 || pz - w > z0 + s) continue;
        const i0 = Math.max(0, Math.floor((px - w - x0) / KS)), i1 = Math.min(KN - 1, Math.floor((px + w - x0) / KS));
        const j0 = Math.max(0, Math.floor((pz - w - z0) / KS)), j1 = Math.min(KN - 1, Math.floor((pz + w - z0) / KS));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!keep[j * KN + i]) keep[j * KN + i] = 4;
      }
    }
    const portals = [];
    for (let d = 0; d < 4; d++) {
      const e = sides[d]; if (!e) continue;
      for (const p of e.ports) {
        const t = (p.t0 + p.t1) * 0.5, px = e.ax ? e.x0 + t : e.x0, pz = e.ax ? e.z0 : e.z0 + t;
        portals.push(px, Edge.y(p, t), pz, d, p.c);
      }
    }
    const st = this.cell(T, gx, gz).s;
    let far = null, epoch = new Int32Array(9);
    if (st) {
      const L = T._L || this.planLand(T), P = this.plan(L, st);
      far = (T._fr && T._fr.get(this.fkey(st))) || this.farRec(L, st, P);
      (T._fr || (T._fr = new Map())).set(this.fkey(st), far);
      const stIdx = Math.max(0, Object.keys(ST_STYLES).indexOf(st.style));
      epoch = Int32Array.from([1, st.kind, stIdx, st.R, st.y, P.bld.length, P.homes.length, P.shops.length, P.ep ? P.ep.n || 1 : 1]);
      for (let j = 0; j < KN; j++) for (let i = 0; i < KN; i++) {
        if (keep[j * KN + i] >= 4) continue;
        const lx = Math.floor(x0 + (i + 0.5) * KS) - P.ox, lz = Math.floor(z0 + (j + 0.5) * KS) - P.oz;
        if (lx >= 0 && lz >= 0 && lx < P.S && lz < P.S) {
          const mv = P.m[lz * P.S + lx];
          if (mv === SM.BLD) keep[j * KN + i] = 3;
          else if (mv) keep[j * KN + i] = 2;
        }
      }
    }
    const meta = Int32Array.from([gx, gz, x0, z0, s, st ? 1 : 0]);
    const portArr = new Float32Array(portals);
    return { gx, gz, x0, z0, s, hasSettle: !!st, keep, epoch, portals: portArr, far, meta };
  },
  packBlock(r) {
    const fSecs = r.far ? this.farSecs(r.far) : [];
    return Lv.pack(1, [r.meta, r.keep, r.epoch, r.portals, ...fSecs]);
  },
  unpackBlock(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 4) return null;
    const [meta, keep, epoch, portals] = u.secs;
    const far = meta[5] && u.secs.length >= 14 ? this.farFromSecs(u.secs.slice(4)) : null;
    return { gx: meta[0], gz: meta[1], x0: meta[2], z0: meta[3], s: meta[4], hasSettle: !!meta[5], keep, epoch, portals, far, meta };
  },
};
Object.assign(Settle, SettlePlan);
