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
  euro: { gut: 1, flat: 1, ridge: 1, sky: .3, ru: .1, can: .4, lamp: .5 },
  medit: { gut: 1, flat: 1, ridge: 1, sky: 0, ru: .16, can: .3, lamp: .5 },
  nordic: { gut: 1, flat: 1, ridge: 0, sky: .35, ru: .08, can: .5, lamp: .6 },
  asian: { gut: 3, flat: 1, ridge: 1, sky: 0, ru: .1, can: .25, lamp: .5 },
  adobe: { gut: 2, flat: 0, ridge: 0, sky: 0, ru: .05, can: .15, lamp: .35 },
  modern: { gut: 1, flat: 1, ridge: 0, sky: .3, ru: .22, can: .5, lamp: .4 },
  brick: { gut: 1, flat: 1, ridge: 1, sky: .25, ru: .2, can: .35, lamp: .5 },
  rustic: { gut: 1, flat: 1, ridge: 1, sky: .1, ru: .05, can: .4, lamp: .4 },
  tropic: { gut: 0, flat: 0, ridge: 1, sky: 0, ru: .08, can: .3, lamp: .4 },
};
// the row of DETAIL_ST a house tradition (the `cul` of a house type, 40_house.js HTYPES) builds by
const DETAIL_CUL = { west: 'euro', castle: 'adobe', alpine: 'nordic', nordic: 'nordic', slavic: 'nordic', medit: 'medit', arab: 'adobe', adobe: 'adobe', japan: 'asian', china: 'asian', tropic: 'tropic', modern: 'modern' };
const HFIN_GH = 10, HFIN_GW = 103;   // houses on lots of their own since this GENV.gh; the neighbours along the home street in worlds since this GENV.gw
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
    const box = (x0, y0, z0, x1, y1, z1, id) => { out.push(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id); };
    const mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
    // a course one cell thick from a to e at height y, left out where another mass stands in it (a taller wing, the house next door)
    const run = (v, a, e, y, id) => { const dx = Math.sign(e[0] - a[0]), dz = Math.sign(e[1] - a[1]), n = Math.abs(e[0] - a[0]) + Math.abs(e[1] - a[1]); let f = -1;
      for (let i = 0; i <= n + 1; i++) { const x = a[0] + dx * i, z = a[1] + dz * i, free = i <= n && !this.hit(P, x, z, y, y, v); if (free && f < 0) f = i; else if (!free && f >= 0) { box(a[0] + dx * f, y, a[1] + dz * f, a[0] + dx * (i - 1), y, a[1] + dz * (i - 1), id); f = -1; } } };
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
      if (r.rt === 'gable' || r.rt === 'hip') {
        const yg = r.Y - r.drop, hip = r.rt === 'hip';
        if (hip && v.cap < 999 && v.h <= v.fh) continue;
        if (R.gut === 1 && !(hip && v.lift)) {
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
        if (R.gut === 2) {   // canales: a spout every 3.2 m of a wall that is not a party wall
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
  // ---- the same finish for a house on a lot of its own (40_house.js buildHouse) ----
  // That house is blocks already, not volumes, so the rules read the blocks: o.eaves lists every eaves of the main block and of the
  // wings as { C(a, d) → [x, z] (a along the wall, d cells out of it: 0 the wall, 1 the pipe, ov + 1 the gutter), a0, a1 (the run of
  // the eaves), w0, w1 (the run of the wall under it), y (the level of the eaves), ov }, o.free(x, z, e) says a cell is not under
  // another roof of the house. A gutter lies where the cell is empty; its downpipe comes down a piece of wall that is whole from the
  // ground to the eaves (no window, door, shutter or porch in its way) and reaches the gutter by a swan neck under the soffit; a
  // run of eaves with no such wall has no pipe. Upturned eaves get rain chains at their corners, a parapet roof a pipe down its back
  // wall or spouts through its side walls, by the row of DETAIL_ST of the culture. Returns the counts (w.meta.fin)
  lot(o) {
    const { hg, hp, mat, GY, K, seed, I } = o, R = DETAIL_ST[DETAIL_CUL[K.cul] || 'euro'] || DETAIL_ST.euro, h = n => hash2(seed | 0, n, 917), fin = { gut: 0, pipes: [], chains: 0, spouts: 0 };
    // a pipe at cell a of eaves e from height top down to the ground: the column is empty, the wall behind it is whole
    const pipe = (e, a, top, d1) => {
      const c = e.C(a, 1), q = e.C(a, 0);
      for (let y = GY + 1; y <= top; y++) { if (hg(c[0], y, c[1])) return false; const m = hg(q[0], y, q[1]); if (y < top - 1 && (!m || mat(m) === MAT.glass)) return false; }
      for (let d = 2; d <= d1; d++) { const n = e.C(a, d); if (hg(n[0], top, n[1])) return false; }
      for (let y = hg(c[0], GY, c[1]) ? GY + 1 : GY; y <= top; y++) hp(c[0], y, c[1], I.pipe);
      for (let d = 2; d <= d1; d++) { const n = e.C(a, d); hp(n[0], top, n[1], I.pipe); }
      fin.pipes.push([c[0], c[1], top, q[0], q[1]]); return true;
    };
    // the first cell from one end of the wall run lo…hi where a pipe can stand (four cells are tried from each end)
    const drain = (e, lo, hi, top, d1, n) => { const A = h(n) < .5 ? [0, 1] : [1, 0]; for (const s of A) for (let i = 0; i < 4 && lo + i <= hi - i; i++) if (pipe(e, s ? hi - i : lo + i, top, d1)) return true; return false; };
    for (let n = 0; n < o.eaves.length; n++) {
      const e = o.eaves[n];
      if (e.flat) {   // a parapet roof
        if (R.gut === 2 || K.par === 'batt' || K.par === 'merlon') { if (!e.side) continue;   // spouts through the side walls, 3.2 m apart
          for (let a = e.w0 + 5 + (h(40 + n) * 6 | 0); a < e.w1 - 4; a += 16) { const c = e.C(a, 1), c2 = e.C(a, 2), q = e.C(a, 0); if (!o.free(c2[0], c2[1], e) || hg(c[0], e.y - 1, c[1]) || hg(c2[0], e.y - 1, c2[1]) || hg(c[0], e.y - 2, c[1]) || !hg(q[0], e.y - 1, q[1])) continue; hp(c[0], e.y - 1, c[1], I.spout); hp(c2[0], e.y - 1, c2[1], I.spout); fin.spouts++; }
        } else if (R.flat && e.back && !fin.pipes.length) drain(e, e.w0 + 1, e.w1 - 1, e.y, 1, 60 + n);
        continue;
      }
      if (K.up || R.gut === 3) { if (!e.corner) continue;   // rain chains under the corners of the eaves: a link every other cell
        for (const a of [e.c0, e.c1]) { const c = e.C(a, e.ov); if (!o.free(c[0], c[1], e)) continue; let y = e.y; while (y < e.y + 8 && !hg(c[0], y, c[1])) y++; if (y >= e.y + 8) continue; let k = 0; for (y -= 1; y > GY; y -= 2) { if (hg(c[0], y, c[1])) break; hp(c[0], y, c[1], I.gut); k++; } if (k) fin.chains++; }
        continue;
      }
      if (R.gut !== 1) continue;
      // the gutter in runs: where the cell is empty and under no other roof
      let f = null; const runs = [];
      for (let a = e.a0; a <= e.a1 + 1; a++) { const c = e.C(a, e.ov + 1), ok = a <= e.a1 && !hg(c[0], e.y, c[1]) && o.free(c[0], c[1], e); if (ok && f == null) f = a; else if (!ok && f != null) { if (a - f >= 8) runs.push([f, a - 1]); f = null; } }
      for (const [a, b] of runs) {
        for (let i = a; i <= b; i++) { const c = e.C(i, e.ov + 1); hp(c[0], e.y, c[1], I.gut); } fin.gut += b - a + 1;
        const lo = Math.max(a, e.w0), hi = Math.min(b, e.w1); if (hi - lo < 6) continue;
        const got = drain(e, lo, hi, e.y - 1, e.ov + 1, 20 + n * 3);
        if (got && hi - lo > DETAIL_PIPE) { const p = fin.pipes[fin.pipes.length - 1], c = e.C(lo, 1), nearLo = Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) < (hi - lo) / 2; for (let i = 0; i < 4; i++) if (pipe(e, nearLo ? hi - i : lo + i, e.y - 1, e.ov + 1)) break; }
      }
    }
    return fin;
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
