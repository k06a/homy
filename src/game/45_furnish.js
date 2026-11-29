// ---------- двери в проёмах и базовая меблировка комнат ----------
function furnishWorld(w, P) {
  const m = w.meta; if (m.furn || !m.plan) return; m.furn = true; w.initOcc();
  const plan = m.plan, { W, D } = plan, ox = m.ox, oz = m.oz, R = RNG(plan.seed + 99);
  const L = id => { const it = Lib.byId[id]; return it && it.state === 2 ? it : null; };
  const add = (it, x, y, z, r, vo) => { if (!it || !w.canPlace(it, x, y, z, r, 0)) return null; const i = makeInst(it, x, y, z, r, null, vo); i.inside = it.id.slice(0, 4) !== 'door' && x > ox && x < ox + W && z > oz && z < oz + D; w.addInst(i); return i; };
  for (const d of m.doors || []) add(L(d[0]), d[1], d[2], d[3], d[4]);
  if (!P.furnish) return;
  // зоны перед дверями не занимаем: временно помечаем их в сетке занятости
  const keep = [];
  const zone = (x0, y, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let yy = y; yy < y + 2; yy++) if (w.inb(x, yy, z)) { const q = (yy * w.sz + z) * w.sx + x; if (!w.occ[q]) { w.occ[q] = 65535; keep.push(q); } } };
  plan.floors.forEach((fl, f) => {
    const y = GY + f * FH + 1;
    for (const d of fl.doors) d.ax === 'x' ? zone(ox + d.x, y, oz + d.z - 4, ox + d.x + d.w - 1, oz + d.z + 4) : zone(ox + d.x - 4, y, oz + d.z, ox + d.x + 4, oz + d.z + d.w - 1);
    if (plan.stairs) zone(ox + plan.stairs.x0 + 1, y, oz + plan.zc + 1, ox + plan.stairs.x0 + 11, oz + D - 1);
  });
  zone(ox + plan.door.x, GY + 1, oz, ox + plan.door.x + 4, oz + 6);
  if (plan.gdoor) zone(ox + plan.gdoor.x, GY + 1, oz + D - 6, ox + plan.gdoor.x + 4, oz + D);
  // у стены k (0: z-мин, 1: x-мин, 2: z-макс, 3: x-макс) спинкой к стене; want — желаемая координата вдоль стены
  const atWall = (rm, id, k, mode, yo, want) => {
    const it = L(id); if (!it) return null;
    const r = [0, 3, 2, 1][k], d = instDims(it, r), y = it.meta.anchor === 'ceil' ? rm.y + 13 - d[1] : rm.y + (yo || 0);
    const horiz = k === 0 || k === 2, lo = horiz ? rm.X0 : rm.Z0, hi = (horiz ? rm.X1 - d[0] : rm.Z1 - d[2]) + 1;
    if (hi < lo) return null;
    const cand = []; for (let a = lo; a <= hi; a++) cand.push(a);
    const mid = want != null ? want : (lo + hi) / 2;
    if (mode === 'corner') cand.sort((a, b) => Math.min(a - lo, hi - a) - Math.min(b - lo, hi - b)); else cand.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    if (mode === 'exact' && cand.length) cand.length = 1;
    for (const a of cand) {
      const x = horiz ? a : k === 1 ? rm.X0 : rm.X1 - d[0] + 1, z = horiz ? (k === 0 ? rm.Z0 : rm.Z1 - d[2] + 1) : a;
      if (it.meta.anchor === 'wall') {
        const bx = horiz ? x + (d[0] >> 1) : k === 1 ? x - 1 : x + d[0], bz = horiz ? (k === 0 ? z - 1 : z + d[2]) : z + (d[2] >> 1), b = w.get(bx, y + (d[1] >> 1), bz);
        if (!b || w.transp[b]) continue;
      }
      const i = add(it, x, y, z, r); if (i) { i._k = k; i._a = a; return i; }
    }
    return null;
  };
  const wallAny = (rm, id, mode, yo, ks) => { for (const k of ks || R.shuffle([0, 1, 2, 3])) { const i = atWall(rm, id, k, mode, yo); if (i) return i; } return null; };
  const mid = (rm, id, r, cx, cz, y) => { const it = L(id); if (!it) return null; const d = instDims(it, r); return add(it, Math.round((cx == null ? (rm.X0 + rm.X1 + 1) / 2 : cx) - d[0] / 2), y == null ? rm.y : y, Math.round((cz == null ? (rm.Z0 + rm.Z1 + 1) / 2 : cz) - d[2] / 2), r); };
  const lamp = (rm, id, cx, cz) => { const it = L(id); if (it) return mid(rm, id, 0, cx, cz, rm.y + 13 - it.model.ch); };
  // поставить на предмет sup (стол, тумба) с посадкой на реальную высоту поверхности
  const onTop = (sup, id, fx, r) => {
    const it = L(id); if (!it || !sup) return null;
    const ds = instDims(sup.it, sup.r), rr = r == null ? sup.r : r, d = instDims(it, rr);
    const x = sup.x + Math.round((ds[0] - d[0]) * (fx == null ? .5 : fx)), z = sup.z + Math.round((ds[2] - d[2]) * .5), y = sup.y + ds[1];
    let vo = topVoxel(sup, x + (d[0] >> 1), z + (d[2] >> 1)) - y * 4; if (!(vo < 0 && vo > -4)) vo = 0;
    return add(it, x, y, z, rr, vo);
  };
  const FR = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // направление «лица» предмета при повороте r
  const along = (i, k) => (k === 0 || k === 2 ? i.x : i.z);
  const wid = (i, k) => { const d = instDims(i.it, i.r); return k === 0 || k === 2 ? d[0] : d[2]; };
  // предмет перед «лицом» другого (стул у стола, столик у дивана); face — куда смотрит новый: 'to' — на опору
  const inFront = (sup, id, gap, face) => {
    const it = L(id); if (!it || !sup) return null;
    const ds = instDims(sup.it, sup.r), fr = FR[sup.r], r = face === 'to' ? (sup.r + 2) & 3 : sup.r, d = instDims(it, r);
    const cx = sup.x + ds[0] / 2 + fr[0] * (ds[0] / 2 + gap + d[0] / 2), cz = sup.z + ds[2] / 2 + fr[1] * (ds[2] / 2 + gap + d[2] / 2);
    return add(it, Math.round(cx - d[0] / 2), sup.y, Math.round(cz - d[2] / 2), r);
  };
  const table4 = (rm, id) => { // стол со стульями
    const tb = mid(rm, id, 0), ch = L('chair'); if (!tb || !ch) return tb;
    const d = instDims(tb.it, tb.r), cw = ch.model.cw, cd = ch.model.cd;
    if (id === 'round_table') { const o = (d[0] - cw) >> 1; add(ch, tb.x + o, rm.y, tb.z - cd, 0); add(ch, tb.x + o, rm.y, tb.z + d[2], 2); add(ch, tb.x - cd, rm.y, tb.z + o, 3); add(ch, tb.x + d[0], rm.y, tb.z + o, 1); }
    else for (const dx of [1, d[0] - 1 - cw]) { add(ch, tb.x + dx, rm.y, tb.z - cd, 0); add(ch, tb.x + dx, rm.y, tb.z + d[2], 2); }
    onTop(tb, R.pick(['fruit_bowl', 'vase_flowers', 'candle']));
    return tb;
  };
  const deskSet = rm => { const dk = wallAny(rm, 'desk', 'center'); if (dk) { inFront(dk, 'office_chair', 0, 'to'); onTop(dk, 'computer', .3); onTop(dk, 'desk_lamp', .9); } return dk; };

  let bedN = 0;
  plan.floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      const rm = { t: r.type, y: GY + f * FH + 1, X0: ox + r.x0 + 1 + (r.x0 === 0 ? 1 : 0), X1: ox + r.x1 - 1 - (r.x1 === W ? 1 : 0), Z0: oz + r.z0 + 1 + (r.z0 === 0 ? 1 : 0), Z1: oz + r.z1 - 1 - (r.z1 === D ? 1 : 0) };
      const t = rm.t, big = (rm.X1 - rm.X0) * (rm.Z1 - rm.Z0) > 500;
      if (t === 'living') {
        const s = wallAny(rm, R.chance(.35) ? 'sofa_corner' : 'sofa3', 'center') || wallAny(rm, 'sofa2', 'center');
        if (s) {
          const d = instDims(s.it, s.r), fr = FR[s.r], cx = s.x + d[0] / 2, cz = s.z + d[2] / 2, dep = s.r & 1 ? d[0] : d[2];
          mid(rm, R.chance(.5) ? 'rug' : 'rug_round', s.r & 1, cx + fr[0] * (dep / 2 + 5), cz + fr[1] * (dep / 2 + 5));
          const ct = mid(rm, 'coffee_table', s.r & 1, cx + fr[0] * (dep / 2 + 5), cz + fr[1] * (dep / 2 + 5)); onTop(ct, R.pick(['books_stack', 'vase_flowers', 'candle']));
          const tv = L('tv_stand'); if (tv) atWall(rm, 'tv_stand', (s._k + 2) & 3, 'center', 0, (s._k & 1 ? cz : cx) - tv.model.cw / 2);
        }
        if (R.chance(.6)) wallAny(rm, 'fireplace', 'center');
        wallAny(rm, 'bookshelf', 'corner'); wallAny(rm, 'armchair', 'corner'); wallAny(rm, R.chance(.5) ? 'floor_lamp' : 'arc_lamp', 'corner'); wallAny(rm, 'plant', 'corner');
        if (big && R.chance(.6)) { const p = wallAny(rm, 'piano', 'center'); inFront(p, 'piano_stool', 0); }
        if (big && R.chance(.5)) wallAny(rm, 'aquarium', 'center');
        wallAny(rm, R.chance(.5) ? 'grandfather_clock' : 'display_cabinet', 'corner');
        wallAny(rm, 'wall_clock', 'center', 7); wallAny(rm, R.chance(.5) ? 'painting' : 'picture_set', 'center', 7); wallAny(rm, 'cat', 'corner');
        lamp(rm, R.chance(.5) ? 'ceiling_fan' : 'chandelier');
      } else if (t === 'bed') {
        const kind = bedN++ === 0 ? 0 : R.int(1, 2);
        const b = wallAny(rm, kind === 0 ? 'bed_double' : kind === 1 ? 'bed_single' : 'bunk_bed', 'center') || wallAny(rm, 'bed_single', 'center');
        if (b) {
          const k = b._k, a = along(b, k), ns = L('nightstand');
          if (ns) { const n1 = atWall(rm, 'nightstand', k, 'exact', 0, a - ns.model.cw); onTop(n1, 'table_lamp'); if (kind === 0) { const n2 = atWall(rm, 'nightstand', k, 'exact', 0, a + wid(b, k)); onTop(n2, R.pick(['alarm_clock', 'books_stack', 'table_lamp'])); } }
          if (kind !== 2) atWall(rm, 'painting', k, 'center', 8, a + wid(b, k) / 2 - 2.5);
        }
        if (kind === 0) { wallAny(rm, big ? 'wardrobe_wide' : 'wardrobe', 'corner'); wallAny(rm, R.chance(.5) ? 'dresser' : 'vanity', 'center'); wallAny(rm, 'mirror_floor', 'corner'); }
        else { wallAny(rm, 'wardrobe', 'corner'); deskSet(rm); wallAny(rm, 'toy_box', 'corner'); wallAny(rm, R.pick(['bean_bag', 'teddy_bear', 'rocking_horse', 'guitar_stand']), 'corner'); wallAny(rm, 'wall_shelf', 'center', 8); mid(rm, 'rug_round', 0); }
        wallAny(rm, 'plant', 'corner'); lamp(rm, 'ceiling_lamp');
      } else if (t === 'kitchen') {
        const fr = wallAny(rm, 'fridge', 'corner');
        if (fr) {
          const k = fr._k, row = [];
          let a = along(fr, k) + wid(fr, k), dir = 1;
          for (const id of ['counter_sink', 'counter', 'stove', 'counter_drawers', 'dishwasher', 'counter']) {
            let it = L(id); if (!it) continue;
            let c = atWall(rm, id, k, 'exact', 0, dir > 0 ? a : a - it.model.cw);
            if (!c && dir > 0 && !row.length) { dir = -1; a = along(fr, k); c = atWall(rm, id, k, 'exact', 0, a - it.model.cw); }
            if (!c) break;
            row.push(c); a = dir > 0 ? c._a + wid(c, k) : c._a;
          }
          for (const c of row) {
            if (c.id === 'stove') atWall(rm, 'range_hood', k, 'exact', 9, c._a); else if (c.id !== 'counter_sink') atWall(rm, R.chance(.3) ? 'wall_cabinet_glass' : 'wall_cabinet', k, 'exact', 9, c._a);
            if (c.id === 'counter') onTop(c, R.pick(['microwave', 'kettle', 'toaster', 'coffee_machine']));
          }
        }
        const tb = table4(rm, R.chance(.4) ? 'round_table' : 'dining_table');
        if (tb) { const d = instDims(tb.it, tb.r); lamp(rm, 'pendant_lamp', tb.x + d[0] / 2, tb.z + d[2] / 2); } else lamp(rm, 'ceiling_lamp');
        wallAny(rm, 'trash_bin', 'corner');
      } else if (t === 'dining') {
        const tb = table4(rm, R.chance(.5) ? 'round_table' : 'dining_table');
        wallAny(rm, 'display_cabinet', 'center'); wallAny(rm, 'plant', 'corner'); wallAny(rm, 'painting', 'center', 7);
        if (tb) { const d = instDims(tb.it, tb.r); lamp(rm, 'pendant_lamp', tb.x + d[0] / 2, tb.z + d[2] / 2); } else lamp(rm, 'ceiling_lamp');
      } else if (t === 'bath') {
        wallAny(rm, R.chance(.6) ? 'bathtub' : 'shower_cabin', 'corner'); wallAny(rm, 'toilet', 'center');
        const sk = wallAny(rm, 'sink_vanity', 'center'); if (sk) atWall(rm, 'mirror_cabinet', sk._k, 'exact', 7, sk._a);
        wallAny(rm, 'washing_machine', 'corner'); wallAny(rm, 'laundry_basket', 'corner'); wallAny(rm, 'towel_rail', 'center', 6); mid(rm, 'bath_mat', 0); lamp(rm, 'ceiling_lamp');
      } else if (t === 'wc') {
        const tl = wallAny(rm, 'toilet', 'center'); if (tl) atWall(rm, 'tp_holder', (tl._k + 1) & 3, 'center', 3);
        const sk = wallAny(rm, 'sink_vanity', 'corner'); if (sk) atWall(rm, 'mirror_round', sk._k, 'exact', 7, sk._a); lamp(rm, 'ceiling_lamp');
      } else if (t === 'hall') {
        const cs = wallAny(rm, 'console_table', 'center'); if (cs) { atWall(rm, 'mirror_round', cs._k, 'center', 7, cs._a + 1); onTop(cs, 'vase_flowers', .2); }
        wallAny(rm, 'coat_rack', 'corner'); wallAny(rm, 'shoe_rack', 'center'); wallAny(rm, 'coat_hooks', 'center', 7); wallAny(rm, 'plant', 'corner'); wallAny(rm, 'wall_clock', 'center', 8); lamp(rm, 'ceiling_lamp');
      } else if (t === 'office') {
        deskSet(rm); wallAny(rm, 'bookshelf', 'corner'); wallAny(rm, 'bookcase_low', 'center'); wallAny(rm, 'armchair', 'corner'); wallAny(rm, 'globe', 'corner'); wallAny(rm, 'plant', 'corner'); wallAny(rm, 'painting', 'center', 7); lamp(rm, 'ceiling_lamp');
      } else if (t === 'play') {
        wallAny(rm, 'tv_stand', 'center'); mid(rm, 'rug_round', 0); wallAny(rm, 'bean_bag', 'corner'); wallAny(rm, 'bean_bag', 'corner'); wallAny(rm, 'toy_box', 'corner'); wallAny(rm, 'rocking_horse', 'corner'); wallAny(rm, 'teddy_bear', 'corner'); wallAny(rm, 'arcade_machine', 'corner'); wallAny(rm, 'toy_train', 'center'); wallAny(rm, 'chess_table', 'center'); wallAny(rm, 'neon_sign', 'center', 8); lamp(rm, 'disco_ball');
      } else if (t === 'gym') { wallAny(rm, 'treadmill', 'center'); wallAny(rm, 'exercise_bike', 'center'); wallAny(rm, 'dumbbell_rack', 'center'); wallAny(rm, 'punching_bag', 'corner'); mid(rm, 'yoga_mat', 0); wallAny(rm, 'mirror_floor', 'center'); wallAny(rm, 'bench_seat', 'center'); wallAny(rm, 'table_fan', 'corner'); wallAny(rm, 'air_conditioner', 'center', 9); lamp(rm, 'spot_track'); }
      else if (t === 'wardrobe') { wallAny(rm, 'wardrobe_wide', 'center'); wallAny(rm, 'wardrobe', 'corner'); wallAny(rm, 'mirror_floor', 'corner'); wallAny(rm, 'pouf', 'center'); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'laundry') { wallAny(rm, 'washing_machine', 'corner'); wallAny(rm, 'washing_machine', 'corner'); wallAny(rm, 'laundry_basket', 'corner'); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'storage') { wallAny(rm, 'bookcase_low', 'center'); wallAny(rm, 'gift_boxes', 'corner'); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'corr') { lamp(rm, 'ceiling_lamp'); if (rm.X1 - rm.X0 > 36) { lamp(rm, 'ceiling_lamp', rm.X0 + 8); lamp(rm, 'ceiling_lamp', rm.X1 - 8); } }
      else if (t === 'stairs') lamp(rm, 'ceiling_lamp', null, rm.Z0 + 3);
    }
  });
  for (const q of keep) w.occ[q] = 0;
  // --- сад ---
  const g = (id, x, z, r, y) => add(L(id), x, y == null ? GY : y, z, r || 0);
  if (m.pool) {
    const p = m.pool;
    for (let i = 0; i < 2; i++) g('lounger', p.x0 + 3 + i * 6, p.z1 + 5, 0);
    g('parasol', p.x0 + 16, p.z1 + 5, 0); g('pool_ladder', p.x1 - 3, p.z0 - 1, 0); g('pool_float', p.x0 + 12, p.z0 + 8, 0, GY - 1); g('rubber_duck', p.x1 - 8, p.z1 - 6, 0, GY - 1);
  }
  if (m.terrace) {
    const t = m.terrace, y = GY + 1;
    g('bench', t.x0 + 3, t.z0 + 1, 0, y);
    const tb = g('garden_table', t.x0 + 16, t.z0 + 4, 0, y);
    if (tb) { const d = instDims(tb.it, 0), ch = L('garden_chair'); if (ch) { g('garden_chair', tb.x - ch.model.cd - 0, tb.z + 1, 3, y); g('garden_chair', tb.x + d[0], tb.z + 1, 1, y); } }
    g('bbq_grill', t.x0 + 30, t.z0 + 1, 0, y); g('planter_box', t.x0 + 38, t.z0 + 1, 0, y);
  }
  // по участку — что есть в каталоге, туда, где свободно (случайные места на траве)
  const free = (x, z, cw, cd) => { for (let zz = z - 1; zz <= z + cd; zz++) for (let xx = x - 1; xx <= x + cw; xx++) { if (!w.inb(xx, GY, zz) || w.get(xx, GY, zz) || w.occ[(GY * w.sz + zz) * w.sx + xx]) return false; const b = w.get(xx, GY - 1, zz); if (!b || (w.groundId ? b !== w.groundId : w.pm[b] !== MAT.grass)) return false; } return true; };
  const scatter = (id, back) => {
    const it = L(id); if (!it) return;
    for (let t = 0; t < 40; t++) { const r = R.int(0, 3), d = instDims(it, r), x = R.int(4, w.sx - d[0] - 4), z = back ? R.int(oz + D + 6, w.sz - d[2] - 4) : R.int(4, w.sz - d[2] - 4); if (z > 4 && free(x, z, d[0], d[2]) && add(it, x, GY, z, r)) return; }
  };
  if (P.garden) for (const id of R.shuffle(['swing_set', 'fire_pit', 'sandbox', 'fountain', 'trampoline', 'picnic_table', 'slide', 'dog_house', 'pinwheel', 'garden_gnome', 'wheelbarrow', 'flag_pole', 'hammock', 'well', 'bird_house', m.pool ? 'garden_gnome' : 'kiddie_pool']).slice(0, P.garden === 2 ? 11 : 5)) scatter(id, true);
  // у входа: фонари вдоль дорожки, вазоны у крыльца, почтовый ящик, велосипед
  const px = ox + plan.door.x + 2;
  g('garden_lantern', px - 6, oz - 9, 0); g('garden_lantern', px + 5, oz - 9, 0); g('street_lamp', px + 5, 5, 0); g('mailbox', px - 6, 3, 0);
  g('flower_pot_big', px - 8, oz - 5, 0); g('flower_pot_big', px + 5, oz - 5, 0);
  scatter('bicycle', false); scatter('garden_gnome', false);
  if (plan.garage) g('car', ox + W + 5, oz + 6, 0, GY + 1);
}
