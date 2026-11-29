// ---------- генератор домов: планировка → блоки 20 см ----------
const FH = 15;   // высота этажа в клетках (3 м: 13 клеток в свету + потолок + пол)
const GY = 10;   // уровень земли (верх травы)
const ROOM = {
  living: { n: tr('Гостиная', 'Living room'), e: '🛋️', fl: [MAT.wood, '#b07a48'] },
  kitchen: { n: tr('Кухня', 'Kitchen'), e: '🍳', fl: [MAT.checker, '#e9e2d0'] },
  dining: { n: tr('Столовая', 'Dining room'), e: '🍽️', fl: [MAT.wood, '#b88a58'] },
  bed: { n: tr('Спальня', 'Bedroom'), e: '🛏️', fl: [MAT.wood, '#c9a273'] },
  bath: { n: tr('Ванная', 'Bathroom'), e: '🛁', fl: [MAT.tile, '#bfe3ee'] },
  wc: { n: tr('Туалет', 'Toilet'), e: '🚽', fl: [MAT.tile, '#d5e4e8'] },
  hall: { n: tr('Прихожая', 'Entryway'), e: '🚪', fl: [MAT.tile, '#cdbb9c'] },
  corr: { n: tr('Коридор', 'Hallway'), e: '', fl: [MAT.wood, '#a8794a'] },
  stairs: { n: tr('Лестница', 'Stairs'), e: '🪜', fl: [MAT.wood, '#a8794a'] },
  office: { n: tr('Кабинет', 'Office'), e: '💻', fl: [MAT.wood, '#8f6a48'] },
  play: { n: tr('Игровая', 'Playroom'), e: '🎮', fl: [MAT.fabric, '#7fb0d8'] },
  gym: { n: tr('Спортзал', 'Gym'), e: '🏋️', fl: [MAT.fabric, '#5a6470'] },
  storage: { n: tr('Кладовая', 'Storage'), e: '📦', fl: [MAT.concrete, '#b9b4aa'] },
  laundry: { n: tr('Постирочная', 'Laundry'), e: '🧺', fl: [MAT.tile, '#e6e6e0'] },
  wardrobe: { n: tr('Гардероб', 'Walk-in closet'), e: '👗', fl: [MAT.wood, '#c9a273'] },
};
const STYLES = {
  brick: { mat: MAT.brick, walls: ['#b4553d', '#a25a44', '#c47a52', '#8c4b3b', '#caa27a'], trim: '#efe6d6', roofs: ['#5b4a47', '#7c3d33', '#414b5a'] },
  modern: { mat: MAT.plain, walls: ['#f1eee6', '#e4e0d6', '#dfe7ea', '#d2d8d9', '#f6f4ee'], trim: '#3d4450', roofs: ['#3c4350', '#575e68', '#2f3640'] },
  wood: { mat: MAT.siding, walls: ['#b98b5b', '#8b5f3d', '#caa470', '#74845c', '#7b90a2', '#a54b40', '#e8dcc0'], trim: '#f4efe2', roofs: ['#4a403c', '#6d3a30', '#3f5247'] },
};
const BED_FLOORS = [[MAT.wood, '#c9a273'], [MAT.wood, '#dcc09a'], [MAT.fabric, '#b9a9c9'], [MAT.fabric, '#9fb8a0'], [MAT.wood, '#9a7250'], [MAT.fabric, '#d9b9a8']];

