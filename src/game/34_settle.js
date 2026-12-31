// ---------- settlements: cities, towns and villages grown from the world seed ----------
// The world is cut into ST_G×ST_G cells; a cell may hold one settlement (kind, size, architectural style and street
// layout all come from integer hashes of the cell and the seed, so the same world appears on every device).
// A settlement sits on a levelled disc. Its plan (a surface mask with streets, squares and fields, a list of
// buildings made of simple "volumes", and small things made of boxes) is built once on first sight and kept in a
// small LRU; block columns near the player and the far LOD tiles are both rasterised from that plan.
// The rest of the game only calls four hooks: Settle.pad (Terr.at), Settle.draw (Land.gen),
// Settle.lodSurf / Settle.lodBox (Land.buildLod), plus Settle.label for the on-screen place name.
const ST_G = 1600, ST_SK = 96;
// Worlds since CITY_GW: a city is a large one (its radius is in the upper third of the range) wherever the land takes that, not in the centre of
// a wide region alone. Cities had 1.45 times the buildings of towns since towns were given the land they need (TOWN_LAND); the rank-size rule asks
// for 1.5 a step (sizes.test, 6). As with towns, the last size tried is the one it had before: no city is lost to the larger size
const CITY_GW = 151;
// a mountain valley, open land), and how many spots of the cell are looked at
const ST_GEO = { river: 4, coast: 4, lake: 2, mount: .6, plain: 1, mouth: 7, bay: 5, island: 6, conf: 4.5 }, ST_GEO_TRY = 5, ST_CEN_TRY = 12;
// F — floors by settlement size, wl / w2 — own wall colours (otherwise the walls of the local style), mid — stands by the main square
const CIVIC = {
  fire: { n: [.5, 1, 1], w: [56, 66], d: [40, 48], sb: 14, yard: 'apron', F: [1, 1, 1], fh: 20, dw: 4, dh: 15, wl: ['#b8372c'], w2: '#f4f1ea', acc: 2, flat: 1, fl: ['concrete', '#a8a6a0'] },
  hospital: { n: [0, 1, 1], w: [64, 84], d: [44, 56], sb: 27, yard: 'lot', F: [1, 2, 4], wl: ['#f4f1ea'], w2: '#3aa0a0', acc: 2, flat: 1, fl: ['checker', '#e8eef2'] },
  police: { n: [0, 1, 1], w: [46, 58], d: [38, 46], sb: 27, yard: 'lot', F: [1, 2, 2], wl: ['#5a6f8a'], w2: '#f4f1ea', acc: 2 },
  school: { n: [.4, 1, 2], w: [70, 90], d: [40, 50], sb: 22, yard: 'yard', F: [1, 2, 3], acc: 2 },
  kinder: { n: [0, 1, 2], w: [50, 64], d: [36, 44], sb: 22, yard: 'play', F: [1, 1, 1], wl: ['#f2d24a', '#f7b8d0', '#a8d8f0', '#b8e0c0'], w2: '#e8862a', acc: 8 },
  townhall: { n: [0, 1, 1], w: [50, 62], d: [40, 48], sb: 2, F: [1, 2, 3], acc: 2, flat: 1, mid: 1 },
  library: { n: [0, 0, 1], w: [40, 52], d: [36, 44], sb: 2, F: [1, 2, 2], acc: 5, mid: 1 },
};
const SM = { ROAD: 1, WALK: 2, PLAZA: 3, LINE: 4, PATH: 5, FIELD: 6, FIELD2: 7, PARK: 8, WATER: 9, YARD: 10, BLD: 11, LOT: 12, KEEP: 14 };
const HS_BAND = 74;
// climbs in a step, the grade of a class 2 road with the quarter the critics allow (tools/critics/roads.mjs)
const LINK_FA = 3, LINK_RING = 17, LINK_U = 1.19;
const LVL_K = .85, LVL_FAR = 320, LVL_BED = 100, LVL_BIG = 465;
const DOOR_SEE = 8, DOOR_GATE = 3, DOOR_PATH = 200;
// worlds where a house of a village opens to the way that passes nearest straight before it (Settle.plan, doorsG): DOOR_LANE: how far a way
// is looked for, DOOR_NEAR: how much nearer it must be than the one the door looks at for the door to be put on its side
const DOOR_SHUT_GW = 152;   // a door with a wall right before it turns to a side that is open, whatever fits behind it
const DOOR_TURN_GW = 143, DOOR_LANE = 50, DOOR_NEAR = 10;
// worlds where the leaves of a tree planted in the land of mushrooms are foliage in the colours of the caps (B.cap3), not the hard block of a
// cap: a crown is passed through, and the walking grid of the residents (Folk.nav) counts the trunk alone as a wall
const CAP_LEAF_GW = 148, CAP_LEAF = ['#d83a3a', '#a8683a', '#9a5ab8'];
const DOOR_OWN_GW = 145;   // worlds where a door that turns never turns into another part of its own building
const FACE = []; for (const k of [SM.ROAD, SM.WALK, SM.PLAZA, SM.LINE, SM.PATH, SM.PARK]) FACE[k] = 1;
const ST_CLEAR = 23;
const ST_TRUNK = 3;
// architectural styles. kinds: allowed for [village, town, city]; win: [pitch, width, sill, height]; F: floors [centre min, max, edge min, max] (cities)
const ST_STYLES = {
  euro: { e: '🏰', kinds: [1, 1, 1], walls: [[0, '#efe4c8'], [0, '#e8d8b0'], [0, '#f3ead8'], [0, '#e0c9a0'], [0, '#d9b98c'], [0, '#f0d9c0']], w2: [2, '#4a3324'], acc: 1, roofs: [[11, '#a8452f'], [11, '#8c3b2a'], [11, '#b5553a'], [11, '#7a4a3a']], rt: ['gable', 'gable', 'hip'], k: 1.3, o: 1,
    road: [5, '#8b867e'], walk: [5, '#a39c8f'], plaza: [3, '#b8ae9c'], path: [12, '#8a7355'], sw: 2, win: [7, 3, 4, 6], fh: 14, F: [3, 5, 2, 3], row: 1, wallP: .5, wallC: [5, '#8f8b85'], lm: 'tower', chim: 1, awn: 1,
    names: [['Alten', 'Stein', 'Rosen', 'Wald', 'Linden', 'Königs', 'Grün', 'Neu'], ['burg', 'dorf', 'heim', 'stadt', 'feld', 'bach', 'berg', 'au']] },
  medit: { e: '🏛️', kinds: [1, 1, 1], walls: [[0, '#f7f3ea'], [0, '#f4ecd8'], [0, '#f1e0c4'], [0, '#f6e7d0'], [0, '#ffffff']], w2: [0, '#2f6fb0'], acc: 8, roofs: [[11, '#c8693e'], [11, '#b85a34'], [11, '#d07a4a']], rt: ['hip', 'flat', 'flat', 'gable'], k: .5, o: 1,
    road: [5, '#cfc3a4'], walk: [3, '#e0d6bc'], plaza: [3, '#e6dcc6'], path: [13, '#d6c79c'], sw: 2, win: [8, 3, 4, 6], fh: 14, F: [2, 4, 1, 2], row: 1, wallP: .25, wallC: [5, '#d8cdb0'], lm: 'palace', awn: 1,
    names: [['Valle ', 'Porto ', 'Villa ', 'Monte ', 'Costa ', 'Riva '], ['Bianco', 'Sole', 'Marina', 'Olivo', 'Azzurro', 'Limone', 'Stella']] },
  nordic: { e: '🛖', kinds: [1, 1, 1], walls: [[19, '#a8382c'], [19, '#b8402f'], [19, '#d9a53a'], [19, '#3d6a8a'], [19, '#e8e2d2'], [19, '#5a7a5a'], [19, '#8a2f2a']], w2: [0, '#f4f1e8'], acc: 2, roofs: [[11, '#3a3d44'], [11, '#2f3338'], [11, '#4a4038']], rt: ['gable'], k: 1.5, o: 1,
    road: [12, '#8c8478'], walk: [5, '#a8a49c'], plaza: [5, '#9c9890'], path: [12, '#8c8478'], sw: 0, win: [8, 3, 4, 6], fh: 14, F: [2, 3, 1, 2], row: 0, wallP: 0, lm: 'longhouse', chim: 1,
    names: [['Fjell', 'Sno', 'Bjorn', 'Ulv', 'Gran', 'Is', 'Nord', 'Elg'], ['vik', 'by', 'stad', 'nes', 'dal', 'heim', 'fjord']] },
  asian: { e: '🎋', kinds: [1, 1, 1], walls: [[0, '#f3eee0'], [0, '#efe8d6'], [2, '#6a4630'], [2, '#7a5234'], [0, '#e9e2cf']], w2: [2, '#3a2a20'], acc: 9, roofs: [[11, '#3a4048'], [11, '#2f4a4a'], [11, '#40484a'], [11, '#31506a']], rt: ['hip'], k: .7, o: 3, lift: 1,
    road: [5, '#b5b0a4'], walk: [5, '#c9c4b8'], plaza: [13, '#d8cfb8'], path: [13, '#cfc6ae'], sw: 2, win: [6, 4, 3, 8], fh: 13, F: [2, 3, 1, 2], row: 0, wallP: .35, wallC: [0, '#efe8d6'], lm: 'drum',
    names: [['Saku', 'Hana', 'Yama', 'Kawa', 'Take', 'Momi', 'Tsuki', 'Kiri'], ['mura', 'machi', 'shima', 'zato', 'hara', 'saki', 'no']] },
  adobe: { e: '🐪', kinds: [1, 1, 1], walls: [[0, '#d9b98a'], [0, '#cfa878'], [0, '#e0c59a'], [0, '#c79a6a'], [0, '#e6d2a8']], w2: [2, '#6a4a30'], acc: 7, roofs: [], rt: ['flat', 'flat', 'flat', 'dome'], k: 1, o: 0,
    road: [13, '#d2bd8c'], walk: [5, '#c9b27a'], plaza: [5, '#c9b27a'], path: [13, '#d2bd8c'], sw: 0, win: [9, 2, 6, 4], fh: 13, F: [2, 4, 1, 2], row: 1, wallP: .5, wallC: [0, '#cfa878'], lm: 'palace', awn: 1,
    names: [['Al ', 'Bab ', 'Dar ', 'Qasr ', 'Wadi ', 'Bir '], ['Zahra', 'Nur', 'Rimal', 'Wahat', 'Safir', 'Qamar', 'Najm']] },
  modern: { e: '🏙️', kinds: [0, 1, 1], walls: [[6, '#e9ecef'], [6, '#d2d8de'], [0, '#c9ccd2'], [0, '#f4f4f2'], [6, '#b8c0c8'], [7, '#3d4450'], [0, '#e6dfd0']], w2: [7, '#3d4450'], acc: 3, roofs: [[6, '#8d8f92'], [6, '#6f7378']], rt: ['flat'], k: 1, o: 0,
    road: [6, '#4b4d52'], walk: [3, '#c9c4b8'], plaza: [3, '#d8d4cc'], path: [6, '#6a6c70'], sw: 3, lines: 1, win: [6, 4, 3, 8], fh: 14, F: [8, 22, 2, 5], row: 0, wallP: 0, lm: 'tower',
    names: [['New ', 'Port ', 'North ', 'Lake ', 'Fort ', 'East ', 'Grand '], ['Haven', 'Vista', 'Harbor', 'Bridge', 'Field', 'Ridge', 'Plaza']] },
  brick: { e: '🏭', kinds: [0, 1, 1], walls: [[1, '#a5503a'], [1, '#8c4b3b'], [1, '#b4553d'], [1, '#96523f'], [1, '#7a4436'], [1, '#c47a52']], w2: [5, '#d8cfc0'], acc: 2, roofs: [[11, '#4a4f5c'], [11, '#3f3a38'], [11, '#5b4a47']], rt: ['flat', 'gable', 'flat', 'hip'], k: 1, o: 1,
    road: [6, '#55575c'], walk: [5, '#9a968f'], plaza: [5, '#a8a39a'], path: [12, '#7a6a58'], sw: 3, lines: 1, win: [7, 3, 4, 7], fh: 15, F: [3, 6, 2, 3], row: 1, wallP: 0, lm: 'factory', chim: 1, awn: 1,
    names: [['Iron', 'Mill', 'Coal', 'Red', 'Old', 'Smith', 'Ash', 'Black'], ['ford', 'ton', 'bury', 'wick', 'gate', 'field', 'worth']] },
  rustic: { e: '🌾', kinds: [1, 1, 0], walls: [[19, '#7a5234'], [19, '#8b5f3d'], [19, '#6a4a30'], [19, '#9a6e44']], w2: [2, '#5a3a22'], acc: 4, roofs: [[13, '#c8a850'], [13, '#b8963f'], [13, '#d2b55e']], rt: ['hip', 'gable', 'hip'], k: 1, o: 2,
    road: [12, '#8a7355'], walk: [12, '#8a7355'], plaza: [12, '#96805f'], path: [12, '#8a7355'], sw: 0, win: [9, 3, 5, 5], fh: 13, F: [1, 2, 1, 1], row: 0, wallP: 0, lm: 'windmill', chim: 1,
    names: [['Oak', 'Hay', 'Barley', 'Willow', 'Honey', 'Apple', 'Clover', 'Fox'], [' Hollow', ' Farm', 'stead', 'brook', 'meadow', ' Green', 'wood']] },
  tropic: { e: '🛖', kinds: [1, 1, 0], walls: [[2, '#b98b5b'], [2, '#a47b52'], [2, '#caa470'], [2, '#8f6a44']], w2: [2, '#6e4a2e'], acc: 4, roofs: [[13, '#9c9a52'], [13, '#b0a060'], [13, '#8a8c48']], rt: ['hip'], k: 1.3, o: 2,
    road: [13, '#d8c898'], walk: [2, '#a47b52'], plaza: [13, '#d8c898'], path: [13, '#d8c898'], sw: 0, win: [8, 3, 5, 5], fh: 13, F: [1, 2, 1, 1], row: 0, wallP: 0, lm: 'longhouse', stilt: 7,
    names: [['Kai', 'Lani', 'Moa', 'Palu', 'Tiki', 'Mana', 'Nalu'], ['hana', 'lua', ' Kai', 'nui', 'loa', 'lei', 'kea']] },
};
const ST_LAYOUTS = [['linear', 'green', 'cross', 'organic'], ['grid', 'radial', 'organic', 'cross'], ['grid', 'radial', 'organic', 'mixed']];
const ST_KIND_UI = [[tr('Деревня', 'Village'), '🏡'], [tr('Городок', 'Town'), '🏘️'], [tr('Город', 'City'), '🏙️']];

