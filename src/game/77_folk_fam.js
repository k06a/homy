// ---------- what a household does together: children taken and fetched, the family outing and its picnic, two at the shop ----------
// The contract: a thing two or more people do at one hour is decided once by the group, from the seed of the group and the day, and every
// member's day (Folk.appts, Folk.day of 77_folk.js) only asks for the answer. What the many decided comes first:
//   work → the children of the household (Folk.escorts) → the outing of the whole family (Folk.fam: a walk or a picnic)
//        → two of a household at the shop (Folk.pair) → two friends (Folk.meet of 77_folk.js).
// Each level asks Folk.bound for the hours its members are held by the levels above and takes the nearest free hour (Folk.slot) or does
// not happen that day. A place on the ground is asked of the plan (Folk.grass, Folk.stood, Folk.lawns) and is one group's for its hours
// (Folk.rugs). Nothing here is stored or stepped: the same household and day give the same answer wherever it is asked.
const FOLK_ESC = 10;        // a child younger than this is taken to the nursery or the school and fetched by one of the household who is free at that hour (Folk.escorts)
const FOLK_PAIR = [.22, .45];   // the share of working days, of days off, on which two of a household go for the groceries together (Folk.pair)
const FOLK_PICNIC = .35;    // the share of the family outings that are a picnic: a blanket on the grass, everybody round it
Object.assign(Folk, {
  // A place for a blanket: open grass of the park nearest to the house (a park with lawns, not a pitch or a skate park), else of
  // the meadow a short walk from it; neither: the family goes for its walk.
  // grass: a blanket's length and a step around the point is the plain ground v of the plan with nothing of the plan on it: no
  // path, water, bed, bush, bench or trunk (the mask alone says "park" under a bush too: the first blanket lay under one).
  // lawns: the clear places of a park, a blanket apart from each other, found once
  grass(P, x, z, v, pad) {
    const m = P.m, S = P.S, sd = this.stood(P), cx = Math.round(x) - P.ox, cz = Math.round(z) - P.oz, u = 7 + (pad || 0), w = 5 + (pad || 0);
    for (let j = -w; j <= w; j++) for (let i = -u; i <= u; i++) { const a = cx + i, b = cz + j, q = b * S + a; if (a < 0 || b < 0 || a >= S || b >= S || m[q] !== v || sd[q]) return false; }
    return true;
  },
  // the cells of the plan something stands on or is laid over: a box of it (a bush, a hedge, a bed, a bench, a lamp post, a kerb), a tree
  stood(P) {
    if (P.sd) return P.sd; const S = P.S, o = P.sd = new Uint8Array(S * S), fill = (x0, z0, x1, z1) => { x0 = Math.max(0, Math.round(x0) - P.ox); x1 = Math.min(S - 1, Math.round(x1) - P.ox); z0 = Math.max(0, Math.round(z0) - P.oz); z1 = Math.min(S - 1, Math.round(z1) - P.oz); for (let z = z0; z <= z1; z++) if (x1 >= x0) o.fill(1, z * S + x0, z * S + x1 + 1); };
    for (const b of P.boxes) fill(b[0], b[2], b[3], b[5]);
    for (const t of P.trees || []) fill(t.x - 2, t.z - 2, t.x + 2, t.z + 2);
    for (const q of P.seats || []) fill(q.x - 2, q.z - 2, q.x + 2, q.z + 2);
    for (const l of P.lamps || []) fill(l[0] - 1, l[1] - 1, l[0] + 1, l[1] + 1);
    return o;
  },
  lawns(P, q) {
    if (q.lw) return q.lw; const o = q.lw = [];
    for (let z = q.z - q.d * .45; z <= q.z + q.d * .45; z += 2) for (let x = q.x - q.w * .45; x <= q.x + q.w * .45; x += 2) if (!o.some(p => Math.abs(p[0] - x) < 15 && Math.abs(p[1] - z) < 11) && this.grass(P, x, z, SM.PARK)) o.push([x, z]);
    return o;
  },
  // the places a family would spread its blanket at, the first it likes best: the lawns of the nearest park that has some, from a
  // lawn of its choice on; no such park near (a village, a small town, a quarter far from the parks): a few points of open ground a
  // short walk from the house, a few steps clear of walls, fences and streets. [] — none (a house deep among streets, a land of snow)
  lawnC(P, ag, R) {
    const h = ag.hh.home, far = q => Math.hypot(q.x - h.x, q.z - h.z), nm = '🧺 ' + tr('лужайка в парке', 'the lawn of the park'), o = []; if (P.s.b === 1) return o;   // (nobody sits down in the snow)
    for (const q of P.parks.filter(q => !q.sp && far(q) < 230).sort((a, b) => far(a) - far(b))) { const L = this.lawns(P, q), k = R.int(0, Math.max(0, L.length - 1)); if (L.length) return L.map((p, i) => { const c = L[(i + k) % L.length]; return { x: c[0], z: c[1], nm }; }); }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, r = R.range(30, 70), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (this.grass(P, x, z, 0, 6)) o.push({ x, z, nm: '🧺 ' + tr('луг за домом', 'the meadow behind the house') }); }
    return o;
  },
  // Who has which lawn on a day: the families of the settlement that want a picnic, in the order of their houses, each the first of
  // its places that no blanket spread at those hours lies on (a Map household → place; none left: not in it, the family walks)
  rugs(P, D, wd) {
    if (P.rg && P.rg.D === D) return P.rg.M; const M = new Map(), T = []; P.rg = { D, M };
    for (const hh of P.hh) { const f = this.fam0(P, hh, D, wd), c = f && f.pic && f.pic.C.find(c => !T.some(t => f.pic.s < t[3] && t[2] < f.pic.e && Math.abs(t[0] - c.x) < 15 && Math.abs(t[1] - c.z) < 11)); if (c) { M.set(hh, c); T.push([c.x, c.z, f.pic.s, f.pic.e]); } }
    return M;
  },
  // Who of a household takes its small children to the nursery or the school in the morning and fetches them (a function of the
  // household and the day of the week alone): the youngest first, each child gets the one who is free at that hour — nothing to do
  // then, or a shift that starts after the way from there to work (ends before the way back) — a grown-up without a shift before a
  // grandparent before one who works before a big sister or brother; one grown-up takes all who go to one place at one hour.
  // Returns a Map child → { am, pm } (somebody of the household or null: the child walks alone), pace: the pace they walk at together
  escorts(hh, wd) {
    const E = hh.esc || (hh.esc = []); if (E[wd]) return E[wd];
    const M = E[wd] = new Map(), at = a => a.job.pl || (a.job.sh ? this.shopPl(a.job.sh) : hh.pl), busy = [];
    const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) * 1.4 / FOLK_SP + .1;
    for (const k of hh.mem.filter(m => m.role === 'k' && m.age < FOLK_ESC && this.works(m, wd) && at(m) !== hh.pl).sort((a, b) => a.age - b.age)) {
      const pl = at(k), J = k.job, r = { am: null, pm: null, sp: k.sp }, far = Math.hypot(pl.x - hh.pl.x, pl.z - hh.pl.z) > 130;
      for (const [key, t] of [['am', J.s], ['pm', J.e]]) {
        let best = null, bs = 1e9;
        for (const c of hh.mem) {
          if (c === k || c.role === 'k' && c.age < 11) continue; const sh = this.shift(c, wd), g = sh ? gap(pl, at(c)) : 0;
          if (sh && sh[0] < t + g && sh[1] > t - g) continue;   // at work then, or on the way there
          if (busy.some(b => b.c === c && Math.abs(b.t - t) < .6 && b.pl !== pl)) continue;   // with another child elsewhere
          const sc = (c.role === 'k' ? 3 : sh ? 2 : c.role === 'o' ? 1 : 0) + hh.mem.indexOf(c) * .01 - (c.car && far ? .6 : 0);   // (a long way: rather whoever has a car)
          if (sc < bs) { bs = sc; best = c; }
        }
        r[key] = best; if (best) { busy.push({ c: best, t, pl }); r.sp = Math.min(r.sp, best.sp); }
      }
      M.set(k, r);
    }
    return M;
  },
  // The outing of the whole family at a weekend, decided by the household: a walk in the park at the pace of the slowest and maybe a
  // treat after it, or a picnic (FOLK_PICNIC): a blanket on the grass, everybody round it for an hour or two.
  // fam0: what the household would like, { walk: { pl, s, d, p2, s2, d2, e }, pic: { C (its places for a blanket, Folk.lawnC), s, d, e } }
  // (either may be missing), at an hour when nobody of the family is at work (one who works at a weekend: before the shift or after
  // it), else not that day. fam: what it gets: the picnic where the settlement leaves it a lawn (Folk.rugs), else the walk.
  // Returns { s, e (the hours), d, and q (the place of the blanket) or pl (the park), p2 (the treat), s2, d2 } or null
  fam0(P, hh, D, wd) {
    if (hh.f0 && hh.f0.D === D) return hh.f0.v;
    const set = v => (hh.f0 = { D, v }).v, R = this.R(hh.seed, 61, D); if (wd < 5 || hh.mem.length < 2 || R() >= .55) return set(null);
    const lead = hh.mem[0], pl = this.spot(P, lead, 'park', R, wd), s = R.range(10.3, 15.3), d = R.range(.5, .9), p2 = R() < .6 ? this.spot(P, lead, ['ice', 'cafe', 'pizza'], R, wd) : null;
    const C = R() < FOLK_PICNIC ? this.lawnC(P, lead, R) : [], d1 = R.range(1.3, 2.1), d2 = R.range(.35, .55);
    const h = hh.pl, way = (a, b, v) => Math.hypot(a.x - b.x, a.z - b.z) * 1.4 / v, Wk = [];
    for (const m of hh.mem) { const sh = this.shift(m, wd), J = m.job; if (sh) { const g = way(J.pl || (J.sh ? this.shopPl(J.sh) : h), h, m.sp) + .15; Wk.push([sh[0] - g, sh[1] + g]); } }
    const at = (p, s0, len, hi) => { const w = way(h, p, hh.sp) * 1.1 + .1, t = this.slot(Wk, s0 - w, len + w * 2, 9.4, hi - w); return t == null ? null : Wk.length ? t + w : s0; }, o = {};
    if (C.length) { const t = at(C[0], Math.min(s, 13.4), d1, 13.4); if (t != null) o.pic = { C, s: t, d: d1, e: t + d1 }; }
    if (pl) { const g2 = p2 ? way(pl, p2, hh.sp) + .09 : 0, len = d + g2 + (p2 ? d2 : 0), t = at(pl, s, len, 15.3); if (t != null) o.walk = { pl, s: t, d, p2, s2: p2 ? t + d + g2 : 0, d2, e: t + len }; }
    return set(o.pic || o.walk ? o : null);
  },
  fam(P, hh, D, wd) {
    const f = this.fam0(P, hh, D, wd); if (!f) return null;
    const q = f.pic && this.rugs(P, D, wd).get(hh); return q ? { q, s: f.pic.s, d: f.pic.d, e: f.pic.e } : f.walk || null;
  },
  // The hours somebody is not free for a thing fewer people decide, from the door of the house and back to it: the children they take
  // and fetch and the outing of the family; lv 2: the groceries for two as well. (Work is the caller's: it knows its own margins.)
  // What the many decided comes first: the family before two of it, two of a household before two friends
  bound(P, m, D, wd, lv) {
    const hh = m.hh, h = hh.pl, way = (p, v) => Math.hypot(p.x - h.x, p.z - h.z) * 1.4 / v * 1.1 + .15, B = [];
    for (const [k, E] of this.escorts(hh, wd)) { const J = k.job, w = way(J.pl || this.shopPl(J.sh), E.sp); if (E.am === m) B.push([J.s - w, J.s + .05 + w]); if (E.pm === m) B.push([J.e - .05 - w, J.e + w]); }
    const f = this.fam(P, hh, D, wd); if (f) B.push([f.s - way(f.q || f.pl, hh.sp), f.e + way(f.p2 || f.q || f.pl, hh.sp)]);
    if (lv > 1) { const pr = this.pair(P, hh, D, wd); if (pr && (pr.a === m || pr.b === m)) { const w = way(pr.w.p, pr.sp); B.push([pr.w.s - w, pr.w.s + pr.w.d + w]); } }
    return B;
  },
  // the hour nearest after s, else before it, from which d hours are free of the spans B, between lo and hi (null: there is none)
  slot(B, s, d, lo, hi) {
    const hit = t => B.find(b => t < b[1] && t + d > b[0]); let t = s, b;
    for (let i = 0; i < 6 && (b = hit(t)); i++) t = b[1]; if (!hit(t) && t <= hi) return t;
    t = s; for (let i = 0; i < 6 && (b = hit(t)); i++) t = b[0] - d; return !hit(t) && t >= lo ? t : null;
  },
  // Two of a household go for the groceries together: on some days (FOLK_PAIR, by the seed of the household and the day) two of its
  // grown members, to one shop at one hour after the work of both, side by side at the pace of the slower one. Decided by the
  // household, so both get the same answer: { a, b, sp, w: the visit } or null
  pair(P, hh, D, wd) {
    if (hh.pr && hh.pr.D === D) return hh.pr.v;
    const L = hh.mem.filter(m => m.role !== 'k' || m.age > 11), R = this.R(hh.seed, 62, D), set = v => (hh.pr = { D, v }).v;
    if (L.length < 2 || R() >= FOLK_PAIR[wd > 4 ? 1 : 0]) return set(null);
    const a = L[R.int(0, L.length - 1)], b = L.filter(m => m !== a)[R.int(0, L.length - 2)], pl = this.spot(P, a, FOLK_DO.food.at, R, wd, D); if (!pl || !pl.sh) return set(null);
    // they leave from the door of the house together: after the work of both and the way home from it
    const sp = Math.min(a.sp, b.sp), h = hh.pl, way = (p, q, v) => Math.hypot(p.x - q.x, p.z - q.z) * 1.4 / v + .04, go = way(h, pl, sp) * 1.1 + .15;
    let lo = wd > 4 ? 10 : 9.5; for (const m of [a, b]) { const sh = this.shift(m, wd), J = m.job; if (sh) lo = Math.max(lo, sh[1] + way(J.pl || (J.sh ? this.shopPl(J.sh) : h), h, m.sp) + go); }
    const T = VENUES[pl.sh.kind].h, d = R.range(.4, .7), hi = Math.min(T[1] - d - .2, 18.6); if (lo > hi) return set(null);
    // not while one of them is with the children or the family is out (Folk.bound)
    const t = this.slot([...this.bound(P, a, D, wd, 1), ...this.bound(P, b, D, wd, 1)], R.range(lo, hi) - go, go + d + go, lo - go, hi - go); if (t == null) return set(null);
    return set({ a, b, sp, w: { fx: 1, p: pl, s: t + go, d, e: '🛒', tx: '🛒 ' + tr('за покупками вдвоём', 'is shopping together'), bag: 1, hb: 1, two: 1 } });
  },
});
