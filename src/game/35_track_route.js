// ---------- the measures of a railway's route ----------
// What every hand that draws the route of a railway is held to (Rail.plan and Rail.bend of 35_track.js, the ways round airports and
// settlements, the yards and platforms of 35_track_net.js), in one place:
//  - the radius: Rail.rmin (the tightest radius of the parabola the rounding lays at a corner, from its two legs and its turn),
//    Rail.rcorner (the same at a corner of a polygon), Rail.tight (what a corner under RL_RMIN costs), Rail.ease (the corners still
//    too tight drawn the way an alignment is drawn), Rail.kept (what a piece drawn anew must keep of the piece it replaces);
//  - the side of a road: Rail.roadsBy and Rail.beside (a piece of a track that runs along a road in its bed has a price).
// The constants stand with the other constants of the railways (35_track.js); the rules in docs/ARCHITECTURE.md, "Railways".
Object.assign(Rail, {
  // the control points roads leave on the line of track r (line(E): the line its stations, settlements and the other tracks have settled,
  // with the holds E more; F: the holds the other tracks left). A road that cannot move is known before any crossing is decided: what it
  // can be at is its band (Xing.band: its towns, its junctions with other roads; a road held at a town's level has that level alone), and
  // a crossing is level (a small road, a single line, dry land, no platform: Rail.level; the road takes the last cell or two), the track
  // a storey over the lowest the road can be, or a storey under the highest. Where the line is at none of these the track takes one of
  // them, within the room its own holds leave (Rail.room): the line itself moves, before any road is asked, so every crossing close
  // by is decided from the line as it will be. Decided one by one (Rail.junc), such a crossing had no answer: a track on a bank 7.5
  // cells over a dirt road held by its junction two points off, no slack to come down (a bridge over the next road 11 points on held
  // it), and the road was "decided" a storey over the track where it never went: the bank of the track lay across it (seed 8 at -1744,-2368).
  // The points of one track are chosen together (Rail.pick): each alone took the height nearest to the line, a storey over one main road
  // and 50 points on a storey under the next, 41.7 cells apart with 33 of grade between them (a trunk line, seed 99 piece -1,2). A line
  // that settles its heights against fixed points with a clearance and a greatest grade is how an alignment is drawn (the bounded heights
  // of the points of a profile, Ghoreishi, Shafahi and Hashemian, Urban Rail Transit 5, 2019; the choice along the line by dynamic
  // programming, as Viterbi's). A point moved shifts the line at its neighbours: the roads that fitted the line before are asked again
  // on the new one, and join the choice
  ctl(T, N, r, line, F) {
    const X = Xing, P = [], q0 = T.q, w0 = WL, base = line(), at = (hy, i) => { const a = Math.floor(i), f = i - a; return hy[this.wrap(r, a)] * (1 - f) + hy[this.wrap(r, a + 1)] * f; }; T.q = 0;
    for (const o of Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) if (!o.rail) for (const c of Xplan.xs(T, N, r, o)) {
      const ir = c.A === r ? c.iA : c.iB, io = c.A === r ? c.iB : c.iA, ta = X.tan(o, io), tb = X.tan(r, ir), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), w = RD_CLS[o.ring ? 3 : o.cls].w, p = X.pin(o, io), y = at(base, ir);
      const B = p != null ? { lo: p, hi: p } : X.band(T, o, io, (w + RL_W + 12) / Math.max(.42, sn) / RD_STEP, 1); if (!B) continue;
      const wet = T.nat(c.x, c.z) < WL - 1, low = wet ? WL + 7 : WL + 3, [l, h] = this.room(T, r, ir, 2), C = [];
      const L = !this.level(X, T, r, ir, o, io) ? null : p != null ? B : X.band(T, o, io, (RD_CLS[7].w + w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 6) / Math.max(.42, sn) / RD_STEP, 1) || B, e = p != null ? 2 : 1.75;
      const bl = B.hi >= low ? Math.max(B.lo, low) : B.lo, up = this.gap(T, this.rise(T, r, ir, w, sn, 1)), ok = t => L && Math.abs(clamp(t, L.lo, L.hi) - t) <= e || t >= bl + XG_CLR - .05 || t <= B.hi - up + .05;   // (no road under a track below the water's edge, as Rail.junc has it)
      if (L) C.push(clamp(y, L.lo, L.hi)); C.push(Math.max(y, bl + XG_CLR)); if (B.hi - up >= low) C.push(Math.min(y, B.hi - up));
      P.push({ c: ir, y, ok, C: C.filter(t => t >= l - .05 && t <= h + .05), on: 0 });
    }
    let E = [];
    for (let it = 0, hy = base; it < 4 && P.length; it++) {
      let ch = 0; for (const p of P) if (!p.on && p.C.length && !p.ok(at(hy, p.c))) p.on = ch = 1; if (!ch) break;
      E = this.pick(r, P.filter(p => p.on), F); hy = line(E);
    }
    T.q = q0; WL = w0; return E;
  },
  // the heights of the control points P of track r ({ c, y: the line there, C: the heights the point may take }), chosen together: every
  // point takes one of its heights or none (the line stays free there and its crossing is as it was: dear, but never a step), two points
  // next to each other along the track lie within the grade of each other, the holds F of the line ({ c, y }) are points that have one
  // height and are always taken, and the line moves as little as it can in all. The holds { c, y, k } of the points that took a height
  pick(r, P, F) {
    const s = RD_CLS[7].sl * RD_STEP, M = P.map(p => ({ c: p.c, C: p.C.map(t => ({ t, w: Math.abs(t - p.y) })), p })).concat(F.map(h => ({ c: h.c, C: [{ t: h.y, w: 0 }], fx: 1 }))).sort((a, b) => a.c - b.c);
    if (!r.ln && M.length > 1) { let g = -1, k = 0; for (let i = 0; i < M.length; i++) { const d = i ? M[i].c - M[i - 1].c : M[0].c + r.n - 1 - M[M.length - 1].c; if (d > g) { g = d; k = i; } } M.push(...M.splice(0, k)); }   // (a loop is cut where its points lie farthest apart)
    const NONE = 1e3, skip = m => m.fx ? 1e12 : NONE, far = (a, ta, b, tb) => { const x = Math.abs(ta - tb) - Math.max(0, this.dI(r, a.c, b.c) - 4) * s - .05; return x > 0 ? 1e6 + x * 1e3 : 0; };
    let pre = 0, best = 1e18, end = null;
    for (let j = 0; j < M.length; j++) {
      const m = M[j]; for (const o of m.C) { o.v = pre + o.w; o.from = null; }
      for (let i = j - 1, sk = 0; i >= 0; sk += skip(M[i]), i--) for (const q of M[i].C) for (const o of m.C) { const v = q.v + sk + far(M[i], q.t, m, o.t) + o.w; if (v < o.v) { o.v = v; o.from = q; } }
      pre += skip(m); for (const o of m.C) o.m = m;
    }
    for (let j = M.length - 1, sk = 0; j >= 0; sk += skip(M[j]), j--) for (const o of M[j].C) if (o.v + sk < best) { best = o.v + sk; end = o; }
    const out = []; for (let o = pre < best ? null : end; o; o = o.from) if (!o.m.fx) out.push({ c: o.m.c, y: o.t, k: o.w < .05 ? 0 : 2, kb: 0, j: { up: -1 }, ct: 1 });
    return out;
  },
  // the town a loop leaves out: of two holds of its laid line next to each other that lie nearer than the grade needs for the difference
  // of their levels (as Rail.unmet measures it), the pair that lacks most; of the towns with a station there (a platform, or the skirt of
  // a town the loop calls at) the smaller. Rail.unmet names a settlement the line can go round and has none to name here; the forecast
  // (Rail.reachW) saw the line before it was laid, and the laid line came to the skirt of the next town 40 points before its platform:
  // a platform at 75 and a skirt at 131 with 62 points of grade between them, a step of 13.8 cells (seed 20 at -1358,1645). Null: all met
  lack(T, r) {
    const H = this.passes(T, r).sort((a, b) => a.c - b.c), s = RD_CLS[7].sl * RD_STEP, m = r.n - 1, town = h => h.q ? h.q.s : h.o && r.st.some(q => q.s === h.o) ? h.o : null; let best = null, lack = 0;
    for (let i = 0; i < H.length; i++) {
      const a = H[i], b = H[(i + 1) % H.length]; if (i + 1 === H.length && (r.ln || H.length < 2)) break;
      const gap = b.c - b.k - a.c - a.k + (i + 1 === H.length ? m : 0), d = Math.abs(a.y - b.y) - Math.max(0, gap) * s; if (d <= SP_TOL || d <= lack) continue;
      const C = [town(a), town(b)].filter(Boolean).sort((u, v) => u.R - v.R || u.gx - v.gx || u.gz - v.gz); if (C.length) { lack = d; best = C[0]; }
    }
    return best;
  },
  // the roads round a box, for Rail.beside: their pieces by the squares (RL_SIDE_G) each may be met from, [ax, az, bx, bz, reach]
  roadsBy(T, N, x0, z0, x1, z1) {
    const I = new Map(), G = RL_SIDE_G;
    for (const o of Roads.cand(T, N, x0, z0, x1, z1, [])) {
      if (o.rail || o.cls === 7 || o.cls === 5) continue; const lim = (o.w + RL_W) / 2 + 8;
      for (let k = 0; k + 1 < o.n; k++) {
        const ax = o.px[k], az = o.pz[k], bx = o.px[k + 1], bz = o.pz[k + 1], e = [ax, az, bx, bz, lim];
        for (let gz = Math.floor((Math.min(az, bz) - lim) / G); gz <= Math.floor((Math.max(az, bz) + lim) / G); gz++) for (let gx = Math.floor((Math.min(ax, bx) - lim) / G); gx <= Math.floor((Math.max(ax, bx) + lim) / G); gx++) { const key = gx * 65536 + gz, L = I.get(key); if (L) L.push(e); else I.set(key, [e]); }
      }
    }
    return I;
  },
  // what the piece p → q costs for running along the roads I (Rail.roadsBy): RL_SIDE for every cell of it inside the beds of a road and
  // within RL_SIDE_A of the road's direction. A piece that crosses a road at a greater angle costs nothing.
  beside(I, px, pz, qx, qz) {
    const L = Math.hypot(qx - px, qz - pz); if (L < 1) return 0; const n = Math.ceil(L / 32), tx = (qx - px) / L, tz = (qz - pz) / L, G = RL_SIDE_G; let hit = 0;
    for (let i = 0; i <= n; i++) {
      const x = px + (qx - px) * i / n, z = pz + (qz - pz) * i / n, S = I.get(Math.floor(x / G) * 65536 + Math.floor(z / G)); if (!S) continue;
      for (const e of S) { const dx = e[2] - e[0], dz = e[3] - e[1], l2 = dx * dx + dz * dz || 1; if (Math.abs(tx * dx + tz * dz) < RL_SIDE_A * Math.sqrt(l2)) continue; const t = clamp(((x - e[0]) * dx + (z - e[1]) * dz) / l2, 0, 1); if (Math.hypot(e[0] + dx * t - x, e[1] + dz * t - z) < e[4]) { hit++; break; } }
    }
    return hit / (n + 1) * L * RL_SIDE;
  },
  // A track crosses a road at RL_XA or wider. A piece of the polygon V ([x, z, ...]) that crosses a piece of a road
  // (I: Rail.roadsBy) at a sharper angle turns aside before the crossing, crosses at RL_XT and turns back: two points, RL_XL to either
  // side of the crossing at most, a corner's room (RL_RMIN) from the ends. Where the crossing lies by a corner of the polygon the corner goes
  // and the two points stand between its neighbours: rounded, such a corner lay along the road. A crossing at 13° lies in the bed of the
  // road for a hundred cells, and a road that must go over it needs its flat piece all that way: it came into its town 9.6 cells over the
  // gate (seed 226864369 town + sea at -641,-3710). The way is drawn anew only where that leaves fewer sharp crossings, no corner under
  // RL_RMIN, and what the way went round gone round (keep: Rail.kept); the straight of a platform or a yard (both ends in fix) stays
  // move (worlds since RL_FIT_GW): where that fails the corner before the crossing, or the one after it, goes with it: it stands on the line of
  // the new crossing, as far off as it stood. A tight corner cannot take the turn aside as well, moved it is wider than it was
  // (seed 20261202 town at 3784,6320: a way round a village came back over its road at 23°)
  square(V, I, fix, keep, move) {
    const G = RL_SIDE_G, m = V.length, fx = j => !!fix && fix.has(V[j] + ',' + V[j + 1]), out = [V[0], V[1]];
    // the sharp crossings of the piece a → b: [where along it, the cosine of the angle, the direction of the road there (x, z)]
    const sharp = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az), R = []; if (L < 1) return R; const tx = (bx - ax) / L, tz = (bz - az) / L, S = new Set();
      for (let k = 0, n = Math.ceil(L / 32); k <= n; k++) { const E = I.get(Math.floor((ax + (bx - ax) * k / n) / G) * 65536 + Math.floor((az + (bz - az) * k / n) / G)); if (E) for (const e of E) S.add(e); }
      for (const e of S) {
        const dx = e[2] - e[0], dz = e[3] - e[1], den = tx * dz - tz * dx, l = Math.hypot(dx, dz); if (l < 1e-6 || Math.abs(den) < 1e-9) continue;
        const s = ((e[0] - ax) * dz - (e[1] - az) * dx) / den, u = ((e[0] - ax) * tz - (e[1] - az) * tx) / den; if (s < 0 || s > L || u < 0 || u > 1) continue;
        const c = Math.abs(tx * dx + tz * dz) / l; if (c > RL_XA) R.push([s, c, dx / l, dz / l]);
      }
      return R;
    };
    const count = q => { let k = 0; for (let j = 0; j + 3 < q.length; j += 2) k += sharp(q[j], q[j + 1], q[j + 2], q[j + 3]).length; return k; };
    const rc = (a, b, c) => this.rcorner(a[0], a[1], b[0], b[1], c[0], c[1]);
    const fit = (w, o, old, bef, aft, r1 = RL_RMIN, r2 = RL_RMIN) => { const p = [w[0], w[1]], p1 = [w[2], w[3]], p2 = [w[4], w[5]], q = [w[6], w[7]];
      return count(w) < Math.max(1, count(o)) && rc(p, p1, p2) >= r1 && rc(p1, p2, q) >= r2 && (!bef || rc(bef, p, p1) >= Math.min(RL_RMIN, rc(bef, p, old[1]))) && (!aft || rc(p2, q, aft) >= Math.min(RL_RMIN, rc(old[old.length - 2], q, aft))) && (!keep || keep(o, w)); };
    for (let i = 0; i + 3 < m; i += 2) {
      const A = [V[i], V[i + 1]], B = [V[i + 2], V[i + 3]], L = Math.hypot(B[0] - A[0], B[1] - A[1]), R = fx(i) && fx(i + 2) || L < 1 ? [] : sharp(A[0], A[1], B[0], B[1]); let done = false;
      const n = out.length, P0 = n >= 4 ? [out[n - 4], out[n - 3]] : null, P00 = n >= 6 ? [out[n - 6], out[n - 5]] : null, D = i + 5 < m ? [V[i + 4], V[i + 5]] : null, D2 = i + 7 < m ? [V[i + 6], V[i + 7]] : null;
      // the spans the two points may stand in: [from, to, the old way between them, the point before, the point after, drops a, drops b]
      let X = null, ex = 0, ez = 0; const spans = [];
      if (R.length) {
        R.sort((p, q) => q[1] - p[1]); const s = R[0][0]; ex = R[0][2]; ez = R[0][3]; X = [A[0] + (B[0] - A[0]) * s / L, A[1] + (B[1] - A[1]) * s / L];
        spans.push([A, B, [A, B], P0, D, 0, 0]); if (L - s < RL_XL + RL_RMIN && D && !fx(i + 2)) spans.push([A, D, [A, B, D], P0, D2, 0, 1]); if (s < RL_XL + RL_RMIN && P0 && !fx(i)) spans.push([P0, B, [P0, A, B], P00, D, 1, 0]);
      } else if (D && !fx(i + 2) && L >= 1) {
        // (no piece of the polygon does, but the rounded corner at b may: the parabola from the middle of a → b to the middle of b → d, in eight pieces.
        // A piece that ran beside a road and a next one that crossed it at 35° made a crossing at 13° between them, seed 4 at 1881,-2259)
        const q = t => [(1 - t) * (1 - t) * (A[0] + B[0]) / 2 + 2 * t * (1 - t) * B[0] + t * t * (B[0] + D[0]) / 2, (1 - t) * (1 - t) * (A[1] + B[1]) / 2 + 2 * t * (1 - t) * B[1] + t * t * (B[1] + D[1]) / 2];
        for (let k = 0; k < 8 && !X; k++) { const u = q(k / 8), v = q((k + 1) / 8), r = sharp(u[0], u[1], v[0], v[1])[0], l = Math.hypot(v[0] - u[0], v[1] - u[1]); if (r) { X = [u[0] + (v[0] - u[0]) * r[0] / l, u[1] + (v[1] - u[1]) * r[0] / l]; ex = r[2]; ez = r[3]; } }
        if (X) spans.push([A, D, [A, B, D], P0, D2, 0, 1]);
      }
      if (X) {
        // (the longest crossing piece and the widest angle that fit: a shorter one leaves the corners at the ends their legs)
        find: for (const [p, q, old, bef, aft, back, fwd] of spans) {
          const Ls = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Ls < 1) continue; const tx = (q[0] - p[0]) / Ls, tz = (q[1] - p[1]) / Ls, sx = (X[0] - p[0]) * tx + (X[1] - p[1]) * tz;
          const c = tx * ex + tz * ez, sg = Math.sign(tx * ez - tz * ex) * Math.sign(c), ang = Math.acos(Math.min(1, Math.abs(c))), o = old.flat();
          for (const xt of [RL_XT, RL_XT * .85]) for (const al of [RL_XL, RL_XL * .7, RL_XL * .5, RL_XL * .35]) {
            const d = -sg * Math.max(0, xt - ang), ux = tx * Math.cos(d) - tz * Math.sin(d), uz = tx * Math.sin(d) + tz * Math.cos(d), a = Math.min(al, (Math.min(sx, Ls - sx) - RL_RMIN) / Math.cos(d)); if (a < RL_XL * .35) continue;
            const p1 = [X[0] - ux * a, X[1] - uz * a], p2 = [X[0] + ux * a, X[1] + uz * a], nw = [p[0], p[1], p1[0], p1[1], p2[0], p2[1], q[0], q[1]];
            if (!fit(nw, o, old, bef, aft)) continue; if (back) out.length -= 2; out.push(p1[0], p1[1], p2[0], p2[1], q[0], q[1]); if (fwd) i += 2; done = true; break find;
          }
        }
      }
      if (!done && move && R.length) {
        const s = R[0][0], tx = (B[0] - A[0]) / L, tz = (B[1] - A[1]) / L, c = tx * ex + tz * ez, sg = Math.sign(tx * ez - tz * ex) * Math.sign(c), ang = Math.acos(Math.min(1, Math.abs(c)));
        turn: for (const xt of [RL_XT, RL_XT * .85]) for (const al of [RL_XL, RL_XL * .7, RL_XL * .5, RL_XL * .35]) for (const back of [1, 0]) {
          const p = back ? P0 : A, q = back ? B : D; if (!p || !q || fx(back ? i : i + 2)) continue; const d = -sg * Math.max(0, xt - ang), ux = tx * Math.cos(d) - tz * Math.sin(d), uz = tx * Math.sin(d) + tz * Math.cos(d);
          const a = Math.min(al, ((back ? L - s : s) - RL_RMIN) / Math.cos(d)); if (a < RL_XL * .35) continue;
          const a1 = back ? s : a, a2 = back ? a : L - s, old = back ? [P0, A, B] : [A, B, D], nw = [p[0], p[1], X[0] - ux * a1, X[1] - uz * a1, X[0] + ux * a2, X[1] + uz * a2, q[0], q[1]];
          const r = Math.min(RL_RMIN, rc(...old));   // (the moved corner no tighter than it was)
          if (!fit(nw, old.flat(), old, back ? P00 : P0, back ? D : D2, back ? r : RL_RMIN, back ? RL_RMIN : r)) continue; if (back) out.length -= 2; out.push(...nw.slice(2)); if (!back) i += 2; done = true; break turn;
        }
      }
      if (!done) out.push(B[0], B[1]);
    }
    return out;
  },
  // The tightest radius of the rounded line at a corner of its polygon. The rounding (Chaikin: a quadratic B-spline) lays a parabola from
  // the middle of one edge to the middle of the next: legs d1 and d2 (the half edges), turning by th. Its speed vector runs straight from
  // 2u to 2v (u, v: the legs as vectors), the turning is the same all along (4 u × v), so the tightest place is where the speed is
  // least: at the foot of the origin on that segment, or at the end of the shorter leg (2 d1² / (d2 sin th): a short edge beside a long
  // one is a tight bend whatever the turn).
  rmin(d1, d2, th) {
    const C = d1 * d2 * Math.abs(Math.sin(th)); if (C < 1e-6) return 1e9;
    const ex = d1 - d2 * Math.cos(th), ez = d2 * Math.sin(th), e2 = ex * ex + ez * ez, t = d1 * ex / e2, m = t > 0 && t < 1 ? 2 * C / Math.sqrt(e2) : 2 * Math.min(d1, d2);
    return m * m * m / (4 * C);
  },
  // the tightest radius at corner b of a polygon between a and c
  rcorner(ax, az, bx, bz, cx, cz) {
    const ux = bx - ax, uz = bz - az, vx = cx - bx, vz = cz - bz, d1 = Math.hypot(ux, uz) / 2, d2 = Math.hypot(vx, vz) / 2; if (d1 < 1e-6 || d2 < 1e-6) return 1e9;
    return this.rmin(d1, d2, Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
  },
  // whether a piece of a way drawn anew keeps what the old piece kept: inside the disc of none of D ([{ x, z, R }]: the places the way goes round) does
  // it come nearer to the middle than the old piece did, and it enters no box of D ([{ b: [x0, z0, x1, z1] }]) the old piece kept out of. old, nw: [x, z, ...]
  kept(D, old, nw) {
    const near = (V, d) => { let m = 1e9; for (let i = 0; i + 3 < V.length; i += 2) { const ax = V[i], az = V[i + 1], dx = V[i + 2] - ax, dz = V[i + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? clamp(((d.x - ax) * dx + (d.z - az) * dz) / l2, 0, 1) : 0; m = Math.min(m, Math.hypot(ax + dx * t - d.x, az + dz * t - d.z)); } return m; };
    const hit = (V, b) => { for (let i = 0; i + 3 < V.length; i += 2) if (Roads.hits(V[i], V[i + 1], V[i + 2], V[i + 3], b)) return true; return false; };
    for (const d of D) { if (d.b) { if (hit(nw, d.b) && !hit(old, d.b)) return false; continue; } const n = near(nw, d); if (n < d.R && n < near(old, d) - 1e-6) return false; }
    return true;
  },
  // the way V ([x, z, ...]) round the airfields in its path (Air.dodge), as far out as a railway goes (RL_AIR), and no point of it laid twice:
  // the way round ends on the point it leaves by, and a corner with a leg of no length cannot be eased (a bend of radius 21 at the
  // corner of an airfield, seed 12 at 3917,4218). Nor two points of the way round nearer than a point of a way apart: a line that nicks the border
  // (in and out again 7 cells on) got a bend of radius 21 there, seed 3418645655 at 7531,-4084. A point of the way itself always stays. far: see Air.dodge
  around(T, V, far) {
    const K = new Set(), key = (V, i) => V[i] + ',' + V[i + 1], o = []; for (let i = 0; i < V.length; i += 2) K.add(key(V, i)); const U = Air.dodge(T, V, null, far == null ? RL_AIR : far);
    for (let i = 0; i < U.length; i += 2) { const n = o.length, mine = K.has(key(U, i)), d = n ? Math.hypot(U[i] - o[n - 2], U[i + 1] - o[n - 1]) : 1e9; if (d < 1 || d < RD_STEP && !(mine && K.has(key(o, n - 2)))) { if (mine && d >= 1) { o[n - 2] = U[i]; o[n - 1] = U[i + 1]; } continue; } o.push(U[i], U[i + 1]); }
    return o;
  },
  // the airfields by a piece of a way V ([x, z, ...]) for Rail.kept: the rectangles a way goes round (Air.dodge). The way round an airfield
  // was drawn anew by Rail.ease as any corner is, straight through the corner of the field it had gone round: a double line on the pad of an
  // airfield, no surface of its own for 238 cells (seed 12 at 3243,3840). The boxes lie two points of the way inside the border the way goes
  // round by, so that a corner of the way round can still be eased
  airs(T, V) {
    const D = [], m = 78 + RL_AIR - 2 * RD_STEP - AIR_SK; if (!Air.ok(T)) return D; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < V.length; i += 2) { x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); z0 = Math.min(z0, V[i + 1]); z1 = Math.max(z1, V[i + 1]); }
    for (let rz = Math.floor((z0 - 600) / AIR_G); rz <= Math.floor((z1 + 600) / AIR_G); rz++) for (let rx = Math.floor((x0 - 600) / AIR_G); rx <= Math.floor((x1 + 600) / AIR_G); rx++) { const A = Air.site(T, rx, rz); if (A) for (const k of [m, m - RL_AIR]) D.push({ b: [A.x0 - k, A.z0 - k, A.x1 + k, A.z1 + k] }); }
    return D;
  },
  // what a corner a, b, c of a railway's polygon costs that would be laid tighter than RL_RMIN (nothing where a or c is not there)
  tight(ax, az, bx, bz, cx, cz) { if (ax !== ax || cx !== cx) return 0; const R = this.rcorner(ax, az, bx, bz, cx, cz); return R >= RL_RMIN ? 0 : 1e5 + 2e6 * (1 - R / RL_RMIN); },
  // whether the piece a→b cuts through a piece of the closed plan P (corners [x, z]), its piece `skip` left out (the one a way round stands
  // in for). Two pieces that only touch at an end do not cut each other: the orientation test of two segments, both sides strict. A plan
  // of a loop is a simple polygon, and a way round an obstacle keeps it one: the corner of the obstacle's box nearest by length may lie on
  // the far side of the plan, and the loop then went round the obstacle and back across itself, level with itself and a few cells off its
  // own height (seed 2127033232 forest at 6157,5022; seed 15 at 1541,-5807)
  cuts(P, a, b, skip) {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    for (let i = 0; i < P.length; i++) { if (i === skip) continue; const c = P[i], d = P[(i + 1) % P.length]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true; }
    return false;
  },
  // whether the laid loop r crosses itself. Its plan is a simple polygon (Rail.cuts), but each piece of it is then bent towards cheap ground
  // by itself (Rail.bend): of three towns that stand nearly in a row the way out and the way back run side by side, and bent round the same
  // village they changed places twice (seed 17 town at -2849,-3075). Such a loop leaves out its smallest town and is laid anew (Rail.make).
  // The points stand RD_STEP apart, so from a point D away the next one that could be near is D / RD_STEP on: a loop of 650 points asks few
  crossed(r) {
    const m = r.n - 1, X = r.px, Z = r.pz, o = (a, b, c) => (X[b] - X[a]) * (Z[c] - Z[a]) - (Z[b] - Z[a]) * (X[c] - X[a]);
    for (let i = 0; i < m; i++) for (let j = i + 2; j < m;) {
      const D = Math.max(Math.abs(X[i] - X[j]), Math.abs(Z[i] - Z[j])); if (D > 3 * RD_STEP) { j += Math.floor(D / RD_STEP) - 2; continue; }
      if ((i || j < m - 1) && o(i, i + 1, j) * o(i, i + 1, j + 1) < 0 && o(j, j + 1, i) * o(j, j + 1, i + 1) < 0) return true; j++;
    }
    return false;
  },
  // Before the rounding, the corners that would be laid tighter than RL_RMIN are eased the way the alignment of a railway is drawn (a
  // tangent, a curve, a tangent between the points where its straights meet), in three steps that leave the way of the line what it was:
  //  1. points in a row on the shorter edge of such a corner go (the trace round an airport stands every 40 cells: its corners had legs
  //     of 20), on the shorter edge only: a point on the longer one is what step 3 puts there;
  //  2. two such corners a short edge apart become one, where the edges before and after them meet, whether they turn opposite ways (a jog) or
  //     the same way (a trunk met the border of an airfield 42 cells before its corner there: radius 13, seed 40 at -8021,7784); of a jog: where
  //     one of the two is a point that stays (the end of a platform the way round its town came to from behind), the other one goes; where
  //     those edges run side by side (a step aside, by the corner of an airport's ground: 69 cells sideways by two right angles of radius
  //     24, seed 29 trunk tr0_0 at 862,7779), the two corners move apart along them and the line crosses over on a slant;
  //  3. a corner between a short edge and a long one gets a point on the long edge, as far from the corner as the short edge is long:
  //     the parabola of the corner has equal legs and the line runs straight along the rest of the long edge.
  // V: the polygon [x, z, ...] (closed: its last point repeats the first); fix: the points "x,z" that stay (platforms, yards, joints)
  // keep(old, new): whether a piece of the way [x, z, ...] may be drawn anew (Rail.kept). Of the three steps only the second moves the way of the
  // line, and what the hands before it went round stays gone round: one corner in place of a jog cut the way round a village short, the line ran
  // through the village at its level, 72 cells over its terminus six points on (seed 1045821913 forest, line ln2147516416 at 4055,1364)
  ease(V, closed, fix, keep) {
    let P = []; const m0 = closed ? V.length - 2 : V.length, fx = (P, i) => !!fix && fix.has(P[i * 2] + ',' + P[i * 2 + 1]);
    for (let i = 0; i < m0; i += 2) { const l = P.length; if (l && Math.hypot(V[i] - P[l - 2], V[i + 1] - P[l - 1]) < 1) { if (fix && fix.has(V[i] + ',' + V[i + 1])) { P[l - 2] = V[i]; P[l - 1] = V[i + 1]; } continue; } P.push(V[i], V[i + 1]); }
    for (let pass = 0; pass < 12; pass++) {
      const n = P.length >> 1, at = i => ((i % n) + n) % n, in1 = i => closed || i > 0 && i < n - 1, X = i => P[at(i) * 2], Z = i => P[at(i) * 2 + 1];
      const len = i => Math.hypot(X(i + 1) - X(i), Z(i + 1) - Z(i)), turn = i => { const ux = X(i) - X(i - 1), uz = Z(i) - Z(i - 1), vx = X(i + 1) - X(i), vz = Z(i + 1) - Z(i); return Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz); };
      const bad = []; for (let i = 0; i < n; i++) if (in1(i) && this.rcorner(X(i - 1), Z(i - 1), X(i), Z(i), X(i + 1), Z(i + 1)) < RL_RMIN) bad.push(i);
      if (!bad.length || n < 4) break;
      // 1. points in a row beside it
      const out = new Set(); for (const i of bad) { const l1 = len(i - 1), l2 = len(i); for (const d of [-1, 1]) { if (d < 0 ? l1 > l2 - 4 : l2 > l1 - 4) continue; for (let j = i + d, k = 0; k < 64 && in1(j) && !fx(P, at(j)) && !bad.includes(at(j)) && Math.abs(turn(j)) < .02; j += d, k++) out.add(at(j)); } }
      if (out.size && n - out.size >= 3) { const Q = []; for (let i = 0; i < n; i++) if (!out.has(i)) Q.push(P[i * 2], P[i * 2 + 1]); P = Q; continue; }
      // 2. a jog
      let jog = -1, jx = 0, jz = 0, side = null;
      for (const b of bad) for (const i of [b, at(b - 1)]) {   // (the corner and its neighbour on either side: one of the two too tight is a jog too)
        if (jog >= 0 || side) break;
        const c = at(i + 1), f1 = fx(P, i), f2 = fx(P, c); if (!in1(i) || !in1(i + 1) || f1 && f2) continue; const l = len(i), t1 = turn(i), t2 = turn(i + 1), same = t1 * t2 > 0; if (l > 2 * RL_RMIN || t1 * t2 === 0) continue;
        const old = keep && [X(i - 1), Z(i - 1), X(i), Z(i), X(i + 1), Z(i + 1), X(i + 2), Z(i + 2)], may = (x, z) => !keep || keep(old, [old[0], old[1], x, z, old[6], old[7]]);
        if (f1 || f2) { const x = f1 ? X(i) : X(i + 1), z = f1 ? Z(i) : Z(i + 1); if (!may(x, z)) continue; jog = i; jx = x; jz = z; break; }
        const ax = X(i - 1), az = Z(i - 1), ux = X(i) - ax, uz = Z(i) - az, dx = X(i + 2), dz = Z(i + 2), vx = X(i + 1) - dx, vz = Z(i + 1) - dz, den = ux * vz - uz * vx;
        if (Math.abs(den) >= 1e-6) { const t = ((dx - ax) * vz - (dz - az) * vx) / den, x = ax + ux * t, z = az + uz * t; if (t > 0 && Math.hypot(x - (X(i) + X(i + 1)) / 2, z - (Z(i) + Z(i + 1)) / 2) <= 3 * l + RL_RMIN && may(x, z)) { jog = i; jx = x; jz = z; break; } }   // (+ RL_RMIN: a way leaves the border of an airfield 19 cells past its corner, the edges meet 84 back)
        if (same) continue;
        // (a step aside: the edges before and after the jog run side by side and meet nowhere near. Its two corners move apart along those edges,
        // each as far as the jog is long and half its edge at most, further while that is still too tight: the line crosses over on a slant)
        const l1 = len(i - 1), l3 = len(i + 1);
        for (const k of [1, 1.5, 2, 3]) {
          const a = Math.min(k * l, l1 / 2), c2 = Math.min(k * l, l3 / 2), bx = X(i) - ux / l1 * a, bz = Z(i) - uz / l1 * a, cx = X(i + 1) - vx / l3 * c2, cz = Z(i + 1) - vz / l3 * c2;
          if (this.rcorner(ax, az, bx, bz, cx, cz) >= RL_RMIN && this.rcorner(bx, bz, cx, cz, dx, dz) >= RL_RMIN && (!keep || keep(old, [ax, az, bx, bz, cx, cz, dx, dz]))) { side = [i, bx, bz, cx, cz]; break; }
        }
      }
      if (side) { const i = side[0], c = at(i + 1); P[i * 2] = side[1]; P[i * 2 + 1] = side[2]; P[c * 2] = side[3]; P[c * 2 + 1] = side[4]; continue; }
      if (jog >= 0) { const c = at(jog + 1), Q = []; for (let i = 0; i < n; i++) { if (i === c) continue; if (i === jog) Q.push(jx, jz); else Q.push(P[i * 2], P[i * 2 + 1]); } P = Q; continue; }
      // 3. equal legs
      const ins = new Map(); let ch = 0;   // ins: edge i (from point i) → the distances from point i where a point comes
      for (const i of bad) {
        const a = at(i - 1), l1 = len(i - 1), l2 = len(i), s = Math.min(l1, l2), l = Math.max(l1, l2); if (l < s * 1.25 + 8) continue;
        if (this.rmin(s / 2, s / 2, turn(i)) <= this.rmin(l1 / 2, l2 / 2, turn(i))) continue;
        const e = l1 > l2 ? a : i, d = l1 > l2 ? l1 - s : s, L = ins.get(e) || []; L.push(d); ins.set(e, L); ch++;
      }
      if (!ch) break;
      const Q = [];
      for (let i = 0; i < n; i++) {
        Q.push(P[i * 2], P[i * 2 + 1]); const L = ins.get(i); if (!L || !closed && i === n - 1) continue;
        const l = len(i); L.sort((x, y) => x - y); let last = 4;
        for (const d of L) { if (d < last + 4 || d > l - 4) continue; last = d; Q.push(X(i) + (X(i + 1) - X(i)) * d / l, Z(i) + (Z(i + 1) - Z(i)) * d / l); }
      }
      if (Q.length === P.length) break; P = Q;
    }
    if (closed) P.push(P[0], P[1]);
    return P;
  },
});
