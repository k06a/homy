// ---------- бесконечный мир: разреженные колонки чанков (16×16 в плане, 24 чанка по высоте) ----------
// Рядом с игроком — настоящие блоки 20 см (их можно менять), дальше — упрощённые тайлы из той же функции ландшафта,
// ещё дальше — туман. Участок с домом (плотный World) «вшит» в начало координат.
const TILE = 64, LOD2 = 256, LW = 160, LH = 128;
const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const _pad = new Uint16Array(18 * 18 * 18), _hs = new Int16Array(18 * 18), _mf = new Float32Array(18 * 18 * 2), _fl = new Uint8Array(18 * 18), _pl = new Int16Array(18 * 18), _rk = new Uint8Array(18 * 18);
const _lq = new QuadBuf(), _lt = new QuadBuf();

class Land {
  constructor(seed, lot, pal) {
    this.seed = seed | 0; this.sy = LSY; this.lot = lot; this.ly = LG - GY; this.inf = true;
    this.pal = [null]; this.palKey = new Map();
    this.pr = new Uint8Array(65536); this.pg = new Uint8Array(65536); this.pb = new Uint8Array(65536); this.pm = new Uint8Array(65536); this.transp = new Uint8Array(65536);
    const pr = this.pr, pg = this.pg, pb = this.pb, pm = this.pm;
    this._fill = (id, u8, b) => { u8[b + 8] = pr[id]; u8[b + 9] = pg[id]; u8[b + 10] = pb[id]; u8[b + 13] = pm[id]; u8[b + 14] = 255; };
    if (pal) for (const p of pal) this.bid(p[0], p[1]);     // палитра из сохранения — в том же порядке
    const b = (m, c) => this.bid(m, c);
    this.B = {
      stone: b(MAT.stone, '#7d7a76'), dirt: b(MAT.dirt, '#7a5a3c'), grass: b(MAT.grass, '#62b046'), fgrass: b(MAT.grass, '#4b9238'), rock: b(MAT.stone, '#8f8b85'), snow: b(MAT.plain, '#f2f5f9'),
      sand: b(MAT.sand, '#e0d0a0'), water: b(MAT.water, '#3fa9d8'), asph: b(MAT.concrete, '#4b4d52'), walk: b(MAT.tile, '#c9c4b8'), line: b(MAT.plain, '#f1eee2'), curb: b(MAT.concrete, '#8c8c88'),
      bark: b(MAT.wood, '#5a3d28'), bark2: b(MAT.wood, '#e6e2d6'), leaf: [b(MAT.leaves, '#3f8a3a'), b(MAT.leaves, '#4f9a3c'), b(MAT.leaves, '#2f6b3a'), b(MAT.leaves, '#6bb04a'), b(MAT.leaves, '#f4a6c8')],
      flower: ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088'].map(c => b(MAT.plain, c)), stem: b(MAT.leaves, '#3f8f3a'), cap: b(MAT.plain, '#d83a3a'), dot: b(MAT.plain, '#f6f1e6'),
      metal: b(MAT.metal, '#3a3a40'), glow: b(MAT.glow, '#ffe9a8'), wall: b(MAT.plain, '#e9e2d2'), roof: b(MAT.roof, '#6d4038'),
    };
    this.lotMap = new Uint16Array(lot.pal.length); for (let i = 1; i < lot.pal.length; i++) this.lotMap[i] = this.bid(lot.pal[i][0], lot.pal[i][1]);
    this.T = new Terr(this.seed, lot.sx, lot.sz);
    this.cols = new Map(); this.lastCol = null; this.dirty = new Set(); this.groups = new Map(); this.gdirty = new Set(); this.fb = new Map(); this.fdirty = new Set();
    this.insts = []; this.occ = true; this.ltDirty = true; this.lv = null; this.lod1 = new Map(); this.lod2 = new Map(); this.queue = []; this.ft = null; this.px = 0; this.py = LG; this.pz = 0;
    this.fogR = store.get('fog', 900);
    this.slots = new Map(); this.popped = new Set(); this.slru = []; this.popT = 0;   // участки соседей и магазинов вдоль улицы
    const m = lot.meta, sp = m.spawn;
    this.meta = { ox: m.ox, oz: m.oz, ly: this.ly, rooms: m.rooms, nf: m.nf, furn: 1, box: m.box || null, trees: m.trees || null, spawn: { x: sp.x, y: sp.y + this.ly, z: sp.z, yaw: sp.yaw } };
  }
  // ---- доступ к блокам ----
  col(cx, cz) {
    const l = this.lastCol; if (l && l.cx === cx && l.cz === cz) return l;
    const k = ckey(cx, cz); let c = this.cols.get(k); if (!c) { c = this.gen(cx, cz); this.cols.set(k, c); }
    return this.lastCol = c;
  }
  inb(x, y, z) { return y >= 0 && y < LSY; }
  get(x, y, z) { if (y < 0 || y >= LSY) return 0; const c = this.col(x >> 4, z >> 4).ch[y >> 4]; return typeof c === 'number' ? c : c[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; }
  arr(col, cy) { let a = col.ch[cy]; if (typeof a === 'number') { const v = a; a = col.ch[cy] = new Uint16Array(4096); if (v) a.fill(v); } return a; }
  put(x, y, z, id) { if (y < 0 || y >= LSY) return; const col = this.col(x >> 4, z >> 4); this.arr(col, y >> 4)[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] = id; }
  set(x, y, z, id) {
    if (y < 0 || y >= LSY) return false;
    const col = this.col(x >> 4, z >> 4), cy = y >> 4; this.arr(col, cy)[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] = id; col.mod |= 1 << cy; this.ltDirty = true;
    for (let cz = (z - 1) >> 4; cz <= (z + 1) >> 4; cz++) for (let cx = (x - 1) >> 4; cx <= (x + 1) >> 4; cx++) { const k = ckey(cx, cz); for (let c = (y - 1) >> 4; c <= (y + 1) >> 4; c++) if (c >= 0 && c < LNCY) this.dirty.add(k * 32 + c); }
    return true;
  }
  occAt(x, y, z) { if (y < 0 || y >= LSY) return 0; const col = this.col(x >> 4, z >> 4), o = col.occ && col.occ[y >> 4]; return o ? o[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] : 0; }
  occPut(x, y, z, v) { if (y < 0 || y >= LSY) return; const col = this.col(x >> 4, z >> 4); if (!col.occ) col.occ = new Array(LNCY).fill(null); const cy = y >> 4; (col.occ[cy] || (col.occ[cy] = new Uint16Array(4096)))[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] = v; }
  solid(x, y, z) { if (y < 0) return true; if (y >= LSY) return false; const id = this.get(x, y, z); if (id && this.transp[id] !== 2) return true; return this.occAt(x, y, z) !== 0; }
  initOcc() {}
  markAll() {}
  canPlace(it, x, y, z, r, ignore, h) {
    let ok = true; const walk = it.meta.walk;
    maskCells(it, r, (i, j, k) => { const X = x + i, Y = y + j, Z = z + k; if (Y < 0 || Y >= LSY) { ok = false; return; } const id = this.get(X, Y, Z); if (id && this.transp[id] !== 2) ok = false; else if (!walk) { const o = this.occAt(X, Y, Z); if (o && o !== ignore) ok = false; } }, h);
    return ok;
  }
  addInst(inst) {
    let idx = this.insts.indexOf(null); if (idx < 0) { idx = this.insts.length; this.insts.push(inst); } else this.insts[idx] = inst;
    if (!inst.it.meta.walk) maskCells(inst.it, inst.r, (i, j, k) => this.occPut(inst.x + i, inst.y + j, inst.z + k, idx + 1), inst.h);
    if (inst.mats.indexOf(MAT.glow) >= 0) this.ltDirty = true;
    inst.fk = this.fkey(inst); this.fdirty.add(inst.fk); return idx;
  }
  removeInst(inst) {
    const idx = this.insts.indexOf(inst); if (idx < 0) return;
    if (!inst.it.meta.walk) maskCells(inst.it, inst.r, (i, j, k) => { if (this.occAt(inst.x + i, inst.y + j, inst.z + k) === idx + 1) this.occPut(inst.x + i, inst.y + j, inst.z + k, 0); }, inst.h);
    this.insts[idx] = null; this.fdirty.add(inst.fk); if (inst.mats.indexOf(MAT.glow) >= 0) this.ltDirty = true;
  }
  fkey(inst) { return ckey(inst.x >> 5, inst.z >> 5); }
  forg(key) { return [(Math.floor(key / 65536) - 32768) * 32, (key % 65536 - 32768) * 32]; }
  raycast(ox, oy, oz, dx, dy, dz, maxT, skipInst) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 2000 && t <= maxT; i++) {
      if (y >= 0 && y < LSY) {
        const id = this.get(x, y, z); if (id && this.transp[id] !== 2) return { x, y, z, nx, ny, nz, t, id, inst: 0 };
        const o = this.occAt(x, y, z); if (o && o !== skipInst) return { x, y, z, nx, ny, nz, t, id: 0, inst: o };
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; } else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }

