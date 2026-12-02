// ---------- work vehicles that change the land: the plough, the mower, the snowplough's blade and the dump truck ----------
// One mechanism for every tool that works the ground (Anton: deterministic, the same for every player, and the world grows it back):
//  - what a tool does to the ground for a while is a record of the grass store (79_grass.js): a cell, the world time (Life.T) and a kind in
//    the bits of its c (TILL_K). The record writes its picture into the column data (never Land.set: not an edit, not saved, not sent) and
//    the world clock alone takes it back, so every device shows the same furrows, stubble and banks at the same minute, a guest gets them
//    with the world (Ent 'grass') and the cells of the player's own vehicle go to the others as the tyre tracks do (Net 'gt');
//      plough (TILL_K.plow): the slice is turned over, ridge and groove across the plough (TILL_V marks a groove: its top cell goes and the
//        earth under it shows), the plants are gone; after TILL.plow hours the field is level again and the plants come back a cell at a time;
//      mower (TILL_K.mow): the plants are cut down to TILL.stub cells and grow back a cell per TILL.mow hours;
//      snowplough (TILL_K.snow): the snow on the ground or on the road is pushed off (the cell under it shows) and comes back after TILL.snow
//        hours (new snow falls); the snow it pushed lies beside the blade as a bank (TILL_V, its height in the low bits of c) that melts a
//        cell per TILL.melt hours;
//  - what stays for good is an edit like any other (Land.set, one undo step, saved, sent to the other players): the earth a dump truck
//    takes in (from a pit behind it, as if an excavator loaded it) and pours out as a heap that keeps the angle of repose of loose earth
//    (one cell up per cell across), so a few loads make a ramp to jump from.
// The tool of the vehicle is c.tl = { on: lowered / tipped, k: how far (eased, 0 … 1), ld: cells of earth in the body, id: of what }; the
// model shows it through numbers of its instance (inst.tu: the implement up, inst.tb: the body tipped, inst.ld: loaded; see the 'open'
// parts of build/items/96_work.mjs). Only the player works the tools for now (the driver's button, T); another player's tool is drawn from
// the pose they send (Net, a[7] bits 15 and 16).
const TILL = {
  plow: 20,      // world hours a ploughed strip stays turned earth before it settles and the plants take it back (then a cell per TILL.mow)
  mow: 1.5,      // world hours per cell of regrowth of a mown or ploughed strip
  stub: 1,       // plant cells the mower leaves standing
  snow: 6,       // world hours until fresh snow covers a cleared cell again
  melt: 4,       // world hours per cell a bank of snow melts down
  bank: 2,       // cells high: the bank next to the blade (the one further out is a cell lower)
  share: .25,    // of the cells under the blade that must have had snow for a bank to form
  cap: 360,      // cells of earth a dump truck carries (2.9 m³ of 0.2 m cells)
  dig: 3,        // cells deep at most it takes from the ground when it loads itself
  rate: 70,      // cells a second that pour out of a tipped body
  slump: 24,     // cells a frame a heap sheds down its slope (79_till.js settle)
  lift: 1.2,     // seconds to lower or raise an implement, twice that to tip the body
  again: .02,    // world hours: the same cell worked again sooner by the same tool is not written again
};
const TILL_K = { plow: 64, mow: 128, snow: 192 }, TILL_KM = 192, TILL_V = 256;
// the tool of each work vehicle: k — what it does, at — where on it (the model's own numbers: TRACTOR_TOOL, TRUCK in build/items/96_work.mjs)
const TILL_TOOL = {
  tractor_plow: { k: 'plow', e: '〰️', n: [tr('〰️ Плуг опущен: паши', '〰️ Plough down: plough away'), tr('〰️ Плуг поднят', '〰️ Plough up')] },
  tractor_mower: { k: 'mow', e: '✂️', n: [tr('✂️ Косилка опущена: коси', '✂️ Mower down: mow away'), tr('✂️ Косилка поднята', '✂️ Mower up')] },
  truck_plow: { k: 'snow', e: '❄️', n: [tr('❄️ Отвал опущен: чисти снег', '❄️ Blade down: clear the snow'), tr('❄️ Отвал поднят', '❄️ Blade up')] },
  truck_dump: { k: 'dump', e: '⛰️' },
};
const Till = {
  cmd: null, ids: null, L: null,
  reset() { this.ids = null; this.L = null; },
  has(c) { return !!(c && TILL_TOOL[c.id]); },
  st(c) { return c.tl || (c.tl = { on: 0, k: 0, ld: 0, id: 0, f: 0 }); },
  // the ids this land draws with: turned earth (a ridge, the bottom of a groove)
  pal(L) {
    if (this.L !== L || !this.ids) { this.L = L; const b = (m, c) => L.bid(m, c); this.ids = { ridge: b(MAT.dirt, '#6a4b31'), groove: b(MAT.dirt, '#4e3724') }; }
    return this.ids;
  },
  // ---- the driver's button ----
  btn(c) {
    const T = TILL_TOOL[c.id], s = this.st(c);
    if (T.k === 'dump') return `<button class="btn big low${s.on ? ' on' : ''}" data-act="till" data-k="T">${s.ld ? '⛰️' : '🪣'}</button>`;
    return `<button class="btn big low${s.on ? ' on' : ''}" data-act="till" data-k="T">${T.e}</button>`;
  },
  toggle() {
    const u = Walk.ride, c = u && u.car; if (!c || !this.has(c) || Walk.seat !== 0) return;
    const T = TILL_TOOL[c.id], s = this.st(c);
    if (T.k === 'dump') {
      if (s.on) s.on = 0;   // the body comes down
      else if (s.ld) { s.on = 1; s.cmd = null; toast(tr('⛰️ Высыпаю грунт', '⛰️ Tipping the earth out')); }
      else this.load(c);
    } else { s.on = s.on ? 0 : 1; toast(T.n[s.on ? 0 : 1], 1600); }
    Walk.refreshActs(); Save.touch();
  },
  // ---- every frame ----
  tick(dt, w) {
    const L = w && w.cols ? w : null; if (!L) return;
    const T = Life.T, p = Walk.p, mine = Walk.ride && Walk.ride.car, t = now();
    for (const c of Town.cars) {
      const D = TILL_TOOL[c.id]; if (!D) continue;
      const s = this.st(c), sp = D.k === 'dump' ? TILL.lift * 2 : TILL.lift;
      if (c.mode === 'farm') s.on = c.fon ? 1 : 0;   // a machine of the farming year (79_farm.js): the implement down while it works a field, whose look follows the clock
      s.k = s.on ? Math.min(1, s.k + dt / sp) : Math.max(0, s.k - dt / sp);
      if (D.k === 'dump') { c.inst.tb = s.k; c.inst.ld = s.ld > 0 ? 1 : 0; } else c.inst.tu = 1 - s.k;
      if (c.mode === 'farm') continue;
      if (c !== mine && c.heldT > t) continue;   // another player drives it: their cells come over the net
      if (D.k === 'dump') { if (c === mine) this.pour(L, c, s, dt); continue; }
      if (s.k < .9 || Math.abs(c.v || 0) < .2 || (c.jy || 0) > .4 || Math.abs(c.x - p.x) + Math.abs(c.z - p.z) > GRASS.far) { c._tl = null; continue; }
      this.work(L, c, D.k, T, c === mine ? 1 : 0);
    }
    for (const pl of Net.players.values()) { const U = pl.vn ? pl.vu : null, c = U && U[0]; if (!c || !c.tl || !TILL_TOOL[c.id]) continue; const s = c.tl; s.k = s.on ? Math.min(1, s.k + dt / TILL.lift) : Math.max(0, s.k - dt / TILL.lift); if (TILL_TOOL[c.id].k === 'dump') { c.inst.tb = s.k; c.inst.ld = s.ld ? 1 : 0; } else c.inst.tu = 1 - s.k; }
  },
  // where the tool of a unit meets the ground, in cells from its middle: { lon: along (+ ahead), lats: across (+ the model's +x), bank: the
  // cells beside a blade where the snow goes }
  geo(u) {
    const m = u.it && u.it.model; if (!m) return null; if (m.tg) return m.tg;
    const W = m.size[0], D = m.size[2], id = u.id, lats = [], cell = v => (v - W / 2) / 4;
    let lon, x0, x1, bank = null;
    if (id === 'truck_plow') { x0 = 0; x1 = W; lon = (TRUCK.D + 18 - D / 2) / 4; bank = [cell(0) - .5, cell(0) - 1.5]; }
    else { const q = TRACTOR_TOOL[id]; if (!q) return null; x0 = q.x0; x1 = q.x1; lon = (q.z - D / 2) / 4; }
    for (let v = x0 + 2; v <= x1 - 2 + 1e-6; v += 4) lats.push(cell(v));
    return (m.tg = { lon, lats, bank });
  },
  // the tool sweeps from where it was last frame to where it is now: every cell it passes over gets its record (as the tyres do, Grass.roll)
  work(L, c, k, T, src) {
    const G = this.geo(c); if (!G) return;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), prev = c._tl, cur = [], n = G.lats.length, K = TILL_K[k];
    const at = (lat, lon) => [c.x + fx * lon + fz * lat, c.z + fz * lon - fx * lat];
    const one = (x, z, i, ax, az) => {
      if (k === 'plow') Grass.mark(x, c.y, z, T, src, K | (i & 1 ? TILL_V : 0));
      else if (k === 'mow') Grass.mark(x, c.y, z, T, src, K | TILL.stub);
      else if (k === 'snow') {
        if (this.snowy(L, x, c.y, z)) { Grass.mark(x, c.y, z, T, src, K); this._sn++; }
        if (i === n - 1 && this._sn >= Math.max(2, n * TILL.share)) {   // the end of a sweep along the blade: the snow it pushed off goes to the side
          this._sn = 0;
          for (let j = 0; j < 2; j++) { const dl = G.bank[j] - G.lats[0]; Grass.mark(ax + fz * dl, c.y, az - fx * dl, T, src, K | TILL_V | (TILL.bank - j)); }   // (ax, az): the right end of the blade
        } else if (i === n - 1) this._sn = 0;
      }
    };
    for (let i = 0; i < n; i++) { const q = at(G.lats[i], G.lon); cur.push(q[0], q[1]); }
    const d = prev ? Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) : 0;
    if (prev && d < .3) return;   // creeping: counts from where it was
    const steps = !prev || d > 12 ? 1 : Math.ceil(d / .5);
    this._sn = 0;
    for (let s = 1; s <= steps; s++) {
      const f = steps === 1 && (!prev || d > 12) ? 1 : s / steps, base = [0, 0];
      for (let i = 0; i < n; i++) {
        const x = prev && d <= 12 ? prev[i * 2] + (cur[i * 2] - prev[i * 2]) * f : cur[i * 2], z = prev && d <= 12 ? prev[i * 2 + 1] + (cur[i * 2 + 1] - prev[i * 2 + 1]) * f : cur[i * 2 + 1];
        if (!i) { base[0] = x; base[1] = z; }
        one(x, z, i, base[0], base[1]);
      }
    }
    c._tl = cur;
  },
  // the top solid cell of a column near y (not water, not a plant); null — none within reach
  top(L, X, Z, y) { for (let Y = Math.floor(y) + 3; Y >= Math.floor(y) - 5; Y--) { const id = L.get(X, Y, Z); if (id && L.transp[id] !== 2 && !L.plant[id] && !L.soft[id]) return Y; } return null; },
  snowy(L, x, y, z) { const X = Math.floor(x), Z = Math.floor(z), Y = this.top(L, X, Z, y); return Y != null && Shape.base(L, L.get(X, Y, Z)) === L.B.snow; },   // (the snow on a ramp is a shaped block of snow)
  // ---- a record of a tool against its column (called by Grass.show for records of a kind): the first time it finds what it changes and keeps
  // the cells as they were (r.was: Y, id, …), then shows its age; true when the land changed. Done (all back): the record is dropped ----
  show(G, L, c, r, T) {
    const o = (r.z & 15) << 4 | (r.x & 15), at = Y => { if (Y < 0 || Y >= LSY) return 0; const a = c.ch[Y >> 4]; return typeof a === 'number' ? a : a[(Y & 15) << 8 | o]; };
    const K = r.tk, I = this.pal(L), H = T > r.t ? (T - r.t) : 0;
    if (!r.ap) {
      let gy = -1; for (let Y = r.y + 3; Y >= r.y - 5; Y--) { const id = at(Y); if (id && !L.soft[id] && !L.plant[id] && L.transp[id] !== 2) { gy = Y; break; } }
      if (gy < 0 || c.mod & (1 << (gy >> 4))) { G.drop(r); return false; }   // in the air, or a chunk the player built in: left alone
      const g = at(gy), pm = L.pm[g], ids = []; for (let i = 1; i <= GRASS.up; i++) { const id = at(gy + i); if (L.plant[id]) ids.push(id); else if (!id) { ids.push(0); } else break; } while (ids.length && !ids[ids.length - 1]) ids.pop();
      const was = [];
      if (K === TILL_K.plow) {
        if (pm !== MAT.grass && pm !== MAT.dirt && pm !== MAT.sand || !L.nat[g] && pm !== MAT.grass) { G.drop(r); return false; }   // only soil: not a road, a rock, a floor
        for (let i = 0; i < ids.length; i++) was.push(gy + 1 + i, ids[i]);
        was.push(gy, g); if (r.v) was.push(gy - 1, at(gy - 1));
      } else if (K === TILL_K.mow) {
        if (ids.length <= TILL.stub) { G.drop(r); return false; }   // nothing taller than the stubble
        for (let i = 0; i < ids.length; i++) was.push(gy + 1 + i, ids[i]);
      } else if (r.v) {   // a bank of snow: on whatever is there, up to the first thing in the way
        for (let i = 1; i <= (r.c & 31); i++) { const id = at(gy + i); if (id && !L.plant[id]) break; was.push(gy + i, id); }
        if (!was.length) { G.drop(r); return false; }
      } else {   // the snow pushed off: its top cell (on the road, on the ground) and the frost flowers on it
        if (Shape.base(L, g) !== L.B.snow || !at(gy - 1)) { G.drop(r); return false; }
        for (let i = 0; i < ids.length; i++) was.push(gy + 1 + i, ids[i]);
        was.push(gy, g);
        const b = at(gy - 1); if (g !== L.B.snow && L.shp && L.shp[g] && !(L.shp[b]) && Shape.base(L, b) !== L.B.snow) { was.push(gy - 1, b); r.cut = Shape.id(L, b, L.shp[g]); }   // snow on a ramp lies on a whole cell of road: pushed off, the road shows its ramp (Land.gen SHSNOW_GW)
      }
      r.gy = gy; r.was = was; r.ap = 1;
    }
    // what each kept cell should be now
    const W = r.was, put = [], step = (h) => Math.floor(H / h + 1e-9);
    let done = false;
    if (K === TILL_K.plow) {
      const turned = H < TILL.plow, grown = turned ? 0 : step(TILL.mow) - Math.floor(TILL.plow / TILL.mow);
      for (let i = 0; i < W.length; i += 2) {
        const Y = W[i], id = W[i + 1];
        if (Y > r.gy) put.push(Y, turned || Y - r.gy > grown ? 0 : id);
        else if (Y === r.gy) put.push(Y, turned ? (r.v ? 0 : I.ridge) : id);
        else put.push(Y, turned ? I.groove : id);
      }
      let nP = 0; for (let i = 0; i < W.length; i += 2) if (W[i] > r.gy) nP++;
      done = !turned && grown >= nP;   // the field level and every plant back
    } else if (K === TILL_K.mow) {
      const st = TILL.stub + step(TILL.mow);
      for (let i = 0; i < W.length; i += 2) put.push(W[i], W[i] - r.gy <= st ? W[i + 1] : 0);
      done = st >= W.length / 2;
    } else if (r.v) {
      const left = (r.c & 31) - step(TILL.melt);
      for (let i = 0; i < W.length; i += 2) put.push(W[i], W[i] - r.gy <= left ? L.B.snow : W[i + 1]);
      done = left <= 0;
    } else {
      const back = H >= TILL.snow;
      for (let i = 0; i < W.length; i += 2) put.push(W[i], back ? W[i + 1] : W[i] === r.gy ? 0 : W[i] > r.gy ? 0 : W[i] === r.gy - 1 && r.cut ? r.cut : W[i + 1]);
      done = back;
    }
    // write it where the cell is still what this record or the generator left there (something put in meanwhile is not overwritten)
    let ch = 0, y0 = 1e9, y1 = -1; const mine = new Set([I.ridge, I.groove, L.B.snow, 0]);
    for (let i = 0; i < put.length; i += 2) {
      const Y = put[i], want = put[i + 1], cur = at(Y), orig = W[i + 1]; if (cur === want) continue;
      if (cur !== orig && !mine.has(cur) && cur !== r.cut) continue;
      L.arr(c, Y >> 4)[(Y & 15) << 8 | o] = want; ch++; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
    if (ch && c.mesh) for (let cz = (r.z - 1) >> 4; cz <= (r.z + 1) >> 4; cz++) for (let cx = (r.x - 1) >> 4; cx <= (r.x + 1) >> 4; cx++) { const k = ckey(cx, cz); for (let q = (y0 - 1) >> 4; q <= (y1 + 1) >> 4; q++) if (q >= 0 && q < LNCY) L.dirty.add(k * 32 + q); }
    if (done) { G.drop(r); return ch > 0; }
    // the next change: the next whole step of its clock
    const nx = K === TILL_K.plow ? (H < TILL.plow ? TILL.plow : (step(TILL.mow) + 1) * TILL.mow) : K === TILL_K.mow ? (step(TILL.mow) + 1) * TILL.mow : r.v ? (step(TILL.melt) + 1) * TILL.melt : TILL.snow;
    r.due = r.t + nx + 1e-6; return ch > 0;
  },
  // the column back as it was (the record is dropped: an edit is coming, or another record takes the cell)
  unshow(L, c, r) {
    const W = r.was; if (!W) return; const o = (r.z & 15) << 4 | (r.x & 15), I = this.pal(L), mine = new Set([I.ridge, I.groove, L.B.snow, 0]);
    let y0 = 1e9, y1 = -1;
    for (let i = 0; i < W.length; i += 2) { const Y = W[i], a = c.ch[Y >> 4], cur = typeof a === 'number' ? a : a[(Y & 15) << 8 | o]; if (cur === W[i + 1] || !mine.has(cur) && cur !== r.cut) continue; L.arr(c, Y >> 4)[(Y & 15) << 8 | o] = W[i + 1]; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
    if (y1 >= 0 && c.mesh) for (let q = (y0 - 1) >> 4; q <= (y1 + 1) >> 4; q++) if (q >= 0 && q < LNCY) L.dirty.add(c.key * 32 + q);
  },
  // how long a record of a kind lives at most, world hours (a record of a column not loaded is forgotten after that)
  life(r) { const K = r.tk; return K === TILL_K.plow ? TILL.plow + (GRASS.up + 1) * TILL.mow : K === TILL_K.mow ? (GRASS.up + 1) * TILL.mow : r.v ? 31 * TILL.melt : TILL.snow; },

  // ---- the dump truck ----
  // what earth a block gives when it is dug up (the grass turns into earth, the snow stays snow); 0 — not diggable
  earth(L, id) { const m = L.pm[id]; if (!id || !L.nat[id] && m !== MAT.grass) return 0; return m === MAT.grass || m === MAT.dirt ? L.B.dirt : m === MAT.sand ? L.B.sand : id === L.B.snow ? L.B.snow : 0; },
  // a command of the history that grows while the truck works (one undo step for a whole load or a whole heap)
  mk(e, add) {
    const C = { e, n: '', box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cells: 0, rec: new Recs(), add,
      put(w, x, y, z, id) { const was = w.get(x, y, z); if (was === id) return; w.set(x, y, z, id); this.rec.push(x, y, z, was, id); const b = this.box; if (x < b[0]) b[0] = x; if (x > b[3]) b[3] = x; if (y < b[1]) b[1] = y; if (y > b[4]) b[4] = y; if (z < b[2]) b[2] = z; if (z > b[5]) b[5] = z; this.cells++; Hist.cells++;
        this.n = this.add ? tr('Грунт высыпан: {0}', 'Earth dumped: {0}', this.cells) : tr('Грунт набран: {0}', 'Earth loaded: {0}', this.cells); },
      do(w) { this.rec.do(w); }, undo(w) { this.rec.undo(w); },
    };
    Hist.push(C); return C;
  },
  // the cells of a unit's body: nothing lands there
  under(c, x, z, m = 1) { for (const u of c.units) if (Drive.inside(u, u.x, u.z, u.yaw, x + .5, z + .5, m)) return true; return false; },
  // fills the body from the ground right behind the truck: layer by layer over a patch as wide as the truck, down to TILL.dig cells
  load(c) {
    const L = Walk.w, s = this.st(c); if (!L || !L.cols || Math.abs(c.v || 0) > .5) return toast(tr('🪣 Остановись, чтобы набрать грунт', '🪣 Stop to load earth'));
    const m = c.it.model, hl = m.size[2] / 8, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), cols = [];
    for (let a = 2; a <= 9; a++) for (let b = -4; b <= 4; b++) { const x = Math.floor(c.x - fx * (hl + a) + fz * b), z = Math.floor(c.z - fz * (hl + a) - fx * b), y = this.top(L, x, z, c.y); if (y != null && !cols.some(q => q[0] === x && q[1] === z)) cols.push([x, z, y]); }
    const got = new Map(); let n = 0, cmd = null;
    for (let d = 0; d < TILL.dig && n < TILL.cap; d++) for (const [x, z, y0] of cols) {
      if (n >= TILL.cap) break; const Y = y0 - d, id = L.get(x, Y, z), e = this.earth(L, id); if (!e || this.under(c, x, z)) continue;
      if (L.get(x, Y + 1, z) && !L.plant[L.get(x, Y + 1, z)] && d) continue;   // only from an open pit
      cmd = cmd || this.mk('🪣', 0);
      for (let k = 1; k <= GRASS.up; k++) { const p = L.get(x, Y + k, z); if (!p || !L.plant[p]) break; cmd.put(L, x, Y + k, z, 0); }
      cmd.put(L, x, Y, z, 0); got.set(e, (got.get(e) || 0) + 1); n++;
      if (n % 9 === 0) Crash.dust(x, Y, z, id, (hash2(x, z, 3) - .5) * 4, 3 + hash2(z, x, 4) * 3, (hash2(x, z, 5) - .5) * 4);
    }
    if (!n) return toast(tr('🪣 Тут нечего набрать: нужна земля, песок или снег', '🪣 Nothing to load here: it takes earth, sand or snow'));
    let best = 0, bn = -1; for (const [e, k] of got) if (k > bn) { bn = k; best = e; }
    s.ld = n; s.id = best; s.f = 0; Save.touch(); Sfx.play('crash', c);
    toast(tr('🪣 Набрано грунта: {0}', '🪣 Earth loaded: {0}', n)); Walk.refreshActs();
  },
  // the tipped body pours its load out over the tailgate: grain by grain, each rolls down the heap until it rests (a cell up per cell across).
  // The truck is a wall to the heap: a grain with nowhere to go stays in the body; once the truck drives on, the face that leaned on it slumps
  pour(L, c, s, dt) {
    if (s.hc) this.settle(L, c, s);
    if (s.k < .45 || !s.ld) { if (s.on && !s.ld && s.k >= 1) { s.on = 0; Walk.refreshActs(); } return; }
    s.f += TILL.rate * dt * Math.min(1, (s.k - .45) / .4); let n = Math.min(s.ld, Math.floor(s.f)); s.f -= n; if (!n) return;
    const m = c.it.model, hl = m.size[2] / 8, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), id = s.id || L.B.dirt;
    const x0 = c.x - fx * (hl + 1.5), z0 = c.z - fz * (hl + 1.5);
    if (!s.cmd || Hist.list[Hist.at - 1] !== s.cmd) { s.cmd = this.mk('⛰️', 1); s.hc = new Set(); s.hp = new Set(); }
    while (n > 0) {
      const q = s.ld; let at = null;
      for (let j = 0; j < 4 && !at; j++) { const h = hash2(q + j * 977, Math.floor(x0 * 3), Math.floor(z0 * 3)) - .5; at = this.rest(L, c, Math.floor(x0 + fz * h * 3), Math.floor(z0 - fx * h * 3), c.y); }
      if (!at) { s.f = 0; if (!s.full) { s.full = 1; toast(tr('⛰️ Куча упёрлась в борт: проедь немного вперёд', '⛰️ The heap is up against the tailgate: drive on a little')); } break; }   // the rest waits in the body
      n--; s.ld--; s.full = 0; s.cmd.put(L, at[0], at[1], at[2], id); s.hc.add(at[0] + ',' + at[2]); s.hp.add(at.join());
      if (q % 4 === 0) Crash.dust(at[0], at[1] + 2, at[2], id, -fx * 2, -1, -fz * 2, .4, .8);
    }
    if (!s.ld) { s.id = 0; Walk.refreshActs(); toast(tr('⛰️ Кузов пуст', '⛰️ The body is empty')); }
    Save.touch();
  },
  // the heap of this truck keeps the angle of repose: a column over a cell higher than a free neighbour sheds its top cell down the slope
  // (the face it leaned against the truck with, once the truck has gone). Every move goes into the same undo step; the heap is forgotten
  // when it stands still and the truck is three cells away, or once another step is on top of the history
  settle(L, c, s) {
    if (Hist.list[Hist.at - 1] !== s.cmd) { s.hc = s.hp = null; return; }
    let moved = 0, near = 0;
    for (const k of [...s.hc]) {
      const [x, z] = k.split(',').map(Number); if (!near && this.under(c, x, z, 3)) near = 1; if (moved >= TILL.slump) continue;
      const Y = this.hi(L, x, z, c.y); if (Y == null || !s.hp.has(x + ',' + Y + ',' + z)) continue;   // only the earth this heap brought
      for (const [dx, dz] of TILL_DIRS) {
        const nx = x + dx, nz = z + dz, nY = this.hi(L, nx, nz, Y); if (nY == null || nY > Y - 2 || this.under(c, nx, nz)) continue;
        const id = L.get(x, Y, z), at = this.rest(L, c, nx, nz, nY); if (!at) continue;
        s.cmd.put(L, x, Y, z, 0); s.cmd.put(L, at[0], at[1], at[2], id); s.hp.delete(x + ',' + Y + ',' + z); s.hp.add(at.join()); s.hc.add(at[0] + ',' + at[2]); moved++; break;
      }
    }
    if (!moved && !s.ld && !near) s.hc = s.hp = null;   // at rest, and the truck it leaned on is gone
  },
  // the top of a column near the height y, up through a heap however tall
  hi(L, X, Z, y) { let Y = this.top(L, X, Z, y); if (Y == null) return null; for (let i = 0; i < 48; i++) { const id = L.get(X, Y + 1, Z); if (!id || L.transp[id] === 2 || L.plant[id] || L.soft[id]) break; Y++; } return Y; },
  // where a grain dropped onto the column (X, Z) comes to rest: down the steepest way while a free neighbour is lower; null: nowhere (the
  // column is the truck's, or something stands over it)
  rest(L, c, X, Z, y) {
    if (this.under(c, X, Z)) return null;
    let x = X, z = Z, Y = this.hi(L, x, z, y); if (Y == null) return null;
    for (let s = 0; s < 48; s++) {
      let b = null, bY = Y, r = (x * 7 + z * 13 + s) & 7;
      for (let j = 0; j < 8; j++) { const d = TILL_DIRS[(r + j) & 7], nx = x + d[0], nz = z + d[1], nY = this.hi(L, nx, nz, Y); if (nY != null && nY < bY && !this.under(c, nx, nz) && !L.occAt(nx, nY + 1, nz)) { b = [nx, nz]; bY = nY; } }
      if (!b) break; x = b[0]; z = b[1]; Y = bY;
    }
    if (L.get(x, Y + 1, z) && L.transp[L.get(x, Y + 1, z)] !== 2 && !L.plant[L.get(x, Y + 1, z)] || L.occAt(x, Y + 1, z)) return null;
    return [x, Y + 1, z];
  },
};
const TILL_DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
