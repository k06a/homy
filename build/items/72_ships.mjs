// ---------- big ships put together from parts (the ships of the sea: src/game/38_port.js plans, src/game/77_ship.js sails) ----------
// Twenty kinds, from a 200 m container ship to an 18 m sailing yacht. A ship is not a catalog item: like the cars of the street (CAR in
// 71_cars.mjs) its model is drawn from a look (SHIP.look(kind, n): proportions, colours, how much cargo, how many cranes) when one first
// sails into sight. Everything is described in metres here and drawn in voxels of the ship's own size (vs, cells per voxel): the
// smallest of 5, 10 or 20 cm that keeps the model within 1000 voxels along and 250 high (the limits of a model, 59_dsl.js). A container
// ship is built of 20 cm voxels (the size of a cell of the world), a tug of 5 cm ones like the furniture.
// The hull is one generator for all: the half width at every station and height follows from a few numbers (where the bow and the stern
// begin to narrow, the rake of the stem, the flare, the bilge, the rise of the run), drawn as a shell whose thickness closes every gap
// between neighbouring rows; the kinds differ in what stands on the deck: houses with rows of windows, funnels, cranes, containers,
// spheres of gas, masts and sails, paddle wheels, fans. The model faces +z (the bow at max z), the keel at y 0, centred on x.
// make() also measures the walkable top of every cell column (veh.hc, cells), so the decks are solid ground for the player (74_town.js).

// the colours of a ship: [label, colour, material]
const SH_SLOTS = [['Корпус', '#1d3a6b', 'metal'], ['Днище', '#a3342c', 'metal'], ['Ватерлиния', '#1b1b1f', 'metal'], ['Палуба', '#7a3b2e', 'metal'], ['Надстройка', '#f4f1ea', 'metal'],
  ['Окна', '#2f4f6a', 'glass'], ['Труба', '#e8e2d2', 'metal'], ['Полоса', '#c8202a', 'metal'], ['Металл', '#8a8f98', 'metal'], ['Шлюпки', '#f28c28', 'plain'],
  ['Груз', '#c8202a', 'metal'], ['Груз', '#3a5fa8', 'metal'], ['Груз', '#1f8a5b', 'metal'], ['Груз', '#e2b84a', 'metal'], ['Паруса', '#f4efe2', 'fabric'],
  ['Красный огонь', '#ff3a2a', 'glow'], ['Зелёный огонь', '#3cff6a', 'glow'], ['Белый огонь', '#fff2c0', 'glow'], ['Резина', '#2a2a30', 'plain'], ['Вода', '#4aa8d8', 'water'], ['Дерево', '#9a6a3a', 'wood']];
const SH = { hull: 0, bot: 1, boot: 2, deck: 3, sup: 4, win: 5, fun: 6, band: 7, met: 8, boat: 9, c0: 10, sail: 14, red: 15, grn: 16, wht: 17, blk: 18, pool: 19, wood: 20 };
// palettes the looks pick from
const SH_PAL = {
  merch: ['#1d3a6b', '#2a2a30', '#8a2a24', '#1f5a3a', '#3a5fa8', '#5a5f68', '#c8462a', '#0f6e8c'], white: ['#f4f1ea', '#eef2f4', '#f8f6ee'], navy: ['#7f8891', '#6e7780', '#8a929a'],
  deck: ['#7a3b2e', '#3f6a4a', '#8a5a3a', '#6e7480', '#9a4a2a'], fun: [['#e8e2d2', '#c8202a'], ['#2a2a30', '#f2c230'], ['#3a5fa8', '#f4f1ea'], ['#f28c28', '#1d2a55'], ['#c8202a', '#f4f1ea'], ['#1f8a5b', '#f4f1ea'], ['#f4f1ea', '#3a5fa8'], ['#2a2a30', '#c8202a']],
  box: ['#c8202a', '#3a5fa8', '#1f8a5b', '#e2b84a', '#f28c28', '#8a2a24', '#5a5f68', '#f4f1ea', '#0f6e8c', '#7a3fa8', '#2a2a30', '#c9a273'],
  yacht: ['#f4f1ea', '#1d2a55', '#2a2a30', '#c8c2b2', '#8a2a24'], wood: ['#9a6a3a', '#7a4a2a', '#b88a5a'], sail: ['#f4efe2', '#efe6d0', '#f8f6ee', '#e8dcc0'],
};
// a small generator of numbers of its own (the files of build/items also run in node, without the game's RNG)
const shRng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// The kinds. L, B — length and beam; D — the main deck over the keel; T — the draught; H — the whole height (masts, funnels); v — the cruising
// speed (m/s); pax — it carries passengers the player may board; ice — it goes where the sea freezes. hull: pb, ps — where the bow and the stern
// begin to narrow (share of the length), bow 'ship' | 'barge' | 'spoon' | 'clipper' | 'cat' | 'hover', bulb, rake (the keel is that much
// shorter at the stem, share of the bow), flare, fine (how sharp the waterline is), stern 'transom' | 'cruiser', rise (the run lifts the
// bottom towards the stern), sheer (the deck rises at the bow, m), vee (a V bottom of a fast boat).
const SHIP_K = [
  { id: 'container', e: '🚢', L: 200, B: 32, D: 17, T: 6, H: 46, v: 9, hull: { pb: .78, ps: .14, bulb: 1, rake: .3, flare: .25, fine: .6, rise: .55, sheer: 2 } },
  { id: 'tanker', e: '🛢️', L: 190, B: 32, D: 17, T: 6, H: 42, v: 7.5, hull: { pb: .84, ps: .12, bulb: 1, rake: .3, flare: .15, fine: .45, rise: .45, sheer: 1.5 } },
  { id: 'bulk', e: '🚢', L: 180, B: 30, D: 16, T: 6, H: 40, v: 7, hull: { pb: .83, ps: .13, bulb: 1, rake: .3, flare: .15, fine: .45, rise: .5, sheer: 1.5 } },
  { id: 'lng', e: '🚢', L: 190, B: 34, D: 17, T: 6, H: 44, v: 9, hull: { pb: .8, ps: .14, bulb: 1, rake: .3, flare: .2, fine: .55, rise: .5, sheer: 1.5 } },
  { id: 'carrier', e: '🚢', L: 180, B: 32, D: 12, T: 5, H: 44, v: 9, hull: { pb: .8, ps: .14, bulb: 1, rake: .25, flare: .2, fine: .55, rise: .5, sheer: 1 } },
  { id: 'cruise', e: '🛳️', L: 200, B: 32, D: 12, T: 6, H: 50, v: 9, pax: 1, hull: { pb: .78, ps: .16, bulb: 1, rake: .3, flare: .3, fine: .6, stern: 'cruiser', rise: .5, sheer: 1 } },
  { id: 'ferry', e: '⛴️', L: 150, B: 26, D: 10, T: 5, H: 36, v: 9, pax: 1, hull: { pb: .8, ps: .12, rake: .2, flare: .3, fine: .55, rise: .4, sheer: 1.5 } },
  { id: 'catferry', e: '⛴️', L: 60, B: 16, D: 5, T: 2, H: 15, v: 15, pax: 1, hull: { bow: 'cat', pb: .6, ps: .04, rake: .2, flare: .1, fine: .9, rise: .1, vee: 1 } },
  { id: 'river', e: '🛳️', L: 100, B: 12, D: 3.5, T: 1.6, H: 12, v: 6, pax: 1, hull: { pb: .9, ps: .08, rake: .3, flare: .1, fine: .5, stern: 'cruiser', rise: .2 } },
  { id: 'paddle', e: '🛳️', L: 62, B: 11, D: 3, T: 1.5, H: 19, v: 5, pax: 1, hull: { pb: .8, ps: .1, rake: .2, flare: .2, fine: .7, stern: 'cruiser', rise: .3, sheer: .8 } },
  { id: 'trawler', e: '🎣', L: 44, B: 10, D: 5, T: 3, H: 19, v: 6, hull: { pb: .72, ps: .12, rake: .25, flare: .35, fine: .7, rise: .35, sheer: 2.5 } },
  { id: 'tug', e: '🚢', L: 32, B: 11, D: 4.5, T: 3, H: 12, v: 6, hull: { pb: .68, ps: .2, rake: .3, flare: .3, fine: .5, stern: 'cruiser', rise: .3, sheer: 1.2 } },
  { id: 'icebreaker', e: '🧊', L: 120, B: 26, D: 11, T: 5, H: 40, v: 7, ice: 1, hull: { bow: 'spoon', pb: .72, ps: .14, rake: .75, flare: .2, fine: .5, rise: .4, sheer: 1.5 } },
  { id: 'research', e: '🔬', L: 80, B: 18, D: 7, T: 4, H: 24, v: 7, hull: { pb: .74, ps: .12, bulb: 1, rake: .3, flare: .3, fine: .6, rise: .4, sheer: 1.5 } },
  { id: 'destroyer', e: '⚓', L: 150, B: 18, D: 9, T: 4, H: 36, v: 11, hull: { pb: .62, ps: .08, rake: .4, flare: .35, fine: .9, rise: .3, sheer: 2.2 } },
  { id: 'tallship', e: '⛵', L: 76, B: 12, D: 6, T: 3, H: 45, v: 5, hull: { bow: 'clipper', pb: .72, ps: .15, rake: .7, flare: .2, fine: .8, stern: 'cruiser', rise: .4, sheer: 1.5 } },
  { id: 'yacht', e: '⛵', L: 18, B: 5, D: 2.2, T: 1.2, H: 24, v: 4, hull: { pb: .55, ps: .05, rake: .6, flare: .15, fine: .9, rise: .2, vee: 1, sheer: .3 } },
  { id: 'superyacht', e: '🛥️', L: 54, B: 10, D: 4.5, T: 2.2, H: 18, v: 10, hull: { pb: .62, ps: .05, rake: .35, flare: .3, fine: .9, rise: .2, vee: 1, sheer: .6 } },
  { id: 'hover', e: '🛥️', L: 30, B: 14, D: 2.4, T: 0, H: 10, v: 16, pax: 1, hull: { bow: 'hover', pb: .85, ps: .1 } },
  { id: 'barge', e: '🚢', L: 95, B: 12, D: 4, T: 2.4, H: 13, v: 4, hull: { bow: 'barge', pb: .9, ps: .06, rake: .5, fine: .5, rise: .3 } },
];
const SHIP_I = {}; SHIP_K.forEach((k, i) => { SHIP_I[k.id] = i; });

