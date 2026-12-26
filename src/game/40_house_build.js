// ---------- voxel house, yard and outbuilding builder & Lv lot layer ----------
// Builds the dense World voxel volume, roofs, wings, balconies, drainage, pools, ponds,
// outbuildings and yard trees from a house plan (40_house.js), and registers Lv level L (lot).
function buildHouse(plan, P) {
  // Two layers, two seeds: the house draws from plan.seed, the lot from P.ls (the house seed when it is not given).
  // Every part of the lot (pool, pond, sheds, beds, each tree) has a stream of its own, so another house leaves the rest of the lot where it was
  const LS = (P.ls != null ? P.ls : plan.seed) >>> 0, sub = n => RNG((LS ^ Math.imul(n, 0x9E3779B1)) >>> 0);
  let R = RNG(plan.seed * 31 + 7); const { W, D, F, zf, zc } = plan, st = STYLES[plan.style], ht = plan.type || 'cottage', K = HTYPES[ht] || HTYPES.cottage;
  // fh — the storey of this plan, ct — the top of its walls over the floor, wk / vs — the window factors (see HM)
  const hmB = planM(plan), fh = hmB.fh || FH, ct = fh - 2, wk = hmB.wk || 1, vs = v => Math.round(v * ct / 13), sO = stairM(plan);
  const GA = planM(plan).ga, gar = plan.garage ? GA.w : 0, V = plan.vil;   // V — a villa: its storeys, roofs and courts are built by villaBody
  let mL = 20, mR = 20 + gar, mB = [16, 52, 86][P.garden], G = P.garden, mF = 32;
  // P.lot — the target lot area in m²: the side margins grow a little with the lot, the rest goes into the depth of the garden.
  // G — garden level 0..2 (as the old "garden" option): it decides the terrace, the pool, how much is planted
  let Gn = 2, mB0 = 1e9;   // the garden level and depth of a house of the nominal size: what is planted does not follow the exact house
  if (P.lot) {
    const fw = W + 1 + gar + (plan.wl || 0) + (plan.wr || 0), side = clamp(Math.round(10 + 20 * clamp(Math.log(P.lot / 200) / Math.log(12), 0, 1)), 8, 30);
    // the nominal house of these options (floor area, storeys, garage): the lot is cut for it, so another house of the same options stands on the same lot.
    // Only a house that does not fit makes the lot wider or deeper
    const kk = planM(plan).k ** 2, fp = P.area ? P.area * kk / .04 / Math.max(1, F) : 0, W0 = fp ? Math.round(Math.sqrt(fp * 1.5)) : W, D0 = fp ? Math.round(fp / W0) : D, fw0 = fp ? W0 + 1 + gar : fw;
    // the lot differs from seed to seed inside its borders: the house stands off-centre, the front yard is deeper or shallower
    const Rl = RNG(Math.imul(LS, 131) + 77 >>> 0), tot = Math.max(16, side * 2), sh = Rl.range(.3, .7);   // the size of the lot follows the options only: the world around is cut for it
    mF = Rl.int(26, 44);
    const SXn = Math.max(Math.min(fw0 + tot, 170), fw + 16), free = SXn - fw; mL = clamp(Math.round(free * sh), 8, free - 8); mR = free - mL + gar;
    const SZt = Math.round(P.lot / .04 / SXn); mB = clamp(SZt - (mF + D + 1), 10, 420); mB0 = clamp(SZt - (mF + D0 + 1), 10, 420);
    Gn = mB0 < 34 ? 0 : mB0 < 70 ? 1 : 2; G = Math.min(Gn, mB < 34 ? 0 : mB < 70 ? 1 : 2);
  }
  // outbuildings and a pond need a back yard: a lot that is too shallow for them gets a little deeper
  const nOut = (P.outs || []).length + (P.pond ? 1 : 0) + ((P.outs || []).includes('glass') ? (P.pool ? 2 : 1) : 0);   // the panoramic house is big: it counts as two, as three beside a pool
  if (P.lot && nOut) { const q = Math.round([0, 40, 54, 66, 78, 90, 100, 114, 128, 142][Math.min(9, nOut)] * outM(P).k); mB = Math.max(mB, q); mB0 = Math.max(mB0, q); const m = Math.min(mB, mB0); G = m < 34 ? 0 : m < 70 ? 1 : 2; }
  if (P.deep) mB += 16 * P.deep;   // a second try with a deeper garden: the outbuildings asked for did not all fit (see below)
  const lotK = P.lot ? Math.floor(Math.max(0, Math.min(mB, mB0) - 86) / 60) : 0;   // a really big garden: more trees and flower beds
  const wl = plan.wl || 0, wr = plan.wr || 0, wb = plan.wb || 0; if (wb) mB = Math.max(mB, wb + 12);
  if (P.maxZ) mB = Math.max(wb + 10, Math.min(mB, P.maxZ - (mF + D + 1)));   // a neighbour's lot has to fit its slot on the street
  const ox = mL + wl, oz = mF, SX = ox + W + 1 + wr + mR, SZ = oz + D + 1 + mB;
  // the roof: the form gives a profile (height over the distance from the eave), the house type gives the overhang and the slope
  const rf = plan.roof, flat = rf === 'flat', hip = rf === 'hip' || rf === 'mansard', alongX = K.gz ? false : K.gx ? true : W >= D, span = hip ? Math.min(W, D) : alongX ? D : W;   // gz — the gable faces the street
  const ov = flat ? 2 : rf === 'mansard' || rf === 'gambrel' ? Math.min(K.ov, 1) : K.ov, slope = K.sl > .75 ? Math.min(K.sl, (K.cap || 18) / (span / 2 + ov)) : K.sl,   // a steep roof over a wide house stops growing
    ovg = rf === 'saddle' ? ov + 2 : K.stepg ? 0 : ov;   // ovg — the overhang at the gable ends
  const prof = rf === 'mansard' ? d => d <= 4 ? d * 2 : 8 + (d - 4) * .2 : rf === 'gambrel' ? d => d <= 4 ? d * 2 : 8 + (d - 4) * .5 : d => d * slope;
  const sad = rf === 'saddle' ? clamp(Math.round(Math.max(W, D) / 5), 5, 12) : 0;   // a saddle roof: how much the ridge rises to its ends
  const roofH = flat ? (K.par === 'batt' ? 5 : 3) : Math.ceil(prof(span / 2 + ov)) + 2 + sad;
  const SY = Math.max(GY + F * fh + roofH + (K.tw ? 26 : K.tent || K.dome ? 15 : K.cols ? 12 : K.stepg ? 30 : K.belv ? 22 : K.penth ? 18 : V && V.b && V.b.deck ? 18 : 8), P.trees ? GY + 52 : 0);
  const w = new World(SX, SY, SZ);
  const B = (m, c) => w.bid(m, c);
  const hf = (x0, y0, z0, x1, y1, z1, id) => w.fill(ox + x0, y0, oz + z0, ox + x1, y1, oz + z1, id);
  const hp = (x, y, z, id) => w.put(ox + x, y, oz + z, id), hg = (x, y, z) => w.get(ox + x, y, oz + z);
  // --- ground ---
  w.fill(0, 0, 0, SX - 1, 0, SZ - 1, B(MAT.stone, '#6b6966'));
  w.fill(0, 1, 0, SX - 1, GY - 2, SZ - 1, B(MAT.dirt, '#7a5a3c'));
  const bio = BIO[P.biome] || 0, gnd = P.sand ? LOT_GROUND[2] : LOT_GROUND[bio], gid = B(gnd[0], gnd[1]), snowId = B(MAT.plain, '#f2f5f9');
  w.fill(0, GY - 1, 0, SX - 1, GY - 1, SZ - 1, gid); w.groundId = gid;
  if (bio === 2) w.fill(0, GY - 4, 0, SX - 1, GY - 2, SZ - 1, gid);

  const wall = B(st.mat, plan.wallColor), wall2 = plan.wall2 ? B(plan.wall2[0], plan.wall2[1]) : wall, trim = B(MAT.plain, st.trim);
  const inner = B(MAT.plain, '#f2ecdf'), ceil = B(MAT.plain, '#f7f4ed'), plinth = B(MAT.stone, '#8b8681'), glass = B(MAT.glass, '#c4ecfa');
  const stepId = B(MAT.wood, '#8a5a36'), corrFl = B(ROOM.corr.fl[0], ROOM.corr.fl[1]), rail = B(MAT.wood, '#6e4a2e');
  const rough = B(MAT.stone, '#8f8a82'), dark = B(MAT.wood, '#3a2a20');
  const frameC = K.fc ? B(MAT.wood, K.fc) : dark, acc = B(MAT.plain, plan.accent || '#2f6fb0'), tileA = B(MAT.tile, plan.accent || '#2f6fb0'), tileW = B(MAT.tile, '#f1ece0');
  const brickG = K.fr === 'half' ? B(MAT.brick, '#a25a44') : 0;
  const wallOf = f => K.base && F > 1 && f === 0 ? rough : brickG && F > 1 && f === 0 ? brickG : f === 0 ? wall : wall2;
  // cells that belong to a wing (house coordinates, walls included): decks, canopies and posts around the main block go around them
  const inWing = (x, z) => { for (const g of plan.wings || []) if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1) return true; return false; };
  const hfo = (x0, y0, z0, x1, y1, z1, id) => { if (!plan.wings || !plan.wings.length) return hf(x0, y0, z0, x1, y1, z1, id); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!inWing(x, z)) hf(x, y0, z, x, y1, z, id); };
  const ring = (y0, y1, id) => { hf(0, y0, 0, W, y1, 0, id); hf(0, y0, D, W, y1, D, id); hf(0, y0, 0, 0, y1, D, id); hf(W, y0, 0, W, y1, D, id); };
  const shut = plan.shutters && K.shut ? B(MAT.siding, K.shut === 1 ? plan.shutters : K.shut) : 0;
  const boxId = B(MAT.wood, '#6e4a2e'), stemId = B(MAT.leaves, '#3f8f3a'), fcols = ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088', '#ff8f3f'];
  let bedN = 0;
  for (let f = 0; f < (V ? 0 : F); f++) {
    const fy = GY + f * fh, fl = plan.floors[f], s = plan.stairs, wf = wallOf(f);
    const a0 = s ? (s.flip ? s.x0 + 7 : s.x0 + 1) : 0, b0 = s ? (s.flip ? s.x0 + 1 : s.x0 + 7) : 0, mid = s ? s.x0 + 6 : 0;
    // floor
    hf(0, fy, 0, W, fy, D, corrFl);
    for (const r of fl.rooms) {
      let d = ROOM[r.type].fl; if (r.type === 'bed') d = plan.bedFloors[bedN++ % plan.bedFloors.length];
      hf(r.x0 + 1, fy, r.z0 + 1, r.x1 - 1, fy, r.z1 - 1, B(d[0], d[1]));
    }
    // stair opening in the slab
    if (s && f > 0) stairHole(hf, fy, sO, a0, b0, mid, D);
    // interior walls
    for (const r of fl.rooms) { hf(r.x0, fy + 1, r.z0, r.x1, fy + ct, r.z0, inner); hf(r.x0, fy + 1, r.z1, r.x1, fy + ct, r.z1, inner); hf(r.x0, fy + 1, r.z0, r.x0, fy + ct, r.z1, inner); hf(r.x1, fy + 1, r.z0, r.x1, fy + ct, r.z1, inner); }
    hf(1, fy + ct + 1, 1, W - 1, fy + ct + 1, D - 1, ceil);
    // exterior walls
    ring(fy, fy + ct + 1, wf);
    if (f === 0) ring(fy, K.base && F === 1 ? fy + 4 : fy, K.base ? rough : plinth);
    if (K.fr) {   // a timber frame: beams along the bottom and top of a storey, posts at the corners and along the walls
      const half = K.fr === 'half' && !(brickG && F > 1 && f === 0), fm = K.fr === 'half' && !half ? 0 : frameC;
      if (fm) {
        ring(fy + ct + 1, fy + ct + 1, fm); if (f) ring(fy, fy, fm);
        const pp = half ? 6 : 8, nx = Math.max(1, Math.round(W / pp)), nz = Math.max(1, Math.round(D / pp));
        for (let i = 0; i <= nx; i++) { const x = Math.round(i * W / nx); hf(x, fy + 1, 0, x, fy + ct, 0, fm); hf(x, fy + 1, D, x, fy + ct, D, fm); }
        for (let i = 0; i <= nz; i++) { const z = Math.round(i * D / nz); hf(0, fy + 1, z, 0, fy + ct, z, fm); hf(W, fy + 1, z, W, fy + ct, z, fm); }
        if (half) {   // half-timbering: a rail at mid height and braces leaning on the corner posts
          ring(fy + ((ct + 1) >> 1), fy + ((ct + 1) >> 1), fm);
          for (let i = 1; i <= 5; i++) for (const y of [fy + ct - 2 * i, fy + ct - 1 - 2 * i]) for (const zz of [0, D]) { hp(i, y, zz, fm); hp(W - i, y, zz, fm); hp(zz ? W : 0, y, zz ? D - i : i, fm); hp(zz ? 0 : W, y, zz ? D - i : i, fm); }
        }
      }
    }
    // inner layer of the exterior walls (40 cm wall: facade + finish)
    hf(1, fy + 1, 1, W - 1, fy + ct, 1, inner); hf(1, fy + 1, D - 1, W - 1, fy + ct, D - 1, inner); hf(1, fy + 1, 1, 1, fy + ct, D - 1, inner); hf(W - 1, fy + 1, 1, W - 1, fy + ct, D - 1, inner);
    // wings: three outer walls with a finish layer inside, a ceiling, a doorway through the wall shared with the main block
    for (const g of plan.wings || []) if (f < g.F) {
      const { x0, x1, z0, z1 } = g, back = g.side === 'back', left = g.side === 'left';
      const outer = (y0, y1, id) => { if (!back) { hf(x0, y0, z0, x1, y1, z0, id); hf(x0, y0, z1, x1, y1, z1, id); hf(left ? x0 : x1, y0, z0, left ? x0 : x1, y1, z1, id); } else { hf(x0, y0, z0, x0, y1, z1, id); hf(x1, y0, z0, x1, y1, z1, id); hf(x0, y0, z1, x1, y1, z1, id); } };
      outer(fy, fy + ct + 1, wf); if (f === 0) outer(fy, fy, K.base ? rough : plinth);
      hf(x0 + 1, fy + 1, z0 + 1, x1 - 1, fy + ct, z0 + 1, inner); hf(x0 + 1, fy + 1, z1 - 1, x1 - 1, fy + ct, z1 - 1, inner); hf(x0 + 1, fy + 1, z0 + 1, x0 + 1, fy + ct, z1 - 1, inner); hf(x1 - 1, fy + 1, z0 + 1, x1 - 1, fy + ct, z1 - 1, inner);
      hf(x0 + 2, fy + 1, z0 + 2, x1 - 2, fy + ct, z1 - 2, 0); hf(x0 + 1, fy + ct + 1, z0 + 1, x1 - 1, fy + ct + 1, z1 - 1, ceil);
      // the shared wall is an interior wall now
      if (back) hf(x0 + 1, fy + 1, D, x1 - 1, fy + ct, D, inner); else hf(left ? 0 : W, fy + 1, z0 + 1, left ? 0 : W, fy + ct, z1 - 1, inner);
      const d = fl.doors.find(d => d.wing && (back ? d.ax === 'x' && d.x > x0 && d.x < x1 : d.ax === 'z' && d.x === (left ? 0 : W)));
      if (d) back ? hf(d.x, fy + 1, D - 1, d.x + d.w - 1, fy + d.h, D + 1, 0) : hf(left ? -1 : W - 1, fy + 1, d.z, left ? 1 : W + 1, fy + d.h, d.z + d.w - 1, 0);
    }
    // doors and openings
    for (const d of fl.doors) d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + d.w - 1, fy + d.h, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + d.h, d.z + d.w - 1, 0);
    if (f === 0) {
      hf(plan.door.x, fy + 1, 0, plan.door.x + plan.door.w - 1, fy + plan.door.h, 1, 0);
      if (plan.gdoor) hf(plan.gdoor.x, fy + 1, D - 1, plan.gdoor.x + plan.gdoor.w - 1, fy + plan.gdoor.h, D, 0);
    }
    // windows (glass + sill and lintel; every house type has its own details)
    for (const wn of fl.wins) {
      const y0 = fy + 1 + wn.sill, y1 = y0 + wn.h - 1, onX = wn.ax === 'x', x1 = onX ? wn.x + wn.w - 1 : wn.x, z1 = onX ? wn.z : wn.z + wn.w - 1;
      const out = wn.o || (onX ? (wn.z === 0 ? -1 : 1) : (wn.x === 0 ? -1 : 1));
      const at = (a, y, o, id) => onX ? hp(wn.x + a, y, wn.z + o, id) : hp(wn.x + o, y, wn.z + a, id);       // a — along the window, o — outwards from the wall
      const cell = (a, y) => onX ? hg(wn.x + a, y, wn.z) : hg(wn.x, y, wn.z + a);
      hf(wn.x, y0 - 1, wn.z, x1, y1 + 1, z1, K.tiles ? tileA : K.fr ? frameC : trim); hf(wn.x, y0, wn.z, x1, y1, z1, glass);
      if (onX) { const zi = wn.z - out; hf(wn.x, y0, zi, x1, y1, zi, 0); } else { const xi = wn.x - out; hf(xi, y0, wn.z, xi, y1, z1, 0); }
      if (wn.arch) { at(0, y1, 0, wf); at(wn.w - 1, y1, 0, wf); }                                             // pointed top
      if (K.win === 'shoji' && wn.w >= 5) { for (let a = 2; a < wn.w - 1; a += 3) for (let y = y0; y <= y1; y++) at(a, y, 0, frameC); if (wn.h >= vs(7)) for (let a = 0; a < wn.w; a++) at(a, y0 + (wn.h >> 1), 0, frameC); }   // shoji
      if (K.win === 'tall' && wn.h >= vs(8)) { for (let a = 0; a < wn.w; a++) at(a, y1 - vs(3), 0, trim); if (wn.w === Math.round(5 * wk)) for (let y = y0; y <= y1; y++) at(wn.w >> 1, y, 0, trim); }   // sash bars
      if (K.nal && wn.h > vs(3) && cell(-1, y0) === wf && cell(wn.w, y0) === wf) {   // carved surrounds: painted jambs and a crown
        for (const a of [-1, wn.w]) for (let y = y0 - 1; y <= y1 + 1; y++) at(a, y, 0, acc);
        if (y1 + 3 <= fy + ct) { for (let a = -1; a <= wn.w; a++) at(a, y1 + 2, 0, trim); for (let a = (wn.w >> 1) - 1; a <= (wn.w >> 1) + (wn.w & 1 ? 1 : 0); a++) at(a, y1 + 3, 0, trim); }
      }
      if (K.mull && wn.w >= Math.round(10 * wk)) for (let y = y0; y <= y1; y++) at(wn.w >> 1, y, 0, trim);
      if (shut && wn.w <= Math.round(12 * wk) && wn.h <= vs(8) && wn.h > vs(3)) for (const a of [-1, wn.w]) if (cell(a, y0) === wf) for (let y = y0; y <= y1; y++) at(a, y, 0, shut);   // shutters
      if (K.flow && P.flowers && onX && wn.sill >= vs(3) && wn.h > vs(3) && (f === 0 || K.flow > 1) && !(K.ver && f === 0 && wn.z === 0)) {   // flower boxes under the windows
        for (let a = 0; a < wn.w; a++) { at(a, y0 - 1, out, boxId); const r = R(); if (r < .8) at(a, y0, out, r < .5 ? B(MAT.petal, R.pick(fcols)) : stemId); }
      }
    }
    // stairs (two flights with a landing)
    if (s && f < F - 1) {
      stairRun(hf, fy, sO, s.x0, a0, b0, mid, D, stepId, inner);
    }
    if (s && f === F - 1 && f > 0) { // railing on the upper floor
      stairRail(hf, fy, a0, D - sO.s1 - 1, rail);
    }
  }
  // --- roof ---
  const ry = GY + F * fh, rid = B(plan.roofMat || MAT.roof, plan.roofColor), dr = plan.door, de = dr.w - 5, dhe = dr.h - 11, ge = plan.gdoor ? plan.gdoor.w - 5 : 0, stone = B(MAT.stone, '#a39c92');
  // a hip-and-gable roof: hipped at the eaves, a gable above; iri — how far in from the end eaves the gable stands
  const iri = K.iri && rf === 'hip' ? ov + 6 : 0, dAl = (x, z) => alongX ? Math.min(x + ov, W + ov - x) : Math.min(z + ov, D + ov - z), dAc = (x, z) => alongX ? Math.min(z + ov, D + ov - z) : Math.min(x + ov, W + ov - x);
  const rd = (x, z) => iri ? (dAl(x, z) >= iri ? dAc(x, z) : Math.min(dAc(x, z), dAl(x, z))) : hip ? Math.min(x + ov, W + ov - x, z + ov, D + ov - z) : alongX ? Math.min(z + ov, D + ov - z) : Math.min(x + ov, W + ov - x);
  // height of the roof at distance d from the eave; a saddle roof lifts its ridge towards the gable ends while the eaves stay level
  const hd = span / 2 + ov, rz = (d, x, z) => { let h = Math.floor(prof(d)); if (sad) { const t = alongX ? Math.abs(x - W / 2) / (W / 2 + ovg) : Math.abs(z - D / 2) / (D / 2 + ovg); h += Math.round(sad * t * t * Math.min(1, d / hd)); } return h; };
  const hgt = (x, z) => rz(rd(x, z), x, z);
  const conc = B(MAT.concrete, '#8d8f92'), inW = (x, z) => x >= 0 && x <= W && z >= 0 && z <= D;
  if (V) villaBody({ w, plan, P, K, R, hf, hp, hg, B, wallOf, ox, oz, bio, trim, inner, ceil, plinth, glass, stone, conc, rid, snowId, corrFl, stepId, rail, rough });
  else if (flat) {
    hf(0, ry, 0, W, ry, D, conc);
    if (K.par === 'batt') {   // battlements
      ring(ry, ry + 2, wall2);
      for (let x = 0; x <= W; x++) if ((x >> 1) % 2 === 0) { hf(x, ry + 3, 0, x, ry + 4, 0, wall2); hf(x, ry + 3, D, x, ry + 4, D, wall2); }
      for (let z = 0; z <= D; z++) if ((z >> 1) % 2 === 0) { hf(0, ry + 3, z, 0, ry + 4, z, wall2); hf(W, ry + 3, z, W, ry + 4, z, wall2); }
    } else if (K.par === 'glass') {   // a thin slab with an overhang, a roof terrace with a glass railing
      hf(-3, ry, -3, W + 3, ry, D + 3, trim); hf(1, ry, 1, W - 1, ry, D - 1, B(MAT.wood, '#a47b52'));
      ring(ry + 1, ry + 4, glass); for (const [x, z] of [[0, 0], [W, 0], [0, D], [W, D]]) hf(x, ry + 1, z, x, ry + 4, z, trim);
    } else if (K.par === 'merlon') {   // a band of glazed tiles and stepped merlons
      ring(ry, ry, tileA); ring(ry + 1, ry + 2, wall2);
      for (let x = 0; x <= W; x++) if (x % 4 < 2) { hp(x, ry + 3, 0, wall2); hp(x, ry + 3, D, wall2); }
      for (let z = 0; z <= D; z++) if (z % 4 < 2) { hp(0, ry + 3, z, wall2); hp(W, ry + 3, z, wall2); }
    } else if (K.par === 'adobe') {   // a thick clay parapet with raised corners
      ring(ry, ry + 2, wall2);
      for (const [x, z] of [[0, 0], [W, 0], [0, D], [W, D]]) { const sx = x ? -1 : 1, sz = z ? -1 : 1; hf(Math.min(x, x + 2 * sx), ry + 3, z, Math.max(x, x + 2 * sx), ry + 3, z, wall2); hf(x, ry + 3, Math.min(z, z + 2 * sz), x, ry + 3, Math.max(z, z + 2 * sz), wall2); hp(x, ry + 4, z, wall2); }
    } else if (K.par === 'plain') ring(ry, ry + 1, wall2);
    else { ring(ry, ry + 1, wall2); ring(ry + 2, ry + 2, trim); }
    if (bio === 1 && K.par !== 'glass') hf(1, ry + 1, 1, W - 1, ry + 1, D - 1, snowId);
    if (K.vigas) for (let x = 3; x < W - 2; x += 4) { hp(x, ry - 2, -1, rail); if (!inWing(x, D + 1)) hp(x, ry - 2, D + 1, rail); }   // roof beams sticking out of the wall
    if (K.penth) {   // a smaller storey set back on the roof ('room'), or a corner tower with merlons ('tower')
      const tw = K.penth === 'tower', x0 = tw ? W - 12 : Math.round(W * .45), x1 = W - (tw ? 1 : 3), z0 = tw ? D - 12 : Math.round(D * .4), z1 = D - (tw ? 1 : 3), h = tw ? 14 : 9;
      hf(x0, ry + 1, z0, x1, ry + h, z1, wall2); hf(x0 + 1, ry + 1, z0 + 1, x1 - 1, ry + h - 1, z1 - 1, 0);
      hf(x0, ry + h + 1, z0, x1, ry + h + (tw ? 1 : 2), z1, wall2); hf(x0 + 1, ry + h + 1, z0 + 1, x1 - 1, ry + h + 2, z1 - 1, 0);
      if (tw) {
        for (let a = 0; a <= 11; a++) if (a % 4 < 2)
          for (const [x, z] of [[x0 + a, z0], [x0 + a, z1], [x0, z0 + a], [x1, z0 + a]]) hp(Math.min(x, x1), ry + h + 2, Math.min(z, z1), wall2);
        for (const [x, z, ax] of [[x0 + 4, z0, 1], [x0, z0 + 4, 0]]) {
          hf(x, ry + 6, z, x + (ax ? 3 : 0), ry + 10, z + (ax ? 0 : 3), glass);
          hp(x, ry + 10, z, wall2); hp(x + (ax ? 3 : 0), ry + 10, z + (ax ? 0 : 3), wall2);
        }
      }
      else { for (let x = x0 + 2; x < x1; x += 4) hp(x, ry + h - 1, z0 - 1, rail); hf(x0 + 3, ry + 3, z0, x0 + 6, ry + 7, z0, glass); for (let y = ry + 1; y <= ry + h + 3; y++) { hp(x0 - 1, y, z0 + 3, rail); hp(x0 - 1, y, z0 + 6, rail); if ((y - ry) % 3 === 0) hf(x0 - 1, y, z0 + 4, x0 - 1, y, z0 + 5, rail); } }   // roof beams, a window, a ladder
    }
    if (K.stair && (gar || plan.wr ? !plan.wl : true)) {   // an outside stair along a side wall up to the roof terrace
      const rt = !gar && !plan.wr, xa = rt ? W + 1 : -3, xo = rt ? W + 3 : -3;
      for (let k = 0; k <= F * fh + 1 && D - 3 - k > 2; k++) { hf(xa, GY, D - 3 - k, xa + 2, GY + k, D - 3 - k, wall); hp(xo, GY + k + 1, D - 3 - k, wall); if (k % 4 === 0) hp(xo, GY + k + 2, D - 3 - k, wall); }
    }
    if (K.dome) {   // a dome on a low drum
      const r = clamp(Math.round(Math.min(W, D) / 5), 4, 7), cx = Math.round(W * .3), cz = D >> 1, dm = B(MAT.plain, plan.roofColor);
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const d = Math.hypot(dx, dz); if (d > r + .3) continue; hf(cx + dx, ry + 1, cz + dz, cx + dx, ry + 2, cz + dz, wall); const h = Math.round(Math.sqrt(Math.max(0, r * r - d * d))); if (h) hf(cx + dx, ry + 3, cz + dz, cx + dx, ry + 2 + h, cz + dz, dm); }
      hf(cx, ry + 3 + r, cz, cx, ry + 4 + r, cz, wall);
    }
  } else {
    let hmax = 0; const bargeId = B(MAT.wood, '#e3c79a'), ex0 = hip || !alongX ? ov : ovg, ez0 = hip || alongX ? ov : ovg, gend = (x, z) => !hip && (alongX ? x === 0 || x === W : z === 0 || z === D);
    for (let z = -ez0; z <= D + ez0; z++) for (let x = -ex0; x <= W + ex0; x++) {
      const d = rd(x, z), hb = rz(d, x, z); let up = 0; if (hb > hmax && inW(x, z)) hmax = hb;
      if (K.up) { const ex = x < 0 ? -x : x > W ? x - W : 0, ez = z < 0 ? -z : z > D ? z - D : 0, m = Math.min(ex, ez); if (m) up = m >= 3 ? K.up + 1 : m >= 2 ? K.up : 1; }   // upturned corners
      const h = hb + up, lo = up + Math.min(hb, d > 0 ? rz(d - 1, x, z) + 1 : hb);
      w.fill(ox + x, ry + lo, oz + z, ox + x, ry + h, oz + z, K.barge && !hip && (alongX ? x === -ex0 || x === W + ex0 : z === -ez0 || z === D + ez0) ? bargeId : rid); if (bio === 1) w.put(ox + x, ry + h + 1, oz + z, snowId);
      if (iri && dAl(x, z) === iri && dAc(x, z) > iri) hf(x, ry + Math.floor(prof(iri - 1)) + 1, z, x, ry + h - 1, z, wall2);   // the small gable of a hip-and-gable roof
      if (h > 0 && (x === 0 || x === W || z === 0 || z === D) && inW(x, z)) {
        if (K.gglass && gend(x, z) && h > 2) { hp(x, ry, z, wall2); hf(x, ry + 1, z, x, ry + h - 1, z, d % 6 === 5 ? trim : glass); }   // a glazed gable
        else hf(x, ry, z, x, ry + h - 1, z, wall2);
      }
    }
    if (sad) for (const e of [0, 1]) { const x = alongX ? (e ? W + ovg : -ovg) : W >> 1, z = alongX ? D >> 1 : e ? D + ovg : -ovg; hf(x, ry + hgt(x, z) + 1, z, x, ry + hgt(x, z) + 3, z, rid); }   // horns
    if (K.ridge) for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) if (hgt(x, z) === hmax) hp(x, ry + hmax + 1, z, dark);   // ridge
    if (K.belv) {   // a square lookout tower over the garden corner with its own little roof
      const x1 = 11, z0 = D - 11, ty = ry + 11;
      hf(0, ry, z0, x1, ty, D, wall2); hf(1, ry + 5, z0 + 1, x1 - 1, ty - 1, D - 1, 0);
      for (const [a, b, c, d] of [[4, z0, 7, z0], [4, D, 7, D], [0, z0 + 4, 0, z0 + 7], [x1, z0 + 4, x1, z0 + 7]]) { hf(a, ry + 6, b, c, ry + 9, d, 0); }
      for (let k = 0; k <= 5; k++) hf(-1 + k, ty + 1 + (k >> 1), z0 - 1 + k, x1 + 1 - k, ty + 1 + (k >> 1), D + 1 - k, rid);
    }
    if (K.okh && !hip) {   // the ridge log runs out over the street gable and ends in a carved head
      const a0 = -ovg - 2, a1 = (alongX ? W : D) + ovg, put = (a, y) => alongX ? hp(a, y, D >> 1, dark) : hp(W >> 1, y, a, dark);
      for (let a = a0; a <= a1; a++) put(a, ry + hmax + 1); put(a0, ry + hmax + 2); put(a0, ry + hmax + 3); put(a0 - 1, ry + hmax + 3);
    }
    if (K.xg && (hip || alongX)) {   // cross gables on the street front: [how many, half width]; their ridges run back into the main roof
      const [n, hw] = K.xg, cs = n === 1 ? [clamp(dr.x + 2, hw + 2, W - hw - 2)] : [Math.round(W * .25), Math.round(W * .75)];
      for (const cx of cs) {
        for (let v = -hw - 1; v <= hw + 1; v++) {
          const x = cx + v, h = hw + 1 - Math.abs(v); if (x < 0 || x > W) continue;
          if (Math.abs(v) <= hw) hf(x, ry, 0, x, ry + h - 1, 0, K.fr && (v === 0 || Math.abs(v) === hw || h === 4) ? frameC : wall2);
          for (let z = -1; z <= D; z++) { if (z >= 0 && h <= hgt(x, z)) break; hp(x, ry + h, z, rid); if (bio === 1) hp(x, ry + h + 1, z, snowId); }
        }
        if (hw >= 5) { hf(cx - 1, ry + 1, 0, cx + 1, ry + Math.min(hw - 2, 5), 0, glass); hf(cx - 1, ry, 0, cx + 1, ry, 0, K.fr ? frameC : trim); }
      }
    }
    if (K.dorm) {   // dormers along the eaves
      const dm = (x0, z0, x1, z1, gx, gz, cx0, cz0, cx1, cz1) => { hf(x0, ry + 1, z0, x1, ry + 5, z1, trim); hf(gx[0], ry + 2, gz[0], gx[1], ry + 4, gz[1], glass); hf(cx0, ry + 6, cz0, cx1, ry + 6, cz1, rid); };
      for (let x = 4; x + 3 <= W - 4; x += 9) { dm(x, -1, x + 3, 0, [x + 1, x + 2], [-1, -1], x - 1, -2, x + 4, 1); if (!inWing(x - 1, D + 1) && !inWing(x + 4, D + 1)) dm(x, D, x + 3, D + 1, [x + 1, x + 2], [D + 1, D + 1], x - 1, D - 1, x + 4, D + 2); }
      if (hip) for (let z = 5; z + 3 <= D - 5; z += 9) { if (!inWing(-1, z - 1) && !inWing(-1, z + 4)) dm(-1, z, 0, z + 3, [-1, -1], [z + 1, z + 2], -2, z - 1, 1, z + 4); if (!gar && !inWing(W + 1, z - 1) && !inWing(W + 1, z + 4)) dm(W, z, W + 1, z + 3, [W + 1, W + 1], [z + 1, z + 2], W - 1, z - 1, W + 2, z + 4); }
    }
    if (K.tent) {   // a small tent roof on a square turret over the top of the roof, a weather vane on it
      const cx = W >> 1, cz = D >> 1, y0 = ry + hgt(cx, cz), gold = B(MAT.plain, '#e8b83a'), on = B(MAT.plain, plan.accent === '#e8b83a' ? '#2f6fb0' : plan.accent || '#2f6fb0');
      hf(cx - 1, y0, cz - 1, cx + 1, y0 + 4, cz + 1, wall);
      [2, 2, 1, 1, 1, 0, 0].forEach((r, i) => hf(cx - r, y0 + 5 + i, cz - r, cx + r, y0 + 5 + i, cz + r, on));
      hp(cx, y0 + 12, cz, gold); hf(cx, y0 + 13, cz, cx + 2, y0 + 13, cz, gold);
    }
    if (K.chim) { // chimney
      const cx = R.int(5, W - 8), cz = R.int(5, D - 8), top = ry + hgt(cx + 1, cz + 1) + 5, br = K.chim === 'rough' ? rough : K.chim === 'white' ? B(MAT.plain, '#f1ece0') : B(MAT.brick, '#8a4a3a');
      hf(cx, ry, cz, cx + 2, top, cz + 2, br); hf(cx + 1, top, cz + 1, cx + 1, top, cz + 1, 0);
    }
  }
  // --- wing roofs: a gable (or a hip) running out from the main block; a wing as tall as the house joins the main roof ---
  for (const g of plan.wings || []) {
    const back = g.side === 'back', left = g.side === 'left', len = back ? g.z1 - g.z0 : g.x1 - g.x0, wid = back ? g.x1 - g.x0 : g.z1 - g.z0, gy = GY + g.F * fh;
    // (u, v): u — outwards from the shared wall, v — across the wing
    const X = (u, v) => back ? g.x0 + v : left ? -u : W + u, Z = (u, v) => back ? D + u : g.z0 + v;
    if (flat) {
      for (let u = 1; u <= len; u++) for (let v = 0; v <= wid; v++) {
        const rim = u === len || v === 0 || v === wid; hp(X(u, v), gy, Z(u, v), conc);
        if (rim) { hp(X(u, v), gy + 1, Z(u, v), K.par === 'glass' ? trim : wall2); if (K.par === 'batt') { hp(X(u, v), gy + 2, Z(u, v), wall2); if (((u + v) >> 1) % 2 === 0) hf(X(u, v), gy + 3, Z(u, v), X(u, v), gy + 4, Z(u, v), wall2); } else if (K.par !== 'glass' && K.par !== 'plain') hp(X(u, v), gy + 2, Z(u, v), K.par ? wall2 : trim); }
        else if (bio === 1) hp(X(u, v), gy + 1, Z(u, v), snowId);
      }
      continue;
    }
    const wd = (u, v) => Math.min(v + ov, wid + ov - v, hip ? len + ov - u : 1e9), wh = (u, v) => Math.floor(prof(wd(u, v)));
    for (let u = 1; u <= len + ov; u++) for (let v = -ov; v <= wid + ov; v++) {
      const h = wh(u, v), x = X(u, v), z = Z(u, v); if (hg(x, gy + h, z) && g.F < F && u <= 1) continue;
      hf(x, gy + Math.min(h, Math.floor(prof(wd(u, v) - 1)) + 1), z, x, gy + h, z, rid); if (bio === 1) hp(x, gy + h + 1, z, snowId);
      if (h > 0 && u <= len && v >= 0 && v <= wid && (v === 0 || v === wid || u === len)) hf(x, gy, z, x, gy + h - 1, z, wall2);
    }
    // the ridge runs on into the main roof until it sinks under it
    if (g.F === F) for (let u = 0; u > -Math.max(W, D); u--) { let any = false; for (let v = -ov; v <= wid + ov; v++) { const h = wh(1, v), x = X(u, v), z = Z(u, v); if (x < -ov || x > W + ov || z < -ov || z > D + ov) continue; if (h > hgt(x, z)) { hp(x, gy + h, z, rid); if (bio === 1) hp(x, gy + h + 1, z, snowId); any = true; } } if (!any) break; }
  }
  // --- details by house type ---
  if (K.eng) {
    const dark = frameC, deck = B(MAT.wood, '#8a6a48'), xr = gar ? W : W + 3;
    // engawa: a wooden gallery around the house
    hfo(-3, GY, -3, xr, GY, -1, deck); hfo(-3, GY, D + 1, xr, GY, D + 3, deck); hfo(-3, GY, -3, -1, GY, D + 3, deck); if (!gar) hfo(W + 1, GY, -3, W + 3, GY, D + 3, deck);
    // a canopy band between the floors
    if (K.band) for (let f = 1; f < F; f++) { const yb = GY + f * fh + 1; for (let z = -4; z <= D + 4; z++) for (let x = -4; x <= W + 4; x++) { const ex = x < 0 ? -x : x > W ? x - W : 0, ez = z < 0 ? -z : z > D ? z - D : 0, d = Math.max(ex, ez); if (d && !inWing(x, z)) hp(x, yb - (d >> 1) + (ex >= 3 && ez >= 3 ? 1 : 0), z, rid); } }
    // gallery posts
    const ptop = F > 1 ? GY + fh - 1 : ry, post = (x, z) => { if (!inWing(x, z)) hf(x, GY + 1, z, x, ptop, z, dark); };
    for (let x = -3; x <= xr; x += 6) { if (x < dr.x - 2 || x > dr.x + 6 + de) post(x, -3); if (!plan.gdoor || x < plan.gdoor.x - 1 || x > plan.gdoor.x + 5 + ge) post(x, D + 3); }
    for (let z = 3; z <= D; z += 6) { post(-3, z); if (!gar) post(W + 3, z); }
  }
  if (st.srub) {   // a log frame: courses of logs, every other one shaded; the logs of the two walls take turns sticking out at a corner
    const c = hex2rgb(plan.wallColor), lo = B(st.mat, rgb2hex(Math.round(c[0] * .72), Math.round(c[1] * .72), Math.round(c[2] * .72))), end = B(MAT.wood, '#d9b98a');
    const x0 = -(plan.wl || 0), x1 = W + (plan.wr || 0), z1 = D + (plan.wb || 0);
    for (let y = GY + 1; y < ry + roofH; y++) if ((y - GY) & 1) for (let z = 0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (hg(x, y, z) === wall) hp(x, y, z, lo);
    const tip = (x, y, z) => { if (!inWing(x, z) && !(gar && x > W && y <= GY + GA.h + 1)) hf(x, y, z, x, y + 1, z, end); };
    if (!V) for (let y = GY + 1; y < ry - 1; y += 2) for (const cx of [0, W]) for (const cz of [0, D]) { if ((y - GY) & 2) tip(cx ? W + 1 : -1, y, cz); else tip(cx, y, cz ? D + 1 : -1); }
  }
  if (K.stepg) {   // stepped gables on the street and garden fronts: they stand above any roof; a hoist beam with a hook at the top
    const sg = Math.min(slope, 22 / (W / 2));
    for (const z of [0, D]) for (let x = 0; x <= W; x++) { if (z && inWing(x, D + 1)) continue; const h = Math.floor((Math.min(x, W - x) + 2) * sg), hs = (Math.floor(h / 3) + 1) * 3; hf(x, ry, z, x, ry + hs, z, wall2); hp(x, ry + hs + 1, z, trim); }
    const cx = W >> 1, top = ry + (Math.floor(Math.floor((cx + 2) * sg) / 3) + 1) * 3;
    hf(cx, top - 3, -3, cx, top - 3, -1, dark); hp(cx, top - 4, -3, B(MAT.metal, '#3a3a40'));
    if (top - ry > 12) { hf(cx - 2, ry + 3, 0, cx + 2, ry + 8, 0, trim); hf(cx - 1, ry + 4, 0, cx + 1, ry + 7, 0, glass); }
  }
  if (K.quoin) for (const cx of [0, W]) for (const cz of [0, D]) for (let y = GY + 1; y < ry; y++) { hp(cx, y, cz, trim); if ((y - GY) % 4 < 2) { const sx = cx ? -1 : 1, sz = cz ? -1 : 1; if (hg(cx + sx, y, cz) === wall || hg(cx + sx, y, cz) === wall2) hp(cx + sx, y, cz, trim); if (hg(cx, y, cz + sz) === wall || hg(cx, y, cz + sz) === wall2) hp(cx, y, cz + sz, trim); } }   // corner stones
  if (K.cb) for (const cx of [0, W]) for (const cz of [0, D]) hf(cx, GY + 1, cz, cx, ry - 1, cz, trim);   // corner boards
  if (K.tw) {
    const cas = !!K.portal, TR = cas ? 5.5 : 4.5, th = ry + (cas ? 9 : 8), cr = cas ? 6.8 : 5.9, ch = cas ? 10 : 13, flagC = B(MAT.fabric, R.pick(['#c8372d', '#2f5fa8', '#e8b83a', '#3f8a4a']));
    for (const [tx, tz] of K.tw) {
      const cx = tx * W, cz = tz * D;
      if (gar && cx === W && cz === 0) continue;
      for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
        const d = Math.hypot(dx, dz), X = cx + dx, Z = cz + dz, ins = X > 0 && X < W && Z > 0 && Z < D;
        if (d <= TR) for (let y = GY; y <= th; y++) if (!ins || y > ry) hp(X, y, Z, wall);
        for (let k = 0; k < ch; k++) if (d <= cr * (1 - k / ch)) hp(X, th + 1 + k, Z, rid);     // cone
      }
      if (cas) {
        for (let y = th + 3; y <= th + 9; y += 3) { hp(cx - 5, y, cz, 0); hp(cx + 5, y, cz, 0); hp(cx, y, cz - 5, 0); hp(cx, y, cz + 5, 0); }   // arrow slits
        hf(cx, th + 11, cz, cx, th + 16, cz, B(MAT.metal, '#3a3a40')); hf(cx + 1, th + 14, cz, cx + 3, th + 16, cz, flagC);
      } else {   // a turret: a window on every storey, a band under the cone, a spire
        const sx = tx ? 1 : -1, sz = tz ? 1 : -1;
        for (let f = 0; f <= F; f++) { const y = f < F ? GY + f * fh + 5 : ry + 1, y1 = f < F ? y + 5 : th - 1; if (y1 < y) continue; hf(cx - 1, y, cz + 4 * sz, cx + 1, y1, cz + 4 * sz, glass); hf(cx + 4 * sx, y, cz - 1, cx + 4 * sx, y1, cz + 1, glass); }
        for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { const d = Math.hypot(dx, dz); if (d <= TR + .8 && d > TR - 1 && !(cx + dx > 0 && cx + dx < W && cz + dz > 0 && cz + dz < D)) hp(cx + dx, th, cz + dz, trim); }
        hf(cx, th + ch + 1, cz, cx, th + ch + 3, cz, B(MAT.metal, '#3a3a40'));
      }
    }
  }
  if (K.portal) {
    const flagC = B(MAT.fabric, R.pick(['#c8372d', '#2f5fa8', '#e8b83a', '#3f8a4a']));
    // entrance portal and banners
    hf(dr.x - 2, GY + 1, -1, dr.x - 1, GY + 13 + dhe, -1, plinth); hf(dr.x + 5 + de, GY + 1, -1, dr.x + 6 + de, GY + 13 + dhe, -1, plinth); hf(dr.x - 2, GY + 12 + dhe, -1, dr.x + 6 + de, GY + 14 + dhe, -1, plinth);
    for (const x of [dr.x - 2, dr.x + 2, dr.x + 6 + de]) hf(x, GY + 15 + dhe, -1, x, GY + 16 + dhe, -1, plinth);
    for (const x of [dr.x - 5, dr.x + 8 + de]) { let ok = true; for (let y = GY + 5; y <= GY + 12; y++) for (let a = 0; a < 2; a++) if (hg(x + a, y, 0) !== wall) ok = false; if (ok) hf(x, GY + 5, -1, x + 1, GY + 12, -1, flagC); }
  }
  if (K.tiles) {   // a portal of glazed tiles around the door, two colours in a checker
    for (let y = GY + 1; y <= GY + 14 + dhe; y++) for (let x = dr.x - 2; x <= dr.x + 6 + de; x++) if (x < dr.x || x > dr.x + 4 + de || y > GY + 11 + dhe || (y === GY + 11 + dhe && (x === dr.x || x === dr.x + 4 + de))) hp(x, y, -1, (x + y) & 1 ? tileA : tileW);
    for (const x of [dr.x - 2, dr.x + 2, dr.x + 6 + de]) hp(x, GY + 15 + dhe, -1, tileA);
  }
  if (K.cols) {   // a portico: columns as tall as two storeys, an entablature and a pediment
    const col = B(MAT.marble, '#f4f1ea'), pt = GY + Math.min(F, 2) * fh - 1, xa = Math.max(1, dr.x - 9), xb = Math.min(W - 2, dr.x + 12 + de);
    hf(xa - 1, GY, -7, xb + 2, GY, -1, stone); hf(xa - 1, pt, -7, xb + 2, pt + 1, -1, col); hf(xa - 1, pt + 2, -5, xb + 2, pt + 2, -1, rid);
    for (const x of [xa, dr.x - 3, dr.x + 6 + de, xb]) if (x >= xa && x <= xb) hf(x, GY + 1, -6, x + 1, pt - 1, -5, col);
    for (let k = 0; xa - 1 + 2 * k <= xb + 2 - 2 * k; k++) hf(xa - 1 + 2 * k, pt + 2 + k, -7, xb + 2 - 2 * k, pt + 2 + k, -6, col);
  }
  if (K.ver) {   // a veranda along the front: a lean-to roof on posts or on masonry arches
    const arch = K.ver === 'arch', pc = arch ? wall : trim, xs = (K.tw || []).some(t => !t[0] && !t[1]) ? 6 : 0, xe = (K.tw || []).some(t => t[0] && !t[1]) ? W - 6 : W;
    hf(xs, GY, -5, xe, GY, -1, arch ? stone : B(MAT.wood, '#a47b52')); hf(xs - 1, GY + 12, -6, xe + 1, GY + 12, -5, rid); hf(xs - 1, GY + 13, -4, xe + 1, GY + 13, -1, rid);
    const n = Math.max(2, Math.round((xe - xs) / 7)), xp = [];
    for (let i = 0; i <= n; i++) { let x = Math.round(xs + i * (xe - xs) / n); if (x > dr.x - 3 && x < dr.x + 2) x = dr.x - 2; else if (x >= dr.x + 2 && x < dr.x + 7 + de) x = dr.x + 6 + de; if (!xp.includes(x)) xp.push(x); }
    for (const x of [dr.x - 2, dr.x + 6 + de]) if (!xp.includes(x) && x >= xs && x <= xe) xp.push(x);
    xp.sort((a, b) => a - b);
    xp.forEach((x, i) => {
      hf(x, GY + 1, -5, x, GY + 11, -5, pc);
      const nx = xp[i + 1]; if (nx == null) return;
      if (arch) { hp(x + 1, GY + 11, -5, pc); hp(nx - 1, GY + 11, -5, pc); if (nx - x > 5) { hp(x + 1, GY + 10, -5, pc); hp(nx - 1, GY + 10, -5, pc); hp(x + 2, GY + 11, -5, pc); hp(nx - 2, GY + 11, -5, pc); } }
      if (K.rail && !(x >= dr.x - 2 && nx <= dr.x + 6 + de)) { hf(x + 1, GY + 4, -5, nx - 1, GY + 4, -5, pc); for (let a = x + 2; a < nx; a += 2) hf(a, GY + 1, -5, a, GY + 3, -5, pc); }
    });
  }
  if (K.lamp) { const gl = B(MAT.glow, K.lamp), lz = K.eng ? -6 : -1; for (const x of K.eng ? [dr.x - 2, dr.x + 6 + de] : [dr.x - 3, dr.x + 7 + de]) { hf(x, GY + 8, lz, x, GY + 9, lz, gl); hp(x, GY + 10, lz, dark); } }   // lanterns at the door
  if (K.kryl) {   // a porch on four posts under its own gable, with railings at the sides
    const wd = B(MAT.wood, '#8f6a44'), cx = dr.x + 2;
    hf(dr.x - 2, GY, -6, dr.x + 6 + de, GY, -1, wd);
    for (const x of [dr.x - 2, dr.x + 6 + de]) { for (const z of [-6, -1]) hf(x, GY + 1, z, x, GY + 11, z, wd); hf(x, GY + 4, -5, x, GY + 4, -2, wd); for (let z = -4; z <= -2; z += 2) hf(x, GY + 1, z, x, GY + 3, z, wd); }
    for (let v = -6; v <= 6; v++) hf(cx + v, GY + 12 + ((6 - Math.abs(v)) >> 1), -7, cx + v, GY + 12 + ((6 - Math.abs(v)) >> 1), -1, rid);
    for (let v = -4; v <= 4; v++) hf(cx + v, GY + 12, -6, cx + v, GY + 11 + ((6 - Math.abs(v)) >> 1), -6, wd);
  }
  // --- porch with a canopy ---
  hf(dr.x - 2, GY, -5, dr.x + 6 + de, GY, -1, stone);
  if (!V && !K.portal && !K.tiles && !K.cols && !K.ver && !K.kryl && !(K.balc && F > 1)) {
    if (!K.eng) hf(dr.x - 3, GY + 13, -6, dr.x + 7 + de, GY + 13, -1, flat ? trim : rid);
    const pc = K.eng ? frameC : trim, pt = K.eng ? (F > 1 ? GY + fh - 2 : ry) : GY + 12;
    hf(dr.x - 2, GY + 1, -5, dr.x - 2, pt, -5, pc); hf(dr.x + 6 + de, GY + 1, -5, dr.x + 6 + de, pt, -5, pc);
  }
  // --- garage ---
  if (gar) {
    const g0 = W, g1 = W + gar, gz = GA.d, gh = GA.h;
    hf(g0, GY, 0, g1, GY, gz, B(MAT.concrete, '#a5a5a0'));
    hf(g0, GY + 1, 0, g1, GY + gh, 0, wall); hf(g0, GY + 1, gz, g1, GY + gh, gz, wall); hf(g1, GY + 1, 0, g1, GY + gh, gz, wall);
    hf(g0, GY, 0, g1, GY, 0, plinth); hf(g1, GY, 0, g1, GY, gz, plinth); hf(g0, GY, gz, g1, GY, gz, plinth);
    hf(g0, GY + gh + 1, 0, g1, GY + gh + 1, gz, B(MAT.concrete, '#8d8f92')); hf(g0, GY + gh + 2, 0, g1, GY + gh + 2, 0, trim); hf(g1, GY + gh + 2, 0, g1, GY + gh + 2, gz, trim); hf(g0, GY + gh + 2, gz, g1, GY + gh + 2, gz, trim);
    hf(g0 + GA.di, GY + 1, 0, g1 - GA.di, GY + GA.dh, 0, 0);
    hf(g0 + 4, GY + 1, gz, g0 + 8, GY + 11, gz, 0);
    hf(g1, GY + 6, 10, g1, GY + 9, 18, glass);
    w.fill(ox + g0 + 2, GY - 1, 0, ox + g1 - 2, GY - 1, oz - 1, B(MAT.concrete, '#b3b1aa'));
  }
  // --- balconies: the one law of every house (36_detail.js Detail.balcony); every window of an upper storey is a place for one.
  // Before the rain, so that no pipe comes down through a deck ---
  let balc = null;
  if (typeof Detail !== 'undefined') {
    const faces = [], Rb = DETAIL_ST[V ? 'modern' : DETAIL_CUL[K.cul]] || DETAIL_ST.euro, rk = Rb.bal ? Rb.bal[2] : 1;
    // (a villa opens every wide window of its upper storeys onto a balcony where one fits)
    plan.floors.forEach((fl, f) => { if (!f) return; const y = GY + f * fh + 1;
      for (const wn of fl.wins) { if (wn.arch) continue; const onX = wn.ax === 'x', out = wn.o || (onX ? (wn.z === 0 ? -1 : 1) : (wn.x === 0 ? -1 : 1));
        const C = onX ? (a, d) => [wn.x + a, wn.z + out * d] : (a, d) => [wn.x + out * d, wn.z + a], wall = a => { const c = C(a, 0); return !!hg(c[0], y, c[1]); };
        let lo = 0, hi = wn.w - 1; while (lo > -8 && wall(lo - 1)) lo--; while (hi < wn.w + 7 && wall(hi + 1)) hi++;
        faces.push({ C, w: wn.w, y, sy: y + wn.sill, fh, lo, hi, dw: hmB.dw, dh: hmB.dh, f, ax: wn.ax, wn, k: !V && K.balc && onX && wn.z === 0 && f === 1 ? 2 : !V && K.bal && wn.h >= vs(8) && !wn.o ? 1 : V && wn.w >= 8 ? 2 : 0 }); } });
    const site = { air: (x, y, z) => !hg(x, y, z), over: (x, z) => w.inb(ox + x, GY, oz + z),
      room: (e, a, y) => { for (let t = 1; t <= 2; t++) { const c = e.C(a, -t), c2 = e.C(a, -t - 1); if (hg(c[0], y, c[1])) continue;
        if (!hg(c[0], y - 1, c[1]) || !hg(c2[0], y - 1, c2[1])) return 0; for (let yy = y; yy < y + BALC.door; yy++) if (hg(c[0], yy, c[1]) || hg(c2[0], yy, c2[1])) return 0; return t; } return 0; },
      box: (x0, y0, z0, x1, y1, z1, id) => hf(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id) };
    balc = Detail.balcony({ site, faces, R: Rb, seed: plan.seed, I: { deck: rk === 4 ? stepId : rk === 3 ? B(MAT.stone, '#c9c5bd') : B(MAT.stone, '#b7b0a4'), rail: rk === 4 ? rail : B(MAT.metal, '#2a2a2e'), glass, wall: wallOf(1) } });
    // its doors are doors of the house: a glass leaf that opens, a way the furniture keeps free (45_furnish.js)
    if (balc) { balc.xd = []; for (const q of balc.large) { const e = faces[q.n]; for (const a of q.da) balc.xd.push(e.ax === 'x' ? { f: e.f, ax: 'x', x: e.wn.x + a, z: e.wn.z, w: q.dw, h: q.dh } : { f: e.f, ax: 'z', x: e.wn.x, z: e.wn.z + a, w: q.dw, h: q.dh }); } }
  }
  // --- the finish: the one law of rain of every house (36_detail.js Detail.rain): gutters, downpipes, rain chains, spouts ---
  let fin = null;
  if (!V && typeof Detail !== 'undefined') {
    const wgs = plan.wings || [], m = ov + 1, eo = hip ? m : ovg, eaves = [];
    const free = (x, z, e) => { for (const g of wgs) if (g !== e.g && x >= g.x0 - m && x <= g.x1 + m && z >= g.z0 - m && z <= g.z1 + m) return false; return !e.g || !(x >= -m && x <= W + m && z >= -m && z <= D + m); };
    const S = [[(a, d) => [a, -d], W], [(a, d) => [W + d, a], D], [(a, d) => [a, D + d], W], [(a, d) => [-d, a], D]];
    for (let i = 0; i < 4; i++) if (flat || hip || (i & 1 ? !alongX : alongX)) eaves.push({ C: S[i][0], a0: -eo, a1: S[i][1] + eo, c0: hip ? -ov : -ovg, c1: S[i][1] + (hip ? ov : ovg), w0: 0, w1: S[i][1], y: ry, ov: flat ? 0 : ov, flat, back: i === 2, side: i & 1, corner: !(i & 1) || !hip });
    if (!flat) for (const g of wgs) {
      const back = g.side === 'back', left = g.side === 'left', len = back ? g.z1 - g.z0 : g.x1 - g.x0, wid = back ? g.x1 - g.x0 : g.z1 - g.z0, gy = GY + g.F * fh;
      const X = (u, v) => back ? g.x0 + v : left ? -u : W + u, Z = (u, v) => back ? D + u : g.z0 + v;
      for (const hi of [0, 1]) eaves.push({ C: (a, d) => [X(a, hi ? wid + d : -d), Z(a, hi ? wid + d : -d)], a0: ov + 2, a1: len + (hip ? m : ov), c0: len + ov, c1: len + ov, w0: 1, w1: len, y: gy, ov, g, corner: 1 });
      if (hip) eaves.push({ C: (a, d) => [X(len + d, a), Z(len + d, a)], a0: -m, a1: wid + m, c0: -ov, c1: wid + ov, w0: 0, w1: wid, y: gy, ov, g });
    }
    const wood = K.barge || K.okh, gut = wood ? B(MAT.wood, '#5a4632') : B(MAT.metal, '#4a4d52'), scup = K.par === 'batt' || K.par === 'merlon';
    for (const e of eaves) { e.up = !!K.up; e.scup = scup; e.top = e.y; }
    // the answers of this house to the law: its blocks
    const site = { air: (x, y, z) => !hg(x, y, z), eave: (e, x, z) => { for (let y = e.y; y < e.y + 8; y++) if (hg(x, y, z)) return y; return null; }, wall: (e, a, y) => { const q = e.C(a, 0), id = hg(q[0], y, q[1]); return !!id && w.pm[id] !== MAT.glass; }, free,
      base: (e, x, z) => hg(x, GY, z) ? GY + 1 : GY, box: (x0, y0, z0, x1, y1, z1, id) => hf(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id) };
    fin = Detail.rain({ site, eaves, R: DETAIL_ST[DETAIL_CUL[K.cul]] || DETAIL_ST.euro, seed: plan.seed, whole: true, I: { gut, pipe: gut, spout: K.vigas ? rail : stone } });
  }
  // --- lot ---
  R = sub(1);
  const res = new Uint8Array(SX * SZ);
  const mark = (x0, z0, x1, z1) => { for (let z = Math.max(0, z0); z <= Math.min(SZ - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(SX - 1, x1); x++) res[z * SX + x] = 1; };
  const isFree = (x0, z0, x1, z1) => { if (x0 < 4 || z0 < 4 || x1 > SX - 5 || z1 > SZ - 5) return false; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (res[z * SX + x]) return false; return true; };
  // what the lot keeps for a way over its ground (meta.ways, rectangles of cells): the path from the gate to the door, the driveway,
  // the step of the garden door, the back gate, the ground before the door of an outbuilding. Nothing that is set down in the yard
  // afterwards stands there (yardWay, yardFree: 45_furnish.js)
  const ways = [], way = (x0, z0, x1, z1) => { ways.push([x0, z0, x1, z1]); };
  const pad = K.pad || 3;
  mark(ox - pad, oz - 7, ox + W + gar + pad, oz + D + pad);
  if (balc) for (const q of balc.large) mark(ox + q.x0 - 3, oz + q.z0 - 3, ox + q.x1 + 3, oz + q.z1 + 3);   // nothing is planted under or through a deck
  for (const g of plan.wings || []) mark(ox + g.x0 - 3, oz + g.z0 - 3, ox + g.x1 + 3, oz + g.z1 + 3);
  const px = ox + dr.x + 2;
  w.fill(px - 3, GY - 1, 0, px + 3, GY - 1, oz - 6, B(MAT.stone, '#bdb5a6')); mark(px - 4, 0, px + 4, oz); way(px - 4, 0, px + 4, oz - 1);
  if (gar) { mark(ox + W, 0, ox + W + gar, oz); way(ox + W, 0, ox + W + gar, oz - 1); }
  if (plan.gdoor) way(ox + plan.gdoor.x - 1, oz + D + 1, ox + plan.gdoor.x + 5 + ge, oz + D + 4);
  if (K.gate) {   // a roofed garden gate over the path: two posts, a tie beam, a small gabled roof
    const post = B(MAT.wood, '#5a4030'), tile = B(MAT.plain, '#3a4048');
    for (const x of [px - 5, px + 4]) w.fill(x, GY, 10, x + 1, GY + 13, 11, post);
    w.fill(px - 7, GY + 12, 10, px + 7, GY + 13, 11, post);
    w.fill(px - 8, GY + 14, 8, px + 8, GY + 14, 13, tile); w.fill(px - 8, GY + 15, 9, px + 8, GY + 15, 12, tile); w.fill(px - 7, GY + 16, 10, px + 7, GY + 16, 11, tile);
    mark(px - 7, 9, px + 7, 12);
  }
  let backZ = oz + D + wb, terr = null, pool = null;
  if (P.terrace && !(V && V.deck)) {
    const td = [9, 14, 20][G], x0 = ox + 2, x1 = ox + W - 2;
    hfo(2, GY, D + 1, W - 2, GY, D + td, B(MAT.wood, '#a47b52')); mark(x0 - 1, oz + D + 1, x1 + 1, oz + D + td + 2); backZ = Math.max(backZ, oz + D + td); terr = { x0, z0: oz + D + 1 };
  } else if (plan.gdoor) hf(plan.gdoor.x - 1, GY, D + 1, plan.gdoor.x + 5 + ge, GY, D + 3, stone);
  const bw = (plan.wings || []).filter(g => g.side === 'back');
  if (K.wg === 'court' && bw.length === 2) {   // a paved courtyard between the two wings with a fountain in the middle
    const a = Math.min(bw[0].x1, bw[1].x1), b = Math.max(bw[0].x0, bw[1].x0), zd = Math.min(bw[0].z1, bw[1].z1), cx = (a + b) >> 1, cz = D + ((zd - D) >> 1) + 1, wat = B(MAT.water, '#3fb6e0');
    hf(a + 1, GY, D + 1, b - 1, GY, zd, B(MAT.tile, '#d9c9a8'));
    if (b - a >= 12) { for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const d = Math.hypot(dx, dz); if (d <= 3.6) hp(cx + dx, GY + 1, cz + dz, d > 2.5 ? stone : wat); } hf(cx, GY + 1, cz, cx, GY + 3, cz, stone); hp(cx, GY + 4, cz, wat); }
    mark(ox + a, oz + D + 1, ox + b, oz + zd + 2); backZ = Math.max(backZ, oz + zd);
  }
  R = sub(2);
  if (V && V.pool) pool = { x0: ox + V.pool.x0, z0: oz + V.pool.z0, x1: ox + V.pool.x1, z1: oz + V.pool.z1 };   // the pool of a villa lies in its court
  else if (P.pool && G) {
    const pd = G === 2 ? R.int(22, 28) : 18, pw = Math.min(R.int(34, 46), SX - 24);
    const z0 = backZ + 7, z1 = z0 + pd - 1, x0 = P.lot ? R.int(10, Math.max(10, SX - pw - 10)) : clamp(ox + R.int(-6, Math.max(-6, W - pw + 6)), 10, SX - pw - 10), x1 = x0 + pw - 1;   // across the lot the pool lies where the lot seed puts it, behind whatever house stands there
    if (z1 < SZ - 8) {
      const tile = B(MAT.tile, '#8fd3e8'), cop = B(MAT.stone, '#d9d2c4'), wat = B(MAT.water, '#3fb6e0');
      w.fill(x0 - 3, GY - 1, z0 - 3, x1 + 3, GY - 1, z1 + 3, cop);
      w.fill(x0 - 1, GY - 8, z0 - 1, x1 + 1, GY - 1, z1 + 1, tile);
      w.fill(x0, GY - 7, z0, x1, GY - 2, z1, wat); w.fill(x0, GY - 1, z0, x1, GY - 1, z1, 0);
      for (let k = 1; k <= 6; k++) w.fill(x0 + k - 1, GY - 7, z0, x0 + k - 1, GY - 1 - k, z0 + 4, tile);
      mark(x0 - 5, z0 - 5, x1 + 5, z1 + 5); pool = { x0, z0, x1, z1 };
    }
  }
  const bx = SX >> 1;   // back gate: beyond it, a path to the water or into the forest
  mark(bx - 3, SZ - 9, bx + 3, SZ - 1); way(bx - 3, SZ - 9, bx + 3, SZ - 1);
  // --- a pond: an uneven oval with a shallow edge, pebbles and reeds on the bank, water lilies ---
  let pond = null;
  const mkPond = (cx, cz, rx, rz) => {
    const wat = B(MAT.water, '#3f9fc0'), mud = B(MAT.dirt, '#4e4436'), reed = B(MAT.leaves, '#5f9a3a'), cat = B(MAT.wood, '#5a3a22'), lily = B(MAT.leaves, '#4f9a3c'), sand = B(MAT.sand, '#d8c9a0');
    const peb = ['#9a968e', '#b5b0a6', '#7f7b75'].map(c => B(MAT.stone, c)), p1 = R() * TAU, p2 = R() * TAU, ex = Math.ceil(rx * 1.25) + 2, ez = Math.ceil(rz * 1.25) + 2;
    for (let z = cz - ez; z <= cz + ez; z++) for (let x = cx - ex; x <= cx + ex; x++) {
      const a = Math.atan2((z - cz) / rz, (x - cx) / rx), d = Math.hypot((x - cx) / rx, (z - cz) / rz) / (1 + .13 * Math.sin(a * 3 + p1) + .07 * Math.sin(a * 5 + p2)), r = R();
      if (d < 1) {
        const dp = d < .5 ? 3 : d < .8 ? 2 : 1;
        w.put(x, GY - 1, z, 0); w.fill(x, GY - 1 - dp, z, x, GY - 2, z, wat); w.put(x, GY - 2 - dp, z, dp === 1 ? sand : mud);
        if (d < .85 && r < .045) { w.put(x, GY - 1, z, lily); if (r < .015) w.put(x, GY, z, B(MAT.petal, r < .008 ? '#f7a8c8' : '#ffffff')); }
      } else if (d < 1.24) {
        if (r < .5) { w.put(x, GY - 1, z, peb[Math.floor(r * 6)]); if (r < .07) w.put(x, GY, z, peb[1]); }
        else if (r > .9) { const h = 1 + Math.floor((r - .9) * 30); w.fill(x, GY, z, x, GY + h - 1, z, reed); if (r > .96) w.put(x, GY + h, z, cat); }
        else w.put(x, GY - 1, z, sand);
      }
    }
    mark(cx - ex, cz - ez, cx + ex, cz + ez); pond = { x0: cx - ex + 2, z0: cz - ez + 2, x1: cx + ex - 2, z1: cz + ez - 2, cx, cz };
  };
  // --- outbuildings: a garden house, a fishing hut, a bathhouse, a greenhouse, a gazebo, a panoramic house. The door looks at the street side (-z) ---
  const OUT_KEYS = ['shed', 'hut', 'bath', 'green', 'gazebo'];
  // outbuildings share the metrics of the house (HM): k × the size, its doors, a wall one cell taller than a door
  const OM = outM(P), ok1 = v => Math.round(v * OM.k), odw = OM.dw - 1;
  const outs = [], xdoors = [], OUT_SIZE = { shed: [27, 20], hut: [16, 14], bath: [21, 16], green: [18, 25], gazebo: [18, 18], glass: [36, 24] };
  const plank = B(MAT.wood, '#a47b52');
  const mkOut = (k, x0, z0, bw = OUT_SIZE[k][0], bd = OUT_SIZE[k][1]) => {
    const x1 = x0 + bw, z1 = z0 + bd, wh = OM.dh + 1, yt = GY + wh;
    if (k === 'glass') {
      // A panoramic house: every wall is glass from the floor to the ceiling. Thin dark posts stand PANE cells apart (the sizes are multiples of it),
      // a flat slab with an overhang floats on top, a deck runs around; the glass door sits in the middle bay of the street side.
      const PANE = 6, fr = B(MAT.plain, '#2f343c'), slab = B(MAT.plain, '#f1eee6'), deck = B(MAT.wood, '#8f6a48'), fl = B(MAT.wood, '#d9c3a0'), top = yt + 1, dx = x0 + (Math.floor(bw / PANE / 2) * PANE) + 1;
      w.fill(x0 - 2, GY, z0 - 4, x1 + 2, GY, z1 + 2, deck); w.fill(x0, GY, z0, x1, GY, z1, fl);
      for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) { w.fill(a, GY + 1, b, c, top, d, glass); w.fill(a, top, b, c, top, d, fr); }
      for (let x = x0; x <= x1; x += PANE) for (const z of [z0, z1]) w.fill(x, GY + 1, z, x, top, z, fr);
      for (let z = z0; z <= z1; z += PANE) for (const x of [x0, x1]) w.fill(x, GY + 1, z, x, top, z, fr);
      w.fill(x0 - 3, top + 1, z0 - 4, x1 + 3, top + 1, z1 + 3, slab);
      for (const [a, b, c, d] of [[x0 - 3, z0 - 4, x1 + 3, z0 - 4], [x0 - 3, z1 + 3, x1 + 3, z1 + 3], [x0 - 3, z0 - 4, x0 - 3, z1 + 3], [x1 + 3, z0 - 4, x1 + 3, z1 + 3]]) w.fill(a, top + 1, b, c, top + 1, d, fr);
      w.fill(dx, GY + 1, z0, dx + odw, GY + OM.dh, z0, 0); xdoors.push([OM.glass, dx, GY + 1, z0, 0]); way(dx - 1, z0 - 6, dx + odw + 1, z0 - 1);
      w.fill(dx - 1, GY, z0 - 6, dx + odw + 1, GY, z0 - 5, stone);
      mark(x0 - 4, z0 - 7, x1 + 4, z1 + 4); outs.push({ k, x0, z0, x1, z1, h: wh + 1, rh: 1, wm: MAT.glass, wc: '#c4ecfa', rm: MAT.plain, rc: '#f1eee6' }); return;
    }
    if (k === 'gazebo') {
      const wd = B(MAT.wood, '#f1ece0'), rf = B(MAT.roof, plan.roofColor), mx = (x0 + x1) >> 1;
      w.fill(x0, GY, z0, x1, GY, z1, plank); w.fill(mx - 2, GY, z0 - 2, mx + 2, GY, z0 - 1, plank);
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [mx - 3, z0], [mx + 3, z0], [mx, z1], [x0, (z0 + z1) >> 1], [x1, (z0 + z1) >> 1]]) w.fill(x, GY + 1, z, x, yt, z, wd);
      for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { if (z === z0 && Math.abs(x - mx) < 3) continue; w.put(x, GY + 3, z, wd); if ((x - x0) % 2 === 0) w.fill(x, GY + 1, z, x, GY + 2, z, wd); }
      for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { w.put(x, GY + 3, z, wd); if ((z - z0) % 2 === 0) w.fill(x, GY + 1, z, x, GY + 2, z, wd); }
      w.fill(x0, yt, z0, x1, yt, z0, wd); w.fill(x0, yt, z1, x1, yt, z1, wd); w.fill(x0, yt, z0, x0, yt, z1, wd); w.fill(x1, yt, z0, x1, yt, z1, wd);
      for (let i = -2, y = yt + 1; i <= bw >> 1; y++, i += 2) { w.fill(x0 + i, y, z0 + i, x1 - i, y, z1 - i, rf); if (x1 - i - (x0 + i) > 3) w.fill(x0 + i + 2, y, z0 + i + 2, x1 - i - 2, y, z1 - i - 2, 0); }
      w.fill(mx, yt + 2 + (bw >> 2), (z0 + z1) >> 1, mx, yt + 5 + (bw >> 2), (z0 + z1) >> 1, wd);
      mark(x0 - 3, z0 - 4, x1 + 3, z1 + 3); outs.push({ k, x0, z0, x1, z1, h: wh, rh: 5, wm: MAT.wood, wc: '#f1ece0', rm: MAT.roof, rc: plan.roofColor }); return;
    }
    const logs = B(MAT.wood, '#9a6e44'), frame = B(MAT.plain, '#f1ece0');
    const S = { shed: [wall, plank, rid, trim, st.mat, plan.wallColor, MAT.roof, plan.roofColor], hut: [B(MAT.wood, '#7a5a3a'), B(MAT.wood, '#8a6a48'), B(MAT.roof, '#4a5a52'), dark, MAT.wood, '#7a5a3a', MAT.roof, '#4a5a52'],
      bath: [logs, plank, B(MAT.roof, '#5a3a2a'), dark, MAT.wood, '#9a6e44', MAT.roof, '#5a3a2a'], green: [glass, B(MAT.stone, '#bdb5a6'), glass, frame, MAT.glass, '#c4ecfa', MAT.glass, '#c4ecfa'] }[k];
    const wl2 = S[0], rf = S[2], tr2 = S[3], gr = k === 'green', dx = k === 'hut' || k === 'bath' ? x0 + 3 : x0 + ((bw - 4) >> 1);
    w.fill(x0, GY, z0, x1, GY, z1, S[1]);
    for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) { w.fill(a, GY + 1, b, c, yt, d, wl2); w.fill(a, GY, b, c, GY, d, gr ? frame : plinth); w.fill(a, yt, b, c, yt, d, tr2); }
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) w.fill(x, GY + 1, z, x, yt, z, tr2);
    if (k === 'bath') for (let y = GY + 3; y < yt; y += 3) { w.fill(x0, y, z0, x1, y, z0, tr2); w.fill(x0, y, z1, x1, y, z1, tr2); w.fill(x0, y, z0, x0, y, z1, tr2); w.fill(x1, y, z0, x1, y, z1, tr2); }
    // a gable roof: the ridge runs along the longer side (along z for the greenhouse)
    const along = gr, c = along ? bw : bd, a0 = along ? z0 : x0, a1 = along ? z1 : x1, c0 = along ? x0 : z0, ov = gr ? 0 : 2, sl = gr ? .7 : .6;
    const pt = (a, v, y, id) => along ? w.put(c0 + v, y, a, id) : w.put(a, y, c0 + v, id);
    for (let v = -ov; v <= c + ov; v++) { const h = Math.floor(Math.min(v + ov, c + ov - v) * sl);
      for (let a = a0 - ov; a <= a1 + ov; a++) pt(a, v, yt + 1 + h, gr && ((a - a0) % 5 === 0 || v === c >> 1) ? frame : rf);
      if (v >= 0 && v <= c) for (let y = yt + 1; y <= yt + h; y++) { pt(a0, v, y, gr && v !== c >> 1 ? glass : wl2 === glass ? frame : wl2); pt(a1, v, y, gr && v !== c >> 1 ? glass : wl2 === glass ? frame : wl2); } }
    if (gr) for (let z = z0 + 5; z < z1; z += 5) { w.fill(x0, GY + 1, z, x0, yt, z, frame); w.fill(x1, GY + 1, z, x1, yt, z, frame); }
    // the door and a small porch
    w.fill(dx, GY + 1, z0, dx + odw, GY + OM.dh, z0, 0); xdoors.push([gr ? OM.glass : OM.door, dx, GY + 1, z0, 0]); way(dx - 1, z0 - 5, dx + odw + 1, z0 - 1);
    w.fill(dx - 1, GY, z0 - (k === 'hut' ? 4 : 2), (k === 'hut' ? x1 : dx + odw + 1), GY, z0 - 1, k === 'shed' || gr ? stone : plank);
    if (!gr) {   // windows: next to the door, in the back wall and in a side wall
      if (x1 - dx - 5 >= 7) w.fill(dx + 8, GY + 6, z0, Math.min(dx + 12, x1 - 2), GY + 9, z0, glass);
      const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1; if (k !== 'bath') w.fill(mx - 2, GY + 6, z1, mx + 2, GY + 9, z1, glass); w.fill(k === 'bath' ? x0 : x1, GY + (k === 'bath' ? 8 : 6), mz - 1, k === 'bath' ? x0 : x1, GY + 9, mz + (k === 'bath' ? 1 : 2), glass);
    }
    if (k === 'shed' && x1 - dx - 5 >= 7) {   // a flower box under the window
      for (let x = dx + 8; x <= Math.min(dx + 12, x1 - 2); x++) { w.put(x, GY + 4, z0 - 1, boxId); w.put(x, GY + 5, z0 - 1, R() < .6 ? B(MAT.petal, R.pick(fcols)) : stemId); }
    } else if (k === 'hut') {   // fishing rods at the wall, a barrel, a landing net
      for (const z of [z0 + 2, z0 + 5]) { w.fill(x1 + 1, GY, z, x1 + 1, GY + 13, z, dark); w.put(x1 + 1, GY + 14, z, B(MAT.plain, '#e8e4da')); }
      w.fill(x0 + 9, GY + 1, z0 - 3, x0 + 10, GY + 3, z0 - 2, logs); w.fill(x0 + 9, GY + 4, z0 - 3, x0 + 10, GY + 4, z0 - 2, B(MAT.water, '#3f9fc0'));
    } else if (k === 'bath') {   // a stone chimney, a tub of cold water and a bench at the wall
      const cs = B(MAT.stone, '#8b8681'); w.fill(x1 - 4, yt + 1, z1 - 4, x1 - 3, yt + 9, z1 - 3, cs);
      w.fill(x1 + 2, GY, z0 + 2, x1 + 6, GY + 3, z0 + 6, logs); w.fill(x1 + 3, GY + 1, z0 + 3, x1 + 5, GY + 3, z0 + 5, 0); w.fill(x1 + 3, GY + 1, z0 + 3, x1 + 5, GY + 2, z0 + 5, B(MAT.water, '#3f9fc0'));
      w.fill(dx + 7, GY + 2, z0 - 2, x1 - 1, GY + 2, z0 - 1, plank); for (const x of [dx + 7, x1 - 1]) w.fill(x, GY, z0 - 2, x, GY + 1, z0 - 1, dark);
    } else if (gr) {   // beds along the glass walls
      const soil = B(MAT.dirt, '#5a4030'), red = B(MAT.petal, '#e43b44');
      for (const [a, b] of [[x0 + 1, x0 + 4], [x1 - 4, x1 - 1]]) { w.fill(a, GY + 1, z0 + 2, b, GY + 2, z1 - 1, soil); w.fill(a === x0 + 1 ? b : a, GY + 1, z0 + 2, a === x0 + 1 ? b : a, GY + 2, z1 - 1, boxId);
        for (let z = z0 + 2; z < z1; z++) for (let x = a; x <= b; x++) if (w.get(x, GY + 2, z) === soil && R() < .6) { const h = R.int(1, 4); w.fill(x, GY + 3, z, x, GY + 2 + h, z, stemId); if (R() < .3) w.put(x, GY + 2 + h, z, R() < .6 ? red : B(MAT.petal, R.pick(fcols))); } }
    }
    const rh = Math.floor((c / 2 + ov) * sl) + 1;
    mark(x0 - 3, z0 - 5, x1 + 8, z1 + 3); outs.push({ k, x0, z0, x1, z1, h: wh, rh, wm: S[4], wc: S[5], rm: S[6], rc: S[7] });
  };
  // a free spot for a building: the back corners first, then anywhere behind the house, then anywhere at all
  const spot = (bw, bd, corners) => {
    const ok = (x, z) => isFree(x - 2, z - 5, x + bw + 7, z + bd + 2), c = [];
    if (corners) { const zb = SZ - 8 - bd; c.push([7, zb], [SX - 14 - bw, zb]); if (R() < .5) c.reverse(); }
    for (const q of c) if (ok(q[0], q[1])) return q;
    for (let t = 0; t < 160; t++) { const x = R.int(7, Math.max(7, SX - 14 - bw)), z = R.int(t < 90 ? Math.min(backZ + 6, SZ - 8 - bd) : 10, Math.max(10, SZ - 8 - bd)); if (ok(x, z)) return [x, z]; }
    // random tries missed a narrow gap (a pool and a pond take most of a small garden): look at every place, from the back fence forward
    for (let z = SZ - 8 - bd; z >= 9; z--) for (let x = 7; x <= SX - 14 - bw; x++) if (ok(x, z)) return [x, z];
    return null;
  };
  const want = k => (P.outs || []).includes(k);
  R = sub(3);
  // the panoramic house is the biggest, so it picks its place first, before the pond (worlds without it stay as they were); on a tight lot it shrinks to a cube of three bays
  if (want('glass')) for (const [bw, bd] of [OUT_SIZE.glass, [24, 24]]) { const q = spot(bw + 2, bd + 2, true); if (q) { mkOut('glass', q[0] + 1, q[1] + 1, bw, bd); break; } }
  R = sub(4);
  if (P.pond) {
    // with a fishing hut the pond lies right in front of it, with a jetty from the porch over the water
    const hutW = want('hut');
    for (let t = 0; t < 200 && !pond; t++) {
      const sm = t > 120 ? 1 : 0, rx = R.int(9, 12 + G * 2) - sm * 3, rz = R.int(6, 8 + G) - sm * 2, ex = Math.ceil(rx * 1.25) + 2, ez = Math.ceil(rz * 1.25) + 2, tail = hutW && t < 100 ? 20 : 0;
      const cx = R.int(6 + ex, Math.max(6 + ex, SX - 7 - ex)), cz = R.int(Math.min(backZ + 6 + ez, SZ - 8 - ez - tail), Math.max(10 + ez, SZ - 8 - ez - tail));
      const hx = clamp(cx - 5, 7, Math.max(7, SX - 14 - 13)), hz = cz + ez + 5;
      if (!isFree(cx - ex - 1, cz - ez - 1, cx + ex + 1, cz + ez + 1) || (tail && !isFree(hx - 2, cz + ez + 2, hx + 20, hz + 13))) continue;
      mkPond(cx, cz, rx, rz);
      if (tail) {
        mkOut('hut', hx, hz);
        for (let z = cz + Math.round(rz * .45); z <= hz - 5; z++) { w.fill(hx + 3, GY - 1, z, hx + 6, GY - 1, z, plank); if ((z & 3) === 0) for (const x of [hx + 3, hx + 6]) if (w.pm[w.get(x, GY - 2, z)] === MAT.water) w.fill(x, GY - 5, z, x, GY - 2, z, dark); }
      }
    }
  }
  for (const k of ['shed', 'hut', 'bath', 'green', 'gazebo']) if (want(k) && !outs.some(o => o.k === k)) { R = sub(10 + OUT_KEYS.indexOf(k)); const q = spot(OUT_SIZE[k][0], OUT_SIZE[k][1], k !== 'gazebo'); if (q) mkOut(k, q[0], q[1]); }
  // Whatever was asked for is built: when the garden is too full for it (a pool, a pond and several buildings on a narrow lot), the whole lot
  // is made again a little deeper. Lots where everything fits are not touched, so they stay as they were
  if (P.lot && !P.maxZ && (P.deep | 0) < 8 && (P.outs || []).some(k => OUT_SIZE[k] && !outs.some(o => o.k === k))) return buildHouse(plan, Object.assign({}, P, { deep: (P.deep | 0) + 1 }));
  if ((P.gl | 0) >= 13 && outs.length) {
    // Stepping-stone garden walkways linking the back door / terrace to garden outbuildings (own RNG stream, off water/berths)
    const Rst = RNG(plan.seed ^ 0x57eb5701), stepStone = B(MAT.stone, Rst.pick(['#aba498', '#9c9589', '#b8b0a2']));
    const sx0 = ox + (plan.gdoor ? plan.gdoor.x + 2 : (W >> 1)), sz0 = backZ + 1;
    for (const o of outs) {
      if (o.k === 'hut' && pond) continue;
      const tx = (o.x0 + o.x1) >> 1, tz = Math.max(sz0, o.z0 - 2);
      const steps = Math.max(1, Math.ceil(Math.hypot(tx - sx0, tz - sz0) / 2.6));
      for (let i = 1; i <= steps; i++) {
        const f = i / steps, px0 = Math.round(sx0 + (tx - sx0) * f + Math.sin(f * Math.PI) * 1.2), pz0 = Math.round(sz0 + (tz - sz0) * f);
        if (px0 < 6 || pz0 < 6 || px0 >= SX - 6 || pz0 >= SZ - 6 || !isFree(px0 - 1, pz0 - 1, px0 + 2, pz0 + 2)) continue;
        if (!w.get(px0, GY, pz0) && w.pm[w.get(px0, GY - 1, pz0)] === MAT.grass) {
          w.fill(px0, GY - 1, pz0, px0 + 1, GY - 1, pz0 + 1, stepStone);
          if (ways) ways.push([px0 - 1, pz0 - 1, px0 + 2, pz0 + 2]);
        }
      }
    }
  }
  R = sub(6);
  if (P.flowers) {
    const soil = B(MAT.dirt, '#5a4030');
    const bed = (x0, z0, x1, z1) => {
      if (x1 - x0 < 2) return; w.fill(x0, GY - 1, z0, x1, GY - 1, z1, soil);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const r = R(); if (r < .5) { w.put(x, GY, z, stemId); if (r < .32) w.put(x, GY + 1, z, B(MAT.petal, R.pick(fcols))); } }
      mark(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    };
    if (!K.eng && !K.tw && !K.ver && !K.cols) { bed(ox + 1, oz - 4, ox + dr.x - 4, oz - 2); bed(ox + dr.x + 8 + de, oz - 4, ox + W - 1, oz - 2); }
    for (let i = 0, t = 0; i < (G + lotK) * 2 && t < 60; t++) { const bw = R.int(6, 12), bd = R.int(4, 7), x = R.int(6, SX - bw - 6), z = R.int(oz + D + 6, Math.max(oz + D + 6, SZ - bd - 6)); if (isFree(x - 1, z - 1, x + bw + 1, z + bd + 1)) { bed(x, z, x + bw, z + bd); i++; } }
  }
  const trees = [];   // big trees of the lot: [x, z, height, crown radius, leaf colour], for the view from afar
  const flora = [];   // the trees too tall for the dense world of the lot, drawn by the land
  if (P.trees) {
    // The main trees take the roomiest spots and grow as tall as the room lets their kind: a slim birch or a spruce rises high in a
    // corner, an oak needs a lawn to spread. Fruit and ornamental trees fill smaller gaps, bushes of the biome stand between.
    const hx0 = ox - wl - 2, hz0 = oz - 8, hx1 = ox + W + gar + wr + 2, hz1 = backZ + 1, sb = bio === 2 ? 0 : bio;
    const bigKinds = bio === 1 ? ['spruce', 'spruce', 'fir', 'birch', 'pine', 'larch'] : bio === 4 ? ['maple', 'maple', 'birch', 'oak', 'linden', 'larch'] : bio === 5 ? ['sakura', 'sakura', 'willow', 'ginkgo', 'bpine'] : bio === 6 ? ['acacia', 'acacia', 'baobab'] :
      bio === 3 ? ['jtree', 'fig', 'kapok', 'jtree'] : bio === 7 ? ['willow', 'cypress'] : K.big ? K.big.map(k => LOT_SP[k] || 'oak') : ['oak', 'oak', 'maple', 'birch', 'linden', 'willow', 'pine', 'elm', 'spruce', 'aspen', 'sakura'];
    const nBig = bio === 2 ? 0 : P.trees === 1 ? 1 + (G > 0 ? 1 : 0) + lotK : 2 + (G + lotK) * 2, hcap = [56, 74, 92][Math.min(2, G)] + lotK * 16;
    // The big trees stand on sites of the lot alone: a Poisson-disk set drawn from the lot seed (dart throwing in a fixed
    // order, at least SITE_D apart), taken in that order where the house, the water and the outbuildings leave room. A site the house
    // covers is skipped and the next one comes in, so every other tree stays exactly where it was when the house changes (the three
    // layers: another house leaves the trees of the lot). Its kind and height are keyed to the site, not to its place in the list.
    const sites = []; { const RS = sub(19), SITE_D = 22; for (let t = 0; t < 600 && sites.length < 48; t++) { const x = RS.int(10, SX - 12), z = RS.int(10, SZ - 12); if (sites.every(c => Math.hypot(c[0] - x, c[1] - z) >= SITE_D)) sites.push([x, z]); } }
    const room = (x, z) => {   // how much room a tree at x, z has (the lot edge, the house, the water, the outbuildings, the trees already there), or 0
      if (!isFree(x - 3, z - 3, x + 4, z + 4)) return 0;
      let r = Math.min(x - 1, SX - 3 - x, z - 1, SZ - 3 - z) * 1.3, rh = dRect(x + 1, z + 1, hx0, hz0, hx1, hz1) - 1; if (rh < 8) return 0; r = Math.min(r, rh * 1.25);
      for (const o of [pool, pond].concat(outs)) if (o) r = Math.min(r, dRect(x + 1, z + 1, o.x0, o.z0, o.x1, o.z1) + 3);
      for (const o of trees) r = Math.min(r, Math.hypot(x - o[0], z - o[1]) - o[3] * .7);
      return r >= 9 ? Math.min(r, 24) : 0;
    };
    for (let i = 0, k = 0; i < nBig; i++) {
      R = sub(20 + i); let best = null;
      for (; k < sites.length && !best; k++) { const [x, z] = sites[k], r = room(x, z); if (r) { best = [x, z, r]; R = sub(200 + k); } }
      if (!best) break;
      if (!best) break;
      const sp = R.pick(bigKinds), S = SP[sp]; let H = Math.round(Math.min(hcap, S.H[1], Math.max(26, best[2] / (Sp.cr({ sp, H: 1 }) * .8))) * R.range(.8, 1));
      // a neighbour's tall tree stays inside the columns of its own slot of the street: only those columns know the lot
      if (P.maxZ) { const xl = best[0] + 1 + ((SLOT - SX) >> 1), room = Math.min(xl, SLOT - xl, best[1] + 1, SLOT - best[1] - 1) - 1; while (H > 30 && Sp.reach(sp, H) > room) H -= 2; }
      const t = { x: best[0] + 1, z: best[1] + 1, y: GY, H, sp, seed: (R() * 1e9) | 0, b: sb, lot: 1 };
      lotPlant(w, t, flora); mark(best[0] - 3, best[1] - 3, best[0] + 4, best[1] + 4); trees.push([t.x, t.z, H, Sp.cr(t), (bio === 4 && S.al || S.lf)[0], H > 30]);
    }
    const kinds = bio === 1 ? ['spruce', 'fir', 'birch'] : bio === 2 ? ['palm'] : bio === 3 ? ['palm', 'palm', 'jtree', 'bamboo'] : bio === 4 ? ['maple', 'birch', 'apple', 'jmaple'] : bio === 5 ? ['sakura', 'jmaple', 'bamboo', 'bpine'] : bio === 6 ? ['palm', 'acacia'] :
      K.small ? K.small.map(k => k === 'palm' ? k : LOT_SP[k] || 'apple') : ['apple', 'apple', 'birch', 'spruce', 'sakura', 'maple', 'jmaple', 'linden'];
    const n = (P.trees === 1 ? 1 + G + lotK : 3 + (G + lotK) * 2) + (bio === 2 ? 2 + G : 0);
    const clear = (x, z) => trees.every(o => Math.hypot(x - o[0], z - o[1]) > Math.min(o[3], 9) + 4);
    for (let i = 0, t = 0; i < n && t < 300; t++) {
      R = sub(100 + t); const x = R.int(8, SX - 10), z = R.int(8, SZ - 10); if (!isFree(x - 6, z - 6, x + 7, z + 7) || !clear(x, z)) continue;
      const k = R.pick(kinds); if (k === 'palm') growTree(w, R, x, z, k); else lotPlant(w, { x, z, y: GY, H: Math.min(SP[k].H[1], R.int(k === 'apple' ? 10 : 12, k === 'apple' || k === 'jmaple' ? 20 : 28)), sp: k, seed: (R() * 1e9) | 0, b: sb, lot: 1 }, null);
      mark(x - 3, z - 3, x + 4, z + 4); i++;
    }
    R = sub(8);
    for (let i = 0, t = 0; i < n + 3 + G * 2 && t < 240; t++) { const x = R.int(6, SX - 8), z = R.int(6, SZ - 8); if (isFree(x - 4, z - 4, x + 4, z + 4)) { lotPlant(w, { x, z, y: GY, kind: 'bush', b: sb, th: 0, seed: (R() * 1e9) | 0, v: R(), a: 0, R: 6 }, null); mark(x - 3, z - 3, x + 3, z + 3); i++; } }
  }
  R = sub(9);
  if (P.fence === 1) {
    const fc = K.fence ? B(K.fence[0], K.fence[1]) : B(MAT.wood, R.pick(['#f1ece0', '#9a6e44', '#6e4a2e']));
    // a Gulf villa stands behind a solid wall of about 1.8 m with a coping: the gate, the garage and the back gate stay open
    const wall = K.par === 'gulf', cap = wall ? B(MAT.plain, '#f4eee2') : 0;
    const post = (x, z) => { if (z === SZ - 1 && Math.abs(x - bx) <= 2) return; if (z === 0 && (Math.abs(x - px) <= 3 || (gar && x >= ox + W + 2 && x <= ox + W + gar - 2))) return; if (wall) { w.fill(x, GY, z, x, GY + 8, z, fc); w.put(x, GY + 9, z, cap); return; } w.fill(x, GY, z, x, GY + ((x + z) % 6 === 0 ? 5 : (x + z) % 2 ? 3 : 4), z, fc); };
    for (let x = 0; x < SX; x++) { post(x, 0); post(x, SZ - 1); } for (let z = 1; z < SZ - 1; z++) { post(0, z); post(SX - 1, z); }
  } else if (P.fence === 2) {
    const hd = B(MAT.leaves, '#3d8a3c');
    const col = (x, z) => { if (z >= SZ - 2 && Math.abs(x - bx) <= 2) return; if (z < 2 && (Math.abs(x - px) <= 3 || (gar && x >= ox + W + 2 && x <= ox + W + gar - 2))) return; w.fill(x, GY, z, x, GY + 4 + (R() < .35 ? 1 : 0), z, hd); };
    for (let x = 0; x < SX; x++) for (const z of [0, 1, SZ - 2, SZ - 1]) col(x, z);
    for (let z = 2; z < SZ - 2; z++) for (const x of [0, 1, SX - 2, SX - 1]) col(x, z);
  }
  // doors in the openings (the "door" item from the library, opens when approached)
  const doors = [], hm = planM(plan), glassOf = d => (d.w || 5) === hm.dw ? hm.glass : 'door_glass';
  plan.floors.forEach((fl, f) => { for (const d of fl.doors) if (d.w === hm.dw && d.h === hm.dh) doors.push([hm.door, ox + d.x, GY + f * fh + 1, oz + d.z, d.ax === 'x' ? 0 : 1]); });
  for (const d of (plan.xd || []).concat(balc ? balc.xd : [])) doors.push([d.s ? hm.door : glassOf(d), ox + d.x, GY + d.f * fh + 1, oz + d.z, d.ax === 'x' ? 0 : 1]);
  doors.push([hm.door, ox + dr.x, GY + 1, oz, 0]); if (plan.gdoor) doors.push([glassOf(plan.gdoor), ox + plan.gdoor.x, GY + 1, oz + D, 2]);
  for (const d of xdoors) doors.push(d);
  if (P.fence) { doors.push(['gate', px - 2, GY, 0, 0]); doors.push(['gate', bx - 2, GY, SZ - 1, 0]); }
  const rooms = [];
  plan.floors.forEach((fl, f) => { for (const r of fl.rooms) if (r.type !== 'corr') rooms.push([f, r.type, r.x0, r.z0, r.x1, r.z1]); });
  plan.floors.forEach((fl, f) => { for (const r of fl.rooms) if (r.type === 'corr') rooms.push([f, r.type, r.x0, r.z0, r.x1, r.z1]); });
  const box = { x0: ox, z0: oz, x1: ox + W + 1, z1: oz + D + 1, h: F * fh, rh: Math.max(2, roofH - 1), wm: st.mat, wc: plan.wallColor, rm: flat ? MAT.concrete : plan.roofMat || MAT.roof, rc: flat ? '#8d8f92' : plan.roofColor };   // simplified view of the house from afar
  w.meta = { garden: G, ox, oz, plan, doors, pool, pond, outs, terrace: terr, rooms, nf: F, fh, box, trees, flora, back: bx, ways: ways || undefined, spawn: { x: px + .5, y: GY, z: 3.5, yaw: 0 } };
  if (fin) w.meta.fin = fin; if (balc) w.meta.balc = balc;
  return w;
}