function tryPlan(P, seed, kind) {
  const R = RNG(seed), F = P.floors;
  const df = R.int(17, 22), db = R.int(18, 23), cw = 6;
  const zf = df + 1, zc = zf + cw + 1, D = zc + db + 1;
  // программа помещений по этажам
  const prog = []; for (let f = 0; f < F; f++) prog.push([]);
  const add = (f, type, a0, a1, minW) => prog[f].push({ type, area: R.int(a0, a1), minW });
  add(0, 'living', 600, 780, 16); add(0, 'kitchen', 340, 450, 13);
  const bedsOn = new Array(F).fill(0);
  if (F === 1) bedsOn[0] = P.beds;
  else for (let i = 0; i < P.beds; i++) {
    let ok = false;
    for (let k = 0; k < F - 1 && !ok; k++) { const f = 1 + (i + k) % (F - 1); if (bedsOn[f] < 4) { bedsOn[f]++; ok = true; } }
    if (!ok) bedsOn[0]++;
  }
  const order = []; for (let f = 1; f < F; f++) if (bedsOn[f]) order.push(f); order.push(0);
  const bathsOn = new Array(F).fill(0);
  for (let i = 0; i < P.baths; i++) bathsOn[order[i % order.length]]++;
  for (let f = 0; f < F; f++) {
    for (let i = 0; i < bedsOn[f]; i++) i === 0 ? add(f, 'bed', 380, 470, 14) : add(f, 'bed', 280, 350, 13);
    for (let i = 0; i < bathsOn[f]; i++) bedsOn[f] ? add(f, 'bath', 150, 200, 9) : add(f, 'wc', 70, 95, 6);
  }
  if (R.chance(.35)) add(0, 'dining', 260, 340, 12);
  if (R.chance(.3)) add(0, R.pick(['storage', 'laundry']), 90, 130, 7);
  const fillers = R.shuffle(['office', 'play', 'gym', 'wardrobe']);
  for (let f = 1; f < F; f++) while (prog[f].length < 2) add(f, fillers.pop() || 'storage', 240, 340, 11);

  // «торцевая» комната на всю глубину дома
  const hasCol = (kind & 1) === 1; let cx = 0; const cols = [];
  if (hasCol) for (let f = 0; f < F; f++) {
    const rs = prog[f]; let bi = 0;
    if (f === 0) bi = rs.findIndex(r => r.type === 'living'); else rs.forEach((r, i) => { if (r.area > rs[bi].area) bi = i; });
    const r = rs.splice(bi, 1)[0]; cols[f] = r; cx = Math.max(cx, clamp(Math.round(r.area * 1.25 / (D - 1)), 17, 26));
  }
  let Ws = 36;
  for (let f = 0; f < F; f++) {
    let a = 0; for (const r of prog[f]) a += r.area;
    if (F > 1) a += 12 * db; if (f === 0) a += 10 * df;
    Ws = Math.max(Ws, Math.round(a / (df + db)) + Math.ceil(prog[f].length / 2) + 1);
  }
  Ws = Math.min(Ws, 80);
  const xa = cx, xb = cx + Ws, W = xb;
  // лестничная клетка (12 клеток от стены до стены) — на одном месте на всех этажах
  let sx0 = -1;
  if (F > 1) {
    const mode = R.pick(['mid', 'mid', 'far', 'near']);
    sx0 = mode === 'near' ? xa : mode === 'far' ? xb - 12 : xa + Math.round((Ws - 12) * R.range(.3, .7));
    if (sx0 - xa < 10) sx0 = xa; else if (xb - sx0 - 12 < 10) sx0 = xb - 12;
  }
  // прихожая (10 клеток) — по возможности напротив лестницы
  let hx0 = sx0 >= 0 && R.chance(.7) ? clamp(sx0 + 1, xa, xb - 10) : xa + Math.round((Ws - 10) * R.range(.15, .85));
  if (hx0 - xa < 10) hx0 = xa; else if (xb - hx0 - 10 < 10) hx0 = xb - 10;

  const floors = []; let pen = 0;
  for (let f = 0; f < F; f++) {
    const bins = [], rooms = [];
    const addBin = (x0, x1, s) => { if (x1 - x0 >= 7) bins.push({ x0, x1, s, rooms: [], dep: s === 'f' ? df : db }); };
    if (f === 0) { addBin(xa, hx0, 'f'); addBin(hx0 + 10, xb, 'f'); } else addBin(xa, xb, 'f');
    if (F > 1) { addBin(xa, sx0, 'b'); addBin(sx0 + 12, xb, 'b'); } else addBin(xa, xb, 'b');
    const rs = prog[f].slice().sort((a, b) => b.area - a.area);
    const fl = f === 0 ? ['storage', 'laundry', 'office', 'dining'] : ['office', 'play', 'gym', 'wardrobe'];
    const used = new Set(rs.map(r => r.type));
    while (rs.length < bins.length) { const t = fl.find(t => !used.has(t)) || 'storage'; used.add(t); rs.push({ type: t, area: 260, minW: 9 }); pen += .5; }
    bins.sort((a, b) => (b.x1 - b.x0) * b.dep - (a.x1 - a.x0) * a.dep);
    bins.forEach((bn, i) => bn.rooms.push(rs[i]));
    for (let i = bins.length; i < rs.length; i++) {
      let best = null, bs = -1e9;
      for (const bn of bins) { let u = 0; for (const r of bn.rooms) u += r.area / bn.dep + 1; const s = (bn.x1 - bn.x0) - u - rs[i].area / bn.dep; if (s > bs) { bs = s; best = bn; } }
      best.rooms.push(rs[i]);
    }
    for (const bn of bins) {
      const n = bn.rooms.length, tot = bn.x1 - bn.x0 - n; let need = 0, wsum = 0;
      for (const r of bn.rooms) { need += r.minW; wsum += r.area; }
      if (need > tot) return null;
      R.shuffle(bn.rooms);
      const extra = tot - need, tgt = bn.rooms.map(r => Math.max(0, tot * r.area / wsum - r.minW)), ts = tgt.reduce((a, b) => a + b, 0) || 1;
      let given = 0, cum = 0, x = bn.x0;
      bn.rooms.forEach((r, i) => {
        cum += tgt[i] / ts * extra; const g = i === n - 1 ? extra - given : Math.round(cum) - given; given += g;
        const w = r.minW + g;
        rooms.push({ type: r.type, x0: x, x1: x + w + 1, z0: bn.s === 'f' ? 0 : zc, z1: bn.s === 'f' ? zf : D });
        x += w + 1; pen += Math.abs(w * bn.dep - r.area) / r.area;
      });
    }
    if (hasCol) rooms.push({ type: cols[f].type, x0: 0, x1: cx, z0: 0, z1: D, col: true });
    rooms.push({ type: 'corr', x0: xa, x1: xb, z0: zf, z1: zc });
    if (f === 0) rooms.push({ type: 'hall', x0: hx0, x1: hx0 + 10, z0: 0, z1: zf });
    if (F > 1) rooms.push({ type: 'stairs', x0: sx0, x1: sx0 + 12, z0: zc, z1: D });
    floors.push({ rooms, doors: [], wins: [] });
  }
  // зеркалим по X для разнообразия
  if (R.chance(.5)) {
    for (const fl of floors) for (const r of fl.rooms) { const a = W - r.x1, b = W - r.x0; r.x0 = a; r.x1 = b; }
    if (sx0 >= 0) sx0 = W - sx0 - 12;
  }
  const plan = { seed, kind, W, D, F, zf, zc, floors, stairs: F > 1 ? { x0: sx0, flip: R.chance(.5) } : null, garage: !!P.garage, pen, area: Math.round((W - 1) * (D - 1) * .04 * F) };

  // --- двери ---
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      const iw = r.x1 - r.x0 - 1;
      if (r.type === 'corr') continue;
      if (r.col) { const open = f === 0; fl.doors.push({ ax: 'z', x: r.x0 === 0 ? r.x1 : r.x0, z: zf + 1, w: open ? 6 : 5, h: open ? 13 : 11 }); continue; }
      const z = r.z0 === 0 ? zf : zc;
      if (r.type === 'hall' || r.type === 'stairs') { fl.doors.push({ ax: 'x', x: r.x0 + 1, z, w: iw, h: 13 }); continue; }
      const pub = f === 0 && (r.type === 'living' || r.type === 'dining' || (r.type === 'kitchen' && R.chance(.6)));
      if (pub && iw >= 9) fl.doors.push({ ax: 'x', x: r.x0 + 2, z, w: iw - 2, h: 13 });
      else { const w = Math.min(5, iw), x = iw >= 9 ? (R.chance(.5) ? r.x0 + 2 : r.x1 - 1 - w) : r.x0 + 1 + ((iw - w) >> 1); fl.doors.push({ ax: 'x', x, z, w, h: 11 }); }
    }
  });
  const hall = floors[0].rooms.find(r => r.type === 'hall');
  plan.door = { x: hall.x0 + 3, w: 5, h: 11 };
  const prio = { kitchen: 0, dining: 1, living: 2 };
  const cand = floors[0].rooms.filter(r => r.z1 === D && !['stairs', 'wc', 'bath', 'storage', 'laundry'].includes(r.type)).sort((a, b) => (prio[a.type] ?? 3) - (prio[b.type] ?? 3));
  if (cand.length) { const r = cand[0], iw = r.x1 - r.x0 - 1; plan.gdoor = { x: r.x0 + 1 + Math.max(1, (iw >> 2) - 2), w: 5, h: 11 }; }

  // --- окна ---
  const spec = t => t === 'living' || t === 'dining' ? [2, 10, 16] : t === 'kitchen' ? [5, 6, 12] : ['bed', 'office', 'play', 'gym'].includes(t) ? [4, 7, 12] : [8, 3, 3];
  const blockers = (f, ax, fixed) => {
    const b = []; if (f) return b;
    if (ax === 'x' && fixed === 0) b.push([plan.door.x, plan.door.x + 4]);
    if (ax === 'x' && fixed === D && plan.gdoor) b.push([plan.gdoor.x, plan.gdoor.x + 4]);
    if (ax === 'z' && fixed === W && plan.garage) b.push([0, 31]);
    return b;
  };
  const seg = (fl, f, ax, fixed, a0, a1, type) => {
    let parts = [[a0, a1]];
    for (const d of blockers(f, ax, fixed)) parts = parts.flatMap(([s, e]) => d[1] < s || d[0] > e ? [[s, e]] : [[s, d[0] - 2], [d[1] + 2, e]]);
    const [sill, h, maxW] = spec(type);
    for (const [s, e] of parts) {
      const L = e - s + 1; if (L < 5) continue;
      const n = maxW > 3 && L >= 28 ? 2 : 1, each = Math.floor(L / n);
      for (let i = 0; i < n; i++) {
        const w = maxW <= 3 ? 3 : clamp(each - 4, 3, maxW), a = s + i * each + ((each - w) >> 1);
        fl.wins.push(ax === 'x' ? { ax, x: a, z: fixed, w, sill, h } : { ax, x: fixed, z: a, w, sill, h });
      }
    }
  };
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      if (r.type === 'stairs') { fl.wins.push({ ax: 'x', x: r.x0 + 4, z: D, w: 5, sill: f < F - 1 ? 10 : 5, h: 6 }); continue; }
      if (r.type === 'corr') {
        if (r.x0 === 0) fl.wins.push({ ax: 'z', x: 0, z: zf + 2, w: 4, sill: 5, h: 6 });
        if (r.x1 === W && !(f === 0 && plan.garage)) fl.wins.push({ ax: 'z', x: W, z: zf + 2, w: 4, sill: 5, h: 6 });
        continue;
      }
      if (r.z0 === 0) seg(fl, f, 'x', 0, r.x0 + 1, r.x1 - 1, r.type);
      if (r.z1 === D) seg(fl, f, 'x', D, r.x0 + 1, r.x1 - 1, r.type);
      if (r.x0 === 0) seg(fl, f, 'z', 0, r.z0 + 1, r.z1 - 1, r.type);
      if (r.x1 === W) seg(fl, f, 'z', W, r.z0 + 1, r.z1 - 1, r.type);
    }
  });
  return plan;
}

