// ---------- Citizen: unified habitation, Spiral Dynamics vMeme (1..8) and multi-modal daily schedules ----------
// CONTRACT. Every human inhabitant of the world — both home-street neighbours (Life, 76_life.js) and settlement residents (Folk, 77_folk.js) —
// shares one deterministic Citizen model:
//   1. Household & kin synthesis (Citizen.household, Citizen.stampMember, Citizen.bindStreetFam) — deterministic family composition,
//      professions, habits, vehicle/bicycle ownership, and available HNAV_MODE transport bitmask from the world seed and home id alone;
//   2. Diagonal Spiral Dynamics psychological engine (Citizen.vMemeBase, Citizen.spiralStep, Citizen.posture) — stages 1..8
//      (1 Beige survival, 2 Purple shelter, 3 Red play/impulse, 4 Blue order/duty, 5 Orange craft/commerce, 6 Green community/biophilia,
//      7 Yellow systemic inquiry, 8 Turquoise serenity) driven deterministically by environmental danger vs biophilic calm;
//   3. Multi-modal daily plans (Citizen.chooseMode, Citizen.itinerary, Citizen.poseAt) — home -> walk/bike/car/bus/train -> work ->
//      venue/plaza -> home, routing over HNav (73_hnav.js) when available and evaluating analytical poses at any world clock hour;
//   4. Unified Sim.step integration & SimState feed (Citizen.simR, Citizen.kit, Citizen.step, Citizen.liveList) — PLAN / COARSE / EXACT
//      with shared leg physics (Sim.walk) and zero Math.random() or wall-clock reads.
const CITIZEN_MEME = {
  1: { name: 'Beige', mode: 'shelter', sp: 1.5 },
  2: { name: 'Purple', mode: 'shelter', sp: 1.35 },
  3: { name: 'Red', mode: 'play', sp: 1.15 },
  4: { name: 'Blue', mode: 'duty', sp: 1.05 },
  5: { name: 'Orange', mode: 'craft', sp: 1.0 },
  6: { name: 'Green', mode: 'warm', sp: .94 },
  7: { name: 'Yellow', mode: 'warm', sp: .96 },
  8: { name: 'Turquoise', mode: 'warm', sp: .92 },
};