// ---- the drawing context: metres → voxels, and safe boxes ----
const shCtx = (m, q) => {
  const k = 5 / q.vs, cx = m.W / 2;
  const S = {
    m, q, k, cx, W: m.W, H: m.H, D: m.D, L: q.L * k, B: q.B * k,
    X: x => Math.round(cx + x * k), Y: y => Math.round(y * k), Z: z => Math.round(z * k), n: v => Math.max(1, Math.round(v * k)),
    // a box in voxels, cut to the model
    vb(x, y, z, w, h, d, s, sh) {
      const x0 = Math.max(0, x), y0 = Math.max(0, y), z0 = Math.max(0, z), x1 = Math.min(m.W, x + w), y1 = Math.min(m.H, y + h), z1 = Math.min(m.D, z + d);
      if (x1 > x0 && y1 > y0 && z1 > z0) m.box(x0, y0, z0, x1 - x0, y1 - y0, z1 - z0, s, sh);
    },
    // a box in metres: x from the centreline (its middle), y over the keel, z from the stern
    box(x, y, z, w, h, d, s, sh) { const a = S.X(x - w / 2), b = S.Y(y), c = S.Z(z); S.vb(a, b, c, Math.max(1, S.X(x + w / 2) - a), Math.max(1, S.Y(y + h) - b), Math.max(1, S.Z(z + d) - c), s, sh); },
    // a solid block, returning its box in voxels [x, y, z, w, h, d]. Solid, not hollow: the faces inside a hollow house are meshed too,
    // and every inner edge breaks into faces of one voxel (shaded corners do not merge, 10_vox.js greedyQuads)
    block(x, y, z, w, h, d, s, sh) {
      const a = S.X(x - w / 2), b = S.Y(y), c = S.Z(z), W = Math.max(1, S.X(x + w / 2) - a), Hh = Math.max(1, S.Y(y + h) - b), Dd = Math.max(1, S.Z(z + d) - c);
      S.vb(a, b, c, W, Hh, Dd, s, sh); return [a, b, c, W, Hh, Dd];
    },
    // a cylinder (cut to the model) along y, or along z / x
    cyl(x, y, z, r, h, s, sh, axis) {
      const R = Math.max(.6, r * k), n = Math.max(1, S.n(h)), r2 = R * R, [ca, a0, cb] = axis === 'z' ? [cx + x * k, S.Z(z), y * k] : axis === 'x' ? [y * k, S.X(x), z * k] : [cx + x * k, S.Y(y), z * k];
      for (let a = Math.floor(ca - R); a <= Math.ceil(ca + R); a++) for (let b = Math.floor(cb - R); b <= Math.ceil(cb + R); b++) {
        if ((a + .5 - ca) ** 2 + (b + .5 - cb) ** 2 > r2) continue;
        if (axis === 'z') S.vb(a, b, a0, 1, 1, n, s, sh); else if (axis === 'x') S.vb(a0, a, b, n, 1, 1, s, sh); else S.vb(a, a0, b, 1, n, 1, s, sh);
      }
    },
    ell(x, y, z, rx, ry, rz, s, sh) {   // an ellipsoid (cut to the model)
      const ex = cx + x * k, ey = y * k, ez = z * k, ax = Math.max(.6, rx * k), ay = Math.max(.6, ry * k), az = Math.max(.6, rz * k);
      for (let Y = Math.max(0, Math.floor(ey - ay)); Y <= Math.min(m.H - 1, Math.ceil(ey + ay)); Y++) for (let Z = Math.max(0, Math.floor(ez - az)); Z <= Math.min(m.D - 1, Math.ceil(ez + az)); Z++) {
        const t = 1 - ((Y + .5 - ey) / ay) ** 2 - ((Z + .5 - ez) / az) ** 2; if (t < 0) continue; const hw = ax * Math.sqrt(t), x0 = Math.max(0, Math.ceil(ex - hw - .5)), x1 = Math.min(m.W - 1, Math.floor(ex + hw - .5));
        if (x1 >= x0) m.box(x0, Y, Z, x1 - x0 + 1, 1, 1, s, sh);
      }
    },
    // a straight bar between two points (metres), w voxels thick
    bar(x0, y0, z0, x1, y1, z1, w, s, sh) {
      const a = [cx + x0 * k, y0 * k, z0 * k], b = [cx + x1 * k, y1 * k, z1 * k], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))) || 1, h = (w - 1) / 2;
      for (let i = 0; i <= n; i++) { const t = i / n; S.vb(Math.round(a[0] + (b[0] - a[0]) * t - h), Math.round(a[1] + (b[1] - a[1]) * t - h), Math.round(a[2] + (b[2] - a[2]) * t - h), w, w, w, s, sh); }
    },
  };
  return S;
};