function genPlan(P, seed, kind) {
  let best = null;
  for (let i = 0; i < 24; i++) { const p = tryPlan(P, seed + i * 7919, kind); if (p && (!best || p.pen < best.pen)) best = p; }
  for (let i = 24; !best && i < 300; i++) best = tryPlan(P, seed + i * 7919, kind);
  const R = RNG(seed ^ 0x9e3779b9);
  const styles = ['brick', 'modern', 'wood', 'brick'], roofs = ['gable', 'hip', 'flat', 'gable'];
  best.style = P.style === 'any' ? styles[(kind + (seed & 3)) % 4] : P.style;
  best.roof = P.roof === 'any' ? (best.style === 'modern' && R.chance(.6) ? 'flat' : roofs[(kind + (seed >> 2 & 3)) % 4]) : P.roof;
  const st = STYLES[best.style];
  best.wallColor = R.pick(st.walls); best.roofColor = R.pick(st.roofs);
  best.wall2 = best.F > 1 && R.chance(.4) ? (best.style === 'modern' ? [MAT.siding, R.pick(['#7a5236', '#5e666e', '#a67c52'])] : [MAT.plain, R.pick(['#f1ece0', '#e6dcc6', '#dfe3e0'])]) : null;
  best.bedFloors = R.shuffle(BED_FLOORS.slice());
  return best;
}

