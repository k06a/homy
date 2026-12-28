// ---------- profession agency, active workplace duty and Spiral Dynamics at work ----------
// Completes workplace behaviour for townsfolk (77_folk.js) and links town craftsmen to repair crews (79_fix.js):
//   1. active duty Inside & Outside Venues (FolkWork.inside) — shopkeepers, baristas, waiters, doctors, firefighters, librarians,
//      museum/college stewards and mechanics rotate deterministically across counters, shelves, indoor/terrace tables, wards and bays;
//   2. active outdoor & trade rounds (FolkWork.trade, FolkWork.safe) — farmers work multiple field strips, park gardeners tend parks,
//      flowerbeds and greenhouses, sweepers cover plazas and stops, every post snapped onto open walkable ground (never closed cells);
//   3. breaks & evening leisure (FolkWork.wishes) — deterministic midday lunch and after-shift plaza/park/cafe/observatory unwind wishes;
//   4. Spiral Dynamics at work (FolkWork.spiral, FolkWork.afterPlace) — under stress (blast, fire, storm), non-emergency outdoor workers
//      pause stalls and seek doorway shelter while Blue/Orange emergency/repair/medical roles step up briskly toward duty; in calm
//      (Green/Yellow/Turquoise), shopkeepers, gardeners and stewards greet passersby warmly and tend plants and books.
// Pure function of world seed, Sim.rnd and Life clock: zero Math.random(), zero wall clock.
const FOLK_ROLE = {
  // vMeme baseline (4 Blue duty/order, 5 Orange craft/commerce, 6 Green community/biophilia, 7 Yellow inquiry) and flags:
  //   em: emergency/medical/repair responder under stress · food: table & terrace service · ext: outdoor display tending ·
  //   ward: clinical rounds · bay: vehicle/engine bay checks · cur: stacks/exhibits/conservatory stewardship
  police: { v: 4, em: 1 }, fire: { v: 4, em: 1, bay: 1 }, hospital: { v: 4, em: 1, ward: 1 }, clinic: { v: 4, em: 1, ward: 1 },
  dentist: { v: 5, ward: 1 }, vet: { v: 6, ward: 1 }, townhall: { v: 4, em: 1, cur: 1 }, court: { v: 4, cur: 1 },
  post: { v: 4 }, school: { v: 5, cur: 1 }, kinder: { v: 6, cur: 1 }, library: { v: 6, cur: 1 }, museum: { v: 7, cur: 1 },
  uni: { v: 7, cur: 1 }, culture: { v: 6, cur: 1 }, commons: { v: 6, cur: 1 },
  works: { v: 4, em: 1, bay: 1 }, service: { v: 5, em: 1, bay: 1 }, factory: { v: 5, bay: 1 }, warehouse: { v: 5, bay: 1 },
  office: { v: 5 }, bank: { v: 5 }, realty: { v: 5 }, tech: { v: 5 }, dealer: { v: 5 },
  market: { v: 5, ext: 1 }, hall: { v: 5, ext: 1 }, green: { v: 6, ext: 1 }, flowers: { v: 6, ext: 1 },
  cafe: { v: 6, food: 1 }, tea: { v: 6, food: 1 }, bakery: { v: 5, food: 1 }, pizza: { v: 5, food: 1 },
  ice: { v: 6, food: 1 }, tavern: { v: 5, food: 1 }, rest: { v: 5, food: 1 }, burger: { v: 5, food: 1 },
  noodle: { v: 5, food: 1 }, kebab: { v: 5, food: 1 }, bar: { v: 5, food: 1 },
};

