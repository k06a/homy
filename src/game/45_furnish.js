// ---------- двери в проёмах и базовая меблировка комнат ----------
function furnishWorld(w, P) {
  const m = w.meta; if (m.furn || !m.plan) return; m.furn = true; w.initOcc();
  const plan = m.plan, { W, D } = plan, ox = m.ox, oz = m.oz, R = RNG(plan.seed + 99);
  const L = id => { const it = Lib.byId[id]; return it && it.state === 2 ? it : null; };
  const add = (it, x, y, z, r) => { if (!it || !w.canPlace(it, x, y, z, r, 0)) return null; const i = makeInst(it, x, y, z, r); w.addInst(i); return i; };
  for (const d of m.doors || []) add(L(d[0]), d[1], d[2], d[3], d[4]);
  if (!P.furnish) return;
  // зоны перед дверями не занимаем: временно помечаем их в сетке занятости
  const keep = [];
  const zone = (x0, y, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let yy = y; yy < y + 2; yy++) if (w.inb(x, yy, z)) { const q = (yy * w.sz + z) * w.sx + x; if (!w.occ[q]) { w.occ[q] = 65535; keep.push(q); } } };
  plan.floors.forEach((fl, f) => {
    const y = GY + f * FH + 1;
    for (const d of fl.doors) d.ax === 'x' ? zone(ox + d.x, y, oz + d.z - 4, ox + d.x + d.w - 1, oz + d.z + 4) : zone(ox + d.x - 4, y, oz + d.z, ox + d.x + 4, oz + d.z + d.w - 1);
  });
  zone(ox + plan.door.x, GY + 1, oz, ox + plan.door.x + 4, oz + 6);
  if (plan.gdoor) zone(ox + plan.gdoor.x, GY + 1, oz + D - 6, ox + plan.gdoor.x + 4, oz + D);
  // у стены k (0: z-мин, 1: x-мин, 2: z-макс, 3: x-макс) спинкой к стене
  const atWall = (rm, id, k, mode, yo, want) => {
    const it = L(id); if (!it) return null;
    const r = [0, 3, 2, 1][k], d = instDims(it, r), y = it.meta.anchor === 'ceil' ? rm.y + 13 - d[1] : rm.y + (yo || 0);
    const horiz = k === 0 || k === 2, lo = horiz ? rm.X0 : rm.Z0, hi = (horiz ? rm.X1 - d[0] : rm.Z1 - d[2]) + 1;
    if (hi < lo) return null;
    const cand = []; for (let a = lo; a <= hi; a++) cand.push(a);
    const mid = want != null ? want : (lo + hi) / 2;
    if (mode === 'corner') cand.sort((a, b) => Math.min(a - lo, hi - a) - Math.min(b - lo, hi - b)); else cand.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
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
  const lamp = (rm, id) => { const it = L(id); if (it) mid(rm, id, 0, null, null, rm.y + 13 - it.model.ch); };
  const FR = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // направление «лица» предмета при повороте r
  const along = (i, k) => (k === 0 || k === 2 ? i.x : i.z);
  const wid = (i, k) => { const d = instDims(i.it, i.r); return k === 0 || k === 2 ? d[0] : d[2]; };

  plan.floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      const rm = { t: r.type, y: GY + f * FH + 1, X0: ox + r.x0 + 1 + (r.x0 === 0 ? 1 : 0), X1: ox + r.x1 - 1 - (r.x1 === W ? 1 : 0), Z0: oz + r.z0 + 1 + (r.z0 === 0 ? 1 : 0), Z1: oz + r.z1 - 1 - (r.z1 === D ? 1 : 0) };
      const t = rm.t;
      if (t === 'living') {
        const s = wallAny(rm, 'sofa3', 'center');
        if (s) {
          const d = instDims(s.it, s.r), fr = FR[s.r], cx = s.x + d[0] / 2, cz = s.z + d[2] / 2, dep = s.r & 1 ? d[0] : d[2];
          mid(rm, 'rug', s.r & 1, cx + fr[0] * (dep / 2 + 5), cz + fr[1] * (dep / 2 + 5));
          mid(rm, 'coffee_table', s.r & 1, cx + fr[0] * (dep / 2 + 5), cz + fr[1] * (dep / 2 + 5));
          const tv = L('tv_stand'); if (tv) atWall(rm, 'tv_stand', (s._k + 2) & 3, 'center', 0, (s._k & 1 ? cz : cx) - tv.model.cw / 2);
        }
        wallAny(rm, 'bookshelf', 'corner'); wallAny(rm, 'armchair', 'corner'); wallAny(rm, 'floor_lamp', 'corner'); wallAny(rm, 'plant', 'corner');
        wallAny(rm, 'wall_clock', 'center', 7); wallAny(rm, 'painting', 'center', 7); lamp(rm, 'ceiling_fan');
      } else if (t === 'bed') {
        const b = wallAny(rm, 'bed_double', 'center');
        if (b) { const k = b._k, a = along(b, k), ns = L('nightstand'); if (ns) { atWall(rm, 'nightstand', k, 'center', 0, a - ns.model.cw); atWall(rm, 'nightstand', k, 'center', 0, a + wid(b, k)); } atWall(rm, 'painting', k, 'center', 8, a + wid(b, k) / 2 - 2.5); }
        wallAny(rm, 'wardrobe', 'corner'); wallAny(rm, 'plant', 'corner'); if (R.chance(.5)) wallAny(rm, 'led_clock', 'center', 8); lamp(rm, 'ceiling_lamp');
      } else if (t === 'kitchen') {
        const fr = wallAny(rm, 'fridge', 'corner');
        if (fr) { const k = fr._k; let a = along(fr, k) + wid(fr, k), lo = along(fr, k); for (let i = 0; i < 4; i++) { let c = atWall(rm, 'counter', k, 'center', 0, a); if (!c) break; if (c._a >= a) a = c._a + wid(c, k); else { lo = c._a; a = lo - wid(c, k); } } }
        const tb = mid(rm, 'dining_table', 0), ch = L('chair');
        if (tb && ch) { const d = instDims(tb.it, tb.r); for (const dx of [1, d[0] - 1 - ch.model.cw]) { add(ch, tb.x + dx, rm.y, tb.z - ch.model.cd, 0); add(ch, tb.x + dx, rm.y, tb.z + d[2], 2); } }
        lamp(rm, 'ceiling_lamp');
      } else if (t === 'dining') {
        const tb = mid(rm, 'dining_table', 0), ch = L('chair');
        if (tb && ch) { const d = instDims(tb.it, tb.r); for (const dx of [1, d[0] - 1 - ch.model.cw]) { add(ch, tb.x + dx, rm.y, tb.z - ch.model.cd, 0); add(ch, tb.x + dx, rm.y, tb.z + d[2], 2); } }
        wallAny(rm, 'plant', 'corner'); wallAny(rm, 'painting', 'center', 7); lamp(rm, 'ceiling_lamp');
      } else if (t === 'bath') { wallAny(rm, 'bathtub', 'corner'); wallAny(rm, 'toilet', 'center'); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'wc') { wallAny(rm, 'toilet', 'center'); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'hall') { wallAny(rm, 'plant', 'corner'); wallAny(rm, 'wall_clock', 'center', 7); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'office' || t === 'play' || t === 'gym' || t === 'wardrobe') { wallAny(rm, t === 'wardrobe' ? 'wardrobe' : 'bookshelf', 'corner'); wallAny(rm, 'armchair', 'corner'); wallAny(rm, 'plant', 'corner'); lamp(rm, 'ceiling_lamp'); }
      else if (t === 'corr') lamp(rm, 'ceiling_lamp');
    }
  });
  // сад
  if (m.pool) { const lg = L('lounger'); for (let i = 0; i < 2; i++) add(lg, m.pool.x0 + 3 + i * 6, GY, m.pool.z1 + 5, 0); }
  if (m.terrace) add(L('bench'), m.terrace.x0 + 3, GY + 1, m.terrace.z0 + 1, 0);
  for (const q of keep) w.occ[q] = 0;
}