// ---- the hull ----
// the half width (voxels) at station z and height y; dk — the deck height at z
const shHull = (S, h) => {
  const { m, q } = S, L = m.D, k = S.k, Dm = q.D * k, B2 = q.B * k / 2, Tv = q.T * k, pb = h.pb, ps = h.ps, sheer = (h.sheer || 0) * k;
  const dk = z => { const u = z / (L - 1); return Math.round(Dm + sheer * Math.max(0, (u - .75) / .25) ** 2 + sheer * .3 * Math.max(0, (.12 - u) / .12) ** 2); };
  const hw = (z, y, d) => {
    const u = (z + .5) / L, yn = Math.min(1, y / d); if (y > d) return 0;
    let f = 1;
    if (u > pb) {
      let t = (u - pb) / (1 - pb);
      if (h.bow === 'clipper' || h.bow === 'spoon') t *= 1 + h.rake * (1 - yn) ** 1.5; else t *= 1 + h.rake * (1 - yn);
      t /= 1 + (h.flare || 0) * yn;
      f = t >= 1 ? 0 : h.bow === 'barge' ? Math.sqrt(1 - t ** 6) : h.bow === 'spoon' ? (1 - t ** 1.6) ** .6 : (1 - t ** (1.2 + (h.fine || .5))) ** (.3 + (h.fine || .5) * .5);
    }
    if (u < ps) {
      const s = (ps - u) / ps, rise = (h.rise || 0) * d * .6 * s ** 1.6;
      if (y < rise) return 0;
      f *= h.stern === 'cruiser' ? Math.sqrt(Math.max(0, 1 - s * s * .9)) : 1 - .25 * s * s;
    }
    const hb = Math.max(2, Math.min(Tv * .6, B2 * .35, d * .5)), yb = Math.min(1, y / hb);
    f *= h.vee ? .35 + .65 * Math.sqrt(yb) : 1 - .4 * (1 - yb) ** 2;
    return B2 * f;
  };
  return { dk, hw };
};
// draws a hull of half width hw(z, y) centred at xc (voxels), keel at y0; paints the bottom, the boot top and the topsides.
// The hull is solid: a hollow one shows its inner faces to the mesher, twice the faces for nothing. Under the boot top, where only a
// diver sees it, it goes straight down to a flat bottom: the curves of the bilge, the run and the forefoot cost half the faces of a
// ship and are never seen from above the water
const shHullDraw = (S, H, xc, o) => {
  const { m } = S, L = m.D, Tv = Math.round(S.q.T * S.k), boot = Math.max(1, S.n(.6)), stripe = o.stripe, ylo = o.y0 || 0, yw = Math.max(0, Tv - boot - 1);
  const dks = [], rows = [];
  for (let z = 0; z < L; z++) { const d = H.dk(z); dks.push(d); const r = new Float32Array(d + 1); for (let y = 0; y <= d; y++) r[y] = Math.round(H.hw(z, y, d)); for (let y = 0; y < Math.min(yw, d); y++) r[y] = r[yw]; rows.push(r); }
  for (let z = 0; z < L; z++) {
    const r = rows[z], d = dks[z];
    for (let y = 0; y <= d; y++) {
      const h = r[y]; if (h <= 0) continue;
      const s = y < Tv - boot ? SH.bot : y < Tv + boot ? SH.boot : stripe && y >= d - stripe[0] ? stripe[1] : SH.hull;
      if (y === d) { S.vb(xc - h, ylo + y, z, 2 * h, 1, 1, o.deck != null ? o.deck : SH.deck, 4); S.vb(xc - h, ylo + y, z, 1, 1, 1, s, 5); S.vb(xc + h - 1, ylo + y, z, 1, 1, 1, s, 5); continue; }
      S.vb(xc - h, ylo + y, z, 2 * h, 1, 1, s, 4);
    }
  }
  return { dks, rows };
};
// railings along the deck edge from z0 to z1 (voxels): posts and a top rail about 1 m high
const shRail = (S, Hd, z0, z1, o = {}) => {
  const { m } = S, ph = S.n(1), step = Math.max(2, S.n(1.5)), s = o.s != null ? o.s : SH.sup;
  for (let z = Math.max(0, z0); z < Math.min(m.D, z1); z++) {
    const d = Hd.dks[z], h = Hd.rows[z][d]; if (!(h > 1)) continue;
    for (const x of [S.cx - h, S.cx + h - 1]) { S.vb(x, d + ph, z, 1, 1, 1, s, 5); if (z % step === 0 || o.solid) S.vb(x, d + 1, z, 1, ph - 1, 1, o.solid ? o.solid : s, 4); }
  }
};
// a house with rows of windows: x, y, z, w, h, d in metres (x its middle), tier — the height of a deck, o: s — the colour, win 0 none,
// bridge — the top deck has the wide windows of a bridge looking forward, round — the front corners are cut
const shHouse = (S, x, y, z, w, h, d, o = {}) => {
  const s = o.s != null ? o.s : SH.sup, tier = o.tier || 2.8, n = Math.max(1, Math.round(h / tier)), th = h / n;
  const [a, b, c, W, Hh, Dd] = S.block(x, y, z, w, h, d, s, 4);
  if (o.round) { const r = Math.min(W, Dd) * .25; for (let i = 0; i < r; i++) { const cut = Math.round(r - Math.sqrt(r * r - (r - i) ** 2)); S.m.del(a, b, c + Dd - 1 - i, cut, Hh, 1); S.m.del(a + W - cut, b, c + Dd - 1 - i, cut, Hh, 1); S.vb(a + cut, b, c + Dd - 1 - i, 1, Hh, 1, s, 4); S.vb(a + W - cut - 1, b, c + Dd - 1 - i, 1, Hh, 1, s, 4); } }
  if (o.win === 0) return;
  const pitch = Math.max(2, S.n(o.pitch || 1.6)), ww = Math.max(1, Math.round(pitch * .7));
  for (let t = 0; t < n; t++) {
    const top = t === n - 1 && o.bridge, wy0 = S.Y(y + t * th + th * (top ? .35 : .4)), wy1 = Math.max(wy0 + 1, S.Y(y + t * th + th * (top ? .85 : .78)));
    for (let yy = wy0; yy < Math.min(wy1, b + Hh - 1); yy++) {
      for (let i = 1; i < W - 1; i++) if (top || (i % pitch) < ww) { S.vb(a + i, yy, c + Dd - 1, 1, 1, 1, SH.win, 4); if (!top) S.vb(a + i, yy, c, 1, 1, 1, SH.win, 4); }
      for (let j = 1; j < Dd - 1; j++) if ((top && j > Dd - 1 - S.n(3)) || (j % pitch) < ww) { S.vb(a, yy, c + j, 1, 1, 1, SH.win, 4); S.vb(a + W - 1, yy, c + j, 1, 1, 1, SH.win, 4); }
    }
    if (o.balc && !top) { const by = S.Y(y + t * th); S.vb(a - 1, by, c + 1, 1, 1, Dd - 2, s, 5); S.vb(a + W, by, c + 1, 1, 1, Dd - 2, s, 5); S.vb(a - 1, by + S.n(1), c + 1, 1, 1, Dd - 2, SH.win, 6); S.vb(a + W, by + S.n(1), c + 1, 1, 1, Dd - 2, SH.win, 6); }
  }
};
const shFunnel = (S, x, y, z, w, h, d, round) => {
  if (round) { S.ell(x, y + h - .5, z + d / 2, w / 2, .6, d / 2, SH.blk); for (let i = 0; i < 1; i++) S.cyl(x, y, z + d / 2, w / 2, h - .6, SH.fun, 4); S.cyl(x, y + h * .6, z + d / 2, w / 2 + .05, h * .18, SH.band, 4); return; }
  S.box(x, y, z, w, h, d, SH.fun, 4); S.box(x, y + h * .62, z, w + .1, h * .2, d + .1, SH.band, 4); S.box(x, y + h - .6, z, w + .1, .6, d + .1, SH.blk, 3);
};
// a mast with a cross bar and its lights (and a radar that turns)
const shMast = (S, x, y, z, h, o = {}) => {
  S.box(x, y, z, .5, h, .5, SH.met, 5); S.box(x, y + h * .8, z, o.yard || 3, .3, .3, SH.met, 5); S.box(x, y + h, z, .5, .5, .5, SH.wht, 4);
  if (o.radar && S.Y(y + h * .8 + .7) < S.H && S.X(x + 1.6) < S.W) { const k = S.k, rx = S.X(x), ry = S.Y(y + h * .8 + .4), rz = S.Z(z); S.m.part({ t: 'spin', axis: 'y', p: [rx, ry, rz], speed: 2.5 }, () => S.vb(Math.round(rx - 1.5 * k), ry, rz, Math.max(2, Math.round(3 * k)), Math.max(1, Math.round(.3 * k)), Math.max(1, Math.round(.2 * k)), SH.met, 6)); }
};
// lifeboats on both sides of a house: n boats from z0 to z1 (metres), hanging at height y
const shBoats = (S, x, y, z0, z1, n) => { const len = Math.min(9, (z1 - z0) / n * .8); for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + .5) / n; for (const sx of [-1, 1]) { S.ell(sx * x, y, z, 1.4, 1.2, len / 2, SH.boat); S.box(sx * x, y + .9, z, 2.4, .4, len * .7, SH.sup, 5); } } };
// side lights on the bridge wings: red to port (the model's +x is the port side, see 77_plane.js), green to starboard
const shLights = (S, w, y, z) => { S.box(w / 2, y, z, .5, .5, .5, SH.red, 4); S.box(-w / 2, y, z, .5, .5, .5, SH.grn, 4); };
// one container of 12.2 × 2.44 × 2.6 m (or 6.1 m when half), its colour from the cargo slots
const shBox = (S, x, y, z, len, s, sh) => { S.box(x, y, z, 2.44, 2.6, len, s, sh); };
// a crane on a pedestal: its jib swung over the deck
const shCrane = (S, x, y, z, h, jib, ang, dir) => { S.cyl(x, y, z, 1.1, h, SH.met, 5); S.box(x, y + h, z, 3, 2.2, 3, SH.band, 4); const ex = x + Math.sin(ang) * jib * dir, ez = z + Math.cos(ang) * jib; S.bar(x, y + h + 1, z, ex, y + h + jib * .5, ez, Math.max(1, S.n(.6)), SH.band, 5); S.bar(ex, y + h + jib * .5, ez, ex, y + h + jib * .2, ez, 1, SH.blk, 3); };

