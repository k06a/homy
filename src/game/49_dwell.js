// ---------- inside the buildings of towns: stairs between the floors, rooms and their furniture ----------
// A building of a settlement plan (34_settle.js, 36_arch.js) is a set of volumes with floor slabs and nothing inside. Here it gets
// a stairwell that climbs through every storey, partitions that cut each storey into rooms, and the furniture of each room by what
// the room is for: a living room, a kitchen, bedrooms and a bathroom in a house; flats on the floors of a block; desks over an office.
//   lay(P, b)   — the plan of the inside: a pure function of the building, computed once (b.dw) and never stored
//   draw(…)     — the stairs, the holes in the slabs, the railings and the partitions, written into a column (Settle.draw hook)
//   tick(…)     — the furniture: real catalog items, placed by the same room code as the player's house (furnKit, 45_furnish.js),
//                 only in buildings near the player and only on the storeys that can be seen; taken away again far from them
// The furniture is put into the world as ordinary instances (one can sit on it, take it, blow it up), marked `tmp`: they are not saved
// and not sent over the network (every device makes the same ones), and what the player has taken away is remembered (w.dg).
const DW = { R: 150, OUT: 230, SW: 4 };   // R — furnished within this distance (cells); OUT — taken away beyond it; SW — width of a flight
const DW_ROOMS = {
  // what the rooms of a storey are for, in the order along the front; the room with the stairs is a hall / a corridor
  one: [['living'], ['living', 'bed'], ['kitchen', 'living', 'bed'], ['kitchen', 'living', 'bed', 'bath'], ['kitchen', 'living', 'bed', 'bath', 'bed']],
  ground: ['living', 'kitchen', 'dining', 'office', 'play'],
  upper: ['bed', 'bath', 'bed', 'office', 'bed', 'play'],
  tall: ['kl', 'bb', 'bed', 'office', 'bed', 'play'],   // a narrow house of one room a storey: kitchen with the living room below, bedrooms with a bath above
  flat: ['living', 'kitchen', 'bed', 'bath', 'bed', 'living', 'kitchen', 'bed', 'bath'],
};
// DW2_GW: the inside to the scale of the person (Anton, 2026-12-02, a village house: "на лестницу вверх можно выпасть не с той стороны, стена
// получилась напротив двери, спальня слишком маленькая"): the open side of the second flight and its landing get a closed string with a
// railing, the edge of the stairwell on the top storey a railing too; no partition and no stairs within DW_FREE cells straight in
// through the front door; rooms wide enough for what they are for (DW_FIT: a bed with a way round it), a room too small for its bed is
// planned for a single bed or becomes a study (tools/dwell.test.mjs)
const DW2_GW = 39;
const DW_FREE = 8;   // 1.6 m free straight in through the front door
const DW_MIN = 17;   // partitions at least this far apart: a room 16 cells (3.2 m) wide
const DW_FIT = { bed: [16, 17], bed1: [10, 14], bb: [16, 27], bb1: [10, 24] };   // the clear room a bed wants (short, long side): a double bed 1.8 x 2.2 m, a single one 1.0 x 2.0 m, with a bath beside it in bb
const dwFits = (r, m) => { const a = r[2] - r[0] + 1, c = r[3] - r[1] + 1; return Math.min(a, c) >= m[0] && Math.max(a, c) >= m[1]; };
const dwFit = (t, r) => t === 'bed' ? (dwFits(r, DW_FIT.bed) ? 'bed' : dwFits(r, DW_FIT.bed1) ? 'bed1' : 'office')
  : t === 'bb' ? (dwFits(r, DW_FIT.bb) ? 'bb' : dwFits(r, DW_FIT.bb1) ? 'bb1' : dwFits(r, DW_FIT.bed) ? 'bed' : dwFits(r, DW_FIT.bed1) ? 'bed1' : 'bath') : t;