  // ---- город: участки вдоль улицы (дома соседей и магазины), каждый — детерминированно по номеру слота ----
  slot(i) {
    let s = this.slots.get(i); if (s) return s;
    const h = k => hash2(i, k, this.seed + 300), sd = (h(3) * 1e9) | 0;
    if (h(1) < .3) { const kind = SHOP_KINDS[Math.floor(h(2) * SHOP_KINDS.length)], x0 = i * SLOT + 28; s = { i, shop: kind, seed: sd, sx: 120, x0, box: { x0: x0 + 20, z0: 30, x1: x0 + 101, z1: 91, h: 19, rh: 1, wm: MAT.plain, wc: SHOPS[kind].wall, rm: MAT.concrete, rc: '#8d8f92' } }; }
    else {
      const P2 = { floors: 1 + Math.floor(h(4) * 2.6), beds: 1 + Math.floor(h(5) * 4), baths: 1 + Math.floor(h(6) * 2), garage: h(7) < .25 ? 1 : 0, garden: 1, pool: h(8) < .35 ? 1 : 0, trees: 1, flowers: 1, terrace: 1, fence: h(9) < .5 ? 1 : 2, roof: 'any', style: 'any', furnish: 1 };
      const plan = genPlan(P2, sd, i & 3), sx = 20 + plan.W + 1 + 20 + (plan.garage ? 18 : 0), x0 = i * SLOT + ((SLOT - sx) >> 1), flat = plan.roof === 'flat';
      s = { i, shop: null, P: P2, plan, sx, x0, box: { x0: x0 + 20, z0: 32, x1: x0 + 21 + plan.W, z1: 33 + plan.D, h: plan.F * FH, rh: flat ? 2 : 5, wm: STYLES[plan.style].mat, wc: plan.wallColor, rm: flat ? MAT.concrete : MAT.roof, rc: flat ? '#8d8f92' : plan.roofColor } };
    }
    s.w = null; s.pop = this.popped.has(i); this.slots.set(i, s); return s;
  }
  // плотный мир участка (строится при первом обращении, держим несколько последних)
  slotWorld(s) {
    if (!s.w) {
      const w = s.w = s.shop ? buildShop(s.seed, s.shop) : buildHouse(s.plan, s.P);
      if (s.shop) furnishShop(w); else furnishWorld(w, s.P);
      s.map = new Uint16Array(w.pal.length); for (let i = 1; i < w.pal.length; i++) s.map[i] = this.bid(w.pal[i][0], w.pal[i][1]);
      this.slru.push(s); if (this.slru.length > 6) { const o = this.slru.shift(); o.w = null; o.map = null; }
    }
    return s.w;
  }
  // мебель участка переезжает в мир один раз: сначала (по паре колонок за кадр) догружаем его колонки, затем ставим всё разом
  populate() {
    for (const s of this.slru) {
      if (s.pop || !s.w) continue;
      let gen = 0;
      for (let cz = 0; cz <= (s.w.sz - 1) >> 4; cz++) for (let cx = s.x0 >> 4; cx <= (s.x0 + s.sx - 1) >> 4; cx++) if (!this.cols.has(ckey(cx, cz))) { if (gen >= 2) return; this.col(cx, cz); gen++; }
      if (gen) return;
      for (const i of s.w.insts) if (i) this.addInst(makeInst(i.it, i.x + s.x0, i.y + this.ly, i.z, i.r, i.slots, i.vo, i.h));
      s.pop = true; this.popped.add(s.i); if (typeof Save !== 'undefined') Save.touch();
      return;
    }
  }