function growTree(w, R, x, z, kind) {
  const B = (m, c) => w.bid(m, c);
  const leaf = (X, Y, Z, id) => { if (w.inb(X, Y, Z) && !w.get(X, Y, Z)) w.put(X, Y, Z, id); };
  if (kind === 'pine') {
    const h = R.int(20, 28), tr = B(MAT.wood, '#5b3d27'), lf = B(MAT.leaves, R.pick(['#2f6b3a', '#2a5f3f', '#3a7a44'])), r0 = R.int(5, 7);
    w.fill(x, GY, z, x + 1, GY + h - 4, z + 1, tr);
    for (let y = 5; y <= h; y++) {
      const r = r0 * (1 - (y - 5) / (h - 4)) + ((y % 4) < 2 ? 1.2 : 0), r2 = r * r;
      for (let dz = -8; dz <= 9; dz++) for (let dx = -8; dx <= 9; dx++) if ((dx - .5) * (dx - .5) + (dz - .5) * (dz - .5) <= r2) leaf(x + dx, GY + y, z + dz, lf);
    }
    return;
  }
  const h = R.int(9, 14);
  const tr = B(MAT.wood, kind === 'birch' ? '#e8e4d8' : '#6b4a2e');
  const lf = B(MAT.leaves, kind === 'sakura' ? R.pick(['#f4a6c8', '#f7b9d2']) : kind === 'birch' ? '#8fc75a' : R.pick(['#4f9a3c', '#5aa844', '#3f8a3a', '#6bb04a']));
  const fruit = B(MAT.plain, '#e43b44');
  w.fill(x, GY, z, x + 1, GY + h, z + 1, tr);
  const rx = R.int(5, 8), ry = R.int(4, 6), cy = GY + h + ry - 2;
  for (let dy = -ry; dy <= ry; dy++) for (let dz = -rx; dz <= rx + 1; dz++) for (let dx = -rx; dx <= rx + 1; dx++) {
    const d = (dx - .5) * (dx - .5) / (rx * rx) + dy * dy / (ry * ry) + (dz - .5) * (dz - .5) / (rx * rx);
    if (d < 1 - R() * .3) leaf(x + dx, cy + dy, z + dz, kind === 'apple' && d > .55 && R.chance(.05) ? fruit : lf);
  }
}

