// ---------- house plans by parti: the old ways of laying a house out, each a generator of its own ----------
// The ordinary plan of 40_house.js is one idea: two strips of rooms along a hallway. Houses were laid out in other ways for centuries, and
// each way gives another house to walk through and another face to the street. A parti here is a generator of rooms on the same carpet
// (W × D, rooms between wall lines, doors, windows: the schema of tryPlan), so the builder, the furniture, the people and the plan
// critic (42_plan.js) need nothing new. A house type opts in with the trait pl: weights of the partis the seed picks from (strip — the
// ordinary plan, 2 when not named).
//   tri   — three bays, the plan of Palladio's villas and of the centre-hall house after them (Stiny and Mitchell's Palladian grammar
//           lays the same grid: a middle bay on the axis of the door, equal bays mirrored about it). With storeys the middle bay is a
//           hall from the front door to the stairs at the garden wall and a room stands in each corner (the four-square house); a toilet
//           and a closet, upstairs a bathroom and a dressing room, fill a service slot between two corner rooms. On one storey the middle
//           bay is the sala: a hall inside the door, then the living room through to the garden; the day rooms take one side bay, the
//           bedrooms the other, round a lobby of their own with the bathroom (the night wing of a split-bedroom plan).
//   side  — a hall along one side wall from the front door to the stairs, the rooms in a row beside it from the street to the garden,
//           the day rooms opening wide into each other (the enfilade of a side-hall town house: narrow to the street, deep into the lot).
//           On one storey the hall ends in a living room across the whole width of the house at the garden.
// One engine serves every parti. A bay is a row of cells along the depth of the house: a room (M) or a service slot (S: one or two small
// rooms side by side). A room opens into the middle bay (the hub: a hall, a corridor, the living room), a small room into the hub or
// into the room it belongs to (an ensuite bathroom, a closet, a pantry). The parti only says where the bays stand and what the cells
// hold; Parti.door cuts every door through the wall two rooms share, Parti.wins glazes what looks outside. The storeys keep their wall
// lines, so bathrooms stand over the wet rooms below. A try that breaks a rule of the critic is dropped, the best of the rest wins, and
// when no try keeps the rules or the area asked for is out of the parti's reach, the house is an ordinary one (genPlan).
// plan.parti names the parti; plan.sym — the street face is mirrored about the door (a pair of rooms shares one window form).
const PARTI_GH = 14, PARTI_GW = 131;   // since these versions a house (gh) and the neighbours of a world (gw) may be laid out by a parti
const PARTI_PUB = { living: 1, dining: 1, kitchen: 1 }, PARTI_W = { bath: 11, wc: 7, corr: 9, laundry: 9, storage: 7 };   // day rooms; how wide a small room at the hub is, wall line to wall line
const Parti = {
  KINDS: ['tri', 'side'],
  // the parti of a house: the dice of the seed over the weights of its type; null — the ordinary strips
  pick(K, seed, kind) {
    const pl = K && K.pl; if (!pl) return null;
    const ws = [['strip', pl.strip == null ? 2 : pl.strip]]; for (const k of this.KINDS) ws.push([k, pl[k] || 0]);
    let p = hash2(seed, kind, 977) * ws.reduce((a, w) => a + w[1], 0), i = 0; while (i < ws.length - 1 && p >= ws[i][1]) p -= ws[i++][1];
    return i ? ws[i][0] : null;
  },
  // the plan of a house by its parti, or null (the type names none, the dice chose the strips, no try keeps the rules, the area is out of reach)
  plan(P, seed, kind, type, name = this.pick(HTYPES[type], seed, kind)) {
    if (!name) return null;
    let best = null, bc = 1e9;
    for (let i = 0; i < 10; i++) {
      const p = this.lay(P, seed + i * 7919, kind, type, name); if (!p) continue;
      const g = Grade.plan(p); if (g.errs) continue;
      const c = g.cost / 8 + (P.area ? Math.abs(Math.log(p.area / P.area)) * 3 : 0); if (c < bc) { bc = c; best = p; best.grade = g.score; }
    }
    return best && P.area && Math.abs(Math.log(best.area / P.area)) > .35 ? null : best;
  },
  // how the bedrooms and the bathrooms spread over the storeys (the rule of tryPlan; cap — bedrooms a storey of the parti holds)
  spread(F, beds, baths, cap) {
    const bedsOn = new Array(F).fill(0), bathsOn = new Array(F).fill(0);
    if (F === 1) bedsOn[0] = beds;
    else for (let i = 0; i < beds; i++) { let ok = 0; for (let j = 0; j < F - 1 && !ok; j++) { const f = 1 + (i + j) % (F - 1); if (bedsOn[f] < cap) { bedsOn[f]++; ok = 1; } } if (!ok) bedsOn[0]++; }
    const order = []; for (let f = 1; f < F; f++) if (bedsOn[f]) order.push(f); order.push(0);
    for (let i = 0; i < baths; i++) bathsOn[order[i % order.length]]++;
    for (let f = 1; f < F; f++) if (bedsOn[f] && !bathsOn[f]) bathsOn[f] = 1;
    return { bedsOn, bathsOn };
  },
  // one try: the rooms of every storey by the parti, then the doors and the windows
  lay(P, seed, kind, type, name) {
    const R = RNG(seed ^ 0x7a31c5), M = houseM(P), k = M.k, F = P.floors | 0, K = HTYPES[type] || HTYPES.cottage, S = stairOf(M.fh, M.st), sd2 = S.sd + 2, oh = M.fh - 2;
    const HW = 12, SL = R.int(10, 11), rr = [R(), R(), R(), R(), R(), R()], flip = R.chance(.5), mirror = R.chance(.5), fills = R.shuffle(['office', 'play', 'gym']); let fi = 0; const fill = () => fills[fi++] || 'office';
    const { bedsOn, bathsOn } = this.spread(F, P.beds | 0, P.baths | 0, name === 'tri' ? 4 : 3);
    const fl = [], links = []; for (let f = 0; f < F; f++) fl.push({ rooms: [], doors: [], wins: [] });
    const room = (f, type, x0, z0, x1, z1) => { const r = { type, x0, x1, z0, z1 }; fl[f].rooms.push(r); return r; }, link = (f, a, b, o) => links.push([f, a, b, o || {}]);
    // a bay of a storey: x0..x1 — its wall lines, hx — the line of the wall it shares with the middle bay, zs — the wall lines along the
    // depth, T — what each cell holds: a room type, or a slot { a, b, ha, hb, lob }: a — the small room at the hub side, b — the one at the
    // outer wall (or none: a takes the slot), ha / hb — whose they are (0 the hub, -1 / 1 the room before / after the slot, 'a' — b opens
    // into a), lob — a is a lobby and the rooms beside the slot open into it. hubs — the rooms of the middle bay, the ones to open into first
    const bay = (f, x0, x1, hx, zs, T, hubs) => {
      const out = [], inner = hx === x0, need = t => (ROOM_NEED[t] || { s: 6 }).s + 1, want = t => PARTI_W[t] || need(t);
      const hub = (r, wide) => { const h = hubs.find(h => (h.x1 === r.x0 || h.x0 === r.x1) && Math.min(h.z1, r.z1) - Math.max(h.z0, r.z0) - 1 >= M.dw + 2); if (h) link(f, r, h, { wide: wide && h.type === 'living' }); };
      T.forEach((t, i) => {
        const z0 = zs[i], z1 = zs[i + 1];
        if (typeof t === 'string') { out[i] = room(f, t, x0, z0, x1, z1); return; }
        if (!t.b) { out[i] = { a: room(f, t.a, x0, z0, x1, z1), t }; return; }
        const wa = clamp(want(t.a), 6, Math.max(6, x1 - x0 - need(t.b))), xm = inner ? x0 + wa : x1 - wa;   // the small room at the hub is as wide as it needs, the outer one takes the rest
        out[i] = { a: room(f, t.a, inner ? x0 : xm, z0, inner ? xm : x1, z1), b: room(f, t.b, inner ? xm : x0, z0, inner ? x1 : xm, z1), t };
      });
      T.forEach((t, i) => {
        const o = out[i];
        if (typeof t === 'string') { const lob = [out[i - 1], out[i + 1]].find(q => q && q.t && q.t.lob); if (lob) link(f, o, lob.a); else hub(o, f === 0 && PARTI_PUB[t]); return; }
        if (!t.ha) hub(o.a); else link(f, o.a, out[i + t.ha]);
        if (o.b) link(f, o.b, t.hb === 'a' ? o.a : out[i + t.hb]);
      });
      for (let i = 0; i + 1 < T.length; i++) if (f === 0 && PARTI_PUB[T[i]] && PARTI_PUB[T[i + 1]]) link(f, out[i], out[i + 1], { wide: 1, open: 1 });   // day rooms in a row are one space
      return out;
    };
    const isBed = t => t === 'bed', closet = (host, wet) => wet ? 'bath' : isBed(host) ? 'wardrobe' : 'storage';
    // the small room at the outer wall of the ground floor is a laundry when an ensuite bathroom stands over it (one stack of pipes)
    const over = cap => { for (let f = 1; f < F; f++) if (bathsOn[f] > (bedsOn[f] >= cap ? 2 : 1)) return true; return false; }, ground = (host, cap) => isBed(host) ? 'wardrobe' : over(cap) ? 'laundry' : 'storage';
    // the sizes: s — the linear scale of the try (the size the player picked, or what the area asked for takes); a parti is made twice,
    // once to measure it at scale 1
    let W = 0, D = 0, zf = 0, zc = 0, sx0 = -1, ok = true;
    const make = s => {
      const sc = (lo, hi, i, min) => Math.max(min, Math.round((lo + rr[i] * (hi - lo)) * s));
      for (const q of fl) q.rooms.length = 0; links.length = 0; fi = 0;
      if (name === 'tri' && F > 1) {
        if (bedsOn[0] > 1) return ok = false;
        const Ws = sc(20, 23, 0, 20), f0 = sc(18, 22, 1, 18), b = Math.max(sd2 + 11, sc(34, 37, 2, 0)), z1 = f0, z2 = f0 + SL, xa = Ws, xb = Ws + HW;
        D = z2 + b; W = xb + Ws; zc = D - sd2; zf = z1; sx0 = xa;
        for (let f = 0; f < F; f++) {
          const hall = room(f, f ? 'corr' : 'hall', xa, 0, xb, zc), st = room(f, 'stairs', xa, zc, xb, D); link(f, st, hall, { full: 1 });
          if (f === 0) {
            const front = bedsOn[0] ? 'bed' : fill();
            bay(f, 0, xa, xa, [0, z1, z2, D], [front, { a: bedsOn[0] ? 'bath' : 'wc', b: ground(front, 3), hb: -1 }, 'living'], [hall]);
            bay(f, xb, W, xb, [0, z2, D], ['kitchen', 'dining'], [hall]);
          } else {
            const nb = bedsOn[f], ty = []; for (let i = 0; i < 4; i++) ty.push(i < nb ? 'bed' : fill());   // the back rooms first: the biggest bedroom looks at the garden
            const two = bathsOn[f] > (nb >= 3 ? 2 : 1), hb = isBed(ty[0]) ? 1 : -1;
            bay(f, 0, xa, xa, [0, z1, z2, D], [ty[2], { a: bathsOn[f] ? 'bath' : 'storage', b: closet(hb > 0 ? ty[0] : ty[2], two), hb }, ty[0]], [hall]);
            if (nb >= 3) bay(f, xb, W, xb, [0, z1, z2, D], [ty[3], { a: bathsOn[f] > 1 ? 'bath' : 'laundry', b: closet(ty[1]), hb: 1 }, ty[1]], [hall]);
            else bay(f, xb, W, xb, [0, z2, D], [ty[3], ty[1]], [hall]);
          }
        }
      } else if (name === 'tri') {
        if (P.beds > 3 || P.baths > 2) return ok = false;
        const Ws = sc(20, 23, 0, 20), Wc = sc(25, 30, 1, 22) | 1, fb = sc(18, 21, 2, 18), bb = sc(18, 22, 3, 18), zh = 11, xa = Ws, xb = Ws + Wc;
        D = fb + SL + bb; W = xb + Ws; zf = zh; zc = D;   // (an odd middle bay: the door stands on the axis to the cell)
        const hall = room(0, 'hall', xa, 0, xb, zh), liv = room(0, 'living', xa, zh, xb, D), hubs = [hall, liv]; link(0, hall, liv, { wide: 1 });
        // the night wing: the bedrooms and the bathroom round a lobby off the living room
        bay(0, xb, W, xb, [0, fb, fb + SL, D], [P.beds >= 2 ? 'bed' : fill(), { a: 'corr', b: 'bath', hb: 'a', lob: 1 }, 'bed'], hubs);
        // the day wing: the kitchen open to the living room at the garden; before it the dining room, or a room with a pantry and a bathroom between
        const dining = P.baths < 2 && P.beds < 3 && rr[4] < .5, front = P.beds >= 3 ? 'bed' : dining ? 'dining' : fill();
        if (dining) bay(0, 0, xa, xa, [0, D >> 1, D], [front, 'kitchen'], hubs);
        else if (P.baths >= 2 || isBed(front)) bay(0, 0, xa, xa, [0, fb, fb + SL, D], [front, { a: rr[5] < .5 ? 'laundry' : 'storage', ha: 1, b: closet(front, P.baths >= 2), hb: -1 }, 'kitchen'], hubs);
        else bay(0, 0, xa, xa, [0, fb, fb + SL, D], [front, { a: rr[5] < .5 ? 'laundry' : 'storage', ha: 1 }, 'kitchen'], hubs);
      } else if (F > 1) {
        // the side hall: the rooms in a row from the street to the garden; a short house keeps its service slot at the street
        if (bedsOn[0] > 1) return ok = false;
        let nM = bedsOn[0] ? 3 : 2; for (let f = 1; f < F; f++) nM = Math.max(nM, bedsOn[f]);
        const Wb = sc(21, 25, 0, 20), f0 = sc(18, 20, 1, 18), m = sc(18, 20, 2, 18), b = Math.max(sd2 + 11, sc(34, 36, 3, 0)), zs = nM === 3 ? [0, f0, f0 + SL, f0 + SL + m] : [0, SL, SL + m];
        D = zs[zs.length - 1] + b; zs.push(D); W = HW + Wb; zc = D - sd2; zf = zs[1]; sx0 = 0;
        for (let f = 0; f < F; f++) {
          const hall = room(f, f ? 'corr' : 'hall', 0, 0, HW, zc), st = room(f, 'stairs', 0, zc, HW, D); link(f, st, hall, { full: 1 });
          const nb = f ? bedsOn[f] : 0, ty = []; for (let i = 0; i < nM; i++) ty.push(f === 0 ? ['living', 'kitchen', bedsOn[0] ? 'bed' : fill()][i] : i < nb ? 'bed' : fill());   // from the garden to the street
          const wet = f === 0 ? (bedsOn[0] ? 'bath' : 'wc') : bathsOn[f] ? 'bath' : 'storage';
          if (nM === 3) { const hb = f && isBed(ty[1]) ? 1 : -1; bay(f, HW, W, HW, zs, [ty[2], { a: wet, b: f ? closet(hb > 0 ? ty[1] : ty[2], bathsOn[f] > 1) : ground(ty[2], 9), hb }, ty[1], ty[0]], [hall]); }
          else bay(f, HW, W, HW, zs, [{ a: wet, b: f ? closet(ty[1], bathsOn[f] > 1) : ground(ty[1], 9), hb: 1 }, ty[1], ty[0]], [hall]);
        }
      } else {
        if (P.beds > 2 || P.baths > 2) return ok = false;
        const Wb = sc(21, 25, 0, 20), f0 = sc(18, 20, 1, 18), m = sc(18, 20, 2, 18), kd = sc(16, 18, 3, 15), ld = sc(20, 24, 4, 19);
        const zs = P.beds >= 2 ? [0, f0, f0 + SL, f0 + SL + m, f0 + SL + m + kd] : [0, f0, f0 + SL, f0 + SL + kd], zH = zs[zs.length - 1], H1 = HW - 2;   // no stairs to hold: a narrower hall
        D = zH + ld; W = H1 + Wb; zf = zH; zc = D;
        const hall = room(0, 'hall', 0, 0, H1, zH), liv = room(0, 'living', 0, zH, W, D); link(0, hall, liv, { wide: 1 });
        const slot = { a: 'bath', b: closet('bed', P.baths >= 2), hb: P.beds >= 2 ? 1 : -1 }, out = bay(0, H1, W, H1, zs, P.beds >= 2 ? ['bed', slot, 'bed', 'kitchen'] : ['bed', slot, 'kitchen'], [hall]);
        link(0, out[out.length - 1], liv, { wide: 1, open: 1 });
      }
      return ok;
    };
    if (!make(1)) return null;
    const size = Math.sqrt([.84, 1, 1.2][P.size == null ? 1 : P.size]);
    make(P.area ? clamp(Math.sqrt(P.area * k * k / .04 / F / ((W - 1) * (D - 1))), .8, 1.4) : size);
    if (D > 100 || W > 108) return null;   // the house fits the slot of a neighbour on its street and the lot of a home
    // mirrored for variety; then the doors through the walls the rooms share
    if (mirror) { for (const q of fl) for (const r of q.rooms) { const a = W - r.x1, b = W - r.x0; r.x0 = a; r.x1 = b; } if (sx0 >= 0) sx0 = W - sx0 - HW; }
    for (const [f, a, b, o] of links) if (!this.door(fl[f], a, b, o, M, oh)) return null;
    const plan = { seed, kind, W, D, F, zf, zc, floors: fl, cabin: false, stairs: F > 1 ? { x0: sx0, flip } : null, garage: !!P.garage, pen: 0, area: Math.round((W - 1) * (D - 1) * .04 * F / (k * k)) };
    plan.hm = M; plan.parti = name; plan.sym = name === 'tri' ? 1 : 0; plan.wings = []; plan.wl = plan.wr = plan.wb = 0;
    const hall = fl[0].rooms.find(r => r.type === 'hall'), iw = hall.x1 - hall.x0 - 1; plan.door = { x: hall.x0 + 1 + ((iw - M.dw) >> 1), w: M.dw, h: M.dh };
    const prio = { living: 0, dining: 1, kitchen: 2 }, gr = fl[0].rooms.filter(r => r.z1 === D && r.type in prio).sort((a, b) => prio[a.type] - prio[b.type])[0];
    if (gr) plan.gdoor = { x: gr.x0 + 1 + ((gr.x1 - gr.x0 - 1 - M.dw) >> 1), w: M.dw, h: M.dh };
    this.wins(plan, K);
    return plan;
  },
  // a door through the wall rooms a and b share: o.wide — an opening as tall as the storey along the whole shared stretch (o.open — the two
  // are one space), o.full — the whole stretch (the foot of the stairs); false when they share no wall a door fits into
  door(fl, a, b, o, M, oh) {
    let ax = '', line = 0, lo = 0, hi = -1;
    for (const [p, q] of [[a, b], [b, a]]) {
      if (p.x1 === q.x0 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) - 1 > hi - lo + 1) { ax = 'z'; line = p.x1; lo = Math.max(a.z0, b.z0) + 1; hi = Math.min(a.z1, b.z1) - 1; }
      if (p.z1 === q.z0 && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) - 1 > hi - lo + 1) { ax = 'x'; line = p.z1; lo = Math.max(a.x0, b.x0) + 1; hi = Math.min(a.x1, b.x1) - 1; }
    }
    const len = hi - lo + 1; if (len < 5) return false;
    let w = Math.min(M.dw, len), h = M.dh, s = len >= w + 2 ? lo + 1 + ((len - 2 - w) >> 1) : lo + ((len - w) >> 1);
    if (o.full) { w = len; s = lo; h = oh; } else if (o.wide && len >= 9) { w = len - (len > 9 ? 2 : 0); s = lo + (len > 9 ? 1 : 0); h = oh; if (o.open) a.open = b.open = 1; }
    fl.doors.push(ax === 'x' ? { ax, x: s, z: line, w, h } : { ax, x: line, z: s, w, h });
    return true;
  },
  // the windows of every room that looks outside: [sill, height, max width] by the house type and the room (WINS), clear of the doors, the
  // garage and the corner towers. On a mirrored street face a room and its mate across the door share one form
  wins(plan, K) {
    const { W, D, F, floors } = plan, M = plan.hm, oh = M.fh - 2, WP = WINS[K.win], wk = M.wk, kv = oh / 13, vs = v => Math.round(v * kv);
    const spec = t => { const [a, b, c] = winSpec(K, t === 'hall' || t === 'corr' ? 'bed' : t); return [vs(a), vs(b), Math.round(c * wk)]; };
    const blockers = (f, ax, fixed) => {
      const b = [];
      for (const [tx, tz] of K.tw || []) { const L = ax === 'x' ? W : D, c = ax === 'x' ? tx : tz; if ((ax === 'x' ? tz * D : tx * W) === fixed) b.push(c ? [L - 5, L + 9] : [-9, 5]); }
      if (f) return b;
      if (ax === 'x' && fixed === 0) b.push([plan.door.x, plan.door.x + plan.door.w - 1]);
      if (ax === 'x' && fixed === D && plan.gdoor) b.push([plan.gdoor.x, plan.gdoor.x + plan.gdoor.w - 1]);
      if (ax === 'z' && fixed === W && plan.garage) b.push([0, 31]);
      return b;
    };
    const seg = (fl, f, ax, fixed, a0, a1, [sill, h, maxW]) => {
      let parts = [[a0, a1]];
      for (const d of blockers(f, ax, fixed)) parts = parts.flatMap(([s, e]) => d[1] < s || d[0] > e ? [[s, e]] : [[s, d[0] - 2], [d[1] + 2, e]]);
      for (const [s, e] of parts) {
        const L = e - s + 1; if (L < 5) continue;
        const row = WP.p && h > vs(3), n = row ? Math.max(1, Math.floor(L / Math.round(WP.p * wk))) : maxW > 3 && L >= Math.round(28 * wk) ? 2 : 1, each = Math.floor(L / n);
        for (let i = 0; i < n; i++) {
          const w = maxW <= Math.round(3 * wk) ? Math.round(3 * wk) : clamp(each - 4, 3, maxW), a = s + i * each + ((each - w) >> 1), arch = row && WP.a ? 1 : 0;
          fl.wins.push(ax === 'x' ? { ax, x: a, z: fixed, w, sill, h, arch } : { ax, x: fixed, z: a, w, sill, h, arch });
        }
      }
    };
    floors.forEach((fl, f) => {
      for (const r of fl.rooms) {
        if (r.type === 'stairs') { if (r.z1 === D) fl.wins.push({ ax: 'x', x: r.x0 + 4, z: D, w: 5, sill: f < F - 1 ? vs(10) : vs(5), h: vs(6) }); continue; }
        let sp = spec(r.type), sf = sp;
        if (plan.sym && r.z0 === 0) { const q = fl.rooms.find(q => q !== r && q.z0 === 0 && q.x0 === W - r.x1 && q.x1 === W - r.x0); if (q) { const o = spec(q.type); sf = [Math.max(sp[0], o[0]), Math.min(sp[1], o[1]), Math.min(sp[2], o[2])]; } }
        if (r.z0 === 0) seg(fl, f, 'x', 0, r.x0 + 1, r.x1 - 1, sf);
        if (r.z1 === D) seg(fl, f, 'x', D, r.x0 + 1, r.x1 - 1, sp);
        if (r.x0 === 0) seg(fl, f, 'z', 0, r.z0 + 1, r.z1 - 1, sp);
        if (r.x1 === W) seg(fl, f, 'z', W, r.z0 + 1, r.z1 - 1, sp);
      }
      // a mirrored street face: the windows left of the axis of the door, and their images right of it (cell for cell)
      if (plan.sym) { const keep = fl.wins.filter(n => !(n.ax === 'x' && n.z === 0 && 2 * n.x + n.w - 1 > W)), im = keep.filter(n => n.ax === 'x' && n.z === 0 && 2 * n.x + n.w - 1 < W).map(n => Object.assign({}, n, { x: W - n.x - n.w + 1 })); fl.wins = keep.concat(im); }
    });
  },
};
