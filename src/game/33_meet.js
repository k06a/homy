// ---------- a meeting of two makers is settled by needs and forms ----------
// RULE (docs/ARCHITECTURE.md, World generator: "A meeting is settled by needs and forms"). Where the things of two makers of the
// world meet (the land and a town, a tree and a wall, a crown and a way) neither wins by the order of drawing or by a zone it keeps
// for itself, and neither is cut down to half. Each says what it needs there, as narrowly as its use is: who passes and how high, the
// light of a wall, firm ground, soil. Each has forms it can take, the richest first. The meeting takes the pair of forms that leaves
// every need of both whole and asks the least of the one that gives most (Meet.settle). A place where no pair does is counted
// (P.meet.unmet) and held by a test, never dropped without a word.
// After M. P. Follett, "Constructive Conflict" (1925): domination and compromise leave a want unmet; integration looks behind the
// demands for the needs and finds what serves both. The forms of a tree are those of the care of trees in towns: a crown lifted over
// a way (Settle.clear), a crown reduced to its room, a smaller plant in a small place. The pair is chosen as a lexicographic minimax
// over the ranks of the forms (the fair division of J. Rawls's difference principle, leximin), which needs no solver and no order.
//
//   Meet.on(T)                 the law holds in this world (MEET_GW)
//   Meet.settle(A, B, ok)      forms A and B, richest first, ok(a, b): do they leave every need whole → [i, j] or null. The pair
//                              with the least max(i, j), then the least i + j, then the least i: no side gives up a form the other
//                              could have spared it
//   Meet.need(v, vil)          what a cell of kind v of a plan needs: [h, d, c] — clear up to h cells over the ground for who passes
//                              (0: nobody), a trunk keeps d cells off, c = 1: the ground takes the cover and the trees of its land
//   Meet.forms()               the forms of a tree of the land on the ground of a place, richest first
//   Meet.fitH(sp, H, he, room) the tallest tree of the species, up to H, whose crown keeps within room cells
//   Meet.grow(L, P, s, VD)     steps of a plan (a generator: a step per tree asked, the plan is made in slices of a frame): the trees and the undergrowth the land has for the levelled ground of the
//                              place (Terr.small / Terr.under with town) join the plan wherever a form of theirs leaves every need
//                              of the place whole: P.trees (wild: 1), P.und, P.meet = { tree, shaped, moved, bush, unmet, under }
// The land's ground cover on that ground: Settle.keep marks the cells that take it (Land.gen, the wild loop).
const MEET_GW = 124;
// way: clear over a carriageway (KEEP of 31_terrain.js, what every way kept before the law) · walk: clear over a footway · dens: the most the lattice of trees keeps on the ground of a place (an open-grown tree here and there,
// a place is no closed wood) · apart: between two trunks · minH: the least tree · door: round a way out of a door and a low thing
const MEET = { way: 34, walk: 14, dens: .3, apart: 10, minH: 6, door: 3, step: [0, 2, 4, 6, 8, 12], bush: 3, patch: 12, lift: 30, over: 40, light: 10, cap: 120 };
// since MEET2_GW a meeting is a search over the joint variants of the two sides by their interests (Meet.seek, Meet.grow2); patch: how far
// a stem may stand from the point of its lattice cell and be on its own patch · lift: the most a crown is carried up · cap: variants weighed per meeting
const MEET2_GW = 125;
// since MEET3_GW the trees a place plants itself (its yards, parks, pockets of its paved ways) are proposals settled by the same search,
// before the land's own: no point refused for a house, a way or a door near it, a tree in a pit of a paved way
const MEET3_GW = 126;
// since MEET4_GW the pattern kin: where no variant of a tree leaves the place whole, a tree of another species of the same land is weighed
const MEET4_GW = 127;
// since MEET5_GW a tree of the open land and the way beside it meet by the same search (Meet.road): before it the way cut the crown off at
// its edge (Land.gen keeps the air of a way clear, _kp) and the tree stood there with half a crown
const MEET5_GW = 129;
// since MEET6_GW the houses of a place meet each other: a wall and what stands before it (Meet.walls), a lot and its neighbours along
// the street (Settle.plan, place1: joined or a yard apart, never a crack between two windows)
const MEET6_GW = 130, MEET_ROOM_GW = 152, MEET_ROOM = 8;
const Meet = {
  on(T) { return (T.gw | 0) >= MEET_GW; },
  settle(A, B, ok) {
    let best = null, bw = 1e9, bs = 1e9;
    for (let i = 0; i < A.length && i <= bw; i++) for (let j = 0; j < B.length; j++) {
      const w = i > j ? i : j, sm = i + j; if (w > bw || (w === bw && sm >= bs)) continue;
      if (ok(A[i], B[j])) { best = [i, j]; bw = w; bs = sm; }
    }
    return best;
  },
  // the forms a tree of the land has on the ground of a place: [{ x, z: a step aside, f: 0 whole, 1 its crown within its room, 2 a bush }]
  forms() {
    if (this._forms) return this._forms; const A = [], D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (let f = 0; f < 3; f++) for (const d of MEET.step) { if (f === 2 && d > MEET.bush) continue; for (const u of d ? D8 : [[0, 0]]) A.push({ x: u[0] * d, z: u[1] * d, f, H: 0 }); }
    return this._forms = A;
  },
  _forms: null, _tab: [null, null],
  tab(vil) {
    const k = vil ? 1 : 0; if (this._tab[k]) return this._tab[k];
    const N = new Array(32).fill(null), way = [MEET.way, ST_TRUNK + 1, 0], foot = [MEET.walk, 2, 0], soft = [0, 0, 1];
    N[0] = soft; N[SM.YARD] = soft; N[SM.PARK] = soft;
    N[SM.ROAD] = way; N[SM.LINE] = way; N[SM.LOT] = way; N[SM.PLAZA] = [MEET.way, 3, 0];
    N[SM.WALK] = foot; N[SM.PATH] = vil ? way : foot;
    N[SM.FIELD] = N[SM.FIELD2] = [0, 3, 0]; N[SM.WATER] = [0, 2, 0]; N[SM.BLD] = [0, 4, 0];
    for (let i = 0; i < 32; i++) if (!N[i]) N[i] = [MEET.way, 3, 0];   // a kind this table does not know keeps what every kind kept before the law
    return this._tab[k] = N;
  },
  need(v, vil) { return this.tab(vil)[v] || this.tab(vil)[31]; },
  fitH(sp, H, he, room) {
    if (Sp.reach(sp, H, he) <= room) return H;
    for (let h = H - 1; h >= MEET.minH; h--) if (Sp.reach(sp, h) <= room) return h;
    return 0;
  },
  *grow(L, P, s, VD) {
    const T = L.T, S = P.S, m = P.m, ox = P.ox, oz = P.oz, N = this.tab(s.kind === 0), BLD = SM.BLD, out = P.meet = { tree: 0, shaped: 0, moved: 0, bush: 0, unmet: 0, under: 0 };
    P.und = []; if (!VD || !T.smallAt) return;   // (a place made by hand with no land under it, tools/city.mjs: nothing to bring in)
    // the room of a cell: how far its nearest wall is (chamfer 5-7, in fifths of a cell)
    const D = new Uint16Array(S * S).fill(60000), lo = (a, b) => a < b ? a : b;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const i = z * S + x; if (m[i] === BLD) { D[i] = 0; continue; }
      let d = D[i]; if (x) d = lo(d, D[i - 1] + 5);
      if (z) { d = lo(d, D[i - S] + 5); if (x) d = lo(d, D[i - S - 1] + 7); if (x < S - 1) d = lo(d, D[i - S + 1] + 7); }
      D[i] = d;
    }
    for (let z = S - 1; z >= 0; z--) for (let x = S - 1; x >= 0; x--) {
      const i = z * S + x; let d = D[i]; if (!d) continue; if (x < S - 1) d = lo(d, D[i + 1] + 5);
      if (z < S - 1) { d = lo(d, D[i + S] + 5); if (x < S - 1) d = lo(d, D[i + S + 1] + 7); if (x) d = lo(d, D[i + S - 1] + 7); }
      D[i] = d;
    }
    // K: 1 where no trunk and no bush stands (the way out of a door, a low thing of the place, a trunk), 2 where no second trunk does
    const K = new Uint8Array(S * S);
    const mark = (x0, z0, x1, z1, v) => {
      for (let z = Math.max(0, z0 - oz); z <= Math.min(S - 1, z1 - oz); z++) for (let x = Math.max(0, x0 - ox); x <= Math.min(S - 1, x1 - ox); x++) if (K[z * S + x] !== 1) K[z * S + x] = v;
    };
    const trunk = (x, z) => { mark(x - MEET.apart, z - MEET.apart, x + MEET.apart, z + MEET.apart, 2); mark(x - 2, z - 2, x + 2, z + 2, 1); };
    for (const o of P.bld) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo) { const r = Settle.doorRect(v); mark(r[0] - MEET.door, r[1] - MEET.door, r[2] + MEET.door, r[3] + MEET.door, 1); }
    for (const b of P.boxes) if (b[1] <= 14) mark(b[0] - MEET.door, b[2] - MEET.door, b[3] + MEET.door, b[5] + MEET.door, 1);
    for (const t of P.trees) trunk(Math.round(t.x), Math.round(t.z));
    // may a stem stand in the cell (lx, lz) of the plan: on ground that takes it, off every neighbour by what that neighbour needs
    const stem = (lx, lz, r, two) => {
      if (lx < 5 || lz < 5 || lx >= S - 5 || lz >= S - 5) return false; const i = lz * S + lx; if (!N[m[i]][2] || K[i] === 1 || (two && K[i])) return false;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const d = N[m[i + dz * S + dx]][1]; if (d && dx * dx + dz * dz < (two ? d * d : 4)) return false; }
      return true;
    };
    const lev = (x, z) => { const d = Vill.d(VD, x, z); return d <= 0 ? 1 : 1 - sstep(0, VIL_SK, d); };
    const at0 = (x, z) => { const q0 = T.q, w0 = WL; T.q = 0; const h = Math.floor(T.at(x, z)); T.q = q0; WL = w0; return h; };   // (the land at full detail, the asker's scale given back: the plan is kept)
    {
      for (let gz = Math.floor(oz / 30); gz <= Math.floor((oz + S - 1) / 30); gz++) for (let gx = Math.floor(ox / 30); gx <= Math.floor((ox + S - 1) / 30); gx++) {
        const c = T.smallAt(gx, gz), lx = c[0] - ox, lz = c[1] - oz;
        if (lx < 5 || lz < 5 || lx >= S - 5 || lz >= S - 5 || !N[m[lz * S + lx]][2] || lev(c[0], c[1]) <= .5) continue;   // (ground that is built or paved is no meeting; ground left as the land is has the land's own tree)
        const t = T.small(gx, gz, 1); yield 'meet'; if (!t || !(t.sp || t.palm)) continue;   // (a step of the plan per tree asked: the land's answer is the cost)
        // the forms of the tree, richest first: as the land grows it, a few steps aside, then with its crown brought within its room,
        // and last a bush of the land in its place (a.f: 0, 1, 2)
        const he = t.sp && t.st ? Sp.he(t.sp, t.H, t.seed) : 0, R0 = t.sp ? Sp.reach(t.sp, t.H, he) : 9, A = this.forms();
        const r = this.settle(A, [0], a => {
          const x = lx + a.x, z = lz + a.z; if (a.f === 2) return stem(x, z, 2, 0);
          if (!stem(x, z, 4, 1)) return false;
          const room = D[z * S + x] / 5; if (!a.f) return R0 <= room;
          return !!t.sp && (a.H = this.fitH(t.sp, t.H, he, room)) >= Math.max(MEET.minH, SP[t.sp].H[0] >> 1);
        });
        if (!r) { out.unmet++; continue; }
        const a = A[r[0]], x = c[0] + a.x, z = c[1] + a.z, y = a.x || a.z ? at0(x, z) : t.y;
        if (a.f === 2) { P.und.push({ x, z, y, b: t.b, th: t.th || 0, seed: t.seed, v: hash2(gx, gz, T.s + 119), a: 0, R: 6, kind: 'bush' }); mark(x - 2, z - 2, x + 2, z + 2, 1); out.bush++; continue; }
        const o = Object.assign({}, t, { x, z, y, wild: 1, lot: 1 });
        if (a.x || a.z) out.moved++;
        if (a.f) { o.H = a.H; o.st = 0; out.shaped++; }
        o.rr = o.R = t.sp ? Math.ceil(Sp.reach(t.sp, o.H, o.st ? he : 0)) : 9;
        P.trees.push(o); trunk(x, z); out.tree++;
      }
      let nu = 0;
      // the undergrowth: bushes, ferns, tussocks and young trees of the land; a fallen trunk and a stump are of the untended wood
      for (let gz = Math.floor(oz / 10); gz <= Math.floor((oz + S - 1) / 10); gz++) for (let gx = Math.floor(ox / 10); gx <= Math.floor((ox + S - 1) / 10); gx++) {
        const c = T.underAt(gx, gz); if (!c) continue; const lx = c[0] - ox, lz = c[1] - oz;
        if (!stem(lx, lz, 2, 0) || Vill.d(VD, c[0], c[1]) > 0) continue;
        const p = T.under(gx, gz, 1); if (!(++nu & 15)) yield 'meet'; if (!p || p.kind === 'log' || p.kind === 'stump') continue;
        if (p.kind === 'sap' && (K[lz * S + lx] || p.R > D[lz * S + lx] / 5)) continue;
        P.und.push(p); out.under++; if (p.kind === 'sap') trunk(c[0], c[1]);
      }
    }
  },
  // ---------- interests and the search of the third variant (MEET2_GW) ----------
  two(T) { return (T.gw | 0) >= MEET2_GW; },
  three(T) { return (T.gw | 0) >= MEET3_GW; },
  four(T) { return (T.gw | 0) >= MEET4_GW; },
  five(T) { return (T.gw | 0) >= MEET5_GW; },
  six(T) { return (T.gw | 0) >= MEET6_GW; },
  // the light of the side wall of a lot at a (along its street; ux: the street runs along x), `dep` cells deep from c0, its air on the side sg:
  // the cells to the nearest building as a share of MEET.light; 1 when it is joined to the neighbour. all: the whole length of the wall is
  // looked along (since MEET_ROOM_GW: a corner of a neighbour shuts it as well; joined: by half its length), not three places of it
  air(P, all, ux, a, c0, dep, sg) {
    const { m, S } = P, BLD = SM.BLD, LT = MEET.light; let g = LT, on = 0, ns = 0;
    if (all) {
      for (let u = c0 + 1; u < c0 + dep; u += 2) { ns++; for (let d = 1; d <= LT; d++) { const x = ux ? a + sg * d : u, z = ux ? u : a + sg * d; if (x < 0 || z < 0 || x >= S || z >= S) break; if (m[z * S + x] === BLD) { if (d === 1) on++; if (d <= g) g = d - 1; break; } } }
      return on * 2 >= ns || g >= LT ? 1 : g / LT;
    }
    for (let f = 1; f < 4; f++) for (let d = 1; d <= g; d++) {
      const x = ux ? a + sg * d : c0 + (dep * f >> 2), z = ux ? c0 + (dep * f >> 2) : a + sg * d;
      if (x < 0 || z < 0 || x >= S || z >= S) break; if (m[z * S + x] === BLD) { g = d - 1; break; }
    }
    return g === 0 || g >= LT ? 1 : g / LT;
  },
  // The meeting of the walls has moved the lots before this one along the street, so the place looked at is no longer where the room is: since
  // MEET_ROOM_GW a lot that does not fit slides along its street to it, up to MEET_ROOM cells, before it is given up. → how far, or 0. Its front
  // is still the side with the most street, and with the nearest. (And what it finds has to leave the walls of its sides and its back whole,
  // Meet.air, Meet.lit: a house is not pressed into a crack.) fits, strip: the questions of SettlePlan's place1
  room(dir, x0, z0, sx, sz, fits, strip) {
    let k = 0; const ax = dir & 1 ? 0 : 1, az = dir & 1 ? 1 : 0;
    for (let d = 2; d <= MEET_ROOM && !k; d += 2) k = fits(x0 + ax * d, z0 + az * d) ? d : fits(x0 - ax * d, z0 - az * d) ? -d : 0;
    if (!k) return 0; x0 += ax * k; z0 += az * k;
    const st = (q, b) => strip(q, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, b), v = st(dir, 34); let b = 1; while (b < 34 && !st(dir, b)) b++;
    for (let q = 0; q < 4; q++) if (q !== dir && (st(q, 34) > v || b > 1 && st(q, b - 1))) return 0;
    return k;
  },
  // the light of the back wall of a lot that faces dir, bk the first line of cells behind it: no building nearer than MEET.light behind the cells a .. a + l
  lit(P, dir, ux, bk, a, l) {
    const { m, S } = P, sg = dir === 0 || dir === 3 ? 1 : -1;
    for (let u = a; u < a + l; u += 3) for (let d = 0; d < MEET.light; d++) { const x = ux ? u : bk + sg * d, z = ux ? bk + sg * d : u; if (x >= 0 && z >= 0 && x < S && z < S && m[z * S + x] === SM.BLD) return false; }
    return true;
  },
  // The walls of the buildings of a place and what stands before them, by interests (the plan's step 'meet' since MEET6_GW). Before
  // it a wall was decided by its own house alone: the end of a row was blind whether a neighbour stood there or not, and a house
  // kept its windows against a wall that came later. A wall with windows wants light (MEET.light cells of air before it); two
  // houses want each other's warmth where they touch. The patterns: party (two buildings that touch share the wall: blind on both
  // sides, the windows are on the sides that have air), open (a blind wall with air before it has its windows). A wall with a
  // neighbour nearer than the light it wants is short: an open meeting, counted (the lot's search in Settle.plan makes them few).
  // P.meet.walls: { wall, whole, party, opened, short, ex }
  walls(P) {
    const S = P.S, ox = P.ox, oz = P.oz, n = S * S, ID = new Uint16Array(n), TOP = new Int16Array(n), LT = MEET.light, FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0];
    const O = (P.meet || (P.meet = {})).walls = { wall: 0, whole: 0, party: 0, opened: 0, short: 0, ex: [] };   // (ex: a few of the walls that changed, [pattern, x, z, side])
    P.bld.forEach((o, bi) => { for (const v of o.vols) { const top = (v.y0 | 0) + v.h; for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) for (let x = Math.max(0, v.x0 - ox); x <= Math.min(S - 1, v.x1 - ox); x++) { const i = z * S + x; if (top > TOP[i]) { TOP[i] = top; ID[i] = bi + 1; } } } });
    P.bld.forEach((o, bi) => {
      if (o.out) return;
      for (const v of o.vols) {
        if (!v.gl || v.lo || v.gt || v.F && v.F.pr || v.h < 9) continue; const y = (v.y0 | 0) + 3;
        for (let sd = 0; sd < 4; sd++) {
          const hz = !(sd & 1), a0 = hz ? v.x0 : v.z0, a1 = hz ? v.x1 : v.z1; if (a1 - a0 < 5 || sd === v.door) continue;
          let ns = 0, own = 0, oth = 0, clear = 0;
          for (let u = a0 + 1; u < a1; u += 2) {
            ns++; let hit = 0;
            for (let d = 1; d <= LT && !hit; d++) {
              const x = (hz ? u : sd === 1 ? v.x1 : v.x0) + FX[sd] * d - ox, z = (hz ? sd === 2 ? v.z1 : v.z0 : u) + FZ[sd] * d - oz; if (x < 0 || z < 0 || x >= S || z >= S) break;
              const i = z * S + x; if (ID[i] && TOP[i] > y) { hit = 1; if (d === 1) { if (ID[i] === bi + 1) own++; else oth++; } }
            }
            if (!hit) clear++;
          }
          if (own * 2 >= ns) continue;   // (a unit of its own building: the type's own business)
          const bit = 1 << sd, blind = v.pw & bit; O.wall++;
          if (oth * 2 >= ns) { if (!blind) { v.pw |= bit; O.party++; if (O.ex.length < 6) O.ex.push(['party', (v.x0 + v.x1) >> 1, (v.z0 + v.z1) >> 1, sd]); } O.whole++; }
          else if (clear === ns) { if (blind) { v.pw &= ~bit; O.opened++; if (O.ex.length < 6) O.ex.push(['open', (v.x0 + v.x1) >> 1, (v.z0 + v.z1) >> 1, sd]); } O.whole++; }
          else O.short++;
        }
      }
    });
  },
  // The land's tree and the way its crown would hang over (a road, a footpath, a railway), by interests (Terr.small since MEET5_GW).
  // The way: head (the air over it clear as high as those who go along it need: Roads.over) and its verge (a trunk off it: Terr.takes).
  // The tree: soil (anywhere on its own patch of the lattice the land takes a tree) and its crown. The patterns: aside (the stem moves on
  // its patch, off the way), lift (the crown is carried over the way on a clear stem: an avenue, the closed roof of a wood over its
  // road), slim (a younger tree: a truce), kin (another species of the same land, the widest that stands whole first).
  // → the tree as it stands (t itself where no way is under its crown, or where no variant leaves the way whole: there the way keeps
  // its air and the crown is cut, an open meeting the test counts)
  road(T, t) {
    const sp0 = t.sp, r0 = sp0 ? Sp.cr(t) + 1 : 8; if (Roads.over(T, t.x, t.z, r0) < 0) return t;
    const M = MEET, G = 30, gx = Math.floor(t.x / G) * G, gz = Math.floor(t.z / G) * G, STEP = [8, 4, 2, 1];
    const weigh = t => {
      const sp = t.sp, Sx = sp ? SP[sp] : null, form = Sx ? Sx.f : '', C0 = sp && t.st ? t.he || Sp.he(sp, t.H, t.seed) : t.H, up0 = t.H - C0;
      const can = Sx && form !== 'g' && !Sx.dead, upMax = can ? Math.max(up0, Math.min(M.over, LSY - 28 - t.y - C0)) : up0, shMax = sp ? Math.max(0, C0 - Math.max(M.minH, Sx.H[0] >> 1)) : 0;
      const crOf = C => !sp ? 7 : Sx.dead ? 2 : Sp.crown(sp, C);
      const Y = new Map(), yAt = v => { if (!v[0] && !v[1]) return t.y; const k = v[0] * 64 + v[1]; let y = Y.get(k); if (y === undefined) Y.set(k, y = T.takes(t.x + v[0], t.z + v[1], sp ? Sp.reach(sp, t.H, t.st ? C0 : 0) : 9, t.st)); return y; };
      const I = [
        v => yAt(v) < 0 ? 0 : 1,
        v => v[3] ? 1 - v[3] / C0 : 1,
        v => {
          const y = yAt(v); if (y < 0) return 0; const C = C0 - v[3], r = crOf(C) + 1, lv = Roads.over(T, t.x + v[0], t.z + v[1], r); if (lv < 0) return 1;
          return Math.max(Roads.gap / r, 1 - (lv - (y + v[2] + (sp ? this.base(sp, C) : C * .7))) / KEEP);
        },
      ];
      const MV = [{ p: 'aside', i: 0, d: STEP, lo: gx + 3 - t.x, hi: gx + G - 4 - t.x }, { p: 'aside', i: 1, d: STEP, lo: gz + 3 - t.z, hi: gz + G - 4 - t.z },
        { p: 'lift', i: 2, d: STEP, lo: up0, hi: upMax }, { p: 'slim', i: 3, d: STEP, lo: 0, hi: shMax }];
      const r = this.seek([0, 0, up0, 0], I, MV, M.cap), v = r.v; let ok = r.s[0] >= 1 && r.s[2] >= 1;
      const x = t.x + v[0], z = t.z + v[1], y = ok ? yAt(v) : t.y, C = C0 - v[3];
      if (ok && v[2] > up0) { const air = Air.ceil(T, x, z, Math.ceil(crOf(C))); if (y + C + v[2] > air) { v[2] = Math.max(up0, Math.floor(air - y - C)); ok = I[2](v) >= 1; } }   // (a lifted crown stays under the air the planes need)
      return { t, r, v, x, z, y, ok, C, up0 };
    };
    let q = weigh(t);
    if (!q.ok && sp0 && !t.st && SP_BIOME[t.b]) {
      const A = []; for (const k of SP_BIOME[t.b].t) if (k !== sp0 && SP[k] && SP[k].f !== 'g' && !A.some(o => o.sp === k)) A.push(Object.assign({}, t, { sp: k, H: clamp(t.H, SP[k].H[0], SP[k].H[1]), palm: 0 }));
      A.sort((a, b) => Sp.reach(b.sp, b.H) - Sp.reach(a.sp, a.H) || (a.sp < b.sp ? -1 : 1));
      for (const k of A) { const q2 = weigh(k); if (q2.ok && q2.r.whole) { q = q2; k.kd = 1; break; } }
    }
    if (!q.ok) return t;
    const v = q.v, o = Object.assign({}, q.t, { x: q.x, z: q.z, y: q.y, H: q.C + v[2] });
    if (o.sp) { if (v[2] > 0) { o.st = 1; if (v[2] !== q.up0 || v[3] || o.he) o.he = q.C; } else if (o.st) delete o.st; o.R = Math.ceil(Sp.reach(o.sp, o.H, v[2] ? q.C : 0)); }
    o.rd = (v[0] || v[1] ? 1 : 0) | (v[2] > q.up0 ? 2 : 0) | (v[3] ? 4 : 0) | (o.kd ? 8 : 0);   // (how the meeting was settled: aside 1, lift 2, slim 4, kin 8)
    return T.millYard && T.millYard(o) ? t : o;
  },
  // leximin: the better of two outcomes is the one whose least satisfied interest is better off, then the next least (> 0: a is)
  cmp(a, b) {
    const x = a.slice().sort((p, q) => p - q), y = b.slice().sort((p, q) => p - q);
    for (let i = 0; i < x.length; i++) { const d = x[i] - y[i]; if (d > 1e-9 || d < -1e-9) return d; }
    return 0;
  },
  // the search: from the variant each side would have alone, the moves of the patterns are tried by steps, coarse to fine (a compass
  // search); a step is taken when it leaves the interests better off by leximin, and the search ends when every interest is whole.
  // I: [v → 0..1], M: [{ p: pattern, i: variable, d: steps coarse to fine, lo, hi }] → { v, s: satisfactions, whole, n: variants weighed }
  seek(v0, I, M, cap) {
    const n = I.length, ev = v => { const s = new Array(n); for (let i = 0; i < n; i++) { const x = I[i](v); s[i] = x < 0 ? 0 : x > 1 ? 1 : x; } return s; };
    const whole = s => { for (let i = 0; i < n; i++) if (s[i] < 1) return false; return true; };
    let v = v0.slice(), s = ev(v), k = 1, L = 0; for (const m of M) if (m.d.length > L) L = m.d.length;
    for (let lv = 0; lv < L && !whole(s) && k < cap;) {
      let bv = null, bs = s;
      for (const m of M) {
        const d = m.d[lv]; if (!d) continue;
        for (let sg = 1; sg >= -1 && k < cap; sg -= 2) {
          const x = Math.min(m.hi, Math.max(m.lo, v[m.i] + sg * d)); if (x === v[m.i]) continue;
          const c = v.slice(); c[m.i] = x; const cs = ev(c); k++; if (this.cmp(cs, bs) > 0) { bv = c; bs = cs; }
        }
      }
      if (bv) { v = bv; s = bs; } else lv++;   // (no step of this size helps: the finer one)
    }
    return { v, s, whole: whole(s), n: k };
  },
  // how far every cell of a plan is from the nearest cell that is(i) (chamfer 5-7, in fifths of a cell; 0 on such a cell)
  field(S, is) { return runG(this.fieldG(S, is)); },
  // (in steps of the plan: two passes over every cell of a city are 10 ms each)
  *fieldG(S, is) {
    const D = new Uint16Array(S * S).fill(60000), lo = (a, b) => a < b ? a : b;
    for (let z = 0; z < S; z++) { if ((z & 255) === 255) yield 'meet'; for (let x = 0; x < S; x++) {
      const i = z * S + x; if (is(i)) { D[i] = 0; continue; }
      let d = D[i]; if (x) d = lo(d, D[i - 1] + 5);
      if (z) { d = lo(d, D[i - S] + 5); if (x) d = lo(d, D[i - S - 1] + 7); if (x < S - 1) d = lo(d, D[i - S + 1] + 7); }
      D[i] = d;
    } }
    for (let z = S - 1; z >= 0; z--) { if ((z & 255) === 255) yield 'meet'; for (let x = S - 1; x >= 0; x--) {
      const i = z * S + x; let d = D[i]; if (!d) continue; if (x < S - 1) d = lo(d, D[i + 1] + 5);
      if (z < S - 1) { d = lo(d, D[i + S] + 5); if (x < S - 1) d = lo(d, D[i + S + 1] + 7); if (x) d = lo(d, D[i + S - 1] + 7); }
      D[i] = d;
    } }
    return D;
  },
  // the height at which the crown of a species begins on a tree whose crown is made by the height C (the clear stem under it)
  base(sp, C) { const g = SP[sp].g, f = SP[sp].f; return f === 'b' ? C * Math.min(g[0], g[1] - g[3]) : f === 'c' ? C * g[0] : f === 'r' ? C * (1 - g[1] * Math.max(0, g[4] - .8 * g[3])) : 0; },   // (a rosette: its stem less the bow of the lowest frond)
  // The land's tree and the place it would stand in, by interests (the plan's step since MEET2_GW; Meet.grow before it).
  // The tree: soil (its own patch of the lattice: anywhere within MEET.patch is as much its place) and its crown (the crown its
  // species grows in the open at its height). The place: ground (a stem on ground that takes one, off the way out of a door),
  // ways (a trunk off every way by what the way needs), walls (the tree's reach off the nearest wall), head (the headroom of every
  // way under the crown), light (a trunk's room among the trunks). The patterns: aside (the stem moves on its patch), lift (the
  // crown is carried up on a clear stem, as the trees of a street and of a closed wood grow), slim (a younger tree: the one move
  // that costs an interest, the crown; taken only when it leaves the worst off better, counted as a truce, not as an integration).
  *grow2(L, P, s, VD, own) {
    const T = L.T, S = P.S, m = P.m, ox = P.ox, oz = P.oz, N = this.tab(s.kind === 0), M = MEET, n = S * S;
    const out = P.meet = { tree: 0, whole: 0, truce: 0, moved: 0, lifted: 0, shaped: 0, bush: 0, unmet: 0, paved: 0, hard: 0, under: 0, weighed: 0, open: {} };   // (paved: meetings of a tree whose own point is paved or built · hard: those of them left open)
    P.und = []; const land = !!VD && !!T.smallAt; if (!land && !own) return;   // (a place made by hand with no land under it, tools/city.mjs: only its own trees meet it)
    const K = new Uint8Array(n);
    const mark = (x0, z0, x1, z1, v) => {
      for (let z = Math.max(0, z0 - oz); z <= Math.min(S - 1, z1 - oz); z++) for (let x = Math.max(0, x0 - ox); x <= Math.min(S - 1, x1 - ox); x++) if (K[z * S + x] !== 1) K[z * S + x] = v;
    };
    for (const o of P.bld) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo) { const r = Settle.doorRect(v, T, DOOR_SEE); mark(r[0] - M.door, r[1] - M.door, r[2] + M.door, r[3] + M.door, 1); }
    yield 'meet';
    for (const b of P.boxes) if (b[1] <= 14) mark(b[0] - M.door, b[2] - M.door, b[3] + M.door, b[5] + M.door, 1);
    yield 'meet';
    // (since MEET3_GW a wall is where a building stands, whatever the ground under it is called: a house on a lot of yard ground)
    const IN = this.three(T) ? new Uint8Array(n) : null;
    if (IN) for (const o of P.bld) for (const v of o.vols) for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) for (let x = Math.max(0, v.x0 - ox); x <= Math.min(S - 1, v.x1 - ox); x++) IN[z * S + x] = 1;
    yield 'meet';
    const D = yield* this.fieldG(S, IN ? i => m[i] === SM.BLD || IN[i] === 1 : i => m[i] === SM.BLD); yield 'meet';
    const F = yield* this.fieldG(S, IN ? i => N[m[i]][2] && !K[i] && !IN[i] : i => N[m[i]][2] && !K[i]); yield 'meet';
    // the trunks that stand, by cells of 16 (plan cells)
    const TG = new Map(), tput = (x, z) => { const k = (x >> 4) * 4096 + (z >> 4); let a = TG.get(k); if (!a) TG.set(k, a = []); a.push(x, z); };
    const tnear = (x, z) => {
      let d2 = 1e9; for (let gz = (z >> 4) - 1; gz <= (z >> 4) + 1; gz++) for (let gx = (x >> 4) - 1; gx <= (x >> 4) + 1; gx++) {
        const a = TG.get(gx * 4096 + gz); if (a) for (let i = 0; i < a.length; i += 2) { const e = (a[i] - x) * (a[i] - x) + (a[i + 1] - z) * (a[i + 1] - z); if (e < d2) d2 = e; }
      }
      return Math.sqrt(d2);
    };
    const trunk = (x, z) => { tput(x - ox, z - oz); mark(x - M.apart, z - M.apart, x + M.apart, z + M.apart, 2); mark(x - 2, z - 2, x + 2, z + 2, 1); };
    for (const t of P.trees) trunk(Math.round(t.x), Math.round(t.z));
    const stem = (lx, lz, r) => {   // a low stem (a bush, a fern): on ground that takes it, a step off every neighbour that needs one
      if (lx < 5 || lz < 5 || lx >= S - 5 || lz >= S - 5) return false; const i = lz * S + lx; if (!N[m[i]][2] || K[i] === 1 || IN && IN[i]) return false;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (N[m[i + dz * S + dx]][1] && dx * dx + dz * dz < 4) return false;
      return true;
    };
    const lev = (x, z) => { const d = Vill.d(VD, x, z); return d <= 0 ? 1 : 1 - sstep(0, VIL_SK, d); };
    const at0 = (x, z) => { const q0 = T.q, w0 = WL; T.q = 0; const h = Math.floor(T.at(x, z)); T.q = q0; WL = w0; return h; };
    const NAME = ['soil', 'crown', 'ground', 'ways', 'walls', 'head', 'light'], STEP = [8, 4, 2, 1], B = 20;
    // one tree and the place: the search, and what comes of it (1 the tree comes in, 2 a bush in its stead, 0 the meeting stays open).
    // O: the record it is counted in; a tree the place plants itself (O is not the land's record) may stand in a pit of a paved way (t.pkt; `pit` alone is the pitch of a body)
    const PIT = []; PIT[SM.WALK] = PIT[SM.PLAZA] = 1;
    const weigh = (t, c, lx, lz, own, O) => {
      const pit = own && t.pkt;
      const sp = t.sp, Sx = sp ? SP[sp] : null, form = Sx ? Sx.f : '', C0 = sp && t.st ? Sp.he(sp, t.H, t.seed) : t.H, up0 = t.H - C0, y = t.y;
      const can = Sx && form !== 'g' && !Sx.dead, upMax = can ? Math.max(up0, Math.min(M.lift, LSY - 28 - y - C0)) : up0, shMax = sp ? Math.max(0, C0 - Math.max(M.minH, Sx.H[0] >> 1)) : 0;
      const g = Sx ? Sx.g : null, crOf = C => !sp ? 7 : Sx.dead ? 2 : Sp.crown(sp, C);
      const I = [
        v => { const d = Math.hypot(v[0], v[1]); return d <= M.patch ? 1 : 1 - (d - M.patch) / 8; },
        v => v[3] ? 1 - v[3] / C0 : 1,
        v => { const i = (lz + v[1]) * S + lx + v[0], f = F[i]; return !f || pit && PIT[m[i]] && K[i] !== 1 && !(IN && IN[i]) ? 1 : .9 - f / 100; },
        v => { const x = lx + v[0], z = lz + v[1], i = z * S + x; let q = 1; for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const k = m[i + dz * S + dx], d = pit && PIT[k] ? 0 : N[k][1]; if (d) { const e = Math.sqrt(dx * dx + dz * dz) / d; if (e < q) q = e; } } return q; },
        v => { const Cc = C0 - v[3], R = sp ? Sp.reach(sp, Cc + v[2], v[2] ? Cc : 0) : 9; return D[(lz + v[1]) * S + lx + v[0]] / 5 / R; },
        v => {
          const x = lx + v[0], z = lz + v[1], Cc = C0 - v[3], r = Math.ceil(crOf(Cc)), b = v[2] + (sp ? this.base(sp, Cc) : Cc * .7); let q = 1;
          for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) if (dx * dx + dz * dz <= r * r) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= S || Z >= S) continue; const h = N[m[Z * S + X]][0]; if (h) { const e = b / h; if (e < q) q = e; } }
          return q;
        },
        v => tnear(lx + v[0], lz + v[1]) / (own && t.ap || M.apart),
      ];
      const lim = M.patch + 6, MV = [{ p: 'aside', i: 0, d: STEP, lo: Math.max(-lim, B - lx), hi: Math.min(lim, S - B - 1 - lx) }, { p: 'aside', i: 1, d: STEP, lo: Math.max(-lim, B - lz), hi: Math.min(lim, S - B - 1 - lz) },
        { p: 'lift', i: 2, d: STEP, lo: up0, hi: upMax }, { p: 'slim', i: 3, d: STEP, lo: 0, hi: shMax }];
      const r = this.seek([0, 0, up0, 0], I, MV, M.cap), v = r.v, x = c[0] + v[0], z = c[1] + v[1]; O.weighed += r.n;
      let place = true; for (let i = 2; i < 7; i++) if (r.s[i] < 1) place = false;   // (every interest of the place is whole: the tree comes in)
      if (place && upMax > up0 && v[2] > up0) {   // (a lifted crown stays under the air the planes need)
        const Cc = C0 - v[3], air = land ? Air.ceil(T, x, z, Math.ceil(crOf(Cc))) : LSY; if (y + Cc + v[2] > air) { v[2] = Math.max(up0, Math.floor(air - y - Cc)); place = I[5](v) >= 1; }
      }
      return { t, r, v, x, z, place, C0, up0 };
    };
    // kin: a tree of another species of the same land (of the place's own list for a tree it plants) whose whole crown has room where
    // this one's has none, the widest of them first (since MEET4_GW): the land keeps its cover and no crown is cut
    const KIN = this.four(T), kinOf = (t, own) => {
      const A = own ? t.kin : SP_BIOME[t.b] && SP_BIOME[t.b].t, out = []; if (!A) return out;
      for (const k of A) if (k !== t.sp && SP[k] && SP[k].f !== 'g' && !out.some(o => o.sp === k)) { const H = clamp(t.H, SP[k].H[0], SP[k].H[1]); out.push(Object.assign({}, t, { sp: k, H, palm: 0 })); }
      return out.sort((a, b) => Sp.reach(b.sp, b.H) - Sp.reach(a.sp, a.H) || (a.sp < b.sp ? -1 : 1));
    };
    const fit = (t0, c, lx, lz, pv, hv, O) => {
      const own = O !== out; let q = weigh(t0, c, lx, lz, own, O);
      if (KIN && !q.place && t0.sp && !t0.st) for (const k of kinOf(t0, own)) { const q2 = weigh(k, c, lx, lz, own, O); if (q2.place && q2.r.whole) { q = q2; k.kd = 1; O.kin = (O.kin || 0) + 1; break; } }
      const { t, r, v, x, z, place, C0, up0 } = q, sp = t.sp, y = t.y;
      if (!place) {
        // no variant of the tree leaves the place whole: a bush of the land in its stead, a step aside at most; else the meeting stays open, by the interests left short
        if (own) { const sig = NAME.filter((_, i) => r.s[i] < 1).join('+') || 'air'; O.open[sig] = (O.open[sig] || 0) + 1; O.unmet++; return 0; }
        let bx = 0, bz = 0, ok = stem(lx, lz, 2); for (let k = 0; !ok && k < 8; k++) { bx = [M.bush, -M.bush, 0, 0, 2, -2, 2, -2][k]; bz = [0, 0, M.bush, -M.bush, 2, 2, -2, -2][k]; ok = stem(lx + bx, lz + bz, 2); }
        if (ok) { const X = c[0] + bx, Z = c[1] + bz; P.und.push({ x: X, z: Z, y: bx || bz ? at0(X, Z) : y, b: t.b, th: t.th || 0, seed: t.seed, v: hv, a: 0, R: 6, kind: 'bush' }); mark(X - 2, Z - 2, X + 2, Z + 2, 1); O.bush++; return 2; }
        const sig = NAME.filter((_, i) => r.s[i] < 1).join('+') || 'air'; O.open[sig] = (O.open[sig] || 0) + 1; O.unmet++; if (pv) O.hard++; return 0;
      }
      const Cc = C0 - v[3], H = Cc + v[2], o = Object.assign({}, t, own ? { x, z, H, own: 1 } : { x, z, y: v[0] || v[1] ? at0(x, z) : y, wild: 1, lot: 1, H });
      if (o.kin) delete o.kin;
      if (v[2] > 0) { o.st = 1; if (v[2] !== up0 || v[3]) o.he = Cc; } else o.st = 0;
      o.rr = o.R = sp ? Math.ceil(Sp.reach(sp, H, v[2] ? Cc : 0)) : 9;
      if (r.whole) O.whole++; else O.truce++;
      if (v[0] || v[1]) O.moved++; if (v[2] > up0) O.lifted++; if (v[3]) O.shaped++;
      P.trees.push(o); trunk(x, z); O.tree++; return 1;
    };
    if (own) { const O = out.own = { tree: 0, whole: 0, truce: 0, moved: 0, lifted: 0, shaped: 0, unmet: 0, weighed: 0, open: {} };
      for (const t of own) { const lx = t.x - ox, lz = t.z - oz; if (lx < B || lz < B || lx >= S - B || lz >= S - B) continue; fit(t, [t.x, t.z], lx, lz, false, 0, O); if (!(O.tree + O.unmet & 7)) yield 'meet'; } }
    if (!land) return;
    for (let gz = Math.floor(oz / 30); gz <= Math.floor((oz + S - 1) / 30); gz++) for (let gx = Math.floor(ox / 30); gx <= Math.floor((ox + S - 1) / 30); gx++) {
      const c = T.smallAt(gx, gz), lx = c[0] - ox, lz = c[1] - oz;
      if (lx < B || lz < B || lx >= S - B || lz >= S - B || lev(c[0], c[1]) <= .5) continue;
      if (!N[m[lz * S + lx]][2] && F[lz * S + lx] > M.patch * 5) continue;   // (ground that is built or paved further than its patch reaches is no meeting)
      const t = T.small(gx, gz, 1); yield 'meet'; if (!t || !(t.sp || t.palm)) continue;
      const pv = !N[m[lz * S + lx]][2]; if (pv) out.paved++;
      fit(t, c, lx, lz, pv, hash2(gx, gz, T.s + 119), out);
    }
    let nu = 0;
    for (let gz = Math.floor(oz / 10); gz <= Math.floor((oz + S - 1) / 10); gz++) for (let gx = Math.floor(ox / 10); gx <= Math.floor((ox + S - 1) / 10); gx++) {
      const c = T.underAt(gx, gz); if (!c) continue; const lx = c[0] - ox, lz = c[1] - oz;
      if (!stem(lx, lz, 2) || Vill.d(VD, c[0], c[1]) > 0) continue;
      const p = T.under(gx, gz, 1); if (!(++nu & 15)) yield 'meet'; if (!p || p.kind === 'log' || p.kind === 'stump') continue;
      if (p.kind === 'sap' && (K[lz * S + lx] || p.R > D[lz * S + lx] / 5)) continue;
      P.und.push(p); out.under++; if (p.kind === 'sap') trunk(c[0], c[1]);
    }
  },
};