// ---- what stands on the deck of every kind (q — the look, R — its numbers, Hd — the hull as drawn, S.q.D the deck) ----
const SHIP_TOP = {
  container(S, q, R, Hd) {
    const D = q.D, L = q.L, hz = L * .1;
    shHouse(S, 0, D, hz, q.B * .82, 19.6, 12, { bridge: 1, tier: 2.8 }); S.box(0, D + 16.8, hz + 4, q.B, 2.8, 5, SH.sup, 4); S.box(0, D + 17.5, hz + 8.8, q.B, 1.2, .2, SH.win, 4); shLights(S, q.B - .5, D + 18, hz + 6);
    shFunnel(S, 0, D + 19.6, hz + 1, 4, 5, 4); shMast(S, 0, D + 22, hz + 8, 6, { radar: 1 }); shMast(S, 0, D + 2, L * .96, 7);
    const rows = Math.floor((q.B - 1.5) / 2.44), bays = Math.floor((L * .88 - hz - 13) / 13.2);
    for (let i = 0; i < bays; i++) {
      const z = hz + 13 + i * 13.2, f = (z - L * .7) / (L * .25), tiers = Math.max(1, Math.min(q.tiers, Math.round(q.tiers * (f > 0 ? 1 - f * .7 : 1))) - (R() < .2 ? 1 : 0));
      const w = f > 0 ? Math.max(4, Math.floor(rows * (1 - f * f * .55))) : rows;
      S.box(0, D, z - .2, w * 2.44 + .2, .7, 12.6, SH.met, 3);
      for (let r = 0; r < w; r++) { let t = tiers - (R() < .12 ? 1 : 0); for (let j = 0; j < t; j++) { const cs = SH.c0 + Math.floor(R() * 4), sh = 3 + Math.floor(R() * 3); if (R() < .15) { shBox(S, (r - (w - 1) / 2) * 2.44, D + .7 + j * 2.6, z, 6, cs, sh); shBox(S, (r - (w - 1) / 2) * 2.44, D + .7 + j * 2.6, z + 6.2, 6, SH.c0 + Math.floor(R() * 4), sh); } else shBox(S, (r - (w - 1) / 2) * 2.44, D + .7 + j * 2.6, z, 12.2, cs, sh); } }
    }
    S.box(0, D, L * .9, q.B * .6, 2, 3, SH.hull, 4);
  },
  tanker(S, q, R, Hd) {
    const D = q.D, L = q.L, hz = L * .06;
    shHouse(S, 0, D, hz, q.B * .8, 14, 14, { bridge: 1 }); S.box(0, D + 11.2, hz + 7, q.B, 2.8, 5, SH.sup, 4); shLights(S, q.B - .5, D + 12, hz + 9);
    shFunnel(S, 0, D + 14, hz + 2, 5, 6, 5); shMast(S, 0, D + 16, hz + 11, 6, { radar: 1 }); shMast(S, 0, D + 2, L * .95, 6);
    S.box(0, D + 1.5, hz + 14, 1.5, .4, L * .8 - hz - 14, SH.met, 5); for (let z = hz + 16; z < L * .92; z += 5) S.box(0, D, z, .3, 1.5, .3, SH.met, 4);   // the catwalk
    for (const x of [-3, -1.5, 1.5, 3]) S.cyl(x, D + .6, hz + 15, .45, L * .78 - hz - 15, SH.band, 4, 'z');   // the pipes
    S.box(0, D, L * .48, q.B * .8, 1.6, 4, SH.band, 3); shCrane(S, q.B * .32, D, L * .5, 4, 9, .6, -1); shCrane(S, -q.B * .32, D, L * .5, 4, 9, .6, 1);
    for (let z = hz + 20; z < L * .9; z += 14) for (const x of [-q.B * .3, q.B * .3]) S.box(x, D, z, 2.4, .8, 2.4, SH.met, 4);   // tank hatches
  },
  bulk(S, q, R, Hd) {
    const D = q.D, L = q.L, hz = L * .07;
    shHouse(S, 0, D, hz, q.B * .78, 14, 12, { bridge: 1 }); S.box(0, D + 11.2, hz + 6, q.B, 2.8, 4, SH.sup, 4); shLights(S, q.B - .5, D + 12, hz + 8);
    shFunnel(S, 0, D + 14, hz + 1, 4, 5, 4); shMast(S, 0, D + 16, hz + 9, 6, { radar: 1 }); shMast(S, 0, D + 2, L * .95, 6);
    const n = q.holds, z0 = hz + 16, len = (L * .9 - z0) / n;
    for (let i = 0; i < n; i++) { const z = z0 + i * len; S.box(0, D, z + 1, q.B * .62, 2, len - 4, SH.deck, 4); S.box(0, D + 2, z + 1.5, q.B * .5, .6, len - 5, SH.deck, 5); S.box(0, D, z + len - 2.8, q.B * .64, 1.2, .3, SH.met, 3); if (i < n - 1 && q.cranes) shCrane(S, 0, D, z + len - 1.5, 7, 16, i % 2 ? 2.4 : .7, i % 2 ? 1 : -1); }
  },
  lng(S, q, R, Hd) {
    const D = q.D, L = q.L, hz = L * .07, n = q.holds, r = q.B * .42, z0 = hz + 15, len = (L * .92 - z0) / n;
    shHouse(S, 0, D, hz, q.B * .8, 16.8, 12, { bridge: 1 }); S.box(0, D + 14, hz + 6, q.B, 2.8, 4, SH.sup, 4); shLights(S, q.B - .5, D + 15, hz + 8);
    shFunnel(S, 0, D + 16.8, hz + 1, 5, 5, 4); shMast(S, 0, D + 19, hz + 9, 5, { radar: 1 }); shMast(S, 0, D + 2, L * .96, 6);
    for (let i = 0; i < n; i++) { const z = z0 + len * (i + .5); S.box(0, D, z - r, q.B * .9, 2.5, 2 * r, SH.hull, 3); shDome(S, 0, D + 2, z, r, r * .95, SH.sup); S.ell(0, D + 2 + r * .95, z, r * .3, r * .1, r * .3, SH.band, 4); }
    S.box(0, D + 2.5, z0, 2, 1.2, L * .92 - z0, SH.met, 4);
  },
  carrier(S, q, R, Hd) {
    const D = q.D, L = q.L, h = q.H - D - 3, z0 = L * .03, z1 = L * .93;
    const [a, b, c, W, Hh, Dd] = S.block(0, D, z0, q.B * .98, h, z1 - z0, SH.hull, 4);
    // the bow of the box is rounded and sloped
    for (let i = 0; i < S.n(10); i++) { const cut = Math.round((i / S.n(10)) ** 2 * W * .25), dy = Math.round(i * .5); S.m.del(a, b + Hh - 1 - dy, c + Dd - 1 - i, W, dy + 1, 1); S.vb(a + cut, b, c + Dd - 1 - i, W - 2 * cut, Hh - dy, 1, SH.hull, 4); }
    S.box(0, D + h * .45, z0, q.B, h * .08, z1 - z0 - 6, SH.band, 4);
    S.box(0, D + h - 4, z1 - 9, q.B * .9, 1.4, .3, SH.win, 4); shLights(S, q.B, D + h - 3, z1 - 10);
    shFunnel(S, 0, D + h, z0 + 4, 3, 4, 6); shMast(S, 0, D + h, z1 - 14, 5, { radar: 1 });
    S.box(q.B / 2 - .1, D + 1, L * .3, .2, 6, 8, SH.met, 3);   // the side ramp
  },
  cruise(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B, n = q.decks;
    for (let i = 0; i < n; i++) {
      const y = D + i * 2.9, f = i / n, za = L * (.08 + f * f * .12), zb = L * (.84 - f * f * .2), w = B * (i < n - 3 ? .96 : .8);
      shHouse(S, 0, y, za, w, 2.9, zb - za, { balc: i > 1 && i < n - 2, round: 1, pitch: 1.8, bridge: i === n - 4 });
    }
    S.box(0, D + (n - 4) * 2.9 + 1, L * .7, B + 1, 1.8, 4, SH.sup, 4); shLights(S, B + .5, D + (n - 4) * 2.9 + 1.5, L * .7);
    const top = D + n * 2.9; S.box(0, top - .2, L * .42, 10, .3, 16, SH.pool, 4); S.box(0, top - .3, L * .42 - .5, 12, .2, 17, SH.wood, 4);
    for (let i = 0; i < 6; i++) S.box(-5 + i * 2, top, L * .42 - 3, 1, .4, 2, SH.boat, 5);
    shFunnel(S, 0, top, L * .22, 7, 5.5, 12, 0);
    if (q.slide) { for (let i = 0; i < 40; i++) { const a = i * .35, y = top + 9 - i * .22; S.ell(Math.sin(a) * 4, y, L * .32 + Math.cos(a) * 4, .9, .9, .9, SH.c0 + (i >> 3) % 4); } }
    shBoats(S, B / 2 - 1.2, D + 3.5, L * .2, L * .72, 8); shMast(S, 0, top, L * .62, 4, { radar: 1 });
    // a row of portholes along the hull
    for (let z = L * .1; z < L * .88; z += 1.6) for (const sx of [-1, 1]) S.box(sx * (B / 2 - .05), D - 3, z, .2, .6, .6, SH.win, 4);
  },
  ferry(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    for (let i = 0; i < 4; i++) { const za = L * (.32 + i * .03), zb = L * (.86 - i * .025), w = B * (i < 3 ? .96 : .7); shHouse(S, 0, D + i * 2.9, za, w, 2.9, zb - za, { round: 1, pitch: 2, bridge: i === 3, balc: 0 }); }
    shLights(S, B * .7 + .5, D + 10, L * .8); shBoats(S, B / 2 - 1, D + 4, L * .4, L * .78, 4);
    shFunnel(S, 3, D + 11.6, L * .36, 2.5, 7, 4); shFunnel(S, -3, D + 11.6, L * .36, 2.5, 7, 4); shMast(S, 0, D + 11.6, L * .76, 6, { radar: 1 });
    S.box(0, D, L * .02, B * .7, 6, .5, SH.met, 3);   // the stern door
  },
  catferry(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    shHouse(S, 0, D, L * .12, B * .92, 3.2, L * .66, { round: 1, pitch: 2.4, tier: 3.2 }); shHouse(S, 0, D + 3.2, L * .3, B * .6, 2.6, L * .34, { round: 1, bridge: 1, tier: 2.6, pitch: 2.4 });
    shMast(S, 0, D + 5.8, L * .5, 3, { radar: 1 }); shLights(S, B * .6 + .4, D + 4.5, L * .6); S.box(0, D + 2.6, L * .14, B * .9, .3, 4, SH.band, 4);
  },
  river(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    shHouse(S, 0, D, L * .05, B * .94, 5.4, L * .86, { round: 1, pitch: 2.2, tier: 2.7 });
    S.box(0, D + 5.4, L * .08, B * .94, .3, L * .8, SH.deck, 4); shRailBox(S, D + 5.7, L * .08, L * .88, B * .94);
    shHouse(S, 0, D + 5.4, L * .78, B * .5, 2.6, 5, { bridge: 1, tier: 2.6 }); shLights(S, B * .5 + .3, D + 7, L * .8);
    for (let i = 0; i < 6; i++) S.box(0, D + 7.6, L * (.2 + i * .08), B * .7, .2, L * .05, SH.c0 + i % 4, 5);   // the awnings
    S.box(0, D + 5.4, L * .2, .3, 2.2, .3, SH.met, 4);
  },
  paddle(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B, k = S.k, wr = 3.2, wz = L * .5, wy = D + .3;
    shHouse(S, 0, D, L * .12, B * .9, 2.8, L * .72, { round: 1, pitch: 1.8 }); shHouse(S, 0, D + 2.8, L * .2, B * .8, 2.6, L * .55, { round: 1, pitch: 1.8, tier: 2.6 });
    shHouse(S, 0, D + 5.4, L * .6, B * .4, 2.4, 4, { bridge: 1, tier: 2.4, s: SH.wood });
    shRailBox(S, D + 5.4, L * .2, L * .75, B * .8);
    for (const sx of [-1.4, 1.4]) { S.cyl(sx, D + 5.4, L * .52, .7, 8, SH.blk, 3); S.cyl(sx, D + 12.6, L * .52, .95, .8, SH.band, 5); }
    // the paddle wheels in their boxes, turning with the way the ship makes
    for (const sx of [-1, 1]) {
      const x0 = sx * (B / 2 + .4); for (let i = 0; i <= 16; i++) { const a = i * Math.PI / 16; S.box(x0 + sx * .9, wy + Math.sin(a) * (wr + .5), wz + Math.cos(a) * (wr + .5), 1.9, .5, .7, SH.sup, 4); } S.box(x0 + sx * 1.8, wy, wz - wr, .2, wr * .9, 2 * wr, SH.sup, 4); S.box(x0 + sx * 1.82, wy + wr * .4, wz - wr * .6, .1, .5, wr * 1.2, SH.band, 4);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12;  }
      const px = S.X(x0), py = Math.round(wy * k), pz = S.Z(wz);
      S.m.part({ t: 'spin', axis: 'x', p: [0, py, pz], walk: 1 }, () => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; S.vb(px - Math.round(.7 * k), Math.round(py + Math.sin(a) * (wr - .5) * k - .2 * k), Math.round(pz + Math.cos(a) * (wr - .5) * k - .2 * k), Math.max(1, Math.round(1.4 * k)), Math.max(1, Math.round(.4 * k)), Math.max(1, Math.round(.4 * k)), SH.band, 4); S.bar(x0, wy, wz, x0, wy + Math.sin(a) * (wr - .6), wz + Math.cos(a) * (wr - .6), 1, SH.blk, 3); } });
    }
    S.box(0, D + 8.2, L * .62, .2, 3, .2, SH.met, 4); S.box(.6, D + 10.6, L * .62, 1.2, .8, .1, SH.c0, 5);
  },
  trawler(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    shHouse(S, 0, D, L * .55, B * .74, 5.6, L * .18, { bridge: 1, tier: 2.8 }); shLights(S, B * .74 + .3, D + 4.5, L * .66);
    shMast(S, 0, D + 5.6, L * .62, 6, { radar: 1 }); shMast(S, 0, D, L * .9, 8, { yard: 1 });
    // the gantry at the stern, the drums of the nets, floats
    for (const sx of [-1, 1]) S.box(sx * B * .38, D, L * .06, .8, 7, .8, SH.band, 4); S.box(0, D + 6.6, L * .06, B * .84, .8, .8, SH.band, 4);
    S.cyl(0, D + 1.5, L * .2, 1.4, 1, SH.met, 4, 'x'); S.box(0, D + .2, L * .2, B * .5, 2.4, 2.4, SH.c0 + 2, 3); for (let i = 0; i < 8; i++) S.ell(-2 + (i % 4) * 1.3, D + .5, L * .32 + Math.floor(i / 4), .45, .45, .45, SH.boat);
    S.box(0, D + .8, L * .03, B * .5, .2, 3, SH.met, 3); S.box(0, D, L * .4, 2, 3, 2, SH.met, 4);
  },
  tug(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    shHouse(S, 0, D, L * .4, B * .7, 2.8, L * .3, { pitch: 1.4 }); shHouse(S, 0, D + 2.8, L * .54, B * .62, 2.6, L * .14, { bridge: 1, tier: 2.6, pitch: 1.2 }); shLights(S, B * .62 + .3, D + 4.4, L * .6);
    shFunnel(S, 1.4, D + 2.8, L * .42, 1, 3.2, 1.4); shFunnel(S, -1.4, D + 2.8, L * .42, 1, 3.2, 1.4); shMast(S, 0, D + 5.4, L * .6, 3.6, { radar: 1, yard: 1.6 });
    S.cyl(0, D, L * .2, .5, 1.6, SH.met, 4); S.box(0, D + .4, L * .3, 3, 1.2, 1.6, SH.met, 3);   // the hook and the winch
    // fenders of old tyres all round the hull, a thick one on the bow
    for (let z = L * .12; z < L * .9; z += 1.8) for (const sx of [-1, 1]) { const zz = Math.min(L - 1, z), h = Hd.rows[Math.min(S.D - 1, S.Z(zz))][Math.round(q.D * S.k * .8)] / S.k || B / 2; S.ell(sx * (h + .05), D * .78, zz, .35, .6, .6, SH.blk); }
    S.ell(0, D * .7, L * .985, B * .3, 1.2, .8, SH.blk);
  },
  icebreaker(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    for (let i = 0; i < 5; i++) shHouse(S, 0, D + i * 2.9, L * (.4 + i * .015), B * (i < 4 ? .9 : .7), 2.9, L * (.32 - i * .03), { round: 1, pitch: 1.8, bridge: i === 4 });
    shLights(S, B * .7 + .4, D + 13, L * .6); shMast(S, 0, D + 14.5, L * .55, 9, { radar: 1, yard: 4 });
    shFunnel(S, 2.5, D + 8.7, L * .42, 2.5, 6, 3); shFunnel(S, -2.5, D + 8.7, L * .42, 2.5, 6, 3);
    S.box(0, D + 2, L * .04, B * .9, .3, L * .2, SH.met, 3); S.box(0, D + 2.3, L * .12, 8, .05, 8, SH.wht, 5); S.box(0, D, L * .04, .6, 2, .6, SH.met, 4);   // the helideck
    shCrane(S, B * .3, D, L * .3, 3, 10, 1.2, -1); shBoats(S, B / 2 - 1.2, D + 4, L * .46, L * .66, 2);
  },
  research(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    for (let i = 0; i < 4; i++) shHouse(S, 0, D + i * 2.8, L * (.48 + i * .02), B * (i < 3 ? .9 : .65), 2.8, L * (.32 - i * .04), { round: 1, pitch: 1.8, bridge: i === 3 });
    shLights(S, B * .65 + .3, D + 10, L * .68); shMast(S, 0, D + 11.2, L * .62, 6, { radar: 1 }); S.ell(0, D + 17.5, L * .6, 1.2, 1.2, 1.2, SH.sup);
    shFunnel(S, 0, D + 8.4, L * .5, 2.5, 4, 3);
    for (const sx of [-1, 1]) S.box(sx * B * .36, D, L * .03, .9, 8, .9, SH.band, 4); S.box(0, D + 7.6, L * .03, B * .8, .9, .9, SH.band, 4);   // the A-frame
    shCrane(S, -B * .3, D, L * .3, 3, 9, 2.2, 1); S.box(B * .2, D, L * .2, 2.4, 2.6, 6, SH.c0 + 3, 4); S.box(-B * .1, D, L * .16, 2.4, 2.6, 6, SH.c0 + 1, 4);
    S.ell(B * .2, D + 1.4, L * .36, 1.3, 1.3, 1.3, SH.boat);
  },
  destroyer(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    // the superstructure: sloped sides (low radar echo), the bridge, the mast tower
    for (let i = 0; i < 4; i++) { const w = B * (.82 - i * .1), za = L * (.36 + i * .02), zb = L * (.68 - i * .05); S.box(0, D + i * 2.6, za, w, 2.6, zb - za, SH.hull, 4 - (i & 1)); }
    S.box(0, D + 8, L * .64, B * .5, 1, 3, SH.win, 3); shLights(S, B * .5, D + 9, L * .62);
    S.box(0, D + 10.4, L * .55, 3, 8, 3, SH.hull, 3); S.box(0, D + 18.4, L * .55, 5, .5, .5, SH.met, 4); shMast(S, 0, D + 18.4, L * .55, 4, { radar: 1, yard: 2 });
    for (const sx of [-1, 1]) S.box(sx * 1.6, D + 12, L * .555, .1, 2.6, 2.4, SH.blk, 3);   // the flat radar panels
    S.box(0, D + 10.4, L * .44, 3.4, 3, 6, SH.hull, 4); S.box(0, D + 13.2, L * .44, 3.6, .3, 6.2, SH.blk, 3);   // the funnel
    // the gun forward, the missile cells, the helicopter deck and hangar aft
    S.box(0, D, L * .8, 3.6, 2, 4.4, SH.hull, 5); S.cyl(0, D + 1, L * .82 + 2, .22, 6.5, SH.met, 3, 'z');
    S.box(0, D, L * .73, 6, .5, 5, SH.blk, 4); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) S.box(-2.2 + i * 1.5, D + .5, L * .73 + .4 + j * 1.15, 1.1, .1, .9, SH.met, 3);
    S.box(0, D, L * .26, B * .76, 5, L * .1, SH.hull, 4); S.box(0, D, L * .02, B * .9, .3, L * .22, SH.deck, 4); S.box(0, D + .3, L * .12, 6, .05, 6, SH.wht, 5);
  },
  tallship(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B, k = S.k;
    S.box(0, D, L * .04, B * .9, 2.2, L * .16, SH.wood, 4); S.box(0, D + 2.2, L * .04, B * .9, .2, L * .16, SH.deck, 5); S.box(0, D, L * .86, B * .5, 1.4, L * .08, SH.wood, 4);   // the poop and the fo'c'sle
    S.box(0, D + .8, L * .08, 1, 1.2, 1, SH.wood, 3);   // the wheel
    // the bowsprit and three masts with yards and square sails (a fore-and-aft sail on the mizzen)
    S.bar(0, D + 1.5, L * .95, 0, D + 5, L + 0, Math.max(1, S.n(.4)), SH.wood, 3);
    const masts = [[L * .72, 1], [L * .5, 1.08], [L * .28, .9]];
    masts.forEach(([z, hk], mi) => {
      const h = (q.H - D - 2) * hk * (mi === 1 ? 1 : .92); S.box(0, D, z, .6, h, .6, SH.wood, 3);
      if (mi === 2) { S.bar(0, D + 3, z, 0, D + 3, z - L * .18, 1, SH.wood, 3); for (let y = D + 3.5; y < D + h * .7; y += .2) { const w = (y - D - 3.5) / (h * .7) ; S.box(0, y, z - L * .17 + w * L * .15, .1, .2, L * .17 - w * L * .15, SH.sail, 4); } return; }
      const n = 4; for (let i = 0; i < n; i++) {
        const y0 = D + 3 + i * (h - 4) / n, sh = (h - 4) / n * .9, w = B * (1.5 - i * .25);
        S.box(0, y0 + sh, z, w + 1, .3, .3, SH.wood, 3);
        if (q.furl && i === n - 1) continue;
        for (let yy = 0; yy < sh * k; yy++) { const t = yy / (sh * k), bulge = Math.sin(t * Math.PI) * .9; S.vb(S.X(-w / 2 * (1 - t * .1)), S.Y(y0) + yy, S.Z(z + .4 + bulge), Math.max(1, Math.round(w * (1 - t * .1) * k)), 1, 1, SH.sail, 4); }
      }
    });
    for (let z = L * .2; z < L * .85; z += 2.4) for (const sx of [-1, 1]) S.box(sx * (B / 2 + .02), D - 1.6, z, .1, .7, .8, SH.blk, 3);   // gun ports
  },
  yacht(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B, k = S.k, mz = L * .58, h = q.H - D - .5;
    S.box(0, D, L * .3, B * .55, .8, L * .32, SH.sup, 4); S.box(0, D + .4, L * .32, B * .58, .3, L * .26, SH.win, 3); S.box(0, D - .2, L * .06, B * .6, .2, L * .2, SH.wood, 4);
    S.box(0, D, mz, .3, h, .3, SH.met, 5); S.bar(0, D + 1.4, mz, 0, D + 1.4, L * .12, 1, SH.met, 4); S.box(0, D + h, mz, .3, .3, .3, SH.wht, 4);
    // the mainsail (a triangle aft of the mast) and the jib (forward of it)
    for (let y = 0; y < h * .92 * k; y++) { const t = y / (h * .92 * k), a = S.Z(mz) - 1, len = Math.round((mz - L * .13) * k * (1 - t)); if (len > 0) S.vb(S.cx, S.Y(D + 1.6) + y, a - len, 1, 1, len, SH.sail, 4); const jl = Math.round((L * .96 - mz) * k * (1 - t) * .9); if (jl > 0 && y < h * .85 * k) S.vb(S.cx, S.Y(D + .6) + y, S.Z(mz) + 1, 1, 1, jl, SH.sail, 5); }
  },
  superyacht(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    shHouse(S, 0, D, L * .12, B * .92, 3, L * .62, { round: 1, pitch: 3, tier: 3 }); shHouse(S, 0, D + 3, L * .2, B * .82, 2.8, L * .48, { round: 1, pitch: 3, tier: 2.8, bridge: 1 }); shHouse(S, 0, D + 5.8, L * .28, B * .6, 2.6, L * .26, { round: 1, pitch: 3, tier: 2.6 });
    S.bar(-B * .3, D + 8.4, L * .34, 0, D + 10.4, L * .42, Math.max(1, S.n(.4)), SH.sup, 4); S.bar(B * .3, D + 8.4, L * .34, 0, D + 10.4, L * .42, Math.max(1, S.n(.4)), SH.sup, 4); shMast(S, 0, D + 10.4, L * .42, 1.4, { radar: 1, yard: 1 });
    S.box(0, D - .2, L * .02, B * .9, .2, L * .1, SH.wood, 4); S.box(0, D + 2.8, L * .7, 4, .05, 4, SH.wht, 5); S.box(0, D + 8.4, L * .3, 3, .2, 3, SH.pool, 4);
    S.box(0, D - 2.2, L * .45, .1, .5, L * .4, SH.win, 3); for (const sx of [-1, 1]) S.box(sx * (B / 2 - .02), D - 1.4, L * .3, .1, .4, L * .5, SH.win, 3);
  },
  hover(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B;
    shHouse(S, 0, D, L * .22, B * .62, 2.8, L * .56, { round: 1, pitch: 1.6 }); S.box(0, D + 2.8, L * .66, B * .3, 1.4, 2.4, SH.sup, 4); S.box(0, D + 3.2, L * .68, B * .3, .7, 2.3, SH.win, 3);
    // two big ducted fans at the stern, their blades turning, rudders behind them
    for (const sx of [-1, 1]) {
      const x = sx * B * .24, y = D + 3, z = L * .1;
      const [a, b, c] = [S.X(x), S.Y(y), S.Z(z)], r = 2.6 * S.k;
      for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2; S.vb(Math.round(a + Math.cos(t) * r), Math.round(b + Math.sin(t) * r), c, 2, 2, S.n(1.2), SH.band, 4); }
      S.m.part({ t: 'spin', axis: 'z', p: [a, b, c + 2], speed: 12 }, () => { for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2; S.vb(Math.round(a + Math.cos(t) * r * .45 - 1), Math.round(b + Math.sin(t) * r * .45 - 1), c + 2, 2 + Math.round(Math.abs(Math.cos(t)) * r * .7), 2 + Math.round(Math.abs(Math.sin(t)) * r * .7), 1, SH.blk, 3); } });
      S.box(x, D, z - 1, .2, 3, 1, SH.met, 4);
    }
    S.box(0, D + 5.5, L * .5, .3, 1.5, .3, SH.met, 4);
  },
  barge(S, q, R, Hd) {
    const D = q.D, L = q.L, B = q.B, k = S.k;
    // the pusher: a tall wheelhouse aft, then the hold with its heap of sand, gravel or coal along the barge
    shHouse(S, 0, D, L * .03, B * .7, 2.8, L * .09, { pitch: 1.4 }); shHouse(S, 0, D + 2.8, L * .06, B * .5, 2.6, L * .05, { bridge: 1, tier: 2.6, pitch: 1.2 }); shLights(S, B * .5 + .2, D + 4.2, L * .09);
    S.box(0, D + 5.4, L * .06, .3, 2, .3, SH.met, 4); shFunnel(S, 2, D + 2.8, L * .04, .8, 2.4, .8, 1);
    S.box(0, D, L * .15, B * .92, 1.2, L * .8, SH.hull, 3);
    const z0 = S.Z(L * .16), z1 = S.Z(L * .94), w = B * .86 * k / 2;
    for (let z = z0; z < z1; z++) { const t = Math.min(1, (z - z0) / (6 * k), (z1 - z) / (6 * k)); for (let x = -w; x < w; x += 1) { const hh = Math.round((1.2 + 2.2 * t * Math.cos(x / w * Math.PI / 2)) * k); S.vb(Math.round(S.cx + x), S.Y(D), z, 1, hh, 1, SH.c0 + 3, 3 + (hh & 1)); } }
  },
};
// a dome of radius r (metres) and height h on y, in terraces a few voxels high: each is one cylinder, whose side merges into long faces
const shDome = (S, x, y, z, r, h, s) => { const st = Math.max(2 / S.k, h / 7); for (let a = 0; a < h; a += st) { const t = Math.min(1, (a + st / 2) / h); S.cyl(x, y + a, z, r * Math.sqrt(1 - t * t), st, s, 4); } };
// railings round a deck of a house (metres)
const shRailBox = (S, y, z0, z1, w) => { const s = SH.sup; S.box(w / 2 - .05, y + 1, z0, .1, .1, z1 - z0, s, 5); S.box(-w / 2 + .05, y + 1, z0, .1, .1, z1 - z0, s, 5); S.box(0, y + 1, z0, w, .1, .1, s, 5); S.box(0, y + 1, z1, w, .1, .1, s, 5); for (let z = z0; z < z1; z += 1.5) { S.box(w / 2 - .05, y, z, .1, 1, .1, s, 5); S.box(-w / 2 + .05, y, z, .1, 1, .1, s, 5); } };