// DW3_GW: the inside graded by the plan critic (42_plan.js Grade.dwell; Anton, 2026-12-02: "Сделай планировщик зданий реально умным").
// The critic found the root of most of what was wrong in small houses: the room with the stairs ended at the stairs' front, the floor
// beside them was lost, and the program of a storey did not ask what fits. Now the room with the stairs is the L round them (q.L), a
// house whose day room cannot hold a kitchen and a living room gets a kitchen-diner (and its living room upstairs where there is a
// storey for it), a bedroom is planned in whichever part of the L holds its bed, and among the stairs that reach the most storeys
// (mirrored, further in) the one whose plan the critic grades best is built
const DW3_GW = 44;
const DW_LMIN = 6;   // the part beside the stairs joins the room when it is this wide (1.2 m)
// DW4_GW: the floor beside the foot of the stairs belongs to the day room even where it is narrow: the way onto the first flight is floor
// of that room (one crosses it like any aisle), so a strip of 0.8 m beside it with the 0.6 m way is 1.4 m of the room, not a lost pocket;
// the one room of a small flat (a studio, a cottage room) goes round its stairs too (a kitchen run along the strip, as tiny houses do)
const DW4_GW = 59;
const DW_DAY = { kd: 1, cot: 1, studio: 1, living: 1, kl: 1, kitchen: 1, dining: 1 };
// the rooms of a narrow house of one room a storey with a kitchen-diner below (DW3_GW), four storeys or more: the living room above it
// (three: a bedroom with its bath, a bedroom)
const DW_TALL3 = ['kd', 'living', 'bb', 'bed', 'office', 'bed'];
// the type a room is planned as, where it has several rectangles (the parts of an L): the first one in the order whose bed fits in one of them
const dwFitL = (t, rs) => {
  const ord = t === 'bed' ? ['bed', 'bed1'] : t === 'bb' ? ['bb', 'bb1', 'bed', 'bed1'] : null; if (!ord) return t;
  for (const o of ord) if (rs.some(r => dwFits(r, DW_FIT[o]))) return o;
  return t === 'bed' ? 'office' : 'bath';
};
const DW_UMB = ['#e8564a', '#2f6f8f', '#3f7a4a', '#f2f0e8', '#c99a2e', '#6a4a8a'];   // canopy colours of café parasols
const Dwell = {
  u: new Map(),     // café → { P, sh, gy, q: [parasols] | null }
  m: new Map(),     // building → { P, b, gy, lv: Map(storey → [instances]) }
  busy: 0,          // set while Dwell itself takes its furniture away (that is not the player taking it)
  // ---- the plan ----
  lay(P, b) {
    if (b.dw !== undefined) return b.dw;
    b.dw = null; const sh = b.shop, T = sh && VENUES[sh.kind];
    if (b.lmk || (T && T.civ)) return null;
    const ok = v => (!P.ent || (!v.lo && !v.nd)) && v.slab && v.gl !== 0 && v.fh >= 11 && v.h >= v.fh && v.rt !== 'dome' && v.x1 - v.x0 >= 8 && v.z1 - v.z0 >= 8;
    const vs = b.vols.filter(ok);
    let base = null; for (const v of vs) if (v.door >= 0 && (!base || v.y0 < base.y0)) base = v;
    if (!base) return null;
    // gw 20: the storeys above may belong to another building of the plan (the flats over a row of shops, the shaft of a tower over its
    // podium, the terraces of a stack): the stairs climb into them too
    const up = P.ent ? vs.concat(...P.bld.filter(o => o !== b && o.x0 <= base.x1 && o.x1 >= base.x0 && o.z0 <= base.z1 && o.z1 >= base.z0).map(o => o.vols.filter(v => ok(v) && v.y0 > base.y0))) : vs;
    const dir = base.door, fh = base.fh, hz = !(dir & 1), len = hz ? base.x1 - base.x0 + 1 : base.z1 - base.z0 + 1, dep = hz ? base.z1 - base.z0 + 1 : base.x1 - base.x0 + 1;
    const gw = (P.L && P.L.opt || 0).gw | 0, a = 1, bb = len - 2, e = dep - 2, mid = len >> 1, sd = base.seed | 0, N2 = gw >= DW2_GW, N3 = gw >= DW3_GW, N4 = gw >= DW4_GW, dwh = (base.dw | 0) + 1, cands = [];
    // DW2_GW: the u of the front door in a frame (mirrored or not) and whether stairs leave its way in free
    const dmid = mr => mr ? len - 1 - mid : mid, near = (mr, u0, u1) => { const m = dmid(mr); return m + dwh >= u0 && m - dwh <= u1; };
    // local frame of the base: u along the front, w into the building (as in Venue.inner); mirrored when the stairs are on the left
    // (by the seed; gw 20: or on the side where they reach more storeys)
    const frame = mr => {
      const pt = (u, w) => { if (mr) u = len - 1 - u; return dir === 0 ? [base.x0 + u, base.z0 + w] : dir === 1 ? [base.x1 - w, base.z0 + u] : dir === 2 ? [base.x0 + u, base.z1 - w] : [base.x0 + w, base.z0 + u]; };
      return { mr, pt, rect: (u0, w0, u1, w1) => { const p = pt(u0, w0), q = pt(u1, w1); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; } };
    };
    const inside = (v, r) => r[0] > v.x0 && r[1] > v.z0 && r[2] < v.x1 && r[3] < v.z1;
    // the stairs: two flights with a landing at the side wall, the first one along the back wall. A tower that steps back as it rises
    // gets them further in (ins cells from the back and the side), where they reach the most storeys
    const h1 = (fh - 2) >> 1, SW = e >= 2 * DW.SW + 3 + 8 ? DW.SW : 3, chain = blk => {
      const lv = [];
      for (const v of up) if (v.fh === fh && inside(v, blk)) for (let f = 0; f * fh < v.h; f++) { const y = v.y0 + f * fh; if (y >= base.y0 && !lv.some(q => q.y === y)) lv.push({ y, v }); }
      lv.sort((p, q) => p.y - q.y); let n = 0; while (n < lv.length && lv[n].y === base.y0 + n * fh) n++; lv.length = n; return lv;
    };
    const m0 = hash2(sd, 7, 31) < .5;
    let fr = frame(m0), st = null, lv = chain(fr.rect(a, 1, bb, e));
    for (const mr of P.ent ? [m0, !m0] : [m0]) {
      const f = frame(mr);
      for (let ins = 0; ins <= 12; ins += 2) {
        const u0 = bb - ins - h1 - 3, uE = bb - ins, eb = e - ins, wr = eb - 2 * SW - 2; if (u0 - 3 < a || wr < 6) break;
        const l2 = chain(f.rect(u0 - 3, wr - 1, uE + (ins ? 1 : 0), eb + (ins ? 1 : 0)));
        const ok = !N2 || wr >= DW_FREE || !near(mr, u0, uE + (ins ? 1 : 0));   // DW2_GW: the string of the second flight (wr + 1) not right in front of the door
        if (N3 && ok && l2.length >= 2) cands.push({ st: { h1, L: fh - 1 - h1, SW, u0, uE, wr, e: eb, ins, n: l2.length, lv: l2 }, fr: f });
        if (ok && (!st || l2.length > st.n)) { st = { h1, L: fh - 1 - h1, SW, u0, uE, wr, e: eb, ins, n: l2.length, lv: l2 }; fr = f; }
      }
    }
    if (P.ent && !(st && st.n >= 2) && chain(fr.rect(a, 1, bb, e)).length >= 2) {
      // gw 20: a house too narrow for the stairs along its back wall gets them along a side wall: the same two flights in a frame turned
      // a quarter (u runs into the house, w across it towards the side wall), flights 2 or 3 cells wide, a way past them at least 2 wide
      const e2 = len - 2, bb2 = dep - 2, S2 = e2 - 2 * 3 - 2 >= 3 ? 3 : 2, u0 = bb2 - h1 - 3, wr = e2 - 2 * S2 - 2;
      if (u0 - 3 >= a + 4 && wr >= 3) for (const mr of [m0, !m0]) {
        const f = frame(mr), pr = (u, w) => f.pt(len - 1 - w, u), r2 = { pt: pr, rect: (u0, w0, u1, w1) => { const p = pr(u0, w0), q = pr(u1, w1); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; } };
        const l2 = chain(r2.rect(u0 - 3, wr - 1, bb2, e2));
        if (N2 && u0 <= DW_FREE && near(mr, 1, len - wr)) continue;   // DW2_GW: the top of the second flight not right in front of the door
        if (N3 && l2.length >= 2) cands.push({ st: { h1, L: fh - 1 - h1, SW: S2, u0, uE: bb2, wr, e: e2, ins: 0, n: l2.length, lv: l2, pt: pr, rect: r2.rect, side: 1 }, fr: f });
        if (l2.length >= 2 && (!st || l2.length > st.n)) { st = { h1, L: fh - 1 - h1, SW: S2, u0, uE: bb2, wr, e: e2, ins: 0, n: l2.length, lv: l2, pt: pr, rect: r2.rect, side: 1 }; fr = f; }
      }
    }
    const V = { sh, dir, fh, len, dep, a, bb, e, mid, sd, N2, N3, N4, dwh, dmid };
    if (st && st.n >= 2) lv = st.lv; else { st = null; fr = frame(m0); }
    // DW3_GW: of the stairs that reach the most storeys, the plan the critic grades best (ties: the first, as before)
    if (N3 && cands.length) {
      // (a plan with more beds first: fewer rooms would only give the critic less to find)
      const top = Math.max(...cands.map(c => c.st.n)), beds = d => { let n = 0; for (const r of d.rooms) for (const q of r.rs) if (DW_FIT[q.t]) n++; return n; };
      let best, bc = Infinity;
      for (const c of cands) if (c.st.n === top) { const d = this.finish(P, b, base, c.st, c.fr, c.st.lv.slice(), V), k = d ? Grade.dwell(d).g.cost - 1000 * beds(d) : Infinity; if (!best || k < bc) { best = d; bc = k; } }
      return b.dw = best;
    }
    return b.dw = this.finish(P, b, base, st, fr, lv, V);
  },
  // the rest of the plan once its stairs are chosen (st, in the frame fr) → the plan d, or null; V — what lay measured of the building
  finish(P, b, base, st, fr, lv, V) {
    const { sh, dir, fh, len, dep, a, bb, e, mid, sd, N2, N3, N4, dwh, dmid } = V;
    const { pt, rect, mr } = fr;
    if (st && !st.pt) { st.pt = pt; st.rect = rect; }
    if (P.ent && !st) lv.length = Math.min(lv.length, 1);   // gw 20: no stairs fit, nobody lives upstairs
    const n = lv.length; if (st) { delete st.lv; delete st.n; }
    if (!n) return null;
    if (sh && n < 3 && !P.ent) st = null;   // a shop with one flat above it: no stairs (before gw 20)
    const s0 = sh ? 1 : 0; if (s0 >= n) return null;   // a shop keeps its ground floor (47_venue.js); the stairs start from the first floor of the flats
    const sb = st && P.ent ? 0 : s0;   // gw 20: the stairs start on the ground floor, behind a shop in a hall of their own (hall)
    // the rooms of each storey: cut along the front by partitions with a doorway near the front wall; the stairwell stays in the last room
    const tot = bb - a + 1, nr = tot < 26 ? 1 : Math.max(2, Math.round(tot / 21)), cuts = [];
    if (!N2) for (let i = 1; i < nr; i++) { let c = a + Math.round(i * tot / nr); if (st && c >= st.u0 - 4) c = st.u0 - 4; if (c - (cuts.length ? cuts[cuts.length - 1] : a - 1) >= 9 && bb - c >= 9) cuts.push(c); }
    else {
      // DW2_GW: rooms DW_MIN apart at least, the stairs in the last one (a partition 4 cells before their foot at most), no partition
      // across the way in through the front door (dwh + 3 cells round its middle); as many rooms as fit, spread evenly
      const dm = dmid(fr.mr), hi = st ? st.u0 - 4 : bb, bad = c => Math.abs(c - dm) <= dwh + 3;
      for (let k = Math.max(1, Math.min(Math.round(tot / 21), Math.floor((tot + 1) / DW_MIN))); k > 1 && !cuts.length; k--) {
        const cs = []; let prev = a - 1;
        for (let j = 1; j < k; j++) {
          let c = Math.max(prev + DW_MIN, Math.min(hi, a + Math.round(j * tot / k)));
          if (bad(c)) c = c <= dm ? (dm - dwh - 4 >= prev + DW_MIN ? dm - dwh - 4 : dm + dwh + 4) : dm + dwh + 4;
          if (c > hi || bb - c < DW_MIN - 1) break; cs.push(prev = c);
        }
        if (cs.length === k - 1) cuts.push(...cs);
      }
    }
    // (DW3_GW: a narrow building of one room a storey is one family's tall house, not flats of a room each: only a wide one is flats)
    const office = sh && sh.kind === 'office', big = tot * e > 900 || n >= 4 && !(N3 && !cuts.length && !sh), rooms = [];
    // DW3_GW: the room with the stairs is the L round them: the part in front of them and the part beside them, when that one is
    // DW_LMIN wide (frame cells inside the walls: [u0, w0, u1, w1]); not for stairs further in (their room goes round them on two sides)
    const parts = (ua, ub, day) => {
      if (st.ins) return null;
      const f = st.side ? [ua, 1, ub, st.u0 - 5] : [ua, 1, ub, st.wr - 1], s = st.side ? [len - st.wr + 1, st.u0 - 4, ub, e] : [ua, st.wr, st.u0 - 4, e];
      return s[2] - s[0] + 1 + (N4 && day && !st.side ? 3 : 0) >= DW_LMIN && s[2] >= s[0] && s[3] - s[1] + 1 >= DW_LMIN ? [f, s] : null;
    };
    // DW3_GW: a narrow house of one room a storey has a kitchen with a living room on its first storey only where both fit
    // (23 m² less a fifth, the widest part 2.9 m across: the critic's size); else a kitchen-diner, the living room a storey up
    let kd = false;
    if (N3 && st && !(big || sh) && n - s0 > 1 && !cuts.length) {
      const ps = parts(a, bb, 1) || [st.side ? [a, 1, bb, st.u0 - 5] : [a, 1, bb, st.wr - 1]];
      let A = 0, S = 0; for (const q of ps) { const x = q[2] - q[0] + 1, y = q[3] - q[1] + 1; A += x * y * .04; S = Math.max(S, Math.min(x, y)); }
      kd = A < .8 * (Grade.NEED.living.a + Grade.NEED.kitchen.a) || S < Math.ceil(Grade.NEED.living.s * .85);
    }
    for (let i = s0; i < n; i++) {
      const k = cuts.length + 1, tall = !kd ? DW_ROOMS.tall : n - s0 > 3 ? DW_TALL3 : ['kd', 'bb', 'bed'];   // (bedrooms before a living room up the stairs)
      const seq = office && i ? null : big || sh ? DW_ROOMS.flat : n - s0 === 1 ? DW_ROOMS.one[Math.min(k, 5) - 1] : k === 1 ? [tall[Math.min(i - s0, 5)]] : i === s0 ? DW_ROOMS.ground : DW_ROOMS.upper, rs = [];
      for (let j = 0; j < k; j++) {
        const ua = j ? cuts[j - 1] + 1 : a, ub = j < cuts.length ? cuts[j] - 1 : bb, stair = st && j === k - 1, t = seq ? (stair && k > 1 ? (i === s0 ? 'hall' : 'corr') : seq[j % seq.length]) : 'work';
        if (N3 && k === 1 && t === 'living' && n - s0 === 1 || N3 && k === 1 && t === 'living' && (big || sh)) {   // DW3_GW: a storey of one room to live in
          const r = stair && st.side ? rect(ua, 1, ub, st.u0 - 5) : rect(ua, 1, ub, stair ? st.wr - 1 : e), Lq = N4 && stair ? parts(ua, ub, 1) : null;
          // a studio (a living room with a double bed) where both fit, else a cottage room: a kitchen with its table and a single bed
          // (DW4_GW: the L round the stairs counted, the room is planned round them)
          let A = 0, S = 0; for (const q of Lq || [[0, 0, r[2] - r[0], r[3] - r[1]]]) { const x = q[2] - q[0] + 1, y = q[3] - q[1] + 1; A += x * y * .04; S = Math.max(S, Math.min(x, y)); }
          const ty = A >= .8 * (Grade.NEED.living.a + Grade.NEED.bed.a) && S >= Math.ceil(Grade.NEED.living.s * .85) ? 'studio' : 'cot';
          rs.push(Lq ? { t: ty, r: rect(ua, 1, ub, e), L: Lq } : { t: ty, r }); continue;
        }
        const Lp = stair && N3 ? parts(ua, ub, DW_DAY[t]) : null;
        if (Lp) { rs.push({ t: dwFitL(t, Lp.map(q => rect(...q))), r: rect(ua, 1, ub, e), L: Lp }); continue; }   // DW3_GW: the L round the stairs
        const r = stair && st.side ? rect(ua, 1, ub, st.u0 - 5) : rect(ua, 1, ub, stair ? st.wr - 1 : e);   // side stairs: the room in front of them
        rs.push({ t: N2 ? dwFit(t, r) : t, r });   // DW2_GW: a bedroom only where its bed fits with a way round it
      }
      rooms.push({ i, y: lv[i].y, rs });
    }
    const L = P.L, I = P.I, ids = Dwell.pal(L);
    return { bm: P.ug && st && !base.y0 && fh >= 13 && Under.own(P, base.x0, base.z0, base.x1, base.z1) ? 1 : 0, base, dir, fh, len, dep, e, mid, mr, pt, rect, st, n, s0, cuts, rooms, sd, tread: s0 || hash2(sd, 3, 5) < .5 ? I.floor : ids.stone, rail: I.dark, part: ids.wall, door: pt(mid, 0), sb, n2: N2, n3: N3 };
  },
  // gw 20: the fittings of a shop stay out of the stair hall behind it (and out of the way to its doorway); Venue.inner hook
  clip(P, sh, inn) {
    const b = P.bld.find(o => o.shop === sh), d = b && this.lay(P, b), st = d && d.st; if (!st || d.sb >= d.s0) return inn;
    const r = st.rect(st.u0 - 8, st.wr - 2, st.uE + (st.ins ? 3 : 1), st.e + (st.ins ? 3 : 1)), y1 = d.base.y0 + d.fh;
    inn.x = inn.x.filter(q => q[3] < r[0] || q[0] > r[2] || q[5] < r[1] || q[2] > r[3] || q[1] >= y1);
    for (const k in inn.spots) inn.spots[k] = inn.spots[k].filter(q => q.x < r[0] || q.x > r[2] + 1 || q.z < r[1] || q.z > r[3] + 1);
    return inn;
  },
  pal(L) { return L._dw || (L._dw = { wall: L.bid(MAT.plain, '#ece6da'), stone: L.bid(MAT.stone, '#b8b2a6') }); },
  // ---- the blocks: Settle.draw hook, after the volumes of the building ----
  draw(P, b, gy, X0, Z0, X1, Z1, put) {
    const d = this.lay(P, b); if (!d) return;
    const { pt, st, fh, e } = d, yb = gy + d.base.y0;
    // a box in local cells (u, w) and storey heights (y relative to the floor of storey i)
    let fp = pt;   // the frame of what is drawn: the building's, then the stairs' (turned for stairs along a side wall)
    const F = (i, u0, y0, w0, u1, y1, w1, id) => {
      const p = fp(u0, w0), q = fp(u1, w1), xa = Math.max(X0, Math.min(p[0], q[0])), xb = Math.min(X1, Math.max(p[0], q[0])), za = Math.max(Z0, Math.min(p[1], q[1])), zb = Math.min(Z1, Math.max(p[1], q[1]));
      if (xa > xb || za > zb) return; const Y = yb + i * fh;
      for (let z = za; z <= zb; z++) for (let x = xa; x <= xb; x++) for (let y = y0; y <= y1; y++) put(x, Y + y, z, id);
    };
    const r = d.rect(1, 1, d.len - 2, e); if (r[2] < X0 || r[0] > X1 || r[3] < Z0 || r[1] > Z1) return;
    const sb = d.sb == null ? d.s0 : d.sb, lo = d.bm ? -1 : sb;   // bm: the stairs start in the basement (35_under.js, worlds since GENV.gw UG_GW)
    for (let i = lo; i < d.n; i++) {
      // partitions: a wall across the storey with a doorway 5 cells wide (2.2 m high) one cell from the front wall
      fp = pt; if (i >= d.s0) for (const c of d.cuts) { F(i, c, 0, 1, c, fh - 2, e, d.part); F(i, c, 0, 2, c, 10, 6, 0); }
      if (!st) continue;
      fp = st.pt || pt;
      const { h1, L, SW, u0, uE, wr, ins } = st, se = st.e, wa = se - SW + 1, wv = se - SW, wb = se - 2 * SW;
      if (i < d.s0 && i >= 0) {
        // gw 20: the stair hall behind a shop: walls round the foot of the stairs, a doorway from the shop towards the first flight
        const ue = uE + (ins ? 2 : 0), we = se + (ins ? 2 : 0);
        const ul = Math.max(1, u0 - 5); F(i, ul, 0, wr - 2, ue, fh - 2, wr - 2, d.part); if (u0 - 5 >= 1) F(i, ul, 0, wr - 2, ul, fh - 2, we, d.part);
        if (ins) { F(i, ue, 0, wr - 2, ue, fh - 2, we, d.part); F(i, ul, 0, we, ue, fh - 2, we, d.part); }
        if (u0 - 5 >= 3) F(i, u0 - 5, 0, Math.max(wr - 1, se - 3), u0 - 5, 10, se, 0); else F(i, u0 - 4, 0, wr - 2, u0 - 1, 10, wr - 2, 0);   // in the side wall, or in the front one when the stairs come close to the end wall
      }
      if (i > lo) {
        // the hole in this floor over the stairs below, and a railing around it (on the open sides of a stairwell inside a tower too)
        // (DW2_GW: the floor reaches the string of the second flight, wb - 1, and the railing stands on it; on the top storey a railing
        // across the end of the hole over the foot of the first flight too)
        const wh = d.n2 ? wb - 1 : wr;
        F(i, u0, -1, wh + 1, uE, -1, wv - 1, 0); F(i, u0, -1, wv + 1, uE, -1, se, 0); F(i, u0 + h1, -1, wv, uE, -1, wv, 0);
        const rl = (u, w) => F(i, u, (u + w) % 2 ? 3 : 0, w, u, 3, w, d.rail);
        for (let u = u0; u <= uE; u++) { rl(u, wh); if (ins) rl(u, se + 1); }
        if (ins) for (let w = wh; w <= se + 1; w++) rl(uE + 1, w);
        if (d.n2 && i === d.n - 1) for (let w = wv; w <= se + (ins ? 1 : 0); w++) rl(u0 - 1, w);
        if (i === d.n - 1) F(i, u0, 0, wv, u0 + h1 - 1, 3, wv, d.part);   // on the top storey the wall between the flights ends as a parapet
      }
      if (i < d.n - 1) {
        // up: the first flight along the back wall, the landing at the side wall, the second flight back, a wall between them
        for (let j = 1; j <= h1; j++) F(i, u0 + j - 1, Math.max(0, j - 2), wa, u0 + j - 1, j - 1, se, d.tread);
        F(i, u0 + h1, L - 2, wb, uE, L - 1, se, d.tread);
        for (let m = 1; m <= h1; m++) F(i, u0 + h1 - m, L + m - 2, wb, u0 + h1 - m, L + m - 1, wv - 1, d.tread);
        F(i, u0, 0, wv, u0 + h1 - 1, fh - 1, wv, d.part);
        // DW2_GW: the open side of the landing and the second flight: a closed string up to the treads and a railing 0.8 m over them
        if (d.n2) for (let u = u0; u <= uE; u++) {
          const t = u >= u0 + h1 ? L - 1 : L + (u0 + h1 - u) - 1, r = Math.min(t + 4, fh - 2);
          F(i, u, 0, wb - 1, u, t, wb - 1, d.part); if (r > t) F(i, u, (u & 1) ? r : t + 1, wb - 1, u, r, wb - 1, d.rail);
        }
        if (d.n2 && ins) {   // stairs further in (a tower): the outer side of the first flight and of the landing too
          const sr = (u, w, t) => { const r = Math.min(t + 4, fh - 2); F(i, u, 0, w, u, t, w, d.part); if (r > t) F(i, u, ((u + w) & 1) ? r : t + 1, w, u, r, w, d.rail); };
          for (let u = u0; u <= uE; u++) sr(u, se + 1, u >= u0 + h1 ? L - 1 : u - u0);
          for (let w = wb - 1; w <= se + 1; w++) sr(uE + 1, w, L - 1);
        }
      }
    }
  },
  // ---- the furniture ----
  // a café terrace: its parasols are items (they fold and open), put up near the player like the furniture
  terr(P, sh, gy) { if (!IN_WORKER && !this.u.has(sh)) this.u.set(sh, { P, sh, gy, q: null, d: 1e9 }); },
  seen(P, b, gy) { if (!IN_WORKER && !this.m.has(b) && this.lay(P, b)) this.m.set(b, { P, b, gy, lv: new Map(), d: 1e9 }); },
  // the storeys worth furnishing: the lower ones (seen through the windows from the street) and the ones around the player
  want(e, py) {
    const d = e.b.dw, out = new Set(); for (let i = d.s0; i < d.n && i < d.s0 + 3; i++) out.add(i);
    const k = Math.floor((py - e.gy - d.base.y0) / d.fh); for (let i = k - 1; i <= k + 1; i++) if (i >= d.s0 && i < d.n) out.add(i);
    return out;
  },
  key(d, i, k) { const p = d.door; return p[0] + ',' + p[1] + ',' + i + ',' + k; },
  // furnish storey i of the building: plan every room into a stand-in world first, then put the instances into the land at once
  furnish(w, e, i) {
    const d = e.b.dw, gy = e.gy, R = RNG((d.sd ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0), TH = THEMES[(d.sd >>> 3) % THEMES.length], occ = new Set(), out = [];
    const K = (x, y, z) => ((x + 1048576) * 2097152 + (z + 1048576)) * 512 + y;
    let accent = TH.a;
    const W = {
      get: (x, y, z) => w.get(x, y, z), transp: w.transp, insts: out,
      canPlace(it, x, y, z, r, ign, h) {
        let ok = true; const walk = it.meta.walk;
        maskCells(it, r, (a, b, c) => { if (!ok) return; const X = x + a, Y = y + b, Z = z + c, id = w.get(X, Y, Z); if (id && w.transp[id] !== 2) ok = false; else if (!walk && (occ.has(K(X, Y, Z)) || w.occAt(X, Y, Z))) ok = false; }, h);
        return ok;
      },
    };
    const add = (it, x, y, z, r, vo, h) => {
      if (!it || !W.canPlace(it, x, y, z, r, 0, h)) return null;
      const q = makeInst(it, x, y, z, r, themeSlots(it, TH, accent), vo, h); q.inside = true;
      if (!it.meta.walk) maskCells(it, r, (a, b, c) => occ.add(K(x + a, y + b, z + c)), h);
      out.push(q); return q;
    };
    const keep = (u0, w0, u1, w1, Y) => { const r = d.rect(u0, w0, u1, w1); for (let z = r[1]; z <= r[3]; z++) for (let x = r[0]; x <= r[2]; x++) { occ.add(K(x, Y, z)); occ.add(K(x, Y + 1, z)); } };
    const Y = gy + d.base.y0 + i * d.fh, st = d.st;
    // the ways stay free: the front door, the doorways of the partitions, the stairwell with the way onto it
    if (i === 0) { if (d.n2) { const m = d.mr ? d.len - 1 - d.mid : d.mid, h = (d.base.dw | 0) + 2; keep(m - h, 1, m + h, DW_FREE, Y); } else keep(d.mid - 4, 1, d.mid + 4, 7, Y); }   // DW2_GW: the way in through the door, DW_FREE deep
    for (const c of d.cuts) keep(c - 4, 1, c + 4, 8, Y);
    if (st) { const kr = (u0, w0, u1, w1) => { const r = st.rect(u0, w0, u1, w1); for (let z = r[1]; z <= r[3]; z++) for (let x = r[0]; x <= r[2]; x++) { occ.add(K(x, Y, z)); occ.add(K(x, Y + 1, z)); } };
      kr(st.u0 - 3, st.wr - 2, st.uE + (st.ins ? 2 : 0), st.e + (st.ins ? 2 : 0)); if (st.side) kr(1, 1, st.u0, st.wr - 1); }   // side stairs: the way past them to the foot too
    const kit = furnKit(W, R, id => Lib.get(id), add, { seed: d.sd + i, TH, acc: c => { accent = c; } });
    const rm0 = d.rooms.find(q => q.i === i); if (!rm0) return [];
    for (const q of rm0.rs) {
      const rm = { t: q.t, y: Y, X0: q.r[0], Z0: q.r[1], X1: q.r[2], Z1: q.r[3], up: d.fh - 15 };
      if (rm.X1 - rm.X0 < 5 || rm.Z1 - rm.Z0 < 5) continue;
      accent = TH.a;
      // DW3_GW: a bedroom in the L round the stairs: the bed in the part that holds it, the bath of a bb in the other one
      const ps = q.L && DW_FIT[q.t] ? q.L.map(p => d.rect(...p)) : null, one = q.t === 'bed1' || q.t === 'bb1', bi = ps ? ps.findIndex(r => dwFits(r, DW_FIT[one ? 'bed1' : 'bed'])) : -1;
      if (bi >= 0) {
        const at = r => Object.assign({}, rm, { X0: r[0], Z0: r[1], X1: r[2], Z1: r[3] });
        if (q.t === 'bb' || q.t === 'bb1') kit.room(Object.assign(at(ps[1 - bi]), { t: 'bath' }));
        kit.room(Object.assign(at(ps[bi]), { t: 'bed', bed: one ? 1 : 0 }));
      }
      else if (q.t === 'work') this.work(kit, rm, R);
      else if (q.t === 'living' && rm0.rs.length === 1 && !d.n3 || q.t === 'studio') { kit.room(Object.assign({}, rm, { t: 'bed' })); kit.room(Object.assign({}, rm, { t: 'living' })); }   // a studio
      else if (q.t === 'cot') { kit.room(Object.assign({}, rm, { t: 'bed', bed: 1 })); kit.room(Object.assign({}, rm, { t: 'kitchen' })); }   // DW3_GW: a cottage room
      else if (q.t === 'kd') kit.room(Object.assign({}, rm, { t: 'kitchen' }));   // DW3_GW: a kitchen-diner (the kitchen with its table)
      else if (q.t === 'kl' || q.t === 'bb' || q.t === 'bb1') for (const t of q.t === 'kl' ? ['kitchen', 'living'] : ['bath', 'bed']) kit.room(Object.assign({}, rm, { t }, t === 'bed' && d.n2 ? { bed: q.t === 'bb' ? 0 : 1 } : null));   // two rooms in one
      else if (q.t === 'bed1') kit.room(Object.assign({}, rm, { t: 'bed', bed: 1 }));   // DW2_GW: a room for a single bed
      else if (q.t === 'bed' && d.n2) kit.room(Object.assign({}, rm, { bed: 0 }));   // DW2_GW: a double bed in every room planned for one
      else kit.room(rm, q.t === 'kitchen' && R() < .3);
    }
    // lamps start switched off (a tap on one turns it on): a town full of lit lamps would only cost light computations
    for (const q of out) if (Use.lamp(q)) { q.on = q.use = 1; instColors(q); }
    return out;
  },
  // an open office: rows of desks with chairs and computers, shelves and plants along the walls
  work(K, rm, R) {
    const sx = rm.X1 - rm.X0 + 1, sz = rm.Z1 - rm.Z0 + 1, al = sx >= sz;
    for (let a = 4; a + 6 <= (al ? sx : sz) - 2; a += 11) for (let b = 4; b + 6 <= (al ? sz : sx) - 2; b += 12) {
      const cx = (al ? rm.X0 + a : rm.X0 + b) + 3, cz = (al ? rm.Z0 + b : rm.Z0 + a) + 3, dk = K.mid(rm, 'desk', al ? 0 : 1, cx, cz);
      if (dk) { K.inFront(dk, R() < .5 ? 'office_chair' : 'chair_exec', 0, 'to') || K.inFront(dk, 'office_chair', 0, 'to'); K.onTop(dk, 'computer', .3); if (R() < .4) K.onTop(dk, 'desk_lamp', .9); }
    }
    K.wallAny(rm, 'bookshelf', 'corner'); K.wallAny(rm, 'bookcase_low', 'center'); K.wallAny(rm, 'plant', 'corner', 0, K.rank(rm, K.sunny)); K.wallAny(rm, 'plant', 'corner');
    K.wallAny(rm, 'printer', 'center'); K.wallAny(rm, 'wall_clock', 'center', 7); K.lamp(rm, 'ceiling_lamp');
  },
  // put the instances of storey i into the land, or take them away (keep: they stay where the player is)
  put(w, e, i, list) {
    const dg = w.dg, kd = e.b.dw; Net.mute++;
    try { list.forEach((q, k) => { q.tmp = this.key(kd, i, k); if (!(dg && dg.has(q.tmp))) w.addInst(q); }); } finally { Net.mute--; }
    e.lv.set(i, list);
  },
  drop(w, e, i) {
    const list = e.lv.get(i); if (!list) return; e.lv.delete(i);
    this.busy++; Net.mute++; try { for (const q of list) { if (Sit.on && Sit.on.inst === q) continue; w.removeInst(q); } } finally { Net.mute--; this.busy--; }
  },
  // every frame: furnish one storey of the nearest building that needs it (ms of work at most), drop what is far behind
  tick(w, p, ms) {
    if (!w.inf) return; const t0 = now();
    if ((this.t = (this.t || 0) + 1) % 8 === 0) this.terrTick(w, p);
    if (this.t % 8 === 0) for (const [b, e] of this.m) {
      if (e.P.L !== w) { this.m.delete(b); continue; }
      const r = b; e.d = Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.z0 - p.z, 0, p.z - r.z1));
      if (e.d > DW.OUT) { for (const i of [...e.lv.keys()]) this.drop(w, e, i); if (e.d > DW.OUT + 300) this.m.delete(b); continue; }
      const want = this.want(e, p.y); for (const i of [...e.lv.keys()]) if (!want.has(i) && Math.abs(i - Math.floor((p.y - e.gy - b.dw.base.y0) / b.dw.fh)) > 2) this.drop(w, e, i);
    }
    for (let n = 0; n < 4 && now() - t0 < ms; n++) {
      let best = null, bi = -1, bd = DW.R;
      for (const e of this.m.values()) if (e.d < bd && e.P.L === w) { for (const i of this.want(e, p.y)) if (!e.lv.has(i)) { best = e; bi = i; bd = e.d; break; } }
      if (!best) return;
      let list; try { list = this.furnish(w, best, bi); } catch (err) { console.error('dwell', err); list = []; }
      this.put(w, best, bi, list);
    }
  },
  // the parasols of the terraces near the player: open while it rains on them (Wx: only when the weather is on), folded round the pole otherwise
  terrTick(w, p) {
    for (const [sh, e] of this.u) {
      if (e.P.L !== w) { this.u.delete(sh); continue; }
      const inn = sh.inn, d = Math.hypot(inn.door[0] - p.x, inn.door[1] - p.z);
      if (d > DW.OUT) { if (e.q) { this.busy++; Net.mute++; try { for (const q of e.q) w.removeInst(q); } finally { Net.mute--; this.busy--; } e.q = null; } if (d > DW.OUT + 300) this.u.delete(sh); continue; }
      if (!e.q && d < DW.R) {
        const it = Lib.get('parasol'); if (!it) continue; e.q = []; Net.mute++;
        try {
          inn.umb.forEach((c, k) => {
            const sl = defSlots(it); sl[0][0] = DW_UMB[(sh.v.seed >>> 2) % DW_UMB.length];
            const q = makeInst(it, Math.floor(c[0]) - 4, e.gy + sh.v.y0, Math.floor(c[1]) - 4, 0, sl); q.on = q.use = 1; instColors(q);
            q.tmp = 'u' + this.key({ door: inn.door.map(Math.floor) }, 0, k); e.q.push(q); if (!(w.dg && w.dg.has(q.tmp))) w.addInst(q);
          });
        } finally { Net.mute--; }
      }
      if (e.q) for (const q of e.q) { const on = Wx.at(q.x + 4.5, q.z + 4.5, 1) > .12 ? 0 : 1; if ((q.on || 0) !== on) Use.set(q, on); }
    }
  },
  // the player took a piece of town furniture (or it was blown up): it does not come back
  took(w, q) { if (q.tmp && !this.busy) (w.dg || (w.dg = new Set())).add(q.tmp); },
  back(w, q) { if (q.tmp && w.dg && !this.busy) w.dg.delete(q.tmp); },
  reset() { this.m.clear(); this.u.clear(); },
  // for tests: how much is furnished
  stat() { let b = 0, lv = 0, items = 0; for (const e of this.m.values()) if (e.lv.size) { b++; lv += e.lv.size; for (const l of e.lv.values()) items += l.length; } return { seen: this.m.size, buildings: b, storeys: lv, items }; },
};
