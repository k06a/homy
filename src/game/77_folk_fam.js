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
const FOLK_BIG = { d: [.6, 1], far: 450 };   // the big shopping of the week (Folk.big): how long it takes, hours, and how far the shop with the car park may be, cells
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
  // Two children of one place at two hours have one grown-up only where the way home and back fits between the hours.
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
          if (busy.some(b => b.c === c && b.k !== k && b.pl === pl && b.t !== t && Math.abs(b.t - t) < 2 * (gap(pl, hh.pl) - .1) + .05)) continue;   // with another child at the same place at another hour, and the way home and back does not fit between the two
          const sc = (c.role === 'k' ? 3 : sh ? 2 : c.role === 'o' ? 1 : 0) + hh.mem.indexOf(c) * .01 - (c.car && far ? .6 : 0);   // (a long way: rather whoever has a car)
          if (sc < bs) { bs = sc; best = c; }
        }
        r[key] = best; if (best) { busy.push({ c: best, t, pl, k }); r.sp = Math.min(r.sp, best.sp); }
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
    if (lv > 1) { const pr = this.pair(P, hh, D, wd); if (pr && (pr.a === m || pr.b === m)) { const w = Math.max(way(pr.w.p, pr.sp), pr.w.lead || 0); B.push([pr.w.s - w, pr.w.s + pr.w.d + w]); } }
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
    const L = hh.mem.filter(m => m.role !== 'k' || m.age > 11), R = this.R(hh.seed, 62, D), set = v => (hh.pr = { D, v }).v, bg = this.big(P, hh);
    // (the day of the big shopping: the two of it, at the shop with the car park; a week it finds no hour for is a week like the others)
    if (bg && bg.wd === wd) { const v = this.pairAt(P, hh, D, wd, bg.a, bg.b, bg.pl, this.R(hh.seed, 63, D), FOLK_BIG.d, '🛒 ' + tr('за покупками на неделю', 'is doing the shopping of the week'), bg.est * 1.1 + .05); if (v) return set(v); }
    if (L.length < 2 || R() >= FOLK_PAIR[wd > 4 ? 1 : 0]) return set(null);
    const a = L[R.int(0, L.length - 1)], b = L.filter(m => m !== a)[R.int(0, L.length - 2)], pl = this.spot(P, a, FOLK_DO.food.at, R, wd, D); if (!pl || !pl.sh) return set(null);
    return set(this.pairAt(P, hh, D, wd, a, b, pl, R, [.4, .7], '🛒 ' + tr('за покупками вдвоём', 'is shopping together')));
  },
  // (lead: the hours the way takes when it is longer than the walk, the big shopping by car; the two are free that long before and
  // after, and the day of each of them keeps it free, Folk.day: w.lead; with what they bought they go home first, hm1)
  pairAt(P, hh, D, wd, a, b, pl, R, dur, tx, lead) {
    // they leave from the door of the house together: after the work of both and the way home from it
    const sp = Math.min(a.sp, b.sp), h = hh.pl, way = (p, q, v) => Math.hypot(p.x - q.x, p.z - q.z) * 1.4 / v + .04, go = Math.max(way(h, pl, sp) * 1.1, lead || 0) + .15;
    let lo = wd > 4 ? 10 : 9.5; for (const m of [a, b]) { const sh = this.shift(m, wd), J = m.job; if (sh) lo = Math.max(lo, sh[1] + way(J.pl || (J.sh ? this.shopPl(J.sh) : h), h, m.sp) + go); }
    const T = VENUES[pl.sh.kind].h, d = R.range(dur[0], dur[1]), hi = Math.min(T[1] - d - .2, 18.6); if (lo > hi) return null;
    // not while one of them is with the children or the family is out (Folk.bound)
    const t = this.slot([...this.bound(P, a, D, wd, 1), ...this.bound(P, b, D, wd, 1)], R.range(lo, hi) - go, go + d + go, lo - go, hi - go); if (t == null) return null;
    return { a, b, sp, w: Object.assign({ fx: 1, p: pl, s: t + go, d, e: '🛒', tx, bag: 1, hb: 1, two: 1 }, lead ? { lead, hm1: 1, big: 1 } : null) };
  },
  // The big shopping of the week: a household with a car goes for it once a week, on a day of its own that both have off (Saturday
  // or Sunday first), to a food shop with a car park of its own (a market: P.parking[].shop): the driver of the car and one more of
  // the house, who rides along (Folk.rides). The day is laid out on foot like every other (the car may only make it quicker,
  // Folk.carDay), so the shop is no further than FOLK_BIG.far; one round the corner is walked to. { wd, a, b, pl } or null: no car,
  // nobody to come along, no such shop, no day off together
  big(P, hh) {
    if (hh.big !== undefined) return hh.big; hh.big = null;
    const a = hh.car && hh.car.drv, L = a ? hh.mem.filter(m => m !== a && (m.role !== 'k' || m.age > 11)).sort((x, y) => (x.role === 'k') - (y.role === 'k')) : [], h = hh.home; if (!L.length) return null;
    let sh = null, bv = 0;
    for (const lot of P.parking) {
      const s = lot.shop; if (!s || !lot.ok || !FOLK_DO.food.at.includes(s.kind)) continue; const d = Math.hypot(s.x - h.x, s.z - h.z); if (d > FOLK_BIG.far) continue;
      const v = (.6 + hash2(s.x, hh.i, 9)) / (60 + d); if (v > bv) { bv = v; sh = s; }   // (a city has several: the nearer one mostly)
    }
    const pl = sh && this.shopPl(sh), lot = sh && this.lotOf(P, pl); if (!lot) return null;
    // the day and who comes along: the first day of the household's order that the shop is open and two of them have off (most have
    // the week's end first, Saturday or Sunday; a third the working days, where those who do not work on them shop when the shop is empty)
    const q = hash2(hh.i, 23, hh.seed & 4095), W = q < .5 ? [5, 6] : [6, 5], wk = []; for (let i = 0; i < 5; i++) wk.push((i + hh.i) % 5); if (q > .33 && q < .67) W.unshift(...wk); else W.push(...wk);
    let wd = -1, b = null; for (const w of W) { if (!this.openOn(sh, w) || this.shift(a, w)) continue; b = L.find(m => !this.shift(m, w)); if (b) { wd = w; break; } } if (!b) return null;
    return hh.big = { wd, a, b, pl, est: this.carEst(P, a, hh.pl, a.car.st, lot, pl, Math.min(a.sp, b.sp)) };   // (est: the way by car, as the driver's day will count it)
  },
});
