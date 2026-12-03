// ---------- pens: folds, paddocks, corrals and sties with their livestock, a shepherd and a herding dog (worlds since GENV.gw PEN_GW) ----------
// Like every generator of the world the pens are a function of the seed: Terr.pens finds open level meadow on a coarse grid (no store, no
// map), Pen.draw puts the fence, the gate posts, the shelter and the trough into the columns of the land. What happens inside follows from
// the clock (Life.h) and from small rule sets:
//   the day      — a fold of sheep or goats goes out to its pasture in the morning and comes back in the evening; the others stay in
//   the animals  — one flock each, moved by the steering kernel of 72_flock.js (personal space, fear, the alarm, grazing, going home)
//   the dog      — drives the flock out and brings it in with the collect / drive rule (Flock.dog), round the pen and through the gate
//   the shepherd — opens the gate, stands at its wing so the flock funnels in, closes it when everybody is in; a keeper does the same for
//                  the other pens, and herds on foot whatever got out (the same rule as the dog, at a walk)
//   the gate     — a leaf on a hinge that the player can open and close (the green button); with the gate open the animals can get out,
//                  by chance or when they are chased, and they graze outside until the keeper or the dog brings them back
//   feeding      — at the feeding hours the keeper fills the trough and the animals gather at it; the player can feed them over the fence
// Every device steps the pens near its players; the owner of the world sends where the animals are and the gate (Pen.netOut), a guest's
// gate and food go to the owner. Ent keeps the animals of the pens that were seen, so after a reload everybody is where it was.
const PEN_GW = 67;
// gw 83: the drove way. A fold is worked ground: from the gate to the pasture runs a way the flock is driven along, twice a day. The
// land keeps it open (no tree, bush, rock or trunk on it, PEN_WAY cells to either side on top of what each of them keeps off a pen),
// the trees stand further back from the fence, so their crowns do not reach it, and the way is trodden bare. A pasture is taken only
// where the way to it can be walked: no water, road, rock, field or step of the land across it; no pen stands on a field of the farms.
// Before, a fold could stand in a wood with its pasture behind the thicket, and the dog could not bring the flock through.
const PEN_WAY_GW = 83, PEN_WAY = 4;
const PEN_G = 288;   // the grid of the generator: at most one pen per cell
// the kinds: sp — the species, n — how many, W × D — the fence (cells, W along the gate side), pas — goes out to a pasture with a shepherd
// and a dog, mud — the floor is mud, sh — the shelter [width, depth], feed — the feeding hours
const PEN_KIND = {
  fold: { sp: 'sheep', n: [9, 14], W: 56, D: 42, pas: 1, sh: [14, 9], feed: [7, 19.5], e: '🐑', name: tr('Овчарня', 'Sheepfold') },
  goats: { sp: 'goat', n: [6, 10], W: 46, D: 36, pas: 1, sh: [12, 8], feed: [7, 19.5], e: '🐐', name: tr('Загон для коз', 'Goat pen') },
  paddock: { sp: 'cow', n: [4, 7], W: 74, D: 52, sh: [16, 10], feed: [8, 17.5], e: '🐄', name: tr('Загон для коров', 'Cattle paddock') },
  corral: { sp: 'horse', n: [3, 6], W: 62, D: 62, sh: [14, 10], feed: [8, 18], e: '🐎', name: tr('Конный загон', 'Horse corral') },
  sty: { sp: 'pig', n: [3, 5], W: 36, D: 28, mud: 1, sh: [10, 8], feed: [8, 17], e: '🐖', name: tr('Свинарник', 'Pigsty') },
};
// what people keep where, by biome (weights out of 100): sheep on the green meadows and in the cold, goats in the dry and on the hills (9),
// cattle and pigs in the warm wet lands, horses wherever there is grass enough
const PEN_BIO = [
  [['fold', 40], ['paddock', 22], ['corral', 20], ['sty', 18]],   // meadow
  [['fold', 60], ['goats', 20], ['corral', 20]],                  // snow
  [['goats', 70], ['corral', 30]],                                // desert
  [['sty', 40], ['paddock', 30], ['goats', 30]],                  // tropic
  [['fold', 35], ['paddock', 25], ['corral', 20], ['sty', 20]],   // autumn
  [['fold', 40], ['goats', 20], ['corral', 20], ['sty', 20]],     // sakura
  [['paddock', 50], ['goats', 30], ['corral', 20]],               // savanna
  [['sty', 50], ['paddock', 30], ['goats', 20]],                  // swamp
  [['fold', 50], ['sty', 50]],                                    // mushroom
  [['goats', 70], ['fold', 30]],                                  // hills
];
// gw — half the gate; R — pens this near the player live; out / back — the hours the fold goes out and comes in; post — the fence height
// the keeper's body for Nav: he walks (a step up, two down), no climbing over what is in the way
const PEN_MAN = { up: 1, dn: 2, hh: 8, r: 1, l: .7 };
const PEN = { gw: 6, R: 230, out: 7.5, back: 18.5, post: 5, see: 9, esc: 14, net: 400 };
const PEN_DOG = [['#1b1b1f', '#f4f4f0', '#d8443c', '#1b1b1f'], ['#5a3a22', '#f4f4f0', '#3a5fa8', '#1b1b1f'], ['#8a8a92', '#f4f4f0', '#e8b83a', '#1b1b1f']];   // border collies

// ---- the generator: Terr.pens (the columns of the land and the far tiles in the workers ask it) ----
Terr.prototype.pens = function (x0, z0, x1, z1, out) {
  if (this.gw < PEN_GW) return out;
  const R = 150;   // a pen with its pasture reaches this far from the middle of its grid cell
  for (let gz = Math.floor((z0 - R) / PEN_G); gz <= Math.floor((z1 + R) / PEN_G); gz++) for (let gx = Math.floor((x0 - R) / PEN_G); gx <= Math.floor((x1 + R) / PEN_G); gx++) {
    const q = this.pen(gx, gz); if (!q) continue;
    if (q.bx1 >= x0 && q.bx0 <= x1 && q.bz1 >= z0 && q.bz0 <= z1) out.push(q);
  }
  return out;
};
// is (x, z) within pad cells of a pen, or on the pasture of a fold (trees, bushes and the homes of wild animals keep off)
Terr.prototype.penNear = function (x, z, pad) {
  if (this.gw < PEN_GW) return false;
  const way = this.gw >= PEN_WAY_GW, r = pad + (way ? PEN_WAY : 0), a = this._pn || (this._pn = []); a.length = 0; this.pens(x - r, z - r, x + r, z + r, a);
  for (const q of a) {
    if (x >= q.x0 - pad && x <= q.x1 + pad && z >= q.z0 - pad && z <= q.z1 + pad) return true;
    if (q.px != null && (Math.hypot(x - q.px, z - q.pz) < 36 + pad || way && Pen.wayD(q, x, z) < r)) return true;
  }
  return false;
};
Terr.prototype.pen = function (gx, gz) {
  const pc = this._pc || (this._pc = new Map()), key = (gx + 32768) * 65536 + (gz + 32768);
  let q = pc.get(key); if (q !== undefined) return q;
  const q0 = this.q, w0 = WL; this.q = 0;
  q = Pen.site(this, gx, gz, key);
  this.q = q0; WL = w0;
  if (pc.size > 4000) pc.clear(); pc.set(key, q); return q;
};

