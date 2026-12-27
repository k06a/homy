// ---------- route driving, single-track passing, drawing, tapping and session persistence ----------
// Extends Town (74_town.js, 74_town_spawn.js) with single-track passing (pass), route stepping (stepRoute, placeRoute),
// body/crew/line drawing (mat, draw, ghost, drawLines), picking/tapping, and Ent('cars').
// a meeting on a track of one lane (Town.pass): the seconds it is given beside the way to the place, and what a place not wide enough for both costs, in cells of way
const PASS_T = 40, PASS_HALF = 24;
Object.assign(Town, {
  pidN: 0,
  loCtl: { ...PILOT_CTL, pp: .7, st: .7 },
  loAt(e0, o, a, Lc) { const t = clamp(a / Lc, 0, 1); return e0 + (o - e0) * t * t * (3 - 2 * t); },
  // how far aside of its way the line of car c is at u, and how steeply it goes over there (loSo). One that backs up to a place to pass (c.loB 2)
  // comes back to the middle as it goes: the place is tried from there (placeFits), and nobody has looked at the ground beside the track
  // behind it. One that backs up to have the length to come back forward (c.loB 1) goes straight back
  loOf(c, u) { return c.loS == null ? c.loA || 0 : c.loB === 2 && u < c.loS ? this.loAt(c.loE, 0, c.loS - u, c.loK) : this.loAt(c.loE, c.lo || 0, u - c.loS, c.loL || c.len * 2); },
  loSo(c, u) { return c.loS == null ? 0 : c.loB === 2 && u < c.loS ? -this.loSl(c.loE, 0, c.loS - u, c.loK) : this.loSl(c.loE, c.lo || 0, u - c.loS, c.loL || c.len * 2); },
  loLen(c, d, back) { const k = back ? 1.25 : 1; return clamp(2.4 * k * Math.sqrt(Kin.rmin(c) * Math.abs(d)), c.len * k, c.len * 2 * k); },
  loSl(e0, o, a, Lc) { const t = clamp(a / Lc, 0, 1); return (o - e0) * 6 * t * (1 - t) / Lc; },
  loWay(c, P) {
    const B = Pilot.arr(P);
    return c.loW && c.loW.P === P ? c.loW : (c.loW = {
      P, L: B.L,
      at(s) {
        const q = B.at(s), o = Town.loOf(c, s), sl = Town.loSo(c, s);
        return [q[0] - Math.cos(q[2]) * o, q[1] + Math.sin(q[2]) * o, q[2] - Math.atan(sl)];
      },
    });
  },
  _wayFree(c, x, z, yaw) { return Drive.poised(c, x, z, yaw, () => Drive._occOk(c, x, z, yaw, false)); },
  pass(c, P, s, dt) {
    const q0 = Pilot.arr(P).at(s), fx = Math.sin(q0[2]), fz = Math.cos(q0[2]), look = 40 + Math.abs(c.v) * 2.5 + c.len, E0 = c.enc; let k0 = null, best = 1e9;
    for (const k of this.cars) {
      if (k === c || k.edge || k.hid) continue;
      const ek = E0 && E0.cars.includes(k); if (Math.cos(k.yaw - q0[2]) > (ek ? .7 : -.3)) continue;   // (one that stands across the road is still the one that c meets)
      const dx = k.x - c.x, dz = k.z - c.z, a = dx * fx + dz * fz;
      if (a <= 0 || a > look + k.len / 2 + Math.abs(k.v) * 2.5 + (ek ? 120 : 0)) continue;
      if (Math.abs(dx * fz - dz * fx) > (c.wid + k.wid) / 2 + (ek ? 24 : 10)) continue;
      if (a < best && Pilot.level(c, k, 8)) { best = a; k0 = k; }
    }
    c.loA = -(c.x - q0[0]) * Math.cos(q0[2]) + (c.z - q0[1]) * Math.sin(q0[2]);
    let tgt = 0; c.phold = 1e9; c.pvm = 0; const pyb0 = c.pyb; c.pyb = 0;
    if (!k0) {
      c.enc = null; c.lroom = null; c.pk0 = null;
      if (Math.abs(c.loA) > 1 && Math.abs(c.lo || 0) < .5 && (c.rbk || s < (c.loS || 0) + 2)) {
        if ((c.rbT = (c.rbT || 0) - dt) <= 0) { c.rbT = .4; c.rbk = !this.backLen(c, P, s, c.loA, 0, true); }
        if (c.rbk && s > 5) c.pyb = 1;
      } else c.rbk = false;
    } else {
      const ko = !!(k0.route && k0.route.path.one && k0.mode === 'route'), need = (c.wid + k0.wid) / 2 + 1.5, gap0 = best - (c.len + k0.len) / 2;
      if (c.pk0 !== k0) { c.pk0 = k0; c.prT = 0; c.pid = c.pid || ++this.pidN; c.pst = 0; }
      let E = c.enc; if (!E || !E.cars.includes(k0)) E = c.enc = ko && k0.enc && k0.enc.cars.includes(c) ? k0.enc : { cars: [c, k0], mode: 0, t: 0 };
      if (ko) k0.enc = E;
      if ((c.prT -= dt) <= 0) { c.prT = .4; c.lroom = Pilot.near(c) ? this.passRoom(c, P, s, need, best / 2 + c.len / 2) : need / 2; }
      const other = ko ? k0.lroom == null ? need / 2 : k0.lroom : 0;
      if (!E.mode) {
        tgt = Math.min(c.lroom, Math.max(need / 2, need - other));
        const kt = ko ? Math.min(other, Math.max(need / 2, need - c.lroom)) : 0;
        const rest = (x, t) => { const d = Math.abs(t - (x.loA || 0)); return d < .5 ? 0 : x.loS != null && (x.lo || 0) > need / 4 ? Math.max(0, x.loS + x.loL - x.route.s) : this.loLen(x, d); };
        const rs = rest(c, tgt) + (ko ? rest(k0, kt) : 0);
        if ((E.wait = (E.wait || 0) - dt) <= 0 && (c.lroom + other < need - .3 || rs > 0 && gap0 - 4 < rs)) this.passPlan(E, c, k0, need, ko, best, other);
        c.pst = Math.abs(c.v) < .3 && Math.abs(k0.v) < .3 ? c.pst + dt : 0;
        const far = gap0 >= Math.max(c.len, k0.len) * 2;
        if (pyb0 === 2 && !far && s > 5 || c.pst > 3 && !far && (!ko || c.lroom < other - .5 || Math.abs(c.lroom - other) <= .5 && c.pid > (k0.pid || 0))) c.pyb = 2;
      }
      if (E.mode) {
        E.t += dt / (ko ? 2 : 1);
        if (E.pl === c) {
          const Lc = this.loLen(c, E.o);
          if (s > E.sp + .5 && E.back) { c.pyb = 1; tgt = c.lo || 0; }
          else {
            E.back = false; tgt = s >= E.sp ? E.o : 0; const end = E.sp + Lc + c.len * .6; c.pvm = 9;
            c.phold = Math.max(0, end - s) + 3;
            if (tgt && (Math.abs(c.loA - E.o) < .6 && Math.abs(Math.sin(c.yaw - q0[2])) < .03 && s >= E.sp + Lc - 1 || s >= end - 1 && Math.abs(c.v) < .3 || E.over)) { c.phold = 0; E.over = true; }
          }
          c.lroom = E.o;
        } else {
          const pl = E.pl, ps = pl.route ? pl.route.s : 0, Lp = this.loLen(pl, E.o), rest = need - E.o > .5 ? this.loLen(c, need - E.o) : 0;
          if (!E.over) c.phold = Math.max(0, gap0 - Math.max(0, E.sp + Lp + pl.len * .6 - ps) - rest - 4);
          tgt = Math.min(c.lroom, Math.max(0, need - E.o));
        }
        if (E.t > (E.lim || PASS_T)) { c.enc = null; if (ko) k0.enc = null; }
      }
    }
    const yb = c.pyb === 1 || c.pyb === 2 ? c.enc && c.enc.mode && c.enc.pl === c && c.enc.back ? 2 : 1 : 0, re = c.loS == null || yb !== (c.loB | 0) || Math.abs(c.loA - this.loOf(c, s)) > 4;
    if (re || Math.abs(tgt - (c.lo || 0)) > .05) {
      c.loE = re ? c.loA : this.loOf(c, s); c.loS = s; c.lo = tgt; c.loB = yb; c.loK = this.loLen(c, c.loE, true);
      c.loL = Math.abs(tgt) < Math.abs(c.loE) - .5 ? this.backLen(c, P, s, c.loE, tgt) : this.loLen(c, tgt - c.loE);
    }
    const kq = 6 * Math.abs((c.lo || 0) - (c.loE || 0)) / ((c.loL || 1) * (c.loL || 1));
    if (kq > 1e-4 && s < c.loS + c.loL) { const vm = Math.max(5, Math.sqrt(6 / kq)); c.pvm = c.pvm ? Math.min(c.pvm, vm) : vm; }
    return c.lo;
  },
  // which of the two makes room, and where. One measure for both: the way to the place, twice over when it is backed, and a little (PASS_HALF)
  // when the place is not wide enough for both and the other one moves over as well. A place wide enough used to beat any other however far
  // it was: a pickup was sent 211 cells back along a track before a quad that had a place eighty cells behind it
  passPlan(E, c, k0, need, ko, best, other) {
    let win = null;
    for (const x of ko ? [c, k0] : [c]) {
      const y = x === c ? k0 : c, oth = x === c ? other : c.lroom || 0, R = x.route, P = R.path, s = R.s;
      const ahead = best - (c.len + k0.len) / 2 - y.v * y.v / 24 - 6, oMin = Math.max(need / 2, need - oth), Lx = this.loLen(x, need);
      const gap = ahead - Lx - x.len / 2, fwd = Math.min(gap, P.n - 40 - s), back = Math.min(220, s - 6), cand = [];
      for (let d = 0; d <= fwd; d += 3) cand.push([s + d, d]);
      for (let d = 3; d <= back; d += 3) cand.push([s - d, d * 2 + 12]);
      cand.sort((p, q) => p[1] - q[1]);
      for (const [sp, way] of cand) {
        if (win && way >= win.cost) break;
        const o = this.placeFits(x, P, sp, need + 2, win && way + PASS_HALF >= win.cost ? need : oMin, need); if (o == null) continue;
        const cost = way + (o < need - .01 ? PASS_HALF : 0);
        if (win && cost >= win.cost || sp - s > gap - (need - o > .5 ? this.loLen(y, need - o) : 0)) continue;   // (short of the other one, back as well as forward; and where the place is not wide enough for both the other one needs its length to move over)
        if (o < need - .5 && !this.besideFits(y, Pilot.arr(P).at(sp + this.loLen(x, o) + x.len * .6), x.len, need - o)) continue;
        win = { x, sp, o, cost, back: sp < s - .5, far: Math.abs(sp - s) };
      }
    }
    if (!win) { E.wait = 1.5; return; }
    E.mode = 1; E.pl = win.x; E.sp = win.sp; E.o = win.o; E.back = win.back; E.over = false; E.t = 0; E.lim = PASS_T + win.far / 4;   // (the time the meeting is given: that of the way to the place on top. Forty seconds for all called it off thirty cells before the place, and it began anew)
  },
  // may y move over by d beside a car of length l that stands at q (its place is not wide enough for both)? The run-in, which ends where
  // the two meet, and the way along it: next to the mouth of a sunken lane there is a place for the one and none for the other
  besideFits(y, q, l, d) {
    const R = y.route; if (!R || !R.path) return true;   // (the player: nobody knows the way they take)
    const W = Pilot.arr(R.path), Ly = this.loLen(y, d), s0 = Pilot.proj(W, q[0], q[1], R.s, 40, 400) - (l + y.len) / 2;
    for (let a = -Ly; a <= l + y.len; a += 3) {
      const i = a < 0, p = W.at(Math.max(0, s0 + a)), e = i ? this.loAt(0, d, a + Ly, Ly) : d, h = p[2] - (i ? Math.atan(this.loSl(0, d, a + Ly, Ly)) : 0), m = e + Math.min(1.2, e);
      if (s0 + a > R.s && !this._wayFree(y, p[0] - Math.cos(p[2]) * m, p[1] + Math.sin(p[2]) * m, h)) return false;
    }
    return true;
  },
  // how far x can move over at the place that begins at sp: at most want, at least oMin, null: not even that. just: the width that is
  // enough for both, tried by name (a place just that wide was found a finger narrower and counted as a half one)
  placeFits(x, P, sp, want, oMin, just) {
    const W = Pilot.arr(P), os = [want, just || want, (want + oMin) / 2, oMin, want * .85, want * .7, want * .55].filter(o => o >= oMin - .01).sort((p, q) => q - p);
    for (const o of os) {
      const Lc = this.loLen(x, o), Lb = this.loLen(x, o); let ok = true;
      for (let a = 0, h = x.len * .6; a <= Lc + h + Lb && ok; a += 1.5) {
        const i = a <= Lc, b = Math.max(0, a - Lc - h), q = W.at(sp + a), e = i ? this.loAt(0, o, a, Lc) : this.loAt(o, 0, b, Lb);
        const y = q[2] - Math.atan(i ? this.loSl(0, o, a, Lc) : this.loSl(o, 0, b, Lb)), m = e + Math.max(.8, Math.min(2, e * .6));
        if (!this._wayFree(x, q[0] - Math.cos(q[2]) * m, q[1] + Math.sin(q[2]) * m, y)) ok = false;
      }
      if (ok) return o;
    }
    return null;
  },
  passRoom(c, P, s, want, ahead) {
    const W = Pilot.arr(P), a1 = Math.max(4, ahead), e0 = c.loA || 0;
    for (const f of [1, .8, .6, .45, .3, .15, 0]) {
      const o = want * f, Lc = this.loLen(c, o - e0); let ok = true;
      for (let a = 3; a <= a1 + 1e-6 && ok; a += a < Lc ? 3 : 6) {
        const q = W.at(s + a), e = this.loAt(e0, o, a, Lc), y = q[2] - Math.atan(this.loSl(e0, o, a, Lc)), m = e + Math.sign(e - e0 || 1) * 1.2;
        if (!this._wayFree(c, q[0] - Math.cos(q[2]) * m, q[1] + Math.sin(q[2]) * m, y)) ok = false;
      }
      if (ok) return o;
    }
    return 0;
  },
  backLen(c, P, s, e0, o, strict) {
    const W = Pilot.arr(P), Ls = [this.loLen(c, o - e0, true), this.loLen(c, o - e0), Math.max(c.len * .8, 2 * Math.sqrt(Kin.rmin(c) * Math.abs(o - e0)))];
    for (const L of strict ? Ls.slice(0, 2) : Ls) {
      let ok = true;
      for (let a = 3; a <= L + 3 && ok; a += 3) {
        const q = W.at(s + a), e = this.loAt(e0, o, a, L), y = q[2] - Math.atan(this.loSl(e0, o, a, L));
        for (const m of [e + 1.2, e - 1.2]) if (ok && !this._wayFree(c, q[0] - Math.cos(q[2]) * m, q[1] + Math.sin(q[2]) * m, y)) ok = false;
      }
      if (ok) return L;
    }
    return strict ? 0 : Ls[2];
  },
  // the ground a car sweeps on its way back out of its stall (its middle from here to where it stops, and its tail there): nobody drives
  // into that once it is on its way, and it sets off only while nobody is upon it (outFree). now: also while it still stands in the stall
  backWay(c, now) {
    const R = c.route, P = R && R.path, rv = P && P.rv; if (!rv || R.i !== 1 && !now || R.at && !now || R.s < rv[0] - 3 || R.s >= rv[1]) return null;
    const Q = []; for (let s = R.s; s < rv[1]; s += 4) { const i = Math.min(P.n - 1, s | 0); Q.push([P.x[i], P.z[i]]); }
    const e = rv[1], a = Math.max(0, e - 4), l = Math.hypot(P.x[e] - P.x[a], P.z[e] - P.z[a]) || 1;
    for (const d of [0, c.len / 4, c.len / 2]) Q.push([P.x[e] + (P.x[e] - P.x[a]) / l * d, P.z[e] + (P.z[e] - P.z[a]) / l * d]);
    return Q;
  },
  outFree(c) {
    const Q = this.backWay(c, 1); if (!Q) return true;
    for (const k of this.cars) {
      if (k === c || k.still || k.mode === 'park' || Math.abs(k.x - c.x) > 160 || Math.abs(k.z - c.z) > 160 || !Pilot.level(c, k, 8)) continue;
      const w = (k.wid + c.wid) / 2 + 1, near = (x, z) => Q.some(q => (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z) < w * w), B = this.backWay(k);
      if (B && B.some(q => near(q[0], q[1]))) return false;   // another one is backing out there
      if (k.route && k.route.at && k.route.path.rv) continue;   // it stands in its own stall
      const v = Math.abs(k.v), sg = k.v < 0 ? -1 : 1, fx = Math.sin(k.yaw) * sg, fz = Math.cos(k.yaw) * sg, b = k.len / 2 + (k.head || 0) + v * 1.2 + v * v / 40 + 4;   // as far as it needs to stop
      for (let d = -k.len / 2 - (k.tail || 0); d <= b; d += 3) if (near(k.x + fx * d, k.z + fz * d)) return false;
    }
    return true;
  },
  stepRoute(c, dt, p) {
    if (c.route.tb && c.route.tb.m) { this.rdTurn(c, dt); return true; }
    const R = c.route, P = R.path, front = R.s + c.len / 2 + c.head;
    let lim = 1e9, why = null;
    while (R.i < R.stops.length && R.stops[R.i].s < R.s - 2) R.i++;
    const st = R.stops[R.i]; if (st) lim = Math.max(0, st.s - R.s);
    if (P.one && c.rdn && R.s > P.n - 500) for (const k of this.cars) if (k !== c && k.route && k.route.path === P && k.route.dead && k.route.s > R.s) lim = Math.min(lim, Math.max(0, k.route.s - 110 - R.s));
    for (const l of P.lights) { const d = l.s - front; if (d > -2 && d < 90) { const g = this.sigState(l.g); if (g === 0 || g === 1 && d > c.v * c.v / 50) lim = Math.min(lim, Math.max(0, d)); } }
    lim = Math.min(lim, Shut.stop(c, P, front));
    if (c.ywR !== R && c.yw1 != null && c.ywF && c.ywF.P === P) { c.yw1 -= c.ywF.d; c.ywL -= c.ywF.d; c.ywE -= c.ywF.d; c.ywR = R; c.ywF = null; }   // (what was given to it ahead holds on its next way)
    const lim0 = lim, given = c.yw1 != null && c.ywR === R ? Math.max(0, c.yw1 - R.s) : 1e9; lim = Math.min(lim, given);   // (the ground given to it, 74_town_meet.js)
    const inLot = P.rv && R.s > P.rv[0] - 50 && R.s < P.rv[1] + 4;
    const B = Pilot.arr(P); if (P.one) this.pass(c, P, R.s, dt); else this.round(c, B, R.s, dt, inLot || st && st.s - R.s < (c.gb ? c.gb.d : 0) + 70);
    const sh = P.one || c.loS != null, W = P.one ? this.loWay(c, P) : sh ? this.avWay(c, B) : B;
    const hw = c.wid / 2 + .3, s0 = Math.min(P.n - 1, front | 0); let gap = 1e9, gk = null;
    const probe = (x, z, r, who, k) => {
      if (Math.abs(x - c.x) > 110 || Math.abs(z - c.z) > 110) return; const q = (hw + r) * (hw + r);
      for (let d = 0; d < 60 && d - r < gap; d += 2) {
        const j = Math.min(P.n - 1, s0 + d), a = sh ? W.at(j) : null, dx = (a ? a[0] : P.x[j]) - x, dz = (a ? a[1] : P.z[j]) - z;
        if (dx * dx + dz * dz < q) { gap = d - r; why = who; gk = k || null; return; }
      }
    };
    const k0 = P.one && c.pk0, me = k0 && { len: c.units[0].len + 1, wid: c.units[0].wid + .6 };
    if (k0) {
      const B0 = Pilot.arr(P);
      if (c.phold < gap) { gap = c.phold; why = null; }
      for (let d = 0; d < 60 && d < gap; d += 1.5) {
        const q = B0.at(R.s + d), o = this.loOf(c, R.s + d), x = q[0] - Math.cos(q[2]) * o, z = q[1] + Math.sin(q[2]) * o;
        if (k0.units.some(u => Drive.rects(me, x, z, q[2], u))) { gap = Math.max(0, d - 1); why = null; break; }
      }
    }
    for (const k of this.cars) if (k !== c && k !== k0 && !k.edge && !(c.ywP && k.ywP && k.units.length < 2) && !(inLot && k.route && k.route.at && k.route.path.rv && !k.v)) for (const u of k.units) {
      const n = Math.max(1, Math.round(u.len / u.wid)), fx = Math.sin(u.yaw), fz = Math.cos(u.yaw);
      if (Pilot.level(c, u, 8, 120)) for (let j = 0; j < n; j++) { const o = (j + .5) / n * u.len - u.len / 2; probe(u.x + fx * o, u.z + fz * o, u.wid / 2, k.mode === 'you' ? 'you' : null, k); }
    }
    for (const k of this.cars) if (k !== c && k.loS != null && Math.cos(k.yaw - c.yaw) < 0 && Pilot.level(c, k, 8, 120)) { const C = this.avClaim(k); if (C) for (const q of C) probe(q[0], q[1], k.wid / 2, null); }
    if (!this.backWay(c)) for (const k of this.cars) if (k !== c && k !== k0 && Pilot.level(c, k, 8, 120)) { const Q = this.backWay(k); if (Q) for (const q of Q) probe(q[0], q[1], k.wid / 2, null, k); }
    for (const e of Nav.bodies) { const q = e.o; if (e.car || q === p || !Pilot.level(c, q, 6, 120)) continue; const w = q.no ? q : null; probe(q.x, q.z, .5, w); if (q.vx * q.vx + q.vz * q.vz > 1) probe(q.x + q.vx * .8, q.z + q.vz * .8, .5, w); }
    if (!Walk.ride && (!this.ride || this.ride.car !== c) && Pilot.level(c, p, 8, 120)) probe(p.x, p.z, .7, 'you');
    const rg = P.one ? 0 : this.roundGap(c), hd = Math.max(3 + Math.max(0, c.v) * .65, gk && rg && this.stood(gk) ? rg : 0);
    if (gap - hd < lim) lim = Math.max(0, gap - hd); else { why = null; gk = null; }
    const wd = this.wallAhead(c, dt, k => {
      const j = Math.min(P.n - 2, s0 + k);
      if (sh && !P.one) { const a = W.at(j); return [a[0], a[1], -Math.cos(a[2]), Math.sin(a[2]), this.hAt(P.x[j], P.z[j], P)]; }
      const dx = P.x[j + 1] - P.x[j], dz = P.z[j + 1] - P.z[j], l = Math.hypot(dx, dz) || 1;
      return [P.x[j], P.z[j], -dz / l, dx / l, this.hAt(P.x[j], P.z[j], P)];
    });
    if (!c.ram && wd < 1e8 && wd - Math.max(3, rg) < lim) { lim = Math.max(0, wd - Math.max(3, rg)); why = 'wall'; gk = null; }
    c.gb = why === 'wall' ? { d: wd, wall: 1 } : gk ? { d: gap, k: gk } : null;
    c.ywL = R.s + (lim < given ? lim : lim0);
    if (R.shop && !R.i && !R.at && !inLot && c.gb && Math.abs(c.v) < .5 && (c.gb.wall || this.stood(gk))) { this.shopOff(c); return true; }   // the way in is taken: nobody waits for that in the lane
    if (c.ram) { Pilot.off(c); const r = this.ram(c, dt, wd, c.x + Math.sin(c.yaw) * Math.max(c.v, 0) * dt, c.z + Math.cos(c.yaw) * Math.max(c.v, 0) * dt); if (r != null) { if (r) { R.s = Math.max(0, R.s + c.v * dt); c.dist += c.v * dt; } this.placeRoute(c, dt); return true; } }
    const si = Math.min(P.n - 1, R.s | 0); let open = !!P.rd; for (let j = si; open && j < Math.min(P.n - 1, si + 60 + c.v * 2.5); j += 4) if (P.vm[j] < 55) open = false;
    let vt = this.hailed(c, dt, p) || lim <= .05 ? 0 : Math.min(this.lim(c, (P.vl || TOWN_VL) * (open ? 1.2 : 1)), P.vm[si], Pilot.lock(c, W, R.s), Math.sqrt(24 * lim));
    const stand = st && st.s - R.s < .6 && c.v < 4;
    if (stand) {
      vt = 0; c.v = 0; if (!R.at) { R.at = 1; R.wait = 0; this.arrive(c, st, p); }
      R.wait += dt;
      if (st.bus) this.busStep(c, dt);
      const hold = st.bus && !Walk.ride && R.wait < 14 && Math.abs(p.y - c.y) < 6 && Math.hypot(p.x - c.x, p.z - c.z) < 32;
      if (R.wait > st.t && !hold && !(c.busIO && c.busIO.length && R.wait < st.t + 2.5) && !(st.park && !this.outFree(c))) { R.at = 0; R.i++; this.depart(c, st, p); }
    }
    if (c.phy && vt > 0) { const lv = Pilot.life(c, W, R.s); if (lv < vt) { vt = lv; why = this.heldBy(c, why); } }
    if (c.pvm) vt = Math.min(vt, c.pvm);
    if (c.ywZ) vt = Math.min(vt, 7);   // (squeezing by another one, 74_town_meet.js)
    if ((c.pyb === 1 || c.pyb === 2) && !stand) vt = -Math.min(5, Math.sqrt(24 * Math.max(0, R.s - 4)), P.one ? 5 : Math.max(0, this.behind(c) - 1.5) * 2);
    if (c.ywB && !stand && Math.abs(c.v) < 5) vt = -Math.min(4, Math.sqrt(24 * Math.max(0, R.s - 4)), Math.max(0, this.roomBack(c) - 1.5) * 2);
    const ns = inLot ? (Pilot.off(c), null) : Pilot.drive(c, W, R.s, vt, dt, sh && Town.loCtl ? { thr: PILOT_TR.thr, ctl: Town.loCtl, shoo: false } : TOWN_TR);
    if (ns == null) { if (!stand) Pilot.speed(c, vt, dt, PILOT_TR); R.s += c.v * dt; c.dist += c.v * dt; } else R.s = ns;
    if (c.edgeT > 1.5) { c.edgeT = 0; c.eg = 1; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; return true; }
    if (P.loop && R.s >= P.loop + 2) { R.s -= P.loop; R.i = 0; c.ps = R.s; }
    const hs = this.rdHs(c);   // the road ends in the home street: on along it, as from any road into the next
    if (c.rdn && !hs && !R.visit && R.rm == null && !R.tried && !R.teed && R.s > P.n - TEE.told && this.seen(c, p)) { R.teed = 1; if (R.next = this.tee(c)) R.tried = 1; }   // (the road ends at another one: on along that)
    if (c.rdn && !hs && !R.visit && R.rm == null && !R.tried && R.s > P.n - 100 - c.v * c.v / 16 && this.seen(c, p)) { R.tried = 1; if (!(R.next = this.roadIn(c) || this.leave(c) || this.roam(c, 0))) { R.dead = 1; R.stops.push({ s: P.n - 32, t: 1e9, pause: 1, end: 1 }); } }
    if (R.next && R.rm == null && R.s >= P.n - (R.next.lead || 34)) { c.route = R.next; if (!c.route.s) c.route.s = Math.min(R.s - (P.n - (R.next.lead || 34)), 33);   // (the way of the town begins there; one that waited for it stands further on)
      if (c.route.visit) c.route.visit.vc = c; c.ps = 0; return true; }
    if (R.dead) { R.qs = Math.abs(c.v) < .3 && !c.enc ? (R.qs || 0) + dt : 0; if (!R.tb && (stand && st.end || R.qs > 3)) R.tb = { t: 0 }; if (R.tb) this.rdTurn(c, dt); }
    if (R.out && R.s >= P.n - 1.5) return this.rdGoOn(c, R.out, R.os);
    if (R.rm != null && !R.out) {
      const e = P.n - 1, at = () => ({ x: P.x[e], z: P.z[e], yaw: Math.atan2(P.x[e] - P.x[e - 4], P.z[e] - P.z[e - 4]) }), far = !this.seen(c, p);
      if (!R.tried && R.s > P.n - 70) { R.tried = 1; if (far) R.lost = 1; else if (!(R.next = this.roadIn(c, null, at()) || this.leave(c, at()) || this.roam(c, R.rm + 1, at()))) R.stops.push({ s: P.n - 3, t: 1e9, pause: 1, rme: 1 }); }
      if (R.lost && R.s >= P.n - 14) { if (far) return false; R.lost = 0; R.tried = 0; }
      if (R.next && R.s >= P.n - 1.5) { c.route = R.next; if (c.route.visit) c.route.visit.vc = c; c.ps = 0; return true; }
      if (stand && st.rme) { if (far) return false; if ((R.rw = (R.rw || 4) - dt) <= 0) { R.rw = 4; R.rm += 24; if ((R.next = this.roadIn(c, null, at()) || this.leave(c, at()) || this.roam(c, R.rm + 1, at()))) { c.route = R.next; if (c.route.visit) c.route.visit.vc = c; c.ps = 0; return true; } } }
      if (R.s > P.n - 1.01) { R.s = P.n - 1.01; c.v = 0; }
    }
    if (R.s >= P.n - (hs ? 3 : 30) && !R.visit && R.rm == null) { if (!c.rdn || hs || !this.seen(c, p)) return false; R.s = P.n - 30; c.v = 0; }
    if (ns == null) this.placeRoute(c, dt);
    this.beep(c, dt, p, c.v < .5 && (why === 'you' || why === 'wall'), why === 'wall');
    if (c.gone && Math.hypot(c.x - p.x, c.z - p.z) > 60) return false;
    why = this.heldBy(c, why); this.shoo(c, dt, p, c.v < .5 && why && why.no ? why : null);
    return true;
  },
  placeRoute(c, dt) {
    const R = c.route, P = R.path, k = dt ? Math.min(1, dt * 10) : 1;
    const over = P.one && c.loS != null;   // (over to the side by its line, step by step, as Pilot.drive follows it)
    const at = s => {
      s = clamp(s, 0, P.n - 1.001); const i = s | 0, t = s - i, dx = P.x[i + 1] - P.x[i], dz = P.z[i + 1] - P.z[i], lo0 = over ? this.loOf(c, s) : 0, l = lo0 ? Math.hypot(dx, dz) || 1 : 1;
      return [P.x[i] + dx * t - dz / l * lo0, P.z[i] + dz * t + dx / l * lo0];
    };
    const kin = Kin.geo(c).st;
    for (const u of c.units) {
      const su = R.s + u.off, h = Math.max(1, u.len * .32), hr = Math.max(1, u.len * .4), rv = P.rv, back = rv && su >= rv[0] && su < rv[1];
      const lo = !rv || su < rv[0] ? 0 : back ? rv[0] : rv[1], hi = !rv || su >= rv[1] ? P.n - 1 : back ? rv[1] : rv[0];
      let sa = su - (back ? h : hr), sb = su + (back ? hr : h); if (sb > hi) { sa -= sb - hi; sb = hi; } if (sa < lo) { sb += lo - sa; sa = lo; }
      const [ax, az] = at(sa), [bx, bz] = at(sb), ga = this.hAt(ax, az, P, u.y), gb = this.hAt(bx, bz, P, u.y);
      if (kin && u !== c) { if (u.off >= 0) { u.yaw = Math.atan2(bx - ax, bz - az); u.x = ax + Math.sin(u.yaw) * hr; u.z = az + Math.cos(u.yaw) * hr; } }
      else if (kin && !back && (c.ywB || !Kin.geo(c).rs) && (c.v < 0 || c.kt && c.kt.bk && c.v < .1)) {   // backing up along its way, whoever told it to (74_town_meet.js, the meeting on a track above): the rear axle leads. (Pushed back by the front one the car folded up and turned about)
        const g = Kin.geo(u), sg = R.s + g.af - g.wb, [gx, gz] = at(sg), [hx, hz] = at(sg + 1); Kin.track(u, gx, gz, Math.atan2(hx - gx, hz - gz), true, dt); u.kt.bk = 1;
      }
      else if (kin) {
        if (u.kt) u.kt.bk = 0; const g = Kin.geo(u), sg = rv && su < rv[1] ? Math.min(back ? R.s + g.wb : R.s + g.af, hi) : R.s + g.af, [gx, gz] = at(sg), e = rv && sg + 1 > hi ? -4 : 1, [hx, hz] = at(sg + e), py = Math.atan2((hx - gx) * e, (hz - gz) * e), 
          q = !rv && !g.rs && u.kt && !u.kt.rev && Kin.wide(gx, gz, ...at(R.s + g.ar), u.kt.rx, u.kt.rz, Math.sin(u.yaw), Math.cos(u.yaw));
        Kin.track(u, q ? q[0] : gx, q ? q[1] : gz, back ? py + Math.PI : py, !!back, dt);
      }
      else if (back) { u.yaw = Math.atan2(ax - bx, az - bz); u.x = bx + Math.sin(u.yaw) * hr; u.z = bz + Math.cos(u.yaw) * hr; }
      else { u.yaw = Math.atan2(bx - ax, bz - az); u.x = ax + Math.sin(u.yaw) * hr; u.z = az + Math.cos(u.yaw) * hr; }
      u.dir = Math.sin(u.yaw) < 0 ? -1 : 1;
      u.y += ((ga + gb) / 2 - u.y) * k; u.tilt = (u.tilt || 0) + (Math.atan2(back ? gb - ga : ga - gb, h + hr) - (u.tilt || 0)) * (dt ? Math.min(1, dt * 6) : 1); u.jy = 0;
      if (u.veh.wr) Legs.roll(u, c.dist, c.v, dt); else if (u.veh.per) u.jy += Drive.stride(u, c.v, dt); else u.gait += ((Math.abs(c.v) > .5 ? 1 : 0) - u.gait) * Math.min(1, dt * 6);
      if (KICK_VEH[u.id]) { if (u.kq) u.kq = 0; else Kick.seen(u, c.v, dt); }
    }
    if (kin && c.units.length > 1) Kin.tow(c, dt);
    Kin.wheels(c, dt); c.inst.wa = c.wa || 0; if (kin) c.inst.steer = Kin.hands(c);
  },

  mat(c) {
    const y = c.y + (c.jy || 0), old = c.role === 'o' && !c.inst.legs && !c.tilt, tl = old ? -.05 - .07 * Math.min(1, c.gait) : c.tilt;
    if (c.inst.hip) Side.put(c);
    const M = c.inst.M, s = c.it.model.size, vs = c.it.model.vs || .25, cs = Math.cos(c.yaw) * vs, sn = Math.sin(c.yaw) * vs, hx = s[0] / 2, hz = s[2] / 2, tc = tl ? Math.cos(tl) : 1, ts = tl ? Math.sin(tl) : 0;
    M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = sn * ts; M[5] = vs * tc; M[6] = cs * ts; M[7] = 0; M[8] = sn * tc; M[9] = -vs * ts; M[10] = cs * tc; M[11] = 0;
    const ty = c.tp || 0;
    M[12] = c.x - (M[0] * hx + M[4] * ty + M[8] * hz); M[13] = y + vs * ty - (M[5] * ty + M[9] * hz); M[14] = c.z - (M[2] * hx + M[6] * ty + M[10] * hz); M[15] = 1;
    if (c.bank) {
      const bc = Math.cos(c.bank), bs = Math.sin(c.bank), py = c.bp || 0, px = c.bx || 0, x0 = M[0], x2 = M[2], y0 = M[4], y1 = M[5], y2 = M[6], qx = hx + px;
      const wx = M[0] * qx + M[4] * py + M[8] * hz + M[12], wy = M[5] * py + M[9] * hz + M[13], wz = M[2] * qx + M[6] * py + M[10] * hz + M[14];
      M[0] = x0 * bc + y0 * bs; M[1] = y1 * bs; M[2] = x2 * bc + y2 * bs; M[4] = y0 * bc - x0 * bs; M[5] = y1 * bc; M[6] = y2 * bc - x2 * bs;
      M[12] = wx - (M[0] * qx + M[4] * py + M[8] * hz); M[13] = wy - (M[1] * qx + M[5] * py + M[9] * hz); M[14] = wz - (M[2] * qx + M[6] * py + M[10] * hz);
    }
    return old;
  },
  sitTo(o, c, v, t0) {
    if (o.seat == null && o !== Walk.me && !o.gu || !o.inst.hip) { o.tp = 0; return; }
    const S0 = this._seatS || (this._seatS = {}); S0.hip = o.inst.hip; const S = Legs.seat(c, v.v, t0, S0); o.tp = S.up || S.lean ? o.inst.hip : 0; if (!o.tp) return;
    o.y += S.up * (o.it.model.vs || .25) * Math.cos(c.tilt || 0); o.tilt = (o.tilt || 0) + S.lean;
  },
  draw(cam, pass) {
    const _crewP = this._crewP || (this._crewP = [0, 0, 0]);
    const t0 = Anim.t, e = cam.eye; if (!pass) { Grip.reins.length = 0; Grip.fr++; }
    const one = c => {
      const r = Math.max(c.rad, c.ht, c.reach || 0) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]), y = c.y + (c.jy || 0);
      if (c === Feed.skip) return;
      const sh = Vis.see(c, d, cam, c.far || 0);
      if (!sh || !cam.boxVisible(c.x - r, y - 3, c.z - r, c.x + r, y + Math.max(c.ht, c.reach || 0) + 2, c.z + r)) return;
      const old = this.mat(c); if (!pass) this.recBody(c); if (sh < 1) Vis.put(sh, pass);
      if (c.car && c.it._lp !== null) Lamps.paint(c);
      c.inst.gait = old ? c.gait * .6 : c.gait; c.inst.roll = c.roll || 0; c.inst.crank = c.crank || 0; c.inst.tack = c.tk >= Grip.fr - 1 ? 1 : 0;
      Anim.t = (c.sc != null ? c.sc : old ? t0 * .72 : t0) + c.ph; drawInst(c.inst, pass); if (sh < 1) Vis.put(1);
    };
    if (!pass) {
      for (const c of this.ppl) one(c);
      for (const c of Life.dogs) one(c);
      for (const c of Life.bags) one(c);
      for (const c of Folk.list) if (!c.gu) one(c); else { const l0 = c.tilt; this.sitTo(c, c.gu, c.gu, t0); Grip.hold(c.inst, c.gu, c.gn, t0, 1, null); one(c); c.tilt = l0; c.tp = 0; }
      for (const c of Sport.units) one(c);
      for (const c of Ball.units) one(c);
      for (const c of Fire.units) one(c);
      for (const c of Law.units) one(c);
      for (const c of Fix.units) one(c);
      for (const c of Fest.units) one(c);
      for (const c of Pen.units) if (!c.hide) one(c);
      for (const c of Ferry.walk) one(c);
      for (const c of Ppl.show) if (c.on !== 0 && !c.fheld) one(c);
      Train.each(one); Bascule.each(one);
      for (const c of Mind.props) if (c.on !== 0 && !c.fheld) one(c);
    }
    const aboard = (v, c) => {
      if (pass || v.empty || !c.crew || !c.crew.length) return;
      const lim = c.veh.ride ? Vis.far(Math.max(c.len || 4, c.wid || 4, c.ht || 4)) : Vis.far(4);
      if (Math.hypot(c.x - e[0], c.z - e[2]) >= lim + (Veh.ship(v) ? c.len / 2 : 0)) return;
      for (const o of c.crew) {
        if (c.veh.ride) o.far = lim;
        if (o.l0 != null) { o.inst.legs = o.l0; o.inst.arms = o.a0; o.l0 = null; }
        if (Veh.plane(v)) { Plane.seatOf(c, o); if (o.inst.hip) Grip.hold(o.inst, c, o.seat, t0, 1, o); one(o); continue; }
        const L = o.sl, lk = L ? L[3] * L[3] * (3 - 2 * L[3]) : 0, sx = o.sx + (L ? L[0] * lk : 0), sz = o.sz + (L ? L[2] * lk : 0);
        const q = Drive.body(c, sz, sx, o.sy + (L ? L[1] * lk : 0), _crewP);
        o.x = q[0]; o.y = q[1]; o.z = q[2]; o.yaw = c.yaw + (o.ry || 0) + Kick.face(c, o);
        const tt = o.tilt; o.tilt = (c.tilt || 0) + (tt || 0); this.sitTo(o, c, v, t0);
        if (!c.veh.sway) { o.bank = c.bank || 0; o.bp = 0; o.bx = 0; }
        if (o.inst.hip) Grip.hold(o.inst, c, o.seat, t0, 1, o);
        one(o); o.tilt = tt; o.tp = 0; if (!c.veh.lean) o.bank = 0;
      }
    };
    if (!pass) for (const c of Fix.props) one(c);
    const meIn = (c, v) => {
      const o = Walk.me, s = Drive.sit, q = Drive.seatP(c, Walk.seat), P = Walk.p, T = Drive.tr, st = c.veh.st;
      o.x = P.x; o.z = P.z; o.y = st != null && s > .75 ? c.y + (c.jy || 0) + st / 4 : P.y + s * (EYE - (o.inst.hip + 18) / 4);
      o.inst.legs = s > .75 && st == null ? 1 : 0; o.gait = s > .75 || !T ? 0 : 1;
      o.yaw = s > .75 || !T ? c.yaw + Kick.face(c, o) : T.k === 'in' ? Math.atan2(q[0] - T.at[0], q[2] - T.at[2]) : Math.atan2(T.at[0] - q[0], T.at[2] - q[2]);
      o.bank = (v.bank || 0) * s;
      o.bp = c.veh.lean ? (c.y - o.y) * 4 : c.veh.sway ? (c.y + (c.jy || 0) + (c.bp || 0) / 4 - o.y) * 4 : o.inst.hip + 18;
      const tt = o.tilt; o.tilt = (c.tilt || 0) * s; if (s > .75) this.sitTo(o, c, v, t0); else o.tp = 0;
      const gk = clamp((s - .75) / .25, 0, 1); Grip.hold(o.inst, c, Walk.seat, t0, gk * gk * (3 - 2 * gk), o); one(o); o.bank = 0; o.tilt = tt; o.tp = 0;
    }, meOn = !pass && Walk.ride && Walk.me && Walk.tpOn && Walk.tpOn();
    if (!pass && Net.role) for (const c of Net.bodies()) {
      const x0 = c.x, y0 = c.y, z0 = c.z, l0 = c.tilt; if (c.gu) this.sitTo(c, c.gu, c.gu.car || c.gu, t0);
      if (c.inst.hip) Grip.hold(c.inst, c.gu, c.gn, t0, c.gu ? 1 : 0, c);
      // (the pose of a drawing is not where the body is: a rider slid forward to the reins stays on its seat, Grip.hold)
      one(c); c.x = x0; c.y = y0; c.z = z0; c.tilt = l0; c.tp = 0; aboard(c.car || c, c); if (meOn && Walk.ride === c) meIn(c, c.car || c);
    }
    { const me = Walk.me; if (!pass && me && !Walk.ride && (Walk.body || cam === Feed.cam || cam.sh)) { const h = Fp.held(me); if (cam.sh && !Walk.body) { me._vs = 1; if (h) h._vs = 1; } one(me); if (h) one(h); } }
    { const L = this.lights(); if (L) for (const l of L) { const u = l.st[this.sigState(l.g)]; u.whole = 1; one(u); } }
    if (Law.H) one(Law.H); for (const h of Law.air) one(h);
    for (const c of Art.units.values()) if (!Art.view || Art.view.u !== c) one(c);
    for (const v of this.cars) for (const c of v.units) {
      one(c); aboard(v, c);
      if (!pass && c === v && v.busIO && v.busIO.length) for (const q of v.busIO) if (q.delay <= 0) one(q.o);
      if (!pass && v.empty && c === v && v.route && (v.route.trip || v.route.visit) && v.route.at && Math.hypot(c.x - e[0], c.z - e[2]) < 170) this.afoot(v, c, one);
      if (meOn && Walk.ride === c) meIn(c, v);
    }
    Anim.t = t0;
    for (const i of Life.props) { const sh = Vis.see(i, Math.hypot(i.x - e[0], i.z - e[2]), cam); if (!sh) continue; if (sh < 1) Vis.put(sh, pass); drawInst(i, pass); if (sh < 1) Vis.put(1); }
    for (const i of Folk.gl || []) drawInst(i, pass);
  },
  ghost(c) { const t0 = Anim.t; Anim.t = t0 + (c.ph || 0); drawInst(c.inst, 0); Anim.t = t0; },
  drawLines(cam) {
    let on = false; const e = cam.eye;
    const ensureVao = () => {
      if (!this.lvao) {
        this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
    };
    Leash.draw(cam);
    for (const q of Mind.strings) {
      if (Math.hypot(q[0] - e[0], q[2] - e[2]) > 140) continue;
      ensureVao();
      gl.uniform4f(PFLAT.u.uColor, .95, .95, .92, 1);
      const mx = (q[0] + q[3]) / 2, my = (q[1] + q[4]) / 2 - Math.hypot(q[3] - q[0], q[5] - q[2]) * .08, mz = (q[2] + q[5]) / 2;
      gl.uniform3f(PFLAT.u.uOff, q[0], q[1], q[2]); gl.uniform3f(PFLAT.u.uSize, mx - q[0], my - q[1], mz - q[2]); gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform3f(PFLAT.u.uOff, mx, my, mz); gl.uniform3f(PFLAT.u.uSize, q[3] - mx, q[4] - my, q[5] - mz); gl.drawArrays(gl.LINES, 0, 2);
    }
    if (Grip.reins.length) Grip.lines((ax, ay, az, bx, by, bz) => {
      if (Math.hypot(ax - e[0], az - e[2]) > 90) return;
      ensureVao();
      gl.uniform4f(PFLAT.u.uColor, .23, .14, .08, 1); gl.uniform3f(PFLAT.u.uOff, ax, ay, az); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2);
    });
    Hitch.lines((ax, ay, az, bx, by, bz) => {
      if (Math.hypot(ax - e[0], az - e[2]) > 160) return;
      ensureVao();
      gl.uniform4f(PFLAT.u.uColor, .12, .12, .14, 1);
      for (const o of [[0, 0, 0], [.05, 0, 0], [0, .05, 0], [0, 0, .05]]) { gl.uniform3f(PFLAT.u.uOff, ax + o[0], ay + o[1], az + o[2]); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2); }
    });
    Arm.lines((ax, ay, az, bx, by, bz, hose) => {
      ensureVao();
      if (hose) {
        gl.uniform4f(PFLAT.u.uColor, .72, .1, .08, 1);
        for (const o of [[0, 0, 0], [.06, 0, 0], [0, .06, 0], [0, 0, .06], [.06, .06, .06]]) { gl.uniform3f(PFLAT.u.uOff, ax + o[0], ay + o[1], az + o[2]); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2); }
        return;
      }
      gl.uniform4f(PFLAT.u.uColor, .3, .31, .33, 1); gl.uniform3f(PFLAT.u.uOff, ax, ay, az); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2);
    });
    if (on) { gl.depthMask(false); gl.useProgram(PM.p); }
    Law.lines(cam);
  },
  pick(o, d, maxT, far) {
    let best = null, bt = maxT;
    const props = far ? [] : [].concat(
      typeof Fix !== 'undefined' && Fix.props || [],
      typeof Sport !== 'undefined' && Sport.units || [],
      typeof Mind !== 'undefined' && Mind.props ? Mind.props.filter(p => p && p.on !== 0 && !p.fheld) : [],
      typeof Ppl !== 'undefined' && Ppl.show ? Ppl.show.filter(p => p && p.on !== 0 && !p.fheld) : []
    );
    const list = far ? [].concat(...this.cars.filter(c => c.mode === 'lane' || c.mode === 'route').map(c => c.units))
      : this.ppl.concat(Life.dogs, Folk.list, Fest.units, props, Pen.units.filter(c => !c.hide), ...this.cars.map(c => c.units));
    for (const c of list) {
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { npc: best, t: bt } : null;
  },
  tap(c) {
    if (c.fest) return Fest.tap(c);
    if (c.pen) return Pen.tap(c);
    if (c.mode === 'ferry' || Veh.body(c) === 'hull' && !Veh.ship(c) && (!c.car || c.car.mode !== 'cop')) return Ferry.tap(c);
    if (c.car && c.car.mode === 'sea') return Ships.tap(c.car);
    if (c.car && c.car.mode === 'rail') return Train.tap(c);
    if (c.car && c.car.mode === 'coast') return Coaster.tap(c.car);
    if (c.car && c.car.res) return Folk.tapCar(c.car);
    if (c.car && c.car.empty) {
      const q = this.why(c.car);
      return toast(q === 0 ? tr('🛒 Хозяева ушли в магазин', '🛒 The owners went shopping') : q === 1 ? tr('💼 Хозяева на работе', '💼 The owners are at work') : tr('🌳 Хозяева гуляют в парке', '🌳 The owners are out for a walk in the park'), 1800);
    }
    if (Veh.dragon(c)) { Sfx.animal('dragon', c); return toast(tr('🐉 Р-р-рау! Садись верхом, полетаем 🔥', '🐉 Rooaar! Climb on, let us fly 🔥'), 1800); }
    if (c.car && (c.car.mode === 'lane' || c.car.mode === 'route') && !(c.car.hail > 0) && !c.car.call) {
      const k = c.car; k.hail = 12; k.hailT = 0; Net.touch(k);
      if (Veh.drawn(k)) { Sfx.play('ui', k); Sfx.animal('horse', k); } else Horn.toot(k);
      const msg = Veh.bus(k) ? tr(' Водитель: «Останавливаюсь, заходите!»', ' Driver: “Pulling up, hop in!”')
        : Veh.drawn(k) ? tr(' «Тпру! Подходите, подвезу»', ' “Whoa! Come over, I will give you a lift”')
        : Veh.pedal(k) ? tr(' «Торможу! Хотите прокатиться?»', ' “Stopping! Fancy a ride?”')
        : tr(' Водитель: «Останавливаюсь! Садитесь рядом или за руль»', ' Driver: “Pulling up! Sit next to me or take the wheel”');
      return toast((TOWN_EMO[k.id] || '🚗') + msg, 2600);
    }
    if (c.dir) {
      if (Veh.has(c, 'steed')) { Sfx.animal('horse', c); toast(tr('🐎 Иго-го!', '🐎 Neigh!'), 1400); }
      else if (Veh.pedal(c)) { Sfx.play('bell', c); toast(tr('🚲 Дзынь-дзынь!', '🚲 Ring ring!'), 1400); }
      else { Horn.toot(c.car || c, 2, c); Evt.emit({ k: 'noise', x: c.x, z: c.z }); toast((TOWN_EMO[c.car.id] || '🚗') + tr(' Бип-бип!', ' Beep beep!'), 1400); }
      return;
    }
    if (c.folk) return Folk.tap(c);
    Life.tap(c);
  },
});

Ent.reg('cars', {
  v: 1, q: { x: 8, y: 8, z: 8, yaw: 40, v: 4 },
  save() {
    const out = (Town.pend || []).slice(), idx = new Map();
    for (const c of Town.cars) {
      if (Veh.has(c, 'apart') || (Net.pk && Walk.ride && Walk.ride.car === c)) continue;
      out.push(Town.row(c)); idx.set(c, out.length);
      for (const u of c.units) if (u !== c && u.hk && u.hk.k && (u.seed != null || u.own)) out.push(Hitch.row(u, idx.get(c)));
    }
    Hitch.mark(out, idx);
    return out;
  },
  load(rows) { Town.pend = rows.length ? rows : null; },
});
