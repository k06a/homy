// ---------- the way down a cliff: stairs down the face behind the lots (worlds since GENV.gw STAIR_GW) ----------
// Rule (docs/ARCHITECTURE.md, "Connectivity"): wherever lots stand on a rim that drops in a sheer face to land or water below, a person can
// walk down and back up on foot. Here: the home on a cliff (over the sea, a lake, a river gorge, a valley, a rocky island) gets a stair
// beside its lookout deck, and the cliff rim along the street gets one in every street slot (SLOT), so no lot is more than half a slot
// from a way down.
// The form is the half-turn ("dog-leg") stair of cliff paths and fire escapes: two bands side by side in front of the face, flights in them
// that run along the face in turns, a landing at each turn. It is the switchback that a slope-cost road search ends in where the slope is
// sheer (Galin et al. 2010, "Procedural Generation of Roads"), in its most compact form; the flights follow the building rules for stairs:
// a riser of one cell (20 cm) on a going of two (40 cm, 2R + G ≈ 80 cm), at most 12 risers between landings (IBC 1011.8: 12 ft; 16 in UK
// Approved Document K), 9 cells (1.8 m) of headroom kept clear over every tread. Where the face stands out (a ledge, a ragged edge) the
// flight is cut into the rock; over air it stands on posts (wood) or piers (stone). At the foot a short ramp steps down to the ground,
// or a landing stage lies on the water for a swimmer or a boat.
// Pure functions of the seed (Terr.stairs plans, StairGen draws with the land in Land.gen); tools load this file without the game.
const STAIR_GW = 65;
// the layout in the frame of a stair: u along the face (from the top landing), v out from the face. Bands: A v 0..4 next to the rock,
// a rail at v 5, B v 6..10, the outer rail at v 11. Landings at u 0..4 (L, the top one among them) and u 29..33 (R), flights at u 5..28.
const ST_RUN = 24, ST_LAND = 5, ST_BAND = 5, ST_W = 2 * ST_BAND + 1, ST_LEN = ST_RUN + 2 * ST_LAND, ST_RISE = 12, ST_HEAD = 10, ST_EXIT = 40;
Object.assign(Terr.prototype, {
  // the stairs whose box reaches into [x0, x1] × [z0, z1]
  stairs(x0, z0, x1, z1, out) {
    if (this.gw < STAIR_GW || !this.cliff) return out;
    const C = this.stc || (this.stc = new Map()), R = ST_LEN + 8;
    // the home's stair (key 0) and, on a cliff along the street (not on an island), one in every other street slot near home
    const ks = [0]; if (!this.isl) for (let k = Math.floor((x0 - R) / SLOT); k <= Math.floor((x1 + R) / SLOT); k++) if (k && this.near(k * SLOT + SLOT / 2) > .3) ks.push(k);
    for (const k of ks) {
      let s = C.get(k);
      if (s === undefined) { const q = this.q; this.q = 0; try { s = this.stair(k); } finally { this.q = q; } C.set(k, s); }
      if (s && s.box[2] >= x0 && s.box[0] <= x1 && s.box[3] >= z0 && s.box[1] <= z1) out.push(s);
    }
    return out;
  },
  // the rim at x: the first z (searched from z0 to z1) where the land falls by more than 6 cells within two cells and stays low 24 out
  stairRim(x, z0, z1) {
    for (let z = Math.round(z0); z < z1; z++) {
      const h0 = this.at(x, z - 1); if (h0 < LG - 8) continue;
      if (Math.min(this.at(x, z), this.at(x, z + 1)) < h0 - 6 && this.at(x, z + 24) < h0 - 14) return z;
    }
    return -1;
  },
  // where the land or water in front of the face lets a person stand: the feet level (on water: on a landing stage at the surface)
  stairFoot(x, z) { const h = Math.round(this.at(x, z)), w = this.wl; return w > 0 && h < w ? { y: w + 1, wet: 1 } : { y: h, wet: 0 }; },
  // The plan of one stair. k 0: beside the home's lookout deck (the side by the seed), else in the middle of street slot k.
  // → { x, z — the corner of the top landing at the rim, e — +1/-1 along x, y0 — the feet level at the top, F — floors of the flights,
  //     ex — the exit ramp, st — the style, box }, or null where the rim has no sheer face there
  stair(k) {
    const s = this.s, H = n => hash2(k, n, s + 5101);
    let e = H(0) < .5 ? 1 : -1, xa;
    if (k) xa = Math.round(k * SLOT + SLOT / 2 - e * ST_LEN / 2);
    else { const wk = this.walk; if (!wk) return null; xa = wk.x + e * 9; }   // clear of the head of the deck (6 cells to each side)
    const X = u => xa + e * u;
    // the rim under every u of the stair; the bands stand in front of the furthest-out point of it
    const rim = [];
    for (let u = 0; u < ST_LEN; u++) {
      const x = X(u), c = this.isl ? this.lz : this.cedge(x) - 24, zt = this.stairRim(x, c, c + (this.isl ? 140 : 60));
      if (zt < 0) return null; rim.push(zt);
    }
    const zf = Math.max(...rim), zt0 = Math.min(...rim.slice(0, ST_LAND));
    const y0 = Math.round(this.at(X(2), rim[2] - 2)), F0 = y0 - 1;
    // the foot: at the landing that ends the descent, a few cells out past the outer rail
    const foot = side => { let y = -1, wet = 0; for (let u = 0; u < ST_LAND; u++) for (let v = ST_W + 1; v <= ST_W + 3; v++) { const f = this.stairFoot(X(side ? ST_LEN - 1 - u : u), zf + v); if (f.y > y) { y = f.y; wet = f.wet; } } return { y, wet }; };
    // the descent ends on a landing at the left end after an even number of flights, at the right end after an odd one; each flight
    // takes at most ST_RISE, and two flights one over the other keep the headroom (the rise of two flights > ST_HEAD)
    const opt = side => {
      const f = foot(side), dn = F0 - (f.y - 1); if (dn < 4) return null;
      let n = Math.max(1, Math.ceil(dn / ST_RISE)); if ((n & 1) !== side) n++;
      if (n > 1 && Math.floor(dn / n) * 2 < ST_HEAD + 2) return null;   // two flights over each other need room for the head
      return { n, dn, f };
    };
    const a = opt(0), b = opt(1), o = a && b ? (a.n < b.n || a.n === b.n && a.dn <= b.dn ? a : b) : a || b;
    if (!o) return null;
    // the rises of the flights: as even as integers allow
    const F = []; let y = F0;
    for (let i = 0; i < o.n; i++) { const r = Math.floor(o.dn * (i + 1) / o.n) - Math.floor(o.dn * i / o.n); F.push([y, r]); y -= r; }
    const side = o.n & 1, Fb = y;
    // the exit: a ramp out from the last landing, down a cell per cell, until it meets the ground; over water it ends as a landing stage
    const ex = []; let f = Fb;
    for (let v = ST_W; v < ST_W + ST_EXIT; v++) {
      let g = -1, wet = 0; for (let u = 0; u < ST_LAND; u++) { const q = this.stairFoot(X(side ? ST_LEN - 1 - u : u), zf + v); if (q.y > g) { g = q.y; wet = q.wet; } }
      if (g >= f + 1) break;                             // the ground is at the floor's height or higher: step off onto it
      f = Math.max(f - 1, g - 1); ex.push(f);
      if (f === g - 1) break;
    }
    // the style: masonry in dry lands (desert, savanna) and by the seed elsewhere, timber in wet and green ones
    const bi = this.biome(X(16), zf), st = bi === 2 || bi === 6 ? 1 : bi === 3 || bi === 7 || bi === 5 ? 0 : H(1) < .35 ? 1 : 0;
    const xs = [xa, X(ST_LEN - 1)], box = [Math.min(...xs) - 1, zt0 - 8, Math.max(...xs) + 1, zf + ST_W + ST_EXIT + 1];
    return { k, x: xa, z: zf, zt: zt0, e, y0, yb: Fb + 1, F, side, ex, wet: o.f.wet, st, bi, box };
  },
});