// Settlements of every size, in the numbers real countries have them (rank-size rule, Zipf 1949; Christaller 1933 K = 4).
const ST_ORD = 4;
const ST_TOL = [10, 16, 22];
const TOWN_LAND = [1.35, 1.18, 1], CITY_LAND = ['large', 1], ST_ONE = [1];
const ST_LVL = .45;
const ST_JIT = 2;
const ST_HAM = .5;
// (Mem.share). Over it the records read longest ago go first, down to `low` of it, whatever their age.
const ST_KEEP = { n: 48, age: 90, part: .15, low: .7 };
const ST_REC = 2;
const Settle = {
  on: true, stamp: 0, lru: [], now: 0, pj: null, late: 0, spy: null,
  // (the record 'rank' of level R, 30_lv.js: made once a world from the land of its own region alone, shared by every reader)
  region(T, rx, rz) {
    const M = T._rnk || (T._rnk = new Map()), k = rx * 65536 + rz;
    let r = M.get(k); if (r) return r;
    const top = Lv.stack.length ? Lv.stack[Lv.stack.length - 1].d : null;
    if (!top || top.reads.rank !== undefined) return Lv.get(T, 'rank', rx, rz);
    r = this.mkRankRaw(T, rx, rz); M.set(k, r); return r;
  },
  mkRank(T, rx, rz) {
    const x0 = rx * LV_S.R, z0 = rz * LV_S.R;
    Lv.get(T, 'macro', Lv.idx('macro', x0), Lv.idx('macro', z0));
    const r = this.mkRankRaw(T, rx, rz);
    (T._rnk || (T._rnk = new Map())).set(rx * 65536 + rz, r);
    return r;
  },
  mkRankRaw(T, rx, rz) {
    const N = 1 << ST_ORD, sc = new Float32Array(N * N), ord = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const X0 = (rx * N + i) * ST_G, Z0 = (rz * N + j) * ST_G; let land = 0;
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) if (T.geoE(X0 + (a + .5) * ST_G / 3, Z0 + (b + .5) * ST_G / 3) > .004) land++;
      sc[j * N + i] = land;
    }
    const val = (c, f) => { const n = 1 << f, i0 = (c % N >> f) << f, j0 = (Math.floor(c / N) >> f) << f; let t = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t += sc[(j0 + j) * N + i0 + i]; t /= n * n; return t < 8.6 && t >= 5 ? t + 2.5 : t; };
    let cen = null;
    for (let L = 1; L <= ST_ORD; L++) {
      const n = N >> L, nx = new Int32Array(n * n), f = Math.max(0, L - 2);
      for (let bj = 0; bj < n; bj++) for (let bi = 0; bi < n; bi++) {
        let best = -1, bv = -1;
        for (let k = 0; k < 4; k++) { const ci = bi * 2 + (k & 1), cj = bj * 2 + (k >> 1), c = cen ? cen[cj * n * 2 + ci] : cj * N + ci, v = val(c, f) + hash2(rx * N + c % N, rz * N + Math.floor(c / N), T.s + 900 + L) * ST_JIT; if (v > bv) { bv = v; best = c; } }
        nx[bj * n + bi] = best; ord[best] = L;
      }
      cen = nx;
    }
    return { ord, sc };
  },
  packRank(r) { return Lv.pack(1, [r.ord, r.sc]); },
  unpackRank(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 2) return null;
    return { ord: u.secs[0], sc: u.secs[1] };
  },
  // the order of a cell as a central place (0-ST_ORD): the highest level of which it is the centre of its block
  order(T, gx, gz) { const N = 1 << ST_ORD, rx = Math.floor(gx / N), rz = Math.floor(gz / N); return this.region(T, rx, rz).ord[(gz - rz * N) * N + gx - rx * N]; },
  // what a cell may hold by its hashes alone: [kind (-1 nothing, 0 a village, 1 a town, 2 a city), 1 for a hamlet, the order]
  rank(T, gx, gz) {
    const r = hash2(gx, gz, T.s + 700), near = Math.max(Math.abs(gx - Math.floor(T.lx / 2 / ST_G)), Math.abs(gz - Math.floor(T.lz / 2 / ST_G))) <= 1;
    if (near) { const k = r < .08 ? -1 : r < .4 ? 0 : r < .7 ? 1 : 2; return [k, 0, Math.max(0, k)]; }
    const o = this.order(T, gx, gz); if (o >= 2) return [2, 0, o]; if (o === 1) return [1, 0, 1];
    return r < .28 ? [-1, 0, 0] : [0, hash2(gx, gz, T.s + 713) < ST_HAM ? 1 : 0, 0];
  },
  // ---- where the settlements are: at most one per ST_G cell, entirely inside it ----
  // the cell if this thread has it, else null (nothing is made: who only looks ahead does not plan a region for it)
  known(T, gx, gz) { const M = T._stm; return M && M.get((gx + 32768) * 65536 + (gz + 32768)) || null; },
  cell(T, gx, gz) {
    const M = T._stm || (T._stm = new Map((StShare.pre || []).map(this.asSited))), k = (gx + 32768) * 65536 + (gz + 32768);
    let c = M.get(k);
    if (!c) { const q = T.q; T.q = 0; c = { gx, gz, s: this.on ? this.site(T, gx, gz) : null }; T.q = q; T._std = 1; M.set(k, c); c.o = this.copy(c); if (T._stOut) T._stOut.push([k, c.o]); }
    return c;
  },
  // anywhere is the cell itself. Only its own fields: what the game hangs on it later (the plan of the town, which holds its Land) stays here.
  copy(c) { return { gx: c.gx, gz: c.gz, s: c.s ? structuredClone(Object.assign({}, c.s, { plan: null, fr: null, pj: null })) : null }; },
  // a cell that came from another thread or from the preview ([key, cell]) keeps what it was sited as (c.o), as one made here does: later its
  // settlement carries the game's own things (a half-made plan holds the land with its buffers), and those are never told to a worker
  asSited(e) { const c = e[1]; if (!c.o) c.o = { gx: c.gx, gz: c.gz, s: c.s ? Object.assign({}, c.s) : null }; return e; },
  // the cells of a map as they were sited, with nothing made of them: no ground record, no plan, no far record (Terr.left: what a
  // preview made of a settlement is not what the world makes of it)
  sited(M) { const o = new Map(); for (const [k, c] of M) o.set(k, { gx: c.gx, gz: c.gz, s: c.s ? Object.assign({}, c.s, { plan: null, fr: null, pj: null, wv: null, vg: null, wb: 0, wt: undefined, pu: undefined }) : null, o: c.o }); return o; },
  // columns and meshes, so they go too; the list is global, and without this every exit kept a whole old world alive
  trim(T, now) {
    this.now = now; const M = T && T._stm; if (!M) return 0; let n = 0, cut = 0;
    for (const c of M.values()) if (c.s && (c.s.wv || c.s.vg)) n++;
    if (n <= ST_KEEP.n) return 0;
    for (const c of M.values()) { const s = c.s; if (!s || !(s.wv || s.vg) || s.plan || s.pj) continue; if (s.wt === undefined) s.wt = now; else if (now - s.wt > ST_KEEP.age) { this.shed(T, s); cut++; } }
    return cut;
  },
  // a ground record was made (Vill.make, Weave.make): its weight is taken once and kept in the sum of its terrain (T._gb)
  took(T, s, V) { if (!T) return; const n = Mem.weigh(V, 5, 4000); s.wb = (s.wb || 0) + n; T._gb = (T._gb || 0) + n; },
  shed(T, s) { T._gb = Math.max(0, (T._gb || 0) - (s.wb || 0)); s.wb = 0; s.wv = s.vg = null; s.wt = undefined; },
  // thread: a record is read all through the making of a column or a tile. → how many went
  fit(T, cap) {
    if (!T || !T._stm || (T._gb || 0) <= cap) return 0; const A = []; let cut = 0;
    for (const c of T._stm.values()) { const s = c.s; if (s && (s.wv || s.vg) && !s.plan && !s.pj) A.push(s); }   // (s.pj: a plan under way or parked at 'built' was begun on that record)
    A.sort((a, b) => (a.wt || 0) - (b.wt || 0));
    for (const s of A) { if (T._gb <= cap * ST_KEEP.low) break; this.shed(T, s); cut++; }
    return cut;
  },
  // ---- the ground records come from a worker ahead of the player (Facts 'grd', below) ----
  // cell, or null where nothing is levelled by one; put: a worker's answer for the page (the settlement keeps the one it has).
  rec(T, gx, gz) { const s = this.cell(T, gx, gz).s; return !s ? null : s.kind === 0 ? Vill.make(T, s) : Weave.on(T, s) ? Weave.make(T, s) : null; },
  put(T, gx, gz, r, L) {
    const c = T._stm && T._stm.get((gx + 32768) * 65536 + (gz + 32768)), s = c && c.s;
    if (!r) return; Facts.drop('grd', gx, gz, L); if (!s) return;
    if (s.kind === 0) { if (!s.vg) { s.vg = r; this.took(T, s, r); } } else if (!s.wv) { s.wv = r; this.took(T, s, r); }
    s.wt = this.now;
  },
  // the settlement there (Land.lack: a column of the page waits for it)
  lack(L, x0, z0, x1, z1) {
    const T = L.T, M = T._stm; if (!this.on || !StShare.on) return 0; let w = 0;
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
      const c = M && M.get((gx + 32768) * 65536 + (gz + 32768)), s = c && c.s; if (!c) { w = 1; continue; }
      if (!s || s.vg || s.wv || s.kind > 0 && !Weave.on(T, s)) continue;
      if (Facts.get('grd', gx, gz, L) === undefined) w = 1;
    }
    return w;
  },
  warm(L, px, pz) {
    if (L.opt.hole) return;
    const T = L.T, M = T._stm; if (!M || !this.on) return; const cx = Math.floor(px / ST_G), cz = Math.floor(pz / ST_G), W = T._wa || (T._wa = new Map());
    const wc = T._wc || (T._wc = [1e9, 1e9]); if (cx !== wc[0] || cz !== wc[1]) { wc[0] = cx; wc[1] = cz; for (const [k, c] of W) if (Math.abs(c[0] - cx) > ST_REC || Math.abs(c[1] - cz) > ST_REC) W.delete(k); }
    let n = 0;
    for (const o of this.wo || (this.wo = (() => { const a = []; for (let dz = -ST_REC; dz <= ST_REC; dz++) for (let dx = -ST_REC; dx <= ST_REC; dx++) a.push([dx, dz]); return a.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])); })())) {
      const gx = cx + o[0], gz = cz + o[1], k = (gx + 32768) * 65536 + (gz + 32768), c = M.get(k), s = c && c.s, near = Math.abs(o[0]) <= 1 && Math.abs(o[1]) <= 1; if (!s || s.kind > 0 && !Weave.on(T, s)) continue;
      if (s.vg || s.wv) { if (near) s.wt = this.now; continue; }
      if (!near && W.has(k)) continue;
      const b0 = Facts.ask.size;
      Facts.get('grd', gx, gz, L);
      if (Facts.ask.size > b0) { if (!near) W.set(k, [gx, gz]); if (++n >= 3) break; }
    }
  },
  forget(L) { const j = this.pj; if (j && j.L === L && !j.run) { j.s.pj = null; this.pj = null; }
    if (this.pk) this.pk = this.pk.filter(o => { if (o.L !== L) return true; o.pk = 0; if (o.s.pj === o && !o.run) o.s.pj = null; return false; });
    this.lru = this.lru.filter(s => { if (!s.plan || s.plan.L !== L) return true; s.plan = null; return false; }); },
  at(T, x, z) { const gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G); let c = T._stl; if (!c || c.gx !== gx || c.gz !== gz) c = T._stl = this.cell(T, gx, gz); return c.s; },
  // settlements whose levelled disc touches the rectangle
  over(T, x0, z0, x1, z1, out) {
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
      const s = this.cell(T, gx, gz).s; if (s && s.x + s.R >= x0 && s.x - s.R <= x1 && s.z + s.R >= z0 && s.z - s.R <= z1) out.push(s);
    }
    return out;
  },
  // looks for towns or cities around (35_roads.js) and need not look at the land of the cells that cannot have one
  kmax(T, gx, gz) { return this.rank(T, gx, gz)[0]; },
  site(T, gx, gz) { return this.geoSite(T, gx, gz); },
  // as far as its cell, the home and the home street let it
  vilR(T, gx, gz, x, z, R, ham) { const hx = T.lx / 2, hz = T.lz / 2; return Math.round(Math.max(R, Math.min(R * (ham ? 1.4 : 2), Math.min(x - gx * ST_G, (gx + 1) * ST_G - x, z - gz * ST_G, (gz + 1) * ST_G - z, z > 0 ? z - SLOT - 150 : -130 - z, Math.hypot(x - hx, z - hz) - 260) - VIL_SK - VIL_G))); },
  // the places of the cells round (gx, gz) that are there before it: the cells in four colours, a lower colour first
  earlier(T, gx, gz) {
    const c = (gx & 1) + 2 * (gz & 1), E = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (((gx + dx) & 1) + 2 * ((gz + dz) & 1) < c) { const s = this.cell(T, gx + dx, gz + dz).s; if (s) E.push(s); }
    return E;
  },
  // what a place holds level round its middle for the road that comes to it, past its radius
  grd(kind) { return kind === 2 ? RD_RING + LVL_BED : 30; },
  // the way a road has between the grounds of two places, and the slope it may take there (the class Roads gives the edge) → [cells, slope]
  lvlWay(ax, az, aR, ak, bx, bz, bR, bk) { return [Math.hypot(ax - bx, az - bz) - aR - this.grd(ak) - bR - this.grd(bk), LVL_K * RD_CLS[ak === 2 && bk === 2 ? (Math.min(aR, bR) >= LVL_BIG ? 4 : 3) : Math.min(ak, bk) + 1].sl]; },
  // the levels a place of the radius R (as dressed) and kind at (x, z) may take beside the places E → [lo, hi], null where none binds
  band(E, x, z, R, kind) {
    let lo = -1e9, hi = 1e9;
    for (const a of E) { const [run, sl] = this.lvlWay(a.x, a.z, a.R, a.kind, x, z, R, kind); if (run >= LVL_FAR) continue; const d = sl * Math.max(0, run); lo = Math.max(lo, a.y - d); hi = Math.min(hi, a.y + d); }
    return lo > -1e9 ? [Math.ceil(lo), Math.floor(hi)] : null;
  },
  // the character of a settlement that has its place: style or culture, layout, name
  dress(T, gx, gz, h, kind, x, z, R, y, geo, ham) {
    {
      const b = T.biome(x, z), C = Cult.pick(T, gx, gz, b, kind, h); if (!C) return null;
      const style = C.f, cu = C.id;
      let layout = ST_LAYOUTS[kind][Math.floor(h(5) * 4)]; if (style === 'modern' && layout === 'organic') layout = 'grid';
      const st = ST_STYLES[style], seed = (h(7) * 4294967296) | 0, N = cu && CULT_BY[cu].names || st.names;
      // covers, 34_vill.js), as far as its cell, the home and the home street let it
      return { gx, gz, x, z, y, R: kind ? Math.round(R * 1.12) : this.vilR(T, gx, gz, x, z, R, ham), kind, b, style, cu, layout, seed, wall: kind > 0 && layout !== 'grid' && h(6) < st.wallP, geo: geo || '',
        ve: kind ? '' : Vern.of(T, gx, gz, cu, b, h), name: N[0][Math.floor(h(8) * N[0].length)] + N[1][Math.floor(h(9) * N[1].length)], plan: null };
    }
  },
  // ---- a settlement stands where people would have put it ----
  // to reach the level of its ring within the grade of its class (Terr.mkLink: the same count of steps)
  linkOff(Rf, y) { return ROAD.side0 + 10 - Rf - 8 * (LINK_FA + LINK_RING - 1 + Math.ceil((Math.abs(y - LG) + 2) / LINK_U)); },
  geoSite(T, gx, gz) {
    const h = k => hash2(gx, gz, T.s + 700 + k), hx = T.lx / 2, hz = T.lz / 2, X0 = gx * ST_G, Z0 = gz * ST_G;
    // a cell out in the open sea holds nothing, unless an island lies in it
    const isl = T.isles(X0, Z0, X0 + ST_G, Z0 + ST_G);
    if (!isl.length) { let wet = true; for (let j = 0; j <= 2 && wet; j++) for (let i = 0; i <= 2; i++) if (T.geoE(X0 + i * ST_G / 2, Z0 + j * ST_G / 2) > -.008) { wet = false; break; } if (wet) return null; }
    const near = Math.max(Math.abs(gx - Math.floor(hx / ST_G)), Math.abs(gz - Math.floor(hz / ST_G))) <= 1, r = h(0);
    const RK = this.rank(T, gx, gz);
    let kind = RK[0];
    const CEN = RK[2] >= 2 && !near;
    let E = null;   // (the places beside it, asked for when a spot will do)
    for (; kind >= 0; kind--) for (const grow of kind === 1 ? TOWN_LAND : kind === 2 && T.gw >= CITY_GW ? CITY_LAND : ST_ONE) {
      const ham = RK[1] && !kind ? 1 : 0;
      const hs = kind === 2 && (RK[2] >= 3 || grow === 'large') ? .7 + .3 * h(1) : h(1);
      let R = ham ? Math.round(110 + h(1) * 45) : Math.round(([150, 250, 400][kind] + hs * [80, 110, 130][kind]) * (kind ? 1.2 : 1) * (grow === 'large' ? 1 : grow));
      // side of its cell lets it be
      const CR = kind === 2; if (CR && (gz === 0 || gz === -1)) R = Math.min(R, Math.floor(((gz ? ST_G - 130 : ST_G - SLOT - 150) - ST_SK - RD_RING - RD_CLS[3].w - RD_CLS[3].sk + HS_BAND - 2) / 2.12));
      if (kind === 1 && grow > 1 && (gz === 0 || gz === -1)) R = Math.min(R, Math.floor(((gz ? ST_G - 130 : ST_G - SLOT - 150) - ST_SK) / 2.12));
      const Rs = R + ST_SK, C = [], has = {}, bd = (x, z) => (E || (E = this.earlier(T, gx, gz))).length ? this.band(E, x, z, kind ? Math.round(R * 1.12) : this.vilR(T, gx, gz, x, z, R, ham), kind) : null;
      // how far from its middle the place holds the land beside the home street: a city counts its ring with the earthwork
      const Rf = Math.round(R * 1.12), Kh = CR ? Math.max(Rs, Rf + RD_RING + RD_CLS[3].w + RD_CLS[3].sk - HS_BAND) : Rs, lnk = CR && gz === -1 && Math.abs(gx - Math.floor(hx / ST_G)) <= 2;
      for (let tr = 0; tr < (CEN ? ST_CEN_TRY : ST_GEO_TRY); tr++) {
        const x = Math.round(gx * ST_G + Rs + h(2 + tr * 16) * (ST_G - 2 * Rs)); let z = Math.round(gz * ST_G + Rs + h(3 + tr * 16) * (ST_G - 2 * Rs));
        let off = 0; if (z + Kh > -130 && z - Kh < SLOT + 150) { z = gz >= 0 ? SLOT + 150 + Kh : -130 - Kh; off = gz >= 0 ? 64 : -64; }
        if (Math.hypot(x - hx, z - hz) < Rs + 260) continue;
        let c = this.look(T, x, z, R, kind, bd);
        if (CR && off) for (let k = 1; k <= 2 && !c && z + k * off >= gz * ST_G + Rs && z + k * off <= (gz + 1) * ST_G - Rs; k++) c = this.look(T, x, z + k * off, R, kind, bd);
        if (c && lnk) { const z2 = Math.max(this.linkOff(Rf, c.y), gz * ST_G + Rs); if (z2 < c.z) c = this.look(T, x, z2, R, kind, bd) || c; }
        if (c) { C.push(c); has[c.t] = 1; }
        if (tr < 2) for (let k = 0; k < 2; k++) {
          const p = T.geoPull(x, z, k, R + (k ? 30 : 60), 900); if (!p || p[0] < gx * ST_G + Rs || p[0] > (gx + 1) * ST_G - Rs || p[1] < gz * ST_G + Rs || p[1] > (gz + 1) * ST_G - Rs) continue;
          if (p[1] + Kh > -130 && p[1] - Kh < SLOT + 150 || Math.hypot(p[0] - hx, p[1] - hz) < Rs + 260) continue;
          const q = this.look(T, p[0], p[1], R, kind, bd); if (q) { C.push(q); has[q.t] = 1; }
        }
        if (tr < 2) {
          let p = T.geoPull(x, z, 1, R + 10, ST_G); for (let it = 0; it < 4 && p; it++) { p = T.geoPull(p[0], p[1], 0, R + 50, ST_G); if (p) p = T.geoPull(p[0], p[1], 1, R + 10, ST_G); }
          if (p && p[0] >= X0 + Rs && p[0] <= X0 + ST_G - Rs && p[1] >= Z0 + Rs && p[1] <= Z0 + ST_G - Rs && !(p[1] + Kh > -130 && p[1] - Kh < SLOT + 150) && Math.hypot(p[0] - hx, p[1] - hz) >= Rs + 260) {
            const q = this.look(T, p[0], p[1], R, kind, bd); if (q) { C.push(q); has[q.t] = 1; }
          }
        }
      }
      for (const I of isl) {
        let cx = I.x, cz = I.z, rr = I.r; if (I.sub) for (const q of I.sub) if (q[2] > (rr === I.r ? 0 : rr)) { cx = q[0]; cz = q[1]; rr = q[2]; }
        if (rr < R * .8) continue; cx = Math.round(clamp(cx, X0 + Rs, X0 + ST_G - Rs)); cz = Math.round(clamp(cz, Z0 + Rs, Z0 + ST_G - Rs));
        if (cz + Kh > -130 && cz - Kh < SLOT + 150 || Math.hypot(cx - hx, cz - hz) < Rs + 260) continue;
        const q = this.look(T, cx, cz, R, kind, bd); if (q) { C.push(q); has[q.t] = 1; }
      }
      if (!C.length) continue;
      let tot = 0; for (const t in ST_GEO) if (has[t]) tot += ST_GEO[t];
      let p = h(10) * tot, want = C[0].t; for (const t in ST_GEO) if (has[t]) { p -= ST_GEO[t]; if (p < 0) { want = t; break; } }
      if (!CEN && (want === 'mount' && h(11) < .4 || want === 'plain' && kind && h(11) < .3)) continue;
      let best = null; for (const c of C) if (c.t === want && (!best || c.sc > best.sc)) best = c;
      const o = this.dress(T, gx, gz, h, kind, best.x, best.z, R, best.y, want, ham); if (o) { o.sea = best.sea; o.isl = best.isl; if (RK) { o.ord = RK[2]; if (ham) o.ham = 1; } return o; }
    }
    return null;
  },
  // what the spot (x, z) offers to a settlement of radius R: { t: river | coast | lake | mount | plain, sc: how good, y: its level } or null
  // (nine spots of ten are no place, and the land of a spot is 31 columns: so each column is asked only while the answer is open. What can
  // no longer be level enough, too far from level, on a slope that is no mountain's, is left at once; the ring round it is asked when the
  // spot itself will do; the places beside it (bd, a function: each asks for its own neighbours first) last of all. The answer is the same)
  look(T, x, z, R, kind, bd) {
    const v0 = T.natC(x, z); if (v0 < WL + 1.5 || T.gco < .002 || T.cragBy && T.cragBy(x, z, R + 20)) return null; const gtd = T.gtd;
    const m0 = T.m, grw = T.grw, rb = T.grd < 1e8 ? T.geoDist(x, z) - grw : T.geoDist(x, z) - 25, mt = m0 > .2;
    const lim0 = [34, 44, 56][kind], tol = ST_TOL[kind], need = ST_LVL * 20, vs = [];
    let lo = v0, hi = v0, sum = v0, n = 1, wet = 0, steep = 0, ws = 0, wl = 0, ring = 0;
    for (let i = 1; i < 21; i++) {
      const a = i * 2.4, rr = i < 9 ? R * .55 : R, v = T.natC(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
      if (T.m > .2) steep++;
      if (!mt && steep && steep + 20 - i <= 5) return null;
      if (v < WL + 1.5) { wet++; if (i < 9 && wet > 2 || wet > 7) return null; }
      else { if (v < lo) lo = v; if (v > hi) hi = v; sum += v; n++; let k = vs.length; vs.push(v); while (k > 0 && vs[k - 1] > v) { vs[k] = vs[k - 1]; k--; } vs[k] = v; }
      if (hi - lo > lim0 * (mt || steep + 20 - i > 5 ? 2.4 : 1)) return null;
      // (the most of them that lie within the tolerance of one level, and all that are still to come: too few)
      let most = 0; for (let p = 0, q = 0; q < vs.length; q++) { while (vs[q] - vs[p] > tol * 2) p++; if (q - p + 1 > most) most = q - p + 1; }
      if (most + 20 - i < need) return null;
    }
    const hill = mt || steep > 5, rel = hi - lo; if (rel > lim0 * (hill ? 2.4 : 1) || !hill && steep) return null;
    // (the water a place lies over is that of the last spot of the ring: a lake up in the hills has a level of its own. So that spot is first)
    const rv = [], ask = i => { const a = i * TAU / 10 + .26, v = rv[i] = T.natC(x + Math.cos(a) * (R + 70), z + Math.sin(a) * (R + 70)); if (v < WL - .5) { rv[i] = 0; if (T.sea || T.gco < 0) ws++; else wl++; } };
    ask(9); const wy = WL + 4; let y = Math.max(wy, Math.round(sum / n));
    const flat = y => { let lv = 0; for (const v of vs) if (Math.abs(v - y) <= tol) lv++; return lv >= need; };
    if (!flat(y)) return null;
    for (let i = 0; i < 9; i++) ask(i); for (let i = 0; i < 10; i++) ring += rv[i];
    let t = ws >= 2 ? 'coast' : rb > R + 6 && rb < R + 110 ? 'river' : wl >= 3 ? 'lake' : hill ? 'mount' : 'plain';
    if (t !== 'mount' && (mt || steep)) return null; const I = T.isle(x, z);
    if (I) { if (t === 'mount' && (mt || steep || rel > lim0)) return null; t = 'island'; }
    else if (ws >= 2 && rb > R + 6 && rb < R + 160) t = 'mouth';
    else if (ws >= 2) {
      const f = D => { let k = 0; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; if (T.geoE(x + Math.cos(a) * D, z + Math.sin(a) * D) < 0) k++; } return k / 24; };
      if (Math.min(f(R + 1800), f(R + 3300)) < .3) t = 'bay';
    } else if (t === 'river' && gtd < R + 140) t = 'conf';
    const lim = lim0 * (t === 'mount' ? 2.4 : 1); if (rel > lim) return null;
    // (within the levels the places beside it leave: judged at the level of its own land first, and at the moved one too)
    const b = bd && bd(x, z); if (b) { if (b[1] < Math.max(b[0], wy)) return null; const y1 = clamp(y, Math.max(b[0], wy), b[1]); if (y1 !== y) { y = y1; if (!flat(y)) return null; } }
    const val = ring && 10 - ws - wl ? ring / (10 - ws - wl) - sum / n : 0;
    const sc = -rel / lim - wet * .06 + (t === 'river' || t === 'conf' ? 1 - Math.abs(rb - R - 40) / 80 : t === 'coast' || t === 'island' ? ws / 10 : t === 'mouth' ? 1 + ws / 10 - Math.abs(rb - R - 40) / 160 : t === 'bay' ? .8 + ws / 10 : t === 'lake' ? wl / 10 : t === 'mount' ? clamp(val / 60, -1, 1) : 0);
    return { x, z, t, sc, y, sea: ws >= 2 ? 1 : 0, isl: I ? I.id : 0 };
  },
  // Terr.at hook: inside a settlement the ground is levelled at s.y (with a smooth skirt around). Returns true when it applied.
  pad(T, x, z, h) {
    T._std = 0; const s = this.at(T, x, z);
    if (T._std) { T._std = 0; T.nat(x, z); }
    if (!s) return false;
    const dx = x - s.x, dz = z - s.z, Ro = s.R + ST_SK; if (dx > Ro || dx < -Ro || dz > Ro || dz < -Ro) return false;
    if (s.kind === 0) return Vill.pad(T, s, x, z, h);
    return Weave.pad(T, s, x, z, h);
  },
  label(T, x, z) { const s = this.at(T, x, z); if (!s || Math.hypot(x - s.x, z - s.z) >= s.R) return ''; const sh = s.plan && Venue.at(s.plan, x, z), gg = !sh && s.plan && Garage.at(s.plan, x, z); if (gg) return tr('🅿️ Многоэтажная парковка · {0## этаж|# этажа|# этажей|# этажа}', '🅿️ Multi-storey car park · {0## level|# levels}', gg.K + 1); return sh ? Venue.name(sh.kind) + ' · ' + Venue.hours(sh.kind) : ST_KIND_UI[s.kind][1] + ' ' + ST_KIND_UI[s.kind][0] + ' ' + s.name + (s.ve ? ' ' + VERN_BY[s.ve].e : s.cu ? ' ' + CULT_BY[s.cu].e : '') + (s.plan && s.plan.zoneAt ? ' · ' + (q => q.e + ' ' + q.nm)(Urban.at(s.plan, x, z)) : ''); },

  // ---- rasterising a volume into a block column ----
  wallId(v, side, u, len, yy) {
    const fh = v.fh, fy = yy % fh, f = (yy / fh) | 0, mid = len >> 1;
    let dd = 99; if (side === v.door && !f) { if (v.gt) for (const g of v.gt) dd = Math.min(dd, Math.abs(u - mid - g)); else dd = Math.abs(u - mid); }
    if (dd < 99 && yy <= v.dh) { if (dd <= v.dw && yy < v.dh) return 0; if (dd <= v.dw + 1) return v.w2; }
    const acc = v.acc;
    if (acc === 3) {
      if (u === 0 || u === len - 1) return v.w2;
      if (fy >= 1 && fy < fh - 3) return u % 6 === 0 ? v.w2 : hash2(u / 6 | 0, f * 4 + side, v.seed) < .12 ? v.lit : v.gl;
      return v.wl;
    }
    if (v.gl && u >= 2 && u < len - 2) {
      let wp = v.wp, ww = v.ww, ws = v.ws, wh = v.wh; if (v.gf && !f) { wp += 3; ww = wp - 2; ws = 2; wh = v.gs || 8; }
      const n = Math.max(1, Math.floor((len - 4 + wp - ww) / wp)), m0 = 2 + ((len - 4 - (n * wp - (wp - ww))) >> 1), p = u - m0;
      if (p >= 0 && p < n * wp) {
        const pu = p % wp, door = dd <= v.dw + 2;
        if (!door && fy >= ws && fy < ws + wh) { if (pu < ww) return hash2(p / wp | 0, f * 4 + side, v.seed) < .09 ? v.lit : v.gl; if (acc === 8 && (pu === ww || pu === wp - 1)) return v.w2; }
      }
    }
    if (acc === 1) { if (u === 0 || u === len - 1 || (yy && fy === 0) || (f && (u % 8 === 0 || ((u >> 3) & 1 && (u & 7) === (fy * 8 / fh | 0))))) return v.w2; }
    else if (acc === 2) { if (u === 0 || u === len - 1 || fy === fh - 1) return v.w2; }
    else if (acc === 4) { if (u === 0 || u === len - 1) return v.w2; }
    else if (acc === 5) { if (yy < 3) return v.w2; }
    else if (acc === 6) { if (u % 4 === 0 && f) return v.w2; }
    else if (acc === 7) { if (fy === fh - 3 && u % 4 === 1) return v.w2; }
    else if (acc === 8) { if (yy < 2) return v.w2; }
    else if (acc === 9) { if (u % 6 === 0 || u === len - 1 || fy === fh - 1 || yy === 0) return v.w2; }
    return v.wl;
  },
  // the opening of the doorway of a volume, cleared after everything else of the column is drawn (as wallId / Arch.wall open it)
  door(v, gy, X0, Z0, X1, Z1, put) {
    const d = v.door; if (d < 0 || v.lo || (v.F && (v.F.pr || (v.f0 | 0)))) return;
    const hz = !(d & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, mid = len >> 1, gs = v.gt && !v.F ? v.gt : [0], yb = gy + v.y0, wx = d === 1 ? v.x1 : v.x0, wz = d === 2 ? v.z1 : v.z0;
    for (const g of gs) for (let u = mid + g - v.dw; u <= mid + g + v.dw; u++) {
      if (u < 0 || u >= len) continue; const x = hz ? v.x0 + u : wx, z = hz ? wz : v.z0 + u; if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
      for (let y = 0; y < v.dh && y < v.h; y++) put(x, yb + y, z, 0);
    }
  },
  vol(v, gy, X0, Z0, X1, Z1, put) {
    if (v.lo) return; if (v.sh) return Vern.draw(v, gy, X0, Z0, X1, Z1, put);
    const F = v.F, o = v.o, dp = F ? F.dp | 0 : 0, e = o > dp ? o : dp, ex0 = v.x0 - o, ex1 = v.x1 + o, ez0 = v.z0 - o, ez1 = v.z1 + o;
    if (v.x1 + e < X0 || v.x0 - e > X1 || v.z1 + e < Z0 || v.z0 - e > Z1) return;
    const yb = gy + v.y0, yr = yb + v.h, lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, alongX = v.gx != null ? !!v.gx : lx >= lz, rt = v.rt, k = v.k;
    const half = ((alongX ? lz : lx) + 2 * o) / 2, drop = Math.floor(Vern.rise(v, o, half)), ridge = Math.floor(Vern.rise(v, half, half)), cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, dr = Math.min(lx, lz) / 2, ap = v.ap == null ? 15 : v.ap, ge = v.ge | 0, gl = alongX ? lz : lx;
    for (let z = Math.max(Z0, v.z0 - e); z <= Math.min(Z1, v.z1 + e); z++) for (let x = Math.max(X0, v.x0 - e); x <= Math.min(X1, v.x1 + e); x++) {
      const dx = Math.min(x - v.x0, v.x1 - x), dz = Math.min(z - v.z0, v.z1 - z), ins = dx >= 0 && dz >= 0, edge = ins && (dx === 0 || dz === 0);
      if (edge) {
        const side = z === v.z0 ? 0 : x === v.x1 ? 1 : z === v.z1 ? 2 : 3, u = side & 1 ? z - v.z0 : x - v.x0, len = side & 1 ? lz : lx;
        if (F) { for (let yy = 0; yy < v.h; yy++) { const id = Arch.wall(v, F, side, u, len, yy); if (id) put(x, yb + yy, z, id); } }
        else for (let yy = 0; yy < v.h; yy++) { const id = this.wallId(v, side, u, len, yy); if (id) put(x, yb + yy, z, id); }
        put(x, yb - 1, z, v.y0 || (F && F.pr) ? v.fl : v.wl);
      } else if (ins) {
        if (v.fl) put(x, yb - 1, z, v.fl);
        if (v.slab) for (let yy = v.fh - 1; yy < v.h; yy += v.fh) put(x, yb + yy, z, v.sl); else if (rt === 'flat') put(x, yr - 1, z, v.sl);
      } else if (dp) {
        const side = dx >= 0 ? (z < v.z0 ? 0 : 2) : dz >= 0 ? (x > v.x1 ? 1 : 3) : -1;
        if (side >= 0 && ap >> side & 1) { const d = -(side & 1 ? dx : dz); if (d <= dp) { const u = side & 1 ? z - v.z0 : x - v.x0, len = side & 1 ? lz : lx; for (let yy = 0; yy < v.h; yy++) { const id = Arch.out(v, F, side, u, len, yy, d); if (id) put(x, yb + yy, z, id); } } }
      }
      if (x < ex0 || x > ex1 || z < ez0 || z > ez1) continue;
      if (rt === 'flat') { if (edge) { const mer = v.mer ? ((x + z) >> 1) & 1 : 1; for (let p = 0; p < v.par; p++) if (mer || p < v.par - 1) put(x, yr + p, z, v.rid === v.sl ? v.wl : v.pid || v.rid); } }
      else if (rt === 'gable') {
        const d = alongX ? Math.min(z - ez0, ez1 - z) : Math.min(x - ex0, ex1 - x), a0 = Math.min(ridge, Math.floor(Vern.rise(v, d, half))), b0 = Math.min(ridge, Math.max(a0, Math.floor(Vern.rise(v, d + 1, half)) - 1));
        let a = a0, b = b0, rid = v.rid;
        if (v.sd) { const L2 = (alongX ? lx : lz) / 2 + o, c = Math.abs(alongX ? x - cx : z - cz); a += Vern.sag(v, Math.max(0, c - 1) / L2); b = Math.max(a, b + Vern.sag(v, c / L2)); }   // (each course reaches down to the one beside it)
        if (v.bb && o && (alongX ? x === ex0 || x === ex1 : z === ez0 || z === ez1)) rid = v.bb;
        const end = ins && (alongX ? x === v.x0 || x === v.x1 : z === v.z0 || z === v.z1);
        if (!(ge && end)) for (let y = a; y <= b; y++) put(x, yr - drop + y, z, rid);
        if (end) {
          const w = alongX ? z - v.z0 : x - v.x0, dw = Math.min(w, gl - 1 - w), top = yr - drop + a, pk = yr - drop + ridge;
          let hi = top; if (ge === 1) hi = Math.min(pk + 2, yr - drop + Math.floor((Math.floor(dw / 3) * 3 + 3 + o) * k) + 1); else if (ge === 2) hi = dw * 3.2 >= gl ? pk + 3 : Math.min(pk, yr + Math.floor((Math.floor(dw / 2) * 2 + 2) * k * .55)); else if (ge === 3) hi = pk + 2;
          for (let y = yr; y < hi; y++) put(x, y, z, F ? Arch.gable(v, F, w, gl, y - yr, hi - yr, pk - yr) : v.wl);
          if (ge) put(x, hi, z, v.w2);
        }
      } else if (rt === 'hip') {
        const d = Math.min(x - ex0, ex1 - x, z - ez0, ez1 - z); let a = Math.floor(d * k), b = Math.max(a, Math.floor((d + 1) * k) - 1);
        if (a >= v.cap) { if (a < v.cap + Math.max(1, k)) put(x, yr - drop + v.cap, z, v.rid); continue; }
        if (b > v.cap) b = v.cap;
        const up = v.lift && d < 2 && (x - ex0 < 3 || ex1 - x < 3) && (z - ez0 < 3 || ez1 - z < 3) ? 1 : 0;
        for (let y = a; y <= b; y++) put(x, yr - drop + y + up, z, v.rid);
      } else if (rt === 'dome') {
        const dd = Math.hypot(x - cx, z - cz); if (ins && !edge) put(x, yr - 1, z, v.sl);
        if (dd <= dr) { const a = Math.sqrt(dr * dr - dd * dd), b = dd + 1 <= dr ? Math.sqrt(dr * dr - (dd + 1) * (dd + 1)) : 0; for (let y = Math.floor(b); y <= Math.floor(a); y++) put(x, yr + y, z, v.rid); }
        else if (edge) put(x, yr, z, v.wl);
      }
    }
  },
  // Land.gen hook: streets, squares and car parks keep wild plants out (roots and low limbs of a giant tree that stands outside the town)
  // (33_meet.js: a way is kept clear as high as who passes on it needs, a footway to MEET.walk; sf marks the ground of the place
  // that takes the cover of its land, levelled or not)
  keep(L, X0, Z0, kp, clr, sf) {
    const T = L.T, s = this.at(T, X0, Z0);
    if (!s || s.x + s.R < X0 || s.x - s.R > X0 + 15 || s.z + s.R < Z0 || s.z - s.R > Z0 + 15) return;
    const P = this.plan(L, s), m = P.m, S = P.S, { ROAD, WALK, PLAZA, LINE, PATH, LOT } = SM, N = sf && Meet.on(T) ? Meet.tab(s.kind === 0) : null;
    for (let k = 0; k < 16; k++) { const lz = Z0 + k - P.oz; if (lz < 0 || lz >= S) continue; for (let i = 0; i < 16; i++) {
      const lx = X0 + i - P.ox; if (lx < 0 || lx >= S) continue; const v = m[lz * S + lx];
      if (v === ROAD || v === WALK || v === PLAZA || v === LINE || v === PATH || v === LOT) kp[k << 4 | i] = s.y + (N ? N[v][0] : clr);
      else if (N && N[v][2]) sf[k << 4 | i] = 1;
    } }
    if (typeof Circus !== 'undefined') Circus.keep(P, s, X0, Z0, kp);
    if (typeof Sport !== 'undefined') Sport.keep(P, s, X0, Z0, kp);
  },
  draw(L, X0, Z0, put) {
    const T = L.T, X1 = X0 + 15, Z1 = Z0 + 15, s = this.at(T, X0, Z0);
    if (!s || s.x + s.R < X0 || s.x - s.R > X1 || s.z + s.R < Z0 || s.z - s.R > Z1) return;
    const P = this.plan(L, s), m = P.m, S = P.S, gy = s.y, B = L.B, I = P.I, sf = P.sf, R = P.wallR, { FIELD, FIELD2, WATER, YARD, PARK, ROAD, PATH, LINE, WALK } = SM;
    for (let z = Z0; z <= Z1; z++) { const lz = z - P.oz; if (lz < 0 || lz >= S) continue; for (let x = X0; x <= X1; x++) {
      const lx = x - P.ox; if (lx < 0 || lx >= S) continue; const v = m[lz * S + lx];
      if (R) {
        const d = Math.hypot(x - s.x, z - s.z) - R;
        if (d > -2 && d <= 2 && v !== ROAD && v !== PATH && v !== LINE && v !== WALK && v !== SM.KEEP) { for (let y = gy - 1; y < gy + 18; y++) put(x, y, z, I.wallC); if ((d > 1 || d <= -1) && ((x >> 1) + (z >> 1)) & 1) { put(x, gy + 18, z, I.wallC); put(x, gy + 19, z, I.wallC); } continue; }
      }
      if (!v) continue;
      if (sf[v]) put(x, gy - 1, z, P.pv && P.pv.length && Plaza.pave(P, x, z, v) || sf[v]);
      if (v === WATER) { put(x, gy - 1, z, B.water); put(x, gy - 2, z, B.water); put(x, gy - 3, z, B.sand); }
      else if (v === FIELD) { if (x & 1) { const h = 2 + (hash2(x, z, 31) * 2 | 0); for (let y = 0; y < h; y++) put(x, gy + y, z, I.wheat, true); } }
      else if (v === FIELD2) { if (x % 4 === 0 && z & 1) put(x, gy, z, I.veg, true); }
      else if (v === YARD || v === PARK) {
        const r = hash2(x, z, s.seed + 7), cl = vnoise(x / 9, z / 9, s.seed + 19);
        if (s.b !== 1 && s.b !== 2) {
          if (cl > .68 && r < .14) { put(x, gy, z, B.stem, true); put(x, gy + 1, z, B.flower[(r * 5000 | 0) % 6], true); }
          else if (v === PARK && cl < .26 && r < .045) {
            const lf = s.b === 4 ? B.aleaf[r * 9 | 0] : s.b === 5 ? B.pleaf : B.leaf[(r * 16 | 0) & 3];
            put(x, gy, z, lf, true); if (r < .02) put(x, gy + 1, z, lf, true);
          } else if (r < .065) put(x, gy, z, B.tuft, true);
        } else if (s.b === 0 && r < .06) put(x, gy, z, B.tuft, true);
      }
    } }
    if (P.ug) Under.draw(L, P, X0, Z0, put);
    const g = P.grid.get((Math.max(0, Z0 - P.bz) >> 5) * 1024 + (Math.max(0, X0 - P.bx) >> 5)); if (!g) return;
    // what a volume draws outside its own box (its roof, its eaves, what stands out of its front) never enters the inside of another volume
    const own = Dwell.roomy(L) ? v => (x, y, z, id, f) => {
      if (x < v.x0 || x > v.x1 || z < v.z0 || z > v.z1 || y >= gy + v.y0 + v.h) for (const o of g.b) for (const q of o.vols) if (q !== v && !q.lo && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y >= gy + q.y0 && y < gy + q.y0 + q.h - 1) return;
      put(x, y, z, id, f);
    } : () => put;
    for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) for (const v of b.vols) this.vol(v, gy, X0, Z0, X1, Z1, own(v));
    for (const b of g.x) { if (b[3] < X0 || b[0] > X1 || b[5] < Z0 || b[2] > Z1) continue; for (let z = Math.max(Z0, b[2]); z <= Math.min(Z1, b[5]); z++) for (let x = Math.max(X0, b[0]); x <= Math.min(X1, b[3]); x++) for (let y = b[1]; y <= b[4]; y++) if (!b[8] || Vern.solid(b[8], x, y, z, b)) put(x, gy + y, z, b[6]); }
    const tq = this.trees(L, P, s, g, gy, X0, Z0, X1, Z1, put), drs = this.doors(L, g);
    if (g.u) for (const u of g.u) Sp.under(L, u, X0, Z0, X1, Z1, tq, () => u.y);   // the undergrowth of the land on the ground of the place (33_meet.js)
    if (typeof Detail !== 'undefined' && Detail.on(T)) { const e = Detail.pad(P); for (const b of g.b) if (b.x1 + e >= X0 && b.x0 - e <= X1 && b.z1 + e >= Z0 && b.z0 - e <= Z1) Detail.draw(P, s, b, gy, X0, Z0, X1, Z1, put); }
    if (s.b !== 2) for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) this.nature(L, P, s, b, gy, X0, Z0, X1, Z1, tq, drs);
    for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) for (const v of b.vols) this.door(v, gy, X0, Z0, X1, Z1, put);
    for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) Dwell.draw(P, b, gy, X0, Z0, X1, Z1, put);
    for (const b of g.b) if (b.shop && b.x1 + 10 >= X0 && b.x0 - 10 <= X1 && b.z1 + 10 >= Z0 && b.z0 - 10 <= Z1) { Venue.draw(b.shop.inn || (b.shop.inn = Venue.inner(P, b.shop)), gy, X0, Z0, X1, Z1, put); }
  },
  // Living nature woven into city facades: climbing ivy & flowering creepers (wisteria/bougainvillea/roses), wall-hugging bushes & mossy eaves
  natPal(L, P, s) {
    if (P._nI) return P._nI;
    const b = s.b, st = s.style || 'euro';
    const vine = b === 4 ? L.bid(MAT.leaves, '#a83b28') : b === 1 ? L.bid(MAT.leaves, '#385c48') : b === 3 ? L.bid(MAT.leaves, '#23682b') : L.bid(MAT.leaves, '#2e6b34');
    const vine2 = b === 4 ? L.bid(MAT.leaves, '#d9782e') : b === 1 ? L.bid(MAT.leaves, '#567d66') : L.bid(MAT.leaves, '#488c3e');
    const bloom = b === 5 ? L.bid(MAT.leaves, '#f29cc2')
      : st === 'medit' || st === 'tropic' ? L.bid(MAT.leaves, '#e04882')
      : st === 'asian' ? L.bid(MAT.leaves, '#9c6ade')
      : st === 'adobe' ? L.bid(MAT.leaves, '#f09b2e')
      : L.bid(MAT.leaves, '#de4d3c');
    const bloom2 = L.bid(MAT.leaves, st === 'medit' ? '#9c6ade' : '#f5eedc');
    return P._nI = { vine, vine2, bloom, bloom2, pot: L.bid(MAT.roof, '#b5553a'), snow: L.B ? L.B.snow : P.I.white };
  },
  nature(L, P, s, b, gy, X0, Z0, X1, Z1, put, drs) {
    const stName = s.style || 'euro';
    const lush = (s.b === 3 || s.b === 5 || s.b === 7 || s.b === 8 ? 1.25 : s.b === 1 ? .5 : 1)
      * (stName === 'rustic' || stName === 'euro' || stName === 'medit' || stName === 'tropic' || stName === 'asian' ? 1.15 : stName === 'modern' ? .5 : .85);
    const bHash = n => hash2((b.x0 * 31 + b.z0) | 0, n, (s.seed ^ 0x47a91) | 0);
    if (bHash(0) > Math.min(.86, .64 * lush)) return;
    const N = this.natPal(L, P, s), S = P.S, m = P.m, pal = L.pal;
    const flCol = bHash(3) < .5 ? N.bloom : N.bloom2, hasBloom = s.b !== 1 && bHash(4) < .65;
    const inDoor = (x, z) => { for (const r of drs) if (x >= r[0] - 2 && x <= r[2] + 2 && z >= r[1] - 2 && z <= r[3] + 2) return true; return false; };
    const mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
    const cell = (v, sd, u, d) => sd === 0 ? [v.x0 + u, v.z0 - d] : sd === 1 ? [v.x1 + d, v.z0 + u] : sd === 2 ? [v.x0 + u, v.z1 + d] : [v.x0 - d, v.z0 + u];
    const isSolidWall = (v, sd, u, len, yy) => {
      if (yy < 0 || yy >= v.h) return false;
      const id = v.F ? Arch.wall(v, v.F, sd, u, len, yy) : this.wallId(v, sd, u, len, yy);
      return !!id && id !== v.gl && id !== v.lit && !(pal[id] && pal[id][0] === MAT.glass);
    };

    for (const v of b.vols) {
      if (v.lo || (v.F && v.F.pr) || v.y0 > 2 || v.h < 9 || v.gt || v.sh) continue;
      if (v.x1 + 2 < X0 || v.x0 - 2 > X1 || v.z1 + 2 < Z0 || v.z0 - 2 > Z1) continue;
      const lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1;
      for (let sd = 0; sd < 4; sd++) {
        if (v.pw >> sd & 1) continue;
        const len = sd & 1 ? lz : lx;
        if (len < 8) continue;
        // Quick column overlap check for this facade
        const cA = cell(v, sd, 0, 1), cB = cell(v, sd, len - 1, 2);
        if (Math.max(cA[0], cB[0]) < X0 || Math.min(cA[0], cB[0]) > X1 || Math.max(cA[1], cB[1]) < Z0 || Math.min(cA[1], cB[1]) > Z1) continue;

        // 1. Climbing ivy & flowering creepers ascending corners & solid piers (soft=true so doors, gutters & balconies always take precedence)
        const nVines = 1 + (len > 18 ? 1 : 0) + (len > 32 && lush > 1 ? 1 : 0);
        for (let vi = 0; vi < nVines; vi++) {
          const vh = hash2(v.seed | 0, sd * 17 + vi * 5 + 300, 911);
          if (vh > .58 * lush) continue;
          const corner = vi === 0 && vh < .32;
          const a0 = clamp(corner ? (vh < .16 ? 1 : len - 2) : Math.floor((.18 + .64 * hash2(v.seed | 0, sd * 11 + vi + 330, 911)) * len), 1, len - 2);
          const baseC = cell(v, sd, a0, 1);
          if (inDoor(baseC[0], baseC[1])) continue;
          const mk = mask(baseC[0], baseC[1]);
          const onSoft = mk === SM.YARD || mk === SM.PARK || mk === 0;
          const onWalk = mk === SM.WALK || mk === SM.PLAZA;
          if (!onSoft && !(onWalk && corner)) continue;

          const maxH = Math.min(v.h, Math.round(v.h * (.5 + .5 * hash2(v.seed | 0, sd * 13 + vi + 350, 911))));
          let curA = a0;
          for (let yy = 0; yy <= maxH; yy++) {
            if (yy > 2 && yy % 3 === 0) {
              const drift = hash2(v.seed + yy, sd * 7 + vi, 917) < .5 ? -1 : 1, na = clamp(curA + drift, 0, len - 1);
              if (isSolidWall(v, sd, na, len, yy)) curA = na;
            }
            const span = (onSoft && yy < 4) ? 1 : (yy >= 11 ? 1 + (hash2(curA, yy, v.seed) < .45 ? 1 : 0) : 0);
            for (let da = -span; da <= span; da++) {
              const ua = curA + da; if (ua < 0 || ua >= len) continue;
              const p1 = cell(v, sd, ua, 1);
              if (p1[0] < X0 || p1[0] > X1 || p1[1] < Z0 || p1[1] > Z1) continue;
              if (inDoor(p1[0], p1[1]) || !isSolidWall(v, sd, ua, len, yy)) continue;
              if (da !== 0 && hash2(ua * 13, yy, v.seed) > .62) continue;
              const hCell = hash2(ua + yy * 19, sd + vi, v.seed | 0);
              put(p1[0], gy + v.y0 + yy, p1[1], hasBloom && yy >= 4 && hCell < .2 ? flCol : hCell < .52 ? N.vine : N.vine2, true);
            }
          }
        }

        // 2. Lush foundation shrubs & flowering hedges wrapping house walls in yards, parks & green wedges
        for (let u = 2; u < len - 2; u += 4) {
          const sh = hash2(v.seed + u * 7, sd + 410, 911);
          if (sh > .36 * lush) continue;
          const p1 = cell(v, sd, u, 1), p2 = cell(v, sd, u, 2);
          if (inDoor(p1[0], p1[1]) || inDoor(p2[0], p2[1])) continue;
          const mk1 = mask(p1[0], p1[1]), mk2 = mask(p2[0], p2[1]);
          if (!(mk1 === SM.YARD || mk1 === SM.PARK || mk1 === 0)) continue;
          const bh = 2 + ((sh * 97) % 3 | 0);
          for (let du = -1; du <= 1; du++) {
            const uu = clamp(u + du, 1, len - 2), q1 = cell(v, sd, uu, 1);
            if (q1[0] < X0 || q1[0] > X1 || q1[1] < Z0 || q1[1] > Z1 || inDoor(q1[0], q1[1])) continue;
            const topY = bh - (du !== 0 ? 1 : 0);
            for (let yy = 0; yy <= topY; yy++) put(q1[0], gy + v.y0 + yy, q1[1], yy === topY && du === 0 && hasBloom && sh < .2 ? flCol : N.vine, true);
            if (s.b === 1) put(q1[0], gy + v.y0 + topY + 1, q1[1], N.snow, true);
          }
          if ((mk2 === SM.YARD || mk2 === SM.PARK || mk2 === 0) && p2[0] >= X0 && p2[0] <= X1 && p2[1] >= Z0 && p2[1] <= Z1) {
            for (let yy = 0; yy <= Math.max(1, bh - 2); yy++) put(p2[0], gy + v.y0 + yy, p2[1], hasBloom && sh > .22 && yy > 0 ? flCol : N.vine2, true);
          }
        }
      }
    }
  },
  // run across the square)
  drv(v, vil, ped) { return v === SM.ROAD || v === SM.LINE || v === SM.LOT || !ped && v === SM.PLAZA || vil && v === SM.PATH; },
  // crosses the square (q.thru, 34_weave.js): there the mask alone tells the carriageway
  offSq(P, x, z) { const q = P.sqp; return !q || q.thru || !this.inSq(P, x, z, 5); },
  // room: how many nodes of open ground there are around each node of a W×W grid in every direction (a chamfer distance in nodes).
  // The ground of a circus, the lawns of the games and the stalls of a fair are found with it: the first two by the generator, in a
  // worker too (Settle.keep), so it lives here, in the worker's part, and not with the fairs of the page.
  room(open, W) {
    const D = new Float32Array(W * W); for (let q = 0; q < D.length; q++) D[q] = open[q] ? 1e9 : 0;
    const f = (q, o, w) => { if (D[o] + w < D[q]) D[q] = D[o] + w; };
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const q = z * W + x; if (!D[q]) continue; if (x) f(q, q - 1, 1); else D[q] = Math.min(D[q], 1); if (z) { f(q, q - W, 1); if (x) f(q, q - W - 1, 1.41); if (x < W - 1) f(q, q - W + 1, 1.41); } else D[q] = Math.min(D[q], 1); }
    for (let z = W - 1; z >= 0; z--) for (let x = W - 1; x >= 0; x--) { const q = z * W + x; if (!D[q]) continue; if (x < W - 1) f(q, q + 1, 1); else D[q] = Math.min(D[q], 1); if (z < W - 1) { f(q, q + W, 1); if (x < W - 1) f(q, q + W + 1, 1.41); if (x) f(q, q + W - 1, 1.41); } else D[q] = Math.min(D[q], 1); }
    return D;
  },
  // is (x, z) on the square the plan gave a street round, or within m cells of it
  inSq(P, x, z, m) { const q = P.sqp; return !!q && (q.t === 'disc' ? Math.hypot(x - q.x, z - q.z) <= q.r + m : Weave.inSq(q, x, z, m)); },
  // is the cell a carriageway of the plan (the apron of the centrepiece of a village is dirt too, and no street: P.mid)
  way(P, vil, x, z) { const lx = x - P.ox, lz = z - P.oz, S = P.S; if (lx < 0 || lz < 0 || lx >= S || lz >= S || !this.drv(P.m[lz * S + lx], vil, true)) return false; const q = vil && P.mid; return !(q && (x - q[0]) * (x - q[0]) + (z - q[1]) * (z - q[1]) <= 169); },
  // the put of a planted tree: over a carriageway it leaves out what is lower than ST_CLEAR; null for a tree whose trunk would stand near a carriageway
  clear(P, s, t, put, limb) {
    const vil = s.kind === 0;
    if (t.cw === undefined) { const rr = t.rr || 12, k = limb ? ST_TRUNK : 0; let c = this.way(P, vil, t.x, t.z) ? 2 : 0;
      for (let dz = -k; dz <= k && !c; dz++) for (let dx = -k; dx <= k; dx++) if (dx * dx + dz * dz <= k * k && this.way(P, vil, t.x + dx, t.z + dz)) { c = 2; break; }
      for (let dz = -rr; dz <= rr && !c; dz++) for (let dx = -rr; dx <= rr; dx++) if (this.way(P, vil, t.x + dx, t.z + dz)) { c = 1; break; } t.cw = c; }
    const T = P.L && P.L.T; if (t.rb === undefined) t.rb = !T || Rail.by(T, t.x + .5, t.z + .5, t.rr || 12) === null ? 0 : Rail.by(T, t.x + .5, t.z + .5, ST_TRUNK) === null ? 1 : 2;   // (a railway through the town: no trunk on its bed, no limb over the trains)
    if (t.rb === 2) return null; if (t.rb) { const p0 = put; put = (x, y, z, b, f) => { const h = Rail.by(T, x + .5, z + .5); if (h === null || y > h + RL_CLR || y < h) p0(x, y, z, b, f); }; }
    if (!t.cw) return put; if (t.cw === 2) return null;
    const y1 = t.y + ST_CLEAR, tx = t.x, tz = t.z;
    return (x, y, z, b, f) => { if (y < y1 && (limb || (x - tx) * (x - tx) + (z - tz) * (z - tz) > 25) && this.way(P, vil, x, z)) return; put(x, y, z, b, f); };
  },
  // the ways out of the doors of a bucket of the plan: four cells before each, kept free as high as a person and a half
  doors(L, g) {
    const drs = []; if (Dwell.roomy(L)) for (const o of g.b) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo && v.y0 <= 3) {
      drs.push(this.doorRect(v, L.T));
    }
    return drs;
  },
  // The trees of one bucket of the plan, written cell by cell into X0..X1, Z0..Z1: each clear of the ways (Settle.clear), of the
  // insides of the houses of the bucket and of the way out of their doors. ONE function for the exact voxels (Settle.draw) and for
  // the far levels of cubes (Settle.lodTrees), so a tree of a street is the same tree at every distance. st: a stamp, when the
  // caller goes over several buckets (a tree is listed in every bucket it reaches into) and each tree is to be written once.
  // Returns the put that keeps out of the houses (the undergrowth of the bucket uses it too).
  trees(L, P, s, g, gy, X0, Z0, X1, Z1, put, st) {
    const drs = this.doors(L, g);
    const tq = Dwell.roomy(L) && g.t.length && g.b.length ? (x, y, z, b, f) => { for (const o of g.b) if (x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) for (const v of o.vols) if (!v.lo && x >= v.x0 && x <= v.x1 && z >= v.z0 && z <= v.z1 && y >= gy + v.y0 && y < gy + v.y0 + v.h) return; put(x, y, z, b, f); } : put;
    const tpOf = t => { const rs = drs.filter(r => !(t.x >= r[0] - 1 && t.x <= r[2] + 1 && t.z >= r[1] - 1 && t.z <= r[3] + 1)); return rs.length ? (x, y, z, b, f) => { if (y < gy + 14) for (const r of rs) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return; tq(x, y, z, b, f); } : tq; };
    for (const t of g.t) { if (st) { if (t._t === st) continue; t._t = st; } const pt = this.clear(P, s, t, tpOf(t), true); if (pt) this.tree(L, t, X0, Z0, X1, Z1, pt); }
    return tq;
  },
  // The trees of the settlements over a far tile of cubes (Land.lodTrees, the levels the plan of a town is read on: cubes of 0.4 and
  // 0.8 m), through the put of that tile: the far level counts their cells into its cubes exactly as it does for the trees of the
  // wild. They were two boxes each (a trunk and a cube of leaves), so in a village a far tile showed cubes for crowns beside the
  // spruces of the forest drawn branch by branch (docs/ARCHITECTURE.md "One law of sight": one function draws a thing at every level).
  lodTrees(L, X0, Z0, size, put) {
    if ((L.opt.hole || (L.T && L.T._fastHz)) && this.farOn) return;   // (a preview reads the record of a town, which holds no trees: Settle.lodBox)
    const X1 = X0 + size - 1, Z1 = Z0 + size - 1;
    for (const s of this.over(L.T, X0, Z0, X1, Z1, [])) {
      const P = this.plan(L, s), st = ++this.stamp;
      for (let bz = Math.max(0, Z0 - P.bz) >> 5; bz <= Math.max(0, Z1 - P.bz) >> 5; bz++) for (let bx = Math.max(0, X0 - P.bx) >> 5; bx <= Math.max(0, X1 - P.bx) >> 5; bx++) {
        const g = P.grid.get(bz * 1024 + bx); if (g && g.t.length) this.trees(L, P, s, g, s.y, X0, Z0, X1, Z1, put, st);
      }
    }
  },
  tree(L, t, X0, Z0, X1, Z1, put) {
    const rr = t.rr || 12; if (t.x + rr < X0 || t.x - rr > X1 || t.z + rr < Z0 || t.z - rr > Z1) return;
    if (t.sp) return Sp.draw(L, t, X0, Z0, X1, Z1, put);
    const B = L.B, T = L.T, H = t.H, b = t.b, lf = b === 8 && T.gw >= CAP_LEAF_GW ? treeId(L, L.bid(MAT.leaves, CAP_LEAF[t.k % 3])) : L.sleaf(t);
    if (t.palm) { for (let y = 0; y <= H; y++) put(t.x, t.y + y, t.z, B.pbark); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + t.seed, n = 6 + (i & 1) * 2; for (let j = 1; j <= n; j++) put(t.x + Math.round(Math.cos(a) * j), t.y + H + 1 - Math.round(j * j * .09), t.z + Math.round(Math.sin(a) * j), B.tleaf[i & 1], true); } }
    else if (b === 1) { for (let y = 0; y < H; y++) { put(t.x, t.y + y, t.z, B.bark); if (y > 3) { const r = Math.round((H - y) * .28 + ((y & 3) < 2 ? 1 : 0)); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r) put(t.x + dx, t.y + y, t.z + dz, (y & 3) === 3 ? B.snowleaf : B.leaf[2], true); } } }
    else Flora.draw(T.tree(t, b === 6 ? 'acacia' : b === 3 ? 'jungle' : t.k === 2 ? 'birch' : 'leafy'), X0, Z0, X1, Z1, put, t.k === 2 && b !== 6 && b !== 3 ? B.bark2 : B.bark, () => lf, 1, true);
  },

  // ---- far tiles ----
  // Land.buildLod hook: recolour the surface samples that fall on streets, squares and fields
  lodSurf(L, X0, Z0, step, N, sf) {
    const x1 = X0 + N * step, z1 = Z0 + N * step, far = this.farOk(X0, Z0, step) || !!(L.opt.hole || (L.T && L.T._fastHz));
    for (const s of this.over(L.T, X0 - step, Z0 - step, x1, z1, [])) {
      if (far) { this.farSurf(this.far(L, s), X0, Z0, step, N, sf); continue; }
      const P = this.plan(L, s), S = P.S, m = P.m;
      for (let k = 0; k < N; k++) { const lz = Math.floor(Z0 + (k - 1) * step + step / 2) - P.oz; if (lz < 0 || lz >= S) continue; for (let i = 0; i < N; i++) { const lx = Math.floor(X0 + (i - 1) * step + step / 2) - P.ox; if (lx < 0 || lx >= S) continue; const id = P.lf[m[lz * S + lx]]; if (id) sf[k * N + i] = id; } }
    }
  },
  // big: 0 — first-level tiles (full detail), 1 — second level (one roof box), 2 — third level (one box per volume, in the roof colour)
  lodBox(L, X0, Z0, size, big, box, qb, step) {
    const fastPrev = !!(L.opt.hole || (L.T && L.T._fastHz));
    for (const s of this.over(L.T, X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      if ((big || fastPrev) && this.farOn) { this.farBox(this.far(L, s), s, X0, Z0, size, big || 1, box, qb); continue; }
      const P = this.plan(L, s), gy = s.y, st = ++this.stamp, I = P.I;
      const bx0 = Math.max(0, X0 - P.bx) >> 5, bz0 = Math.max(0, Z0 - P.bz) >> 5, bx1 = Math.max(0, X0 + size - 1 - P.bx) >> 5, bz1 = Math.max(0, Z0 + size - 1 - P.bz) >> 5;
      for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) {
        const g = P.grid.get(bz * 1024 + bx); if (!g) continue;
        for (const b of g.b) { if (b._t === st) continue; b._t = st; if (b.x1 < X0 || b.x0 >= X0 + size || b.z1 < Z0 || b.z0 >= Z0 + size) continue; for (const v of b.vols) { this.lodVol(v, gy, X0, Z0, big, box, qb, I); if (!big && step) this.lodWin(v, gy, X0, Z0, size, step, box, qb, I); } }
        if (!big) {
          for (const b of g.x) if (b[7] && b[7] !== st + 1) { b[7] = st + 1; box(qb, b[0] - X0, gy + b[1], b[2] - Z0, b[3] + 1 - X0, gy + b[4] + 1, b[5] + 1 - Z0, b[6]); }
        }
      }
      if (P.wallR && big < 2) { const R = P.wallR, stp = big ? 16 : 6, n = Math.ceil(TAU * R / stp), h = stp / 2 + 1; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.round(s.x + Math.cos(a) * R), z = Math.round(s.z + Math.sin(a) * R); if (x < X0 - h || z < Z0 - h || x >= X0 + size + h || z >= Z0 + size + h) continue; const v = P.m[(z - P.oz) * P.S + x - P.ox]; if (v === SM.ROAD || v === SM.PATH || v === SM.LINE) continue; box(qb, x - h - X0, gy, z - h - Z0, x + h - X0, gy + 18, z + h - Z0, I.wallC); } }
    }
  },
  // ---- the far look of a town (docs/WORLDGEN.md phase 6) ----
  // record are the tiles the plan drew, byte for byte (tools/gen.test.mjs golden, far tiles; tools/farrec.test.mjs).
  farOn: true,
  farOk(X0, Z0, step) { return this.farOn && step > 4 && !(step & 7) && !(X0 & 3) && !(Z0 & 3); },
  fkey(s) { return (Math.floor(s.x / ST_G) + 32768) * 65536 + (Math.floor(s.z / ST_G) + 32768); },
  far(L, s) {
    if (s.fr && s.fr.pal === L.pal) return s.fr;
    const T = L.T, k = this.fkey(s), got = T._fr && T._fr.get(k);
    let r = got;
    if (!r) { r = this.farRec(L, s, this.planFar(L, s)); (T._fr || (T._fr = new Map())).set(k, r); if (T._frOut) T._frOut.push([k, r]); }
    // kept for the last towns seen (a record of a city is a few hundred KB): an older one is made or asked for again
    const keep = this.farKeep(); this.frl.push(s); while (this.frl.length > keep) this.frl.shift().fr = null;
    if (T._fr.size > 2 * keep) for (const q of T._fr.keys()) { if (T._fr.size <= 2 * keep) break; if (q !== k) T._fr.delete(q); }
    return s.fr = this.farUse(L, r);
  },
  frl: [],
  farKeep() { return typeof Mem !== 'undefined' && Mem.small() ? 16 : 48; },
  // the record of plan P: plain data, no ids of this land
  farRec(L, s, P) {
    const pal = [], pk = new Map(), key = id => { if (!id) return 0; let i = pk.get(id); if (i === undefined) { pal.push(L.pal[id]); pk.set(id, i = pal.length); } return i; };
    const S = P.S, ox4 = Math.ceil(P.ox / 4) * 4, oz4 = Math.ceil(P.oz / 4) * 4, W4 = Math.floor((P.ox + S - 1 - ox4) / 4) + 1, H4 = Math.floor((P.oz + S - 1 - oz4) / 4) + 1, m4 = new Uint8Array(W4 * H4);
    for (let j = 0; j < H4; j++) for (let i = 0; i < W4; i++) m4[j * W4 + i] = P.m[(oz4 + 4 * j - P.oz) * S + ox4 + 4 * i - P.ox];
    const lf = Array.from(P.lf, key), bi = new Map(), B = [], V = [];
    const vol = v => ({ lo: v.lo ? 1 : 0, y0: v.y0, h: v.h, x0: v.x0, z0: v.z0, x1: v.x1, z1: v.z1, fh: v.fh, band: v.band ? 1 : 0, sh: v.sh | 0, gl: v.gl ? 1 : 0, acc: v.acc, ws: v.ws, wh: v.wh, wl: key(v.wl), rt: v.rt, gx: v.gx, k: v.k, cap: v.cap, o: v.o, rid: key(v.rid) });
    const grid = [];
    // (the buckets of the buildings as the index of the whole plan holds them, planFinishG, in its order: a plan that stopped at
    // 'built' has no index yet, and the record of a town is the same whichever plan it was made from)
    const G = new Map(); for (const b of P.bld) { const m = b.shop ? 10 : 0; for (let bz = Math.max(0, b.z0 - m - P.bz) >> 5; bz <= Math.max(0, b.z1 + m - P.bz) >> 5; bz++) for (let bx = Math.max(0, b.x0 - m - P.bx) >> 5; bx <= Math.max(0, b.x1 + m - P.bx) >> 5; bx++) { const k = bz * 1024 + bx; let a = G.get(k); if (!a) G.set(k, a = []); a.push(b); } }
    for (const [g, c] of G) { const l = [g]; for (const b of c) { let i = bi.get(b); if (i === undefined) { i = B.length; bi.set(b, i); B.push([b.x0, b.z0, b.x1, b.z1, V.length, b.vols.length]); for (const v of b.vols) V.push(vol(v)); } l.push(i); } if (l.length > 1) grid.push(l); }
    // the wall of the second far level (the third draws none): the points that do not stand on a street
    const w1 = []; if (P.wallR) { const R = P.wallR, stp = 16, n = Math.ceil(TAU * R / stp); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.round(s.x + Math.cos(a) * R), z = Math.round(s.z + Math.sin(a) * R), v = P.m[(z - P.oz) * S + x - P.ox]; if (v === SM.ROAD || v === SM.PATH || v === SM.LINE) continue; w1.push(x, z); } }
    return { y: s.y, ox4, oz4, W4, H4, m4, lf, bx: P.bx, bz: P.bz, grid, B, V, w1, wc: key(P.I.wallC), gl: key(P.I.lodGlass), pal };
  },
  // a record made ready for land L: its colours as L's ids
  farUse(L, r) {
    const id = [0]; for (const c of r.pal) id.push(L.bid(c[0], c[1]));
    const V = r.V.map(v => Object.assign({}, v, { wl: id[v.wl], rid: id[v.rid] })), grid = new Map(); for (const l of r.grid) grid.set(l[0], l.slice(1));
    return { pal: L.pal, r, lf: r.lf.map(i => id[i]), V, grid, I: { lodGlass: id[r.gl] }, wc: id[r.wc], seen: new Int32Array(r.B.length), st: 0 };
  },
  farSurf(F, X0, Z0, step, N, sf) {
    const r = F.r, m4 = r.m4, W4 = r.W4, H4 = r.H4, lf = F.lf;
    for (let k = 0; k < N; k++) { const j = (Z0 + (k - 1) * step + step / 2 - r.oz4) / 4; if (j < 0 || j >= H4) continue; for (let i = 0; i < N; i++) { const q = (X0 + (i - 1) * step + step / 2 - r.ox4) / 4; if (q < 0 || q >= W4) continue; const id = lf[m4[j * W4 + q]]; if (id) sf[k * N + i] = id; } }
  },
  farBox(F, s, X0, Z0, size, big, box, qb) {
    const r = F.r, gy = r.y, st = ++F.st, B = r.B, V = F.V;
    const bx0 = Math.max(0, X0 - r.bx) >> 5, bz0 = Math.max(0, Z0 - r.bz) >> 5, bx1 = Math.max(0, X0 + size - 1 - r.bx) >> 5, bz1 = Math.max(0, Z0 + size - 1 - r.bz) >> 5;
    for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) {
      const g = F.grid.get(bz * 1024 + bx); if (!g) continue;
      for (const i of g) { if (F.seen[i] === st) continue; F.seen[i] = st; const b = B[i]; if (b[2] < X0 || b[0] >= X0 + size || b[3] < Z0 || b[1] >= Z0 + size) continue; for (let n = b[4]; n < b[4] + b[5]; n++) this.lodVol(V[n], gy, X0, Z0, big, box, qb, F.I); }
    }
    if (big < 2) { const w = r.w1, h = 16 / 2 + 1; for (let i = 0; i < w.length; i += 2) { const x = w[i], z = w[i + 1]; if (x < X0 - h || z < Z0 - h || x >= X0 + size + h || z >= Z0 + size + h) continue; box(qb, x - h - X0, gy, z - h - Z0, x + h - X0, gy + 18, z + h - Z0, F.wc); } }
  },
  // The windows of a building on the first far levels (cubes of `step` cells: 0.4 and 0.8 m). A far level owes the look of what it
  // stands for as long as a feature is larger than its cube (docs/ARCHITECTURE.md "One law of sight"): a wall with windows is not a
  // bare box. The windows are READ from the function that writes the exact wall (Arch.wall / wallId), one row of a storey: no second
  // rule of where a window is. A run of glass is a pane one cell in front of the wall; glass apart by less than a cube is one pane
  // (the pier between is smaller than the cube), a pane smaller than half a cube is not shown; a lit window is a lit pane.
  lodWin(v, gy, X0, Z0, size, step, box, qb, I) {
    if (v.lo || !v.gl) return;
    const F = v.F; if (F && F.pr) return;
    const fh = v.fh, lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, yb = gy + v.y0, n = Math.floor(v.h / fh), f0 = v.f0 | 0, nfa = v.nf || Math.round(v.h / fh) + f0;
    const slab = !!v.band, join = step > 2 ? step : 2, min = step / 2;
    for (let side = 0; side < 4; side++) {
      const ax = !(side & 1), len = ax ? lx : lz, w = side === 0 ? v.z0 - 1 : side === 1 ? v.x1 + 1 : side === 2 ? v.z1 + 1 : v.x0 - 1;   // the line of cells in front of this wall
      if (ax ? w < Z0 || w >= Z0 + size : w < X0 || w >= X0 + size) continue;
      const o = ax ? v.x0 : v.z0, O = ax ? X0 : Z0, u0 = Math.max(0, O - o), u1 = Math.min(len - 1, O + size - 1 - o); if (u1 < u0) continue;
      for (let f = 0; f < n; f++) {
        let ws, wh;
        if (F) { Arch.bay(v, F, len, 0, f + f0, nfa); ws = Arch.ws; wh = Arch.wh; }
        else if (v.acc === 3) { ws = 1; wh = fh - 4; }
        else if (v.gf && !f) { ws = 2; wh = v.gs || 8; }
        else { ws = v.ws; wh = v.wh; }
        if (!(wh >= min) || ws + wh > fh) continue;
        const yy = f * fh + ws, y0 = yb + yy, y1 = y0 + wh;
        let a = -1, e = -1, lit = 0, gls = 0;
        const pane = () => {
          if (a >= 0 && e - a + 1 >= min && (!slab || lit)) {
            const id = lit * 2 > gls ? v.lit : I.lodGlass, p = o + a - O, q = o + e + 1 - O;
            if (ax) box(qb, p, y0, w - Z0, q, y1, w + 1 - Z0, id); else box(qb, w - X0, y0, p, w + 1 - X0, y1, q, id);
          }
          a = -1; lit = 0; gls = 0;
        };
        for (let u = u0; u <= u1; u++) {
          const id = F ? Arch.wall(v, F, side, u, len, yy) : this.wallId(v, side, u, len, yy), l = id === v.lit; if (!l && id !== v.gl) continue;
          if (a >= 0 && (slab ? u - e > 1 || l !== lit > 0 : u - e > join)) pane();   // (a wall all of glass is a slab of glass already: only its lit windows are panes)
          if (a < 0) a = u; e = u; gls++; if (l) lit++;
        }
        pane();
      }
    }
  },
  lodVol(v, gy, X0, Z0, big, box, qb, I) {
    if (v.lo && !big) return;
    const yb = gy + v.y0, yr = yb + v.h, x0 = v.x0 - X0, z0 = v.z0 - Z0, x1 = v.x1 + 1 - X0, z1 = v.z1 + 1 - Z0, fh = v.fh;
    if (v.sh && big < 2) return this.lodRound(v, yb, yr, x0, z0, x1, z1, big, box, qb);
    if (big === 2) { const pitched = v.rt === 'gable' || v.rt === 'hip' || v.rt === 'dome'; box(qb, x0, yb, z0, x1, yr + (pitched ? Math.min(v.cap, Math.min(x1 - x0, z1 - z0) * .3 * (v.rt === 'dome' ? 1 : v.k)) : 0), z1, pitched ? v.rid : v.acc === 3 ? I.lodGlass : v.wl); return; }
    if (!big && v.band && v.gl) { const a = v.acc === 3 ? 1 : v.ws, b = v.acc === 3 ? fh - 3 : v.ws + v.wh; for (let y = 0; y < v.h; y += fh) { box(qb, x0, yb + y, z0, x1, yb + y + a, z1, v.wl); box(qb, x0, yb + y + a, z0, x1, yb + y + b, z1, I.lodGlass); box(qb, x0, yb + y + b, z0, x1, yb + Math.min(v.h, y + fh), z1, v.wl); } }
    else box(qb, x0, yb, z0, x1, yr, z1, v.acc === 3 ? I.lodGlass : v.wl);
    const rt = v.rt, lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, o = v.o;
    if (rt === 'gable' || rt === 'hip') {
      const alongX = v.gx != null ? !!v.gx : lx >= lz, half = (rt === 'hip' ? Math.min(lx, lz) : alongX ? lz : lx) / 2 + o, rise = Math.min(v.cap, half * v.k), n = big ? 1 : rise > 30 ? 4 : 3, top = rise < half * v.k ? rise / v.k : half;
      for (let i = 0; i < n; i++) { const ins = big ? top * .35 - o : top * i / n - o, ix = rt === 'hip' || !alongX ? ins : -o, iz = rt === 'hip' || alongX ? ins : -o; box(qb, x0 + ix, yr + rise * i / n - (i ? 0 : Math.min(2, o)), z0 + iz, x1 - ix, yr + (big ? rise * .6 : rise * (i + 1) / n), z1 - iz, v.rid); }
    } else if (rt === 'dome') { const r = Math.min(lx, lz) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; box(qb, cx - r * .85, yr, cz - r * .85, cx + r * .85, yr + r * .55, cz + r * .85, v.rid); if (!big) box(qb, cx - r * .5, yr + r * .55, cz - r * .5, cx + r * .5, yr + r * .95, cz + r * .5, v.rid); }
  },
  // a round or an eight-sided volume from afar: its wall as a cross of two boxes, its roof as three smaller ones
  lodRound(v, yb, yr, x0, z0, x1, z1, big, box, qb) {
    const D = x1 - x0, i = D * .15, o = v.o, rise = v.rt === 'flat' ? 0 : Math.min(v.cap, (v.sh === 3 ? D * .12 : D / 2 + o) * v.k), H = v.rt === 'dome' ? D * .7 : rise, n = big ? 1 : 3;
    if (!v.nw) { box(qb, x0 + i, yb, z0, x1 - i, yr, z1, v.wl); if (!big) box(qb, x0, yb, z0 + i, x1, yr, z1 - i, v.wl); }
    for (let k = 0; k < n && H > 0; k++) { const s = big ? i : (D / 2 + o) * (k + .5) / (v.cap < 999 ? n * 1.6 : n) * (v.sh === 3 ? .3 : 1) - o; box(qb, x0 + s, yr + H * k / n - (k ? 0 : 1), z0 + s, x1 - s, yr + H * (big ? .6 : (k + 1) / n), z1 - s, v.rid); }
  },
  // BinaryTypedArray codec for Settle.farRec (9 sections)
  farSecs(r) {
    const rtTbl = ['flat', 'gable', 'hip', 'dome'];
    const hdr = Int32Array.from([r.y, r.ox4, r.oz4, r.W4, r.H4, r.bx, r.bz, r.wc, r.gl, r.B.length]);
    const lf = Uint16Array.from(r.lf), palM = new Uint8Array(r.pal.length), palC = new Uint32Array(r.pal.length);
    for (let i = 0; i < r.pal.length; i++) { palM[i] = r.pal[i][0]; palC[i] = parseInt(r.pal[i][1].slice(1), 16) >>> 0; }
    const bArr = new Int32Array(r.B.length * 6);
    for (let i = 0; i < r.B.length; i++) bArr.set(r.B[i], i * 6);
    const nv = r.V.length, vInt = new Int32Array(nv * 17), vFlt = new Float64Array(nv * 3);
    for (let i = 0; i < nv; i++) {
      const v = r.V[i], o = i * 17, rtI = rtTbl.indexOf(v.rt);
      vInt[o] = v.lo; vInt[o + 1] = v.y0; vInt[o + 2] = v.h; vInt[o + 3] = v.x0; vInt[o + 4] = v.z0;
      vInt[o + 5] = v.x1; vInt[o + 6] = v.z1; vInt[o + 7] = v.fh; vInt[o + 8] = v.band | v.sh << 1; vInt[o + 9] = v.gl;
      vInt[o + 10] = v.acc; vInt[o + 11] = v.ws; vInt[o + 12] = v.wh; vInt[o + 13] = v.wl; vInt[o + 14] = v.rid;
      vInt[o + 15] = rtI < 0 ? 0 : rtI; vInt[o + 16] = v.gx == null ? -1 : v.gx ? 1 : 0;
      vFlt[i * 3] = v.k; vFlt[i * 3 + 1] = v.cap; vFlt[i * 3 + 2] = v.o;
    }
    const gFlat = [];
    for (const l of r.grid) { gFlat.push(l.length); for (let i = 0; i < l.length; i++) gFlat.push(l[i]); }
    return [hdr, r.m4, lf, palM, palC, bArr, vInt, vFlt, new Int32Array(gFlat), new Int32Array(r.w1)];
  },
  farFromSecs(secs) {
    const rtTbl = ['flat', 'gable', 'hip', 'dome'];
    const [hdr, m4, lfA, palM, palC, bArr, vInt, vFlt, gFlat, w1A] = secs;
    const pal = new Array(palM.length);
    for (let i = 0; i < palM.length; i++) pal[i] = [palM[i], '#' + palC[i].toString(16).padStart(6, '0')];
    const nB = hdr[9], B = new Array(nB);
    for (let i = 0; i < nB; i++) { const o = i * 6; B[i] = [bArr[o], bArr[o + 1], bArr[o + 2], bArr[o + 3], bArr[o + 4], bArr[o + 5]]; }
    const nV = (vInt.length / 17) | 0, V = new Array(nV);
    for (let i = 0; i < nV; i++) {
      const o = i * 17, gxC = vInt[o + 16];
      const v = {
        lo: vInt[o], y0: vInt[o + 1], h: vInt[o + 2], x0: vInt[o + 3], z0: vInt[o + 4], x1: vInt[o + 5], z1: vInt[o + 6],
        fh: vInt[o + 7], band: vInt[o + 8] & 1, sh: vInt[o + 8] >> 1, gl: vInt[o + 9], acc: vInt[o + 10], ws: vInt[o + 11], wh: vInt[o + 12],
        wl: vInt[o + 13], rt: rtTbl[vInt[o + 15]] || 'flat', gx: gxC < 0 ? undefined : gxC,
        k: vFlt[i * 3], cap: vFlt[i * 3 + 1], o: vFlt[i * 3 + 2], rid: vInt[o + 14],
      };
      V[i] = v;
    }
    const grid = [];
    for (let p = 0; p < gFlat.length;) { const len = gFlat[p++]; const l = new Array(len); for (let i = 0; i < len; i++) l[i] = gFlat[p++]; grid.push(l); }
    return {
      y: hdr[0], ox4: hdr[1], oz4: hdr[2], W4: hdr[3], H4: hdr[4], m4: new Uint8Array(m4), lf: Array.from(lfA),
      bx: hdr[5], bz: hdr[6], grid, B, V, w1: Array.from(w1A), wc: hdr[7], gl: hdr[8], pal,
    };
  },
  packFar(r) { return Lv.pack(1, this.farSecs(r)); },
  unpackFar(buf) { const u = Lv.unpack(buf); return u && u.secs.length >= 10 ? this.farFromSecs(u.secs) : null; },
  // Lightweight palette stand-in when Settle.mkBlock runs on a bare Terr without a Land instance
  planLand(T) {
    if (T._blkL) return T._blkL;
    const pal = [null], pk = new Map(), bid = (m, c) => {
      const k = m + ':' + c; let id = pk.get(k);
      if (id === undefined) { id = pal.length; pal.push([m, c]); pk.set(k, id); }
      return id;
    };
    const B = {
      stone: bid(MAT.stone, '#7d7a76'), dirt: bid(MAT.dirt, '#7a5a3c'), grass: bid(MAT.grass, '#62b046'),
      fgrass: bid(MAT.grass, '#4b9238'), rock: bid(MAT.stone, '#8f8b85'), snow: bid(MAT.plain, '#f2f5f9'),
      sand: bid(MAT.sand, '#e0d0a0'), water: bid(MAT.water, '#3fa9d8'), asph: bid(MAT.concrete, '#4b4d52'),
      walk: bid(MAT.tile, '#c9c4b8'), line: bid(MAT.plain, '#f1eee2'), curb: bid(MAT.concrete, '#8c8c88'),
      bark: bid(MAT.wood, '#5a3d28'), bark2: bid(MAT.wood, '#e6e2d6'),
      leaf: ['#3f8a3a', '#4f9a3c', '#2f6b3a', '#6bb04a', '#f4a6c8'].map(c => bid(MAT.leaves, c)),
      flower: ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088'].map(c => bid(MAT.petal, c)),
      stem: bid(MAT.leaves, '#3f8f3a'), tuft: bid(MAT.leaves, '#57a03e'),
      metal: bid(MAT.metal, '#3a3a40'), glow: bid(MAT.glow, '#ffe9a8'), wall: bid(MAT.plain, '#e9e2d2'), roof: bid(MAT.roof, '#6d4038'),
      tgrass: bid(MAT.grass, '#3fa83c'), agrass: bid(MAT.grass, '#9aa843'), pgrass: bid(MAT.grass, '#86c765'),
      sgrass: bid(MAT.grass, '#b3a94a'), wgrass: bid(MAT.grass, '#4f7a3c'), myc: bid(MAT.grass, '#8f6aa0'),
      snowleaf: bid(MAT.leaves, '#eef3f7'), pbark: bid(MAT.wood, '#8a6a44'), plank: bid(MAT.wood, '#a47b52'), rail: bid(MAT.wood, '#6e4a2e'),
    };
    B.bg = [B.grass, B.snow, B.sand, B.tgrass, B.agrass, B.pgrass, B.sgrass, B.wgrass, B.myc];
    return T._blkL = { _standin: 1, T, inf: false, opt: { gw: T.gw }, pal, bid, B, sleaf: () => B.leaf[0] };
  },
  // Level R ('region', 5.12 km): H_R (40 m lattice) + eps_R, Luby MIS 1-round hashed-priority site resolution, road/rail topology edges
  mkRegion(T, rx, rz, x0, z0, s) {
    const M = Lv.get(T, 'macro', Lv.idx('macro', x0), Lv.idx('macro', z0));
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) Lv.get(T, 'rank', rx + dx, rz + dz);
    return T.withProbe(200, 1, () => {
      const G = 200, N = (s / G) | 0, W = N + 1, hr = new Float32Array(W * W), mr = new Uint8Array(W * W);
      let maxM = 0, maxDs = 0, minH = 1e9, maxH = -1e9;
      for (let v = 0; v < W; v++) {
        const pz = z0 + v * G;
        for (let u = 0; u < W; u++) {
          const px = x0 + u * G, k = v * W + u, h = T.natC(px, pz);
          hr[k] = h; if (h < minH) minH = h; if (h > maxH) maxH = h;
          if (T.m > maxM) maxM = T.m; if (T.ds > maxDs) maxDs = T.ds;
          mr[k] = (h < T.wl ? 1 : 0) | (T.sea ? 2 : 0) | (Math.min(63, Math.round(clamp(T.m, 0, 1) * 63)) << 2);
        }
      }
      const epsR = Math.ceil(24 + 14 * maxDs + 175 * Math.pow(maxM, 1.2) + 80);
      // Gather coarse candidate sites across region + 3*LV_G margin for 1-round Luby MIS conflict resolution
      const cands = [], stKeys = Object.keys(ST_STYLES), g0x = rx * 16, g0z = rz * 16;
      const inHome = (x, z, r) => M.home && x + r >= M.home.x0 && x - r <= M.home.x1 && z + r >= M.home.z0 && z - r <= M.home.z1;
      T.q = 0;
      for (let gz = g0z - 3; gz < g0z + 19; gz++) for (let gx = g0x - 3; gx < g0x + 19; gx++) {
        if (this.kmax(T, gx, gz) < 0) continue;
        const st = this.cell(T, gx, gz).s; if (!st) continue;
        const own = gx >= g0x && gx < g0x + 16 && gz >= g0z && gz < g0z + 16;
        cands.push({
          own, type: 0, tier: 1, ix: gx, iz: gz, x: st.x, z: st.z, y: st.y, r: st.R + ST_SK,
          kind: st.kind, style: Math.max(0, stKeys.indexOf(st.style)), cu: 0, pri: lvHash(T.s, 2, gx, gz, 0, st.kind), st,
          flags: (st.sea ? 1 : 0) | (st.isl ? 2 : 0) | (st.wall ? 4 : 0),
        });
        if (typeof Port !== 'undefined' && Port.regCand) {
          const pc = Port.regCand(T, gx, gz, st); if (pc) { pc.own = own; cands.push(pc); }
        }
      }
      if (typeof Air !== 'undefined' && Air.regCand) {
        for (let az = rz * 4; az < rz * 4 + 4; az++) for (let ax = rx * 4; ax < rx * 4 + 4; ax++) {
          const ac = Air.regCand(T, ax, az);
          if (ac) { ac.own = true; cands.push(ac); }
        }
      }
      for (let fz = Math.floor((z0 - 3 * LV_G) / FORM_G); fz <= Math.floor((z0 + s + 3 * LV_G) / FORM_G); fz++)
        for (let fx = Math.floor((x0 - 3 * LV_G) / FORM_G); fx <= Math.floor((x0 + s + 3 * LV_G) / FORM_G); fx++)
          for (const f of T.forms(fx, fz)) if (f.t === 0) {
            const own = f.x >= x0 && f.x < x0 + s && f.z >= z0 && f.z < z0 + s;
            cands.push({ own, type: 3, tier: 4, ix: fx, iz: fz, x: f.x, z: f.z, y: f.y || f.rim, r: f.R, kind: f.act ? 1 : 0, style: 0, cu: 0, pri: lvHash(T.s, 2, fx, fz, 3, 0), flags: f.vtype | 0 });
          }
      for (let j = 0; j < RARE_LAIR.length; j++) {
        const q = RARE_LAIR[j], G2 = q.G;
        for (let lz = Math.floor((z0 - 3 * LV_G) / G2); lz <= Math.floor((z0 + s + 3 * LV_G) / G2); lz++)
          for (let lx = Math.floor((x0 - 3 * LV_G) / G2); lx <= Math.floor((x0 + s + 3 * LV_G) / G2); lx++) {
            if (lvRnd(T.s, 2, lx, lz, 40 + j, 0) > q.p) continue;
            const px = Math.floor((lx + 0.2 + lvRnd(T.s, 2, lx, lz, 40 + j, 1) * 0.6) * G2);
            const pz = Math.floor((lz + 0.2 + lvRnd(T.s, 2, lx, lz, 40 + j, 2) * 0.6) * G2);
            const h = T.natC(px, pz); if (h < WL0 + 3) continue;
            const own = px >= x0 && px < x0 + s && pz >= z0 && pz < z0 + s;
            cands.push({ own, type: 4, tier: 5, ix: lx, iz: lz, x: px, z: pz, y: Math.floor(h), r: q.r + 40, kind: j, style: 0, cu: 0, pri: lvHash(T.s, 2, lx, lz, 4, j), flags: 0 });
          }
      }
      // 1-round Luby MIS conflict resolution: higher priority wins among overlapping discs
      const wins = [], winSt = new Map();
      const beats = (a, b) => a.tier !== b.tier ? a.tier < b.tier : a.pri !== b.pri ? a.pri > b.pri : (a.ix * 131071 + a.iz) > (b.ix * 131071 + b.iz);
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        if (c.type > 0 && inHome(c.x, c.z, c.r)) continue;
        let ok = true;
        for (let j = 0; j < cands.length; j++) {
          if (i === j) continue;
          const o = cands[j];
          if (c.type === 0 && o.type === 0) continue;
          if (Math.hypot(o.x - c.x, o.z - c.z) < o.r + c.r * 0.5 && beats(o, c)) { ok = false; break; }
        }
        if (!ok) continue;
        if (c.type === 0) winSt.set(c.ix + ':' + c.iz, c);
        if (c.own) wins.push(c);
      }
      const sites = new Float32Array(wins.length * 12);
      for (let i = 0; i < wins.length; i++) {
        const c = wins[i], o = i * 12;
        sites[o] = c.type; sites[o + 1] = c.ix; sites[o + 2] = c.iz; sites[o + 3] = c.x; sites[o + 4] = c.z; sites[o + 5] = c.y;
        sites[o + 6] = c.r; sites[o + 7] = c.kind; sites[o + 8] = c.style; sites[o + 9] = c.cu; sites[o + 10] = c.pri; sites[o + 11] = c.flags;
      }
      // Regional road & rail topology edges (<= 3.2 * ST_G) using stateless lvHash
      const ed = [];
      for (let gz = g0z; gz < g0z + 16; gz++) for (let gx = g0x; gx < g0x + 16; gx++) {
        const A = winSt.get(gx + ':' + gz); if (!A) continue;
        for (let dz = 0; dz <= 3; dz++) for (let dx = dz ? -3 : 1; dx <= 3; dx++) {
          const B = winSt.get((gx + dx) + ':' + (gz + dz)); if (!B) continue;
          const lv = Math.min(A.kind, B.kind), cd = Math.max(Math.abs(dx), dz), d = Math.hypot(B.x - A.x, B.z - A.z);
          if (cd > (lv === 2 ? 3 : 2) || d > ST_G * 3.2) continue;
          if (typeof Roads !== 'undefined' && Roads.sea(T, A.x, A.z, B.x, B.z) > RD_SEA) continue;
          let free = true;
          for (let cz = gz - 1; cz <= gz + dz + 1 && free; cz++) for (let cx = gx + Math.min(0, dx) - 1; cx <= gx + Math.max(0, dx) + 1; cx++) {
            const C = winSt.get(cx + ':' + cz); if (!C || C === A || C === B || C.kind < lv) continue;
            if (Math.max(Math.hypot(C.x - A.x, C.z - A.z), Math.hypot(C.x - B.x, C.z - B.z)) < d) free = false;
          }
          if (!free) continue;
          const cls = lv === 2 ? (A.st.R >= 465 && B.st.R >= 465 ? 4 : 3) : lv + 1;
          const bold = lvRnd(T.s, 3, gx, gz, dx, dz) < RD_BOLD[cls] ? 1 : 0;
          ed.push(0, cls | (bold << 4), gx, gz, gx + dx, gz + dz, A.x, A.z, B.x, B.z);
        }
      }
      // Sub-region rail station-to-station topology edges (<= 3.2 * ST_G)
      for (let sz = 0; sz < 4; sz++) for (let sx = 0; sx < 4; sx++) {
        const tw = [];
        for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
          const c = winSt.get((g0x + sx * 4 + dx) + ':' + (g0z + sz * 4 + dz));
          if (c && c.kind >= 1) tw.push(c);
        }
        if (tw.length < 2) continue;
        tw.sort((a, b) => b.st.R - a.st.R || a.ix - b.ix || a.iz - b.iz);
        if (tw.length > 6) tw.length = 6;
        let mx = 0, mz = 0; for (const t of tw) { mx += t.x; mz += t.z; } mx /= tw.length; mz /= tw.length;
        tw.sort((a, b) => Math.atan2(a.z - mz, a.x - mx) - Math.atan2(b.z - mz, b.x - mx));
        for (let k = 0; k < tw.length; k++) {
          const a = tw[k], b = tw[(k + 1) % tw.length];
          if (Math.hypot(b.x - a.x, b.z - a.z) <= ST_G * 3.2) ed.push(1, 7, a.ix, a.iz, b.ix, b.iz, a.x, a.z, b.x, b.z);
          if (tw.length === 2) break;
        }
      }
      const edges = new Float32Array(ed);
      const meta = Float32Array.from([rx, rz, x0, z0, s, epsR, minH, maxH]);
      return { rx, rz, x0, z0, s, epsR, minH, maxH, meta, hr, mr, sites, edges };
    });
  },
  packRegion(r) { return Lv.pack(1, [r.meta, r.hr, r.mr, r.sites, r.edges]); },
  unpackRegion(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 5) return null;
    const [meta, hr, mr, sites, edges] = u.secs;
    return { rx: meta[0] | 0, rz: meta[1] | 0, x0: meta[2], z0: meta[3], s: meta[4], epsR: meta[5], minH: meta[6], maxH: meta[7], meta, hr, mr, sites, edges };
  },
};
Object.assign(Terr.prototype, {
  regChunk(x, z) { return Lv.get(this, 'region', Lv.idx('region', x), Lv.idx('region', z)); },
  hR(x, z) {
    const R = this.regChunk(x, z), G = 200, W = ((R.s / G) | 0) + 1;
    const fx = clamp((x - R.x0) / G, 0, W - 1.0001), fz = clamp((z - R.z0) / G, 0, W - 1.0001);
    const u = fx | 0, v = fz | 0, tx = fx - u, tz = fz - v, k = v * W + u, hr = R.hr;
    return (hr[k] * (1 - tx) + hr[k + 1] * tx) * (1 - tz) + (hr[k + W] * (1 - tx) + hr[k + W + 1] * tx) * tz;
  },
  epsR(x, z) { return this.regChunk(x, z).epsR; },
});
Lv.def('rank', {
  lv: 'R',
  reads: { macro: 0 },
  pack: r => Settle.packRank(r),
  unpack: b => Settle.unpackRank(b),
  make: (T, i, j) => Settle.mkRank(T, i, j),
});
Lv.def('region', {
  lv: 'R',
  reads: { macro: 0, rank: LV_S.R, region: 3 * LV_G },
  pack: r => Settle.packRegion(r),
  unpack: b => Settle.unpackRegion(b),
  make: (T, i, j, x0, z0, s) => Settle.mkRegion(T, i, j, x0, z0, s),
});
// small palette helpers used by the architect
const L_glass = (I, rnd) => rnd.pick(I.tints);

