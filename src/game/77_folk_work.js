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
  uni: { v: 7, cur: 1 }, culture: { v: 6, cur: 1 }, chapel: { v: 6, cur: 1 },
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