const Pen = {
  w: null, live: new Map(), units: [], stash: new Map(), scanT: 0, near: null, lab: '', netT: 0, _m: {}, _t: {},
  // ---- where a pen stands (pure: the seed, the grid cell) ----
  site(T, gx, gz, key) {
    const s = T.s, H = k => hash2(gx, gz, s + 7100 + k);
    if (H(0) > .75) return null;
    const cx = Math.floor((gx + .25 + H(1) * .5) * PEN_G), cz = Math.floor((gz + .25 + H(2) * .5) * PEN_G);
    if (cx > -140 && cz > ROAD.side0 - 120 && cx < T.lx + 140 && cz < T.lz + 140) return null;   // not by the home lot
    if (cz > ROAD.side0 - 90 && cz < SLOT + 90) return null;   // nor on the home street
    const h = T.at(cx, cz), b = T.b;
    if (T.f > .42 || T.m > .42 || T.sand || T.flat > 0 || T.rd || T.pool || T.rk || T.lf > 1 || h < WL + 2) return null;
    { const st = Settle.at(T, cx, cz); if (st && Math.hypot(cx - st.x, cz - st.z) < st.R + 70) return null; }   // outside the villages and towns
    let r = H(3) * 100, kind = 'fold'; for (const [k, w] of PEN_BIO[T.m > .12 ? 9 : b] || PEN_BIO[0]) { kind = k; if ((r -= w) < 0) break; }
    const K = PEN_KIND[kind];
    const d = Math.floor(H(4) * 4), along = d & 1;   // the side of the gate: 0 +x, 1 +z, 2 −x, 3 −z
    const WX = along ? K.W : K.D, WZ = along ? K.D : K.W, x0 = cx - (WX >> 1), z0 = cz - (WZ >> 1), x1 = x0 + WX, z1 = z0 + WZ;
    // level open ground: the heights under the fence and around it, no water, no road, no town, no giant tree
    // (nor a field of the farms since gw 83: a sty stood in the middle of the stubble, in the way of the combine)
    const fld = T.gw >= PEN_WAY_GW ? (x, z) => !T.flat && T.crop(x, z, T.b, T.m, T.f) : () => 0;
    let lo = 1e9, hi = -1e9, sum = 0, n = 0;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
      const x = x0 - 6 + (WX + 12) * i / 6, z = z0 - 6 + (WZ + 12) * j / 6, y = T.at(x, z);
      if (T.flat > 0 || T.rd || T.pool || T.rk || T.sand || T.lf > 1 || y < WL + 1.5 || fld(x, z)) return null;
      lo = Math.min(lo, y); hi = Math.max(hi, y); sum += y; n++;
    }
    if (hi - lo > 5) return null;
    for (const t of T.giants(x0 - 30, z0 - 30, x1 + 30, z1 + 30, [])) if (t.x + t.r + 4 > x0 && t.x - t.r - 4 < x1 && t.z + t.r + 4 > z0 && t.z - t.r - 4 < z1) return null;
    const y = Math.round(sum / n), N = [[1, 0], [0, 1], [-1, 0], [0, -1]][d];
    const q = { key, gx, gz, kind, sp: K.sp, n: K.n[0] + Math.floor(H(5) * (K.n[1] - K.n[0] + 1)), x0, z0, x1, z1, y, d, nx: N[0], nz: N[1], b, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, px: null, pz: null };
    // the pasture of a fold: open grass in front of the gate, 70–110 cells out, a little to either side if needed
    if (K.pas) for (let t = 0; t < 6 && q.px == null; t++) {
      const a = Math.atan2(N[1], N[0]) + (t ? (t & 1 ? 1 : -1) * Math.ceil(t / 2) * .35 : 0), L = (along ? WZ : WX) / 2 + 70 + H(6 + t) * 40, px = cx + Math.cos(a) * L, pz = cz + Math.sin(a) * L;
      let ok = true; for (let i = 0; i < 9 && ok; i++) { const u = i ? i * .7 : 0, rr = i ? 26 : 0, xx = px + Math.cos(u) * rr, zz = pz + Math.sin(u) * rr, yy = T.at(xx, zz); if (T.flat > 0 || T.rd || T.pool || T.rk || T.sand || T.lf > 1 || T.f > .35 || yy < WL + 1.5 || Math.abs(yy - y) > 12 || fld(xx, zz)) ok = false; }
      if (ok) { const st = Settle.at(T, px, pz); if (st && Math.hypot(px - st.x, pz - st.z) < st.R + 40) ok = false; }
      if (ok) for (const g of T.giants(px - 40, pz - 40, px + 40, pz + 40, [])) if (Math.hypot(g.x - px, g.z - pz) < g.r + 34) { ok = false; break; }
      if (ok && T.gw >= PEN_WAY_GW) {   // the way there from the gate can be walked: dry, no road, rock or step across it, no giant on it
        const g0x = cx + N[0] * ((along ? WZ : WX) / 2 + 4), g0z = cz + N[1] * ((along ? WZ : WX) / 2 + 4), n = Math.ceil(Math.hypot(px - g0x, pz - g0z) / 3); let py = y;
        for (let i = 0; i <= n && ok; i++) { const xx = g0x + (px - g0x) * i / n, zz = g0z + (pz - g0z) * i / n, yy = T.at(xx, zz); if (T.flat > 0 || T.rd || T.pool || T.rk || T.sand || T.lf > 1 || yy < WL + 1.5 || Math.abs(yy - py) > 2.5 || fld(xx, zz)) ok = false; py = yy; }
        if (ok) for (const g of T.giants(Math.min(g0x, px) - 30, Math.min(g0z, pz) - 30, Math.max(g0x, px) + 30, Math.max(g0z, pz) + 30, [])) { const t = clamp(((g.x - g0x) * (px - g0x) + (g.z - g0z) * (pz - g0z)) / ((px - g0x) ** 2 + (pz - g0z) ** 2), 0, 1); if (Math.hypot(g.x - g0x - (px - g0x) * t, g.z - g0z - (pz - g0z) * t) < g.r + 12) { ok = false; break; } }
      }
      if (ok) { q.px = Math.round(px); q.pz = Math.round(pz); }
    }
    const R = q.px != null ? 40 : 4;
    q.bx0 = Math.min(x0, q.px != null ? q.px - R : x0) - 4; q.bx1 = Math.max(x1, q.px != null ? q.px + R : x1) + 4; q.bz0 = Math.min(z0, q.pz != null ? q.pz - R : z0) - 4; q.bz1 = Math.max(z1, q.pz != null ? q.pz + R : z1) + 4;
    return q;
  },
  // the drove way of a fold: from the ground in front of its gate to the middle of its pasture. → how far (x, z) is from it
  wayD(q, x, z) {
    const hd = (q.d & 1 ? q.z1 - q.z0 : q.x1 - q.x0) / 2, ax = (q.x0 + q.x1) / 2 + q.nx * (hd + 4), az = (q.z0 + q.z1) / 2 + q.nz * (hd + 4), bx = q.px - ax, bz = q.pz - az;
    const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1); return Math.hypot(x - ax - bx * t, z - az - bz * t);
  },
  // the frame the flock kernel works in: the middle, the way out through the gate, half the inside along and across it
  frame(q) {
    const hx = (q.x1 - q.x0 - 1) / 2, hz = (q.z1 - q.z0 - 1) / 2, along = q.d & 1;
    return { cx: (q.x0 + 1 + q.x1) / 2, cz: (q.z0 + 1 + q.z1) / 2, nx: q.nx, nz: q.nz, hw: along ? hx : hz, hd: along ? hz : hx, gw: PEN.gw };
  },
  // a point in the frame of a pen: u across the gate side, v out of the middle
  at(P, u, v, o) { o = o || {}; o.x = P.cx + P.nx * v + P.nz * u; o.z = P.cz + P.nz * v - P.nx * u; return o; },
  // ---- the blocks (Land.gen): the fence with its gate gap and posts, the floor, the shelter in the back corner, the trough ----
  draw(L, q, X0, Z0, X1, Z1, put, gh, kp) {
    const B = L.B, y = q.y, P = this.frame(q), K = PEN_KIND[q.kind], top = K.mud ? B.mud : B.bg[q.b], gw = PEN.gw, sh = K.sh;
    // the drove way, trodden bare by the flock: a winding strip of earth from the gate to the pasture, wider where the flock bunches
    // up in front of the gate, patchy at its edges
    // up to the height of a man nothing wild grows on it (no tuft, flower or low branch across the whole width of the way)
    // (the keeps of these worlds are set when the pen is drawn: Land.gen drops what a wild thing writes under a keep, and a pen is drawn
    // as one. Before gw 83 a cell was kept one high before its post, hay or trough went in: their lowest cell is missing in those worlds)
    const way = L.T.gw >= PEN_WAY_GW, keep = way ? PEN_MAN.hh + 1 : 1, late = [], kp1 = way && kp ? (x, z, y) => late.push(x, z, y) : kp;
    if (q.px != null && way) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      if (x >= q.x0 - 3 && x <= q.x1 + 3 && z >= q.z0 - 3 && z <= q.z1 + 3) continue;
      const d = this.wayD(q, x + .5, z + .5); if (d > PEN_WAY + .5) continue;
      if (kp1) kp1(x, z, gh(x, z) + keep);
      const dg = Math.hypot(x + .5 - P.cx - P.nx * (P.hd + 4), z + .5 - P.cz - P.nz * (P.hd + 4)), dp = Math.hypot(x + .5 - q.px, z + .5 - q.pz);
      const w = 1.6 + 2 * Math.max(0, 1 - dg / 14) + (vnoise(x / 9, z / 9, q.seed & 1023) - .5) * 1.6 - 1.4 * Math.max(0, 1 - dp / 26);
      if (d < w && hash2(x, z, q.seed & 4095) < (d < w - 1 ? .92 : .5)) put(x, gh(x, z) - 1, z, B.dirt);
    }
    for (let z = Math.max(Z0, q.z0 - 3); z <= Math.min(Z1, q.z1 + 3); z++) for (let x = Math.max(X0, q.x0 - 3); x <= Math.min(X1, q.x1 + 3); x++) {
      const g = gh(x, z), edge = x === q.x0 || x === q.x1 || z === q.z0 || z === q.z1, inside = x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1;
      const dx = x + .5 - P.cx, dz = z + .5 - P.cz, v = dx * P.nx + dz * P.nz, u = dx * P.nz - dz * P.nx;
      // the ground: level at y inside and on a ring of 3 around (earth where it has to be raised, cleared where it was higher)
      if (g > y) for (let Y = y; Y < g; Y++) put(x, Y, z, 0); else for (let Y = g; Y < y; Y++) put(x, Y, z, B.dirt);
      put(x, y - 1, z, inside ? top : B.bg[q.b]);
      if (kp1) kp1(x, z, y + keep);   // no flowers or grass blades inside or on the fence line (before gw 83 only the lowest cell was kept: the head of a flower two cells tall stayed in the air)
      if (edge) {
        const gate = v > P.hd && Math.abs(u) < gw, k = (q.d & 1 ? x - q.x0 : z - q.z0), corner = (x === q.x0 || x === q.x1) && (z === q.z0 || z === q.z1);
        const post = corner || k % 6 === 0 || (v > P.hd && Math.abs(Math.abs(u) - gw - .5) < .6);
        if (gate) continue;
        if (post) for (let Y = y; Y <= y + PEN.post + (v > P.hd && Math.abs(u) < gw + 2 ? 1 : 0); Y++) put(x, Y, z, B.rail);
        else { put(x, y + 1, z, B.plank); put(x, y + 3, z, B.plank); }
        continue;
      }
      if (!inside) continue;
      // the shelter: a roof on four posts in the back corner on the left of the gate; hay under it
      const su = u + P.hw - .5, sv = v + P.hd - .5;   // from the back left corner of the inside
      if (su >= 0 && su < sh[0] && sv >= 0 && sv < sh[1]) {
        const cu = su < 1 || su >= sh[0] - 1, cv = sv < 1 || sv >= sh[1] - 1;
        if (cu && cv) for (let Y = y; Y < y + 9; Y++) put(x, Y, z, B.rail);
        put(x, y + 9, z, B.roof); if (sv < 1.5) put(x, y + 10, z, B.roof);
        if (su >= 2 && su < 5 && sv >= 1 && sv < 3) { put(x, y, z, B.hay); if (su < 4) put(x, y + 1, z, B.hay); }
        continue;
      }
      // the trough: along the right side wall, a third of the way from the back
      const tu = P.hw - .5 - u, tv = v + P.hd * .35;
      if (tu >= 1 && tu < 3 && Math.abs(tv) < 4) { put(x, y, z, B.plank); put(x, y + 1, z, tu < 2 ? B.hay : B.plank); }
    }
    for (let i = 0; i < late.length; i += 3) kp(late[i], late[i + 1], late[i + 2]);
  },
  // the place in front of the trough (inside), where the animals eat
  trough(P, o) { return this.at(P, P.hw - 6, -P.hd * .35, o); },
  // ---- living pens ----
  reset(w) { for (const st of this.live.values()) this.sleep(st, true); this.w = w; this.live = new Map(); this.units = []; this.scanT = 0; this.near = null; this.lab = ''; },
  on() { const w = this.w; return !!(w && w.inf && w.T && w.T.gw >= PEN_GW && Fauna.on('pet')); },
  update(dt, p) {
    const w = this.w; if (!w || w !== Walk.w) return;
    if (!this.on() || !(Lib.done && Lib.loaded >= Lib.total)) { if (this.live.size) for (const st of [...this.live.values()]) this.sleep(st); return; }
    const e = Sim.eye(p);
    if ((this.scanT -= dt) <= 0) {
      this.scanT = .8; const R = Sim.r(PEN.R);
      for (const st of [...this.live.values()]) { const q = st.q; if (Math.hypot(st.P.cx - e.x, st.P.cz - e.z) > R + 120 || !Fauna.loaded(st.P.cx, st.P.cz)) this.sleep(st); }
      for (const q of w.T.pens(e.x - R, e.z - R, e.x + R, e.z + R, [])) if (!this.live.has(q.key) && Math.hypot((q.x0 + q.x1) / 2 - e.x, (q.z0 + q.z1) / 2 - e.z) < R && this.ready(q)) this.wake(q);
    }
    for (const st of this.live.values()) if (Sim.live(st.P.cx, st.P.cz, 60)) this.step(st, dt, p);
    this.btnTick(dt, p);
  },
  // the ground at (x, z): the level floor of the pen, or the land around it (the pasture may lie well above or below the pen)
  // where an animal of the pen appears: the floor nearest to the level of the pen, else to the land of its column (Spawn.life, 71_spawn.js)
  floor(q, it, x, z) { const y = Spawn.life(it, x, z, { y: q.y }); return y != null ? y : Spawn.life(it, x, z); },
  // the land under the whole pen and its pasture is built (the columns come in one by one: an animal put on a column that is not there yet
  // would be lost, so a pen wakes only when every place an animal may stand is ready)
  ready(q) {
    const L = Fauna.loaded.bind(Fauna);
    if (!L(q.x0, q.z0) || !L(q.x1, q.z0) || !L(q.x0, q.z1) || !L(q.x1, q.z1) || !L((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2)) return false;
    if (q.px != null) for (let i = 0; i < 9; i++) { const a = i * TAU / 8, r = i < 8 ? 24 : 0; if (!L(q.px + Math.cos(a) * r, q.pz + Math.sin(a) * r)) return false; }
    return true;
  },
  // a pen comes to life: the animals where the clock says they are (or where they were, after a reload), the keeper, the dog, the gate leaf
  wake(q) {
    const P = this.frame(q), K = PEN_KIND[q.kind], it = Lib.byId[q.sp]; if (!it || it.state !== 2) return;
    const st = { q, P, K, m: [], G: null, dog: null, man: null, leaf: null, ga: 0, gw: 0, gu: 0, gx: 0, fe: null, ph: '', esc: 0, escT: PEN.esc, pT: 0, hold: 0, said: 0 };
    const day = Math.floor(Life.T / 24), R = RNG((q.seed ^ day * 2654435761) >>> 0), want = this.want(st), saved = this.stash.get(q.key); this.stash.delete(q.key);
    const o = this._t;
    for (let i = 0; i < q.n; i++) {
      let x, z, yaw = R() * TAU;
      const s = saved && saved.m[i];
      if (s) { x = s[0]; z = s[1]; yaw = s[2]; }
      else if (want === 'pasture') { const a = R() * TAU, r = Math.sqrt(R()) * 18; x = q.px + Math.cos(a) * r; z = q.pz + Math.sin(a) * r; }
      else { this.at(P, (R() - .5) * (P.hw - 6) * 2, (R() - .5) * (P.hd - 6) * 2, o); x = o.x; z = o.z; }
      const y = this.floor(q, it, x, z); if (y == null) continue;
      const c = Fauna.make(it, x, y, z, yaw, null, false); c.hd = st; c.nid = 0; Flock.join(c, i, q.seed); st.m.push(c);
    }
    const S = Flock.sp(q.sp);
    st.G = { m: st.m, sp: S, t: 0, acc: 0, gx: P.cx, gz: P.cz, gr: Math.min(P.hw, P.hd) * .55, thr: [], pass: (c, x, z) => this.pass(st, c, x, z), keep: c => this.keep(st, c), to: c => this.to(st, c), link: (c, o) => this.inP(st, c) === this.inP(st, o) };
    if (saved) { st.ga = st.gw = saved.g; st.ph = saved.ph || ''; }
    else st.ga = st.gw = 0;
    // the keeper: a shepherd with a brimmed hat and a cape for a fold, a farmer in a cap for the others
    st.man = this.person(st, saved && saved.k);
    if (K.pas && q.px != null) { const dg = Lib.byId.pet_dog; if (dg && dg.state === 2) {
      const sl = defSlots(dg); PEN_DOG[(q.seed >>> 0) % PEN_DOG.length].forEach((c, k) => { if (sl[k]) sl[k][0] = c; });
      const ds = saved && saved.d, dx = ds ? ds[0] : st.man.x + 3, dz = ds ? ds[1] : st.man.z + 3, dy = this.floor(q, dg, dx, dz);
      const d = Fauna.make(dg, dx, dy == null ? q.y : dy, dz, 0, sl, false); d.hd = st; d.dog = 1; d.nid = 0; d.fix = 1; Flock.join(d, 99, q.seed); st.dog = d;
    } }
    // the gate leaf: a catalog-like model on a hinge (drawn and tapped as a unit of the town, see Town.draw)
    const gi = Lib.byId.pen_gate; if (gi && gi.state === 2) { st.leaf = Town.make(gi, null, 0, q.y, 0, 0); st.leaf.pen = st; st.leaf.gate = 1; st.leaf.far = 200; this.units.push(st.leaf); this.leafAt(st); }
    st.tap = (c, mode) => this.tapAnimal(c, mode);
    this.live.set(q.key, st);
  },
  person(st, ks) {
    const q = st.q, K = st.K, R = RNG(q.seed * 31 + 7), fold = !!K.pas, look = Ppl.bake({ b: R.pick([2, 3, 3]), h: R.pick([0, 1, 1, 7]), f: fold ? R.pick([2, 3, 3, 1]) : R.pick([0, 1, 2]), g: 0, t: fold ? 2 : 1, s: 0, o: 0, x: fold ? 4 : 0 });
    const C = TOWN_COL, col = fold ? ['#6a5a40', '#4a4038', '#3a2a1e', '#7a6a50', '#5a4a30'] : ['#3a5fa8', '#2a3a5a', '#3a2a1e', '#c8443c', '#6a8a3a'];
    const sl = [R.pick(C.skin), R.pick(C.hair), col[0], col[1], col[2], '#1b1b1f', col[3], '#1b1b1f', col[4]].map((v, i) => [v, MAT[PPL.slots[i][2]]]);
    const o = this.at(st.P, (PEN.gw + 5) * (q.seed & 1 ? 1 : -1), st.P.hd + 7), kx = ks ? ks[0] : o.x, kz = ks ? ks[1] : o.z, y = this.floor(q, look, kx, kz);   // (the floor of the very column the keeper stands in)
    const m = Town.make(look, sl, kx, y == null ? q.y : y, kz, 0); m.inst.hip = look.hip; m.inst.legs = 0; m.inst.arms = 0; m.pen = st; m.ph = R() * 9; m.role = 'a';
    m.sex = R.chance(.75) ? 'm' : 'f'; m.name = R.pick(TOWN_NAMES[m.sex]); Flock.join(m, 98, q.seed); m.fix = 1; m.hide = 0;
    this.units.push(m); return m;
  },
  sleep(st, quiet) {
    if (!quiet) this.stash.set(st.q.key, this.snap(st));
    const gone = new Set(st.m); if (st.dog) gone.add(st.dog);
    Fauna.list = Fauna.list.filter(c => !gone.has(c));
    this.units = this.units.filter(u => u.pen !== st);
    this.live.delete(st.q.key);
    if (this.stash.size > 200) this.stash.delete(this.stash.keys().next().value);
  },
  // what is kept of a pen: the animals, the gate, the dog, the keeper, the phase
  snap(st) { return { m: st.m.map(c => [c.sx, c.sz, c.yaw]), g: st.gw, d: st.dog ? [st.dog.sx, st.dog.sz] : null, k: st.man ? [st.man.sx, st.man.sz] : null, ph: st.ph }; },
  // where the flock wants to be now: in the pen, or out on the pasture (a fold with a pasture, in the daytime)
  want(st) { return st.K.pas && st.q.px != null && Life.h >= PEN.out && Life.h < PEN.back ? 'pasture' : 'pen'; },
  inP(st, c) { return Flock.inPen(st.P, c.sx, c.sz); },
  // where an animal may step: the land (as for any animal), and not through the gate leaf while it is closed
  pass(st, c, x, z) {
    const y0 = c.y; c.y = c.sy != null ? c.sy : c.y; const y = Nav.foot(c, x, z); c.y = y0;
    if (y == null) return null;
    if (st.ga < .35 && this.cross(st, c.sx, c.sz, x, z)) return null;
    return y;
  },
  // does the step from (ax, az) to (bx, bz) go through the gate gap
  cross(st, ax, az, bx, bz) {
    const P = st.P, va = (ax - P.cx) * P.nx + (az - P.cz) * P.nz - P.hd - .5, vb = (bx - P.cx) * P.nx + (bz - P.cz) * P.nz - P.hd - .5;
    if ((va < 0) === (vb < 0) && Math.abs(vb) > .45) return false;
    const u = (bx - P.cx) * P.nz - (bz - P.cz) * P.nx; return Math.abs(u) < PEN.gw + 1;
  },
  // how much an animal wants home (the middle of the pen or the pasture): the ones that got out graze where they are
  keep(st, c) { return c.out || st.job === 'out' && this.inP(st, c) ? 0 : 1; },
  // a pull of its own: food in the trough or in the player's hand
  to(st, c) {
    if (st.job === 'out' && st.gw) {   // out to the pasture: those inside make for the gate and through it, the others for the grass
      const P = st.P, u = (c.sx - P.cx) * P.nz - (c.sz - P.cz) * P.nx, v = (c.sx - P.cx) * P.nx + (c.sz - P.cz) * P.nz, o = this._o2 || (this._o2 = {});
      const near = Math.abs(u) < P.hw && v < P.hd + 6;
      if (near) { if (Math.abs(u) < PEN.gw - 1.5 && v > P.hd - 5) this.at(P, 0, P.hd + 10, o); else this.at(P, u * .3, P.hd - 3, o); }
      else { o.x = st.q.px; o.z = st.q.pz; }
      const dx = o.x - c.sx, dz = o.z - c.sz, d = Math.hypot(dx, dz) || 1, k = this._p || (this._p = [0, 0, 1.4]); k[0] = dx / d; k[1] = dz / d; k[2] = 1.2; return d < 16 && !near ? null : k;
    }
    const f = st.fe; if (!f) return null;
    const dx = f.x - c.sx, dz = f.z - c.sz, d = Math.hypot(dx, dz);
    if (d < 3.5 + c.fi % 3) { c.eat0 = 1; return null; }
    c.eat0 = 0; if (d > 90) return null; const k = this._p || (this._p = [0, 0, 1.4]); k[0] = dx / d; k[1] = dz / d; k[2] = 1.4; return k;
  },
  // ---- one pen, every frame ----
  step(st, dt, p) {
    const G = st.G, P = st.P, q = st.q, K = st.K;
    // the gate swings to where it is wanted
    if (st.ga !== st.gw) { st.ga = st.ga < st.gw ? Math.min(st.gw, st.ga + dt * 1.3) : Math.max(st.gw, st.ga - dt * 1.3); if (st.leaf) this.leafAt(st); }
    G.acc = (G.acc || 0) + Math.min(dt, .5);
    while (G.acc >= FLOCK_DT) { G.acc -= FLOCK_DT; this.brain(st, p); Flock.tick(G); }
    const k = G.acc / FLOCK_DT;
    for (const c of st.m) { c.x = lerp(c.ox, c.sx, k); c.z = lerp(c.oz, c.sz, k); Drop.feet(c, c.sy, dt); c.hop = 0; c.pit = 0; }
    for (const u of [st.dog, st.man]) if (u) { Flock.smooth(u, k, dt); u.gait += ((u.v > .4 ? Math.min(1, u.v / 4) : 0) - u.gait) * Math.min(1, dt * 8); }
    if (st.dog) { const d = st.dog; d.nod = d.lie ? .25 : 0; d.hop = 0; }
  },
  // the rules of a pen, once per tick of the flock: what is wanted, who works, what the animals fear
  brain(st, p) {
    const G = st.G, P = st.P, q = st.q, K = st.K, D = st.dog, M = st.man, S = G.sp, T = this._t;
    const want = this.want(st), night = Life.h >= 21 || Life.h < 5.5;
    for (const c of st.m) if (c.out && this.inP(st, c) && !st.hold) c.out = 0;
    const outside = c => !this.inP(st, c), nOut = st.m.reduce((n, c) => n + (outside(c) ? 1 : 0), 0);
    // the feeding hours: the keeper fills the trough, the animals come to it
    const fh = K.feed.some(h => Life.h >= h && Life.h < h + .35);
    if (st.fe && st.fe.hand && (st.fe.t -= FLOCK_DT) <= 0) st.fe = null;
    if (!st.fe || !st.fe.hand) st.fe = fh && want === 'pen' ? this.trough(P, st.fe || {}) : null;
    // where the flock belongs right now
    let home = want === 'pasture' && !st.back ? 1 : 0;
    G.gx = home ? q.px : P.cx; G.gz = home ? q.pz : P.cz; G.gr = home ? 22 : Math.min(P.hw, P.hd) * .55;
    // the work: open, drive, close
    let job = '', dogTo = null;
    if (want === 'pen') {
      st.back = 0;
      if (nOut && !st.hold) { job = 'in'; dogTo = Flock.penTo(P, Flock.mid(st.m, this._m, outside).x, this._m.z, T, Flock.across(P, st.m, outside)); }
      else job = st.gw ? 'close' : night ? 'home' : 'idle';
      if (!st.hold) for (const c of st.m) c.out = 0;   // the keeper wants them back: home is the pen again
    } else {
      const inside = st.m.reduce((n, c) => n + (this.inP(st, c) ? 1 : 0), 0);
      if (inside) { job = 'out'; dogTo = T; T.x = q.px; T.z = q.pz; st.gT = 0; }   // (also one that slipped back in while the gate was being shut: it is let out again)
      else {
        st.ph = 'graze'; st.gT = (st.gT || 0) + FLOCK_DT;
        // the flock walks out to its grass by itself (the dog in front of the gate would only turn it back in); one that is still far
        // from the pasture a minute later is a straggler: the dog fetches it
        let far = 0; for (const c of st.m) far = Math.max(far, Math.hypot(c.sx - q.px, c.sz - q.pz));
        job = far > 46 && st.gT > 60 ? 'fetch' : st.gw ? 'close' : 'watch'; if (job === 'fetch') { dogTo = T; T.x = q.px; T.z = q.pz; }
      }
    }
    if (want === 'pen' && !nOut) st.ph = '';
    if (job === 'in' || job === 'out') st.ph = job;
    st.job = job;
    // the keeper: to the gate to open it, then aside to its wing; to close it; idle by the shelter or on the pasture; home at night
    const gate = this.at(P, 0, P.hd + 3, this._g || (this._g = {})), wing = this.at(P, (PEN.gw + 5) * (q.seed & 1 ? 1 : -1), P.hd + 7, this._w || (this._w = {}));
    if (M) {
      const sp = 4.2, at = (x, z) => Math.hypot(M.sx - x, M.sz - z) < 1.6, pass = (b, x, z) => this.manMay(st, b, x, z), rt = st.rm || (st.rm = { P, in: 1, pf: PEN_MAN });
      M.hide = 0;
      if (job === 'in' || job === 'out' || job === 'fetch') {
        if (!st.gw && job !== 'fetch') { if (at(gate.x, gate.z)) { st.gw = 1; this.say(st, 'open'); } else Flock.go(M, gate.x, gate.z, sp * 1.3, pass, rt); }
        else if (!D && job === 'in') {   // no dog: the keeper drives them himself, at a walk (the same rule as the dog)
          M.mode = Flock.dog(M, st.m, dogTo, S, pass, job === 'in' ? outside : null, rt);
        } else Flock.go(M, job === 'fetch' ? (q.px + gate.x) / 2 : wing.x, job === 'fetch' ? (q.pz + gate.z) / 2 : wing.z, sp, pass, rt);
      } else if (job === 'close') {
        if (at(gate.x, gate.z)) { st.gw = 0; this.say(st, 'close'); } else Flock.go(M, gate.x, gate.z, sp, pass, rt);
      } else if (job === 'watch') {   // on the pasture: stands at its edge looking at the flock, walks a few steps now and then
        const a = Math.atan2(gate.z - q.pz, gate.x - q.px) + Math.sin(Life.T * .7 + q.seed) * .5, x = q.px + Math.cos(a) * 30, z = q.pz + Math.sin(a) * 30;
        Flock.go(M, x, z, 2.2, pass, rt); if (M.v < .1) M.yaw = _turnF(M.yaw, Math.atan2(q.px - M.sx, q.pz - M.sz), FLOCK_DT * 3);
      } else {   // by the gate, outside the fence, looking at the animals; at night indoors (not drawn)
        Flock.go(M, wing.x, wing.z, 3, pass, rt); if (M.v < .1) M.yaw = _turnF(M.yaw, Math.atan2(P.cx - M.sx, P.cz - M.sz), FLOCK_DT * 3);
        if (night && at(wing.x, wing.z)) M.hide = 1;
      }
    }
    // the dog
    if (D) {
      const pass = (b, x, z) => this.dogMay(st, b, x, z), rt = st.rd || (st.rd = { P, in: 0, pf: Nav.DOG, wp: c => st.job === 'in' ? Flock.penTo(P, c.sx, c.sz, this._wp || (this._wp = {})) : null });
      D.lie = 0;
      // (out: the gate is open and they go by themselves, the dog stays at the shepherd's feet)
      if ((job === 'in' || job === 'fetch') && (st.gw || job === 'fetch') && st.m.length) { D.fix = 0; Flock.dog(D, st.m, dogTo, S, pass, job === 'in' ? outside : null, rt); }
      else {   // at the shepherd's feet, lying down
        const o = M ? { x: M.sx + 3, z: M.sz + 2 } : gate, dd = Math.hypot(D.sx - o.x, D.sz - o.z);
        if (dd > 2) Flock.go(D, o.x, o.z, dd > 20 ? FLOCK_DOG.trot : FLOCK_DOG.walk, pass, rt); else { D.v = 0; D.ox = D.sx; D.oz = D.sz; D.lie = 1; }
        D.mode = '';
      }
      D.y = D.y || q.y;
    }
    // escapes: with the gate open (by the player) an animal now and then wanders out to graze outside
    if (st.gw && !job.startsWith('in') && (st.escT -= FLOCK_DT) <= 0) {
      st.escT = PEN.esc * (.6 + hash2(G.t, q.key & 65535, 31) * .8);
      const ins = st.m.filter(c => this.inP(st, c)); if (ins.length && st.hold) { const c = ins[Math.floor(hash2(G.t, q.key & 65535, 37) * ins.length)]; c.out = 1; c.gs = 1; c.gt = 6; const o = this.at(P, 0, P.hd + 26); c.ga = Math.atan2(o.z - c.sz, o.x - c.sx); }
    }
    // what the animals fear: the players (less behind a fence), the dog (behind a fence: hardly), the keeper a little
    const th = G.thr; th.length = 0;
    const fence = (x, z) => { const ins = Flock.inPen(P, x, z); return c => this.inP(st, c) !== ins && !this.inGap(st, x, z) ? .2 : 1; };
    for (const pl of this.players(p)) th.push({ x: pl.x, z: pl.z, r: (pl.run ? 1.6 : 1) * (S.see || 12), s: .8, k: fence(pl.x, pl.z) });
    if (D && !D.lie) th.push({ x: D.sx, z: D.sz, r: FLOCK_DOG.see, s: 1, k: fence(D.sx, D.sz) });
    if (M && !M.hide) th.push({ x: M.sx, z: M.sz, r: job === 'in' ? 16 : 8, s: job === 'in' ? .9 : .4, k: fence(M.sx, M.sz) });
    // the player keeps the gate: while the player is near an open gate the keeper does not close it (and the animals may get out)
    st.hold = st.gu && Math.hypot(p.x - gate.x, p.z - gate.z) < 45 ? 1 : 0; if (!st.hold) st.gu = 0;
  },
  inGap(st, x, z) { const P = st.P, v = (x - P.cx) * P.nx + (z - P.cz) * P.nz, u = (x - P.cx) * P.nz - (z - P.cz) * P.nx; return Math.abs(v - P.hd) < 6 && Math.abs(u) < PEN.gw + 1; },
  // the players near: me and the others (81_net.js)
  // (one who hovers high over the land, a free camera or a flight, is no walker the animals look out for)
  players(p) { const out = this._pl || (this._pl = []), T = this.w && this.w.T; out.length = 0; if (!Flock.aloft(T, p)) out.push({ x: p.x, z: p.z, run: (Walk.runK || 0) > 1.2 || !!Walk.ride }); for (const pl of Net.players.values()) if (pl.c && pl.e && !Flock.aloft(T, pl.c)) out.push({ x: pl.c.x, z: pl.c.z, run: 0 }); return out; },
  // the rules of the pen for its walkers, on top of the land (which Nav knows: the fence is voxels like any wall). The dog does not
  // cut through the pen (it runs round) and waits at a shut gate; the keeper goes through the gate as he pleases: he opens it and
  // shuts it behind him. Nobody walks onto land that is not built yet
  dogMay(st, b, x, z) { return Fauna.loaded(x, z) && !(Flock.inPen(st.P, x, z) && !Flock.inPen(st.P, b.sx, b.sz)) && !(st.ga < .35 && this.cross(st, b.sx, b.sz, x, z)); },
  manMay(st, b, x, z) { return Fauna.loaded(x, z); },
  // the leaf: hinged at one gate post; open, it swings out to lie along the fence
  leafAt(st) {
    const P = st.P, L = st.leaf, s = st.q.seed & 1 ? 1 : -1, a = st.ga * 1.45 * s, hinge = this.at(P, -s * PEN.gw, P.hd + .5);
    const tx = P.nz * s, tz = -P.nx * s, c = Math.cos(a), sn = Math.sin(a), ax = tx * c + P.nx * sn * s, az = tz * c + P.nz * sn * s;   // along the leaf, from the hinge
    L.x = hinge.x + ax * PEN.gw; L.z = hinge.z + az * PEN.gw; L.yaw = Math.atan2(-az, ax); L.hx = hinge.x; L.hz = hinge.z; L.ax = ax; L.az = az; L.y = st.q.y;
  },
  // the player bumps into the leaf (Walk.hitTest)
  hit(x, y, z) {
    for (const st of this.live.values()) { const L = st.leaf; if (!L || y >= st.q.y + PEN.post || y + PH <= st.q.y) continue;
      const dx = x - L.hx, dz = z - L.hz, t = clamp(dx * L.ax + dz * L.az, 0, PEN.gw * 2), ex = dx - L.ax * t, ez = dz - L.az * t;
      if (ex * ex + ez * ez < (PW + .2) * (PW + .2)) return true; }
    return false;
  },
  // ---- the green button: open or close the gate, feed the animals over the fence ----
  btnTick(dt, p) {
    let lab = '', near = null;
    if (!Walk.ride && Build.mode === 'look') for (const st of this.live.values()) {
      const P = st.P, g = this.at(P, 0, P.hd + .5), dg = Math.hypot(p.x - g.x, p.z - g.z);
      if (dg < 9) { near = st; lab = 'gate'; break; }
      const dx = p.x - P.cx, dz = p.z - P.cz, v = Math.abs(dx * P.nx + dz * P.nz), u = Math.abs(dx * P.nz - dz * P.nx);
      if (u < P.hw + 7 && v < P.hd + 7 && (u > P.hw - 3 || v > P.hd - 3)) { near = st; lab = 'feed'; break; }
    }
    this.near = near; lab = near ? lab + (lab === 'gate' ? near.gw : '') : '';
    if (lab !== this.lab) { this.lab = lab; Walk.refreshActs(); }
  },
  btn() {
    const st = this.near; if (!st) return '';
    if (this.lab.startsWith('gate')) return `<button class="btn go" data-act="pgate">${st.gw ? tr('🚪 Закрыть ворота', '🚪 Close the gate') : tr('🚪 Открыть ворота', '🚪 Open the gate')}</button>`;
    return `<button class="btn go" data-act="pfeed">${tr('🌾 Покормить', '🌾 Feed')} ${st.K.e}</button>`;
  },
  // the player opens or closes the gate of the pen nearby
  gate(st, v, remote) {
    st = st || this.near; if (!st) return; v = v == null ? (st.gw ? 0 : 1) : v;
    st.gw = v; st.gu = v; Sfx.play('door', { x: st.P.cx, y: st.q.y, z: st.P.cz }); this.lab = ''; Save.touch();
    if (!remote) { toast(v ? tr('🚪 Ворота открыты: животные могут выйти', '🚪 The gate is open: the animals may get out') : tr('🚪 Ворота закрыты', '🚪 The gate is closed'), 1600); this.netEv(st, { g: v }); }
  },
  // food in the hand: the animals come to the fence (or to the player, if they are out) and eat
  feed(st, x, z, remote) {
    st = st || this.near; if (!st) return; const p = Walk.p; x = x == null ? p.x : x; z = z == null ? p.z : z;
    const P = st.P, dx = x - P.cx, dz = z - P.cz, u = clamp(dx * P.nz - dz * P.nx, -P.hw + 2.5, P.hw - 2.5), v = clamp(dx * P.nx + dz * P.nz, -P.hd + 2.5, P.hd - 2.5);
    const o = Flock.inPen(P, x, z) || st.m.every(c => !this.inP(st, c)) ? { x, z } : this.at(P, u, v);
    st.fe = { x: o.x, z: o.z, t: 40, hand: 1 };
    Sfx.animal(st.q.sp, { x: o.x, y: st.q.y, z: o.z });
    if (!remote) { toast(st.K.e + ' ' + tr('Животные спешат к вам за угощением ❤️', 'The animals hurry over for a treat ❤️'), 1800); this.netEv(st, { f: [Math.round(x), Math.round(z)] }); }
  },
  say(st, what) { if (Math.hypot(Walk.p.x - st.P.cx, Walk.p.z - st.P.cz) < 80) { if (what === 'open' || what === 'close') Sfx.play('door', { x: st.P.cx, y: st.q.y, z: st.P.cz }); if (what === 'open' && st.dog) Sfx.play('whistle', st.man); } },
  // a tap on the keeper or the gate
  tap(u) {
    const st = u.pen; if (!st) return;
    if (u.gate) return this.gate(st);
    const K = st.K, out = st.m.filter(c => !this.inP(st, c)).length, D = st.dog;
    const say = st.ph === 'in' ? (D ? tr('Гоним домой! Пёс знает своё дело 🐕', 'Bringing them home! The dog knows the job 🐕') : tr('Загоняю их обратно, помогите не спугнуть', 'Bringing them back in, try not to scare them'))
      : st.ph === 'out' ? tr('Выгоняем на пастбище 🌿', 'Off to the pasture 🌿') : st.ph === 'graze' ? tr('Пусть пасутся до вечера 🌿', 'Let them graze till the evening 🌿')
      : out ? tr('Кто-то вышел за ограду… сейчас верну', 'Somebody got out… I will bring them back') : st.fe && !st.fe.hand ? tr('Время кормёжки 🌾', 'Feeding time 🌾') : tr('Все дома, ворота на замке', 'Everybody is home, the gate is shut');
    Sfx.play('hi', u); toast(K.e + ' ' + (u.name ? u.name + ': ' : '') + say, 2200);
  },
  // a tap on an animal of a pen: its voice and what it is doing
  tapAnimal(c, mode) {
    const st = c.hd, nm = (c.it.meta.emoji || '🐾') + ' ' + c.it.name;
    if (c.dog) { Sfx.animal('pet_dog', c); return toast('🐕 ' + tr('Пастушья собака', 'Herding dog') + ': ' + (st.dog.mode ? tr('работает! Не мешайте', 'working! Do not distract her') : tr('гав! Отдыхает у ног хозяина', 'woof! Resting at the shepherd\'s feet')), 1800); }
    if (mode === 'del') { st.G.thr.push({ x: Walk.p.x, z: Walk.p.z, r: 30, s: 1 }); return toast(tr('{0} — кыш!', '{0} — shoo!', nm)); }
    Sfx.animal(c.it.id, c); toast(nm + (FAUNA_SAY[c.it.id] ? ': ' + FAUNA_SAY[c.it.id] : '') + (c.eat0 ? ' 🌾' : ''), 1600);
  },
  // ---- playing together: the owner tells where the animals are and the gate; a guest's gate and food go to the owner ----
  netOut(t) {
    if (Net.role !== 'host' || !Net.players.size || t - this.netT < PEN.net) return; this.netT = t;
    const rows = [];
    for (const st of this.live.values()) {
      let near = false; for (const pl of Net.players.values()) if (pl.to && Math.abs(pl.to[1] - st.P.cx) < 260 && Math.abs(pl.to[3] - st.P.cz) < 260) { near = true; break; }
      if (!near) continue; const a = [st.q.gx, st.q.gz, st.gw];
      for (const c of st.m) a.push(Math.round(c.sx * 10), Math.round(c.sz * 10)); if (st.dog) a.push(Math.round(st.dog.sx * 10), Math.round(st.dog.sz * 10));
      rows.push(a);
    }
    if (rows.length) Net.cast({ t: 'pn', r: rows });
  },
  netEv(st, e) { if (!Net.role || !Net.live()) return; const o = { t: 'pe', k: [st.q.gx, st.q.gz], ...e }; if (Net.role === 'host') Net.cast(o); else { const P = Net.peers.get('host'); if (P && P.open) Net.tx(P, o); } },
  netIn(o) {
    if (!this.w) return null;
    const find = (gx, gz) => this.live.get((gx + 32768) * 65536 + (gz + 32768));
    if (o.t === 'pe') {
      if (!Array.isArray(o.k) || o.k.length !== 2) return null; const st = find(o.k[0] | 0, o.k[1] | 0); if (!st) return o;
      if (o.g != null) this.gate(st, o.g ? 1 : 0, true);
      if (Array.isArray(o.f) && o.f.length === 2 && o.f.every(Number.isFinite)) this.feed(st, o.f[0], o.f[1], true);
      return o;
    }
    if (o.t === 'pn' && Array.isArray(o.r) && o.r.length < 64) for (const a of o.r) {
      if (!Array.isArray(a) || a.length < 3 || !a.every(Number.isFinite)) continue; const st = find(a[0], a[1]); if (!st) continue;
      if (st.gw !== (a[2] ? 1 : 0)) { st.gw = a[2] ? 1 : 0; }
      const all = st.dog ? st.m.concat([st.dog]) : st.m;
      for (let i = 0; i < all.length && 4 + i * 2 < a.length; i++) { const c = all[i], x = a[3 + i * 2] / 10, z = a[4 + i * 2] / 10, d = Math.hypot(x - c.sx, z - c.sz); if (d > 6) { c.sx = c.ox = x; c.sz = c.oz = z; } else if (d > .3) { c.sx += (x - c.sx) * .3; c.sz += (z - c.sz) * .3; } }
    }
    return null;
  },
};