// ---------- the streets of towns: profiles with lanes, directions and markings ----------
// street of its slot (place fr).
const townFh = fh => Math.max(18, fh + 4);
const tallSt = st => { const fh = townFh(st.fh), k = fh / st.fh, w = st.win; return Object.assign({}, st, { fh, gs: 10, win: [w[0], w[1], Math.round(w[2] * k), Math.round(w[3] * k)] }); };
const LAMP_TOP = { modern: 1, iron: 4, wood: 2, rustic: 2 };
const lampH = (fu, kind) => fu === 'modern' ? [26, 26, 40][kind] : fu === 'wood' ? [17, 21, 23][kind] : fu === 'rustic' ? [16, 21, 21][kind] : [18, 22, 28][kind];
const LAMP_H = () => { const t = k => Math.min(...Object.keys(LAMP_TOP).map(f => lampH(f, k) + LAMP_TOP[f])); return { village: t(0), town: t(1), city: lampH('modern', 2) + 1 }; };
const STOP_R = 36;
const PIT_W = 14;
// how many of the side streets of the old centre are one-way, by the family of the town's culture (a town draws its own share around it)
const STR_OW = { euro: .7, medit: .75, asian: .55, adobe: .65, nordic: .45, brick: .5, modern: .3, rustic: .12, tropic: .3 };
const Street = {
  // piece), lw: lane width, cl: half the gap between the two directions, pk: the parking strip at each kerb, sw: the sidewalk, w: half the asphalt
  mk(c, n, ow, lw, cl, pk, sw) { return { c, n, ow, lw, cl, pk, sw, w: ow ? n * lw / 2 + 1.5 + pk : cl + n * lw + pk, id: 0 }; },
  // the profiles of a village, a town, a city: [main street, street, lane, old one-way lane, one-way street of a pair]
  set(kind, wvs) {
    const M = (...a) => this.mk(...a);
    // narrow sidewalks, the lanes of the old core with none (a lane 2.8 m each way, a one-way lane 3.8 m: still a car and a half)
    if (kind && wvs) return (this._wvs || (this._wvs = [null,
      [M(1, 1, 0, 15, 0, 0, 8), M(1, 1, 0, 14, 0, 0, 5), M(2, 1, 0, 14, 0, 0, 0), M(3, 1, 1, 16, 0, 0, 0), M(1, 2, 1, 15, 0, 0, 5)],
      [M(1, 1, 0, 17, 0, 0, 10), M(1, 1, 0, 15, 0, 0, 6), M(2, 1, 0, 14, 0, 0, 0), M(3, 1, 1, 16, 0, 0, 0), M(1, 2, 1, 15, 0, 0, 6)],
    ]))[kind];
    if (!kind) return this._vln || (this._vln = [M(2, 1, 0, 18, 0, 0, 0), M(2, 1, 0, 16, 0, 0, 0), M(2, 1, 0, 14, 0, 0, 0), M(2, 1, 0, 14, 0, 0, 0), M(2, 1, 0, 16, 0, 0, 0)]);
    return (this._car || (this._car = [null,
      [M(1, 1, 0, 19, 0, 12, 12), M(1, 1, 0, 19, 0, 0, 10), M(2, 1, 0, 14, 0, 0, 6), M(3, 1, 1, 16, 0, 0, 6), M(1, 2, 1, 17, 0, 0, 10)],
      [M(0, 2, 0, 20, 4, 0, 15), M(1, 1, 0, 19, 0, 12, 12), M(2, 1, 0, 15, 0, 0, 6), M(3, 1, 1, 16, 0, 0, 6), M(1, 2, 1, 17, 0, 0, 10)],
    ]))[kind];
  },
  // the same street both ways (a one-way lane that turned out to be a dead end, or the piece the net cannot do without): the width stays
  two(p) { return Object.assign({}, p, { c: p.c === 3 ? 2 : p.c, ow: 0, n: 1, lw: p.w - p.pk, cl: 0 }); },
  // how far right of the middle of the piece lane k drives: two-way k = 0 the inner lane … n − 1 the kerb lane; one-way k = 0 the left … n − 1 the right
  off(p, k) { return p.ow ? (k + .5) * p.lw - p.n * p.lw / 2 : p.cl + (k + .5) * p.lw; },
  // the lane a car keeps to: the kerb lane, on two lanes each way some take the inner one (r: a number of the drive, 0..1)
  lane(p, r) { return this.off(p, p.n > 1 && r > .62 ? p.n - 2 : p.n - 1); },
  v(p) { return [28, 22, 15, 13][p.c]; },
  cost(p) { return [.85, 1, 1.5, 1.25][p.c]; },
  // may a car go along edge e (of Urban.graph: a → b is the way of its piece) leaving node n
  go(e, n) { return e.cc !== Infinity && (!e.p || !e.p.ow || e.a === n); },

  // (a generator: a step of the plan ends after every 16 pieces of the graph, after the graph of every round and after the round, Settle.step)
  *joinG(G, chk) {
    if (typeof Urban === 'undefined' || !G.some(g => g[5] && g[5].ow)) return G;
    for (let it = 0; it < 8; it++) {
      const gg = Urban.graphG(G, chk, 1); let gr; while (!(gr = gg.next()).done) yield 'joints'; const { N, E, main } = gr.value, n = N.length; yield 'joints'; const comp = this.scc(N, E, main);
      const sz = new Map(); for (let i = 0; i < n; i++) if (comp[i] >= 0) sz.set(comp[i], (sz.get(comp[i]) || 0) + 1);
      let big = -1, bs = 0; for (const [k, v] of sz) if (v > bs) { bs = v; big = k; }
      const cut = new Map();
      for (const e of E) if (e.p && e.p.ow && e.gi != null && N[e.a].g === main && (comp[e.a] !== big || comp[e.b] !== big || it === 7)) { let l = cut.get(e.gi); if (!l) cut.set(e.gi, l = []); l.push([e.t0, e.t1]); }
      if (!cut.size) break;
      const out = [];
      G.forEach((g, i) => {
        const l = cut.get(i); if (!l) { out.push(g); return; }
        l.sort((a, b) => a[0] - b[0]); const R = []; for (const r of l) { const q = R[R.length - 1]; if (q && r[0] <= q[1] + 1e-6) q[1] = Math.max(q[1], r[1]); else R.push(r.slice()); }
        const tw = this.two(g[5]), pt = t => [g[0] + (g[2] - g[0]) * t, g[1] + (g[3] - g[1]) * t], piece = (t0, t1, p) => { if (t1 - t0 < 1e-6) return; const a = pt(t0), b = pt(t1); out.push([a[0], a[1], b[0], b[1], g[4], p]); };
        let t = 0; for (const r of R) { piece(t, r[0], g[5]); piece(r[0], r[1], tw); t = r[1]; } piece(t, 1, g[5]);
      });
      G = out; yield 'joints';
    }
    return G;
  },
  // one-way piece that leads nowhere: such edges are driven both ways, until every place of the part `main` can be reached from every other
  fix(N, E, main) {
    if (!E.some(e => e.p && e.p.ow)) return;
    for (let it = 0; it < 8; it++) {
      const comp = this.scc(N, E, main), sz = new Map(); for (let i = 0; i < N.length; i++) if (comp[i] >= 0) sz.set(comp[i], (sz.get(comp[i]) || 0) + 1);
      let big = -1, bs = 0; for (const [k, v] of sz) if (v > bs) { bs = v; big = k; }
      let n = 0;
      for (const e of E) if (e.p && e.p.ow && N[e.a].g === main && (comp[e.a] !== big || comp[e.b] !== big || it === 7)) { const tw = this.two(e.p), k = this.cost(tw) / this.cost(e.p); e.p = tw; if (e.c != null) e.c *= k; if (e.cc != null && e.cc !== Infinity) e.cc *= k; n++; }
      if (!n) break;
    }
  },
  // strongly connected parts of the part `main` of a net (Tarjan without recursion): comp[node] (−1 outside main)
  scc(N, E, main) {
    const n = N.length, idx = new Int32Array(n).fill(-1), low = new Int32Array(n), on = new Uint8Array(n), comp = new Int32Array(n).fill(-1), S = [], C = [];
    let k = 0, nc = 0;
    for (let r = 0; r < n; r++) {
      if (idx[r] >= 0 || N[r].g !== main) continue;
      C.push([r, 0]); idx[r] = low[r] = k++; S.push(r); on[r] = 1;
      while (C.length) {
        const f = C[C.length - 1], v = f[0], es = N[v].e;
        if (f[1] < es.length) {
          const e = E[es[f[1]++]]; if (!this.go(e, v)) continue; const w = e.a === v ? e.b : e.a;
          if (idx[w] < 0) { idx[w] = low[w] = k++; S.push(w); on[w] = 1; C.push([w, 0]); } else if (on[w]) low[v] = Math.min(low[v], idx[w]);
        } else {
          C.pop(); if (C.length) { const u = C[C.length - 1][0]; low[u] = Math.min(low[u], low[v]); }
          if (low[v] === idx[v]) { let w; do { w = S.pop(); on[w] = 0; comp[w] = nc; } while (w !== v); nc++; }
        }
      }
    }
    return comp;
  },

  // (own[cell] = its id): a crossing stays clean.
  paint(o) {
    const { segs, m, S, own, ROAD, LINE } = o, len0 = new Map();
    for (const g of segs) {
      const p = g[7]; if (!p || !p.mk) continue;
      const [ax, az, bx, bz, w] = g, len = g[6], ux = (bx - ax) / len, uz = (bz - az) / len, rx = -uz, rz = ux, L0 = len0.get(p.id) || 0; len0.set(p.id, L0 + len);
      const put = (t, s) => { const x = Math.round(ax + ux * t + rx * s), z = Math.round(az + uz * t + rz * s); if (x < 0 || z < 0 || x >= S || z >= S) return; const q = z * S + x; if (m[q] === ROAD && own[q] === p.id) m[q] = LINE; };
      const line = (s, dash) => { for (let t = 0; t <= len; t += .5) if (!dash || (L0 + t) % 12 < 6) put(t, s); };
      if (p.ow) {
        if (p.mk > 1) for (let k = 1; k < p.n; k++) line(k * p.lw - p.n * p.lw / 2, true);
        // an arrow in every lane where the street passes a multiple of 70 cells (the whole arrow on this piece)
        const at = Math.ceil((L0 + 8) / 70) * 70 - L0; if (at <= len - 8) for (let k = 0; k < p.n; k++) { const s0 = this.off(p, k); for (let t = at - 7; t <= at + 1; t += .5) put(t, s0); for (let j = 0; j <= 4; j++) for (let s = -(4 - j); s <= 4 - j; s += .5) put(at + 1 + j, s0 + s); }
      } else if (p.mk < 2) continue;
      else if (p.n > 1) {
        line(-p.cl + .5, false); line(p.cl - .5, false);
        for (let k = 1; k < p.n; k++) for (const sd of [1, -1]) line(sd * (p.cl + k * p.lw), true);
      } else if (p.lw >= 9) line(0, true);
      if (p.pk && p.mk > 1) for (const sd of [1, -1]) line(sd * (w - p.pk), false);
    }
  },
  // no bus stop). Each bay's two ends are painted. Returns [{ x, z, yaw }] (world cells; yaw the way the nose points: with the traffic of that side)
  bays(o) {
    const { P, segs, m, S, own, ROAD, LINE, WALK, LOT } = o, out = [], at = (x, z) => { x = Math.round(x); z = Math.round(z); return x < 0 || z < 0 || x >= S || z >= S ? -1 : z * S + x; };
    for (const g of segs) {
      const p = g[7]; if (!p || !p.pk || !p.mk) continue;
      const [ax, az, bx, bz, w, sw] = g, len = g[6], ux = (bx - ax) / len, uz = (bz - az) / len, rx = -uz, rz = ux, BL = p.pk >= 12 ? 27 : 23, bh = BL / 2;
      for (const sd of [1, -1]) for (let t = bh + 1.5; t <= len - bh - 1.5; t += BL) {
        let ok = true;
        for (let a = -bh; a <= bh && ok; a += 1) {
          for (let s = w - p.pk + 1; s <= w - .5 && ok; s += 1) { const q = at(ax + ux * (t + a) + rx * s * sd, az + uz * (t + a) + rz * s * sd); if (q < 0 || m[q] !== ROAD || own[q] !== p.id) ok = false; }
          const k = at(ax + ux * (t + a) + rx * (w + 1) * sd, az + uz * (t + a) + rz * (w + 1) * sd), j = at(ax + ux * (t + a) + rx * (w + sw + 1.5) * sd, az + uz * (t + a) + rz * (w + sw + 1.5) * sd);
          if (k < 0 || m[k] !== WALK || j >= 0 && m[j] === LOT) ok = false;
        }
        const s0 = sd * (w - p.pk / 2), x = ax + ux * t + rx * s0, z = az + uz * t + rz * s0;
        if (!ok || P.stops.some(q => Math.hypot(q.x - P.ox - x, q.z - P.oz - z) < STOP_R) || P.zeb.some(q => Math.hypot(q[0] - P.ox - x, q[1] - P.oz - z) < 16)) continue;
        for (const a of [-bh, bh]) for (let s = w - p.pk; s <= w - .5; s += .5) { const q = at(ax + ux * (t + a) + rx * s * sd, az + uz * (t + a) + rz * s * sd); if (q >= 0 && m[q] === ROAD && own[q] === p.id) m[q] = LINE; }
        const fwd = p.ow || sd > 0;
        out.push({ x: P.ox + x, z: P.oz + z, yaw: Math.atan2(ux, uz) + (fwd ? 0 : Math.PI) });
      }
    }
    return out;
  },
};