const StairGen = {
  // the colours of a style in a biome: [tread, rail, post]
  pal(L, p) {
    const W = L.B, b = (m, c) => L.bid(m, c);
    if (p.st === 1) { const c = p.bi === 2 || p.bi === 6 ? ['#c9b27a', '#b39a64'] : p.bi === 1 ? ['#a9a7a2', '#8c8a86'] : ['#9a958c', '#7d7972']; return [b(MAT.stone, c[0]), b(MAT.stone, c[1]), b(MAT.stone, c[1])]; }
    if (p.bi === 5) return [W.plank, b(MAT.wood, '#a8322a'), b(MAT.wood, '#a8322a')];   // sakura: red lacquered rails and posts
    if (p.bi === 3) return [b(MAT.wood, '#c9b26a'), b(MAT.wood, '#9a8a4a'), b(MAT.wood, '#9a8a4a')];   // tropics: bamboo
    return [W.plank, W.rail, W.rail];
  },
  // the floors of a stair in its own frame: cb(u, v, floor) for every walkable cell (top landing, flights, landings, exit)
  cells(p, cb) {
    const F = p.F, n = F.length;
    for (let u = 0; u < ST_LAND; u++) for (let v = p.zt - p.z - 2; v < ST_BAND; v++) cb(u, v, p.y0 - 1);   // the top landing, from the rim out
    for (let i = 0; i < n; i++) {
      const [y, r] = F[i], v0 = i & 1 ? ST_BAND + 1 : 0, fw = !(i & 1);
      for (let t = 0; t < ST_RUN; t++) { const u = fw ? ST_LAND + t : ST_LAND + ST_RUN - 1 - t, fl = y - Math.ceil((t + 1) * r / ST_RUN); for (let v = v0; v < v0 + ST_BAND; v++) cb(u, v, fl); }
      const lu = fw ? ST_LAND + ST_RUN : 0; for (let u = lu; u < lu + ST_LAND; u++) for (let v = 0; v < ST_W; v++) cb(u, v, y - r);   // the landing at the turn
    }
    const lu = p.side ? ST_LAND + ST_RUN : 0;
    for (let i = 0; i < p.ex.length; i++) for (let u = lu; u < lu + ST_LAND; u++) cb(u, ST_W + i, p.ex[i]);
  },
  draw(L, p, X0, Z0, X1, Z1, put, gh, kp) {
    if (p.box[2] < X0 || p.box[0] > X1 || p.box[3] < Z0 || p.box[1] > Z1) return;
    const [tr, rl, po] = this.pal(L, p), stone = p.st === 1, X = u => p.x + p.e * u, Zv = v => p.z + v;
    const inT = (x, z) => x >= X0 && x <= X1 && z >= Z0 && z <= Z1;
    // the walkable cells by column (several floors can lie over each other: flights in turn, 13 cells or more apart)
    const fl = new Map(), key = (u, v) => u * 512 + v + 256;
    this.cells(p, (u, v, y) => { const k = key(u, v), a = fl.get(k); if (a) { if (!a.includes(y)) a.push(y); } else fl.set(k, [y]); });
    const walk = (u, v, y) => { const a = fl.get(key(u, v)); return !!a && a.some(f => f >= y - 1 && f <= y + 1); };
    // the approach on the plateau: nothing wild grows on the way to the top landing
    if (kp) for (let u = 0; u < ST_LAND; u++) for (let v = p.zt - p.z - 8; v < p.zt - p.z - 2; v++) { const x = X(u), z = Zv(v); if (inT(x, z)) kp(x, z, p.y0 + 12); }
    // and at the foot: no tree or boulder stands in the way out (the cells a few steps past the exit and beside it)
    if (kp) { const lu = p.side ? ST_LAND + ST_RUN : 0; for (let u = lu - 3; u < lu + ST_LAND + 3; u++) for (let v = ST_W; v < ST_W + p.ex.length + 8; v++) { const x = X(u), z = Zv(v); if (inT(x, z)) kp(x, z, p.yb + 14); } }
    // 1. the treads, with the headroom over them cut free (through the rock where the face stands out)
    for (const [k, a] of fl) {
      const u = Math.floor(k / 512), v = k % 512 - 256, x = X(u), z = Zv(v); if (!inT(x, z)) continue;
      for (const y of a) { for (let Y = y + 1; Y <= y + ST_HEAD; Y++) if (!a.some(f => f > y && f === Y)) put(x, Y, z, 0); put(x, y, z, tr); }
    }
    // 2. rails on the edges of the walkable cells that look over a drop (rock or ground beside a tread is a wall already); the plateau side
    // of the top landing and the far end of the exit stay open
    const lu = p.side ? ST_LAND + ST_RUN : 0, vEnd = ST_W + p.ex.length;
    for (const [k, a] of fl) {
      const u = Math.floor(k / 512), v = k % 512 - 256;
      for (const y of a) for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const U = u + du, V = v + dv; if (walk(U, V, y)) continue;
        const x = X(U), z = Zv(V); if (!inT(x, z)) continue;
        if (V < p.zt - p.z - 2 || V === vEnd && U >= lu && U < lu + ST_LAND) continue;
        if (gh(x, z) >= y + 2) continue;
        const post = stone || ((U + V) & 3) === 0, top = stone ? 2 : 4;
        for (let Y = y + 1; Y <= y + top; Y++) if ((Y === y + top || post) && !walkAt(fl, U, V, Y)) put(x, Y, z, Y === y + top ? rl : po);
      }
    }
    // 3. posts (piers) on the rail lines every few cells: from the ground or the bed of the water up to the highest floor beside them,
    // never into the headroom of a floor
    for (let u = -1; u <= ST_LEN; u++) for (const v of [ST_BAND, ST_W]) {
      if ((u & 7) !== 1 && u !== -1 && u !== ST_LEN) continue;
      const x = X(u), z = Zv(v); if (!inT(x, z)) continue;
      let hi = -1; for (const dv of [-1, 0, 1]) for (const du of [-1, 0, 1]) { const a = fl.get(key(u + du, v + dv)); if (a) for (const f of a) hi = Math.max(hi, f); }
      if (hi < 0) continue;
      for (let Y = Math.max(0, gh(x, z)); Y < hi; Y++) if (!walkAt(fl, u, v, Y) && !(fl.get(key(u, v)) || []).includes(Y)) put(x, Y, z, po);
    }
    // under the exit ramp and the landing stage: posts at its sides
    for (let i = 0; i < p.ex.length; i++) if ((i & 3) === 3 || i === p.ex.length - 1) for (const u of [lu - 1, lu + ST_LAND]) { const x = X(u), z = Zv(ST_W + i); if (!inT(x, z)) continue; for (let Y = Math.max(0, gh(x, z)); Y <= p.ex[i]; Y++) if (!walkAt(fl, u, ST_W + i, Y)) put(x, Y, z, po); }
  },
};
// is there a walkable floor of the stair at (u, v) whose headroom takes the cell y (a rail must not stand in someone's way)
function walkAt(fl, u, v, y) { const a = fl.get(u * 512 + v + 256); return !!a && a.some(f => y > f && y <= f + ST_HEAD); }