const Citizen = {
  // keyed deterministic draw in [0, 1): delegates to Sim.rnd, with pure hash fallback in minimal VM harnesses
  rnd(seed, id, t, stream) {
    if (typeof Sim !== 'undefined' && Sim.rnd) return Sim.rnd(seed | 0, id, t | 0, stream | 0);
    let k = typeof id === 'number' ? id | 0 : 2166136261;
    if (typeof id === 'string') for (let i = 0; i < id.length; i++) k = Math.imul(k ^ id.charCodeAt(i), 16777619);
    return hash2(k ^ Math.imul((t | 0) + 1, 0x9e3779b1), stream | 0, seed | 0);
  },

  // baseline Spiral Dynamics vMeme (1..8) across both Folk settlement residents and Life street neighbours
  vMemeBase(ag) {
    if (!ag) return 5;
    if (typeof FolkWork !== 'undefined' && FolkWork.base) return FolkWork.base(ag);
    if (ag.k || ag.role === 'k') return 3;
    if (ag.o || ag.role === 'o') return 6;
    const J = ag.job, k = typeof J === 'string' ? J : J && (J.sh ? J.sh.kind : J.k);
    if (k === 'museum' || k === 'uni') return 7;
    if (k === 'park' || k === 'flowers' || k === 'green' || k === 'library' || k === 'cafe' || k === 'tea' || k === 'kinder' || k === 'vet') return 6;
    if (k === 'police' || k === 'fire' || k === 'hospital' || k === 'clinic' || k === 'works' || k === 'post' || k === 'townhall' || k === 'sweep') return 4;
    if (ag.hob && (ag.hob.includes('stars') || ag.hob.includes('chess'))) return 7;
    if (ag.act === 'stars' || ag.act === 'chess') return 7;
    if (ag.act === 'garden' || ag.act === 'plants' || ag.act === 'birds') return 6;
    return 5;
  },

  // true for Blue/Orange civic, medical, emergency and repair stewards who step up toward duty under stress
  isDuty(ag) {
    if (!ag || ag.k || ag.role === 'k' || ag.o || ag.role === 'o') return false;
    if (typeof FolkWork !== 'undefined' && FolkWork.isDuty) return FolkWork.isDuty(ag);
    const J = ag.job, k = typeof J === 'string' ? J : J && (J.sh ? J.sh.kind : J.k);
    return k === 'police' || k === 'fire' || k === 'hospital' || k === 'clinic' || k === 'works' || k === 'service' || k === 'townhall' || k === 'sweep' || k === 'mail' || k === 'fix';
  },

  // updates ag.stress, ag.calm, ag.vMeme (1..8) and ag.spiral for either a Folk body (c.ag) or a Life neighbour (c)
  spiralStep(P, c, dt, env) {
    if (typeof FolkWork !== 'undefined' && FolkWork.spiral && (c && c.ag || env)) return FolkWork.spiral(P, c, dt, env);
    const ag = c && c.ag || c; if (!ag) return 5;
    const x = c.x || 0, z = c.z || 0;
    let danger = !!(env && env.danger), evPt = env && env.ev || null;
    if (!env) {
      if (typeof Boom !== 'undefined' && Boom.recent && Boom.recent(x, z, 75)) danger = true;
      if (typeof Wx !== 'undefined' && Wx.storm && Wx.storm > .5) danger = true;
      if (!danger && typeof Fire !== 'undefined' && Fire.list) {
        for (const f of Fire.list) if (f && f.live && Math.hypot(f.x - x, f.z - z) < 75) { danger = true; evPt = f; break; }
      }
      if (!danger && typeof Evt !== 'undefined' && Evt.list) {
        for (const e of Evt.list) if (e && !e.dead && (e.k === 'boom' || e.k === 'fire' || e.k === 'quake' || e.k === 'erupt' || e.k === 'monster') && Math.hypot(e.x - x, e.z - z) < 75) { danger = true; evPt = e; break; }
      }
    }
    let serene = !!(env && env.peaceful);
    if (!env && !danger) {
      if (P && P.parks) for (const pk of P.parks) if (Math.hypot(pk.x - x, pk.z - z) < Math.max(pk.w, pk.d) * .7 + 18) { serene = true; break; }
      if (!serene && ag.fam && ag.fam.pic) serene = true;
      if (!serene && (ag.act === 'garden' || ag.act === 'plants' || ag.act === 'gtea' || ag.act === 'read' || ag.act === 'stars')) serene = true;
    }
    ag.stress = ag.stress || 0; ag.calm = ag.calm || 0;
    if (danger) { ag.stress = Math.min(1, ag.stress + dt * 2.5); ag.calm = 0; }
    else {
      ag.stress = Math.max(0, ag.stress - dt * .18);
      ag.calm = serene && ag.stress <= .05 ? Math.min(1, ag.calm + dt * .28) : Math.max(0, ag.calm - dt * .15);
    }
    const base = this.vMemeBase(ag), duty = this.isDuty(ag);
    const raw = Math.round(base - ag.stress * 3.2 + ag.calm * 1.8);
    const inBlast = !!(evPt && evPt.must && Math.hypot(evPt.x - x, evPt.z - z) < evPt.must);
    ag.vMeme = duty && ag.stress >= .35 && !inBlast ? Math.max(4, clamp(raw, 1, 8)) : clamp(raw, 1, 8);
    const mode = ag.stress >= .4 ? (duty && !inBlast ? 'duty' : 'shelter') : ag.vMeme >= 6 && ag.stress < .1 ? 'warm' : 'normal';
    ag.spiral = { base, vMeme: ag.vMeme, stress: ag.stress, calm: ag.calm, mode, ev: evPt };
    if (c) {
      c.vMeme = ag.vMeme;
      if (mode === 'shelter') { c.run = 1; c.tense = 1; c.stroll = 0; }
      else if (mode === 'duty') { c.run = 1; c.tense = 0; c.stroll = 0; }
      else if (mode === 'warm') { c.stroll = 1; c.tense = 0; }
    }
    return ag.vMeme;
  },

  // stamps unified Citizen fields onto a settlement or home-street household member without perturbing existing RNG streams
  stampMember(ag, hh, idx, wSeed) {
    const hno = hh && (hh.no != null ? hh.no : hh.i) || 0;
    ag.cid = ag.cid || ((hh && hh.street ? 'st:' : 'fk:') + hno + ':' + idx);
    ag.stress = ag.stress || 0;
    ag.calm = ag.calm || 0;
    const base = this.vMemeBase(ag);
    ag.vMeme = ag.vMeme || base;
    ag.spiral = ag.spiral || { base, vMeme: ag.vMeme, stress: 0, calm: 0, mode: base >= 6 ? 'warm' : 'normal', ev: null };
    const M = typeof HNAV_MODE !== 'undefined' ? HNAV_MODE : { FOOT: 1, BIKE: 2, WHEELS: 4, BUS: 8, RAIL: 16 };
    ag.modes = M.FOOT | (ag.bike ? M.BIKE : 0) | (ag.car ? M.WHEELS : 0) | M.BUS | (ag.role !== 'k' ? M.RAIL : 0);
    if (wSeed != null && ag.soc == null) {
      ag.soc = this.rnd(wSeed, ag.cid, 0, 1);
      ag.go = this.rnd(wSeed, ag.cid, 0, 2);
      ag.wake = 7.05 + this.rnd(wSeed, ag.cid, 0, 3) * (ag.role === 'a' ? .5 : .9);
      ag.bike = ag.role !== 'o' && this.rnd(wSeed, ag.cid, 0, 4) < .28;
    }
    return ag;
  },

  // enriches a Life home-street family (76_life.js) with Citizen professions, Spiral Dynamics vMeme and multi-modal commute metadata
  bindStreetFam(f, wSeed) {
    if (!f || f._cit) return f;
    f._cit = 1; f.street = 1;
    const trades = ['office', 'market', 'cafe', 'works', 'park', 'library', 'police', 'hospital', 'bakery', 'school'];
    f.mem.forEach((m, idx) => {
      m.id = 'st:' + f.i + ':' + idx;
      if (!m.job) {
        if (m.role === 'a') {
          const tk = trades[Math.floor(this.rnd(wSeed, m.id, 0, 10) * trades.length)];
          const s0 = 7.8 + Math.floor(this.rnd(wSeed, m.id, 0, 11) * 4) * .35;
          m.job = { k: tk === 'park' ? 'park' : 'staff', kind: tk, s: s0, e: s0 + 8, sh: { kind: tk } };
        } else if (m.role === 'k') m.job = { k: 'pupil', kind: 'school', s: 8.4, e: 13.6 };
        else m.job = { k: 'old', kind: 'home' };
      }
      this.stampMember(m, f, idx, wSeed);
    });
    return f;
  },

  // deterministic transport mode choice for a trip of length `dist` cells
  chooseMode(ag, dist, opt) {
    const M = typeof HNAV_MODE !== 'undefined' ? HNAV_MODE : { FOOT: 1, BIKE: 2, WHEELS: 4, BUS: 8, RAIL: 16 };
    const vm = ag && ag.vMeme || this.vMemeBase(ag), hasCar = !!(ag && ag.car || opt && opt.car);
    const hasBike = !!(ag && ag.bike || opt && opt.bike), hasBus = !!(opt && opt.bus), hasRail = !!(opt && opt.rail);
    if (dist >= 520 && hasRail && ag && ag.role !== 'k') return { mode: 'train', hnav: M.FOOT | M.RAIL, spMul: 4.2 };
    if (dist >= 220 && hasCar && !(vm >= 6 && hasBike && dist < 300)) return { mode: 'car', hnav: M.FOOT | M.WHEELS, spMul: 3.1 };
    if (dist >= 200 && hasBus && (!hasBike || dist >= 340 || vm === 4)) return { mode: 'bus', hnav: M.FOOT | M.BUS, spMul: 2.5 };
    if (dist >= 95 && hasBike) return { mode: 'bike', hnav: M.FOOT | M.BIKE, spMul: 2.1 };
    return { mode: 'walk', hnav: M.FOOT, spMul: 1.0 };
  },

  // builds a deterministic multi-modal daily itinerary (home -> walk/bike/car/bus/train -> work -> venue/plaza -> home)
  // using HNav.solve when an HNav graph G is supplied, or settlement/street coordinates otherwise
  itinerary(spec, ag, D, G) {
    const sd = (spec && spec.seed) || 1, wd = ((D % 7) + 7) % 7;
    const home = spec && spec.home || (ag && ag.hh && ag.hh.pl) || (ag && ag.fam && { x: ag.fam.entry[0], z: ag.fam.entry[1] }) || { x: 0, z: 0 };
    const work = spec && spec.work || (ag && ag.job && (ag.job.pl || ag.job.sh && { x: ag.job.sh.x + .5, z: ag.job.sh.z + .5 })) || { x: home.x + 180, z: home.z + 40 };
    const venue = spec && spec.venue || { x: (home.x + work.x) * .5 + 35, z: (home.z + work.z) * .5 - 25 };
    const sp0 = (ag && ag.sp && ag.sp > 50 ? ag.sp / (typeof HOUR_S !== 'undefined' ? HOUR_S : 77.14) : ag && ag.sp || 5.4);
    const hrS = typeof HOUR_S !== 'undefined' ? HOUR_S : 77.14;
    const leg = (A, B, dep, kind, opt) => {
      const d0 = Math.hypot(B.x - A.x, B.z - A.z), mc = this.chooseMode(ag, d0, opt);
      let pts = null, len = d0 * 1.25;
      if (G && typeof HNav !== 'undefined' && HNav.nearest && HNav.solve) {
        const u = HNav.nearest(G, A.x, A.z, mc.hnav), v = HNav.nearest(G, B.x, B.z, mc.hnav);
        const rt = u >= 0 && v >= 0 ? HNav.solve(G, u, v, mc.hnav) : null;
        if (rt && rt.pts && rt.pts.length >= 6) {
          pts = rt.pts; len = 0;
          for (let i = 3; i < pts.length; i += 3) len += Math.hypot(pts[i] - pts[i - 3], pts[i + 2] - pts[i - 1]);
        }
      }
      if (!pts) pts = new Float32Array([A.x, A.y || 0, A.z, B.x, B.y || 0, B.z]);
      const vCells = Math.max(2.5, sp0 * mc.spMul), dur = Math.max(.04, len / (vCells * hrS));
      return { kind, mode: mc.mode, hnav: mc.hnav, from: A, to: B, pts, len, sp: vCells, dep, arr: dep + dur, dur };
    };
    const wStart = (ag && ag.job && ag.job.s) || 8.2 + this.rnd(sd, ag && ag.cid || 0, D, 20) * .6;
    const wEnd = (ag && ag.job && ag.job.e) || wStart + (wd < 5 ? 7.6 : 4.2);
    const opt = Object.assign({ bus: true, rail: true }, spec && spec.modes || null);
    const l1 = leg(home, work, Math.max(6.8, wStart - .45), 'commute', opt);
    l1.dep = wStart - l1.dur; l1.arr = wStart;
    const l2 = leg(work, venue, wEnd, 'leisure', opt);
    const stayV = .55 + this.rnd(sd, ag && ag.cid || 0, D, 21) * .65;
    const l3 = leg(venue, home, l2.arr + stayV, 'homeward', opt);
    return { D, wd, home, work, venue, legs: [l1, l2, l3], wake: Math.min(7.0, l1.dep - .2), sleep: Math.max(21.2, l3.arr + .8) };
  },

  // pure analytical pose evaluation of an itinerary at hour h in [0, 24)
  poseAt(itin, h, out = {}) {
    const L = itin.legs;
    const sample = (lg, f) => {
      const P = lg.pts, n = (P.length / 3) | 0;
      if (n < 2) { out.x = lg.to.x; out.y = lg.to.y || 0; out.z = lg.to.z; out.yaw = 0; out.v = 0; return out; }
      const target = clamp(f, 0, 1) * lg.len; let acc = 0;
      for (let i = 1; i < n; i++) {
        const ax = P[(i - 1) * 3], ay = P[(i - 1) * 3 + 1], az = P[(i - 1) * 3 + 2];
        const bx = P[i * 3], by = P[i * 3 + 1], bz = P[i * 3 + 2], seg = Math.hypot(bx - ax, bz - az);
        if (acc + seg >= target || i === n - 1) {
          const u = seg > 1e-5 ? clamp((target - acc) / seg, 0, 1) : 1;
          out.x = ax + (bx - ax) * u; out.y = ay + (by - ay) * u; out.z = az + (bz - az) * u;
          out.yaw = seg > 1e-5 ? Math.atan2(bx - ax, bz - az) : (out.yaw || 0);
          out.v = lg.sp; out.vx = Math.sin(out.yaw) * lg.sp; out.vz = Math.cos(out.yaw) * lg.sp; out.vy = 0;
          out.mode = lg.mode; out.act = lg.kind; return out;
        }
        acc += seg;
      }
      return out;
    };
    for (let i = 0; i < L.length; i++) {
      const lg = L[i];
      if (h < lg.dep) {
        const p = i === 0 ? itin.home : L[i - 1].to;
        out.x = p.x; out.y = p.y || 0; out.z = p.z; out.v = out.vx = out.vz = out.vy = 0;
        out.mode = 'stay'; out.act = i === 0 ? 'home' : i === 1 ? 'work' : 'venue'; return out;
      }
      if (h < lg.arr) return sample(lg, (h - lg.dep) / Math.max(1e-6, lg.dur));
    }
    const p = itin.home;
    out.x = p.x; out.y = p.y || 0; out.z = p.z; out.v = out.vx = out.vz = out.vy = 0; out.mode = 'stay'; out.act = 'home';
    return out;
  },

  // real ground height at (x, z) so citizens follow terrain & modified blocks cleanly
  groundAt(x, z, defY) {
    if (typeof Walk !== 'undefined' && Walk.w) {
      const w = Walk.w, edited = w.modC && w.modC.has(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4));
      if (!edited && typeof Town !== 'undefined' && Town.loaded && Town.loaded(x, z) && typeof Ground !== 'undefined') {
        const g = Sim.floor(x, z, (defY || LG) + 6);
        if (g != null) return g;
      }
      if (w.T) { const h = w.T.at(x, z); if (h != null) return h; }
    }
    return defY;
  },

  // dynamic vehicle dodging based on closing speed & time-to-impact (TTI)
  dodgeVeh(c, dt, asideFn) {
    if (typeof Town === 'undefined' || !Town.cars || !Town.cars.length || !(dt > 0)) return;
    const px = c.x, pz = c.z;
    for (const car of Town.cars) {
      if (!car) continue;
      const v = Math.max(car.v || 0, typeof Drive !== 'undefined' && Drive.car === car ? Math.hypot(Drive.vx || 0, Drive.vz || 0) : 0);
      if (v < .8) continue;
      const dx = px - car.x, dz = pz - car.z, d2 = dx * dx + dz * dz;
      if (d2 > 1200 || d2 < .01) continue;
      const cs = Math.cos(car.yaw), sn = Math.sin(car.yaw), ahead = dx * sn + dz * cs, lat = dx * cs - dz * sn;
      const hw = (car.wid || 3.5) / 2 + 2.8;
      if (ahead > .5 && ahead < 32 && Math.abs(lat) < hw) {
        const tti = ahead / Math.max(1, v), side = lat >= 0 ? 1 : -1, lx = cs * side, lz = -sn * side;
        const rate = tti > 2 ? 2.8 : tti > 1 ? (c.run = 1, 5.5) : (c.run = 1, c.dodge = Math.min(1, (c.dodge || 0) + dt * 4.5), 9);
        if (asideFn) asideFn(c, lx * dt * rate, lz * dt * rate);
        if (tti <= 1) { c.y += Math.sin((c.dodge || 0) * Math.PI) * 1.5; if (c.inst) c.inst.arms = 3; }
        if (typeof Sim !== 'undefined' && c.id != null) Sim.bend(c.id, c.x, c.z, { dodged: 1 });
        break;
      } else if (c.dodge > 0) c.dodge = Math.max(0, c.dodge - dt * 2);
    }
  },

  // unified [exact, coarse] radii for citizens on foot, derived from Sim.R and Vis.far
  simR() { return typeof Sim !== 'undefined' ? [Sim.R, Sim.visR(8.5, 1.4)] : [170, 238]; },

  // Sim.step kit for Citizen entities (PLAN -> COARSE -> EXACT -> PLAN)
  kit: {
    plan(o, t) {
      if (o._planFn) return o._planFn(o, t);
      if (o.itin) Citizen.poseAt(o.itin, ((t % 24) + 24) % 24, o);
    },
    coarse(o, t, dt) {
      const tgt = Citizen._tmp || (Citizen._tmp = {});
      if (o._planFn) o._planFn(tgt, t); else if (o.itin) Citizen.poseAt(o.itin, ((t % 24) + 24) % 24, tgt); else return;
      const dx = tgt.x - o.x, dz = tgt.z - o.z, d = Math.hypot(dx, dz), sp = (o.sp || 6.4) * 1.25;
      if (d <= Math.max(.2, sp * dt)) { o.x = tgt.x; o.z = tgt.z; o.y = tgt.y || o.y; o.yaw = tgt.yaw || o.yaw; o.v = tgt.v || 0; Sim.mend(o.id); }
      else { const k = sp * dt / d; o.x += dx * k; o.z += dz * k; o.yaw = Math.atan2(dx, dz); o.v = sp; }
    },
    exact(o, t, dt) {
      if (o._exactFn) return o._exactFn(o, t, dt);
      const tgt = Citizen._tmp || (Citizen._tmp = {});
      const hr = ((t % 24) + 24) % 24, lead = Math.min(.02, (dt || 1 / 30) * 3 / (typeof HOUR_S !== 'undefined' ? HOUR_S : 77.14));
      if (o.itin) Citizen.poseAt(o.itin, (hr + lead) % 24, tgt); else return;
      const d = Math.hypot(tgt.x - o.x, tgt.z - o.z), sp = Math.max(o.sp || 5.5, d / Math.max(dt, 1 / 60));
      Sim.walk(o, tgt.x, tgt.z, Math.min(sp, 28), dt, o.navProf !== undefined ? o.navProf : false);
      if (tgt.y != null && o.navProf === false) o.y = tgt.y;
      o.mode = tgt.mode; o.act = tgt.act;
    },
  },

  step(o, t, dt, R) { return Sim.step(o, R || this.simR(), this.kit, t, dt); },

  // active citizens across both Folk (settlements) and Life (home-street) for SimState.capture & rollback
  liveList() {
    const out = this._live || (this._live = []); out.length = 0;
    if (typeof Folk !== 'undefined' && Folk.act) {
      for (const [k, c] of Folk.act) {
        if (!c || c.hide) continue;
        c.id = c.id || ('fk:' + k);
        c.vMeme = (c.ag && c.ag.vMeme) || c.vMeme || 5;
        if (c.lv == null) c.lv = 1;
        out.push(c);
      }
    }
    if (typeof Life !== 'undefined' && Array.isArray(Life.vis)) {
      for (let i = 0; i < Life.vis.length; i++) {
        const a = Life.vis[i]; if (!a || a.hide) continue;
        a.id = a.id || ('st:' + (a.fam ? a.fam.i : 0) + ':' + (a.n | 0));
        a.vMeme = a.vMeme || 5;
        if (a.lv == null) a.lv = 1;
        out.push(a);
      }
    }
    return out;
  },
};

if (typeof globalThis !== 'undefined') {
  globalThis.CITIZEN_MEME = CITIZEN_MEME;
  globalThis.Citizen = Citizen;
}
