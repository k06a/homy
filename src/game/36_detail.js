// ---------- the finish of a building: what a builder adds once the walls and the roof stand ----------
// Every building of a settlement, whichever generator made it (the town grammars of 36_arch.js, the estates, the villages, the hundred
// building types, the landmarks), is a list of volumes drawn by Settle.vol. A volume says enough for the finish to follow from it by
// rules, the way the detail rules of a shape grammar follow from the mass (Müller, Wonka, Haegler, Ulmer, Van Gool, Procedural Modeling of
// Buildings, SIGGRAPH 2006: the roof, the eaves and the entrance are shapes of their own with rules of their own; Wonka, Wimmer, Sillion,
// Ribarsky, Instant Architecture, 2003: attributes of the whole building decide the details of every part). So there is ONE finish for
// all of them, and no building type has a line of its own here:
//   · the rain: a gutter along every eaves that is not a party wall, a downpipe from it to the ground at the corner (one per 12 m of
//     eaves, the run a 68 mm pipe drains; a pipe of an upper mass ends on the roof under it, and there is none where it would hang in
//     the air); a flat roof behind a parapet drains through its back wall; an adobe roof through wooden spouts (canales) that stand
//     out of the parapet; under the lifted corners of a roof of the East hang rain chains (kusari-doi);
//   · the roof: a ridge course over a gable roof, roof windows in a slope that is steep enough to live under, and on a flat roof
//     behind a parapet what the flats under it need (vent pipes, air conditioners, a dish, a roof light, a hatch), never under another
//     mass of the building;
//   · the door of a home: a paved landing before it, a canopy over it where no porch, arcade or awning covers it, a lamp beside it.
// What a region builds is one row of DETAIL_ST per style; the dice of a building are hashes of its own seed, so nothing is stored in
// a plan and nothing of a plan's own dice moves. Detail.plan makes the finish of one building as a flat list of boxes when a column
// near it is first drawn (about twenty boxes, 28 bytes each, gone with the plan); the far tiles never ask for it.
// per style: gut — 1 gutters and pipes, 2 canales, 3 rain chains;  flat — a flat roof drains down its back wall;  ridge — a ridge course;
// sky — chance of roof windows;  ru — chance per 2 m × 2 m of flat roof of a thing on it;  can — chance of a canopy over a door;  lamp — of a lamp by it
const DETAIL_ST = {
  euro: { gut: 1, flat: 1, ridge: 1, sky: .3, ru: .1, can: .4, lamp: .5, bal: [.16, .5, 1], esc: .4 },
  medit: { gut: 1, flat: 1, ridge: 1, sky: 0, ru: .16, can: .3, lamp: .5, bal: [.22, .6, 1], esc: .3 },
  nordic: { gut: 1, flat: 1, ridge: 0, sky: .35, ru: .08, can: .5, lamp: .6, bal: [.16, .6, 4], esc: .4 },
  asian: { gut: 3, flat: 1, ridge: 1, sky: 0, ru: .1, can: .25, lamp: .5, bal: [.14, .6, 4], esc: .35 },
  adobe: { gut: 2, flat: 0, ridge: 0, sky: 0, ru: .05, can: .15, lamp: .35, bal: [.12, .5, 2], esc: 0 },
  modern: { gut: 1, flat: 1, ridge: 0, sky: .3, ru: .22, can: .5, lamp: .4, bal: [.22, .7, 3], esc: .4 },
  brick: { gut: 1, flat: 1, ridge: 1, sky: .25, ru: .2, can: .35, lamp: .5, bal: [.16, .5, 1], esc: .8 },
  rustic: { gut: 1, flat: 1, ridge: 1, sky: .1, ru: .05, can: .4, lamp: .4, bal: [.14, .6, 4], esc: .2 },
  tropic: { gut: 0, flat: 0, ridge: 1, sky: 0, ru: .08, can: .3, lamp: .4, bal: [.2, .7, 4], esc: .3 },
};
// esc — the chance that a walk-up of flats carries a fire escape (the brick blocks of the industrial towns most of all)
// bal — balconies: [the chance that a window of an upper storey has one, the share of the large real ones among them, the rail: 1 iron,
// 2 solid, 3 glass, 4 wood]
// the row of DETAIL_ST a house tradition (the `cul` of a house type, 40_house.js HTYPES) builds by
const DETAIL_CUL = { west: 'euro', castle: 'adobe', alpine: 'nordic', nordic: 'nordic', slavic: 'nordic', medit: 'medit', arab: 'adobe', adobe: 'adobe', japan: 'asian', china: 'asian', tropic: 'tropic', modern: 'modern' };
// ONE law of rain (Detail.rain) and ONE law of balconies (Detail.balcony) for every house.
// BALC in cells of 20 cm: rail — the top of the guard over the deck (1.2 m: 0.9 m IRC R312, 1.07 m IBC 1015, 1.1 m Approved Document K,
// 1.2 m SP 54); deep … min — the depth of a deck (1.6 … 1.2 m; 1.5 m is the usable depth of the housing design guides); door, dw — the
// height and the width of its door; wide — the width of a deck of one door (2.2 m, and 1.6 m more than its door at least), narrow — the least a short wall may cut it to
const BALC = { rail: 6, deep: 8, min: 6, door: 10, dw: 4, wide: 11, narrow: 9 };
// ONE law of fire escapes (Detail.escape, ESCAPE_GW): the iron stairs on the back or the side wall of a house of flats one climbs on
// foot. The measures are those of the codes for exterior fire escape stairs, in cells of 20 cm: lane — the clear width of a flight
// and of the way along the wall (3 cells; 22 in the New York City code, 24 in Chicago's), a riser of one cell to a tread of one cell
// (8 in to 8 in, the 45 degrees the codes allow at most), land — a landing at each end of a flight as long as the flight is wide,
// lo … hi — the storeys of the houses that carry one (a walk-up: a higher house has a lift and stairs in a shaft, 49_dwell.js),
// fh — the least height of a storey that leaves head room under the flight above, clear — the foot of a raised drop ladder over the
// pavement (2.4 m). The guard is BALC.rail high like every guard.
const ESCAPE_GW = 133, ESCAPE = { lane: 3, land: 3, lo: 3, hi: 6, fh: 13, dw: 3, clear: 12 };
const DETAIL_PIPE = 60;   // cells of eaves one downpipe drains (12 m)
const Detail = {
  on() { return true; },
  // how far out of the bounds of its building a finish may reach (a fire escape in the yard behind it): the columns that far draw it
  pad(P) { return ((P.L && P.L.T || 0).gw | 0) >= ESCAPE_GW ? 2 * ESCAPE.lane + 2 : 0; },
  ids(P) { const L = P.L, I = P.I; return P.dI || (P.dI = { gut: I.dark, pipe: I.dark, wood: I.dark2, stone: I.stone, glass: I.glass, lit: I.lit, white: I.white, pot: L.bid(MAT.roof, '#b5553a'), zinc: L.bid(MAT.metal, '#8d9399') }); },
  // the cell u along side `side` of volume v (0: z0, 1: x1, 2: z1, 3: x0), d cells out of the wall
  cell(v, side, u, d) {
    if (v.sh) { const at = w => side === 0 ? Vern.deep(v, v.x0 + u, v.z0 + w) : side === 1 ? Vern.deep(v, v.x1 - w, v.z0 + u) : side === 2 ? Vern.deep(v, v.x0 + u, v.z1 - w) : Vern.deep(v, v.x0 + w, v.z0 + u); for (let w = 0; w < 9 && at(w) <= 0; w++) d--; }   // (a round wall falls back from its middle)
    return side === 0 ? [v.x0 + u, v.z0 - d] : side === 1 ? [v.x1 + d, v.z0 + u] : side === 2 ? [v.x0 + u, v.z1 + d] : [v.x0 - d, v.z0 + u];
  },
  // the roof of a volume as Settle.vol draws it: { rt, ax (the ridge runs along x), o, drop, ridge (rows), top (the highest row it has: on a steep roof one below the ridge), Y (the top of the walls over the ground of the plan), ex0…ez1 }
  roof(v) {
    const lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, ax = v.gx != null ? !!v.gx : lx >= lz, o = v.o | 0, k = v.k, half = ((ax ? lz : lx) + 2 * o) / 2;
    const ridge = Math.floor(Vern.rise(v, half, half)), d = Math.ceil(half) - 1, top = Math.min(ridge, Math.max(Math.floor(Vern.rise(v, d, half)), Math.floor(Vern.rise(v, d + 1, half)) - 1));
    return { rt: v.rt, ax, o, k, drop: Math.floor(Vern.rise(v, o, half)), ridge, top, Y: v.y0 + v.h, ex0: v.x0 - o, ex1: v.x1 + o, ez0: v.z0 - o, ez1: v.z1 + o, lx, lz };
  },
  // the volume of the plan (not one of `own`) that holds cell (x, z) between heights y0 and y1, or one of `own` other than `self`
  // (a mass of the same building: a wing, a porch, the storey above)
  hit(P, x, z, y0, y1, self) {
    const g = P.grid.get((Math.max(0, z - P.bz) >> 5) * 1024 + (Math.max(0, x - P.bx) >> 5)); if (!g) return null;
    for (const b of g.b) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; for (const w of b.vols) if (w !== self && !w.lo && x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && y1 >= w.y0 && y0 < w.y0 + w.h + (w.rt === 'flat' ? 0 : 8)) return w; }
    return null;
  },
  // the roof right under cell (x, z) at height y: a mass of the building that ends there with a flat roof (a pipe may end on it)
  under(b, x, z, y, self) { for (const w of b.vols) if (w !== self && !w.lo && w.rt === 'flat' && x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && w.y0 + w.h === y) return w; return null; },
  // the finish of building b of plan P (settlement s): an Int32Array of boxes [x0, y0, z0, x1, y1, z1, id] in world cells, heights
  // over the ground of the plan; an id of 0 clears (the plants before a door). Made once, kept on the building
  plan(P, s, b) {
    if (b.dt) return b.dt;
    const R = DETAIL_ST[s.style] || DETAIL_ST.euro, D = this.ids(P), out = [], m = P.m, S = P.S;
    const box = (x0, y0, z0, x1, y1, z1, id) => { out.push(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id); };
    const mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
    // a course one cell thick from a to e at height y, left out where another mass stands in it (a taller wing, the house next door)
    const run = (v, a, e, y, id) => { const dx = Math.sign(e[0] - a[0]), dz = Math.sign(e[1] - a[1]), n = Math.abs(e[0] - a[0]) + Math.abs(e[1] - a[1]); let f = -1;
      for (let i = 0; i <= n + 1; i++) { const x = a[0] + dx * i, z = a[1] + dz * i, free = i <= n && !this.hit(P, x, z, y, y, v); if (free && f < 0) f = i; else if (!free && f >= 0) { box(a[0] + dx * f, y, a[1] + dz * f, a[0] + dx * (i - 1), y, a[1] + dz * (i - 1), id); f = -1; } } };
    // the balconies first, so that no pipe comes down through a deck
    const decks = this.balcs(P, s, b, R, D, box);
    for (const v of b.vols) {
      if (v.lo || v.rt === 'dome' || (v.F && v.F.pr) || v.h < v.fh - 1 || v.gt) continue;
      const r = this.roof(v), len = sd => sd & 1 ? r.lz : r.lx, h = n => hash2(v.seed | 0, n, 911);
      const front = v.door >= 0 ? v.door : 0;
      const st = this.site(P, b, v, R, box); if (decks.length) { const air = st.air; st.air = (x, y, z) => air(x, y, z) && !decks.some(q => x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5] && y >= q[1] && y <= q[4]); } if (st.eaves.length) this.rain({ site: st, eaves: st.eaves, R, seed: v.seed, whole: true, I: { gut: D.gut, pipe: D.pipe, spout: D.wood } });
      if (v.sh) { /* no ridge on a round roof */ } else if (r.rt === 'gable' || r.rt === 'hip') {
        const yg = r.Y - r.drop, hip = r.rt === 'hip';
        if (hip && v.cap < 999 && v.h <= v.fh) continue;
        if (!hip) {
          const acr = r.ax ? r.lz : r.lx, c0 = (r.ax ? r.ez0 : r.ex0) + ((acr + 2 * r.o - 1) >> 1), c1 = (r.ax ? r.ez0 : r.ex0) + ((acr + 2 * r.o) >> 1), yt = yg + (P.L.T.gw >= VERN_GW ? r.top : r.ridge) + 1;   // (until worlds of VERN_GW the course hung a cell over a steep roof)
          if (R.ridge && !v.ge && !v.sd && r.ridge >= 3) { for (const c of c0 === c1 ? [c0] : [c0, c1]) { if (r.ax) run(v, [r.ex0, c], [r.ex1, c], yt, v.rid); else run(v, [c, r.ez0], [c, r.ez1], yt, v.rid); } }
          // roof windows: two cells wide, three rows up the slope, in the slope away from the street first
          if (R.sky && !v.dm && !v.sd && !v.gb && r.k >= .45 && r.k <= 1.3 && acr >= 16 && h(1) < R.sky) {
            const along = r.ax ? r.lx : r.lz, n = Math.max(1, Math.round(along / 28)), fs = r.ax ? (front === 0 ? 0 : front === 2 ? 1 : -1) : front === 3 ? 0 : front === 1 ? 1 : -1;
            for (let i = 0; i < n; i++) for (const far of h(2) < .35 ? [0, 1] : [fs < 0 ? (h(3) < .5 ? 0 : 1) : 1 - fs]) {
              const u = Math.round(along * (i + .5) / n) - 1 + (h(4 + i) * 5 | 0) - 2; if (u < 3 || u > along - 5) continue;
              if (v.ch && Math.abs((r.ax ? v.x0 : v.z0) + u - v.ch[r.ax ? 0 : 1]) < 4) continue;
              for (let d = 3 + r.o; d <= 5 + r.o; d++) { const ya = Math.min(r.ridge, Math.floor(d * r.k)), yb = Math.min(r.ridge, Math.max(ya, Math.floor((d + 1) * r.k) - 1)); if (ya >= r.ridge) break;
                const w = far ? (r.ax ? r.ez1 : r.ex1) - d : (r.ax ? r.ez0 : r.ex0) + d;
                if (this.hit(P, r.ax ? v.x0 + u : w, r.ax ? w : v.z0 + u, yg + ya, yg + yb, v) || this.hit(P, r.ax ? v.x0 + u + 1 : w, r.ax ? w : v.z0 + u + 1, yg + ya, yg + yb, v)) continue;
                if (r.ax) box(v.x0 + u, yg + ya, w, v.x0 + u + 1, yg + yb, w, D.glass); else box(w, yg + ya, v.z0 + u, w, yg + yb, v.z0 + u + 1, D.glass); }
            }
          }
        }
      } else if (r.rt === 'flat' && v.par > 0) {
        const Y = r.Y;
        // what stands on a flat roof: one place per 2 m × 2 m, kept off the parapet, never under another mass
        if (r.lx >= 14 && r.lz >= 14 && R.ru) for (let j = 0; v.z0 + 3 + j * 10 + 5 <= v.z1 - 3; j++) for (let i = 0; v.x0 + 3 + i * 10 + 5 <= v.x1 - 3; i++) {
          const hh = hash2(i * 31 + j, v.seed | 0, 913); if (hh >= R.ru) continue;
          const t = hash2(j * 17 + i, v.seed | 0, 915), x = v.x0 + 3 + i * 10 + (t * 97 % 1 * 3 | 0), z = v.z0 + 3 + j * 10 + (t * 57 % 1 * 3 | 0);
          if (this.hit(P, x, z, Y, Y + 8, v) || this.hit(P, x + 3, z + 3, Y, Y + 8, v) || this.hit(P, x + 3, z, Y, Y + 8, v) || this.hit(P, x, z + 3, Y, Y + 8, v)) continue;
          if (t < .3) { box(x, Y, z, x, Y + 2, z, D.zinc); box(x, Y + 3, z, x, Y + 3, z, D.gut); }                                            // a vent pipe with its cowl
          else if (t < .6) { box(x, Y, z, x + 3, Y + 2, z + 1, D.white); box(x, Y + 3, z, x + 3, Y + 3, z + 1, D.zinc); }                        // an air conditioner
          else if (t < .75) { box(x + 1, Y, z + 1, x + 1, Y + 3, z + 1, D.gut); box(x, Y + 4, z + 1, x + 2, Y + 6, z + 1, D.white); }            // a dish on its pole
          else if (t < .9) { box(x, Y, z, x + 2, Y, z + 2, D.zinc); box(x, Y + 1, z, x + 2, Y + 1, z + 2, D.glass); }                              // a roof light
          else box(x, Y, z, x + 2, Y, z + 2, D.gut);                                                                                              // a hatch
        }
      }
      // the door of a home
      if (v.door >= 0 && v.y0 <= 3 && !(v.f0 | 0) && !v.gf && !v.aw && v.dh < v.h) {
        const sd = v.door, n = len(sd), mid = n >> 1, c1 = this.cell(v, sd, mid, 1), c2 = this.cell(v, sd, mid, 2), free = !this.hit(P, c1[0], c1[1], v.y0, v.y0 + v.dh + 2, v) && !this.hit(P, c2[0], c2[1], v.y0, v.y0 + v.dh + 2, v);
        if (free && mid - v.dw - 2 >= 0) {
          const m1 = mask(c1[0], c1[1]);
          if (!v.y0 && (m1 === SM.YARD || m1 === SM.PARK || m1 === 0)) { const a = this.cell(v, sd, mid - v.dw - 1, 1), e = this.cell(v, sd, mid + v.dw + 1, 2); box(a[0], -1, a[1], e[0], -1, e[1], D.stone); box(a[0], 0, a[1], e[0], 1, e[1], 0); }
          if (h(20) < R.can) { const a = this.cell(v, sd, mid - v.dw - 2, 1), e = this.cell(v, sd, mid + v.dw + 2, 2), y = v.y0 + v.dh + 1; if (y < v.y0 + v.h) { box(a[0], y, a[1], e[0], y, e[1], v.w2); for (const u of [mid - v.dw - 2, mid + v.dw + 2]) { const q = this.cell(v, sd, u, 1); box(q[0], y - 1, q[1], q[0], y - 1, q[1], v.w2); } } }
          else if (!(v.F && v.F.ln) && h(21) < R.lamp && v.dh >= 9) { const q = this.cell(v, sd, mid + (h(22) < .5 ? 1 : -1) * (v.dw + 2), 1), y = v.y0 + v.dh - 2; box(q[0], y, q[1], q[0], y, q[1], D.lit); box(q[0], y + 1, q[1], q[0], y + 1, q[1], D.gut); }
        }
      }
    }
    b.dt = Int32Array.from(out);
    return b.dt;
  },
  // What stands on a large balcony q (a record of Detail.balcony), the same for every house: a chair at one end, a box of flowers at
  // the other, both off its doors. put(id, x, z, r) places a thing of the catalogue with its corner at cell (x, z) of the deck, or
  // refuses (the way of a door, something there already); dims(id, r) → its cells [across x, up, across z], null: no such thing
  seat(q, put, dims) {
    // (the way of a door: as wide as the door and a cell more on each side, three cells out of the wall)
    const mg = (q.dw >> 1) + 1, clear = (x0, z0, x1, z1) => !q.door.some(d => d[1] < q.z0 || d[1] > q.z1 ? d[0] >= x0 - mg && d[0] <= x1 + mg && d[1] >= z0 - 4 && d[1] <= z1 + 4 : d[1] >= z0 - mg && d[1] <= z1 + mg && d[0] >= x0 - 4 && d[0] <= x1 + 4); let n = 0;
    for (const [id, far] of [['garden_chair', 0], ['planter_box', 1]]) for (const r of [0, 1]) { const d = dims(id, r); if (!d) break;
      const x = far ? q.x1 - d[0] + 1 : q.x0, z = far ? q.z1 - d[2] + 1 : q.z0; if (x < q.x0 || z < q.z0 || x + d[0] - 1 > q.x1 || z + d[2] - 1 > q.z1 || !clear(x, z, x + d[0] - 1, z + d[2] - 1)) continue;
      if (put(id, x, z, r)) { n++; break; } }
    return n;
  },
  // Can box q go on one of the last boxes of `list` (the same id, the same cross-section, end to end) so that the drawn cells stay the
  // same? Then that one grows and q is not a box of its own. A box laid in between that meets q bars the way: q is drawn over it.
  joins(list, q) {
    for (let i = list.length - 1, e = Math.max(0, i - 24); i >= e; i--) { const p = list[i];
      if (p[6] === q[6]) for (let k = 0; k < 3; k++) { const a = (k + 1) % 3, c = (k + 2) % 3; if (p[a] !== q[a] || p[a + 3] !== q[a + 3] || p[c] !== q[c] || p[c + 3] !== q[c + 3] || q[k] > p[k + 3] + 1 || q[k + 3] < p[k] - 1) continue;
        p[k] = Math.min(p[k], q[k]); p[k + 3] = Math.max(p[k + 3], q[k + 3]); return true; }
      if (p[6] !== q[6] && p[0] <= q[3] && p[3] >= q[0] && p[1] <= q[4] && p[4] >= q[1] && p[2] <= q[5] && p[5] >= q[2]) return false; }
    return false;
  },
  // the balconies of building b of a settlement: the places are the bays the grammar of the facade gives a balcony
  // (Arch.balc: one of its own, or a part of a continuous one), the law (Detail.balcony) makes each a small or a large one. A room is
  // behind a door where the plan of the inside (Dwell.lay) has a room of that storey there, off its stairs. A deck never hangs over a
  // carriageway, a car park or a tram line, never round a tree, never into another mass or within a deck's depth of one.
  // → the decks as [x0, y0, z0, x1, y1, z1] (the rain keeps out of them); the record b.bal { small, large } (heights over the ground of the plan)
  balcs(P, s, b, R, D, box) {
    const fin = b.bal = { small: 0, large: [] }, decks = [], S = P.S, m = P.m, B = BALC;
    const ins = (r, x, z) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
    const inDeck = (x, y, z) => { for (const q of decks) if (x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5] && y >= q[1] && y <= q[4]) return true; return false; };
    // the laws lay a rail and a flight cell by cell: a piece that goes on a piece laid before it makes that one longer (Detail.joins)
    const got = [], bx = (x0, y0, z0, x1, y1, z1, id) => { const q = [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id]; if (!this.joins(got, q)) got.push(q); if (id && !this.joins(decks, q)) decks.push(q.slice()); };
    // the plans of the insides that may hold a storey of this building: its own, or the one of the building under it (flats over shops)
    let lays = null; const lay = () => { if (lays) return lays; lays = []; if (typeof Dwell === 'undefined') return lays;
      for (const o of P.bld) if (o === b || (o.x0 <= b.x1 && o.x1 >= b.x0 && o.z0 <= b.z1 && o.z1 >= b.z0)) { const d = Dwell.lay(P, o); if (d) lays.push(d); } return lays; };
    // the boards of the shops near (47_venue.js): no deck is hung into one
    let sg = null; const signs = () => { if (sg) return sg; sg = []; if (typeof Venue === 'undefined') return sg;
      for (const o of P.bld) if (o.shop && o.x0 - 12 <= b.x1 && o.x1 + 12 >= b.x0 && o.z0 - 12 <= b.z1 && o.z1 + 12 >= b.z0) { const q = Venue.signBox(o.shop); if (q) sg.push(q); } return sg; };
    const bucket = (x, z) => P.grid.get((Math.max(0, z - P.bz) >> 5) * 1024 + (Math.max(0, x - P.bx) >> 5));
    const over = (x, z, e) => { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return false; const lx = x - P.ox, lz = z - P.oz, mk = lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; if (mk < 0 || mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT) return false;
          const g = bucket(x, z); if (g) { for (const t of g.t) if (Math.abs(Math.floor(t.x) - x) <= 1 && Math.abs(Math.floor(t.z) - z) <= 1) return false; for (const q of g.x) if (x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5] && q[4] >= e.y - 1) return false; } return true; };
    const room = (e, a, y) => { const c1 = e.C(a, -1), c2 = e.C(a, -3);
        for (const d of lay()) { const rm = d.rooms.find(q => q.y === y); if (!rm) continue; const sr = d.st ? d.st.rect(d.st.u0 - d.st.ft, d.st.wr - 2, d.st.uE + (d.st.ins ? 2 : 0), d.st.e + (d.st.ins ? 2 : 0)) : null;
          for (const q of rm.rs) { const ps = q.L ? q.L.map(p => d.rect(...p)) : [q.r]; if (ps.some(p => ins(p, c1[0], c1[1]) && ins(p, c2[0], c2[1])) && !(sr && (ins(sr, c1[0], c1[1]) || ins(sr, c2[0], c2[1])))) return 1; } }
        return 0; };
    for (const v of b.vols) {
      const F = v.F; if (!F || !F.bl || !F.bk || F.pr || v.lo || v.gt || !v.gl || !v.slab) continue;
      const r = this.roof(v), fh = v.fh, f0 = v.f0 | 0, nf = Math.round(v.h / fh), nfa = v.nf || nf + f0, ap = v.ap == null ? 15 : v.ap, st = this.site(P, b, v, R, box), top = r.rt === 'flat' ? 1e9 : r.Y - r.drop - 1;
      const faces = [];
      for (let f = 0; f < nf; f++) { const fa = f + f0; if (fa < 1) continue;
        for (let sd = 0; sd < 4; sd++) { if (!(ap >> sd & 1) || v.pw >> sd & 1) continue; const len = sd & 1 ? r.lz : r.lx, own = [], long = [];
          for (let u = 0; u < len; u++) { Arch.bay(v, F, len, u, fa, nfa); if (Arch.b < 0 || Arch.p !== 0) continue; const bb = Arch.b, ww = Arch.ww;
            if (v.orm && sd === v.door && Arch.orb(v, F, bb, Arch.n, fa, nfa)) continue;   // (a bay window stands there)
            const k = Arch.balc(v, F, bb, fa, nfa, sd); if (k === 1) own.push([u, ww]); else if (k === 2) long.push([u, ww]); }
          const y = v.y0 + f * fh, nx = sd === 1 ? 1 : sd === 3 ? -1 : 0, nz = sd === 0 ? -1 : sd === 2 ? 1 : 0, face = (u0, w, o) => faces.push(Object.assign({ C: (a, d) => this.cell(v, sd, u0 + a, d), w, y, sy: y + 1, fh, sd, nx, nz, rk: F.bk }, o));
          for (const [u, ww] of own) face(u, ww, { lo: -u, hi: len - 1 - u, k: 3 });
          if (long.length) { const u = long[0][0]; face(u, long[0][1], { lo: 1 - u, hi: len - 2 - u, k: 2, all: 1, doors: long.map(q => q[0] - u) }); } } }
      if (!faces.length) continue;
      let mx = NaN, mz = NaN, M = null; const deep = (x, y, z) => { if (x !== mx || z !== mz) { mx = x; mz = z; M = this.mass(P, x, z, v); } return M && this.into(M, x, z, y, y); };
      const site = { box: bx,
        air: (x, y, z, e) => y < top && st.air(x, y, z) && !inDeck(x, y, z) && !signs().some(q => x >= q[0] - 1 && x <= q[3] + 1 && z >= q[2] - 1 && z <= q[5] + 1 && y >= q[1] - 1 && y <= q[4] + 1) && !deep(x + e.nx * (B.deep + 1), y, z + e.nz * (B.deep + 1)),
        over, room };
      const o = this.balcony({ site, faces, R, seed: v.seed, I: { deck: v.bs || v.w2, rail: F.bk === 4 ? v.w2 : D.gut, glass: v.gl, wall: F.bc === 2 ? v.ac : v.wl } });
      fin.small += o.small; for (const q of o.large) { q.sd = faces[q.n].sd; fin.large.push(q); }
    }
    this.escape(P, s, b, R, D, { box: bx, decks, signs, lay, bucket, room });
    for (const q of got) box(q[0], q[1], q[2], q[3], q[4], q[5], q[6]);
    return decks;
  },
  // ---- THE ONE LAW OF BALCONIES, for every house whichever generator made it ----
  // o.faces: every place a balcony may be, a window of an upper storey: { C(a, d) → [x, z] (a along the wall from the first cell of
  // the window, d cells out of the wall, negative into the house), w (the width of the window), y (the first cell over the floor of
  // the storey), sy (the lowest cell of the glass), fh (the height of the storey), lo, hi (how far along a the wall runs), k (0: the
  // law throws its dice, 1: a small one, 2: a large one where it fits, else a small one, 3: a balcony for sure, its size by the dice), rk (the rail, else the one of the tradition),
  // doors: [a…] (the first cells of the windows a long deck serves; [0] by default), dw, dh (the door of this house: BALC.dw × BALC.door
  // where the house has no measure of its own) }.
  // o.site: air(x, y, z, e); over(x, z, e) — a deck may hang over that cell of the ground; room(e, a, y) — the thickness of the wall
  // at column a if a floor to step from and head room are behind it there, else 0; box(…) — takes a piece (id 0 clears: the door).
  // The law: a large balcony needs air BALC.min … BALC.deep deep over its whole width and a room behind a door (a
  // window of a long deck with no room behind it stays a window); its deck lies at
  // the level of the floor and touches the wall along its whole width (nothing hangs), its rail is BALC.rail high all round, its
  // door is cut through the wall where the window was. Where that does not fit, or by the dice, the balcony is a small one: a
  // shelf one cell deep with a rail before the window, and no door. Returns { small, large: [{ x0, z0, x1, z1, y, door: [[x, z]…],
  // n (its face), da (the first cell of each door along the wall), dw, dh }] }
  balcony(o) {
    const { site, R, I } = o, B = BALC, bal = R.bal || [0, 0, 1], h = n => hash2(o.seed | 0, n, 919), fin = { small: 0, large: [] };
    const rail = (e, c, y, rk, post) => {   // one cell of the guard: the top rail, and under it balusters, a pane or a wall
      const top = y + B.rail - 1; site.box(c[0], top, c[1], c[0], top, c[1], I.rail);
      if (rk === 2) site.box(c[0], y, c[1], c[0], top - 1, c[1], I.wall); else if (rk === 3) site.box(c[0], y, c[1], c[0], top - 1, c[1], post ? I.rail : I.glass); else if (post) site.box(c[0], y, c[1], c[0], top - 1, c[1], I.rail);
    };
    o.faces.forEach((e, n) => {
      const want = e.k === 3 ? (h(n * 3 + 1) < bal[1] ? 2 : 1) : e.k || (h(n * 3) < bal[0] ? (h(n * 3 + 1) < bal[1] ? 2 : 1) : 0), rk = e.rk || bal[2] || 1, doors = e.doors || [0]; if (!want) return;
      const dw = e.dw || B.dw, dh = e.dh || B.door, off = (e.w - dw) >> 1;
      // a large one over the windows ds (all: along the whole wall) → did it fit
      const large = (ds, all) => {
        if (e.fh < dh + 2 || !ds.every(d0 => d0 + off > e.lo && d0 + off + dw - 1 < e.hi)) return false;
        const first = Math.min(ds[0], ds[0] + off), last = Math.max(ds[ds.length - 1] + e.w - 1, ds[ds.length - 1] + off + dw - 1);
        const wide = Math.max(B.wide, dw + 8); let a0 = Math.min(first - 1, first + ((last - first + 1 - wide) >> 1)), a1 = Math.max(last + 1, a0 + wide - 1); if (all) { a0 = e.lo; a1 = e.hi; }
        a0 = Math.max(a0, e.lo); a1 = Math.min(a1, e.hi); if (a1 - a0 + 1 < B.narrow) return false;
        let th = 0; const ths = [];
        for (const d0 of ds) { let t = 9; for (let a = d0 + off; a < d0 + off + dw; a++) t = Math.min(t, site.room(e, a, e.y)); ths.push(t); th = Math.max(th, t); }
        if (!th) return false;
        let D = 0;   // (as deep as every row of cells out of the wall is free, each looked at once)
        for (let ok = true; ok && D < B.deep; ok && D++) for (let a = a0; a <= a1 && ok; a++) { const c = e.C(a, D + 1); if (!site.over(c[0], c[1], e)) ok = false; for (let y = e.y - 1; y < e.y + dh && ok; y++) if (!site.air(c[0], y, c[1], e)) ok = false; }
        if (D < B.min) return false;
        const p = e.C(a0, 1), q = e.C(a1, D); site.box(p[0], e.y - 1, p[1], q[0], e.y - 1, q[1], I.deck);
        for (let a = a0; a <= a1; a++) rail(e, e.C(a, D), e.y, rk, a === a0 || a === a1 || !((a - a0) & 1));
        for (let d = 1; d < D; d++) for (const a of [a0, a1]) rail(e, e.C(a, d), e.y, rk, d === 1 || !(d & 1));
        const dl = [];
        ds.forEach((d0, i) => { if (!ths[i]) return; for (let a = d0 + off; a < d0 + off + dw; a++) for (let d = 0; d > -ths[i]; d--) { const c = e.C(a, d); site.box(c[0], e.y, c[1], c[0], e.y + dh - 1, c[1], 0); } dl.push(e.C(d0 + off + (dw >> 1), 0)); });
        const r0 = e.C(a0 + 1, 1), r1 = e.C(a1 - 1, D - 1);
        fin.large.push({ x0: Math.min(r0[0], r1[0]), z0: Math.min(r0[1], r1[1]), x1: Math.max(r0[0], r1[0]), z1: Math.max(r0[1], r1[1]), y: e.y, door: dl, n, da: ds.filter((d0, i) => ths[i]).map(d0 => d0 + off), dw, dh });
        return true;
      };
      // (a long deck that does not fit whole: one at every window where it does, a small one at the others)
      let rest = doors;
      if (want === 2) { if (large(doors, doors.length > 1 && e.all)) return; if (doors.length > 1) rest = doors.filter(d0 => !large([d0], 0)); }
      // a small one: a shelf one cell deep under the glass and a rail before it
      for (const d0 of rest) { let ok = true; for (let a = d0 - 1; a <= d0 + e.w && ok; a++) { const c = e.C(a, 1); for (let y = e.sy - 1; y <= e.sy + 3 && ok; y++) if (!site.air(c[0], y, c[1], e)) ok = false; if (a < e.lo || a > e.hi) ok = false; }
        if (!ok) continue;
        for (let a = d0 - 1; a <= d0 + e.w; a++) { const c = e.C(a, 1), post = a === d0 - 1 || a === d0 + e.w || !((a - d0) & 1); site.box(c[0], e.sy - 1, c[1], c[0], e.sy - 1, c[1], I.deck); site.box(c[0], e.sy + 3, c[1], c[0], e.sy + 3, c[1], I.rail);
          if (rk === 2) site.box(c[0], e.sy, c[1], c[0], e.sy + 2, c[1], I.wall); else if (rk === 3 && !post) site.box(c[0], e.sy, c[1], c[0], e.sy + 2, c[1], I.glass); else if (post) site.box(c[0], e.sy, c[1], c[0], e.sy + 2, c[1], I.rail); }
        fin.small++; }
    });
    return fin;
  },
  // ---- THE ONE LAW OF FIRE ESCAPES, for every house of flats one climbs on foot (ESCAPE_GW) ----
  // The iron stairs outside the back wall (else a side wall, never the front and never a party wall) of a walk-up of ESCAPE.lo …
  // ESCAPE.hi storeys, by the dice of its tradition (DETAIL_ST esc). At the floor of every upper storey lies a deck two lanes deep:
  // the lane along the wall is the way, with a door cut from a room of that storey (a window becomes the door where there is one);
  // the outer lane holds the flights, one per storey, all parallel and rising the same way from landing A to landing B, so the
  // flight above is the roof of the flight below and the way back to the foot of the next flight is the lane along the wall. The
  // bottom flight stands on the ground where the whole footprint is yard with nothing on it; else the escape hangs over the pavement as
  // a balcony may, its lowest deck whole, with a drop ladder raised under its end. A guard BALC.rail high runs round every deck and up both sides of every
  // flight. It stands only where its whole footprint is yard with nothing on it and air up to the top deck; it may reach
  // out of the bounds of its building (Detail.pad) into the yard that is nearer to its walls than to any other building's; a house
  // with no room to open a door from gets none. K: the answers of Detail.balcs (box, decks, signs, lay, bucket, room). → b.esc { sd, o: [x, z] (the cell of the wall at a = 0), u, n (the unit steps along the wall and out of it), y0, fh,
  // nf (storeys), L (cells along the wall), W (cells out), gr (1: its bottom flight stands on the ground), doors: [{ y, sd, dw, dh, door: [[x, z]] }] }, or null
  escape(P, s, b, R, D, K) {
    const E = ESCAPE, B = BALC, S = P.S, m = P.m, W = 2 * E.lane + 2, I = D.gut, Z = D.zinc; b.esc = null;   // (I: the iron of the guards, Z: the grating of decks and treads)
    if (((P.L && P.L.T || 0).gw | 0) < ESCAPE_GW || !R.esc) return;
    const yard = (x, z) => { const lx = x - P.ox, lz = z - P.oz, mk = lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; return mk === SM.YARD || mk === SM.PARK || mk === 0; };
    const no = w => { if (this.why) this.why[w] = (this.why[w] | 0) + 1; };   // (a test counts why a house got none)
    for (const v of b.vols) {
      if (v.lo || v.gt || v.rt === 'dome' || (v.F && v.F.pr) || v.y0 > 3 || (v.f0 | 0) || !v.slab || !v.gl) continue;
      const fh = v.fh, nf = Math.round(v.h / fh); if (nf < E.lo || nf > E.hi) continue; if (fh < E.fh) { no('low'); continue; } if (hash2(v.seed | 0, 1, 921) >= R.esc) { no('dice'); continue; }
      if (K.lay().some(d => d.st && d.st.lf)) { no('lift'); continue; }
      const r = this.roof(v), Y1 = v.y0 + (nf - 1) * fh + B.door, L = fh + 2 * E.land - 1, back = ((v.door >= 0 ? v.door : 0) + 2) & 3;
      if (r.rt !== 'flat' && Y1 >= r.Y - r.drop - 1) { no('eaves'); continue; }
      const st = this.site(P, b, v, R, K.box), sg = K.signs(); let why = 'wall';
      // Where it may be. The air of a deck is the air of a balcony: never over a carriageway, a line or a car park, never round
      // the trunk of a tree nor over a thing as high as the deck, nearer to the walls of this building than to those of any other (so
      // the yard between two houses is shared by a rule and two escapes never meet) and out of the reach of the balconies of every
      // other. The bottom flight needs more: yard under its whole footprint with nothing on it.
      const oth = P.bld.filter(o => o !== b && o.x0 - 3 * W <= b.x1 && o.x1 + 3 * W >= b.x0 && o.z0 - 3 * W <= b.z1 && o.z1 + 3 * W >= b.z0), me = P.bld.indexOf(b), Yd = v.y0 + fh - 1;
      const far = (o, x, z) => { let d = 1e9; for (const w of o.vols) d = Math.min(d, Math.max(w.x0 - x, x - w.x1, w.z0 - z, z - w.z1, 0)); return d; };
      const col = (x, z) => {   // 0: no place, 1: a deck may hang over this cell, 2: a flight may stand on it too
        const lx = x - P.ox, lz = z - P.oz, mk = lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; if (mk < 0 || mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT || mk === SM.WATER) return 0;
        let lv = mk === SM.YARD || mk === SM.PARK || mk === 0 ? 2 : 1; const d = far(b, x, z);
        for (const o of oth) { const e = far(o, x, z); if (e <= B.deep || e < d || (e === d && P.bld.indexOf(o) < me)) return 0; }
        const g = K.bucket(x, z); if (g) { for (const t of g.t) if (Math.abs(Math.floor(t.x) - x) <= 1 && Math.abs(Math.floor(t.z) - z) <= 1) return 0; for (const q of g.x) if (x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5]) { if (q[4] >= Yd - 1) return 0; lv = 1; } }
        if (K.decks.some(q => x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5]) || sg.some(q => x >= q[0] - 1 && x <= q[3] + 1 && z >= q[2] - 1 && z <= q[5] + 1)) return 0;
          const M = this.mass(P, x, z, v); if (!M) return lv; if (this.into(M, x, z, Yd, Y1)) return 0;
        if (lv > 1 && this.into(M, x, z, v.y0, Yd)) lv = 1;
        for (let y = Y1; y >= v.y0 && (lv > 1 || y >= Yd); y--) if (this.near(M, x, y, z)) { if (y >= Yd) return 0; lv = 1; }
        return lv; };
      for (const sd of [back, (back + 1) & 3, (back + 3) & 3]) {
        const len = sd & 1 ? r.lz : r.lx; if (v.pw >> sd & 1 || len < L + 2) continue;
        const ok = new Uint8Array(len); for (let a = 0; a < len; a++) { let f = 2; for (let d = 1; d <= W && f; d++) { const c = this.cell(v, sd, a, d); f = Math.min(f, col(c[0], c[1])); } ok[a] = f; }
        // the places along the wall: those with a flight to the ground first
        let at = [], gr = 0; for (const lv of [2, 1]) { for (let a = 0, n = 0; a < len; a++) { n = ok[a] >= lv ? n + 1 : 0; if (n >= L + 2) at.push(a - L); } if (at.length) { gr = lv - 1; break; } }
        if (!at.length) { why = 'place'; continue; }
        const a0 = at[hash2(v.seed | 0, 2, 921) * at.length | 0], mir = hash2(v.seed | 0, 3, 921) < .5, sa = a => a0 + (mir ? L - 1 - a : a), C = (a, d) => this.cell(v, sd, sa(a), d);
        // the doors: on every deck the place along the lane with a room behind it that takes the most glass
        const doors = [];
        for (let f = 1; f < nf; f++) { const Y = v.y0 + f * fh, e = { C, sd, y: Y }; let best = -1, ba = -1;
          for (let a = 0; a + E.dw <= L; a++) { let n = 0, rm = 1; for (let i = 0; i < E.dw && rm; i++) { if (!K.room(e, a + i, Y)) rm = 0; else if (!st.wall(e, sa(a + i), Y + 5)) n++; } if (rm && n > best) { best = n; ba = a; } }
          if (ba >= 0) doors.push({ y: Y, sd, dw: E.dw, dh: B.door, a: ba, door: [C(ba + (E.dw >> 1), 0)] }); }
        if (!doors.length) { why = 'room'; continue; }
        const put = (a, d, a1, d1, y, y1, id) => { const p = C(a, d), q = C(a1, d1); K.box(p[0], y, p[1], q[0], y1, q[1], id); };
        const guard = (a, d, y, post) => { put(a, d, a, d, y + B.rail - 1, y + B.rail - 1, I); if (post) put(a, d, a, d, y, y + B.rail - 2, I); };
        const A1 = E.land - 1, B0 = fh + E.land - 1, g = E.lane + 1;
        put(-1, 1, L, W, gr ? v.y0 : Yd, Y1, 0);   // (its air is its own: a bough of a tree and what stands out of the wall give way)
        for (let f = 0; f < nf; f++) { const Y = v.y0 + f * fh, last = f === nf - 1;
          if (f) {
            put(-1, 1, L, g, Y - 1, Y - 1, Z); put(B0, g + 1, L, W, Y - 1, Y - 1, Z); if (!last) put(-1, g + 1, f === 1 && !gr ? B0 : A1, W, Y - 1, Y - 1, Z);
            for (let d = 1; d <= W; d++) { guard(L, d, Y, d === 1 || d === W || !(d & 1)); if (d <= g || !last) guard(-1, d, Y, d === 1 || d === (last ? g : W) || !(d & 1)); }
            for (let a = B0; a < L; a++) guard(a, W, Y, !((a - B0) & 1)); if (!last) for (let a = 0; a <= A1; a++) guard(a, W, Y, !(a & 1));
            for (let a = last ? 0 : A1 + 1; a < B0; a++) guard(a, g, Y, a % 3 === 0);
          }
          if (!last && (f || gr)) for (let i = f ? 1 : 1 - v.y0; i < fh; i++) { const y = Y - 1 + i, a = A1 + i; put(a, g, a, W, y, y, Z); guard(a, g, y + 1, i % 3 === 1); guard(a, W, y + 1, i % 3 === 1); }
        }
        // (no ground of its own under it: the lowest deck is whole, and the drop ladder hangs raised from its end, clear of the heads below)
        if (!gr) { for (let a = A1 + 1; a < B0; a++) guard(a, W, v.y0 + fh, !(a & 1)); for (let y = v.y0 + E.clear; y < Yd; y++) { put(L, g + 1, L, g + 1, y, y, I); put(L, W - 1, L, W - 1, y, y, I); if (!(y & 1)) put(L, g + 2, L, W - 2, y, y, I); } }
        for (const q of doors) for (let i = 0; i < E.dw; i++) { const c = C(q.a + i, 0); K.box(c[0], q.y, c[1], c[0], q.y + B.door - 1, c[1], 0); }
        const o = C(0, 0), u = C(1, 0), n = C(0, 1);
        b.esc = { sd, o, u: [u[0] - o[0], u[1] - o[1]], n: [n[0] - o[0], n[1] - o[1]], y0: v.y0, fh, nf, L, W, gr, doors };
        return;
      }
      no(why);
    }
  },
  // ---- THE ONE LAW OF RAIN, for every house whichever generator made it ----
  // A house hands in its eaves and answers three questions about its blocks; the law never learns what kind of house it is.
  // o.eaves: every eaves as { C(a, d) → [x, z] (a along the wall, d cells out of it: 0 the wall, 1 the pipe, ov + 1 the gutter),
  // a0, a1 (the run of the eaves), c0, c1 (its corners), w0, w1 (the run of the wall under it), y (its level), ov, and what it is:
  // flat (a parapet roof: top — where its pipe starts, back, side, scup — it drains through spouts), up (upturned), corner }.
  // o.site: air(x, y, z, e) — the cell holds nothing; wall(e, a, y) — the wall cell under the eaves is whole there (no window, no
  // door); free(x, z, e) — under no other roof; base(e, x, z) — the height a pipe or a chain may come down to at that cell (the
  // ground, a roof under it), null where nothing may stand; eave(e, x, z) — the height of the block of the eave over that cell, null
  // where none is (a chain hangs from it); box(x0, y0, z0, x1, y1, z1, id) — takes a piece of the finish.
  // The law: a gutter lies along an eaves where the cell is air and under no other roof; its downpipe comes down a piece of wall
  // that is whole from its foot to the eaves and reaches the gutter by a swan neck under the soffit, one per DETAIL_PIPE cells; a
  // run with no such wall has no pipe. Upturned eaves and the chain traditions hang rain chains at the corners; a parapet roof has
  // a pipe down its back wall or spouts through its walls. o.R is the row of DETAIL_ST; o.whole: chains are whole. Returns the counts
  rain(o) {
    const { site, R, I } = o, h = n => hash2(o.seed | 0, n, 917), fin = { gut: 0, pipes: [], chains: 0, spouts: 0, links: [] };
    const pipe = (e, a, top, d1) => {
      const c = e.C(a, 1), q = e.C(a, 0), y0 = site.base(e, c[0], c[1]); if (y0 == null || top - y0 < 6) return false;
      for (let y = y0; y <= top; y++) { if (!site.air(c[0], y, c[1], e)) return false; if (y < top - 1 && !site.wall(e, a, y)) return false; }
      for (let d = 2; d <= d1; d++) { const n = e.C(a, d); if (!site.air(n[0], top, n[1], e)) return false; }
      site.box(c[0], y0, c[1], c[0], top, c[1], I.pipe);
      if (d1 > 1) { const n = e.C(a, d1), m = e.C(a, 2); site.box(m[0], top, m[1], n[0], top, n[1], I.pipe); }
      fin.pipes.push([c[0], c[1], top, q[0], q[1], y0]); return true;
    };
    // the first cell from one end of the wall run lo…hi where a pipe can stand (four cells are tried from each end)
    const drain = (e, lo, hi, top, d1, n) => { for (const s of h(n) < .5 ? [0, 1] : [1, 0]) for (let i = 0; i < 4 && lo + i <= hi - i; i++) if (pipe(e, s ? hi - i : lo + i, top, d1)) return s + 1; return 0; };
    for (let n = 0; n < o.eaves.length; n++) {
      const e = o.eaves[n];
      if (e.flat) {   // a parapet roof
        if (R.gut === 2 || e.scup) { if (!e.side) continue;   // spouts through the walls, 3.2 m apart
          for (let a = e.w0 + 5 + (h(40 + n) * 6 | 0); a < e.w1 - 4; a += 16) { const c = e.C(a, 1), c2 = e.C(a, 2); if (!site.free(c2[0], c2[1], e) || !site.air(c[0], e.y - 1, c[1], e) || !site.air(c2[0], e.y - 1, c2[1], e) || !site.air(c[0], e.y - 2, c[1], e) || !site.wall(e, a, e.y - 1)) continue; site.box(c[0], e.y - 1, c[1], c2[0], e.y - 1, c2[1], I.spout); fin.spouts++; }
        } else if (R.flat && e.back) drain(e, e.w0 + 1, e.w1 - 1, e.top, 1, 60 + n);
        continue;
      }
      if (e.up || R.gut === 3) { if (!e.corner) continue;   // rain chains under the corners of the eaves: a link every other cell
        for (const a of e.c0 === e.c1 ? [e.c0] : [e.c0, e.c1]) { const c = e.C(a, e.ov); if (!site.free(c[0], c[1], e)) continue; const y0 = site.base(e, c[0], c[1]); if (y0 == null) continue;
          let y; if (o.whole) { y = site.eave(e, c[0], c[1]); if (y == null) continue; } else { y = e.y; while (y < e.y + 8 && site.air(c[0], y, c[1], e)) y++; if (y >= e.y + 8) y = e.y; }
          const yt = y - 1; let k = 0; for (y -= 1; y > y0; y -= o.whole ? 1 : 2) { if (!site.air(c[0], y, c[1], e)) break; site.box(c[0], y, c[1], c[0], y, c[1], I.gut); k++; } if (k) { fin.chains++; if (o.whole) fin.links.push([c[0], c[1], yt, yt - k + 1]); } }
        continue;
      }
      if (R.gut !== 1) continue;
      let f = null; const runs = [];   // the gutter in runs: where the cell is air and under no other roof
      for (let a = e.a0; a <= e.a1 + 1; a++) { const c = e.C(a, e.ov + 1), ok = a <= e.a1 && site.air(c[0], e.y, c[1], e) && site.free(c[0], c[1], e); if (ok && f == null) f = a; else if (!ok && f != null) { if (a - f >= 8) runs.push([f, a - 1]); f = null; } }
      for (const [a, b] of runs) {
        const ca = e.C(a, e.ov + 1), cb = e.C(b, e.ov + 1); site.box(ca[0], e.y, ca[1], cb[0], e.y, cb[1], I.gut); fin.gut += b - a + 1;
        const lo = Math.max(a, e.w0), hi = Math.min(b, e.w1); if (hi - lo < 6) continue;
        const got = drain(e, lo, hi, e.y - 1, e.ov + 1, 20 + n * 3);
        if (got && hi - lo > DETAIL_PIPE) for (let i = 0; i < 4; i++) if (pipe(e, got === 1 ? hi - i : lo + i, e.y - 1, e.ov + 1)) break;
      }
    }
    return fin;
  },
  // the masses of the plan but `self` over cell (x, z), each with its overhang and what stands out of its walls, or null: a law that
  // goes up a column asks for them once, and then every height of these alone (Detail.near, Detail.into)
  mass(P, x, z, self) {
    const g = P.grid.get((Math.max(0, z - P.bz) >> 5) * 1024 + (Math.max(0, x - P.bx) >> 5)); if (!g) return null; let M = null;
    for (const b of g.b) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      for (const w of b.vols) { if (w === self || w.lo) continue; const e = Math.max(w.o | 0, w.F ? w.F.dp | 0 : 0); if (x >= w.x0 - e && x <= w.x1 + e && z >= w.z0 - e && z <= w.z1 + e) (M || (M = [])).push(w); } }
    return M;
  },
  // does one of the masses M (Detail.mass) hold a cell of column (x, z) between heights y0 and y1: the count of Detail.hit
  into(M, x, z, y0, y1) { for (const w of M) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && y1 >= w.y0 && y0 < w.y0 + w.h + (w.rt === 'flat' ? 0 : 8)) return true; return false; },
  // does one of the masses M hold cell (x, y, z) with what Detail.into leaves out: its roof as high as its ridge, the
  // overhang of that roof (taken whole, from the eaves to the ridge, all round) and what stands out of its walls (Arch.out)
  near(M, x, y, z) {
    for (const w of M) { if (y < w.y0) continue; const F = w.F, o = w.o | 0, dp = F ? F.dp | 0 : 0, r = this.roof(w), ox = x < w.x0 ? w.x0 - x : x > w.x1 ? x - w.x1 : 0, oz = z < w.z0 ? w.z0 - z : z > w.z1 ? z - w.z1 : 0, d = ox > oz ? ox : oz;
      if (d <= o && y >= r.Y - r.drop - 1 && y <= r.Y + r.ridge + 2) return true;
      if (d && dp && y < r.Y && !(ox && oz) && d <= dp) { const sd = oz ? (z < w.z0 ? 0 : 2) : x > w.x1 ? 1 : 3; if ((w.ap == null ? 15 : w.ap) >> sd & 1 && Arch.out(w, F, sd, sd & 1 ? z - w.z0 : x - w.x0, sd & 1 ? r.lz : r.lx, y - w.y0, d)) return true; } }
    return false;
  },
  // the eaves of volume v of building b (plan P) and its answers to the law: the wall is the pure function Settle.vol draws it by
  // (Arch.wall / Settle.wallId), what stands out of it Arch.out, another mass Detail.hit, the roof under an upper mass Detail.under
  site(P, b, v, R, box) {
    const r = this.roof(v), F = v.F, dp = F ? F.dp | 0 : 0, ap = v.ap == null ? 15 : v.ap, S = P.S, pal = P.L.pal, eaves = [], len = sd => sd & 1 ? r.lz : r.lx, blind = sd => v.pw >> sd & 1;
    const hip = r.rt === 'hip', flat = r.rt === 'flat', yg = r.Y - r.drop, back = ((v.door >= 0 ? v.door : 0) + 2) & 3;
    if (v.sh || v.sd) { /* thatch and felt shed the rain all round, no gutter fits a bowed eaves */ } else if (flat ? v.par > 0 : (r.rt === 'gable' || hip) && !(hip && v.cap < 999 && v.h <= v.fh)) for (let sd = 0; sd < 4; sd++) {
      if (blind(sd) || (!flat && !hip && (sd & 1 ? r.ax : !r.ax))) continue; const n = len(sd), x = hip ? 1 : 0;
      eaves.push(flat ? { C: (a, d) => this.cell(v, sd, a, d), w0: 0, w1: n - 1, y: r.Y, top: r.Y - 1, ov: 0, flat: 1, side: 1, back: sd === back && v.acc !== 3 && v.h <= 6 * v.fh, sd }
        : { C: (a, d) => this.cell(v, sd, a, d), a0: -r.o - x, a1: n - 1 + r.o + x, c0: -r.o, c1: n - 1 + r.o, w0: 0, w1: n - 1, y: yg, ov: r.o, up: hip && !!v.lift, corner: hip && v.y0 <= 3 && !(sd & 1), sd });
    }
    const mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : P.m[lz * S + lx]; };
    let mx = NaN, mz = NaN, M = null;   // (the column asked last: the laws go up a column)
    return { eaves, box,
      air: (x, y, z) => { if (x !== mx || z !== mz) { mx = x; mz = z; M = this.mass(P, x, z, v); } if (M && (this.into(M, x, z, y, y) || this.near(M, x, y, z))) return false; if (!dp) return true;
        const dx = Math.min(x - v.x0, v.x1 - x), dz = Math.min(z - v.z0, v.z1 - z), sd = dx >= 0 ? (dz >= 0 ? -1 : z < v.z0 ? 0 : 2) : dz >= 0 ? (x > v.x1 ? 1 : 3) : -1, d = sd < 0 ? 0 : -(sd & 1 ? dx : dz), yy = y - v.y0;
        return !(sd >= 0 && ap >> sd & 1 && d <= dp && yy >= 0 && yy < v.h && Arch.out(v, F, sd, sd & 1 ? z - v.z0 : x - v.x0, len(sd), yy, d)); },
      wall: (e, a, y) => { const yy = y - v.y0; if (yy < 0 || yy >= v.h) return true; const id = F ? Arch.wall(v, F, e.sd, a, len(e.sd), yy) : Settle.wallId(v, e.sd, a, len(e.sd), yy); return !!id && id !== v.gl && id !== v.lit && !(pal[id] && pal[id][0] === MAT.glass); },
      free: () => true,
      eave: e => e.y + (v.lift ? 1 : 0),   // (the corner of a lifted roof is drawn one cell up, Settle.vol)
      base: (e, x, z) => { if (v.y0 > 3) return this.under(b, x, z, v.y0, v) ? v.y0 : null; const mk = mask(x, z); return mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT ? null : 0; } };
  },
  // Settle.draw hook: the finish of b inside the column X0…X1 × Z0…Z1
  draw(P, s, b, gy, X0, Z0, X1, Z1, put) {
    const q = this.plan(P, s, b);
    for (let i = 0; i < q.length; i += 7) {
      if (q[i + 3] < X0 || q[i] > X1 || q[i + 5] < Z0 || q[i + 2] > Z1) continue; const id = q[i + 6];
      for (let z = Math.max(Z0, q[i + 2]); z <= Math.min(Z1, q[i + 5]); z++) for (let x = Math.max(X0, q[i]); x <= Math.min(X1, q[i + 3]); x++) for (let y = q[i + 1]; y <= q[i + 4]; y++) put(x, gy + y, z, id);
    }
  },
};
