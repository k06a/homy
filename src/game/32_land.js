// ---------- endless world core: seed facts, caches & voxel tree column contract ----------
// Holds the numbers of the streaming and of the worker pool, Facts, and class Land core state, VoxTree accessors (Step 3 column
// summaries, Step 6 mip packing, Step 7 VoxEditTree), neighbour slot worlds, palette helpers, and draw passes.
// The worker pool (LodPool) lives in 32_land_pool.js.
// Column generation lives in 32_land_gen.js, far-LOD meshing in 32_land_lod.js, and streaming/light in 32_land_stream.js.
const TILE = 64, FOG_MIN = 500, FOG_MAX = 5000;
// The window of light around the player (LightVol, 35_light.js), cells: w across and h tall with dn of them under the feet; it follows
// the player once they are st cells from where it stood (16 more at speed, when it also leads by 16) or dy cells up or down, on a grid
// of 16. Ten bytes a cell (the texture, its source, the blocks): 31 MB at any quality. A device of a small budget takes a window of
// half the cells and moves it twice as often, so its edge is never nearer to the player than in the large one (w / 2 - st - 16 cells:
// LIGHT_REACH, as far as the light of the sky spreads sideways; Land.lvo, Land.lvm, tools/slim.test.mjs).
const LV = { big: { w: 160, h: 128, dn: 44, st: 32, dy: 32 }, small: { w: 128, h: 96, dn: 36, st: 16, dy: 16 } };
const LVS = Mem.small() ? LV.small : LV.big, LW = LVS.w, LH = LVS.h;
const HZ_UP = 16;
const LODN = 8, LODT = 32, LODKEEP = 2;
const MODQ = { calm: 1500, max: 4000 };
const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const _pad = new Uint16Array(PADN), _cbrk = new Uint16Array(4096), _hs = new Int16Array(18 * 18), _hf = new Float32Array(18 * 18), _ew = new Float32Array(18 * 18), _vg = new Uint8Array(18 * 18), _shc = new Float32Array(18 * 18);
const _sc = new Uint16Array(256), _ss = new Uint16Array(256), _rc = new Uint8Array(256), _mf = new Float32Array(18 * 18 * 2);
const _fl = new Uint8Array(18 * 18), _pl = new Int16Array(18 * 18), _wl = new Uint8Array(18 * 18), _rk = new Uint8Array(18 * 18);
const _bi = new Uint8Array(18 * 18), _bw = new Uint8Array(18 * 18), _sd = new Uint8Array(18 * 18), _se = new Uint8Array(18 * 18), _lf = new Uint8Array(18 * 18);
const _fq = new Float32Array(18 * 18), _rd = new Uint8Array(18 * 18), _rl = new Float32Array(18 * 18), _rt = new Float32Array(18 * 18), _rb = new Float32Array(18 * 18);
const FALL_BED_GW = 140;   // worlds where a cave under the channel of a waterfall leaves its bed (the water of the channel hung over the cave)
const _kp = new Int16Array(256), _cl = new Int16Array(256), _sf = new Uint8Array(256);   // _sf: ground of a place that takes the cover of its land (33_meet.js)
const _dk = new Array(18 * 18).fill(null), _rg = new Uint8Array(18 * 18), _rm = new Float32Array(18 * 18);
const _rr = new Array(18 * 18).fill(null), _rq = new Array(18 * 18).fill(null), _rrl = new Float32Array(18 * 18);
const _rtn = new Float32Array(18 * 18), _rtl = new Float32Array(18 * 18), _rtt = new Float32Array(18 * 18), _rtr = new Array(18 * 18).fill(null);
const _lq = new QuadBuf(), _lt = new QuadBuf();
let _tc = null, _ti = null, _tb = null, _tw = null, _tx = null;
const _mj = [0, 0, 0, 0];

const GENW = { on: true, per: 14, urg: 6, near: 40, tap: null, here: 0, no: 0 };
const LODW = { per: 12, fast: 6, lh: 2, due: .5, far: .5, late: 3, share: .25, owe: 1500 };   // share, owe: the part of a worker's time the far tiles may take while near work waits (Shares)
const TOWN_NEAR = 300, TOWN_AHEAD = 600, TOWN_LEAD = 8, TOWN_FAST = 100, TOWN_SHARE = .5, TOWN_GONE = 800, TOWN_RUSH = 6;
const LOOK = { out: 4, turn: 1, deg: 12, eye: 24, every: .2 };
const HERE_WAIT = { step: .05, max: 30 };
const JOB_OVER = 3;
const HERE_AHEAD = 12;
const AL_UP = 60;
const LEAD = { t: 1.2, max: 192, v0: 12, vref: 40, jump: 3000 };
const RIDE = { step: 16, side: 16, every: 32, old: 1000 };
const WK_CAP = { part: .25, max: 110, rest: 120, idle: 30, low: .3, tight: .7, nap: 20 };
const POOLW = { t0: 1, max: 30, calm: 60 };
const WK_MB = 45;

const FACT_ASK = 3;
const Facts = {
  kinds: {},
  w: null, got: new Map(), ask: new Map(), n: {}, own: 0,
  kind(name, make, take, peek, due) { this.kinds[name] = { make, take: take || null, peek: peek || null, due: due || null }; },
  reset(w) { this.w = w; this.got = new Map(); this.ask = new Map(); this.n = {}; this.own = 0; },
  key(kind, gx, gz, L) { return kind + ' ' + gx + ' ' + gz + (L && L !== this.w ? ' @' + L.pid : ''); },
  drop(kind, gx, gz, L) { this.got.delete(this.key(kind, gx, gz, L)); },
  has(kind, gx, gz) { return this.got.has(this.key(kind, gx, gz)); },
  of(kind) { const o = [], p = kind + ' '; for (const [k, r] of this.got) if (r && k.startsWith(p)) o.push(r); return o; },
  begin() { this.own = 1; },
  by(L, gx, gz) { return Math.max(Math.abs(gx - Math.floor(L.px / ST_G)), Math.abs(gz - Math.floor(L.pz / ST_G))); },
  get(kind, gx, gz, L0, due) {
    if (L0 && L0 !== this.w && L0.inf && !L0.pid) LodPool.use(L0);
    const L = L0 || this.w, own = L === this.w, G = this.got, k = this.key(kind, gx, gz, L), r = G.get(k);
    if (r !== undefined) return r;
    const A = this.ask, K = this.kinds[kind]; if (!L || !L.inf) return undefined;
    if (K.peek) { const q = K.peek(L.T, gx, gz); if (q !== undefined) { G.set(k, q); return q; } }
    const pool = LodPool.use(L);
    if (!pool && A.size) { A.clear(); this.n = {}; }
    if (A.has(k)) return undefined;
    const j = !pool ? 0 : (this.n[kind] | 0) < FACT_ASK ? LodPool.fact(L, kind, gx, gz, due != null ? due : K.due ? K.due(L, gx, gz) : null) : -1;
    if (j > 0) { A.set(k, j); this.n[kind] = (this.n[kind] | 0) + 1; }
    if (j || this.own <= 0) return undefined;
    this.own--; const v = K.make(L.T, gx, gz);
    if (own) return this.put(kind, gx, gz, v);
    G.set(k, v === undefined ? null : v); return G.get(k);
  },
  put(kind, gx, gz, r) {
    if (r === undefined) r = null;
    if (this.got.size > 4000) this.got.clear();
    this.got.set(this.key(kind, gx, gz), r);
    const t = this.kinds[kind].take; if (t) t(this.w.T, gx, gz, r, this.w);
    return r;
  },
  took(m) {
    const L = this.w, own = !!L && m.id === L.pid, k = m.k + ' ' + m.gx + ' ' + m.gz + (own ? '' : ' @' + m.id);
    if (this.ask.get(k) !== m.j) return;
    this.ask.delete(k); this.n[m.k]--;
    if (m.gone) return;
    if (m.err) {
      Guard.fail('Facts.' + m.k, Object.assign(new Error('the ' + m.k + ' of cell ' + m.gx + ',' + m.gz + ': ' + String(m.err).split('\n')[0]), { stack: String(m.err) }));
      this.got.set(k, null); return;
    }
    if (own) return this.put(m.k, m.gx, m.gz, m.r);
    this.got.set(k, m.r === undefined ? null : m.r);
    const t = this.kinds[m.k].take, L2 = t && LodPool.land(m.id);
    if (L2) t(L2.T, m.gx, m.gz, m.r, L2);
  },
};

const seaDue = X => (L, gx, gz) => {
  const B = SEA_B * X, d = Math.max(0, Math.hypot((gx + .5) * B - Sea.cx, (gz + .5) * B - Sea.cz) - B);
  return d > Sea.R ? L.dueAll() : LODW.due + (LODW.late - LODW.due) * d / Sea.R;
};
Facts.kind('sea', (T, gx, gz) => Sea.block(T, SEA_TX, gx, gz), null, null, seaDue(SEA_TX));
Facts.kind('sea4', (T, gx, gz) => Sea.block(T, SEA_TX2, gx, gz), null, null, seaDue(SEA_TX2));
// Lean per-cell metadata piggybacked onto 'rdc' (1 Port.site + 1 Air.site + town road entries, zero recursive T.at calls!)
const cprepMake = (T, gx, gz) => {
  const port = typeof Port !== 'undefined' && Port.ok(T) ? Port.plain(Port.site(T, gx, gz)) : null;
  const rx = gx >> 2, rz = gz >> 2;
  const air = typeof Air !== 'undefined' && Air.ok(T) ? Air.plainField(Air.site(T, rx, rz)) : null;
  let inc = null, ft = null;
  if (typeof Settle !== 'undefined' && Settle.on && typeof Roads !== 'undefined' && Roads.ok(T)) {
    const sc = Settle.cell(T, gx, gz).s;
    if (sc) {
      inc = Roads.into(T, sc).map(e => ({ rk: e.r.key, px: e.r.px, pz: e.r.pz, n: e.r.n, cls: e.cls, end: e.end, x: e.x, z: e.z }));
      ft = Roads.feetInto(T, sc).map(e => ({ rk: e.r.key, px: e.r.px, pz: e.r.pz, n: e.r.n, x: e.x, z: e.z }));
    }
  }
  return { port, rx, rz, air, inc, ft };
};
const cprepTake = (T, gx, gz, r) => {
  if (!r) return;
  const rk = Roads.key(gx, gz);
  (T._cprep || (T._cprep = new Set())).add(rk);
  if (typeof Port !== 'undefined' && Port.take) Port.take(T, gx, gz, r.port);
  if (typeof Air !== 'undefined' && Air.fromPlain && r.rx != null) {
    const ak = Air.key(r.rx, r.rz), M = T._air || (T._air = new Map());
    if (!M.has(ak)) M.set(ak, Air.fromPlain(r.air));
  }
  if ((r.inc || r.ft) && typeof Roads !== 'undefined' && Roads.ok(T)) {
    const N = T._rn || Roads.init(T), S = N.sh || (N.sh = new Map());
    if (r.inc && !N.inc.has(rk)) {
      N.inc.set(rk, r.inc.map(e => {
        let rd = S.get(e.rk) || N.roads.get(e.rk);
        if (!rd) { rd = { key: e.rk, stub: 1, cls: e.cls, w: RD_CLS[e.cls].w, px: e.px, pz: e.pz, n: e.n }; S.set(e.rk, rd); }
        else if (rd.stub && !rd.px) Object.assign(rd, { cls: e.cls, w: RD_CLS[e.cls].w, px: e.px, pz: e.pz, n: e.n });
        return { r: rd, end: e.end, x: e.x, z: e.z, cls: e.cls };
      }));
    }
    const FI = N.ftInto || (N.ftInto = new Map());
    if (r.ft && !FI.has(rk)) {
      FI.set(rk, r.ft.map(e => {
        let rd = S.get(e.rk) || N.pn.get(e.rk);
        if (!rd) rd = { key: e.rk, cls: 5, w: RD_CLS[5].w, px: e.px, pz: e.pz, n: e.n };
        return { r: rd, x: e.x, z: e.z };
      }));
    }
  }
};
Facts.kind('grd', (T, gx, gz) => Settle.rec(T, gx, gz), (T, gx, gz, r, L) => Settle.put(T, gx, gz, r, L), null, (L, gx, gz) => Facts.by(L, gx, gz) <= 1 ? LODW.due : L.dueAll());
Facts.kind('rdc', (T, gx, gz) => {
  if (!Roads.ok(T)) return null;
  const p = Roads.pack(T, Roads.cell(T, T._rn || Roads.init(T), gx, gz));
  if (p && !(T.hole || T._fastHz)) p.prep = cprepMake(T, gx, gz);
  return p;
}, (T, gx, gz, r, L) => { if (r) { Facts.drop('rdc', gx, gz, L); Roads.take(T, gx, gz, r); } }, null, (L, gx, gz) => Facts.by(L, gx, gz) <= 1 ? LODW.due : L.dueAll());
Facts.kind('cprep', cprepMake, cprepTake, null, L => L.dueAll() + 2);
Facts.kind('nest', (T, gx, gz) => T.nest(gx, gz));
Facts.kind('deep', (T, gx, gz) => T.deepLife(gx, gz));
Facts.kind('water', (T, gx, gz) => T.waters(gx, gz), (T, gx, gz, r) => T.watersTake(gx, gz, r));
Facts.kind('lairs', (T, bx, bz) => T.lairBlock(bx, bz), (T, bx, bz, r) => T.lairTake(bx, bz, r));
Facts.kind('odds', (T, bx, bz) => Odds.block(T, bx, bz), (T, bx, bz, r) => Odds.take(T, bx, bz, r));
Facts.kind('rlair', (T, jgx, gz) => {
  const j = Math.round(jgx / 1024), gx = jgx - j * 1024, key = (RARE_GX + j * 900 + gx + 32768) * 65536 + (gz + 32768);
  const q0 = T.q; T.q = 0; const l = T.rare(j, gx, gz, key); T.q = q0; return l;
}, (T, jgx, gz, r) => {
  const j = Math.round(jgx / 1024), gx = jgx - j * 1024, key = (RARE_GX + j * 900 + gx + 32768) * 65536 + (gz + 32768);
  const M = T.rc || (T.rc = new Map()); if (!M.has(key)) M.set(key, r);
});
Facts.kind('rinto', (T, gx, gz) => {
  if (typeof Settle === 'undefined' || !Settle.on || typeof Roads === 'undefined' || !Roads.ok(T)) return null;
  const sc = Settle.cell(T, gx, gz).s;
  if (!sc) return null;
  return {
    inc: Roads.into(T, sc).map(e => ({ rk: e.r.key, px: e.r.px, pz: e.r.pz, n: e.r.n, cls: e.cls, end: e.end, x: e.x, z: e.z })),
    ft: Roads.feetInto(T, sc).map(e => ({ rk: e.r.key, px: e.r.px, pz: e.r.pz, n: e.r.n, x: e.x, z: e.z })),
  };
}, (T, gx, gz, r) => {
  if (r && (r.inc || r.ft)) cprepTake(T, gx, gz, { inc: r.inc, ft: r.ft });
}, null, L => L.dueAll() + .5);