const FolkWork = {
  // keyed deterministic draw using Sim.rnd (with hash2 fallback in minimal VM harnesses where 71_sim is omitted)
  rnd(seed, id, t, stream) {
    if (typeof Sim !== 'undefined' && Sim.rnd) return Sim.rnd(seed | 0, id, t | 0, stream | 0);
    return hash2((Number(id) | 0) ^ Math.imul((t | 0) + 1, 0x9e3779b1), stream | 0, seed | 0);
  },

  // ensures an outdoor duty coordinate stands on open ground in P.m (independent of whether P.nav is built yet) and sets snap: 1
  safe(P, x, z, nm, extra) {
    let sx = x, sz = z;
    if (P && P.m) {
      const S = P.S, m = P.m, sd = Folk.stood ? Folk.stood(P) : null;
      outer: for (let r = 0; r <= 12; r += 2) for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) {
        const lx = Math.round(x + dx - P.ox), lz = Math.round(z + dz - P.oz);
        if (lx < 2 || lz < 2 || lx >= S - 2 || lz >= S - 2) continue;
        const q = lz * S + lx, mv = m[q];
        if (mv !== SM.BLD && mv !== SM.WATER && (!sd || !sd[q])) { sx = P.ox + lx + .5; sz = P.oz + lz + .5; break outer; }
      }
    }
    return Object.assign({ x: sx, z: sz, snap: 1, nm: nm || '' }, extra || null);
  },

  // collects biophilic garden, park, conservatory/greenhouse and floral duty posts across plan P
  greenSpots(P) {
    if (P._gsp) return P._gsp;
    const out = [], nm = FOLK_DO.garden ? FOLK_DO.garden.e + ' ' + FOLK_DO.garden.n : '';
    for (const pk of P.parks || []) {
      out.push(this.safe(P, pk.x, pk.z, nm));
      if (pk.w > 30) out.push(this.safe(P, pk.x + pk.w * .25, pk.z - pk.d * .2, nm));
    }
    for (const E of P.est || []) for (const pt of E.plots || []) {
      if (pt.out === 'green' || pt.green) out.push(this.safe(P, (pt.x0 + pt.x1) * .5, (pt.z0 + pt.z1) * .5, nm));
    }
    for (const sh of P.shops || []) {
      const k = sh.kind;
      if (k === 'flowers' || k === 'green') out.push(this.safe(P, sh.x + (sh.dir === 1 ? 3 : sh.dir === 3 ? -3 : 0), sh.z + (sh.dir === 2 ? 3 : sh.dir === 0 ? -3 : 0), Venue.name(k)));
    }
    return P._gsp = out;
  },

  // multi-station active duty inside & right outside venues over [t0, t1]; starts after v.p and ends at v.p for exact continuity
  inside(P, ag, v, sh, inn, t0, t1, R, add, go, pick) {
    const J = ag.job; if (!J || J.k !== 'staff' && J.k !== 'mail') return false;
    const sp = inn.spots, sk = sh.kind, role = FOLK_ROLE[sk] || { v: 5 }, stay = Math.max(.05, t1 - t0);
    if (J.k === 'mail') {
      add(inn.door[0], inn.door[1], .001, 0, 0);
      const q = pick(sp.staff, 1) || pick(sp.staff, 0) || pick(sp.queue, 0); if (q) go(q, 1, 3);
      add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0);
      return true;
    }
    const n = v.pn != null ? v.pn : J.n, multi = stay >= .85;
    if (sk === 'office' || sk === 'bank' || sk === 'realty') {
      const desk = sk === 'office' && n > 0 && sp.sit.length ? pick(sp.sit, n - 1) : pick(sp.staff, n) || pick(sp.sit, n);
      const alt = sp.browse.length ? pick(sp.browse, n + R.int(0, 3)) : sp.staff.length > 1 ? pick(sp.staff, n + 1) : null;
      add(inn.door[0], inn.door[1], .001, 0, 0);
      if (desk) go(desk, multi && alt ? .55 : 1, desk && sp.sit.includes(desk) ? 2 : 3);
      if (multi && alt && alt !== desk) { go(alt, .15, 1); if (desk) go(desk, .3, desk && sp.sit.includes(desk) ? 2 : 3); }
      add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0);
      return true;
    }
    const main = (n < sp.staff.length ? sp.staff[n] : null) || (role.bay && sp.browse.length ? pick(sp.browse, n) : null) || pick(sp.staff, n) || pick(sp.browse, n) || pick(sp.queue, 0);
    add(inn.door[0], inn.door[1], .001, 0, 0);
    if (main) go(main, multi ? .45 : 1, 3);
    if (multi) {
      if (role.food) {
        // baristas, cooks and waiters tend indoor tables and daytime pavement cafe terraces between counter stints
        const tbl = sp.sit.length ? pick(sp.sit, n + R.int(0, 7)) : null;
        if (tbl && n > 0 || tbl && !sp.out.length) { go(tbl, .14, 1); if (main) go(main, .22, 3); }
        if (sp.out.length && t0 >= 8 && t1 <= 21 && (n > 0 || R() < .65)) {
          const ter = pick(sp.out, n + R.int(0, 5));
          add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0);
          go(ter, .16, 3, sp.out);
          add(v.p.x, v.p.z, 0, 0, 0); add(inn.door[0], inn.door[1], .001, 0, 0);
          if (main) go(main, .25, 3);
        }
      } else if (role.ext) {
        // greengrocers, florists and market staff inspect aisles and tend outdoor crates / flowerpots by the entrance
        const br = sp.browse.length ? pick(sp.browse, n + R.int(0, 5)) : null;
        if (br && br !== main) go(br, .18, 3);
        const fx = sh.dir === 1 ? 2.2 : sh.dir === 3 ? -2.2 : 1.8, fz = sh.dir === 2 ? 2.2 : sh.dir === 0 ? -2.2 : 1.8;
        const ox = v.p.x + fx, oz = v.p.z + fz;
        if (!P.nav || Folk.open(P, ox, oz)) {
          add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0);
          add(ox, oz, .15, Math.atan2(sh.x - ox, sh.z - oz), 3);
          add(v.p.x, v.p.z, 0, 0, 0); add(inn.door[0], inn.door[1], .001, 0, 0);
        }
        if (main) go(main, .25, 3);
      } else if (role.ward) {
        // doctors, nurses, dentists and vets make clinical / ward rounds between consulting desks and patient stations
        const pt = (sp.lie && sp.lie.length ? pick(sp.lie, n + R.int(0, 3)) : null) || (sp.sit.length ? pick(sp.sit, n + R.int(0, 3)) : null);
        if (pt && (n > 0 || sp.staff.length < 2)) { go(pt, .2, 3); if (main) go(main, .35, 3); }
      } else if (role.bay) {
        // firefighters, mechanics and workshop craftsmen check apparatus bays / forecourt benches and return to post
        if (inn.bays && inn.bays.length) {
          const b = inn.bays[(n + R.int(0, 3)) % inn.bays.length];
          add(b.x, b.z, .2, b.yaw, 3);
        } else if (sp.browse.length) {
          const b2 = pick(sp.browse, n + 1 + R.int(0, 3));
          if (b2 && b2 !== main) go(b2, .22, 3);
        }
        if (main) go(main, .33, 3);
      } else if (role.cur || sp.browse.length) {
        // librarians, museum guides, teachers and retail stewards circulate through stacks, exhibits and shelves
        const b1 = sp.browse.length ? pick(sp.browse, n + R.int(0, 5)) : null;
        if (b1 && b1 !== main) { go(b1, .2, n > 0 ? 3 : 1); if (main) go(main, .35, 3); }
      }
    }
    add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0);
    return true;
  },

  // multi-stop outdoor trade duties (farmers across field strips, gardeners across parks & greenhouses, sweepers across plazas) + lunch
  trade(P, ag, D, wd, W, tt, fix) {
    const J = ag.job, sd = P.s ? P.s.seed : 1;
    if (J.k === 'farm' && J.pl) {
      const F = Folk.fields(P), R = Folk.R(ag.seed, 54, D);
      const p1 = this.safe(P, J.pl.x, J.pl.z, J.pl.nm), nearF = F.filter(q => Math.hypot(q[0] - p1.x, q[1] - p1.z) < 180);
      const f2 = nearF.length > 1 ? nearF[R.int(0, nearF.length - 1)] : null;
      const p2 = f2 ? this.safe(P, f2[0], f2[1], J.pl.nm) : p1;
      const g12 = tt(p1, p2) + .06;
      if (p2 !== p1 && 9.6 + g12 < 11.4) { fix(p1, 7.6, 9.6); fix(p2, 9.6 + g12, 11.8); }
      else fix(p1, 7.6, 11.8);
      const lp = Math.hypot(p2.x - ag.hh.home.x, p2.z - ag.hh.home.z) < 75 ? ag.hh.pl : Folk.near(P, p2, ['tavern', 'bakery', 'cafe', 'general'], 110, wd) || Folk.nearSeat(P, p2, 100, R);
      const tL = 11.85 + (lp ? tt(p2, lp) : 0);
      if (lp && tL + .45 + tt(lp, p1) < 13.55) W.push({ fx: 1, p: lp, s: tL, d: .42, e: '🥪', tx: '🥪 ' + FOLK_DO.lunch.n, sit: 1 });
      if (p2 !== p1 && 15.3 + g12 < 16.9) { fix(p1, 13.6, 15.3); fix(p2, 15.3 + g12, 17.2); }
      else fix(p1, 13.6, 17.2);
      return true;
    }
    if ((J.k === 'park' || J.k === 'sweep') && !ag.car) {
      const R = Folk.R(ag.seed, 51, D), green = J.k === 'park' ? this.greenSpots(P) : [];
      const stops = [], n = J.k === 'park' ? 3 : 4;
      for (let i = 0; i < n; i++) {
        let p = green.length && this.rnd(sd, ag.i, D * 8 + i, 51) < .65 ? green[(ag.i + D + i) % green.length] : null;
        if (!p) p = (J.k === 'park' ? Folk.spot(P, ag, 'park', R, wd, D) : Folk.spot(P, ag, 'seat', R, wd, D) || Folk.spot(P, ag, 'centre', R, wd, D)) || Folk.spot(P, ag, 'walk', R, wd, D);
        if (p) stops.push(this.safe(P, p.x + (i & 1 ? 1.5 : -1.5), p.z + (i & 2 ? 1.5 : -1.5), p.nm));
      }
      if (!stops.length) return true;
      let t = J.k === 'park' ? 8.05 : 7.45;
      const hi = J.k === 'park' ? 15.95 : 13.55, dur = J.k === 'park' ? 1.55 : 1.1;
      for (let i = 0; i < stops.length; i++) {
        if (i > 0) t += tt(stops[i - 1], stops[i]) + .06;
        if (J.k === 'park' && i === 2 && t < 12.2) {
          const lp = Folk.near(P, stops[i - 1], ['cafe', 'bakery', 'pizza'], 95, wd) || Folk.nearSeat(P, stops[i - 1], 95, R);
          if (lp) { const tl = t + tt(stops[i - 1], lp); if (tl + .38 + tt(lp, stops[i]) + dur <= hi) { W.push({ fx: 1, p: lp, s: tl, d: .38, e: '🥪', tx: '🥪 ' + FOLK_DO.lunch.n, sit: 1 }); t = tl + .38 + tt(lp, stops[i]) + .05; } }
        }
        const e = Math.min(hi, t + dur);
        if (e - t < .25) break;
        fix(stops[i], t, e); t = e;
      }
      return true;
    }
    return false;
  },

  // adds deterministic after-shift plaza/park/cafe/observatory unwind wishes so workers enjoy town life before returning home
  wishes(P, ag, D, wd, W) {
    if (ag.role !== 'a' || (ag.hh.cars && ag.hh.cars.length) || !Folk.works(ag, wd)) return;
    const shf = Folk.shift(ag, wd); if (!shf) return;
    const sd = P.s ? P.s.seed : 1, u = this.rnd(sd, ag.i, D, 41);
    if (u > .55 || shf[1] > 19.1) return;
    const R = Folk.R(ag.seed, 341, D), h0 = Math.max(12.2, shf[1] + .18), h1 = shf[1] < 14.5 ? 16.8 : 19.35;
    if (h1 - h0 < .45) return;
    const bm = this.base(ag), pickK = bm >= 6 ? (u < .2 ? 'park' : u < .38 ? 'books' : 'coffee') : (u < .22 ? 'coffee' : u < .4 ? 'rest' : 'park');
    const r = FOLK_DO[pickK] || FOLK_DO.park; if (!r) return;
    const pl = Folk.spot(P, ag, r.at, R, wd, D); if (!pl) return;
    const T0 = pl.sh ? VENUES[pl.sh.kind].h : pl.hr || [0, 99];
    const d = R.range(.28, .48), a0 = Math.max(h0, T0[0] + .05), a1 = Math.min(h1, T0[1] - d - .1);
    if (a1 <= a0) return;
    W.push({ id: r.id, p: pl, h0: a0, h1: a1, d, pri: 5.6 + u * .4, e: r.e, tx: r.e + ' ' + r.n, sit: r.sit, pose: r.pose });
  },

  // baseline Spiral Dynamics vMeme (1..8) from role, profession and inquiry hobbies
  base(ag) {
    if (!ag) return 5;
    if (ag.k || ag.role === 'k') return 3;
    if (ag.o || ag.role === 'o') return 6;
    const J = ag.job, k = typeof J === 'string' ? J : J && (J.sh ? J.sh.kind : J.k);
    if (k && FOLK_ROLE[k]) return FOLK_ROLE[k].v;
    if (k === 'park' || k === 'mind' || k === 'teach') return 6;
    if (k === 'mail' || k === 'sweep' || k === 'fix') return 4;
    if (ag.hob && (ag.hob.includes('stars') || ag.hob.includes('chess'))) return 7;
    return 5;
  },

  // true for Blue/Orange civic, medical, emergency and repair roles that step up briskly toward duty under stress
  isDuty(ag) {
    if (!ag || ag.k || ag.role === 'k' || ag.o || ag.role === 'o') return false;
    const J = ag.job, k = typeof J === 'string' ? J : J && (J.sh ? J.sh.kind : J.k);
    return !!(k && FOLK_ROLE[k] && FOLK_ROLE[k].em) || k === 'sweep' || k === 'mail' || k === 'fix';
  },

  // detects environmental danger vs biophilic calm and updates ag.spiral = { base, vMeme, stress, calm, mode }
  spiral(P, c, dt, env) {
    const ag = c && c.ag || c; if (!ag) return 5;
    let danger = !!(env && env.danger), nearX = c.x || 0, nearZ = c.z || 0, evPt = env && env.ev || null;
    if (!env) {
      if (typeof Boom !== 'undefined' && Boom.recent && Boom.recent(nearX, nearZ, 75)) danger = true;
      if (typeof Wx !== 'undefined' && Wx.storm && Wx.storm > .5) danger = true;
      if (typeof Fire !== 'undefined' && Fire.list) {
        for (const f of Fire.list) if (f && f.live && Math.hypot(f.x - nearX, f.z - nearZ) < 75) { danger = true; evPt = f; break; }
      }
      if (!danger && typeof Evt !== 'undefined' && Evt.list) {
        for (const e of Evt.list) if (e && !e.dead && (e.k === 'boom' || e.k === 'fire' || e.k === 'quake' || e.k === 'erupt' || e.k === 'monster') && Math.hypot(e.x - nearX, e.z - nearZ) < 75) { danger = true; evPt = e; break; }
      }
    }
    let serene = !!(env && env.peaceful);
    if (!env && !danger && P) {
      for (const pk of P.parks || []) if (Math.hypot(pk.x - nearX, pk.z - nearZ) < Math.max(pk.w, pk.d) * .7 + 18) { serene = true; break; }
      if (!serene && P.jets) for (const j of P.jets) if (Math.hypot(j.x - nearX, j.z - nearZ) < 28) { serene = true; break; }
      const J = ag.job, sk = J && J.sh && J.sh.kind;
      if (!serene && (sk === 'flowers' || sk === 'library' || sk === 'museum' || sk === 'tea' || J && J.k === 'park')) serene = true;
    }
    ag.stress = ag.stress || 0; ag.calm = ag.calm || 0;
    if (danger) {
      ag.stress = Math.min(1, ag.stress + dt * 2.5);
      ag.calm = 0;
    } else {
      ag.stress = Math.max(0, ag.stress - dt * .18);
      if (serene && ag.stress <= .05) ag.calm = Math.min(1, ag.calm + dt * .28);
      else ag.calm = Math.max(0, ag.calm - dt * .15);
    }
    const base = this.base(ag), duty = this.isDuty(ag);
    const raw = Math.round(base - ag.stress * 3.2 + ag.calm * 1.8);
    const inBlast = !!(evPt && evPt.must && Math.hypot(evPt.x - nearX, evPt.z - nearZ) < evPt.must);
    // Blue/Orange emergency, repair and medical stewards hold order/duty (vMeme >= 4) to step up briskly unless inside blast radius
    ag.vMeme = duty && ag.stress >= .35 && !inBlast ? Math.max(4, clamp(raw, 1, 8)) : clamp(raw, 1, 8);
    const mode = ag.stress >= .4 ? (duty && !inBlast ? 'duty' : 'shelter') : ag.vMeme >= 6 && ag.stress < .1 ? 'warm' : 'normal';
    ag.spiral = { base, vMeme: ag.vMeme, stress: ag.stress, calm: ag.calm, mode, ev: evPt };
    if (c && c.ag) {
      if (mode === 'shelter') { c.run = 1; c.tense = 1; c.stroll = 0; }
      else if (mode === 'duty') { c.run = 1; c.tense = 0; c.stroll = 0; }
      else if (mode === 'warm') { c.stroll = 1; c.tense = 0; }
    }
    return ag.vMeme;
  },

  // applies Spiral Dynamics workplace posture, shelter seeking and warm greetings after Folk.place sets the baseline pose
  afterPlace(P, c, st, dt) {
    const ag = c && c.ag; if (!ag || !ag.spiral || dt <= 0 || st.drv) return;
    const sp = ag.spiral, J = ag.job, onJob = !!(st.v && st.v.job);
    c.wx = c.wx || 0; c.wz = c.wz || 0;
    if (sp.mode === 'shelter') {
      c.run = 1; c.tense = 1;
      // non-emergency outdoor workers pause outdoor stalls/rounds and step smoothly toward nearest doorway shelter
      const sh = st.v && st.v.p && st.v.p.sh || J && J.sh, door = sh ? { x: sh.x + .5, z: sh.z + .5 } : ag.hh && ag.hh.pl;
      if (door && !st.go) {
        const dx = door.x - (st.x + c.wx), dz = door.z - (st.z + c.wz), d = Math.hypot(dx, dz);
        if (d > 1.2 && Math.hypot(c.wx, c.wz) < 18) {
          const step = Math.min(d, dt * 8.5), nx = c.wx + dx / d * step, nz = c.wz + dz / d * step;
          if (!P || Folk.open(P, st.x + nx, st.z + nz)) { c.wx = nx; c.wz = nz; c.gait = Math.min(1.4, c.gait + dt * 6); c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 10); }
        }
        c.inst.arms = 5;
      }
    } else {
      const f = Math.max(0, 1 - dt * 2.5); c.wx *= f; c.wz *= f;
      if (sp.mode === 'duty') {
        // Blue/Orange emergency, medical and repair workers step up briskly toward duty and face active incidents alertly
        c.run = 1;
        if (st.move) c.gait = Math.max(c.gait, 1.25);
        else {
          c.inst.arms = 1;
          if (sp.ev) c.yaw = _turn(c.yaw, Math.atan2(sp.ev.x - c.x, sp.ev.z - c.z), dt * 10);
        }
      } else if (sp.mode === 'warm' && !st.move) {
        // Green/Yellow/Turquoise calm: shopkeepers, gardeners and observatory/library stewards greet passersby and tend plants/books
        const pp = Folk.pp, dP = pp ? Math.hypot(pp.x - c.x, pp.z - c.z) : 1e9;
        const tick = typeof Life !== 'undefined' ? Math.floor(Life.T * 60) : 0, sd = P && P.s ? P.s.seed : 1;
        if (dP < 9.5 && (onJob || J && (J.k === 'park' || J.sh && FOLK_ROLE[J.sh.kind]))) {
          c.yaw = _turn(c.yaw, Math.atan2(pp.x - c.x, pp.z - c.z), dt * 8);
          c.inst.arms = 3;
          if (typeof Mind !== 'undefined' && Mind.say && c._gT !== tick && this.rnd(sd, ag.i, tick, 77) < .35) { c._gT = tick; Mind.say(c, 'hi'); }
        } else if (onJob && c.inst.arms === 0) c.inst.arms = 1;
      }
    }
    if (Math.abs(c.wx) + Math.abs(c.wz) > 1e-3) {
      c.x += c.wx; c.z += c.wz;
      c.y = Folk.groundAt(c.x, c.z, c.y);
    }
  },

  // links Fix (79_fix.js) repair builders to real works/service craftsmen of the yard's town when its census is ready
  bindFix(site, k, o) {
    const yd = site && site.yd, st = yd && yd.st, P = st && Settle.ready(st);
    if (!P || !P.folk) return;
    const crew = P.folk.filter(a => { const sk = a.job && a.job.sh ? a.job.sh.kind : ''; return a.role === 'a' && (a.job.sh === yd.sh || sk === 'works' || sk === 'service'); });
    if (!crew.length) return;
    const ag = crew[(site.id + k) % crew.length];
    o.sex = ag.sex; o.name = ag.full; o.ag = ag;
  },
};