  // ---- генерация колонки ----
  gen(cx, cz) {
    const T = this.T, B = this.B, X0 = cx * 16, Z0 = cz * 16, lot = this.lot;
    const col = { cx, cz, key: ckey(cx, cz), ch: new Array(LNCY), occ: null, mod: 0, mesh: null, todo: 0, ready: false };
    let hmin = 1e9, hmax = -1e9, wet = false, pmax = 0;
    for (let k = 0; k < 18; k++) for (let i = 0; i < 18; i++) {
      const q = k * 18 + i, h = Math.floor(T.at(X0 + i - 1, Z0 + k - 1));
      _hs[q] = h; _mf[q * 2] = T.m; _mf[q * 2 + 1] = T.f; _fl[q] = T.flat > .999 ? 1 : 0; _pl[q] = T.pool; _rk[q] = T.rk;
      if (i > 0 && i < 17 && k > 0 && k < 17) { if (h < hmin) hmin = h; if (h > hmax) hmax = h; if (h < WL) wet = true; if (T.pool > pmax) pmax = T.pool; }
    }
    const top = Math.max(hmax, wet ? WL : 0, pmax); let rocky = false; for (let q = 0; q < 324; q++) if (_rk[q]) { rocky = true; break; }
    // поверхность каждой клетки колонки
    const surf = new Uint16Array(256), under = new Uint16Array(256);
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, h = _hs[q], m = _mf[q * 2], f = _mf[q * 2 + 1], x = X0 + i, z = Z0 + k;
      const sl = Math.max(Math.abs(h - _hs[q - 1]), Math.abs(h - _hs[q + 1]), Math.abs(h - _hs[q - 18]), Math.abs(h - _hs[q + 18]));
      let s = B.grass, u = B.dirt;
      if (_fl[q] && z >= ROAD.side0 && z <= ROAD.side1) {
        u = B.stone;
        if (z < ROAD.z0 || z > ROAD.z1) s = z === ROAD.z0 - 1 || z === ROAD.z1 + 1 ? B.curb : B.walk;
        else s = (z === -21 || z === -20) && ((x % 20) + 20) % 20 < 10 ? B.line : B.asph;
      } else if (_rk[q]) { s = B.rock; u = B.rock; }
      else if (h <= WL + 1) { s = B.sand; u = B.sand; }
      else if (m > .22 && (sl >= 2 || h > LG + 110)) { s = h > LG + 236 && sl < 3 ? B.snow : B.rock; u = B.stone; }
      else if (f > .45) s = hash2(x, z, 77) < .12 ? B.dirt : B.fgrass;
      surf[k * 16 + i] = s; under[k * 16 + i] = u;
    }
    for (let cy = 0; cy < LNCY; cy++) {
      const y0 = cy * 16;
      if (y0 + 16 <= hmin - 6 && !rocky) { col.ch[cy] = B.stone; continue; }
      if (y0 >= top) { col.ch[cy] = 0; continue; }
      const a = col.ch[cy] = new Uint16Array(4096);
      for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
        const q = (k + 1) * 18 + i + 1, h = _hs[q], wl = _pl[q] || WL, s = surf[k * 16 + i], u = under[k * 16 + i], o = k << 4 | i;
        const deep = u === B.rock ? B.rock : B.stone;
        for (let ly = 0; ly < 16; ly++) { const y = y0 + ly; a[ly << 8 | o] = y < h - 6 ? deep : y < h - 1 ? u : y < h ? s : y < wl ? B.water : 0; }
      }
    }
    // запись в пределах колонки (soft — только в пустоту)
    const put = (x, y, z, id, soft) => {
      const lx = x - X0, lz = z - Z0; if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= LSY) return;
      const a = this.arr(col, y >> 4), q = (y & 15) << 8 | lz << 4 | lx; if (soft && a[q]) return; a[q] = id;
    };
    const X1 = X0 + 15, Z1 = Z0 + 15;
    // --- участок с домом ---
    if (X1 >= 0 && X0 < lot.sx && Z1 >= 0 && Z0 < lot.sz) {
      const lb = lot.blk, lm = this.lotMap, ly0 = this.ly;
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lot.sz - 1); z++) for (let x = Math.max(X0, 0); x <= Math.min(X1, lot.sx - 1); x++)
        for (let y = 0; y < lot.sy; y++) put(x, y + ly0, z, lm[lb[(y * lot.sz + z) * lot.sx + x]]);
    }
    // --- соседний участок или магазин ---
    if (Z1 >= 0 && Z0 < SLOT && T.built(Math.floor(X0 / SLOT))) {
      const sl = this.slot(Math.floor(X0 / SLOT)), lw = this.slotWorld(sl), lb = lw.blk, lm = sl.map, ly0 = this.ly, ax = sl.x0;
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lw.sz - 1); z++) for (let x = Math.max(X0, ax); x <= Math.min(X1, ax + lw.sx - 1); x++)
        for (let y = 0; y < lw.sy; y++) put(x, y + ly0, z, lm[lb[(y * lw.sz + z) * lw.sx + x - ax]]);
    }
    // --- улица: фонари через каждые 64 клетки ---
    if (Z0 <= ROAD.side0 + 3 && Z1 >= ROAD.side0 + 3) for (let x = Math.ceil((X0 - 36) / 64) * 64 + 32; x <= X1 + 4; x += 64) {
      const z = ROAD.side0 + 3; if (!(T.flatAt(x, z) > .999)) continue;
      for (let y = LG; y < LG + 24; y++) put(x, y, z, B.metal);
      for (let k = 1; k <= 4; k++) put(x, LG + 23, z + k, B.metal);
      put(x, LG + 22, z + 4, B.glow); put(x, LG + 22, z + 3, B.glow);
    }
    // --- огромные деревья: ствол + кроны из «макроблоков» 4×4×4 (80 см), чтобы листва была крупной и лёгкой для отрисовки ---
    for (const t of T.giants(X0, Z0, X1, Z1, [])) {
      const bark = t.kind ? B.bark2 : B.bark, lf = B.leaf[t.kind ? 3 : (t.seed >>> 3) % 3], th = Math.floor(t.H * .8);
      for (let z = Math.max(Z0, Math.floor(t.z - t.r - 3)); z <= Math.min(Z1, Math.ceil(t.z + t.r + 3)); z++) for (let x = Math.max(X0, Math.floor(t.x - t.r - 3)); x <= Math.min(X1, Math.ceil(t.x + t.r + 3)); x++) {
        const d = Math.hypot(x + .5 - t.x, z + .5 - t.z);
        for (let y = t.y - 3; y < t.y + th; y++) { const k = (y - t.y) / th, r = t.r * (1 - k * .55) + (k < .08 ? (0.08 - k) * 30 : 0); if (d <= r) put(x, y, z, bark); }
      }
      for (const c of T.clumps(t)) {
        const rx = c[3], ry = c[4];
        for (let my = Math.floor((c[1] - ry) / 4); my <= Math.floor((c[1] + ry) / 4); my++) for (let mz = Math.max(Z0 >> 2, Math.floor((c[2] - rx) / 4)); mz <= Math.min(Z1 >> 2, Math.floor((c[2] + rx) / 4)); mz++) for (let mx = Math.max(X0 >> 2, Math.floor((c[0] - rx) / 4)); mx <= Math.min(X1 >> 2, Math.floor((c[0] + rx) / 4)); mx++) {
          const ex = (mx * 4 + 2 - c[0]) / rx, ey = (my * 4 + 2 - c[1]) / ry, ez = (mz * 4 + 2 - c[2]) / rx;
          if (ex * ex + ey * ey + ez * ez > 1 - hash2(mx * 7 + my, mz, t.seed) * .22) continue;
          for (let y = my * 4; y < my * 4 + 4; y++) for (let z = mz * 4; z < mz * 4 + 4; z++) for (let x = mx * 4; x < mx * 4 + 4; x++) put(x, y, z, lf, true);
        }
      }
    }
    // --- обычные деревья ---
    for (const t of T.smalls(X0, Z0, X1, Z1, [])) {
      const R = RNG(t.seed), pine = t.k === 4, lf = B.leaf[t.k === 3 ? 4 : pine ? 2 : t.k % 2], bark = t.k === 2 ? B.bark2 : B.bark, tw = t.H > 24 ? 2 : 1;
      for (let y = t.y; y < t.y + t.H * (pine ? .9 : .65); y++) for (let i = 0; i < tw; i++) for (let k = 0; k < tw; k++) put(t.x + i, y, t.z + k, bark);
      const rx = Math.max(4, t.H * (pine ? .22 : .32)), ry = pine ? t.H * .42 : rx * .8, cy = t.y + t.H * (pine ? .55 : .72);
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.max(Z0, Math.floor(t.z - rx)); z <= Math.min(Z1, Math.ceil(t.z + rx)); z++) for (let x = Math.max(X0, Math.floor(t.x - rx)); x <= Math.min(X1, Math.ceil(t.x + rx)); x++) {
        const k = (y - cy) / ry, rr = pine ? rx * (1 - (k + 1) / 2) + ((y & 3) < 2 ? 1 : 0) : rx, ex = (x + .5 - t.x) / rr, ez = (z + .5 - t.z) / rr;
        if ((pine ? ex * ex + ez * ez : ex * ex + k * k + ez * ez) < 1 - hash2(x + y * 31, z, t.seed) * .3) put(x, y, z, lf, true);
      }
    }
    // --- мелочи: цветы, кусты, грибы, валуны ---
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, h = _hs[q], x = X0 + i, z = Z0 + k, s = surf[k * 16 + i], r = hash2(x, z, this.seed + 201);
      if (_fl[q] || h < WL + 2) continue;
      if (s === B.grass) { if (r < .012) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.flower[Math.floor(hash2(x, z, 5) * 6)], true); } else if (r < .02) put(x, h, z, B.stem, true); }
      else if (s === B.fgrass) { if (r < .004) { put(x, h, z, B.dot, true); put(x, h + 1, z, B.dot, true); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(x + a, h + 2, z + b, (a + b) & 1 ? B.cap : B.dot, true); put(x, h + 3, z, B.cap, true); } else if (r < .012) put(x, h, z, B.stem, true); }
      else if (s === B.rock && r < .0018) { const rr = 2 + Math.floor(hash2(x, z, 9) * 4); for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) for (let c = -1; c <= rr; c++) if (a * a + b * b + c * c * 1.6 <= rr * rr) put(x + a, h + c, z + b, B.stone, true); }
    }
    // --- водопад: русло наверху и падающая вода перед уступом ---
    const wf = T.fallNear(X0 + 8, Z0 + 8);
    if (wf && X1 >= wf.x - 5 && X0 <= wf.x + 5) {
      for (let x = Math.max(X0, wf.x - 4); x <= Math.min(X1, wf.x + 4); x++) {
        for (let z = Math.max(Z0, wf.z); z <= Math.min(Z1, wf.z + 55); z++) for (let y = wf.top - 3; y < wf.top; y++) put(x, y, z, B.water, true);
        for (let z = Math.max(Z0, wf.z - 2); z <= Math.min(Z1, wf.z - 1); z++) for (let y = wf.base - 2; y < wf.top; y++) put(x, y, z, B.water, true);
      }
    }
    // однородные чанки храним одним числом
    for (let cy = 0; cy < LNCY; cy++) { const a = col.ch[cy]; if (typeof a === 'number') continue; const v = a[0]; let u = true; for (let i = 1; i < 4096; i++) if (a[i] !== v) { u = false; break; } if (u) col.ch[cy] = v; }
    return col;
  }

  // ---- меши ----
  meshChunk(col, cy) {
    if (col.todo > 0 && --col.todo === 0) col.ready = true;
    if (!col.mesh) col.mesh = new Array(LNCY).fill(null);
    const cx = col.cx, cz = col.cz, c = col.ch[cy], tr = this.transp;
    this.gdirty.add(ckey(cx >> 1, cz >> 1));
    col.mesh[cy] = null;
    if (c === 0) return;
    if (typeof c === 'number' && !tr[c]) { // сплошной чанк в окружении сплошных — граней нет
      const s = v => typeof v === 'number' && v !== 0 && !tr[v];
      if ((cy === 0 || s(col.ch[cy - 1])) && cy < LNCY - 1 && s(col.ch[cy + 1]) && s(this.col(cx - 1, cz).ch[cy]) && s(this.col(cx + 1, cz).ch[cy]) && s(this.col(cx, cz - 1).ch[cy]) && s(this.col(cx, cz + 1).ch[cy])) return;
    }
    // копия чанка с каймой в 1 клетку из соседей → обычный жадный мешер
    const P = _pad, y0 = cy * 16, bed = this.B.stone;
    for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
      const nc = this.col(cx + ox, cz + oz), px0 = ox < 0 ? 0 : ox > 0 ? 17 : 1, px1 = ox < 0 ? 0 : ox > 0 ? 17 : 16, pz0 = oz < 0 ? 0 : oz > 0 ? 17 : 1, pz1 = oz < 0 ? 0 : oz > 0 ? 17 : 16;
      for (let py = 0; py < 18; py++) {
        const wy = y0 - 1 + py, src = wy < 0 ? bed : wy >= LSY ? 0 : nc.ch[wy >> 4], ly = (wy & 15) << 8;
        if (typeof src === 'number') { for (let pz = pz0; pz <= pz1; pz++) for (let px = px0; px <= px1; px++) P[(py * 18 + pz) * 18 + px] = src; }
        else for (let pz = pz0; pz <= pz1; pz++) { const lz = ((pz + 15) & 15) << 4; for (let px = px0; px <= px1; px++) P[(py * 18 + pz) * 18 + px] = src[ly | lz | ((px + 15) & 15)]; }
      }
    }
    _qo.n = 0; _qt.n = 0;
    greedyQuads(P, 18, 18, 18, 1, 1, 1, 17, 17, 17, tr, _qo, _qt);
    if (!_qo.n && !_qt.n) return;
    const ax = (cx & 1) * 16 - 1, ay = y0 - 1, az = (cz & 1) * 16 - 1;
    for (const q of [_qo, _qt]) for (let i = 0; i < q.n; i++) { q.a[i * 8] += ax; q.a[i * 8 + 1] += ay; q.a[i * 8 + 2] += az; }
    const bo = new ArrayBuffer(_qo.n * 64), bt = new ArrayBuffer(_qt.n * 64);
    quadsToVerts(_qo, 4, this._fill, new Int16Array(bo), new Uint8Array(bo), 0); quadsToVerts(_qt, 4, this._fill, new Int16Array(bt), new Uint8Array(bt), 0);
    col.mesh[cy] = { vo: new Uint8Array(bo), vt: new Uint8Array(bt), no: _qo.n, nt: _qt.n };
  }
  buildGroup(gk) {
    const gx = Math.floor(gk / 65536) - 32768, gz = gk % 65536 - 32768, list = []; let no = 0, nt = 0, y0 = 1e9, y1 = -1;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
      const col = this.cols.get(ckey(gx * 2 + i, gz * 2 + k)); if (!col || !col.mesh) continue;
      for (let cy = 0; cy < LNCY; cy++) { const m = col.mesh[cy]; if (!m) continue; list.push(m); no += m.no; nt += m.nt; if (cy * 16 < y0) y0 = cy * 16; if (cy * 16 + 16 > y1) y1 = cy * 16 + 16; }
    }
    let g = this.groups.get(gk);
    if (!no && !nt) { if (g) { g.mesh.free(); this.groups.delete(gk); } return; }
    const buf = new Uint8Array((no + nt) * 64); let o = 0;
    for (const m of list) { buf.set(m.vo, o); o += m.vo.length; }
    for (const m of list) { buf.set(m.vt, o); o += m.vt.length; }
    if (!g) { g = { mesh: new Mesh(), no: 0, nt: 0, x0: gx * 32, z0: gz * 32, x1: gx * 32 + 32, z1: gz * 32 + 32, y0: 0, y1: 0, M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, gx * 32, 0, gz * 32, 1]) }; this.groups.set(gk, g); }
    g.mesh.upload(buf, no + nt); g.no = no; g.nt = nt; g.y0 = y0; g.y1 = y1;
  }
  remesh(ms) {
    if (!this.dirty.size && !this.gdirty.size) return true;
    const t = now(); let over = false;
    while (this.dirty.size && !over) {
      const first = this.dirty.values().next().value, ck = Math.floor(first / 32), gx = (Math.floor(ck / 65536) - 32768) >> 1, gz = (ck % 65536 - 32768) >> 1;
      for (let k = 0; k < 2 && !over; k++) for (let i = 0; i < 2 && !over; i++) {
        const key = ckey(gx * 2 + i, gz * 2 + k), col = this.cols.get(key);
        for (let cy = 0; cy < LNCY; cy++) if (this.dirty.delete(key * 32 + cy)) { if (col) this.meshChunk(col, cy); if (now() - t > ms) { over = true; break; } }
      }
    }
    for (const gk of this.gdirty) this.buildGroup(gk);
    this.gdirty.clear();
    return !this.dirty.size;
  }

  // ---- дальние упрощённые тайлы: высоты и «коробки» прямо из функции ландшафта ----
  buildLod(tx, tz, size, step, quant) {
    const T = this.T, B = this.B, n = size / step, X0 = tx * size, Z0 = tz * size, N = n + 2, hs = new Int16Array(N * N), sf = new Uint16Array(N * N), big = step > 4;
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const x = X0 + (i - 1) * step + step / 2, z = Z0 + (k - 1) * step + step / 2, h = T.at(x, z), hq = Math.floor(h / quant) * quant;
      let s = B.grass;
      if (T.flat > .999 && z >= ROAD.side0 && z <= ROAD.side1) s = z >= ROAD.z0 && z <= ROAD.z1 ? B.asph : B.walk;
      else if (T.rk) s = B.rock; else if (h <= WL + 1) s = B.sand; else if (T.m > .22 && h > LG + 60) s = h > LG + 236 ? B.snow : B.rock; else if (T.f > .45) s = B.fgrass;
      hs[k * N + i] = T.pool ? Math.min(hq, T.pool - 4) : hq; sf[k * N + i] = s;
    }
    _lq.n = 0; _lt.n = 0;
    const side = id => id === B.grass || id === B.fgrass ? B.dirt : id;
    for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
      const q = k * N + i, h = hs[q], id = sf[q], x = (i - 1) * step, z = (k - 1) * step, sd = side(id);
      _lq.push(x, h - 1, z, 2, step, step, id, 255);
      const lim = quant * 5;   // пологие ступени красим цветом поверхности (как вблизи), обрывы — землёй/камнем
      let d = hs[q + 1]; if (d < h) _lq.push(x + step - 1, d, z, 0, h - d, step, h - d > lim ? sd : id, 255);
      d = hs[q - 1]; if (d < h) _lq.push(x, d, z, 1, h - d, step, h - d > lim ? sd : id, 255);
      d = hs[q + N]; if (d < h) _lq.push(x, d, z + step - 1, 4, step, h - d, h - d > lim ? sd : id, 255);
      d = hs[q - N]; if (d < h) _lq.push(x, d, z, 5, step, h - d, h - d > lim ? sd : id, 255);
      if (h < WL) _lt.push(x, WL - 1, z, 2, step, step, B.water, 255);
    }
    // коробка [x0,x1)×[y0,y1)×[z0,z1) в координатах тайла, обрезанная по его границам
    const box = (qb, x0, y0, z0, x1, y1, z1, id) => {
      x0 = Math.max(0, Math.round(x0)); z0 = Math.max(0, Math.round(z0)); x1 = Math.min(size, Math.round(x1)); z1 = Math.min(size, Math.round(z1)); y0 = Math.round(y0); y1 = Math.min(LSY, Math.round(y1));
      if (x1 <= x0 || z1 <= z0 || y1 <= y0) return;
      qb.push(x0, y1 - 1, z0, 2, z1 - z0, x1 - x0, id, 255);
      qb.push(x1 - 1, y0, z0, 0, y1 - y0, z1 - z0, id, 255); qb.push(x0, y0, z0, 1, y1 - y0, z1 - z0, id, 255);
      qb.push(x0, y0, z1 - 1, 4, x1 - x0, y1 - y0, id, 255); qb.push(x0, y0, z0, 5, x1 - x0, y1 - y0, id, 255);
    };
    for (const t of T.giants(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      const x = t.x - X0, z = t.z - Z0, lf = B.leaf[t.kind ? 3 : (t.seed >>> 3) % 3];
      if (x >= 0 && x < size && z >= 0 && z < size) box(_lq, x - t.r * .8, t.y, z - t.r * .8, x + t.r * .8, t.y + t.H * .8, z + t.r * .8, t.kind ? B.bark2 : B.bark);
      if (big) { const r = t.H * .3; box(_lq, x - r, t.y + t.H * .55, z - r, x + r, t.y + t.H * 1.02, z + r, lf); }
      else for (const c of T.clumps(t)) box(_lq, c[0] - X0 - c[3] * .72, c[1] - c[4] * .72, c[2] - Z0 - c[3] * .72, c[0] - X0 + c[3] * .72, c[1] + c[4] * .72, c[2] - Z0 + c[3] * .72, lf);
    }
    if (!big) for (const t of T.smalls(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) { const x = t.x - X0, z = t.z - Z0, r = Math.max(3, t.H * .26); box(_lq, x - r, t.y + t.H * .4, z - r, x + r, t.y + t.H, z + r, B.leaf[t.k === 3 ? 4 : t.k === 4 ? 2 : t.k % 2]); }
    const wf = T.fallNear(X0 + size / 2, Z0 + size / 2) || (big ? T.fallNear(X0, Z0) || T.fallNear(X0 + size, Z0 + size) : null);
    if (wf) box(_lt, wf.x - 4 - X0, wf.base - 2, wf.z - 2 - Z0, wf.x + 5 - X0, wf.top, wf.z - Z0, B.water);
    const hbox = hb => { box(_lq, hb.x0 - X0, LG, hb.z0 - Z0, hb.x1 - X0, LG + hb.h, hb.z1 - Z0, this.bid(hb.wm, hb.wc)); box(_lq, hb.x0 - 2 - X0, LG + hb.h, hb.z0 - 2 - Z0, hb.x1 + 2 - X0, LG + hb.h + hb.rh, hb.z1 + 2 - Z0, this.bid(hb.rm, hb.rc)); };
    if (Z0 < SLOT && Z0 + size > 0) for (let i = Math.floor(X0 / SLOT); i <= Math.floor((X0 + size - 1) / SLOT); i++) if (T.built(i)) hbox(this.slot(i).box);   // соседские дома и магазины
    const hb = this.meta.box; // дом виден и издалека
    if (0) { box(_lq, hb.x0 - X0, LG, hb.z0 - Z0, hb.x1 - X0, LG + hb.h, hb.z1 - Z0, this.bid(hb.wm, hb.wc)); box(_lq, hb.x0 - 2 - X0, LG + hb.h, hb.z0 - 2 - Z0, hb.x1 + 2 - X0, LG + hb.h + hb.rh, hb.z1 + 2 - Z0, this.bid(hb.rm, hb.rc)); }
    if (hb) hbox(hb);
    if (this.meta.trees) for (const t of this.meta.trees) { const x = t[0] - X0, z = t[1] - Z0, r = t[3] * .78; box(_lq, x - 2, LG, z - 2, x + 2, LG + t[2] * .6, z + 2, B.bark); box(_lq, x - r, LG + t[2] * .42, z - r, x + r, LG + t[2], z + r, this.bid(MAT.leaves, t[4])); }
    const no = _lq.n, nt = _lt.n, buf = new ArrayBuffer((no + nt) * 64), i16 = new Int16Array(buf), u8 = new Uint8Array(buf);
    quadsToVerts(_lq, 4, this._fill, i16, u8, 0); quadsToVerts(_lt, 4, this._fill, i16, u8, no * 4);
    let y0 = 1e9, y1 = -1; for (let i = 0; i < N * N; i++) { if (hs[i] < y0) y0 = hs[i]; if (hs[i] > y1) y1 = hs[i]; }
    const mesh = new Mesh(); mesh.upload(buf, no + nt);
    return { mesh, no, nt, x0: X0, z0: Z0, x1: X0 + size, z1: Z0 + size, y0: Math.min(y0, WL) - 2, y1: LSY, M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, X0, 0, Z0, 1]) };
  }

  // ---- подгрузка вокруг игрока ----
  fineReady(tx, tz) { for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const c = this.cols.get(ckey(tx * 4 + i, tz * 4 + k)); if (!c || !c.ready) return false; } return true; }
  update(px, py, pz, ms) {
    this.px = px; this.py = py; this.pz = pz;
    const t0 = now(), tx = Math.floor(px / TILE), tz = Math.floor(pz / TILE);
    if (!this.ft || this.ft[0] !== tx || this.ft[1] !== tz) {
      this.ft = [tx, tz]; const want = [];
      for (let cz = (tz - 1) * 4; cz < (tz + 2) * 4; cz++) for (let cx = (tx - 1) * 4; cx < (tx + 2) * 4; cx++) { const c = this.cols.get(ckey(cx, cz)); if (!c || (!c.ready && !c.todo)) want.push([cx, cz, Math.hypot(cx * 16 + 8 - px, cz * 16 + 8 - pz)]); }
      want.sort((a, b) => a[2] - b[2]); this.queue = want;
      // выгрузка далёких колонок и групп (с запасом, чтобы не дёргалось на границе тайлов)
      for (const [k, c] of this.cols) if (Math.abs((c.cx >> 2) - tx) > 2 || Math.abs((c.cz >> 2) - tz) > 2) {
        if (c.mesh) { c.mesh = null; c.ready = false; c.todo = 0; this.gdirty.add(ckey(c.cx >> 1, c.cz >> 1)); for (let cy = 0; cy < LNCY; cy++) this.dirty.delete(k * 32 + cy); }
        if (!c.mod && !c.occ) this.cols.delete(k);
      }
      this.lastCol = null;
      const L2x = Math.floor(px / LOD2), L2z = Math.floor(pz / LOD2);
      for (const [k, l] of this.lod1) if (Math.abs(Math.floor(l.x0 / LOD2) - L2x) > 1 || Math.abs(Math.floor(l.z0 / LOD2) - L2z) > 1) { l.mesh.free(); this.lod1.delete(k); }
    }
    // сначала генерируем и ставим в очередь ближайшие колонки
    while (this.queue.length && now() - t0 < ms && this.dirty.size < 400) {
      const q = this.queue.shift(), col = this.col(q[0], q[1]);
      if (col.ready || col.todo) continue;
      col.todo = LNCY; for (let cy = 0; cy < LNCY; cy++) this.dirty.add(col.key * 32 + cy);
    }
    const done = this.remesh(Math.max(2, ms - (now() - t0)));
    // дальние тайлы — когда рядом всё готово (или по одному за кадр)
    if (now() - t0 < ms + 2) this.lodStep(px, pz, done && !this.queue.length ? 3 : 1);
    if (done) this.populate();
    return done && !this.queue.length;
  }
  lodStep(px, pz, max) {
    const R = this.fogR, L2x = Math.floor(px / LOD2), L2z = Math.floor(pz / LOD2), n2 = Math.ceil(R / LOD2) + 1;
    let best = null, bd = 1e9, kind = 0;
    for (let k = -1; k <= 1; k++) for (let i = -1; i <= 1; i++) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
      const tx = (L2x + i) * 4 + a, tz = (L2z + k) * 4 + b, d = Math.hypot(tx * TILE + 32 - px, tz * TILE + 32 - pz);
      if (d < bd && d < R + 96 && !this.lod1.has(ckey(tx, tz))) { best = [tx, tz]; bd = d; kind = 1; }
    }
    if (!best || bd > 200) for (let k = -n2; k <= n2; k++) for (let i = -n2; i <= n2; i++) {
      const tx = L2x + i, tz = L2z + k, d = Math.hypot(tx * LOD2 + 128 - px, tz * LOD2 + 128 - pz);
      if (d < R + 200 && d < bd * (kind === 1 ? .5 : 1) && !this.lod2.has(ckey(tx, tz))) { best = [tx, tz]; bd = d; kind = 2; }
    }
    if (best) { if (kind === 1) this.lod1.set(ckey(best[0], best[1]), this.buildLod(best[0], best[1], TILE, 4, 2)); else this.lod2.set(ckey(best[0], best[1]), this.buildLod(best[0], best[1], LOD2, 16, 8)); if (max > 1) this.lodStep(px, pz, max - 1); }
    else for (const [k, l] of this.lod2) if (Math.hypot(l.x0 + 128 - px, l.z0 + 128 - pz) > R + 600) { l.mesh.free(); this.lod2.delete(k); }
  }
  // тайл второго уровня заменяется шестнадцатью тайлами первого, когда все они построены
  refined(l) { const tx = l.x0 / TILE, tz = l.z0 / TILE; for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) if (!this.lod1.has(ckey(tx + i, tz + k))) return false; return true; }
  drawPass(cam, pass) {
    const u = PM.u, R = this.fogR + 40, px = this.px, pz = this.pz;
    for (const g of this.groups.values()) { const n = pass ? g.nt : g.no; if (n && cam.boxVisible(g.x0, g.y0, g.z0, g.x1, g.y1, g.z1)) { gl.uniformMatrix4fv(u.uModel, false, g.M); g.mesh.draw(pass ? g.no : 0, n); } }
    const far = l => { const dx = Math.max(l.x0 - px, 0, px - l.x1), dz = Math.max(l.z0 - pz, 0, pz - l.z1); return dx * dx + dz * dz > R * R; };
    for (const l of this.lod1.values()) {
      const n = pass ? l.nt : l.no; if (!n || far(l) || !cam.boxVisible(l.x0, l.y0, l.z0, l.x1, l.y1, l.z1)) continue;
      const p2 = this.lod2.get(ckey(Math.floor(l.x0 / LOD2), Math.floor(l.z0 / LOD2)));
      if ((p2 && !this.refined(p2)) || this.fineReady(l.x0 / TILE, l.z0 / TILE)) continue;
      gl.uniformMatrix4fv(u.uModel, false, l.M); l.mesh.draw(pass ? l.no : 0, n);
    }
    for (const l of this.lod2.values()) { const n = pass ? l.nt : l.no; if (n && !far(l) && cam.boxVisible(l.x0, l.y0, l.z0, l.x1, l.y1, l.z1) && !this.refined(l)) { gl.uniformMatrix4fv(u.uModel, false, l.M); l.mesh.draw(pass ? l.no : 0, n); } }
    gl.uniformMatrix4fv(u.uModel, false, M_BLOCK);
  }
  drawOpaque(cam) { this.drawPass(cam, 0); }
  drawTransp(cam) { this.drawPass(cam, 1); }

  // ---- свет: плотное окно вокруг игрока ----
  lightTick(ms) {
    if (!this.lv) { this.lv = new LightVol(LW, LH, LW); this.lv.blk = new Uint16Array(LW * LH * LW); }
    const lv = this.lv;
    if (!lv.job) {
      const ox = ((Math.floor(this.px) - LW / 2) >> 4) << 4, oz = ((Math.floor(this.pz) - LW / 2) >> 4) << 4, oy = clamp(((Math.floor(this.py) - 44) >> 4) << 4, 0, LSY - LH);
      const moved = !lv.tex || Math.abs(ox - lv.ox) >= 32 || Math.abs(oz - lv.oz) >= 32 || Math.abs(oy - lv.oy) >= 32;
      if (!this.ltDirty && !moved) return true;
      if (moved) { lv.ox = ox; lv.oy = oy; lv.oz = oz; }
      this.ltDirty = false;
      // копируем блоки окна в плотный массив
      const D = lv.blk, X = lv.ox, Y = lv.oy, Z = lv.oz;
      for (let cz = Z >> 4; cz < (Z + LW) >> 4; cz++) for (let cx = X >> 4; cx < (X + LW) >> 4; cx++) {
        const col = this.col(cx, cz), bx = cx * 16 - X, bz = cz * 16 - Z;
        for (let cy = Y >> 4; cy < (Y + LH) >> 4; cy++) {
          const src = col.ch[cy], by = cy * 16 - Y;
          for (let ly = 0; ly < 16; ly++) for (let lz = 0; lz < 16; lz++) { const o = ((by + ly) * LW + bz + lz) * LW + bx; if (typeof src === 'number') D.fill(src, o, o + 16); else D.set(src.subarray(ly << 8 | lz << 4, (ly << 8 | lz << 4) + 16), o); }
        }
      }
      lv.begin(this);
    }
    return lv.tick(ms, this);
  }
  free() {
    for (const g of this.groups.values()) g.mesh.free(); for (const l of this.lod1.values()) l.mesh.free(); for (const l of this.lod2.values()) l.mesh.free(); for (const b of this.fb.values()) b.mesh.free();
    this.groups.clear(); this.lod1.clear(); this.lod2.clear(); this.fb.clear(); this.cols.clear(); if (this.lv) { this.lv.free(); this.lv = null; }
  }
}
Land.prototype.bid = World.prototype.bid;