function buildHouse(plan, P) {
  const R = RNG(plan.seed * 31 + 7), { W, D, F, zf, zc } = plan, st = STYLES[plan.style];
  const gar = plan.garage ? 18 : 0;
  const mL = 20, mR = 20 + gar, mF = 32, mB = [16, 52, 86][P.garden];
  const ox = mL, oz = mF, SX = ox + W + 1 + mR, SZ = oz + D + 1 + mB;
  const roofH = plan.roof === 'flat' ? 3 : Math.ceil((Math.min(W, D) + 4) / 4) + 1;
  const SY = GY + F * FH + roofH + 8;
  const w = new World(SX, SY, SZ);
  const B = (m, c) => w.bid(m, c);
  const hf = (x0, y0, z0, x1, y1, z1, id) => w.fill(ox + x0, y0, oz + z0, ox + x1, y1, oz + z1, id);
  // --- земля ---
  w.fill(0, 0, 0, SX - 1, 0, SZ - 1, B(MAT.stone, '#6b6966'));
  w.fill(0, 1, 0, SX - 1, GY - 2, SZ - 1, B(MAT.dirt, '#7a5a3c'));
  w.fill(0, GY - 1, 0, SX - 1, GY - 1, SZ - 1, B(MAT.grass, '#62b046'));

  const wall = B(st.mat, plan.wallColor), wall2 = plan.wall2 ? B(plan.wall2[0], plan.wall2[1]) : wall, trim = B(MAT.plain, st.trim);
  const inner = B(MAT.plain, '#f2ecdf'), ceil = B(MAT.plain, '#f7f4ed'), plinth = B(MAT.stone, '#8b8681'), glass = B(MAT.glass, '#c4ecfa');
  const stepId = B(MAT.wood, '#8a5a36'), corrFl = B(ROOM.corr.fl[0], ROOM.corr.fl[1]), rail = B(MAT.wood, '#6e4a2e');
  const ring = (y0, y1, id) => { hf(0, y0, 0, W, y1, 0, id); hf(0, y0, D, W, y1, D, id); hf(0, y0, 0, 0, y1, D, id); hf(W, y0, 0, W, y1, D, id); };
  let bedN = 0;
  for (let f = 0; f < F; f++) {
    const fy = GY + f * FH, fl = plan.floors[f], s = plan.stairs;
    const a0 = s ? (s.flip ? s.x0 + 7 : s.x0 + 1) : 0, b0 = s ? (s.flip ? s.x0 + 1 : s.x0 + 7) : 0, mid = s ? s.x0 + 6 : 0;
    // пол
    hf(0, fy, 0, W, fy, D, corrFl);
    for (const r of fl.rooms) {
      let d = ROOM[r.type].fl; if (r.type === 'bed') d = plan.bedFloors[bedN++ % plan.bedFloors.length];
      hf(r.x0 + 1, fy, r.z0 + 1, r.x1 - 1, fy, r.z1 - 1, B(d[0], d[1]));
    }
    // проём лестницы в перекрытии
    if (s && f > 0) { hf(a0, fy - 1, D - 11, a0 + 4, fy, D - 1, 0); hf(b0, fy - 1, D - 11, b0 + 4, fy, D - 1, 0); hf(b0, fy, D - 12, b0 + 4, fy, D - 12, 0); hf(mid, fy - 1, D - 5, mid, fy, D - 1, 0); }
    // внутренние стены
    for (const r of fl.rooms) { hf(r.x0, fy + 1, r.z0, r.x1, fy + 13, r.z0, inner); hf(r.x0, fy + 1, r.z1, r.x1, fy + 13, r.z1, inner); hf(r.x0, fy + 1, r.z0, r.x0, fy + 13, r.z1, inner); hf(r.x1, fy + 1, r.z0, r.x1, fy + 13, r.z1, inner); }
    hf(1, fy + 14, 1, W - 1, fy + 14, D - 1, ceil);
    // наружные стены
    ring(fy, fy + 14, f === 0 ? wall : wall2);
    if (f === 0) ring(fy, fy, plinth);
    // внутренний слой наружных стен (стена 40 см: фасад + отделка)
    hf(1, fy + 1, 1, W - 1, fy + 13, 1, inner); hf(1, fy + 1, D - 1, W - 1, fy + 13, D - 1, inner); hf(1, fy + 1, 1, 1, fy + 13, D - 1, inner); hf(W - 1, fy + 1, 1, W - 1, fy + 13, D - 1, inner);
    // двери и проёмы
    for (const d of fl.doors) d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + d.w - 1, fy + d.h, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + d.h, d.z + d.w - 1, 0);
    if (f === 0) {
      hf(plan.door.x, fy + 1, 0, plan.door.x + 4, fy + plan.door.h, 1, 0);
      if (plan.gdoor) hf(plan.gdoor.x, fy + 1, D - 1, plan.gdoor.x + 4, fy + plan.gdoor.h, D, 0);
    }
    // окна (стекло + подоконник и перемычка)
    for (const wn of fl.wins) {
      const y0 = fy + 1 + wn.sill, y1 = y0 + wn.h - 1, x1 = wn.ax === 'x' ? wn.x + wn.w - 1 : wn.x, z1 = wn.ax === 'x' ? wn.z : wn.z + wn.w - 1;
      hf(wn.x, y0 - 1, wn.z, x1, y1 + 1, z1, trim); hf(wn.x, y0, wn.z, x1, y1, z1, glass);
      if (wn.ax === 'x') { const zi = wn.z === 0 ? 1 : D - 1; hf(wn.x, y0, zi, x1, y1, zi, 0); } else { const xi = wn.x === 0 ? 1 : W - 1; hf(xi, y0, wn.z, xi, y1, z1, 0); }
    }
    // лестница (два марша с площадкой)
    if (s && f < F - 1) {
      for (let k = 1; k <= 6; k++) hf(a0, fy + Math.max(1, k - 1), D - 12 + k, a0 + 4, fy + k, D - 12 + k, stepId);
      hf(s.x0 + 1, fy + 6, D - 5, s.x0 + 11, fy + 7, D - 1, stepId);
      for (let k = 8; k <= 14; k++) hf(b0, fy + k - 1, D + 2 - k, b0 + 4, fy + k, D + 2 - k, stepId);
      hf(mid, fy + 1, D - 11, mid, fy + 19, D - 6, inner);
    }
    if (s && f === F - 1 && f > 0) { // перила на верхнем этаже
      for (let x = a0; x <= a0 + 4; x += 2) hf(x, fy + 1, D - 12, x, fy + 4, D - 12, rail);
      hf(a0, fy + 4, D - 12, a0 + 4, fy + 4, D - 12, rail);
    }
  }
  // --- крыша ---
  const ry = GY + F * FH;
  if (plan.roof === 'flat') {
    hf(0, ry, 0, W, ry, D, B(MAT.concrete, '#8d8f92')); ring(ry, ry + 1, wall2); ring(ry + 2, ry + 2, trim);
  } else {
    const ov = 2, rid = B(MAT.roof, plan.roofColor), alongX = W >= D;
    const hgt = plan.roof === 'hip' ? (x, z) => Math.min(x + ov, W + ov - x, z + ov, D + ov - z) >> 1
      : alongX ? (x, z) => Math.min(z + ov, D + ov - z) >> 1 : (x, z) => Math.min(x + ov, W + ov - x) >> 1;
    for (let z = -ov; z <= D + ov; z++) for (let x = -ov; x <= W + ov; x++) {
      const h = hgt(x, z); w.put(ox + x, ry + h, oz + z, rid);
      if (h > 0 && (x === 0 || x === W || z === 0 || z === D) && x >= 0 && x <= W && z >= 0 && z <= D) hf(x, ry, z, x, ry + h - 1, z, wall2);
    }
    if (plan.style !== 'modern') { // труба
      const cx = R.int(5, W - 8), cz = R.int(5, D - 8), top = ry + hgt(cx + 1, cz + 1) + 5, br = B(MAT.brick, '#8a4a3a');
      hf(cx, ry, cz, cx + 2, top, cz + 2, br); hf(cx + 1, top, cz + 1, cx + 1, top, cz + 1, 0);
    }
  }
  // --- крыльцо с козырьком ---
  const dr = plan.door, stone = B(MAT.stone, '#a39c92');
  hf(dr.x - 2, GY, -5, dr.x + 6, GY, -1, stone);
  hf(dr.x - 3, GY + 13, -6, dr.x + 7, GY + 13, -1, plan.roof === 'flat' ? trim : B(MAT.roof, plan.roofColor));
  hf(dr.x - 2, GY + 1, -5, dr.x - 2, GY + 12, -5, trim); hf(dr.x + 6, GY + 1, -5, dr.x + 6, GY + 12, -5, trim);
  // --- гараж ---
  if (gar) {
    const g0 = W, g1 = W + gar, gz = 30, gh = 12;
    hf(g0, GY, 0, g1, GY, gz, B(MAT.concrete, '#a5a5a0'));
    hf(g0, GY + 1, 0, g1, GY + gh, 0, wall); hf(g0, GY + 1, gz, g1, GY + gh, gz, wall); hf(g1, GY + 1, 0, g1, GY + gh, gz, wall);
    hf(g0, GY, 0, g1, GY, 0, plinth); hf(g1, GY, 0, g1, GY, gz, plinth); hf(g0, GY, gz, g1, GY, gz, plinth);
    hf(g0, GY + gh + 1, 0, g1, GY + gh + 1, gz, B(MAT.concrete, '#8d8f92')); hf(g0, GY + gh + 2, 0, g1, GY + gh + 2, 0, trim); hf(g1, GY + gh + 2, 0, g1, GY + gh + 2, gz, trim); hf(g0, GY + gh + 2, gz, g1, GY + gh + 2, gz, trim);
    hf(g0 + 3, GY + 1, 0, g1 - 3, GY + 10, 0, 0);
    hf(g0 + 4, GY + 1, gz, g0 + 8, GY + 11, gz, 0);
    hf(g1, GY + 6, 10, g1, GY + 9, 18, glass);
    w.fill(ox + g0 + 2, GY - 1, 0, ox + g1 - 2, GY - 1, oz - 1, B(MAT.concrete, '#b3b1aa'));
  }
  // --- участок ---
  const res = new Uint8Array(SX * SZ);
  const mark = (x0, z0, x1, z1) => { for (let z = Math.max(0, z0); z <= Math.min(SZ - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(SX - 1, x1); x++) res[z * SX + x] = 1; };
  const isFree = (x0, z0, x1, z1) => { if (x0 < 4 || z0 < 4 || x1 > SX - 5 || z1 > SZ - 5) return false; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (res[z * SX + x]) return false; return true; };
  mark(ox - 3, oz - 7, ox + W + gar + 3, oz + D + 3);
  const px = ox + dr.x + 2;
  w.fill(px - 3, GY - 1, 0, px + 3, GY - 1, oz - 6, B(MAT.stone, '#bdb5a6')); mark(px - 4, 0, px + 4, oz);
  if (gar) mark(ox + W, 0, ox + W + gar, oz);
  let backZ = oz + D, terr = null, pool = null;
  if (P.terrace) {
    const td = [9, 14, 20][P.garden], x0 = ox + 2, x1 = ox + W - 2;
    w.fill(x0, GY, oz + D + 1, x1, GY, oz + D + td, B(MAT.wood, '#a47b52')); mark(x0 - 1, oz + D + 1, x1 + 1, oz + D + td + 2); backZ = oz + D + td; terr = { x0, z0: oz + D + 1 };
  } else if (plan.gdoor) hf(plan.gdoor.x - 1, GY, D + 1, plan.gdoor.x + 5, GY, D + 3, stone);
  if (P.pool && P.garden) {
    const pd = P.garden === 2 ? R.int(22, 28) : 18, pw = Math.min(R.int(34, 46), SX - 24);
    const z0 = backZ + 7, z1 = z0 + pd - 1, x0 = clamp(ox + R.int(-6, Math.max(-6, W - pw + 6)), 10, SX - pw - 10), x1 = x0 + pw - 1;
    if (z1 < SZ - 8) {
      const tile = B(MAT.tile, '#8fd3e8'), cop = B(MAT.stone, '#d9d2c4'), wat = B(MAT.water, '#3fb6e0');
      w.fill(x0 - 3, GY - 1, z0 - 3, x1 + 3, GY - 1, z1 + 3, cop);
      w.fill(x0 - 1, GY - 8, z0 - 1, x1 + 1, GY - 1, z1 + 1, tile);
      w.fill(x0, GY - 7, z0, x1, GY - 2, z1, wat); w.fill(x0, GY - 1, z0, x1, GY - 1, z1, 0);
      for (let k = 1; k <= 6; k++) w.fill(x0 + k - 1, GY - 7, z0, x0 + k - 1, GY - 1 - k, z0 + 4, tile);
      mark(x0 - 5, z0 - 5, x1 + 5, z1 + 5); pool = { x0, z0, x1, z1 };
    }
  }
  if (P.flowers) {
    const soil = B(MAT.dirt, '#5a4030'), stem = B(MAT.leaves, '#3f8f3a'), cols = ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088', '#ff8f3f'];
    const bed = (x0, z0, x1, z1) => {
      if (x1 - x0 < 2) return; w.fill(x0, GY - 1, z0, x1, GY - 1, z1, soil);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const r = R(); if (r < .5) { w.put(x, GY, z, stem); if (r < .32) w.put(x, GY + 1, z, B(MAT.plain, R.pick(cols))); } }
      mark(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    };
    bed(ox + 1, oz - 4, ox + dr.x - 4, oz - 2); bed(ox + dr.x + 8, oz - 4, ox + W - 1, oz - 2);
    for (let i = 0, t = 0; i < P.garden * 2 && t < 60; t++) { const bw = R.int(6, 12), bd = R.int(4, 7), x = R.int(6, SX - bw - 6), z = R.int(oz + D + 6, Math.max(oz + D + 6, SZ - bd - 6)); if (isFree(x - 1, z - 1, x + bw + 1, z + bd + 1)) { bed(x, z, x + bw, z + bd); i++; } }
  }
  if (P.trees) {
    const kinds = ['oak', 'oak', 'apple', 'birch', 'pine', 'sakura'], n = P.trees === 1 ? 2 + P.garden * 2 : 4 + P.garden * 4;
    for (let i = 0, t = 0; i < n && t < 300; t++) { const x = R.int(8, SX - 10), z = R.int(8, SZ - 10); if (isFree(x - 6, z - 6, x + 7, z + 7)) { growTree(w, R, x, z, R.pick(kinds)); mark(x - 3, z - 3, x + 4, z + 4); i++; } }
    const bush = B(MAT.leaves, '#4a9440');
    for (let i = 0, t = 0; i < n && t < 200; t++) { const x = R.int(5, SX - 8), z = R.int(5, SZ - 8); if (isFree(x - 1, z - 1, x + 4, z + 4)) { w.fill(x, GY, z, x + 2, GY + 1, z + 2, bush); w.fill(x + 1, GY + 2, z, x + 1, GY + 2, z + 2, bush); w.fill(x, GY + 2, z + 1, x + 2, GY + 2, z + 1, bush); mark(x, z, x + 2, z + 2); i++; } }
  }
  if (P.fence === 1) {
    const fc = B(MAT.wood, R.pick(['#f1ece0', '#9a6e44', '#6e4a2e']));
    const post = (x, z) => { if (z === 0 && (Math.abs(x - px) <= 3 || (gar && x >= ox + W + 2 && x <= ox + W + gar - 2))) return; w.fill(x, GY, z, x, GY + ((x + z) % 6 === 0 ? 5 : (x + z) % 2 ? 3 : 4), z, fc); };
    for (let x = 0; x < SX; x++) { post(x, 0); post(x, SZ - 1); } for (let z = 1; z < SZ - 1; z++) { post(0, z); post(SX - 1, z); }
  } else if (P.fence === 2) {
    const hd = B(MAT.leaves, '#3d8a3c');
    const col = (x, z) => { if (z < 2 && (Math.abs(x - px) <= 3 || (gar && x >= ox + W + 2 && x <= ox + W + gar - 2))) return; w.fill(x, GY, z, x, GY + 4 + (R() < .35 ? 1 : 0), z, hd); };
    for (let x = 0; x < SX; x++) for (const z of [0, 1, SZ - 2, SZ - 1]) col(x, z);
    for (let z = 2; z < SZ - 2; z++) for (const x of [0, 1, SX - 2, SX - 1]) col(x, z);
  }
  // двери в проёмах (предмет «door» из библиотеки, открывается при приближении)
  const doors = [];
  plan.floors.forEach((fl, f) => { for (const d of fl.doors) if (d.w === 5 && d.h === 11) doors.push(['door', ox + d.x, GY + f * FH + 1, oz + d.z, d.ax === 'x' ? 0 : 1]); });
  doors.push(['door', ox + dr.x, GY + 1, oz, 0]); if (plan.gdoor) doors.push(['door_glass', ox + plan.gdoor.x, GY + 1, oz + D, 2]);
  if (P.fence) doors.push(['gate', px - 2, GY, 0, 0]);
  const rooms = [];
  plan.floors.forEach((fl, f) => { for (const r of fl.rooms) if (r.type !== 'corr') rooms.push([f, r.type, r.x0, r.z0, r.x1, r.z1]); });
  plan.floors.forEach((fl, f) => { for (const r of fl.rooms) if (r.type === 'corr') rooms.push([f, r.type, r.x0, r.z0, r.x1, r.z1]); });
  const box = { x0: ox, z0: oz, x1: ox + W + 1, z1: oz + D + 1, h: F * FH, rh: Math.max(2, roofH - 1), wm: st.mat, wc: plan.wallColor, rm: plan.roof === 'flat' ? MAT.concrete : MAT.roof, rc: plan.roof === 'flat' ? '#8d8f92' : plan.roofColor };   // упрощённый вид дома издалека
  w.meta = { ox, oz, plan, doors, pool, terrace: terr, rooms, nf: F, box, spawn: { x: px + .5, y: GY, z: 3.5, yaw: 0 } };
  return w;
}
