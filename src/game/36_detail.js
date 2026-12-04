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
//     out of the parapet; under the lifted corners of a temple roof hang rain chains (kusari-doi);
//   · the roof: a ridge course over a gable roof, roof windows in a slope that is steep enough to live under, and on a flat roof
//     behind a parapet what the flats under it need (vent pipes, air conditioners, a dish, a roof light, a hatch), never under another
//     mass of the building;
//   · the door of a home: a paved landing before it, a canopy over it where no porch, arcade or awning covers it, a lamp beside it.
// What a region builds is one row of DETAIL_ST per style; the dice of a building are hashes of its own seed, so nothing is stored in
// a plan and nothing of a plan's own dice moves. Detail.plan makes the finish of one building as a flat list of boxes when a column
// near it is first drawn (about twenty boxes, 28 bytes each, gone with the plan); the far tiles never ask for it.
const DETAIL_GW = 102;
// per style: gut — 1 gutters and pipes, 2 canales, 3 rain chains;  flat — a flat roof drains down its back wall;  ridge — a ridge course;
// sky — chance of roof windows;  ru — chance per 2 m × 2 m of flat roof of a thing on it;  can — chance of a canopy over a door;  lamp — of a lamp by it
const DETAIL_ST = {
  euro: { gut: 1, flat: 1, ridge: 1, sky: .3, ru: .1, can: .4, lamp: .5, bal: [.16, .5, 1] },
  medit: { gut: 1, flat: 1, ridge: 1, sky: 0, ru: .16, can: .3, lamp: .5, bal: [.22, .6, 1] },
  nordic: { gut: 1, flat: 1, ridge: 0, sky: .35, ru: .08, can: .5, lamp: .6, bal: [.16, .6, 4] },
  asian: { gut: 3, flat: 1, ridge: 1, sky: 0, ru: .1, can: .25, lamp: .5, bal: [.14, .6, 4] },
  adobe: { gut: 2, flat: 0, ridge: 0, sky: 0, ru: .05, can: .15, lamp: .35, bal: [.12, .5, 2] },
  modern: { gut: 1, flat: 1, ridge: 0, sky: .3, ru: .22, can: .5, lamp: .4, bal: [.22, .7, 3] },
  brick: { gut: 1, flat: 1, ridge: 1, sky: .25, ru: .2, can: .35, lamp: .5, bal: [.16, .5, 1] },
  rustic: { gut: 1, flat: 1, ridge: 1, sky: .1, ru: .05, can: .4, lamp: .4, bal: [.14, .6, 4] },
  tropic: { gut: 0, flat: 0, ridge: 1, sky: 0, ru: .08, can: .3, lamp: .4, bal: [.2, .7, 4] },
};
// bal — balconies: [the chance that a window of an upper storey has one, the share of the large real ones among them, the rail: 1 iron,
// 2 solid, 3 glass, 4 wood]
// the row of DETAIL_ST a house tradition (the `cul` of a house type, 40_house.js HTYPES) builds by
const DETAIL_CUL = { west: 'euro', castle: 'adobe', alpine: 'nordic', nordic: 'nordic', slavic: 'nordic', medit: 'medit', arab: 'adobe', adobe: 'adobe', japan: 'asian', china: 'asian', tropic: 'tropic', modern: 'modern' };
// ONE law of rain (Detail.rain) for every house: the houses on lots of their own get it since GENV.gh HFIN_GH; since GENV.gw HFIN_GW the
// neighbours along the home street build by that gh and the buildings of the settlements take their rain from the same law
const HFIN_GH = 10, HFIN_GW = 105;
// a rain chain is whole (a link in every cell) and hangs only where an eave is over it: the houses since GENV.gh CHAIN_GH, the neighbours
// and the settlements since GENV.gw CHAIN_GW (before: a link every other cell, so every link hung in the air by itself)
const CHAIN_GH = 11, CHAIN_GW = 114;
// ONE law of balconies (Detail.balcony) for every house: the houses on lots and the villas since GENV.gh BALC_GH, the neighbours and the
// settlements since GENV.gw BALC_GW. Two kinds: a small one is of the facade only (a rail before a French window, nobody stands on it);
// a large one is real: a deck at the level of the floor, a door through the wall, a rail, room to stand and to sit.
// BALC in cells of 20 cm: rail — the top of the guard over the deck (1.2 m: 0.9 m IRC R312, 1.07 m IBC 1015, 1.1 m Approved Document K,
// 1.2 m SP 54); deep … min — the depth of a deck (1.6 … 1.2 m; 1.5 m is the usable depth of the housing design guides); door, dw — the
// height and the width of its door; wide — the width of a deck of one door (2.2 m, and 1.6 m more than its door at least), narrow — the least a short wall may cut it to
const BALC_GH = 12, BALC_GW = 117;
const BALC = { rail: 6, deep: 8, min: 6, door: 10, dw: 4, wide: 11, narrow: 9 };
const DETAIL_PIPE = 60;   // cells of eaves one downpipe drains (12 m)
const Detail = {
  on(T) { return ((T && T.gw) | 0) >= DETAIL_GW; },
  ids(P) { const L = P.L, I = P.I; return P.dI || (P.dI = { gut: I.dark, pipe: I.dark, wood: I.dark2, stone: I.stone, glass: I.glass, lit: I.lit, white: I.white, pot: L.bid(MAT.roof, '#b5553a'), zinc: L.bid(MAT.metal, '#8d9399') }); },
  // the cell u along side `side` of volume v (0: z0, 1: x1, 2: z1, 3: x0), d cells out of the wall
  cell(v, side, u, d) { return side === 0 ? [v.x0 + u, v.z0 - d] : side === 1 ? [v.x1 + d, v.z0 + u] : side === 2 ? [v.x0 + u, v.z1 + d] : [v.x0 - d, v.z0 + u]; },
  // the roof of a volume as Settle.vol draws it: { rt, ax (the ridge runs along x), o, drop, ridge (rows), Y (the top of the walls over the ground of the plan), ex0…ez1 }
  roof(v) {
    const lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, ax = v.gx != null ? !!v.gx : lx >= lz, o = v.o | 0, k = v.k;
    return { rt: v.rt, ax, o, k, drop: Math.floor(o * k), ridge: Math.floor(((ax ? lz : lx) + 2 * o) / 2 * k), Y: v.y0 + v.h, ex0: v.x0 - o, ex1: v.x1 + o, ez0: v.z0 - o, ez1: v.z1 + o, lx, lz };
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
    const one = ((P.L.T && P.L.T.gw) | 0) >= HFIN_GW;
    const box = (x0, y0, z0, x1, y1, z1, id) => { out.push(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id); };
    const mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
    // a course one cell thick from a to e at height y, left out where another mass stands in it (a taller wing, the house next door)
    const run = (v, a, e, y, id) => { const dx = Math.sign(e[0] - a[0]), dz = Math.sign(e[1] - a[1]), n = Math.abs(e[0] - a[0]) + Math.abs(e[1] - a[1]); let f = -1;
      for (let i = 0; i <= n + 1; i++) { const x = a[0] + dx * i, z = a[1] + dz * i, free = i <= n && !this.hit(P, x, z, y, y, v); if (free && f < 0) f = i; else if (!free && f >= 0) { box(a[0] + dx * f, y, a[1] + dz * f, a[0] + dx * (i - 1), y, a[1] + dz * (i - 1), id); f = -1; } } };
    // the balconies first (since BALC_GW), so that no pipe comes down through a deck
    const decks = ((P.L.T && P.L.T.gw) | 0) >= BALC_GW ? this.balcs(P, s, b, R, D, box) : [];
    for (const v of b.vols) {
      if (v.lo || v.rt === 'dome' || (v.F && v.F.pr) || v.h < v.fh - 1 || v.gt) continue;
      const r = this.roof(v), len = sd => sd & 1 ? r.lz : r.lx, blind = sd => v.pw >> sd & 1, h = n => hash2(v.seed | 0, n, 911);
      const front = v.door >= 0 ? v.door : 0, back = (front + 2) & 3;
      // a downpipe at cell u of side sd from height top down: to the ground, or onto the roof of the mass under it
      const pipe = (sd, u, top, d1) => {
        const c = this.cell(v, sd, u, 1); let y0 = 0;
        if (v.y0 > 3) { if (!this.under(b, c[0], c[1], v.y0, v)) return false; y0 = v.y0; }
        if (top - y0 < 6 || this.hit(P, c[0], c[1], y0, top, v)) return false;
        const mk = mask(c[0], c[1]); if (mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT) return false;
        box(c[0], y0, c[1], c[0], top, c[1], D.pipe);
        if (d1 > 1) run(v, c, this.cell(v, sd, u, d1), top, D.pipe);
        return true;
      };
      const pipes = (sd, top, d1) => { const n = len(sd); if (n < 10) return; pipe(sd, 0, top, d1); for (let i = 1; i * DETAIL_PIPE < n; i++) pipe(sd, i * DETAIL_PIPE >= n - 8 ? n - 1 : i * DETAIL_PIPE, top, d1); };
      // the rain: one law for every house since HFIN_GW (Detail.rain); the rules below it are those of the worlds before
      if (one) { const st = this.site(P, b, v, R, box); if (decks.length) { const air = st.air; st.air = (x, y, z) => air(x, y, z) && !decks.some(q => x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5] && y >= q[1] && y <= q[4]); } if (st.eaves.length) this.rain({ site: st, eaves: st.eaves, R, seed: v.seed, whole: ((P.L.T && P.L.T.gw) | 0) >= CHAIN_GW, I: { gut: D.gut, pipe: D.pipe, spout: D.wood } }); }
      if (r.rt === 'gable' || r.rt === 'hip') {
        const yg = r.Y - r.drop, hip = r.rt === 'hip';
        if (hip && v.cap < 999 && v.h <= v.fh) continue;
        if (one) ; else if (R.gut === 1 && !(hip && v.lift)) {
          const sides = hip ? [0, 1, 2, 3] : r.ax ? [0, 2] : [1, 3];
          for (const sd of sides) { if (blind(sd)) continue;
            const a = this.cell(v, sd, -r.o - (hip ? 1 : 0), r.o + 1), e = this.cell(v, sd, len(sd) - 1 + r.o + (hip ? 1 : 0), r.o + 1); run(v, a, e, yg, D.gut);
            pipes(sd, yg - 1, r.o + 1); }
        } else if (R.gut === 3 && hip && v.y0 <= 3) {   // rain chains under the corners of the eaves: a link every other cell
          for (const [x, z] of [[r.ex0, r.ez0], [r.ex1, r.ez0], [r.ex0, r.ez1], [r.ex1, r.ez1]]) { if (this.hit(P, x, z, 0, yg, v)) continue; const mk = mask(x, z); if (mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT) continue; for (let y = yg - 1; y >= 1; y -= 2) box(x, y, z, x, y, z, D.gut); }
        }
        if (!hip) {
          const acr = r.ax ? r.lz : r.lx, c0 = (r.ax ? r.ez0 : r.ex0) + ((acr + 2 * r.o - 1) >> 1), c1 = (r.ax ? r.ez0 : r.ex0) + ((acr + 2 * r.o) >> 1), yt = yg + r.ridge + 1;
          if (R.ridge && !v.ge && r.ridge >= 3) { for (const c of c0 === c1 ? [c0] : [c0, c1]) { if (r.ax) run(v, [r.ex0, c], [r.ex1, c], yt, v.rid); else run(v, [c, r.ez0], [c, r.ez1], yt, v.rid); } }
          // roof windows: two cells wide, three rows up the slope, in the slope away from the street first
          if (R.sky && !v.dm && r.k >= .45 && r.k <= 1.3 && acr >= 16 && h(1) < R.sky) {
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
        if (one) ; else if (R.gut === 2) {   // canales: a spout every 3.2 m of a wall that is not a party wall
          for (let sd = 0; sd < 4; sd++) { if (blind(sd)) continue; const n = len(sd); for (let u = 6 + (h(10 + sd) * 6 | 0); u < n - 4; u += 16) { const a = this.cell(v, sd, u, 1), e = this.cell(v, sd, u, 2); if (this.hit(P, e[0], e[1], Y - 1, Y, v)) continue; box(a[0], Y - 1, a[1], e[0], Y - 1, e[1], D.wood); } }
        } else if (R.flat && v.acc !== 3 && v.h <= 6 * v.fh && !blind(back)) pipes(back, Y - 1, 1);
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
  // the balconies of building b of a settlement (since BALC_GW): the places are the bays the grammar of the facade gives a balcony
  // (Arch.balc: one of its own, or a part of a continuous one), the law (Detail.balcony) makes each a small or a large one. A room is
  // behind a door where the plan of the inside (Dwell.lay) has a room of that storey there, off its stairs. A deck never hangs over a
  // carriageway, a car park or a tram line, never round a tree, never into another mass or within a deck's depth of one.
  // → the decks as [x0, y0, z0, x1, y1, z1] (the rain keeps out of them); the record b.bal { small, large } (heights over the ground of the plan)
  balcs(P, s, b, R, D, box) {
    const fin = b.bal = { small: 0, large: [] }, decks = [], S = P.S, m = P.m, B = BALC;
    const ins = (r, x, z) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
    const inDeck = (x, y, z) => { for (const q of decks) if (x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5] && y >= q[1] && y <= q[4]) return true; return false; };
    const bx = (x0, y0, z0, x1, y1, z1, id) => { box(x0, y0, z0, x1, y1, z1, id); if (id) decks.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1)]); };
    // the plans of the insides that may hold a storey of this building: its own, or the one of the building under it (flats over shops)
    let lays = null; const lay = () => { if (lays) return lays; lays = []; if (typeof Dwell === 'undefined') return lays;
      for (const o of P.bld) if (o === b || (o.x0 <= b.x1 && o.x1 >= b.x0 && o.z0 <= b.z1 && o.z1 >= b.z0)) { const d = Dwell.lay(P, o); if (d) lays.push(d); } return lays; };
    // the boards of the shops near (47_venue.js): no deck is hung into one
    let sg = null; const signs = () => { if (sg) return sg; sg = []; if (typeof Venue === 'undefined') return sg;
      for (const o of P.bld) if (o.shop && o.x0 - 12 <= b.x1 && o.x1 + 12 >= b.x0 && o.z0 - 12 <= b.z1 && o.z1 + 12 >= b.z0) { const q = Venue.signBox(o.shop); if (q) sg.push(q); } return sg; };
    const bucket = (x, z) => P.grid.get((Math.max(0, z - P.bz) >> 5) * 1024 + (Math.max(0, x - P.bx) >> 5));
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
      const site = { box: bx,
        air: (x, y, z, e) => y < top && st.air(x, y, z) && !inDeck(x, y, z) && !signs().some(q => x >= q[0] - 1 && x <= q[3] + 1 && z >= q[2] - 1 && z <= q[5] + 1 && y >= q[1] - 1 && y <= q[4] + 1) && !this.hit(P, x + e.nx * (B.deep + 1), z + e.nz * (B.deep + 1), y, y, v),
        over: (x, z, e) => { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return false; const lx = x - P.ox, lz = z - P.oz, mk = lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; if (mk < 0 || mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT) return false;
          const g = bucket(x, z); if (g) { for (const t of g.t) if (Math.abs(Math.floor(t.x) - x) <= 1 && Math.abs(Math.floor(t.z) - z) <= 1) return false; for (const q of g.x) if (x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5] && q[4] >= e.y - 1) return false; } return true; },
        room: (e, a, y) => { const c1 = e.C(a, -1), c2 = e.C(a, -3);
          for (const d of lay()) { const rm = d.rooms.find(q => q.y === y); if (!rm) continue; const sr = d.st ? d.st.rect(d.st.u0 - d.st.ft, d.st.wr - 2, d.st.uE + (d.st.ins ? 2 : 0), d.st.e + (d.st.ins ? 2 : 0)) : null;
            for (const q of rm.rs) { const ps = q.L ? q.L.map(p => d.rect(...p)) : [q.r]; if (ps.some(p => ins(p, c1[0], c1[1]) && ins(p, c2[0], c2[1])) && !(sr && (ins(sr, c1[0], c1[1]) || ins(sr, c2[0], c2[1])))) return 1; } }
          return 0; } };
      const o = this.balcony({ site, faces, R, seed: v.seed, I: { deck: v.bs || v.w2, rail: F.bk === 4 ? v.w2 : D.gut, glass: v.gl, wall: F.bc === 2 ? v.ac : v.wl } });
      fin.small += o.small; for (const q of o.large) { q.sd = faces[q.n].sd; fin.large.push(q); }
    }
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
        let D = B.deep;
        for (; D >= B.min; D--) { let ok = true; for (let a = a0; a <= a1 && ok; a++) for (let d = 1; d <= D && ok; d++) { const c = e.C(a, d); if (!site.over(c[0], c[1], e)) ok = false; for (let y = e.y - 1; y < e.y + dh && ok; y++) if (!site.air(c[0], y, c[1], e)) ok = false; } if (ok) break; }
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
  // a pipe down its back wall or spouts through its walls. o.R is the row of DETAIL_ST; o.whole: chains are whole (CHAIN_GH). Returns the counts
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
  // does another mass of the plan than `self` hold cell (x, y, z) with what Detail.hit leaves out: its roof as high as its ridge, the
  // overhang of that roof (taken whole, from the eaves to the ridge, all round) and what stands out of its walls (Arch.out)
  near(P, x, y, z, self) {
    const g = P.grid.get((Math.max(0, z - P.bz) >> 5) * 1024 + (Math.max(0, x - P.bx) >> 5)); if (!g) return false;
    for (const b of g.b) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      for (const w of b.vols) { if (w === self || w.lo) continue; const F = w.F, o = w.o | 0, dp = F ? F.dp | 0 : 0, e = o > dp ? o : dp;
        if (x < w.x0 - e || x > w.x1 + e || z < w.z0 - e || z > w.z1 + e || y < w.y0) continue;
        const r = this.roof(w), ox = x < w.x0 ? w.x0 - x : x > w.x1 ? x - w.x1 : 0, oz = z < w.z0 ? w.z0 - z : z > w.z1 ? z - w.z1 : 0, d = ox > oz ? ox : oz;
        if (d <= o && y >= r.Y - r.drop - 1 && y <= r.Y + r.ridge + 2) return true;
        if (d && dp && y < r.Y && !(ox && oz) && d <= dp) { const sd = oz ? (z < w.z0 ? 0 : 2) : x > w.x1 ? 1 : 3; if ((w.ap == null ? 15 : w.ap) >> sd & 1 && Arch.out(w, F, sd, sd & 1 ? z - w.z0 : x - w.x0, sd & 1 ? r.lz : r.lx, y - w.y0, d)) return true; } } }
    return false;
  },
  // the eaves of volume v of building b (plan P) and its answers to the law: the wall is the pure function Settle.vol draws it by
  // (Arch.wall / Settle.wallId), what stands out of it Arch.out, another mass Detail.hit, the roof under an upper mass Detail.under
  site(P, b, v, R, box) {
    const r = this.roof(v), F = v.F, dp = F ? F.dp | 0 : 0, ap = v.ap == null ? 15 : v.ap, S = P.S, pal = P.L.pal, eaves = [], len = sd => sd & 1 ? r.lz : r.lx, blind = sd => v.pw >> sd & 1;
    const hip = r.rt === 'hip', flat = r.rt === 'flat', yg = r.Y - r.drop, back = ((v.door >= 0 ? v.door : 0) + 2) & 3;
    if (flat ? v.par > 0 : (r.rt === 'gable' || hip) && !(hip && v.cap < 999 && v.h <= v.fh)) for (let sd = 0; sd < 4; sd++) {
      if (blind(sd) || (!flat && !hip && (sd & 1 ? r.ax : !r.ax))) continue; const n = len(sd), x = hip ? 1 : 0;
      eaves.push(flat ? { C: (a, d) => this.cell(v, sd, a, d), w0: 0, w1: n - 1, y: r.Y, top: r.Y - 1, ov: 0, flat: 1, side: 1, back: sd === back && v.acc !== 3 && v.h <= 6 * v.fh, sd }
        : { C: (a, d) => this.cell(v, sd, a, d), a0: -r.o - x, a1: n - 1 + r.o + x, c0: -r.o, c1: n - 1 + r.o, w0: 0, w1: n - 1, y: yg, ov: r.o, up: hip && !!v.lift, corner: hip && v.y0 <= 3 && !(sd & 1), sd });
    }
    const mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : P.m[lz * S + lx]; };
    return { eaves, box,
      air: (x, y, z) => { if (this.hit(P, x, z, y, y, v) || this.near(P, x, y, z, v)) return false; if (!dp) return true;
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