const LAND_BUILT = new Set(['asph', 'walk', 'line', 'curb', 'metal', 'glow', 'wall', 'roof', 'plank', 'rail']);
const treeId = (L, id) => { if (L.nat) L.nat[id] = 2; return id; };

class LandDirty extends Set {
  constructor(L) { super(); this.L = L; this.n = new Map(); }
  add(v) {
    if (!super.has(v)) {
      super.add(v); const k = Math.floor(v / 32), n = this.n.get(k) | 0;
      this.n.set(k, n + 1); if (!n) this.L.meshAsk(k);
    }
    return this;
  }
  delete(v) {
    if (!super.delete(v)) return false;
    const k = Math.floor(v / 32), n = (this.n.get(k) | 0) - 1;
    if (n > 0) this.n.set(k, n);
    else { this.n.delete(k); this.L.jq.cut(Jobs.key(JOB.mesh, 0, Math.floor(k / 65536) - 32768, k % 65536 - 32768)); }
    return true;
  }
  clear() {
    for (const k of this.n.keys()) this.L.jq.cut(Jobs.key(JOB.mesh, 0, Math.floor(k / 65536) - 32768, k % 65536 - 32768));
    this.n.clear(); super.clear();
  }
}

class Land {
  constructor(seed, lot, pal, opt) {
    this.opt = opt || {}; this.seed = seed | 0; this.sy = LSY; this.lot = lot; this.ly = LG - GY; this.inf = true;
    this.twin = null;
    this.pal = [null]; this.palKey = new Map();
    this.pr = new Uint8Array(65536); this.pg = new Uint8Array(65536); this.pb = new Uint8Array(65536);
    this.pm = new Uint8Array(65536); this.transp = new Uint8Array(65536); this.soft = new Uint8Array(65536);
    this.plant = new Uint8Array(65536); this.shroom = new Uint8Array(65536); this.shp = new Uint16Array(65536); this.nshp = 0;
    this.wave = new Uint8Array(65536);
    const pr = this.pr, pg = this.pg, pb = this.pb, pm = this.pm, sf = this.soft, wv = this.wave;
    this._fill = (id, u8, b) => { u8[b + 8] = pr[id]; u8[b + 9] = pg[id]; u8[b + 10] = pb[id]; u8[b + 13] = pm[id]; u8[b + 14] = 255; u8[b + 15] = sf[id] || wv[id]; };
    if (pal) for (const p of pal) this.bid(p[0], p[1]);
    const b = (m, c) => this.bid(m, c);
    this.B = {
      stone: b(MAT.stone, '#7d7a76'), dirt: b(MAT.dirt, '#7a5a3c'), grass: b(MAT.grass, '#62b046'),
      fgrass: b(MAT.grass, '#4b9238'), rock: b(MAT.stone, '#8f8b85'), snow: b(MAT.plain, '#f2f5f9'),
      sand: b(MAT.sand, '#e0d0a0'), water: b(MAT.water, '#3fa9d8'), asph: b(MAT.concrete, '#4b4d52'),
      walk: b(MAT.tile, '#c9c4b8'), line: b(MAT.plain, '#f1eee2'), curb: b(MAT.concrete, '#8c8c88'),
      bark: b(MAT.wood, '#5a3d28'), bark2: b(MAT.wood, '#e6e2d6'),
      leaf: [b(MAT.leaves, '#3f8a3a'), b(MAT.leaves, '#4f9a3c'), b(MAT.leaves, '#2f6b3a'), b(MAT.leaves, '#6bb04a'), b(MAT.leaves, '#f4a6c8')],
      flower: ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088'].map(c => b(MAT.petal, c)),
      stem: b(MAT.leaves, '#3f8f3a'), tuft: b(MAT.leaves, '#57a03e'), cap: b(MAT.plain, '#d83a3a'), dot: b(MAT.plain, '#f6f1e6'),
      metal: b(MAT.metal, '#3a3a40'), glow: b(MAT.glow, '#ffe9a8'), wall: b(MAT.plain, '#e9e2d2'), roof: b(MAT.roof, '#6d4038'),
      tgrass: b(MAT.grass, '#3fa83c'), agrass: b(MAT.grass, '#9aa843'), pgrass: b(MAT.grass, '#86c765'),
      sgrass: b(MAT.grass, '#b3a94a'), wgrass: b(MAT.grass, '#4f7a3c'), myc: b(MAT.grass, '#8f6aa0'),
      sstone: b(MAT.stone, '#c9b27a'), mud: b(MAT.dirt, '#5a4a38'), ice: b(MAT.marble, '#cfe8f4'),
      swater: b(MAT.water, '#4f8f6a'), cactus: b(MAT.plain, '#4a8a48'), dry: b(MAT.leaves, '#8a6a3a'), dry2: b(MAT.leaves, '#a8a04a'),
      aleaf: [b(MAT.leaves, '#d9772b'), b(MAT.leaves, '#c8502c'), b(MAT.leaves, '#e2a33a')],
      pleaf: b(MAT.leaves, '#f7b9d2'),
      tleaf: [b(MAT.leaves, '#2f8a3a'), b(MAT.leaves, '#48a040')],
      wleaf: [b(MAT.leaves, '#4a7a3a'), b(MAT.leaves, '#6a8f44')],
      sleaf: b(MAT.leaves, '#7f9a3c'), snowleaf: b(MAT.leaves, '#eef3f7'), pbark: b(MAT.wood, '#8a6a44'),
      cap3: [b(MAT.plain, '#d83a3a'), b(MAT.plain, '#a8683a'), b(MAT.plain, '#9a5ab8')], gill: b(MAT.plain, '#e9dcc0'),
      plank: b(MAT.wood, '#a47b52'), rail: b(MAT.wood, '#6e4a2e'),
      hole: b(MAT.plain, '#17120e'), twig: b(MAT.wood, '#7a5a34'), dead: b(MAT.wood, '#8c8274'),
      hive: b(MAT.plain, '#e2aa30'), hive2: b(MAT.plain, '#a8741c'), hay: b(MAT.plain, '#d9bb55'),
      cat: b(MAT.petal, '#6b4423'), reed: b(MAT.leaves, '#86a84e'), lily: b(MAT.leaves, '#58a84a'),
      kelp: b(MAT.leaves, '#2c6e4c'), shell: b(MAT.plain, '#f2b8a8'), pump: b(MAT.plain, '#e2842a'),
      gcap: b(MAT.glow, '#8fe8d8'), bone: b(MAT.plain, '#ece6d6'),
      lake: ['#6cc6e0', '#52b6dc', '#3fa9d8', '#3293c6'].map(c => b(MAT.water, c)),
      sea: ['#74d0dc', '#55bcd8', '#3ea6d2', '#2f8cc0'].map(c => b(MAT.water, c)),
    };
    {
      const B = this.B, d = b(MAT.stone, '#6c6862'), w = b(MAT.stone, '#9b9080'), l = b(MAT.stone, '#a6a29a');
      B.strata = [B.rock, B.rock, w, B.stone, B.rock, d, B.rock, l, B.stone, B.rock, w, d];
    }
    this.B.bio = ['#58f0d8', '#8cff6a', '#6fa8ff', '#c078ff', '#ff7ad0', '#ffc24a', '#bfe8ff', '#3fae58'].map(c => b(MAT.biolum, c));
    this.B.gcap = this.B.bio[0];
    for (let i = 0; i < 4; i++) { this.wave[this.B.lake[i]] = 8 + i; this.wave[this.B.sea[i]] = 12 + i; }
    const B = this.B;
    B.bg = [B.grass, B.snow, B.sand, B.tgrass, B.agrass, B.pgrass, B.sgrass, B.wgrass, B.myc];
    this.made = new Uint8Array(65536);
    this.nat = new Uint8Array(65536);
    for (const k in B) if (!LAND_BUILT.has(k)) for (const id of [].concat(B[k])) this.nat[id] = 1;
    for (const id of [B.bark, B.bark2, B.pbark, B.twig, B.dead, B.hive, B.hive2]) this.nat[id] = 2;
    this.lotMap = new Uint16Array(lot.pal.length);
    for (let i = 1; i < lot.pal.length; i++) this.lotMap[i] = this.bid(lot.pal[i][0], lot.pal[i][1]);
    this.T = new Terr(this.seed, lot.sx, lot.sz, this.opt);
    this.cols = new Map(); this.editTree = typeof VoxEditTree !== 'undefined' ? VoxEditTree.create() : null;
    this._edDirty = new Set();
    this.rmiss = 0; this.fgen = 0; this.hereN = 0; this.tjn = 0; this.heldN = 0; this.heldOut = 0;
    this.rwant = null; this.vcam = null; this.lplanT = 0; this.meshWait = 0; this.jn = 0;
    this.mneed = new Set(); this.mk = -1; this.sg = 0; this.tick = 0; this.lastCol = null;
    this.jq = new JobQ(); this.dirty = new LandDirty(this);
    this.groups = new Map(); this.gdirty = new Set(); this.fb = new Map(); this.fdirty = new Set();
    this.fgone = new Set(); this.occs = new Map();
    this.insts = []; this.occ = true; this.ltDirty = true; this.ltBox = null; this.ltT = 0; this.ltG = 0; this.lv = null;
    this.lods = []; for (let k = 0; k < LODN; k++) this.lods.push(new Map());
    this.lodC = (this.opt && this.opt.hole) ? 46 : 96;
    this.ltodo = []; this.lpend = new Map(); this.gpend = new Map(); this.gneed = new Set();
    this.gwait = new Set(); this.gbad = new Set(); this.lbad = new Set(); this.gmaps = new Map();
    this.wpal = 0; this.genMs = 0; this.genN = 0; this.lready = []; this.lloc = [];
    this.rin = 1; this.rinT = 0; this.pid = 0; this.lplan = null;
    this.lodMs = 0; this.lodCnt = 0;
    this.queue = []; this.ft = null; this.px = 0; this.py = LG; this.pz = 0;
    this.fogR = clamp(store.get('fog', 900), FOG_MIN, FOG_MAX);
    this.xt = []; this.xkeep = null; this.xtick = 0; this.xpx = this.xpz = 0;
    this.lead = new Set(); this.held = new Set(); this.rway = new Map(); this.road = null;
    this.wayN = 0; this.wl = null; this.ws = 0; this.want = []; this.qT = 0; this.lk = 0;
    this.vT = null; this.vx = this.vz = this.vs = 0; this.xdrop = false; this.fx = 0; this.fz = 1; this._idle = false;
    this.slots = new Map(); this.popped = new Set(); this.slru = []; this.popT = 0;
    this.relot(lot);
  }
  relot(lot) {
    this.lot = lot; this.lotMap = new Uint16Array(lot.pal.length);
    for (let i = 1; i < lot.pal.length; i++) this.lotMap[i] = this.bid(lot.pal[i][0], lot.pal[i][1]);
    const m = lot.meta, sp = m.spawn;
    const flora = m.flora && m.flora.length ? m.flora.map(t => Object.assign({}, t, { y: LG, R: Math.ceil(Sp.reach(t.sp, t.H)) })) : null;
    this.meta = {
      ox: m.ox, oz: m.oz, ly: this.ly, rooms: m.rooms, nf: m.nf, fh: m.fh, furn: 1,
      box: m.box || null, trees: m.trees || null, flora,
      spawn: { x: sp.x, y: sp.y + this.ly, z: sp.z, yaw: sp.yaw },
    };
  }
  // ---- block access ----
  own(cx, cz) { this.sg++; try { return this.col(cx, cz); } finally { this.sg--; } }
  look(cx, cz) {
    const l = this.lastCol; if (l && l.cx === cx && l.cz === cz) return l;
    if (Land.fr && !this.sg) {
      const k = ckey(cx, cz);
      if (!this.cols.has(k)) { if (k !== this.mk) { this.mk = k; this.rmiss++; if (Land.spy) Land.spy(this, cx, cz); } return null; }
    }
    return this.col(cx, cz);
  }
  has(x, z) { if (!Land.fr || this.sg) return true; const l = this.lastCol, cx = x >> 4, cz = z >> 4; return !!l && l.cx === cx && l.cz === cz || this.cols.has(ckey(cx, cz)); }
  hasBox(x0, z0, x1, z1) { if (!Land.fr || this.sg) return true; for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) if (!this.cols.has(ckey(cx, cz))) return false; return true; }
  peek(x, y, z) {
    if (this.has(x, z)) return this.get(x, y, z);
    if (this.lot && !this.opt.hole && x >= 0 && x < this.lot.sx && z >= 0 && z < this.lot.sz) {
      const ly = y - this.ly;
      if (ly >= 0 && ly < this.lot.sy) { const lid = this.lot.get(x, ly, z); return lid ? this.lotMap[lid] : 0; }
    }
    return 0;
  }
  firm(x, y, z) { return this.has(x, z) && this.solid(x, y, z); }
  col(cx, cz) {
    const l = this.lastCol; if (l && l.cx === cx && l.cz === cz) return l;
    const k = ckey(cx, cz); let c = this.cols.get(k);
    if (!c) {
      if (Land.fr && !this.sg) this.fgen++;
      c = this.gen(cx, cz); this.cols.set(k, c);
      if (this._pendBricks && this._pendBricks.has(k)) this._applyPendBricks(c, k);
      if (this.occs.size) { const o = this.occs.get(k); if (o) { c.occ = o; this.occs.delete(k); } }
      if (Grass.byCol.size) Grass.got(this, c);
    }
    c.t = this.tick; return this.lastCol = c;
  }
  // ---- packed columns (32_cold.js) ----
  freeze(c) {
    const z = new Int32Array(LNCY);
    for (let cy = 0; cy < LNCY; cy++) { const a = c.ch[cy]; z[cy] = typeof a === 'number' ? a : -Cold.pack(a); }
    c.z = z; c.ch = null;
  }
  thaw(c) {
    const z = c.z, ch = new Array(LNCY);
    for (let cy = 0; cy < LNCY; cy++) { const v = z[cy]; ch[cy] = v >= 0 ? v : Cold.take(-v); }
    c.ch = ch; c.z = null; c.t = c.wt = this.tick;
    if (c.mod && this._edDirty.delete(c)) this.markEditCol(c);
  }
  raw(c) { if (c.z) this.thaw(c); else c.wt = this.tick; return c; }
  cfree(c) { if (c.z) { for (const v of c.z) if (v < 0) Cold.free(-v); c.z = null; } }
  dropCol(k, c) { this.cfree(c); if (c.occ) this.occs.set(k, c.occ); this.cols.delete(k); }
  cool() {
    const t = this.tick, t0 = now(); if (this.px == null) return;
    for (const c of this.cols.values()) {
      if (c.z) continue;
      if (c.wt === undefined) { c.wt = t; continue; }
      if (t - c.wt < COLD.age) continue;
      this.freeze(c); if (now() - t0 > COLD.ms) break;
    }
    if (Cold.bytes() > COLD.max) {
      const old = [...this.cols.values()]
        .filter(c => c.z && !c.mod && !c.mesh && !(this.held.size && this.held.has(ckey(c.cx >> 2, c.cz >> 2))))
        .sort((a, b) => a.t - b.t);
      for (const c of old) {
        if (Cold.bytes() < COLD.max * .8) break;
        this.cfree(c); if (c.occ) this.occs.set(c.key, c.occ); this.cols.delete(c.key);
      }
    }
  }
  // ---- a region of blocks (32_vox.js) ----
  box(dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz) {
    const cols = this.cols, t = this.tick, step = arguments.length > 10 ? arguments[10] : 1;
    return Vox.box((cx, cz) => { const c = cols.get(ckey(cx, cz)); if (!c) return null; c.t = t; return c; }, dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz, step);
  }
  // ---- one column of the tree ----
  cell(c, o, y) { return Vox.at(c.ch || c.z, o, y); }
  poke(c, o, y, id) { Vox.put(this.raw(c).ch, o, y, id); Vox.touchCell(c, o, y, id); if (c.mod) this.markEditCol(c); }
  one(c, cy) { return Vox.uni(c.ch || c.z, cy); }
  brick(c, cy) { const a = Vox.brick(c.ch || c.z, cy); return typeof a === 'number' && a < 0 ? Cold.peek(-a) : a; }
  fillBrick(c, cy, id) { Vox.fill(this.raw(c).ch, cy, id); Vox.touchBrick(c, cy); if (c.mod) this.markEditCol(c); }
  fold(c, cy) { return Vox.fold(this.raw(c).ch, cy); }
  foldGen(c) { for (let cy = 0; cy < LNCY; cy++) Vox.fold(c.ch, cy); Vox.sumCol(c); return c; }
  // Step 3: O(1) topOf fast-path via column summary [col.top, col.yMin, col.yMax]
  topOf(c, o, y = LSY - 1) {
    if (!c) return -1;
    if (!c.sumOk || !c.top) Vox.sumCol(c);
    const t = c.top[o];
    if (t < 0 || y >= t) return t;
    if (y < c.yMin) return -1;
    return Vox.top(c.ch || c.z, o, y);
  }
  // Step 7: Merkle VoxEditTree maintenance
  markEditCol(c) {
    if (!c || !this.editTree) return;
    this._edDirty.delete(c);
    VoxEditTree.mark(this.editTree, c.cx, c.cz, c);
  }
  syncEditTree() {
    if (!this.editTree || !this._edDirty.size) return this.editTree;
    for (const c of this._edDirty) VoxEditTree.mark(this.editTree, c.cx, c.cz, c);
    this._edDirty.clear();
    return this.editTree;
  }
  editsInCol(cx, cz, fn) {
    const c = this.cols.get(ckey(cx, cz)); if (!c || !c.mod) return;
    for (let cy = 0; cy < LNCY; cy++) if (c.mod >> cy & 1) {
      fn(cy, c.z ? (c.z[cy] >= 0 ? c.z[cy] : Cold.peek(-c.z[cy])) : c.ch[cy]);
    }
  }
  editsInSubtree(nx, nz, fn) {
    const bx = nx << 2, bz = nz << 2;
    for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
      const cx = bx + dx, cz = bz + dz;
      this.editsInCol(cx, cz, (cy, b) => fn(cx, cz, cy, b));
    }
  }
  // Step 8: Unpack or store pre-packed worker bricks directly into Cold
  unpackWorkerCol(m, M, asRaw) {
    if (m.zwords && m.zmeta) {
      const zw = m.zwords, zm = m.zmeta;
      if (M.lo < 65536) {
        const map = M.map;
        for (let cy = 0; cy < LNCY; cy++) {
          const v = zm[cy];
          if (v >= 0) zm[cy] = map[v];
          else Cold.remapWords(zw, -v - 1, map);
        }
      }
      if (asRaw) {
        const ch = new Array(LNCY);
        for (let cy = 0; cy < LNCY; cy++) {
          const v = zm[cy];
          ch[cy] = v >= 0 ? v : coldDec(zw, new Uint16Array(4096), -v - 1);
        }
        return { ch, z: null };
      }
      const z = new Int32Array(LNCY);
      for (let cy = 0; cy < LNCY; cy++) {
        const v = zm[cy];
        z[cy] = v >= 0 ? v : -Cold.putWords(zw, -v - 1);
      }
      return { ch: null, z };
    }
    const ch = m.ch;
    if (M.lo < 65536) {
      const map = M.map;
      for (let cy = 0; cy < LNCY; cy++) {
        const a = ch[cy];
        if (typeof a === 'number') ch[cy] = map[a];
        else for (let i = 0; i < 4096; i++) a[i] = map[a[i]];
      }
    }
    return { ch, z: null };
  }
  mem() {
    let n = 0;
    for (const c of this.cols.values()) {
      if (c.ch) for (const a of c.ch) if (typeof a !== 'number') n += 8192;
      if (c.occ) for (const a of c.occ) if (a) n += 8192;
      if (c.mesh) for (const m of c.mesh) if (m && m.vo) n += m.vo.length + m.vt.length;
    }
    for (const o of this.occs.values()) for (const a of o) if (a) n += 8192;
    return n + Cold.bytes();
  }
  // ---- the base ----
  peekBase(cx, cz) {
    const k = ckey(cx, cz), c = this.cols.get(k);
    if (c && c._base) return c._base;
    const g = this.bc && this.bc.get(k);
    if (g) { if (c && c.mod) c._base = g; return g; }
    return null;
  }
  hasBase(c) { return !!(c && (c._base || this.peekBase(c.cx, c.cz))); }
  putBase(cx, cz, g) {
    const k = ckey(cx, cz), B = this.bc || (this.bc = new Map());
    B.delete(k); if (B.size >= 16) B.delete(B.keys().next().value); B.set(k, g);
    const c = this.cols.get(k); if (c && c.mod) c._base = g;
    return g;
  }
  askBase(cx, cz) {
    if (this.peekBase(cx, cz)) return true;
    const k = ckey(cx, cz);
    if (this._bpend != null) return false;
    if (this.genOk(cx, cz, k) && LodPool.baseGen(this, cx, cz)) { this._bpend = k; return false; }
    if (this.jq && typeof Jobs !== 'undefined') {
      this._bpend = k; const t = this.jnow();
      this.jq.put(Jobs.key(JOB.here, 1, cx, cz), t + 20, undefined, JOB_WHO.held, t);
    }
    return false;
  }
  base(cx, cz) { return this.peekBase(cx, cz) || this.putBase(cx, cz, this.gen(cx, cz)); }
  baseAt(x, y, z) { return Vox.at(this.base(x >> 4, z >> 4).ch, (z & 15) << 4 | (x & 15), y); }
  asBase(c, cy) { return Vox.same((c.ch || c.z)[cy], (c._base || this.base(c.cx, c.cz)).ch[cy]); }
  back(c, cy) {
    const b = (c._base || this.base(c.cx, c.cz)).ch[cy];
    this.raw(c).ch[cy] = typeof b === 'number' ? b : b.slice();
    Vox.touchBrick(c, cy); this.told();
    c.mod &= ~(1 << cy);
    if (!c.mod) { c._base = null; if (this.modC) this.modC.delete(ckey(c.cx, c.cz)); }
    this.markEditCol(c);
    this.ltCol(c, cy); this.modEdit(c.cx * 16 + 8, c.cz * 16 + 8);
  }
  edits(fn) {
    for (const c of this.cols.values()) if (c.mod) {
      for (let cy = 0; cy < LNCY; cy++) if (c.mod >> cy & 1) {
        fn(c.cx, c.cz, cy, c.z ? (c.z[cy] >= 0 ? c.z[cy] : Cold.peek(-c.z[cy])) : c.ch[cy]);
      }
    }
    if (this._pendBricks && this._pendBricks.size) {
      for (const e of this._pendBricks.values()) for (const [cy, b] of e.list) fn(e.cx, e.cz, cy, b);
    }
  }
  told() { if (this.twin) this.twin.touch(this); }   // a chunk is written past set and clear (the turf growing back, 79_relax.js, was not told): the copy of the land the blasts hold is staged again (79_boom.js)
  brickIn(cx, cz, cy, b) {
    const col = this.raw(this.own(cx, cz));
    col.ch[cy] = typeof b === 'number' ? b : new Uint16Array(b);
    Vox.touchBrick(col, cy); this.told(); col.sv = (col.sv | 0) + 1;
    if (!col.mod) this.modMark(cx, cz);
    col.mod |= 1 << cy;
    this.markEditCol(col);
    this.ltCol(col, cy); this.modEdit(cx * 16 + 8, cz * 16 + 8);
  }
  inb(x, y, z) { return y >= 0 && y < LSY; }
  regen(cx, cz) {
    const k = ckey(cx, cz), c = this.cols.get(k);
    if (this.bc) this.bc.delete(k);
    if (!c || c.mod) return false;
    if (c.z) this.thaw(c);
    const n = this.gen(cx, cz).ch; let ch = 0; c.fT = Farm.T;
    for (let cy = 0; cy < LNCY; cy++) {
      const a = c.ch[cy], b = n[cy]; let same = a === b;
      if (!same && typeof a !== 'number' && typeof b !== 'number') {
        same = true;
        for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) { same = false; break; }
      }
      if (!same) { c.ch[cy] = b; Vox.touchBrick(c, cy); ch++; if (c.mesh) this.dirty.add(k * 32 + cy); }
    }
    if (ch) { Vox.sumCol(c); c.sv = (c.sv | 0) + 1; this.told(); }
    if (ch && Grass.byCol.size) Grass.got(this, c);
    return ch > 0;
  }
  get(x, y, z) {
    if (y < 0 || y >= LSY) return 0;
    const cx = x >> 4, cz = z >> 4, l = this.lastCol;
    const inLot = this.lot && !this.opt.hole && x >= 0 && x < this.lot.sx && z >= 0 && z < this.lot.sz;
    const col = l && l.cx === cx && l.cz === cz ? l : inLot && Land.fr && !this.sg && !this.cols.has(ckey(cx, cz)) ? null : this.look(cx, cz);
    if (!col) {
      if (inLot) {
        const ly = y - this.ly;
        if (ly >= 0 && ly < this.lot.sy) { const lid = this.lot.get(x, ly, z); return lid ? this.lotMap[lid] : 0; }
        return ly < 0 ? this.B.stone : 0;
      }
      return 0;
    }
    const c = (col.ch || col.z)[y >> 4];
    return typeof c === 'number' ? (c >= 0 ? c : Cold.at(-c, (y & 15) << 8 | (z & 15) << 4 | (x & 15))) : c[(y & 15) << 8 | (z & 15) << 4 | (x & 15)];
  }
  _arr(col, cy) {
    if (col.z) this.thaw(col); else col.wt = this.tick;
    let a = col.ch[cy];
    if (typeof a === 'number') { const v = a; a = col.ch[cy] = new Uint16Array(4096); if (v) a.fill(v); }
    return a;
  }
  arr(col, cy) {
    const a = this._arr(col, cy);
    Vox.touchBrick(col, cy); this.told();
    this._edDirty.add(col);
    if (col.mod) this.modEdit(col.cx * 16 + 8, col.cz * 16 + 8);
    return a;
  }
  put(x, y, z, id) {
    if (y < 0 || y >= LSY) return;
    const col = this.own(x >> 4, z >> 4), o = (z & 15) << 4 | (x & 15);
    this._arr(col, y >> 4)[(y & 15) << 8 | o] = id;
    Vox.touchCell(col, o, y, id);
  }
  set(x, y, z, id) {
    if (y < 0 || y >= LSY) return false;
    if (this._snapHold) { this._snapHold = null; this._snapTiles = null; }
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return false;
    const col = this.own(x >> 4, z >> 4), cy = y >> 4, o2 = (z & 15) << 4 | (x & 15);
    if (!(col.mod & 1 << cy) && Grass.byCol.size) Grass.lift(this, col, cy);
    const A = this._arr(col, cy), ai = (y & 15) << 8 | o2, o = A[ai];
    A[ai] = id; Vox.touchCell(col, o2, y, id);
    col.sv = (col.sv | 0) + 1;
    if (!col.mod) this.modMark(x >> 4, z >> 4);
    col.mod |= 1 << cy;
    this.markEditCol(col);
    this.ltAt(x, y, z, x + 1, y + 1, z + 1); this.modEdit(x, z);
    if (typeof Relax !== 'undefined') Relax.touch(x, z);
    if (this.twin) this.twin.put(this, x, y, z, id);
    if (this._icf && (this._icf[o] | this._icf[id])) Ice.on(this, x, y, z, o, id);
    if (this.ed && this.ed.length < 8192) this.ed.push(x, z);
    if (!id) Flood.near(this, x, y, z);
    if (o && o !== id && this.transp[o] !== 2 && (!id || this.transp[id] === 2)) Bear.lost(this, x, y, z, o);
    else if (this.pm[id] === MAT.water) Flood.hang(this, x, y, z);
    if (Net.role && !Net.mute && !Net.det && this === Walk.w && Net.live()) Net.blk(x, y, z, id);
    for (let cz = (z - 1) >> 4; cz <= (z + 1) >> 4; cz++) for (let cx = (x - 1) >> 4; cx <= (x + 1) >> 4; cx++) {
      const k = ckey(cx, cz);
      for (let c = (y - 1) >> 4; c <= (y + 1) >> 4; c++) if (c >= 0 && c < LNCY) this.dirty.add(k * 32 + c);
    }
    return true;
  }
  clear(cells, later) {
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return;
    const net = Net.role && !Net.mute && !Net.det && this === Walk.w && Net.live();
    const cols = new Set(), edCols = new Set(), D = this.dirty, gv = Bear.hears(this), tw = this.twin;
    let lc = null, lk = 0;
    for (let i = 0; i < cells.length; i += 4) {
      const x = cells[i], y = cells[i + 1], z = cells[i + 2]; if (y < 0 || y >= LSY) continue;
      const k = ckey(x >> 4, z >> 4), col = k === lk && lc ? lc : (lk = k, lc = this.own(x >> 4, z >> 4)), cy = y >> 4;
      const o2 = (z & 15) << 4 | (x & 15);
      if (!(col.mod & 1 << cy) && Grass.byCol.size) Grass.lift(this, col, cy);
      const A = this._arr(col, cy), ai = (y & 15) << 8 | o2, o = A[ai];
      A[ai] = 0; Vox.touchCell(col, o2, y, 0);
      col.sv = (col.sv | 0) + 1;
      if (!col.mod) this.modMark(x >> 4, z >> 4);
      col.mod |= 1 << cy; edCols.add(col);
      if (this._icf && this._icf[o]) Ice.on(this, x, y, z, o, 0);
      if (tw) tw.put(this, x, y, z, 0);
      if (gv && o && this.transp[o] !== 2) Bear.note(x, y, z, o);
      if (!cols.has(k)) { cols.add(k); this.modEdit(x, z); }
      if (this.ed && this.ed.length < 8192) this.ed.push(x, z);
      if (net) Net.blk(x, y, z, 0);
      this.ltAt(x, y, z, x + 1, y + 1, z + 1);
      const X = x & 15, Y = y & 15, Z = z & 15;
      if (X && X < 15 && Y && Y < 15 && Z && Z < 15) { D.add(k * 32 + cy); continue; }
      for (let cz = (z - 1) >> 4; cz <= (z + 1) >> 4; cz++) for (let cx = (x - 1) >> 4; cx <= (x + 1) >> 4; cx++) {
        const q = ckey(cx, cz);
        for (let c = (y - 1) >> 4; c <= (y + 1) >> 4; c++) if (c >= 0 && c < LNCY) D.add(q * 32 + c);
      }
    }
    for (const col of edCols) this.markEditCol(col);
    if (!later) Flood.holed(this, cells, 0, cells.length);
  }
  modMark(cx, cz) {
    const C = this.modC || (this.modC = new Set()); if (C.has(ckey(cx, cz))) return; C.add(ckey(cx, cz));
    const T = this.modT || (this.modT = Array.from({ length: LODN }, () => new Set()));
    for (let k = 0; k < LODN; k++) {
      const st = 2 << k, sz = LODT * st;
      for (let tz = Math.floor((cz * 16 - st) / sz); tz <= Math.floor((cz * 16 + 15 + st) / sz); tz++) {
        for (let tx = Math.floor((cx * 16 - st) / sz); tx <= Math.floor((cx * 16 + 15 + st) / sz); tx++) T[k].add(ckey(tx, tz));
      }
    }
  }
  hasModTile(k, tx, tz) { return !!this.modT && this.modT[k].has(ckey(tx, tz)); }
  modEdit(x, z) {
    const cx = x >> 4, cz = z >> 4;
    if (this._edDirty.size) {
      const c = this.cols.get(ckey(cx, cz));
      if (c && this._edDirty.has(c)) this.markEditCol(c);
    }
    if (!this.inf || !this.modT) return;
    const Q = this.modQ || (this.modQ = new Map()), t = now();
    const ver = this.editTree ? this.editTree.rootVer : 1;
    for (let k = 0; k < LODN; k++) {
      const st = 2 << k, sz = LODT * st;
      for (let tz = Math.floor((cz * 16 - st) / sz); tz <= Math.floor((cz * 16 + 15 + st) / sz); tz++) {
        for (let tx = Math.floor((cx * 16 - st) / sz); tx <= Math.floor((cx * 16 + 15 + st) / sz); tx++) {
          const id = k + ckey(tx, tz) * 8, q = Q.get(id);
          if (q) { q[4] = t; q[5] = 0; q[6] = ver; }
          else Q.set(id, [k, tx, tz, t, t, 0, ver]);
        }
      }
    }
  }
  occAt(x, y, z) {
    if (y < 0 || y >= LSY) return 0;
    const col = this.look(x >> 4, z >> 4); if (!col) return 0;
    const o = col.occ && col.occ[y >> 4];
    return o ? o[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] : 0;
  }
  occOf(cx, cz, make) {
    const l = this.lastCol, k = ckey(cx, cz), c = l && l.cx === cx && l.cz === cz ? l : this.cols.get(k);
    if (c) return c.occ || (make ? c.occ = new Array(LNCY).fill(null) : null);
    let o = this.occs.get(k); if (!o && make) this.occs.set(k, o = new Array(LNCY).fill(null));
    return o || null;
  }
  occPut(x, y, z, v, was) {
    if (y < 0 || y >= LSY) return false;
    const o = this.occOf(x >> 4, z >> 4, v !== 0); if (!o) return false;
    const cy = y >> 4, i = (y & 15) << 8 | (z & 15) << 4 | (x & 15);
    let a = o[cy]; if (!a) { if (!v) return false; a = o[cy] = new Uint16Array(4096); }
    if (was !== undefined && a[i] !== was) return false;
    a[i] = v; if (this.twin) this.twin.occ(this, x, y, z, v); return true;
  }
  solid(x, y, z) {
    if (y < 0) return true; if (y >= LSY) return false;
    const id = this.get(x, y, z);
    if (id && this.transp[id] < 2) return !(this.veh ? this.yields(x, y, z, id) : this.plant[id] ? this.rooted(x, y, z) : id === this.B.dot && this.stem(x, y, z));
    return this.occAt(x, y, z) !== 0;
  }
  rooted(x, y, z) { for (let k = 1; k <= GRASS.up; k++) { const b = this.get(x, y - k, z); if (!this.plant[b]) return !this.soft[b]; } return true; }
  // can a plant stand on this block, does it lie over one as a cap: anything solid (a leaf and a roof of turf too), not water, not air
  holds(id) { return id > 0 && !this.plant[id] && this.transp[id] !== 2; }
  // is this cell of B.dot the pale stem of a glowing flower: a few cells of it on the ground with a glow over them and no cap over the glow
  // (a mushroom has one). The flower is a plant with its stem: a body walks through it, the blades draw it (Blade.strip)
  // (get: the block k cells above, for one who holds a copy of the cells)
  stem(x, y, z, get = k => this.get(x, y + k, z)) {
    const dot = this.B.dot; let a = 0, b = 0; while (a - b < 5 && get(a + 1) === dot) a++; while (a - b < 5 && get(b - 1) === dot) b--;
    if (a - b > 4 || this.pm[get(a + 1)] !== MAT.biolum) return false; const g = get(b - 1);
    return !this.shroom[g] && this.holds(g) && !this.holds(get(a + 2));
  }
  // the still water that stands in a cell a plant takes up, or 0: a plant in a lake has no room of its own in it, so where it is not (drawn
  // as blades, trodden down) the cell is the water round it. It comes from a side, through the other plants of the clump, never through
  // a bank; and only as high as the water stands here: where the cell over the plant is air and the water beside it goes on up, it falls
  // past or stands behind something. get: the block at a cell, for one who holds a copy of the cells
  still(x, y, z, get = (x, y, z) => this.get(x, y, z)) {
    const pl = this.plant, tr = this.transp, dot = this.B.dot, is = id => pl[id] || id === dot; let t = y + 1; while (t < y + 20 && is(get(x, t, z))) t++; const open = !get(x, t, z), q = [x, z];
    for (let i = 0; i < q.length; i += 2) for (let s = 0; s < 4; s++) {
      const X = q[i] + (s === 0) - (s === 1), Z = q[i + 1] + (s === 2) - (s === 3), id = get(X, y, Z); if (!id) continue;
      if (tr[id] === 2) { if (!open || tr[get(X, t, Z)] !== 2) return id; continue; }
      if (is(id) && Math.abs(X - x) + Math.abs(Z - z) < 4) { let k = 0; while (k < q.length && (q[k] !== X || q[k + 1] !== Z)) k += 2; if (k === q.length) q.push(X, Z); }
    }
    return 0;
  }
  // does block id at this cell give way to what comes (a wheel, the eye of a camera): a low plant, a small mushroom
  yields(x, y, z, id) { return this.plant[id] === 1 || this.shroom[id] === 1 && Grass.small(this, x, y, z); }
  initOcc() {}
  ac(x, y, z) {
    if (y < 0) return MAT.dirt + 1; if (y >= LSY) return 0;
    const col = this.cols.get(ckey(x >> 4, z >> 4)); if (!col) return 0;
    const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), id = Vox.at(col.ch || col.z, i & 255, y);
    if (id) return this.pm[id] + 1;
    const o = col.occ && col.occ[y >> 4]; return o && o[i] ? SFX_FURN : 0;
  }
  markAll() {}
  canPlace(it, x, y, z, r, ignore, h) {
    let ok = true; const walk = it.meta.walk;
    maskCells(it, r, (i, j, k) => {
      const X = x + i, Y = y + j, Z = z + k;
      if (Y < 0 || Y >= LSY) { ok = false; return; }
      const id = this.get(X, Y, Z);
      if (id && this.transp[id] !== 2) ok = false;
      else if (!walk) { const o = this.occAt(X, Y, Z); if (o && o !== ignore) ok = false; }
    }, h);
    return ok;
  }
  addInst(inst) {
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return -1;
    let idx = this.insts.indexOf(null); if (idx < 0) { idx = this.insts.length; this.insts.push(inst); } else this.insts[idx] = inst;
    if (!inst.it.meta.walk) {
      maskCells(inst.it, inst.r, (i, j, k) => {
        this.occPut(inst.x + i, inst.y + j, inst.z + k, idx + 1);
        if (!j && this.ed && this.ed.length < 8192) this.ed.push(inst.x + i, inst.z + k);
      }, inst.h);
    }
    if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst);
    inst.fk = this.fkey(inst); this.fdirty.add(inst.fk);
    if (Net.role && !Net.mute && this === Walk.w && Net.live()) Net.inst(1, inst);
    if (inst.tmp) Dwell.back(this, inst);
    return idx;
  }
  removeInst(inst) {
    const idx = this.insts.indexOf(inst); if (idx < 0) return;
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return;
    if (Net.role && !Net.mute && this === Walk.w && Net.live()) Net.inst(0, inst);
    if (!inst.it.meta.walk) {
      maskCells(inst.it, inst.r, (i, j, k) => {
        if (this.occPut(inst.x + i, inst.y + j, inst.z + k, 0, idx + 1) && this.ed && this.ed.length < 8192) this.ed.push(inst.x + i, inst.z + k);
      }, inst.h);
    }
    this.insts[idx] = null; this.fdirty.add(inst.fk);
    if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst);
    if (inst.tmp) Dwell.took(this, inst);
  }
  // the batch of a thing: the group of exact voxels it stands in; the things inside houses are batches of their own (the half), drawn
  // with the shell that holds them (Land.shown, Own.things)
  fkey(inst) { return ckey(inst.x >> 5, inst.z >> 5) + (inst.inside ? .5 : 0); }
  forg(key) { return [(Math.floor(key / 65536) - 32768) * 32, (Math.floor(key) % 65536 - 32768) * 32]; }
  // were the exact voxels of the group of this batch (or of this place) drawn in the last opaque pass of this camera (Land.drawPass)
  shown(key, cam) { if (this._bootLot) return true; const g = this.groups.get(Math.floor(key)), d = g && g._ds; return !!d && d[cam._fi | 0] === cam._dv; }
  shownBox(x0, z0, x1, z1, cam) { for (let b = Math.floor(z0) >> 5; b <= Math.floor(z1) >> 5; b++) for (let a = Math.floor(x0) >> 5; a <= Math.floor(x1) >> 5; a++) if (this.shown(ckey(a, b), cam)) return true; return false; }
  // What a house holds is drawn by the dither of its shell: the share of a column that is dissolving in (the map of built columns, the
  // side of the exact voxels) and the cut where the exact voxels of its group end, both as Land.drawPass set them for the walls in
  // this pass of this camera. So a chair arrives with the wall around it and never stands whole in a wall that is half there.
  // false: this pass does not dither the exact voxels (a lot, a coarse picture, a picture taken on purpose), nothing was set.
  inOn(key, cam) {
    if (!this._oc || this._of < -8) return false;
    const g = this.groups.get(Math.floor(key)), d = g && g._dc, c = d && d[cam._fi | 0] > 0 ? d[cam._fi | 0] : 1e9;
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.setOwn(this, 0, this._oz, OWN_N * 8 - 32, OWN_N - 1); Wgpu.setLod(0, c, 0, 0, 0); }
    else { gl.uniform4f(PM.u.uOwn, 0, this._oz, OWN_N * 8 - 32, OWN_N - 1); gl.uniform2f(PM.u.uLod, 0, c); }
    return true;
  }
  inOff() { if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.setOwn(null, 0, 0, 0, 0); Wgpu.setLod(0, 1e9, 0, 0, 0); } else { gl.uniform4f(PM.u.uOwn, 0, 0, 0, 0); gl.uniform2f(PM.u.uLod, 0, 1e9); } }
  ffar(key) { const o = this.forg(key), px = this.px, pz = this.pz; return Math.hypot(Math.max(o[0] - px, 0, px - o[0] - 32), Math.max(o[1] - pz, 0, pz - o[1] - 32)); }
  eyeRay(ox, oy, oz, dx, dy, dz, maxT, skipInst) { return this.raycast(ox, oy, oz, dx, dy, dz, maxT, skipInst, 1); }   // the way of a camera: what gives way does not hold it
  raycast(ox, oy, oz, dx, dy, dz, maxT, skipInst, eye) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity;
    let ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity;
    let tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0, lx = NaN, lz = NaN;
    for (let i = 0; i < 2000 && t <= maxT; i++) {
      if (y >= 0 && y < LSY) {
        if (x >> 4 !== lx || z >> 4 !== lz) { lx = x >> 4; lz = z >> 4; if (Land.fr && !this.sg && !this.cols.has(ckey(lx, lz))) return null; }
        const id = this.get(x, y, z); if (id && this.transp[id] !== 2 && !(eye && this.yields(x, y, z, id))) return { x, y, z, nx, ny, nz, t, id, inst: 0 };
        const o = this.occAt(x, y, z); if (o && o !== skipInst) return { x, y, z, nx, ny, nz, t, id: 0, inst: o };
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
  // ---- town: lots along the street ----
  streetG() { return this._sg || (this._sg = pickGroup(this.T.biome(88, 60), hash2(7, 13, this.seed + 300))[0]); }
  slot(i) {
    let s = this.slots.get(i); if (s) return s;
    const h = k => hash2(i, k, this.seed + 300), sd = (h(3) * 1e9) | 0;
    if (h(1) < (Math.abs(i) < 2 ? 0 : Math.abs(i) < 10 ? .12 : .3) || i === 2) {
      const kind = i === 2 ? 'grocery' : SHOP_KINDS[Math.floor(h(2) * SHOP_KINDS.length)], x0 = i * SLOT + 28;
      s = { i, shop: kind, seed: sd, sx: 120, x0, box: { x0: x0 + 20, z0: 30, x1: x0 + 101, z1: 91, h: 19, rh: 1, wm: MAT.plain, wc: SHOPS[kind].wall, rm: MAT.concrete, rc: '#8d8f92' } };
    } else {
      const P2 = {
        floors: 1 + Math.floor(h(4) * 2.6), beds: 1 + Math.floor(h(5) * 4), baths: 1 + Math.floor(h(6) * 2),
        garage: h(7) < .25 ? 1 : 0, garden: [0, 1, 1, 2][Math.floor(h(11) * 4)],
        area: Math.round(70 * Math.pow(2, h(10) * h(10) * 2.3)), wings: 1, maxZ: SLOT - 4,
        pool: h(8) < .35 ? 1 : 0, trees: 1, flowers: 1, terrace: 1, fence: h(9) < .5 ? 1 : 2,
        roof: 'any', style: 'any', furnish: 1, type: h(12) < .7 ? this.streetG() : 'any',
        biome: BIOMES[this.T.biome(i * SLOT + 88, 60)], gh: (this.T.gw | 0) >= PARTI_GW ? PARTI_GH : GFLOOR.gh, gl: GFLOOR.gl, found: Haunt.ep(0, this.T.gw | 0),
      };
      let plan = genPlan(P2, sd, i & 3);
      if (20 + plan.wl + plan.W + 1 + plan.wr + 20 + (plan.garage ? 18 : 0) > SLOT - 4 || 32 + plan.D + 1 + plan.wb + 12 > SLOT - 4) {
        P2.wings = 0; plan = genPlan(P2, sd, i & 3);
      }
      for (let t = 0; t < 8 && (20 + plan.wl + plan.W + 1 + plan.wr + 20 + (plan.garage ? 18 : 0) > SLOT - 4 || 32 + plan.D + 1 + plan.wb + 12 > SLOT - 4); t++) {
        if (P2.floors < 3 && t < 2) P2.floors++; else if (P2.beds > 1 && t >= 4) P2.beds--; else P2.area = Math.round(P2.area * .8);
        if (t === 3) P2.garage = 0;
        plan = genPlan(P2, sd, i & 3);
      }
      const hx = 20 + plan.wl, sx = hx + plan.W + 1 + plan.wr + 20 + (plan.garage ? 18 : 0), x0 = i * SLOT + ((SLOT - sx) >> 1), flat = plan.roof === 'flat';
      s = {
        i, shop: null, P: P2, plan, sx, x0, hx,
        box: {
          x0: x0 + hx, z0: 32, x1: x0 + hx + 1 + plan.W, z1: 33 + plan.D,
          h: plan.F * fhOf(plan), rh: flat ? 2 : 5, wm: STYLES[plan.style].mat, wc: plan.wallColor,
          rm: flat ? MAT.concrete : plan.roofMat || MAT.roof, rc: flat ? '#8d8f92' : plan.roofColor,
        },
      };
    }
    s.door = s.shop ? { x: s.x0 + 60, z: 28, shop: s.shop } : { x: s.x0 + s.hx + s.plan.door.x + s.plan.door.w / 2, z: 31, shop: null };
    s.w = null; s.pop = this.popped.has(i); this.slots.set(i, s); return s;
  }
  slotWorld(s) {
    if (!s.w) {
      const w = s.shop ? buildShop(s.seed, s.shop, !this.T.noRoad, Haunt.ep(0, this.T.gw | 0)) : buildHouse(s.plan, s.P);
      // Furnishings never modify w.blk voxels: defer furnishWorld/furnishShop to slotInsts(s) called only when populate() pops near player!
      s.w = Runs.of(w.blk, w.sx, w.sy, w.sz);
      s.w.insts = null;
      if (!s.flora) s.flora = (w.meta && w.meta.flora || []).map(t => Object.assign({}, t, { x: t.x + s.x0, y: LG, R: Math.ceil(Sp.reach(t.sp, t.H)) }));
      s.map = new Uint16Array(w.pal.length);
      for (let i = 1; i < w.pal.length; i++) s.map[i] = this.bid(w.pal[i][0], w.pal[i][1]);
      this.slru.push(s);
      if (this.slru.length > (Mem.small() ? 3 : 6)) { const o = this.slru.shift(); o.w = null; o.map = null; }
    }
    return s.w;
  }
  slotInsts(s) {
    if (s._insts) return s._insts;
    const w = s.shop ? buildShop(s.seed, s.shop, !this.T.noRoad, Haunt.ep(0, this.T.gw | 0)) : buildHouse(s.plan, s.P);
    if (s.shop) furnishShop(w); else furnishWorld(w, s.P);
    s._insts = w.insts;
    w.free();
    return s._insts;
  }
  slotSky(s) {
    if (s.sky) return s.sky;
    const w = this.slotWorld(s), m = s.map, out = [], sx = w.sx, sz = w.sz, sy = w.sy;
    const at = (x, y, z) => {
      let v = Runs.at(w, x, y, z);
      if (!v && x + 1 < sx) v = Runs.at(w, x + 1, y, z);
      if (!v && z + 1 < sz) { v = Runs.at(w, x, y, z + 1); if (!v && x + 1 < sx) v = Runs.at(w, x + 1, y, z + 1); }
      return v;
    };
    for (let z = 0; z < sz; z += 2) {
      let run = null;
      for (let x = 0; x < sx; x += 2) {
        let y = sy - 1; while (y >= GY && !at(x, y, z)) y--;
        if (y < GY) { run = null; continue; }
        const y1 = y + 1, id = m[at(x, y, z)];
        let y0 = y, id2 = 0; while (y0 > GY && (id2 = m[at(x, y0 - 1, z)]) === id) y0--;
        if (run && run[3] === y0 && run[4] === y1 && run[5] === id && run[0] + run[2] === x) run[2] += 2;
        else out.push(run = [x, z, 2, y0, y1, id]);
        if (y0 > GY && id2) { let y2 = y0 - 1; while (y2 > GY && m[at(x, y2 - 1, z)] === id2) y2--; out.push([x, z, 2, y2, y0, id2]); run = null; }
      }
    }
    return s.sky = out;
  }
  // Step 6: Coarse lot/building Runs mip pyramid stamping for far-LOD at step >= 2 via Runs.mip(runs, step)
  slotMipSky(s, step) {
    if (step <= 2) return this.slotSky(s);
    const cache = s._msky || (s._msky = {});
    if (cache[step]) return cache[step];
    const w = this.slotWorld(s), m = s.map, mw = Runs.mip(w, step), out = [];
    const gyMip = Math.floor(GY / step), sx = mw.sx, sz = mw.sz, sy = mw.sy;
    for (let mz = 0; mz < sz; mz++) {
      let run = null;
      const z = mz * step;
      for (let mx = 0; mx < sx; mx++) {
        let my = sy - 1; while (my >= gyMip && !Runs.at(mw, mx, my, mz)) my--;
        if (my < gyMip) { run = null; continue; }
        const id = m[Runs.at(mw, mx, my, mz)];
        let my0 = my, id2 = 0;
        while (my0 > gyMip && (id2 = m[Runs.at(mw, mx, my0 - 1, mz)]) === id) my0--;
        const x = mx * step, y0 = Math.max(GY, my0 * step), y1 = (my + 1) * step;
        if (run && run[3] === y0 && run[4] === y1 && run[5] === id && run[0] + run[2] === x) run[2] += step;
        else out.push(run = [x, z, step, y0, y1, id]);
        if (my0 > gyMip && id2) {
          let my2 = my0 - 1;
          while (my2 > gyMip && m[Runs.at(mw, mx, my2 - 1, mz)] === id2) my2--;
          out.push([x, z, step, Math.max(GY, my2 * step), y0, id2]);
          run = null;
        }
      }
    }
    return (cache[step] = out);
  }
  // ---- landforms, surfaces & biome palettes ----
  rfx() {
    return this._rf || (this._rf = {
      red: ['#b5673f', '#c8794a', '#a4552f', '#d9a066', '#b5673f', '#8f4a2c', '#c8794a', '#e0b47a', '#a4552f', '#c8794a', '#d9a066', '#8f4a2c'].map(c => this.bid(MAT.stone, c)),
      bas: ['#3a3836', '#2e2c2b', '#45413e'].map(c => this.bid(MAT.stone, c)),
      ash: this.bid(MAT.sand, '#5d5754'), lava: this.bid(MAT.lava, '#ff6a1e'), cool: this.bid(MAT.stone, '#241f1e'),
      crys: ['#c58bff', '#7fe8ff', '#ffd27a'].map(c => this.bid(MAT.glow, c)), steam: 0,
    });
  }
  lavaId(code) {
    const R = this.rfx(), L = R.lv || (R.lv = []); if (L[code]) return L[code];
    const id = L[code] = this.bid(MAT.lava, '#ff6a' + (0x1e + code).toString(16).padStart(2, '0'));
    this.wave[id] = 32 + code; return id;
  }
  steam() { const R = this.rfx(); return R.steam || (R.steam = this.bid(MAT.plain, '#f2f5f7')); }
  trod(s) {
    const B = this.B;
    return s === B.grass || s === B.fgrass || s === B.dirt || s === B.tgrass
      || s === B.agrass || s === B.pgrass || s === B.sgrass || s === B.wgrass;
  }
  trail() { return this._trl || (this._trl = this.bid(MAT.dirt, '#8f7250')); }
  surf(x, z, h, sl, b, m, f, rk, sd, lod, lf, hot, sea) {   // lod: 0 the exact blocks, else the cell of a coarse caller; sea: the water here is the sea
    const B = this.B; let s, u = B.dirt;
    if (lf) {
      const R = this.rfx();
      if (lf === 4) {
        if (hot) {
          const clumping = hash2(x, z, 73);
          if (clumping < 0.38) { this._u = R.lava; return R.bas[(clumping * 7 | 0) % 3]; }
          return this._u = R.lava;
        }
        return this._u = R.cool;
      }
      if (lf === 2) return this._u = R.bas[(hash2(x >> 1, z >> 1, 31) * 3) | 0];
      if (lf === 3) { this._u = R.bas[0]; return R.ash; }
      if (rk) return this._u = R.red[1];
    }
    const eco = Eco.on(this.T);
    if (eco) { s = Eco.cover(this, x, z, h, sl, b, m, f, rk, sd, lod, sea); u = this._u; }
    else if (rk) s = u = B.rock;
    else if (sd || h <= WL + 1) { if (b === 1 && h >= WL) s = B.snow; else s = u = b === 7 && !sd ? B.mud : B.sand; }
    else if (m > .22 && (sl >= 2 || h > LG + 110)) { s = h > LG + (b === 1 ? 40 : MELT_H) && sl < 3 ? B.snow : B.rock; u = B.stone; }
    else if (b === 0) s = f > .45 ? (!lod && hash2(x, z, 77) < .12 ? B.dirt : B.fgrass) : B.grass;
    else if (b === 2) { s = B.sand; u = B.sstone; }
    else s = B.bg[b];
    if (!this._nc && (eco ? (b === 0 || b === 4 || b === 5) && !rk && !sd && h > WL + 1 : s === B.grass || s === B.agrass || s === B.pgrass || (s === B.fgrass || s === B.dirt && b === 0) && Field.on(this.T))) {   // (a field cleared in a wood has no bare spots of the wood)
      const c = this.T.crop(x, z, b, m, f);
      if (c) s = !lod ? Farm.ground(this, x, z, c) : this.ffx()[Field.on(this.T) ? 'far' : 'g'][c];
    }
    this._u = u; return s;
  }
  surfMaj(x, z, h, step, s0) {
    const T = this.T, d = step / 4, a = _mj; let best = s0, bn = 1;
    for (let i = 0; i < 4; i++) a[i] = this.surf(x + (i & 1 ? d : -d), z + (i & 2 ? d : -d), h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, T.rk, T.sand, step, T.lf, false, T.sea);
    for (let i = 0; i < 4; i++) {
      let n = 0; for (let j = 0; j < 4; j++) if (a[j] === a[i]) n++;
      if (n > bn || n === bn && a[i] === s0) { bn = n; best = a[i]; }
    }
    return best;
  }
  lodGrass(x, z, s, step, FF) {
    const B = this.B;
    if (s !== B.grass && s !== B.sgrass && s !== B.pgrass && s !== B.agrass && s !== B.tgrass) return 0;
    const mg = vnoise(x / 23, z / 23, this.seed + 311) - .56; if (mg <= 0) return 0;
    const a = Math.floor(x / step), b = Math.floor(z / step);
    if (hash2(a, b, this.seed + 4243) >= Math.min(.9, mg * 2.4)) return 0;
    return s === B.sgrass ? B.dry2 : s === B.agrass ? FF.dryg : hash2(a, b, this.seed + 4244) < .34 ? FF.tall : FF.tall2;
  }
  ffx() {
    if (this._ff) return this._ff;
    const b = (m, c) => this.bid(m, c), lv = c => this.bid(MAT.leaves, c);
    const g = [
      0, b(MAT.grass, '#cdb04c'), b(MAT.grass, '#86a84a'), b(MAT.grass, '#a89a3e'),
      b(MAT.grass, '#8f84a8'), b(MAT.dirt, '#6e5238'), b(MAT.grass, '#74b34c'),
    ];
    const far = [0, '#d9bf66', '#a9bf5c', '#8f9a3a', '#7d7a94', '#d9bf66', '#74ad4b'].map(c => c && b(MAT_CROP, c));   // (a field in a far tile: its colour is the shader's, 19_field.js; this one is the mean of its year, for the maps and the ray horizon)
    return this._ff = {
      g, far, k: new Map(g.map((id, i) => [id, i]).concat(far.map((id, i) => [id, i]))),
      wheat: lv('#e2c35a'), ear: lv('#f0d77a'), rye: lv('#9dbb50'), rear: lv('#c9cf6a'),
      sun: b(MAT.petal, '#f2c21e'), sunc: b(MAT.plain, '#5a3d20'), lav: lv('#6f8a5a'), lavf: b(MAT.petal, '#8a6fd0'),
      ridge: b(MAT.dirt, '#5c4430'), hay: b(MAT.plain, '#d9bb55'), moss: b(MAT.grass, '#4a7a34'),
      tall: lv('#6fae4a'), tall2: lv('#8fc75a'), dryg: lv('#b8a84a'),
    };
  }
  gfx() {
    if (this._gf) return this._gf;
    const m = c => this.bid(MAT.gmoss, c);
    const G = this._gf = {
      moss: ['#4ae8b0', '#7dff8a', '#58c8ff', '#b890ff'].map(m),
      coral: ['#ff8ab8', '#ffb05a', '#b48cff', '#5ae0e8'].map(m),
      bead: HANG_HEX.map(c => this.bid(MAT.biolum, c)),
    };
    for (const k in G) for (const id of G[k]) this.nat[id] = 1;
    return G;
  }
  seabed(x, z, h, dep, r, sd, g, GF, put) {
    const pn = vnoise(x / 13, z / 13, sd) + g * .3 - (g > 0 ? .5 : .7); if (pn <= 0) return false;
    const kd = (hash2(x >> 3, z >> 3, sd + 1) * 3) | 0, ci = (hash2(x >> 4, z >> 4, sd + 2) * 4) | 0, B = this.B.bio;
    if (kd === 0) {
      if (r >= Math.min(.12, pn * .5)) return false;
      const t = B[[4, 5, 3, 0][ci]];
      put(x, h, z, GF.coral[ci]); put(x, h + 1, z, t); if (r < .03) put(x, h + 2, z, t);
      return true;
    }
    if (kd === 1) {
      const u = hash2(x >> 1, z >> 1, sd + 3); if (u >= Math.min(.3, pn * 1.2) || dep < 5) return false;
      const n = Math.min(dep - 3, 1 + ((u * 97) & 1) + (r < .3 ? 1 : 0));
      for (let y = 0; y < n; y++) put(x, h + y, z, GF.coral[ci]);
      return true;
    }
    if (r >= Math.min(.07, pn * .3)) return false;
    const n = Math.min(dep - 1, 2 + (r * 1000 & 3));
    for (let y = 0; y < n; y++) put(x, h + y, z, B[y === n - 1 ? 6 : 2]);
    return true;
  }
  gbark(t) { return t.b === 0 && t.kind ? this.B.bark2 : this.B.bark; }
  gleaf(t) {
    const B = this.B, i = (t.seed >>> 3) % 3;
    return t.b === 4 ? B.aleaf[i] : t.b === 5 ? (i ? B.leaf[4] : B.pleaf) : t.b === 3 ? B.tleaf[i & 1] : t.b === 8 ? B.cap3[i] : t.kind ? B.leaf[3] : B.leaf[i];
  }
  sleaf(t) {
    const B = this.B, b = t.b, k = t.k;
    if (t.sp) return Sp.ids(this, t).lf[0];
    return t.palm || b === 3 ? B.tleaf[k & 1] : b === 2 ? B.cactus : b === 1 ? B.leaf[2] : b === 6 ? B.dry2 : b === 7 ? B.wleaf[0]
      : b === 8 ? B.cap3[k % 3] : b === 4 ? B.aleaf[k % 3] : b === 5 ? B.leaf[4] : B.leaf[k === 3 ? 3 : k === 4 ? 2 : k % 2];
  }
  wid(sea, dep) { return (sea ? this.B.sea : this.B.lake)[dep <= 1 ? 0 : dep <= 3 ? 1 : dep <= 8 ? 2 : 3]; }
  // is nothing of a chunk to be seen: every cell of it stops the light, and so does every cell that touches it from outside. Four of ten
  // chunks of new land are such (the rock under the surface: ores and layers, so no uniform bricks), and each cost a copy of 9396 cells, a trip to the
  // mesher and an empty answer. Read from the top, where the open air of a chunk on the surface answers at once
  buried(col, cy) {
    if (cy >= LNCY - 1) return false; const tr = this.transp, sh = this.shp, C = col.ch || col.z, cz = col.cz, cx = col.cx;
    // the cells of a brick from i on, by the step d and rows of 16 that are D apart: n rows
    const full = (b, i, d, D, n) => {
      if (typeof b === 'number') { if (b >= 0) return b > 0 && !tr[b] && !sh[b]; b = Cold.into(-b, _cbrk); }
      for (; n--; i += D) for (let k = 0, o = i; k < 16; k++, o += d) { const id = b[o]; if (!id || tr[id] || sh[id]) return false; } return true;
    };
    if (!full(C[cy], 4080, 1, -16, 256) || !full(C[cy + 1], 0, 1, 16, 16) || cy && !full(C[cy - 1], 3840, 1, 16, 16)) return false;
    const by = (x, z) => { const n = this.own(x, z); return (n.ch || n.z)[cy]; };
    return full(by(cx - 1, cz), 15, 16, 256, 16) && full(by(cx + 1, cz), 0, 16, 256, 16) && full(by(cx, cz - 1), 240, 1, 256, 16) && full(by(cx, cz + 1), 0, 1, 256, 16);
  }
  meshChunk(col, cy) {
    const ld = col.todo > 0, aw = (ld || this.dirty.size >= MESHW_EDITS) && MeshW.ready(col), keep = aw && !ld;
    col.sv = (col.sv | 0) + 1; col.tf = null;   // (its plants are read again too: Blade.scan)
    if (!aw) this.fin(col);
    if (!col.mesh) col.mesh = new Array(LNCY).fill(null);
    if (col.mj) col.mj[cy] = 0;
    if (col.sm) col.sm[cy] = null;
    const cx = col.cx, cz = col.cz, cch = col.ch || col.z, c = cch[cy], tr = this.transp;
    const drop = () => { this.gdirty.add(ckey(cx >> 1, cz >> 1)); col.mesh[cy] = null; };
    if (!keep) drop();
    if (c === 0) { col.bur &= ~(1 << cy); if (keep) drop(); if (aw) this.fin(col); return; }
    { const b = this.buried(col, cy); col.bur = b ? col.bur | 1 << cy : col.bur & ~(1 << cy); if (b) { if (keep) drop(); if (aw) this.fin(col); return; } }   // (bur: the bits of the buried chunks, for Blade.scan)
    /* (the padded copy lies in the memory of the core, and what is read for it (a neighbour made now, a cold chunk packed) can make that
       memory grow: a growth leaves the view taken before without its memory, and what is written after it is lost. So the view is asked
       for again when the copy is made, and a copy whose view was replaced meanwhile is made again into the view of now) */
    let P = aw ? MeshW.buf() : Core.on ? Core.pad : _pad; const y0 = cy * 16, bed = this.B.stone, mine = !aw && Core.on;
    for (let again = 0; ; again++) { try {
    for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
      const nc = !ox && !oz ? col : this.own(cx + ox, cz + oz), nb = nc.ch || nc.z;
      let lastCy = -1, lastSrc = null;
      if (!ox && !oz) {
        for (let py = 0; py < PADY; py++) {
          const wy = y0 - PADB + py, bcy = wy >> 4;
          let src;
          if (wy < 0) src = bed;
          else if (wy >= LSY) src = 0;
          else if (bcy === lastCy) src = lastSrc;
          else { lastCy = bcy; const raw = nb[bcy]; src = lastSrc = typeof raw === 'number' && raw < 0 ? Cold.into(-raw, _cbrk) : raw; }
          const ly = (wy & 15) << 8, row0 = py * 324 + 19;
          if (typeof src === 'number') {
            for (let pz = 0; pz < 16; pz++) P.fill(src, row0 + pz * 18, row0 + pz * 18 + 16);
          } else {
            for (let pz = 0, d = row0, q = ly; pz < 16; pz++, d += 2) for (const e = q + 16; q < e;) P[d++] = src[q++];   // (a plain loop: a view and a set() for each row of 16 cost twice as much)
          }
        }
        continue;
      }
      const px0 = ox < 0 ? 0 : ox > 0 ? 17 : 1, px1 = ox < 0 ? 0 : ox > 0 ? 17 : 16;
      const pz0 = oz < 0 ? 0 : oz > 0 ? 17 : 1, pz1 = oz < 0 ? 0 : oz > 0 ? 17 : 16;
      for (let py = PADB - 3; py < PADY; py++) {
        const wy = y0 - PADB + py, src = wy < 0 ? bed : wy >= LSY ? 0 : nb[wy >> 4], ly = (wy & 15) << 8;
        if (typeof src === 'number' && src < 0) {
          const h = -src;
          for (let pz = pz0; pz <= pz1; pz++) {
            const lz = ((pz + 15) & 15) << 4, dst = (py * 18 + pz) * 18;
            for (let px = px0; px <= px1; px++) P[dst + px] = Cold.at(h, ly | lz | ((px + 15) & 15));
          }
        } else if (typeof src === 'number') {
          for (let pz = pz0; pz <= pz1; pz++) for (let px = px0; px <= px1; px++) P[(py * 18 + pz) * 18 + px] = src;
        } else {
          for (let pz = pz0; pz <= pz1; pz++) {
            const lz = ((pz + 15) & 15) << 4, dst = (py * 18 + pz) * 18;
            for (let px = px0; px <= px1; px++) P[dst + px] = src[ly | lz | ((px + 15) & 15)];
          }
        }
      }
    }
    } catch (e) { if (!mine || again > 2) throw e; Core.views(); if (P === Core.pad) throw e; }
    if (mine) Core.views(); if (!mine || P === Core.pad || again > 2) break; P = Core.pad; }
    const ax = (cx & 1) * 16 - 1, ay = y0 - PADB, az = (cz & 1) * 16 - 1;
    if (Blade.live()) Blade.strip(this, P, [cx * 16 - 1, ay, cz * 16 - 1]);   // the low plants are drawn as blades (23_blade.js)
    if (this.nshp) {
      const sv = Shape.cut(this, P, ax, ay, az);
      if (sv || col.sm) (col.sm || (col.sm = new Array(LNCY).fill(null)))[cy] = sv;
      if (keep) this.gdirty.add(ckey(cx >> 1, cz >> 1));
    }
    if (aw) { MeshW.send(this, col, cy, P, ax, ay, az); return; }
    if (Core.rec) Core.rec.push(P.slice());
    if (Core.on) {
      if (!Core.verify && Core.meshQ) {
        let mq; try { mq = Core.meshQ(this, ax, ay, az); } catch (e) { Core.on = false; console.warn('Rust core: ' + e); mq = null; }
        if (Core.on) { if (mq) col.mesh[cy] = mq; return; }
      }
      let m; try { m = Core.mesh(this, ax, ay, az); } catch (e) { Core.on = false; console.warn('Rust core: ' + e); m = this.meshJs(P, ax, ay, az); }
      if (Core.verify) {
        const j = this.meshJs(Core.pad, ax, ay, az);   // (the view of now: the first call of the kernel makes room for its lists, and the memory may have grown)
        const eq = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
        if (!!m !== !!j || (m && (m.no !== j.no || m.nt !== j.nt || !eq(m.vo, j.vo) || !eq(m.vt, j.vt)))) {
          Core.miss('mesh', [col.cx, cy, col.cz, m && m.no, j && j.no, m && m.nt, j && j.nt]);
        }
      }
      if (m) { m.vo = packQuads(m.vo); m.vt = packQuads(m.vt); col.mesh[cy] = m; }
      return;
    }
    const m = this.meshJs(P, ax, ay, az);
    if (m) { m.vo = packQuads(m.vo); m.vt = packQuads(m.vt); col.mesh[cy] = m; }
  }
  ownBind() {
    const B = this.ownB || (this.ownB = new Uint8Array(OWN_N * OWN_N));
    gl.activeTexture(gl.TEXTURE0 + OWN_U); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!this.ownT) {
      this.ownT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ownT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, OWN_N, OWN_N, 0, gl.RED, gl.UNSIGNED_BYTE, B);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      Mem.setTex('own', OWN_N * OWN_N);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.ownT);
      if (this.ownR1 >= this.ownR0) {
        const r0 = this.ownR0, n = this.ownR1 - r0 + 1;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, OWN_N, n, gl.RED, gl.UNSIGNED_BYTE, B.subarray(r0 * OWN_N, (r0 + n) * OWN_N));
      }
    }
    this.ownR0 = OWN_N; this.ownR1 = -1; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  covered(k, tx, tz) {
    if (this.lods[k].has(ckey(tx, tz))) return true;
    if (!k) return !!this.cols && this.fineWhole(tx, tz);
    return this.covered(k - 1, 2 * tx, 2 * tz) && this.covered(k - 1, 2 * tx + 1, 2 * tz)
      && this.covered(k - 1, 2 * tx, 2 * tz + 1) && this.covered(k - 1, 2 * tx + 1, 2 * tz + 1);
  }
  lodQ(d) { let k = 0; const top = this.lodTop(); while (k < top && this.lodR(k + 1) < d) k++; return 1 << k; }
  hzFloor(x, z, d) { const T = this.T; return T && T.cliff && Math.abs(x - T.lx / 2) < 1700 + d && z > -200 - d && z < 2700 + d ? WLB - 1 : WL0 - 1; }
  fineWhole(tx, tz) { const B = this.ownB; if (!B || !this.fineReady(tx, tz)) return false; for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) if (B[Own.at(B, tx * 4 + i, tz * 4 + k)] < 255) return false; return true; }
  _grpSync() {
    if (!this._grpDirty && this._grpList && this._grpList.length === this.groups.size) return this._grpList;
    this._grpDirty = 0;
    const n = this.groups.size, arr = this._grpList = new Array(n);
    if (!this._grpBox || this._grpBox.length < n * 6) this._grpBox = new Float32Array(Math.max(256, n * 2) * 6);
    const B = this._grpBox; let i = 0;
    for (const g of this.groups.values()) {
      arr[i] = g;
      const o = i * 6;
      B[o] = g.x0; B[o + 1] = g.y0; B[o + 2] = g.z0; B[o + 3] = g.x1; B[o + 4] = g.y1; B[o + 5] = g.z1;
      i++;
    }
    return arr;
  }
  fineReady(tx, tz) {
    if (this._snapTiles && this._snapTiles.has(ckey(tx, tz))) return true;
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const c = this.cols.get(ckey(tx * 4 + i, tz * 4 + k)); if (!c || !c.ready) return false; }
    return true;
  }
  drawPass(cam, pass) {
    const u = PM.u, R = this.farR() + 40, px = this.px, pz = this.pz, coarse = cam.coarse || this.noX, tk = !!cam.take;
    const cut = u.uLod != null, r1 = this.lodR(1), own = this._own || (this._own = new Map()); let cu = 1e9;
    if (!pass) own.clear();
    const fine = (tx, tz) => { const k = ckey(tx, tz); let v = own.get(k); if (v === undefined) own.set(k, v = this.fineWhole(tx, tz)); return v; };
    const ly = this.layer | 0;
    const OE = this._ownE || (this._ownE = { has: (k, tx, tz) => { const l = this.lods[k].get(ckey(tx, tz)); return l ? l.f ? 2 : 1 : 0; }, R: k => this.lodR(k), tun: (k, tx, tz) => this.tunYield(k, tx, tz), no: () => false, o: [0, 0, 0, 0] });
    OE.fine = coarse ? OE.no : fine; OE.px = px; OE.pz = pz; OE.top = this.lodTop(); OE.far = ly === 2; OE.farM = this.farM || 0; OE.ex = !coarse && this.inf;
    const wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
    if (cut && !wg) gl.uniform2f(u.uLodO, px, pz);   // (the second renderer measures from the eye of the scene)
    const oc = this._oc = cut && OE.ex && (wg ? !!this.ownB : u.uOwn != null && this.ownBind());
    Perf.tag = 1;
    const oz = ly === 1 ? FarLayer.f : 1, of = oc ? cam.ortho || cam.all ? -9 : 1 - oz : 0;
    this._oz = oz; this._of = of;   // (Land.inOn: the contents of houses take the same side)
    if (oc && of > -9) { if (wg) Wgpu.setOwn(this, 0, oz, OWN_N * 8 - 32, OWN_N - 1); else gl.uniform4f(u.uOwn, 0, oz, OWN_N * 8 - 32, OWN_N - 1); }
    const ci = cam._fi || (cam._fi = Land._fn = (Land._fn | 0) + 1), dv = !pass && ly !== 2 ? cam._dv = (cam._dv | 0) + 1 : 0;   // (the books of Land.shown)
    if (!coarse && ly !== 2) {
      const GL = this._grpSync(), GB = this._grpBox;
      for (let gi = 0, gn = GL.length; gi < gn; gi++) {
        const g = GL[gi], n = pass ? g.nt : g.no; if (!n) continue;
        const bo = gi * 6, gx0 = GB[bo], gy0 = GB[bo + 1], gz0 = GB[bo + 2], gx1 = GB[bo + 3], gy1 = GB[bo + 4], gz1 = GB[bo + 5];
        if (!cam.boxVisible(gx0, gy0, gz0, gx1, gy1, gz1)) continue;
        const c = this.inf ? Own.near(OE, g.x0, g.z0, g.x1, g.z1) : 1e9; if (c < 0) continue;
        if (this.keepT && Math.hypot(Math.max(gx0 - px, 0, px - gx1), Math.max(gz0 - pz, 0, pz - gz1)) > r1) continue;
        if (dv) (g._ds || (g._ds = []))[ci] = dv;
        if (dv) (g._dc || (g._dc = []))[ci] = c;
        if (cut && c !== cu) { cu = c; if (wg) Wgpu.setLod(0, cu, 0, 0, 0); else gl.uniform2f(u.uLod, 0, cu); }
        if (tk && !cam.take(n)) continue;
        useModel(g.M, u);
        g.mesh.draw(pass ? g.no : 0, n);
      }
    }
    if (!coarse && ly !== 2 && this._bootLot) {
      const bl = this._bootLot;
      let anyLeft = false;
      for (let gz = 0; gz < bl.ngz; gz++) for (let gx = 0; gx < bl.ngx; gx++) {
        if (this.groups.has(ckey(gx, gz))) continue;
        anyLeft = true;
        const g = bl.groups[gz * bl.ngx + gx]; if (!g) continue;
        const n = pass ? g.nt : g.no;
        if (!n || !cam.boxVisible(g.x0, g.y0 + this.ly, g.z0, g.x1, g.y1 + this.ly, g.z1)) continue;
        useModel(this._bootLotM, u);
        g.mesh.draw(pass ? g.no : 0, n);
      }
      if (!anyLeft) { bl.free(); this._bootLot = null; }
    }
    if (cut && cu !== 1e9) { if (wg) Wgpu.setLod(0, 1e9, 0, 0, 0); else gl.uniform2f(u.uLod, 0, 1e9); }
    if (oc) { if (wg) Wgpu.setOwn(null, 0, 0, 0, 0); else gl.uniform4f(u.uOwn, 0, 0, 0, 0); }
    if (Render.ug) { useModel(M_BLOCK, u); Perf.tag = 0; return; }
    const ex = cam.eye[0], ez = cam.eye[2];
    const far = l => {
      const dx = Math.max(l.x0 - px, 0, px - l.x1), dz = Math.max(l.z0 - pz, 0, pz - l.z1);
      if (dx * dx + dz * dz > R * R) return true;
      const d = Math.hypot(Math.max(l.x0 - ex, 0, ex - l.x1), Math.max(l.z0 - ez, 0, ez - l.z1));
      if (cam.bk > 0 && Horizon.box(cam, d, d + Math.hypot(l.x1 - l.x0, l.z1 - l.z0), l.y1)) { this.hid++; return true; }
      return false;
    };
    if (!pass) this.hid = 0;
    if (this.lodU) {
      if (oc) { if (wg) Wgpu.setOwn(this, 1e9, of, OWN_N * 8 - 32, OWN_N - 1); else gl.uniform4f(u.uOwn, 1e9, of, OWN_N * 8 - 32, OWN_N - 1); }
      this.drawU(cam, pass, cut, coarse, tk, far, fine, ly);
      if (oc) { if (wg) Wgpu.setOwn(null, 0, 0, 0, 0); else gl.uniform4f(u.uOwn, 0, 0, 0, 0); }
      if (cut) { if (wg) Wgpu.setLod(0, 1e9, 0, 0, 0); else gl.uniform2f(u.uLod, 0, 1e9); }
      useModel(M_BLOCK, u);
      Perf.tag = 0; return;
    }
    for (let k = ly === 2 ? 1 : 0; k < (ly === 1 ? 1 : LODN); k++) {
      const m = this.lods[k]; if (!m.size) continue;
      Perf.tag = 2 + k;
      const size = LODT * (2 << k), half = size / 2, o = OE.o;
      for (const l of m.values()) {
        const n = pass ? l.nt : l.no; if (!n) continue;
        if (far(l) || !cam.boxVisible(l.x0, l.y0, l.z0, l.x1, l.y1, l.z1) || !Own.tile(OE, k, l.x0, l.z0, size, o)) continue;
        if (tk && !cam.take(n)) continue;
        if (cut) {
          if (wg) {
            Wgpu.setLod(o[0], o[1], l.x0 + half, l.z0 + half, o[2]);
            if (oc) Wgpu.setOwn(this, o[3], of, OWN_N * 8 - 32, OWN_N - 1);
          } else {
            gl.uniform2f(u.uLod, o[0], o[1]);
            gl.uniform3f(u.uLodQ, l.x0 + half, l.z0 + half, o[2]);
            if (oc) gl.uniform4f(u.uOwn, o[3], of, OWN_N * 8 - 32, OWN_N - 1);
          }
        }
        useModel(l.M, u);
        l.mesh.draw(pass ? l.no : 0, n);
      }
    }
    if (oc) { if (wg) Wgpu.setOwn(null, 0, 0, 0, 0); else gl.uniform4f(u.uOwn, 0, 0, 0, 0); }
    if (cut) { if (wg) Wgpu.setLod(0, 1e9, 0, 0, 0); else gl.uniform2f(u.uLod, 0, 1e9); }
    useModel(M_BLOCK, u);
    Perf.tag = 0;
  }
  drawU(cam, pass, cut, coarse, tk, far, fine, ly) {
    const u = PM.u, K = this.lodU - 1, mK = this.lods[K], sK = LODT * (2 << K);
    for (let k = ly === 2 ? 1 : 0; k < (ly === 1 ? 1 : LODN); k++) {
      const m = this.lods[k]; if (!m.size) continue;
      Perf.tag = 2 + k;
      const half = LODT * (2 << k) / 2, n2 = Math.max(1, half / sK);
      for (const l of m.values()) {
        const n = pass ? l.nt : l.no; if (!n || far(l) || !cam.boxVisible(l.x0, l.y0, l.z0, l.x1, l.y1, l.z1)) continue;
        let mask = 0;
        if (k < K) { if (mK.has(ckey(Math.floor(l.x0 / sK), Math.floor(l.z0 / sK)))) continue; }
        else if (k > K) {
          for (let j = 0; j < 4; j++) {
            const a = Math.floor((l.x0 + (j & 1) * half) / sK), b = Math.floor((l.z0 + (j >> 1) * half) / sK);
            let any = false;
            for (let z = 0; z < n2 && !any; z++) for (let x = 0; x < n2; x++) if (mK.has(ckey(a + x, b + z))) { any = true; break; }
            if (any) mask |= 1 << j;
          }
          if (mask === 15) continue;
        }
        if (!k && !coarse && fine(l.x0 / TILE, l.z0 / TILE)) continue;
        if (tk && !cam.take(n)) continue;
        if (cut) { gl.uniform2f(u.uLod, mask ? 1e9 : 0, 1e9); gl.uniform3f(u.uLodQ, l.x0 + half, l.z0 + half, mask); }
        useModel(l.M, u); l.mesh.draw(pass ? l.no : 0, n);
      }
    }
  }
  drawOpaque(cam) { this.drawPass(cam, 0); Blade.draw(this, cam); }
  drawTransp(cam) {
    const uw = Render.lo && Render.lo.uw;
    if (!uw && !Render.ug && this.layer !== 2) Sea.draw(cam, this);
    if (uw) gl.disable(gl.CULL_FACE);
    this.drawPass(cam, 1);
    if (uw && Render.lo.clipY == null) gl.enable(gl.CULL_FACE);
  }
  // the preview of this land is over and the game goes on in it (a saved game shown on the start screen and then entered): its
  // terrain is made anew for the game, handed the making of the old one (Terr.pre) and what that one may leave (Terr.left). A
  // flag put down on the same terrain would keep everything the preview made with it as if the world had made it
  real() {
    const T0 = this.T; if (!T0 || !T0._fastHz) return;
    const opt = Object.assign({}, this.opt); delete opt.fastHz; this.opt = opt; Settle.forget(this);
    const T = new Terr(this.seed, this.lot.sx, this.lot.sz, Object.assign({}, opt, { tPre: T0.pre() }));
    T.adopt(T0.left()); this.T = T;
  }
  free() {
    LodPool.drop(this);
    RayFar.drop(this);
    Settle.forget(this);
    if (Core.land === this) { Core.land = null; Core.palN = 0; }
    if (MeshW.land === this) { MeshW.land = null; MeshW.palN = 0; }
    if (this._bootLot) { this._bootLot.free(); this._bootLot = null; }
    for (const g of this.groups.values()) g.mesh.free();
    for (const m of this.lods) { for (const l of m.values()) l.mesh.free(); m.clear(); }
    for (const b of this.fb.values()) b.mesh.free();
    for (const c of this.cols.values()) this.cfree(c);
    this.groups.clear(); this.fb.clear(); this.cols.clear();
    this._grpList = this._grpBox = null; this._grpDirty = 1;
    if (this.ownT) { gl.deleteTexture(this.ownT); this.ownT = null; Mem.setTex('own', 0); }
    this.ownB = null;
    if (this.lv) { this.lv.free(); this.lv = null; Mem.setTex('lv', 0); }
  }
}

