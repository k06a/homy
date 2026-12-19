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
// way: clear over a carriageway (KEEP of 32_land.js, what every way kept before the law) · walk: clear over a footway · dens: the most the lattice of trees keeps on the ground of a place (an open-grown tree here and there,
// a place is no closed wood) · apart: between two trunks · minH: the least tree · door: round a way out of a door and a low thing
const MEET = { way: 34, walk: 14, dens: .3, apart: 10, minH: 6, door: 3, step: [0, 2, 4, 6, 8, 12], bush: 3 };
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
};