// the walkable top of every cell column of a model drawn at vs cells a voxel (moving parts left out), in whole cells
const shTops = (m, vs) => {
  const per = Math.round(1 / vs), cw = Math.ceil(m.W / per), cd = Math.ceil(m.D / per), hc = new Uint8Array(cw * cd), g = m.parts[0].g; if (!g) return { hc, cw, cd };
  const top = new Uint16Array(m.W * m.D);
  if (m.big) {
    for (let k = 0; k < g.t.length; k++) { const b = g.t[k]; if (!b) continue; const X = (k % g.nx) << 4, Z = (Math.floor(k / g.nx) % g.nz) << 4, Y = Math.floor(k / (g.nx * g.nz)) << 4;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { if (X + x >= m.W || Z + z >= m.D) continue; for (let y = 15; y >= 0; y--) if (b[(y << 8) | (z << 4) | x]) { const t = Y + y + 1, i = (Z + z) * m.W + X + x; if (t > top[i]) top[i] = t; break; } } }
  } else for (let z = 0; z < m.D; z++) for (let x = 0; x < m.W; x++) for (let y = m.H - 1; y >= 0; y--) if (g[(y * m.D + z) * m.W + x]) { top[z * m.W + x] = y + 1; break; }
  for (let z = 0; z < m.D; z++) for (let x = 0; x < m.W; x++) { const t = top[z * m.W + x]; if (!t) continue; const i = Math.floor(z / per) * cw + Math.floor(x / per), v = Math.max(1, Math.round(t * vs)); if (v > hc[i]) hc[i] = v; }
  return { hc, cw, cd };
};

