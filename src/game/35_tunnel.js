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
// TN_UNDER_GW: a tunnel is bored under a deck that clears it. A column took one of the two, "a deck over the point wins over a tunnel
// under it", whatever lay between them: a motorway in its tunnel 34 cells under the bridge of a railway, 80 under the bridge of the
// home road and 73 under a footbridge was left unbored in the columns of the three decks, three walls of rock across one tunnel
// (seed 4242, river + mount: no car reached San Azzurro). Since this version both are built wherever the bore has room: under
// the structure of the lowest deck (TN_SLAB cells under its surface) and under the land its piers stand on. The room is the
// height of the bore in that column (T.tnc: the crown is cut flat where a deck is near), and only where it is less than the side
// walls of a tunnel (TN_HS, a bus is 13 cells) does the deck take the column (Span.apply). tools/tnunder.test.mjs
const TN_UNDER_GW = 116, TN_SLAB = 4;
// A tunnel begins outside the junction of its road (worlds since TN_JUNC_GW, Tunnel.mark). The tunnel points of a road were those where
// the natural land lies far over it, whatever else is built there. A road that meets the ring of its city under a mountain has its
// roundabout in an open cutting, and its tunnel began 61 cells from the middle of a roundabout whose ring runs at 66: the wall between
// the two tubes and the lining of the mouth stood across the ring, a wall of concrete 28 cells high (seed 2224388239 river + mount at
// -2212,-3408; four of seven mountain worlds have such a roundabout). A road has no tunnel point inside what a junction at its level
// holds of it (Xing.holds: the junction with its flat, a point more): the mouth stands past the junction, the road between is in the
// cutting the junction is in. A road that passes another in its tunnel with no junction (far) keeps its tunnel
const TN_JUNC_GW = 116;
const _tn = new Float32Array(18 * 18), _tnl = new Float32Array(18 * 18), _tnt = new Float32Array(18 * 18), _tnc = new Float32Array(18 * 18), _tnr = new Array(18 * 18).fill(null);
const Tunnel = {
  // the land the road follows: g with the narrow ridges taken off where that cuts deeper than TN_CUT (null: this road has no tunnels)
  // feet (worlds since TN_GORGE_GW): a ridge has, on both its sides, land a road can stand on.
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
  // (H: the holds of the road's junctions, worlds since TN_JUNC_GW: no tunnel point inside a junction at the road's level)
  mark(r, gn, pin, H) {
    const n = r.n, hy = r.hy, br = r.br, tn = new Uint8Array(n); let any = 0, jn = null;
    if (H) for (const h of H) { if (!h.j || h.j.far || h.j.up >= 0) continue; if (!jn) jn = new Uint8Array(n); for (let i = Math.max(0, Math.ceil(h.c - h.k - 1)); i <= Math.min(n - 1, Math.floor(h.c + h.k + 1)); i++) jn[i] = 1; }
    for (let i = 0; i < n; i++) if (!br[i] && isNaN(pin[i]) && gn[i] - hy[i] > TN_DEEP && !(jn && jn[i])) { tn[i] = 1; any = 1; }
    if (!any) return;
    for (let i = 1; i < n - 1; i++) if (!tn[i] && tn[i - 1]) { let j = i; while (j < n && !tn[j] && j - i < 3) j++; if (j < n && tn[j] && !br.subarray(i, j).some(v => v) && !(jn && jn.subarray(i, j).some(v => v))) for (let q = i; q < j; q++) tn[q] = 1; }   // short gaps close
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
      const st = Span.style(r, t / RD_STEP), face = P.stone[st] || P.lin2, cap = _tnc[q], c0 = this.crown(C, l), c = cap && c0 > cap ? cap : c0;   // (cap: the room under a deck near over the bore, TN_UNDER_GW)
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
    const r = T.tnr, C = RD_CLS[r.cls], l = T.tnl, t = T.tnt, c0 = this.crown(C, l), c = T.tnc && c0 > T.tnc ? T.tnc : c0; if (c <= 0) return null;   // (T.tnc: the room under a deck near over the bore, as in draw)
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
    const k = (Math.floor(x / COVER.cell) * 73856093 ^ Math.floor(z / COVER.cell) * 19349663 ^ Math.floor(y / COVER.cell) * 83492791) | 0;
    if (inst._cvk !== k) { inst._cvk = k; inst._cv = this.spot(L, L.T, x, y + 2, z); }
    return inst._cv;
  },
};