if (typeof Folk !== 'undefined') Object.assign(Folk, {
  spot(P, ag, at, R, wd, D) {
    if (typeof FEST_AT !== 'undefined' && FEST_AT[at]) return Fest.spot(P, ag, at, R, wd, D);
    const h = ag.hh.home, s = P.s, pt = (x, z, nm) => { const q = this.kerb(P, x, z); return { x: q[0], z: q[1], snap: 1, nm }; };
    if (at === 'yard') return Object.assign(pt(h.x + R.range(-5, 5), h.z + R.range(-5, 5), '🌷 ' + tr('сад у дома', 'the garden')), { yard: 1 });
    if (at === 'centre') {
      const lp = P.loops && P.loops.find(l => l.sq);
      if (lp) return Math.hypot(h.x - s.x, h.z - s.z) > 260 ? null : this.onLoop(lp, R() * lp.len, '⛲ ' + tr('площадь', 'the square'));
      const c = this.heart(P); return Math.hypot(h.x - s.x, h.z - s.z) > 170 ? null : pt(c[0] + R.range(-22, 22), c[1] + R.range(-22, 22), '⛲ ' + tr('центр', 'the centre'));
    }
    if (at === 'sqseat' || at === 'sqrest') {
      let L = ag.sqs; if (!L) { L = ag.sqs = []; P.seats.forEach((q, j) => { if (!q.sq) return; const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < 280) L.push([d + 50 * hash2(j, ag.i, 5), j]); }); L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, 4); }
      return L.length ? this.seatPl(P, R.pick(L)[1]) : at === 'sqseat' ? this.spot(P, ag, 'seat', R, wd) : null;
    }
    if (at === 'seat') {
      let L = ag.seats; if (!L) { L = ag.seats = []; P.seats.forEach((q, j) => { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d > 14 && d < 150) L.push([d + 60 * hash2(j, ag.i, 3), j]); }); L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, 5); }
      return L.length ? this.seatPl(P, R.pick(L)[1]) : null;
    }
    if (at === 'park' || at === 'walk') {
      let b = null, bd = 1e9; for (const q of P.parks) { const d = Math.hypot(q.x - h.x, q.z - h.z) * (.7 + .6 * hash2(q.x, ag.i, 4)); if (d < bd && d < 190) { bd = d; b = q; } }
      if (b && b.lp && at === 'park') return this.onLoop(b.lp, R() * b.lp.len, '🌳 ' + tr('парк', 'the park'));
      if (b) return pt(b.x + R.range(-.35, .35) * b.w, b.z + R.range(-.35, .35) * b.d, '🌳 ' + tr('парк', 'the park'));
      if (at === 'park') return ag.role === 'k' ? this.spot(P, ag, 'yard', R, wd) : this.spot(P, ag, 'seat', R, wd) || this.spot(P, ag, 'centre', R, wd);
      const nm = '🚶 ' + tr('круг по улицам', 'a round of the streets'), nv = this.nav(P); let x = 0, z = 0;
      for (let i = 0; i < (nv ? 6 : 1); i++) {
        const a = R() * TAU, r = R.range(60, 110); x = clamp(h.x + Math.cos(a) * r, s.x - s.R + 30, s.x + s.R - 30); z = clamp(h.z + Math.sin(a) * r, s.z - s.R + 30, s.z + s.R - 30);
        if (!nv) break; const n = this.snap(P, nv, x, z); if (n >= 0 && Math.hypot((n % nv.W) * 2 + 1 + P.ox - x, ((n / nv.W) | 0) * 2 + 1 + P.oz - z) < 4) break;
      }
      return pt(x, z, nm);
    }
    let best = null, b2 = null, bv = 0, v2 = 0;
    for (let j = 0; j < P.shops.length; j++) {
      const sh = P.shops[j]; if (!at.includes(sh.kind) || !this.openOn(sh, wd) || (ag.role === 'k' && at.length > 3 && !FOLK_KID[sh.kind])) continue;
      const d = Math.hypot(sh.x - h.x, sh.z - h.z); if (d > (ag.role === 'a' ? 210 : 150)) continue;
      const v = (.4 + hash2(j, ag.i, 7)) / ((25 + d) * (25 + d)); if (v > bv) { b2 = best; v2 = bv; best = sh; bv = v; } else if (v > v2) { b2 = sh; v2 = v; }
    }
    const sh = b2 && R.chance(.25) ? b2 : best; return sh ? this.shopPl(sh) : null;
  },
  // Where people meet in a place with no square: by what stands in the middle of a village (P.mid: its well, its oak), else in the middle.
  heart(P) { return P.mid || [P.s.x, P.s.z]; },
  // A place to stay is never on a way of vehicles (Settle.way) nor at its very edge (FOLK_KERB cells): people cross a carriageway, they do not
  // live on it, the law the animals keep (Fauna.kerb). (x, z), or the nearest ground beside the way. The middle of a village is the crossing of
  // its streets: who came to chat stood there, and every car through the village waited for them.
  kerb(P, x, z) {
    const vil = P.s.kind === 0, S = P.S, m = P.m, on = (x, z) => Settle.way(P, vil, Math.floor(x), Math.floor(z)), k = FOLK_KERB;
    const bad = (x, z) => { for (let d = 1; d <= k; d++) if (on(x - d, z) || on(x + d, z) || on(x, z - d) || on(x, z + d)) return true; return on(x, z); }; if (!bad(x, z)) return [x, z];
    const a0 = hash2(Math.round(x * 4), Math.round(z * 4), 6151) * TAU; let own = null;
    for (let r = 2; r <= 48; r += 2) for (let i = 0, n = 8 + r; i < n; i++) {
      const X = x + Math.cos(a0 + i / n * TAU) * r, Z = z + Math.sin(a0 + i / n * TAU) * r, a = Math.floor(X - P.ox), b = Math.floor(Z - P.oz); if (a < 0 || b < 0 || a >= S || b >= S) continue;
      const v = m[b * S + a]; if (v === SM.BLD || v === SM.WATER || v === SM.KEEP || own && (v === SM.YARD || v === SM.FIELD || v === SM.FIELD2) || bad(X, Z)) continue;
      if (v !== SM.YARD && v !== SM.FIELD && v !== SM.FIELD2) return [X, Z]; own = [X, Z];
    }
    return own || [x, z];   // (a village of one row: the gardens begin where the way ends, and its people chat by a fence)
  },
  onLoop(lp, u, nm) { const o = {}; Plaza.lpt(lp, u, o); return { x: o.x, z: o.z, lp, u, nm }; },
  seatPl(P, j) { const q = P.seats[j]; return q.pl || (q.pl = { x: q.x, z: q.z, seat: q, nm: '🪑 ' + tr('лавочка', 'a bench') }); },
  near(P, pt, kinds, R0, wd, not) { let b = null, bd = R0; for (const sh of P.shops) if (sh !== not && kinds.includes(sh.kind) && this.openOn(sh, wd)) { const d = Math.hypot(sh.x - pt.x, sh.z - pt.z); if (d < bd) { bd = d; b = sh; } } return b ? this.shopPl(b) : null; },
  nearSeat(P, pt, R0, R) { let b = -1, bd = R0; P.seats.forEach((q, j) => { const d = Math.hypot(q.x - pt.x, q.z - pt.z) * (.6 + .8 * R()); if (d < bd) { bd = d; b = j; } }); return b < 0 ? null : this.seatPl(P, b); },
  where(P, ag) { const fk = FarmFolk.busy(P, ag), fa = fk && FarmFolk.at(fk); if (fa) return [fa[0], fa[1], 0]; const st = this.state(P, ag, this.dayN(), Life.h); if (st) return [st.x, st.z, 0]; const day = ag.day, p = st === undefined ? day.V[day.k].p : Life.h < day.V[0].dep ? ag.hh.pl : day.V[day.k].p; return [p.x, p.z, 1]; },
  say(P, ag) {
    const b = this.act.get(ag.i); if (b && b.re && b.re.tx) return b.re.tx;
    const fk = FarmFolk.busy(P, ag); if (fk) return FarmFolk.say(fk) + ' · ' + this.plName(ag.job.pl || ag.hh.pl);
    const D = this.dayN(), h = Life.h, day = this.day(P, ag, D), V = day.V; if (h < V[0].dep) return (h < 6.5 || h > 21 ? '😴 ' + tr('спит', 'is asleep') : '🏡 ' + tr('дома', 'is at home')) + ' · ' + this.plName(ag.hh.pl);
    let k = 0; while (k + 1 < V.length && V[k + 1].dep <= h) k++; const v = V[k], r = v.r, w = v.w, A = k ? V[k - 1].p : ag.hh.pl; if (v.car) { const q = this.carSay(ag, v, h); if (q) return q; } const there = v.car || (h - v.dep) * ((w && w.sp) || day.sp) - ((w && w.lag) || 0) >= (r ? r.len : Math.hypot(A.x - v.p.x, A.z - v.p.z) * 1.3), nm = this.plName(v.p);
    if (there) return v.hm ? (h > 21 ? '😴 ' + tr('спит', 'is asleep') : v.tx) + ' · ' + nm : v.tx + (nm ? ' · ' + nm : '');
    return (v.hm ? (v.c ? '🛍️ ' + tr('несёт покупки домой', 'is carrying the shopping home') : '🏡 ' + tr('идёт домой', 'is going home')) : (day.bk && !w ? '🚲 ' + tr('едет: ', 'is cycling: ') : w && w.dog ? '🐕 ' + tr('идёт с собакой: ', 'is walking the dog: ') : '➡️ ' + tr('идёт: ', 'is on the way: ')) + (nm || v.tx)) + (v.hm ? '' : ' · ' + tr('к {0}', 'by {0}', this.hm(v.s)));
  },
  posts(kind, sk) { const T = FOLK_POST[kind]; if (!T) return null; const L = []; for (const r of T) for (let i = 0, n = Array.isArray(r[1]) ? r[1][sk] : r[1]; i < n; i++) L.push(r); return L; },
  post(ag, wd) {
    const J = ag.job, C = J.sh.crew && J.sh.crew[J.q]; if (!C || J.off == null) return J.n;
    const o = C.find(a => a.job.off === wd); if (!o || o === ag) return J.n;
    let l = C.length - 1; if (C[l] === o) l--; return C[l] === ag && o.job.n < J.n ? o.job.n : J.n;
  },
  outing(P, J, pl, D) {
    if (J.gs == null) return null; const R = this.R(J.gs, 61, D); if (R() >= J.gc) return null;
    const s = R.range(9.6, 10.6), d = R.range(.6, 1), u = R(), sq = P.loops && P.loops.find(l => l.sq), st = P.s; let b = null, bd = 220;
    for (const q of P.parks) { const dd = Math.hypot(q.x - pl.x, q.z - pl.z); if (dd < bd) { bd = dd; b = q; } }
    const k = J.rk, ox = (k % 5 - 2) * 1.6, oz = ((k / 5 | 0) % 5 - 2) * 1.6, nm = '🌳 ' + tr('парк', 'the park'), mid = () => { const c = this.heart(P), q = this.kerb(P, c[0] + ox, c[1] + oz); return { x: q[0], z: q[1], snap: 1, nm: '⛲ ' + tr('центр', 'the centre') }; };
    const p = b ? b.lp ? this.onLoop(b.lp, u * b.lp.len - k * 1.5, nm) : { x: b.x + ox, z: b.z + oz, snap: 1, nm }
      : sq && Math.hypot(sq.p[0] - pl.x, sq.p[1] - pl.z) < 220 ? this.onLoop(sq, u * sq.len - k * 1.5, '⛲ ' + tr('площадь', 'the square'))
      : Math.hypot(st.x - pl.x, st.z - pl.z) < 220 ? mid() : null;
    if (!p) return null; const sp = FOLK_SP * .8;
    return { p, s, e: s + d, gap: Math.hypot(p.x - pl.x, p.z - pl.z) * 1.4 / sp + .06, w: { sp, lag: k * 2.2 } };
  },
  works(ag, wd) {
    const J = ag.job;
    switch (J.k) {
      case 'staff': return this.openOn(J.sh, wd) && wd !== J.off;
      case 'pupil': case 'kinder': return !!(J.sh || J.pl) && wd < 5;
      case 'teach': case 'mind': return wd < 5;
      case 'farm': return wd !== 6;
      case 'mail': return wd < 6;
      case 'park': case 'sweep': return wd < 5;
    }
    return false;
  },
  shift(ag, wd) { const J = ag.job; return !this.works(ag, wd) ? null : J.s ? [J.s, J.e] : J.k === 'farm' ? [7.6, 17.2] : J.k === 'park' ? [8, 16] : [7.4, 13.6]; },
  work(P, ag, D, wd, W, tt) {
    const J = ag.job, tx = J.e0 + ' ' + J.t, fix = (p, s, t, o) => W.push(Object.assign({ fx: 1, p, s, d: t - s, e: J.e0, tx, job: 1, pose: 3 }, o));
    if (J.k === 'staff' || J.k === 'pupil' || J.k === 'kinder' || J.k === 'teach' || J.k === 'mind') {
      const pl = J.pl || this.shopPl(J.sh), kid = J.k === 'pupil' || J.k === 'kinder'; let o = kid ? { tx: J.e0 + ' ' + (J.k === 'pupil' ? tr('на уроках', 'is at school') : tr('в детском саду', 'is at nursery')) } : J.k === 'staff' ? { pn: this.post(ag, wd) } : null;
      let oz = o; if (kid) { const E = this.escorts(ag.hh, wd).get(ag), w = E && { sp: E.sp, lag: 3.6 }; if (w && E.am) o = Object.assign({}, o, { w, hb: 1 }); oz = w && E.pm ? Object.assign({}, o, { w2: w, hm1: 1 }) : o; }
      const out = this.outing(P, J, pl, D);
      if (out) {
        const cls = J.k === 'pupil' || J.k === 'staff' && J.sh.kind === 'school' || J.k === 'teach';
        fix(pl, J.s, out.s - out.gap, o); oz = Object.assign({}, oz, { hb: 0 });
        fix(out.p, out.s, out.e, { e: '🚸', tx: '🚸 ' + (cls ? tr('на прогулке с классом', 'is out with the class') : tr('на прогулке с группой', 'is out with the group')), pose: 0, w: out.w });
        return fix(pl, out.e + out.gap, J.e, Object.assign({}, oz, { w: out.w }));
      }
      const du = J.k === 'staff' && (J.cd || ag.car && ag.car.duty) ? this.duty(P, ag, D, wd, pl, o) : null;
      if (du) { for (const q of du) fix(q[0], q[1], q[2], q[3]); return; }
      if (J.w === 'r') {
        const R = this.R(ag.seed, 53, D), L = []; let t = J.s + R.range(1.2, 2), pr = pl;
        for (const hh of P.hh) { const d = Math.hypot(hh.home.x - pl.x, hh.home.z - pl.z); if (d > 40 && d < 190 && R.chance(.15)) L.push(hh); }
        L.sort((a, b) => Math.atan2(a.home.z - pl.z, a.home.x - pl.x) - Math.atan2(b.home.z - pl.z, b.home.x - pl.x)); L.length = Math.min(L.length, 5);
        if (L.length) { fix(pl, J.s, t, o); for (const hh of L) { const p = { x: hh.home.x, z: hh.home.z, nm: '🏡 ' + tr('дом {0}', 'house {0}', hh.no) }; t += tt(pr, p); fix(p, t, t + .1, { e: '🚓', tx: '🚓 ' + tr('обходит улицы', 'is on patrol'), pose: 0 }); t += .1; pr = p; } return fix(pl, t + tt(pr, pl), J.e, o); }
      }
      if (kid || J.e - J.s < 6.4) return fix(pl, J.s, J.e, oz);
      const m = (J.s + J.e) / 2 - .2, R = this.R(ag.seed, 50, D), lp = Math.hypot(pl.x - ag.hh.home.x, pl.z - ag.hh.home.z) < 55 ? ag.hh.pl : this.near(P, pl, ['cafe', 'pizza', 'bakery', 'tavern'], 80, wd, J.sh) || this.nearSeat(P, pl, 90, R) || pl, t1 = m + tt(pl, lp);
      fix(pl, J.s, m, o); if (lp !== pl) W.push({ fx: 1, p: lp, s: t1, d: .42, e: '🥪', tx: '🥪 ' + tr('обедает', 'is having lunch'), sit: 1 }); fix(pl, lp === pl ? m : t1 + .42 + tt(lp, pl), J.e, o);
    } else if (FolkWork.trade(P, ag, D, wd, W, tt, fix)) return;
    else if (J.k === 'mail') {
      const R = this.R(ag.seed, 52, D), po = this.shopPl(J.sh), L = []; fix(po, 9, 9.45, { n: 1 });
      for (const hh of P.hh) { const d = Math.hypot(hh.home.x - po.x, hh.home.z - po.z); if (d < 150 && R.chance(.4)) L.push(hh); }
      L.sort((a, b) => Math.atan2(a.home.z - po.z, a.home.x - po.x) - Math.atan2(b.home.z - po.z, b.home.x - po.x)); L.length = Math.min(L.length, 9);
      let t = 9.45, pr = po; for (const hh of L) { const p = { x: hh.home.x, z: hh.home.z, nm: '🏡 ' + tr('дом {0}', 'house {0}', hh.no) }; t += tt(pr, p); fix(p, t, t + .08, { tx: '📮 ' + tr('разносит почту', 'is delivering the mail'), pose: 1, cb: '#8a5a36' }); t += .08; pr = p; }
      const B = typeof Post !== 'undefined' ? Post.round(P, ag) : [];
      for (const b of B) { const p = Post.at(b); t += tt(pr, p); fix(p, t, t + .05, { tx: '📮 ' + tr('вынимает письма из почтового ящика', 'is emptying a post box'), pose: 1, cb: '#8a5a36' }); t += .05; pr = p; }
      if (B.length) { t += tt(pr, po); fix(po, t, t + .35, { n: 1 }); }
    }
  },
  meet(P, a, b, D, wd) {
    const M = this.meetOf(P, a, b, D, wd); if (!M || !this.meetOk(P, M, D, wd)) return null;
    const me = a === M.lo ? 0 : 1;
    return { fx: 1, p: M.p[me], s: M.s, d: M.d, e: M.e, tx: M.e + ' ' + (M.p[0].home && !me ? tr('принимает гостей', 'has a guest') : M.n) + ': ' + b.full, sit: 1, mt: b, si: M.si + me };
  },
  meetOf(P, a, b, D, wd) {
    const lo = a.i < b.i ? a : b, hi = lo === a ? b : a, T = P.mt || (P.mt = new Map()), key = lo.i * 65536 + hi.i; let C = T.get(D);
    if (!C) { if (T.size > 1) T.delete(T.keys().next().value); T.set(D, C = new Map()); }
    let M = C.get(key); if (M === undefined) C.set(key, M = this.meet0(P, lo, hi, D, wd, key));
    return M;
  },
  meet0(P, lo, hi, D, wd, key) {
    const we = wd > 4, R = this.R(lo.seed ^ (hi.seed >>> 3), 60, D), kid = lo.role === 'k';
    if (kid && (lo.age < 8 || hi.age < 8)) return null;
    if (lo.hh === hi.hh || R() > (.16 + .2 * (lo.soc + hi.soc) / 2) * (we ? 1.6 : 1)) return null;
    const mid = { x: (lo.hh.home.x + hi.hh.home.x) / 2, z: (lo.hh.home.z + hi.hh.home.z) / 2 }, k = R(), d = R.range(.6, 1.1), G = [lo, hi];
    let s = we ? R.range(10, 16.5) : kid ? R.range(14.2, 16.8) : R.range(17.2, 18.1), pl = null, p2 = null, e = '🫖', n = tr('в гостях', 'is visiting'), bench = -1;
    if (k < .5) { pl = this.near(P, mid, kid ? ['ice', 'pizza'] : lo.role === 'o' ? ['cafe', 'bakery'] : ['cafe', 'pizza', 'tavern', 'ice'], 130, wd); if (pl && !Venue.open(pl.sh.kind, s + d)) pl = null; if (pl) { e = VENUES[pl.sh.kind].e; n = tr('встреча', 'is meeting'); } }
    if (!pl && k < .8) { P.seats.forEach((q, j) => { if (!(j & 1) && bench < 0 && Math.hypot(q.x - mid.x, q.z - mid.z) < 50 + 90 * hash2(j, lo.i, D)) bench = j; }); if (bench >= 0) { pl = this.seatPl(P, bench); p2 = bench + 1 < P.seats.length ? this.seatPl(P, bench + 1) : pl; e = '💬'; n = tr('болтает на лавочке', 'is chatting on a bench'); } }
    if (!pl) pl = lo.hh.pl;
    const p = [pl, p2 || pl], way = i => Math.hypot(p[i].x - G[i].hh.home.x, p[i].z - G[i].hh.home.z) * 1.4 / G[i].sp;
    G.forEach((g, i) => { const f = this.shift(g, wd); if (f && s < f[1] + .5 && s + d > f[0] - .5) s = f[1] + way(i) + .3; });
    const B = [...this.bound(P, lo, D, wd, 2), ...this.bound(P, hi, D, wd, 2)];
    if (B.length) { const g = Math.max(way(0), way(1)) + .12, t = this.slot(B, s - g, d + g * 2, 9, 19), s0 = s; if (t == null) return null;
      if (Math.abs(t + g - s0) > .001) { s = t + g; if (pl.sh && !Venue.open(pl.sh.kind, s) || pl.sh && !Venue.open(pl.sh.kind, s + d)) return null; } }
    if (G.some(g => { const f = this.shift(g, wd); return f && s < f[1] + .5 && s + d > f[0] - .5; })) return null;
    if (s > (kid ? 17.6 : 19)) return null;
    return { lo, hi, key, p, s, d, e, n, si: R() * 64 | 0, pri: hash2(lo.i, hi.i, D * 7 + 3), ok: -1 };
  },
  meetOk(P, M, D, wd) {
    if (M.ok >= 0) return M.ok;
    for (const g of [M.lo, M.hi]) {
      if (!this.fits(this.firm(P, g, D).F, M, this.eve(g.role))) return M.ok = 0;
      for (const f of g.fr) { const Q = f && f !== M.lo && f !== M.hi && this.meetOf(P, g, f, D, wd);
        if (Q && (Q.pri > M.pri || Q.pri === M.pri && Q.key > M.key) && Q.s + Q.d > M.s + .01 && M.s + M.d > Q.s + .01 && this.meetOk(P, Q, D, wd)) return M.ok = 0; }
    }
    return M.ok = 1;
  },
  inside(P, ag, v, t0, t1, h, o) {
    const sh = v.p.sh; let N = v.N;
    if (!N) {
      const inn = sh.inn || (sh.inn = Venue.inner(P, sh)), sp = inn.spots, R = RNG((ag.seed ^ Math.imul((v.s * 1000) | 0, 0x9e3779b1)) >>> 0), J = ag.job; N = v.N = [];
      const add = (x, z, w, yaw, pose, q, ls) => { const p = N[N.length - 1]; N.push({ x, z, w, yaw, pose, q, ls, l: p ? Math.hypot(x - p.x, z - p.z) : 0 }); };
      const go = (q, w, pose, ls) => { for (const c of q.via) add(c[0], c[1], 0, 0, 0); add(q.x, q.z, w, q.yaw, pose, pose === 2 ? q : null, ls); for (let i = q.via.length - 1; i >= 0; i--) add(q.via[i][0], q.via[i][1], 0, 0, 0); };
      const pick = (L, i) => L && L.length ? L[i % L.length] : null;
      const ter = v.sit && !v.job && sp.out.length && t0 > 8 && t0 < 21 && hash2(ag.seed, (v.s * 1000) | 0, 77) < .55;
      add(v.p.x, v.p.z, 0, 0, 0);
      const fw = v.job && FolkWork.inside(P, ag, v, sh, inn, t0, t1, R, add, go, pick);
      if (fw) ;
      else if (ter) { if (sp.queue.length && v.id) { add(inn.door[0], inn.door[1], 0, 0, 0); go(sp.queue[0], .15, 0); add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0); } go(pick(sp.out, v.si != null ? v.si : R.int(0, 99)), 1, 2, sp.out); add(v.p.x, v.p.z, 0, 0, 0); }
      else add(inn.door[0], inn.door[1], .001, 0, 0);
      if (fw || ter) ;
      else if (v.job && J.k === 'staff' && J.n > 0 && sh.kind === 'office' && sp.sit.length) go(pick(sp.sit, J.n - 1), 1, 2);
      else if (v.job && J.k === 'staff' && J.n > 0 && sh.kind === 'works' && sp.browse.length) go(pick(sp.browse, J.n - 1), 1, 3);
      else if (v.job && J.k === 'staff') { const n = v.pn != null ? v.pn : J.n, q = (n < sp.staff.length ? sp.staff[n] : pick(sp.browse, n)) || pick(sp.staff, n) || pick(sp.queue, 0); if (q) go(q, 1, 3); }
      else if (v.job && J.k === 'mail') { const q = pick(sp.staff, 1) || pick(sp.queue, 0); if (q) go(q, 1, 3); }
      else if (v.job) { const q = pick(J.k === 'kinder' && sp.lie ? sp.lie : sp.sit, ag.i) || pick(sp.browse, ag.i); if (q) go(q, 1, q === pick(sp.browse, ag.i) ? 1 : 2); }
      else if (v.sit && sp.sit.length) { if (sp.queue.length && v.id) go(sp.queue[0], .15, 0); go(pick(sp.sit, v.si != null ? v.si : R.int(0, 99)), 1, 2, sp.sit); }
      else { for (let k = 0, n = sp.browse.length ? R.int(1, sh.kind === 'market' ? 3 : 2) : 0; k < n; k++) go(R.pick(sp.browse), 1, 1); if (sp.queue.length) go(sp.queue[R.int(0, Math.min(2, sp.queue.length - 1))], .7, 0); }
      if (!fw && !ter) { add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0); }
      N.L = 0; N.Wt = 0; for (const n of N) { N.L += n.l; N.Wt += n.w; }
      if (N.L / ag.sp > (t1 - t0) * .7) { N.length = 2; N[1].w = 1; add(v.p.x, v.p.z, 0, 0, 0); N.L = 2 * N[1].l; N.Wt = 1; }
    }
    const stay = Math.max(.01, t1 - t0), wk = Math.min(N.L / ag.sp, stay * .7), wt = stay - wk, u = clamp(h - t0, 0, stay); let t = 0;
    for (let i = 0; i < N.length; i++) {
      const n = N[i], ta = t + n.l / N.L * wk, td = ta + n.w / N.Wt * wt;
      if (u < ta) { const p = N[i - 1], f = (u - t) / Math.max(1e-6, ta - t); o.x = p.x + (n.x - p.x) * f; o.z = p.z + (n.z - p.z) * f; o.yaw = Math.atan2(n.x - p.x, n.z - p.z); o.move = 1; return; }
      if (u <= td || i === N.length - 1) { o.x = n.x; o.z = n.z; o.yaw = n.w > .01 ? n.yaw : o.yaw || 0; o.pose = n.pose; o.seat = n.q; o.seats = n.ls; return; }
      t = td;
    }
  },
});

if (typeof Ent !== 'undefined') Ent.reg('folk', {
  v: 1,
  q: { x: 8, y: 8, z: 8, yaw: 40, stress: 10, vMeme: 1 },
  save() {
    const out = [];
    if (typeof Folk !== 'undefined' && Folk.act) {
      for (const [, c] of Folk.act) {
        if (!c || !c.ag) continue;
        out.push({ id: c.ag.i, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw), stress: Math.round((c.ag.stress || 0) * 10), vMeme: c.ag.vMeme || 5 });
      }
    }
    return out;
  },
  load(rows) {
    if (typeof Folk === 'undefined') return;
    Folk.savedAct = new Map();
    for (const r of rows) Folk.savedAct.set(r.id, r);
  },
});
