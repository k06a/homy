// ---------- road tunnels ----------
// A road of the network (35_roads.js) that meets a ridge narrower than its class allows goes under it instead of over it. Like the bridges
// of 35_span.js this is a rule on the road's own profile, so it is a pure function of the line and is computed where it is asked for:
//  · open: the land under the line is "opened" (eroded, then dilated) with a window of TN_WIN points: every ridge narrower than the window
//    is taken off, and where that cuts deep (over TN_CUT) the road follows the opened land — the mirror of the gorge closing of the bridges;
//  · mark: after the profile is laid, the points where the natural land stays more than TN_DEEP over the road are a tunnel (r.tn; runs of
//    fewer than TN_MIN points are a cutting, never where a bridge is);
//  · Span.lay leaves the mountain as it is over a tunnel and tells Land.gen where the bore is (T.tn the floor, T.tnl across, T.tnt along);
//  · draw carves the bore out of the column: an arched tube with a concrete lining, a raised walkway on each side, lamps in the crown and in the
//    walls (they light the light volume like any lamp), two tubes with a wall between them for a motorway, and a portal at each end.
// The far tiles and the maps keep the mountain: from afar a tunnel is not seen, the road goes into the rock and comes out on the other side.
// TN_HS — the side walls (3.2 m), the crown rises up to TN_HC more over the middle of a tube (TN_HR of its half width): 4.8 to 5.4 m clear (build/scale.mjs tunnel.h 4.6-6.5 m);
// TN_WK — the walkway beside the lanes on each side, 5 cells = 1.0 m (tunnel.walk 0.8-1.4 m); TN_M — how far past the lanes the bore reaches
const TN_WIN = [0, 0, 30, 46, 46, 0, 0], TN_PIT = 2, TN_CUT = 22, TN_DEEP = 34, TN_MIN = 3, TN_HS = 16, TN_HC = 11, TN_HR = .6, TN_WK = 5, TN_M = TN_WK + 3;
// A tunnel is bored under a deck that clears it: under the structure of the lowest deck (TN_SLAB cells under its surface) and under the
// land its piers stand on. The room is the height of the bore in that column (T.tnc: the crown is cut flat where a deck is near), and
// only where it is less than the side walls of a tunnel (TN_HS, a bus is 13 cells) does the deck take the column (Span.apply).
const TN_SLAB = 4;
// A tunnel begins outside the junction of its road (Tunnel.mark): a road has no tunnel point inside what a junction at its level holds
// of it (Xing.holds: the junction with its flat, a point more); a road that passes another in its tunnel with no junction (far) keeps its tunnel.
// A tunnel does not come out under the way that passes over it (TN_COVER_GW): the cutting before its portal is as wide as the road, and where the
// upper way crosses at a slant one of its edges lay over that cutting with no bridge under it (seed 4242 at -4241,-2854: the edge of a road 38
// cells over the motorway, tools/drive.test.mjs). So the bore goes on past the upper way as far as the land still covers it (cut and cover).
const TN_COVER_GW = 152, TN_LID = 1;   // LID: the least land over the crown (cells)
const _tn = new Float32Array(18 * 18), _tnl = new Float32Array(18 * 18), _tnt = new Float32Array(18 * 18), _tnc = new Float32Array(18 * 18), _tnr = new Array(18 * 18).fill(null);
const Tunnel = {
  // the land the road follows: g with the narrow ridges taken off where that cuts deeper than TN_CUT (null: this road has no tunnels)
  // feet: a ridge has, on both its sides, land a road can stand on.
  //   · the land goes on beyond the two ends of the line as it is at them (without it the end of the line is a bottomless valley,
  //     and whatever stands within the window of it is a ridge: the plateau a road starts on, down to the floor of a rift);
  //   · a low a single sample of the line wide (TN_PIT points to a side: a rift, a sinkhole) is no foot of a ridge: a plateau
  //     between two rifts 20 cells wide was taken off down to their floors, 30 cells under flat land for 450 cells
  open(g, r, feet) {
    const W = r.ring || r.ramp ? 0 : TN_WIN[r.cls] | 0, n = g.length; if (!W || n < 2 * W) return null;
    const P = feet ? W : 0, m = n + 2 * P, e = new Float32Array(m), o = new Float32Array(n); let h = g;
    if (feet) { h = new Float32Array(m); for (let j = 0; j < m; j++) h[j] = g[j < P ? 0 : j >= P + n ? n - 1 : j - P]; h = Span.close(h, TN_PIT); }   // (the end of the line is no rift either)
    for (let i = 0; i < m; i++) { let v = 1e9; for (let j = Math.max(0, i - W); j <= Math.min(m - 1, i + W); j++) if (h[j] < v) v = h[j]; e[i] = v; }
    for (let i = 0; i < n; i++) { let v = -1e9; for (let j = Math.max(0, i + P - W); j <= Math.min(m - 1, i + P + W); j++) if (e[j] > v) v = e[j]; o[i] = v; }
    let any = false; for (let i = 0; i < n; i++) if (g[i] - o[i] > TN_CUT) any = true; else o[i] = g[i];
    return any ? o : null;
  },
  // the tunnel points of a laid road: r.tn (0/1 per point), r.tns its runs [{ i0, i1 }], r.tni the run of each point (-1 none)
  // (H: the holds of the road's junctions: no tunnel point inside a junction at the road's level)
  // (cover: the world is one of TN_COVER_GW)
  mark(r, gn, pin, H, cover) {
    const n = r.n, hy = r.hy, br = r.br, tn = new Uint8Array(n); let any = 0, jn = null;
    if (H) for (const h of H) { if (!h.j || h.j.far || h.j.up >= 0) continue; if (!jn) jn = new Uint8Array(n); for (let i = Math.max(0, Math.ceil(h.c - h.k - 1)); i <= Math.min(n - 1, Math.floor(h.c + h.k + 1)); i++) jn[i] = 1; }
    for (let i = 0; i < n; i++) if (!br[i] && isNaN(pin[i]) && gn[i] - hy[i] > TN_DEEP && !(jn && jn[i])) { tn[i] = 1; any = 1; }
    if (!any) return;
    for (let i = 1; i < n - 1; i++) if (!tn[i] && tn[i - 1]) { let j = i; while (j < n && !tn[j] && j - i < 3) j++; if (j < n && tn[j] && !br.subarray(i, j).some(v => v) && !(jn && jn.subarray(i, j).some(v => v))) for (let q = i; q < j; q++) tn[q] = 1; }   // short gaps close
    if (cover && H) for (const h of H) {
      const j = h.j; if (!j || j.up < 0) continue; const O = j.up ? j.B : j.A; if (O === r || !O.px) continue;
      const w = RD_CLS[r.cls].w + (O.rail ? RL_W : RD_CLS[O.ring ? 3 : O.cls].w) + RD_STEP / 2;
      const under = i => { for (let q = 0; q < O.n; q++) if (Math.abs(O.px[q] - r.px[i]) < w && Math.hypot(O.px[q] - r.px[i], O.pz[q] - r.pz[i]) < w) return true; return false; };
      for (const d of [1, -1]) for (let i = d > 0 ? 1 : n - 2; i > 0 && i < n - 1; i += d) if (!tn[i] && tn[i - d] && !br[i] && isNaN(pin[i]) && !(jn && jn[i]) && gn[i] - hy[i] > TN_HS + TN_HC + TN_LID && Math.abs(i - h.c) < 40 && under(i)) tn[i] = 1;
    }
    const tns = [], tni = new Int16Array(n).fill(-1);
    for (let i = 0; i < n; i++) if (tn[i]) { let j = i; while (j + 1 < n && tn[j + 1]) j++; if (j - i + 1 < TN_MIN) { for (let q = i; q <= j; q++) tn[q] = 0; } else { for (let q = i; q <= j; q++) tni[q] = tns.length; tns.push({ i0: i, i1: j, L: (j - i + 1) * RD_STEP }); } i = j; }
    if (tns.length) { r.tn = tn; r.tns = tns; r.tni = tni; }
  },
  // the blocks of the bore. What is laid under the crown carries the light of the crown (Cover.tag): the lining, the walkways and the
  // carriageway are blocks of the tunnel's own, the same look as the road's outside; the stone of a portal stands under the sky
  pal(L) {
    if (L._tnP) return L._tnP; const B = L.B, cv = Cover.tag(COVER.road), b = (m, c) => L.bid(m, c), u = (m, c) => L.bid(m, c + cv), own = id => L.bid(L.pal[id][0], L.pal[id][1] + cv);
    return L._tnP = { lin: u(MAT.concrete, '#c9c6be'), lin2: u(MAT.concrete, '#9d9a93'), band: u(MAT.plain, '#e8b23a'), walk: u(MAT.concrete, '#b2afa8'), glow: own(B.glow), asph: own(B.asph), line: own(B.line), curb: own(B.curb), dirt: own(B.dirt),
      stone: { euro: b(MAT.stone, '#8f8a80'), medit: b(MAT.stone, '#c4ac86'), nordic: b(MAT.stone, '#77736c'), asian: b(MAT.stone, '#83887f'), adobe: b(MAT.stone, '#b8946a'), brick: b(MAT.brick, '#9a523b'), rustic: b(MAT.stone, '#857e73') } };
  },
  // the crown of the bore over the floor at l across the road (cells), or -1 on the wall between the two tubes of a motorway, or 0 outside
  crown(C, l) {
    const al = Math.abs(l), W = C.w + TN_WK;
    if (al > W) return 0;
    let a = l, wt = W;
    if (C.md) { if (al < C.md + 1) return -1; const ct = (C.md + 1 + W) / 2; wt = (W - C.md - 1) / 2; a = al - ct; }
    const ha = Math.min(TN_HC, wt * TN_HR); return TN_HS + Math.round(ha * Math.sqrt(Math.max(0, 1 - (a / wt) * (a / wt))));
  },
  // Land.gen: carve the bores that pass the column (after the base fill and the caves), keeping the wild plants out of the rock over them
  draw(L, col, X0, Z0, kp) {
    const P = this.pal(L);
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1; if (!_tn[q]) continue;
      const r = _tnr[q], C = RD_CLS[r.cls], l = _tnl[q], al = Math.abs(l), t = _tnt[q], y = Math.floor(_tn[q]), x = X0 + i, z = Z0 + k, o = k << 4 | i, W = C.w + TN_WK;
      const ti = r.tni[Math.min(r.n - 1, Math.round(t / RD_STEP))], run = ti >= 0 ? r.tns[ti] : null, a = run ? t - (run.i0 - .5) * RD_STEP : 9, Lr = run ? run.L : 99, portal = a < 3 || a > Lr - 3;
      const wr = (Y, id) => { if (Y > 0 && Y < LSY) L.arr(col, Y >> 4)[(Y & 15) << 8 | o] = id; };
      const st = Span.style(r, t / RD_STEP), face = P.stone[st] || P.lin2, cap = _tnc[q], c0 = this.crown(C, l), c = cap && c0 > cap ? cap : c0;   // (cap: the room under a deck near over the bore)
      if (c > 0) {
        const k2 = Roads.surf(r.cls, l, t, x, z), walk = al > C.w + .5;
        wr(y - 2, P.lin2); wr(y - 1, walk ? P.walk : k2 === 0 ? P.asph : k2 === 1 ? P.line : k2 === 2 ? P.curb : P.dirt);
        if (walk) wr(y, P.walk);
        for (let Y = y + (walk ? 1 : 0); Y < y + c; Y++) wr(Y, 0);
        wr(y + c, (t % 16 < 1 && Math.abs(Math.abs(l) - (C.md ? (C.md + 1 + W) / 2 : 0)) < .8) ? P.glow : P.lin); wr(y + c + 1, P.lin);   // the lining of the crown, a lamp every 16 cells
        if (portal) for (let Y = y + c + 2; Y < y + c + 6; Y++) wr(Y, face);
        kp[o] = Math.max(kp[o], Math.min(LSY - 1, y + c + 3));
      } else if (c < 0) { for (let Y = y - 2; Y < y + (cap ? Math.min(cap + 2, TN_HS + 12) : TN_HS + 12); Y++) wr(Y, Y === y + 5 && t % 24 < 1 ? P.glow : P.lin); kp[o] = Math.max(kp[o], y + TN_HS + 13); }   // the wall between the tubes
      else if (al <= W + 1.2) {   // the side wall: lining, a lamp in it every 8 cells and a yellow band at the height of the mirrors
        for (let Y = y - 2; Y < y + TN_HS + 2; Y++) wr(Y, Y === y + 6 && t % 8 < 1 ? P.glow : Y === y + 3 ? P.band : P.lin);
        if (portal) for (let Y = y + TN_HS + 2; Y < y + TN_HS + 16; Y++) wr(Y, face);
      } else if (portal) for (let Y = y - 1; Y < y + TN_HS + 16; Y++) wr(Y, face);   // the portal: a stone face round the mouth
    }
  },
  // the bore over the sample T.at was just asked for, as a far level draws it (Cover.at): [floor (the first cell of air), clear height, the
  // block of the floor, of the lining, a lamp in the crown within `step` cells along], or null. The same crown and the same surface as draw
  bore(L, T, x, z, step) {
    const r = T.tnr, C = RD_CLS[r.cls], l0 = T.tnl, W = C.w + TN_WK, l = step >= 16 && Math.abs(l0) > W && Math.abs(l0) <= step * .6 ? Math.sign(l0) * (W - 1) : l0;
    const t = T.tnt, c0 = this.crown(C, l), c = T.tnc && c0 > T.tnc ? T.tnc : c0; if (c <= 0) return null;   // (T.tnc: the room under a deck near over the bore, as in draw)
    const P = this.pal(L), walk = Math.abs(l) > C.w + .5, k2 = Roads.surf(r.cls, l, t, x, z), mid = C.md ? (C.md + 1 + C.w + TN_WK) / 2 : 0;
    return [Math.floor(T.tn) + (walk ? 1 : 0), c - (walk ? 1 : 0), walk ? P.walk : k2 === 0 ? P.asph : k2 === 1 ? P.line : k2 === 2 ? P.curb : P.dirt, P.lin, step && ((t + step / 2) % 16 + 16) % 16 < step && Math.abs(Math.abs(l) - mid) < Math.max(.8, step / 2) ? P.glow : 0];
  },
  // the tunnels whose middle lies within R of (x, z): [{ r, t (the run), x, z, y }] (tests and pictures)
  find(T, x, z, R) {
    const out = [];
    for (const r of Roads.list(T, x - R, z - R, x + R, z + R, 1)) if (r.tns) for (const t of r.tns) { const m = (t.i0 + t.i1) >> 1; if (Math.abs(r.px[m] - x) < R && Math.abs(r.pz[m] - z) < R) out.push({ r, t, x: r.px[m], z: r.pz[m], y: r.hy[m] }); }
    return out;
  },
};