// Level L ('lot', 64 m): Reserve, then fill (home [5] > ways [4] > settlements [3] > landforms [2] > nature [1]) keyed by lvHash
const LOT_PRI = { NATURE: 1, FORM: 2, SETTLE: 3, WAY: 4, HOME: 5 };
const LotGen = {
  mk(T, li, lj, x0, z0, s) {
    const blocks = [Lv.get(T, 'block', Lv.idx('block', x0), Lv.idx('block', z0))];
    const dists = [Lv.get(T, 'dist', Lv.idx('dist', x0), Lv.idx('dist', z0))];
    const PN = 16, PS = (s / PN) | 0, pri = new Uint8Array(PN * PN).fill(LOT_PRI.NATURE);
    const setPri = (idx, p) => { if (p > pri[idx]) pri[idx] = p; };
    const no = T.rdx0 > T.rdx1, hx0 = no ? -40 : T.rdx0 - 24, hx1 = no ? T.lx + 40 : T.rdx1 + 24;
    const hz0 = ROAD.side0 - 20, hz1 = Math.max(T.lz + 40, SLOT + 20);
    T.withProbe(PS, 1, () => {
      for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
        const px = x0 + (i + 0.5) * PS, pz = z0 + (j + 0.5) * PS, idx = j * PN + i;
        if (px >= hx0 && px <= hx1 && pz >= hz0 && pz <= hz1) { setPri(idx, LOT_PRI.HOME); continue; }
        const h = T.natC(px, pz);
        if (h < T.wl + 1.5 || T.lf > 0 || T.vo > 0 || T.snk > 0 || T.crk > 0) setPri(idx, LOT_PRI.FORM);
      }
    });
    // Merge landform lava beds & way corridors from parent dist records
    for (const d of dists) if (d) {
      const lv = d.lava;
      for (let q = 0; q < lv.length; q += 4) {
        const lx = lv[q], lz = lv[q + 1], r = lv[q + 3] * 3.5 + 8;
        if (lx + r < x0 || lx - r > x0 + s || lz + r < z0 || lz - r > z0 + s) continue;
        for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
          if (Math.hypot(x0 + (i + 0.5) * PS - lx, z0 + (j + 0.5) * PS - lz) <= r) setPri(j * PN + i, LOT_PRI.FORM);
        }
      }
      const pts = d.pts;
      for (let q = 0; q < pts.length; q += 5) {
        const wx = pts[q], wz = pts[q + 2], r = pts[q + 3] + 20;
        if (wx + r < x0 || wx - r > x0 + s || wz + r < z0 || wz - r > z0 + s) continue;
        for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
          if (Math.hypot(x0 + (i + 0.5) * PS - wx, z0 + (j + 0.5) * PS - wz) <= r) setPri(j * PN + i, LOT_PRI.WAY);
        }
      }
    }
    // Merge block keep-out masks (settlements [2..3], ways [4], home [5])
    for (const b of blocks) if (b && b.keep) {
      if (x0 + s <= b.x0 || x0 >= b.x0 + b.s || z0 + s <= b.z0 || z0 >= b.z0 + b.s) continue;
      const KN = 40, KS = (b.s / KN) | 0;
      for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
        const px = x0 + (i + 0.5) * PS, pz = z0 + (j + 0.5) * PS;
        if (px < b.x0 || px >= b.x0 + b.s || pz < b.z0 || pz >= b.z0 + b.s) continue;
        const kv = b.keep[Math.floor((pz - b.z0) / KS) * KN + Math.floor((px - b.x0) / KS)];
        if (kv === 5) setPri(j * PN + i, LOT_PRI.HOME);
        else if (kv === 4) setPri(j * PN + i, LOT_PRI.WAY);
        else if (kv >= 2) setPri(j * PN + i, LOT_PRI.SETTLE);
      }
    }
    // Deterministic lot house slots on street parcels touching this 64 m chunk
    const lots = [];
    if (z0 <= SLOT && z0 + s >= 0) {
      for (let si = Math.floor(x0 / SLOT); si <= Math.floor((x0 + s - 1) / SLOT); si++) {
        const sx = si * SLOT + (SLOT >> 1);
        if (sx < x0 || sx >= x0 + s || !T.built(si)) continue;
        lots.push(si, sx, SLOT >> 1, lvHash(T.s, 5, li, lj, 1, si));
      }
    }
    const nat = Flora.lotNature(T, li, lj, x0, z0, s, pri, PN);
    const meta = Int32Array.from([li, lj, x0, z0, s, PN]);
    return { li, lj, x0, z0, s, meta, pri, lots: new Float32Array(lots), trees: nat.trees, props: nat.props };
  },
  pack(r) { return Lv.pack(1, [r.meta, r.pri, r.lots, r.trees, r.props]); },
  unpack(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 5) return null;
    const [meta, pri, lots, trees, props] = u.secs;
    return { li: meta[0], lj: meta[1], x0: meta[2], z0: meta[3], s: meta[4], meta, pri, lots, trees, props };
  },
};
if (Lv.defs.has('block') && Lv.defs.has('dist')) Lv.def('lot', {
  lv: 'L',
  reads: { block: LV_G, dist: 320 },
  pack: r => LotGen.pack(r),
  unpack: b => LotGen.unpack(b),
  make: (T, i, j, x0, z0, s) => LotGen.mk(T, i, j, x0, z0, s),
});