// 'pens': the animals of the pens that were seen (where each one stands), the gate, the dog, the keeper; the rest follows from the seed and the clock
Ent.reg('pens', { v: 1, q: { x: 8, z: 8, yaw: 40 },
  save() {
    const out = [], row = (key, s) => { const gx = Math.floor(key / 65536) - 32768, gz = key % 65536 - 32768; out.push({ gx, gz, i: -1, x: s.g, z: s.ph === 'graze' ? 1 : 0, yaw: 0 }); s.m.forEach((m, i) => out.push({ gx, gz, i, x: m[0], z: m[1], yaw: _ang(m[2]) })); if (s.d) out.push({ gx, gz, i: -2, x: s.d[0], z: s.d[1], yaw: 0 }); if (s.k) out.push({ gx, gz, i: -3, x: s.k[0], z: s.k[1], yaw: 0 }); };
    for (const [key, st] of Pen.live) row(key, Pen.snap(st));
    for (const [key, s] of Pen.stash) row(key, s);
    return out;
  },
  load(rows) {
    Pen.stash = new Map();
    for (const r of rows) {
      const key = (r.gx + 32768) * 65536 + r.gz + 32768; let s = Pen.stash.get(key); if (!s) Pen.stash.set(key, s = { m: [], g: 0, d: null, k: null, ph: '' });
      if (r.i === -1) { s.g = r.x ? 1 : 0; s.ph = r.z ? 'graze' : ''; } else if (r.i === -2) s.d = [r.x, r.z]; else if (r.i === -3) s.k = [r.x, r.z]; else if (r.i >= 0) s.m[r.i] = [r.x, r.z, r.yaw];
    }
  },
});