export const SHIP = {
  K: SHIP_K, I: SHIP_I, slots: SH_SLOTS, N: 16,
  // the look number n of kind t (an id or an index): its sizes, colours and cargo. Every number follows from (t, n) alone
  look(t, n) {
    const i = typeof t === 'number' ? t : SHIP_I[t], K = SHIP_K[i], R = shRng(Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(n + 7, 0x85ebca6b)), pick = a => a[Math.floor(R() * a.length)];
    const sc = .9 + R() * .2, L = Math.min(199, Math.round(K.L * sc)), B = Math.round(K.B * (.94 + R() * .12) * 10) / 10, H = Math.min(49.4, K.H * (.95 + R() * .05));
    const q = { i, id: K.id, n, L, B, D: K.D, T: K.T, H, v: K.v, pax: K.pax || 0, ice: K.ice || 0, seed: (Math.imul(i * 97 + n, 2654435761) >>> 0) };
    q.vs = [.5, 1].find(vs => L * 5 / vs <= 1000 && H * 5 / vs <= 248);
    const navy = K.id === 'destroyer', white = /cruise|ferry|catferry|river|paddle|superyacht|hover|yacht/.test(K.id), fun = pick(SH_PAL.fun);
    q.col = {
      hull: navy ? pick(SH_PAL.navy) : K.id === 'icebreaker' ? pick(['#c8281e', '#c8462a', '#d8443c']) : K.id === 'research' ? pick(['#3a5fa8', '#f4f1ea', '#c8462a']) : K.id === 'tallship' ? pick(['#2a2a30', '#1d2a55', '#5a2a1a']) : K.id === 'yacht' || K.id === 'superyacht' ? pick(SH_PAL.yacht) : K.id === 'hover' ? '#2a2a30' : white ? pick(SH_PAL.white) : pick(SH_PAL.merch),
      sup: navy ? null : K.id === 'tug' || K.id === 'trawler' ? pick(['#f4f1ea', '#f2c230', '#f4f1ea', '#c8202a']) : pick(SH_PAL.white),
      deck: navy ? '#5a5f68' : white || K.id === 'tallship' || K.id === 'yacht' ? pick(SH_PAL.wood) : pick(SH_PAL.deck), fun, bot: navy ? '#2a2a30' : pick(['#a3342c', '#8a2a24', '#2a2a30', '#a3342c']),
      box: [0, 1, 2, 3].map(() => pick(SH_PAL.box)), sail: pick(SH_PAL.sail), stripe: pick(['#c8202a', '#3a5fa8', '#f2c230', '#1f8a5b', '#1d2a55']),
    };
    q.tiers = 3 + Math.floor(R() * 3); q.holds = K.id === 'lng' ? 4 + Math.floor(R() * 2) : 5 + Math.floor(R() * 3); q.cranes = R() < .7; q.decks = 9 + Math.floor(R() * 3); q.slide = R() < .5; q.furl = R() < .3; q.heap = Math.floor(R() * 4);
    q.stripe = white && K.id !== 'yacht' && R() < .6;
    return q;
  },
  // the model of a look: { size, slots, vs, veh, draw } (veh.hc — the walkable top of every cell — is filled in when it is drawn)
  make(q) {
    const K = SHIP_K[q.i], k = 5 / q.vs, h = K.hull, pw = K.id === 'paddle' ? q.B + 4 : q.B, W = 2 * Math.ceil(pw * k / 2) + 4, H = Math.min(250, Math.ceil(q.H * k) + 2), D = Math.ceil(q.L * k);
    const C = q.col, sl = SH_SLOTS.map(s => s.slice());
    sl[0][1] = C.hull; sl[1][1] = C.bot; sl[3][1] = C.deck; if (C.sup) sl[4][1] = C.sup; else sl[4][1] = C.hull; sl[6][1] = C.fun[0]; sl[7][1] = C.fun[1]; for (let j = 0; j < 4; j++) sl[10 + j][1] = C.box[j]; sl[14][1] = C.sail;
    if (K.id === 'barge') sl[13][1] = ['#d8c08a', '#9a948a', '#2a2a30', '#8a4a2a'][q.heap];
    if (K.id === 'destroyer') { sl[6][1] = C.hull; sl[7][1] = C.hull; sl[8][1] = '#6e7780'; }
    if (q.stripe) sl[2][1] = C.stripe;
    const veh = { vs: q.vs, kind: K.id, draft: q.T * 5, deck: q.D * 5, hw: q.B * 2.5, len: q.L * 5, v: q.v * 5, pax: q.pax, hc: null, cw: 0, cd: 0 };
    const draw = m => {
      const S = shCtx(m, q), R = shRng(q.seed ^ 0x51ed27);
      let Hd;
      if (h.bow === 'cat') {   // two slim hulls under one deck
        const sub = { ...h, bow: 'ship' }, q2 = Object.assign({}, q, { B: q.B * .28 }), S2 = Object.assign({}, S, { q: q2 }), H2 = shHull(S2, sub);
        for (const sx of [-1, 1]) Hd = shHullDraw(S2, H2, Math.round(S.cx + sx * q.B * .36 * k), { deck: SH.hull });
        S.box(0, q.D - .8, q.L * .03, q.B, .8, q.L * .82, SH.hull, 4); S.box(0, q.D, q.L * .03, q.B, .1, q.L * .82, SH.deck, 4);
        for (const sx of [-1, 1]) S.box(sx * q.B * .36, q.D - 1.6, -.5, 1.2, .8, 1, SH.blk, 3);
      } else if (h.bow === 'hover') {   // a black skirt round a flat raft
        const r = 1.2, z0 = 0, z1 = q.L;
        for (const sx of [-1, 1]) S.cyl(sx * (q.B / 2 - r), r, z0, r, z1 * .8, SH.blk, 4, 'z');   // a tube along each side (one run of faces), the bow rounded in steps
        S.box(0, .6, z0, q.B - r, 1.8, z1 * .8, SH.hull, 4);
        for (let z = z1 * .8; z < z1; z += .2) { const u = (z - z0) / (z1 - z0), w = q.B / 2 * Math.sqrt(1 - ((u - .8) / .2) ** 2); for (const sx of [-1, 1]) S.ell(sx * (w - r), r, z, r, r, .3, SH.blk); if (w > r) S.box(0, .6, z, 2 * w - r, 1.8, .2, SH.hull, 4); }
        S.box(0, 2.2, q.L * .02, q.B * .96, .2, q.L * .9, SH.deck, 4);
        Hd = { dks: [], rows: [] };
      } else Hd = shHullDraw(S, shHull(S, h), Math.round(S.cx), { stripe: q.stripe ? [Math.max(1, S.n(.8)), SH.boot] : null });
      if (Hd.dks.length && !/cruise|carrier/.test(K.id)) shRail(S, Hd, Math.round(D * .02), Math.round(D * .97), K.id === 'container' || K.id === 'tanker' || K.id === 'bulk' || K.id === 'lng' ? { s: SH.hull, solid: 0 } : {});
      SHIP_TOP[K.id](S, q, R, Hd);
      const T = shTops(m, q.vs); veh.hc = T.hc; veh.cw = T.cw; veh.cd = T.cd;
    };
    return { size: [W, H, D], slots: sl, vs: q.vs, veh, draw };
  },
};