// ---------- the cover of a way: its light and its bore at every distance ----------
// A way under the ground (a road tunnel here, a railway tunnel in 35_track.js) is lit by its own lamps and shut off from the sky along
// all of its length. The picture knew both only close to the eye: the light of lamps on a surface comes from the light volume, a window
// of LW cells round the player (35_light.js), and past it every texel was taken for open land under the sky; and the bore itself is
// carved in the exact voxels alone, while a far level is the surface of the land seen from above, which from inside a mountain is
// not seen at all. So a tunnel was lit for 16 m, stood in daylight (or in the dark of the night) to the end of the exact voxels and
// ended there in a hole with the sky and the far land in it. Two rules, one for each:
//  · the light of a cover rides with what is under it. A block laid under a cover says so in the byte every mesher hands to the
//    shader with a face (Land.wave, '#rrggbb~n' in the palette, where the kinds of water and the programs of neon are): COVER.b0 + the
//    level of its lamps in COVER.n steps. A body (a car, a person, a train, an animal, a thing: whatever drawInst draws) is asked
//    where it stands (Cover.of → uCov). FS_MAIN takes that for the light of a texel the volume does not reach: no sky, the lamps at
//    that level, and blends it into the volume at its border like the open sky before. The level is the mean of what the volume
//    holds along the bore (measured: .34 in a road tunnel, .21 in a railway tunnel), so the border of the window does not show: the interior of a tunnel has one
//    luminance along its length (CIE 88:2004, the interior zone);
//  · a far level carries the bore: Land.lodData asks Cover.at at every sample and lays the floor, the crown and the walls of the bore
//    in the cubes of its level, with the blocks of the tunnel's own palette (so with their light), under the surface of the mountain
//    that stays as it was. The mesh levels only: a level drawn by the ray (33_ray.js) is a field of tops.
// A new kind of covered way (a hall, an arcade, an underground) gives its blocks the tag and answers Cover.at; nothing else knows the kinds.
const COVER = { b0: 224, n: 31, road: .34, rail: .21, near: 56, cell: 4 };
const Cover = {
  byte(g) { return COVER.b0 + Math.round(clamp(g, 0, 1) * COVER.n); },
  tag(g) { return '~' + this.byte(g); },   // the suffix of a block's colour in the palette (World.bid)
  lv(b) { return b >= COVER.b0 ? (b - COVER.b0) / COVER.n : -1; },   // the lamps of a cover byte, −1: no cover (the twin of the shader's line)
  // the bore over the sample T.at(x, z) was just asked for: [floor, clear height, floor block, lining block, lamp block or 0] or null
  at(L, T, x, z, step) { return T.tn ? Tunnel.bore(L, T, x, z, step) : T.rtn && typeof Rail !== 'undefined' && Rail.bore ? Rail.bore(L, T, x, z, step) : null; },
  // the cover byte of the place (x, y, z): what a body standing there is lit by where the light volume does not reach (0: the open land)
  spot(L, T, x, y, z) {
    T.at(x, z); const b = this.at(L, T, Math.floor(x), Math.floor(z), 0);
    return b && y >= b[0] - 3 && y <= b[0] + b[1] + 1 ? L.wave[b[3]] : 0;
  },
  // the same for an instance, kept while it stays in its cell of COVER.cell: a still thing asks once, a mover as it moves. Near the eye
  // (COVER.near: well inside the light volume) nothing is asked: the volume answers there
  of(inst, L, eye) {
    const M = inst.M, x = M[12], y = M[13], z = M[14]; if (!L || !L.inf || !L.T || Math.abs(x - eye[0]) < COVER.near && Math.abs(z - eye[2]) < COVER.near) return 0;
    if (L.readyAt && !L.readyAt(x, z, x, z)) return 0;
    const k = (Math.floor(x / COVER.cell) * 73856093 ^ Math.floor(z / COVER.cell) * 19349663 ^ Math.floor(y / COVER.cell) * 83492791) | 0;
    if (inst._cvk !== k) { inst._cvk = k; inst._cv = this.spot(L, L.T, x, y + 2, z); }
    return inst._cv;
  },
  // Sight corridor when the eye is inside (or right at the mouth looking down) a tunnel: keeps the bore, exit portal and the
  // bright focal patch beyond the portal in exact voxels / level-0 tiles so the portal view never morphs as the player approaches.
  focus(L, px, py, pz, fx, fz) {
    if (!L || !L.inf || !L.T || L.opt && L.opt.hole) return null;
    const fl = Math.hypot(fx, fz); if (fl < 1e-4) return null;
    const ux = fx / fl, uz = fz / fl, nx = -uz, nz = ux, T = L.T;
    const x0 = [], x0Map = new Map(), t1 = new Set(), t2 = new Set(), n0 = new Set(), n1 = new Set();
    const maxOwn = OWN_N * 8 - 96, r2 = L.lodR(2) * .88, rMax = Math.min(maxOwn, Math.max(1536, L.lodR(RAYK) * .9));
    const addX = (ax, az) => {
      if (Math.abs((ax + .5) * TILE - px) > maxOwn || Math.abs((az + .5) * TILE - pz) > maxOwn) return;
      const dx = (ax + .5) * TILE - px, dz = (az + .5) * TILE - pz, d = Math.hypot(dx, dz);
      if (d > 1408) return;
      const k = ckey(ax, az), old = x0Map.get(k);
      if (old === undefined || d < old) x0Map.set(k, d);
    };
    const addT1 = (tx1, tz1) => {
      const bx = tx1 * 128, bz = tz1 * 128;
      const dfx = Math.max(Math.abs(bx - px), Math.abs(bx + 128 - px)), dfz = Math.max(Math.abs(bz - pz), Math.abs(bz + 128 - pz));
      if (dfx > maxOwn || dfz > maxOwn || Math.hypot(dfx, dfz) > rMax) return;
      const k1 = ckey(tx1, tz1);
      if (!t1.has(k1)) {
        t1.add(k1);
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) n0.add(ckey(2 * tx1 + a, 2 * tz1 + b));
      }
      if (Math.hypot(dfx, dfz) > r2) {
        const tx2 = tx1 >> 1, tz2 = tz1 >> 1, bx2 = tx2 * 256, bz2 = tz2 * 256;
        const fx2 = Math.max(Math.abs(bx2 - px), Math.abs(bx2 + 256 - px)), fz2 = Math.max(Math.abs(bz2 - pz), Math.abs(bz2 + 256 - pz));
        if (fx2 <= maxOwn && fz2 <= maxOwn && Math.hypot(fx2, fz2) <= rMax * 1.04) {
          const k2 = ckey(tx2, tz2);
          if (!t2.has(k2)) {
            t2.add(k2);
            for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) n1.add(ckey(2 * tx2 + a, 2 * tz2 + b));
          }
        }
      }
    };
    const markPt = (wx, wz, hw, exact) => {
      const a0 = Math.floor((wx - hw) / TILE), a1 = Math.floor((wx + hw) / TILE);
      const b0 = Math.floor((wz - hw) / TILE), b1 = Math.floor((wz + hw) / TILE);
      for (let az = b0; az <= b1; az++) for (let ax = a0; ax <= a1; ax++) {
        if (exact) addX(ax, az);
        addT1(ax >> 1, az >> 1);
      }
    };
    if (typeof Under !== 'undefined' && Under.inn) {
      for (let s = 32; s <= 640; s += 32) {
        const wx = px + ux * s, wz = pz + uz * s;
        for (const o of [-32, 0, 32]) {
          const ax = Math.floor((wx + nx * o) / TILE), az = Math.floor((wz + nz * o) / TILE);
          addX(ax, az);
        }
      }
      for (const [k, d] of x0Map) x0.push([Math.floor(k / 65536) - 32768, k % 65536 - 32768, d]);
      return x0.length ? { ug: 1, x0, x0Set: new Set(x0Map.keys()), t1, t2, n0, n1 } : null;
    }
    // NO LAND IS MADE IN A FRAME: whether the eye is in a tunnel is read off the road net of the place; while the net of that cell
    // is on its way from a worker the answer of the frame before stands (at the start of a world the read made the cell here: seconds)
    if (L.readyAt && !L.readyAt(px - 56, pz - 56, px + 56, pz + 56)) return L.tun || null;
    const q0 = T.q; T.q = 0;
    let r = null, tAt = 0, isRail = false, sHit = 0;
    try {
      for (const s of [0, 24, 52]) {
        const qx = px + ux * s, qz = pz + uz * s;
        T.at(qx, qz);
        const b = this.at(L, T, Math.floor(qx), Math.floor(qz), 0);
        if (!b) continue;
        const pad = s ? 8 : 5;
        if (py < b[0] - pad || py > b[0] + b[1] + pad) continue;
        r = T.tn ? T.tnr : T.rtr; tAt = T.tn ? T.tnt : T.rtt; isRail = !T.tn; sHit = s;
        break;
      }
    } finally { T.q = q0; }
    if (!r || !r.px || r.n < 2) return null;
    const segAt = st => {
      const u = clamp(st / RD_STEP, 0, r.n - 1.0001), i = Math.floor(u), f = u - i;
      const dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], dl = Math.hypot(dx, dz) || 1;
      return [r.px[i] + dx * f, r.pz[i] + dz * f, dx / dl, dz / dl];
    };
    const p0 = segAt(tAt), dot = p0[2] * ux + p0[3] * uz;
    if (Math.abs(dot) < (sHit ? .72 : .24)) return null;
    const dir = dot >= 0 ? 1 : -1;
    let tExit = tAt;
    if (!isRail) {
      const ti = r.tni ? r.tni[clamp(Math.round(tAt / RD_STEP), 0, r.n - 1)] : -1;
      const run = ti >= 0 && r.tns ? r.tns[ti] : null;
      if (!run) return null;
      tExit = dir > 0 ? (run.i1 + .5) * RD_STEP : (run.i0 - .5) * RD_STEP;
    } else {
      let m = clamp(Math.round(tAt / RD_STEP), 0, r.n - 1);
      while (m + dir >= 0 && m + dir < r.n && r.rtun && r.rtun[m + dir]) m += dir;
      tExit = m * RD_STEP;
    }
    const dBore = Math.max(0, (tExit - tAt) * dir), maxBore = Math.min(dBore, 1600);
    for (let s = 0; s <= maxBore; s += 32) {
      const p = segAt(tAt + dir * s), d = sHit + s;
      markPt(p[0], p[1], 26, d <= 1344);
    }
    if (sHit + dBore <= 1664) {
      const pe = segAt(tExit), beyond = 416;
      for (let s = 0; s <= beyond; s += 40) {
        const d = sHit + dBore + s, hw = 34 + s * .08, ex = d <= 1376;
        const pr = segAt(tExit + dir * s);
        markPt(pr[0], pr[1], hw, ex);
        markPt(pe[0] + ux * s, pe[1] + uz * s, hw, ex);
      }
    }
    for (const [k, d] of x0Map) x0.push([Math.floor(k / 65536) - 32768, k % 65536 - 32768, d]);
    return (x0.length || t1.size) ? { ug: 0, dExit: sHit + dBore, x0, x0Set: new Set(x0Map.keys()), t1, t2, n0, n1 } : null;
  },
};
