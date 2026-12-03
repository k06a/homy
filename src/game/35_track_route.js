// ---------- the measures of a railway's route (worlds since GENV.gw RL_TURN_GW and RL_SIDE_GW) ----------
// What every hand that draws the route of a railway is held to (Rail.plan and Rail.bend of 35_track.js, the ways round airports and
// settlements, the yards and platforms of 35_track_net.js), in one place:
//  - the radius: Rail.rmin (the tightest radius of the parabola the rounding lays at a corner, from its two legs and its turn),
//    Rail.rcorner (the same at a corner of a polygon), Rail.tight (what a corner under RL_RMIN costs), Rail.ease (the corners still
//    too tight drawn the way an alignment is drawn), Rail.kept (what a piece drawn anew must keep of the piece it replaces);
//  - the side of a road: Rail.roadsBy and Rail.beside (a piece of a track that runs along a road in its bed has a price).
// The constants stand with the other constants of the railways (35_track.js); the rules in docs/ARCHITECTURE.md, "Railways".
Object.assign(Rail, {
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
  // what a corner a, b, c of a railway's polygon costs that would be laid tighter than RL_RMIN (nothing where a or c is not there)
  // whether a piece of a way drawn anew keeps what the old piece kept: inside the disc of none of D ([{ x, z, R }]: the places the way goes round) does
  // it come nearer to the middle than the old piece did. old, nw: [x, z, ...]
  kept(D, old, nw) {
    const near = (V, d) => { let m = 1e9; for (let i = 0; i + 3 < V.length; i += 2) { const ax = V[i], az = V[i + 1], dx = V[i + 2] - ax, dz = V[i + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? clamp(((d.x - ax) * dx + (d.z - az) * dz) / l2, 0, 1) : 0; m = Math.min(m, Math.hypot(ax + dx * t - d.x, az + dz * t - d.z)); } return m; };
    for (const d of D) { const n = near(nw, d); if (n < d.R && n < near(old, d) - 1e-6) return false; }
    return true;
  },
  tight(ax, az, bx, bz, cx, cz) { if (ax !== ax || cx !== cx) return 0; const R = this.rcorner(ax, az, bx, bz, cx, cz); return R >= RL_RMIN ? 0 : 1e5 + 2e6 * (1 - R / RL_RMIN); },
  // Before the rounding, the corners that would be laid tighter than RL_RMIN are eased the way the alignment of a railway is drawn (a
  // tangent, a curve, a tangent between the points where its straights meet), in three steps that leave the way of the line what it was:
  //  1. points in a row on the shorter edge of such a corner go (the trace round an airport stands every 40 cells: its corners had legs
  //     of 20), on the shorter edge only: a point on the longer one is what step 3 puts there;
  //  2. two such corners that turn opposite ways a short edge apart (a jog) become one, where the edges before and after them meet; where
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
        const c = at(i + 1), f1 = fx(P, i), f2 = fx(P, c); if (!in1(i) || !in1(i + 1) || f1 && f2) continue; const l = len(i), t1 = turn(i), t2 = turn(i + 1); if (l > 2 * RL_RMIN || t1 * t2 >= 0) continue;
        const old = keep && [X(i - 1), Z(i - 1), X(i), Z(i), X(i + 1), Z(i + 1), X(i + 2), Z(i + 2)], may = (x, z) => !keep || keep(old, [old[0], old[1], x, z, old[6], old[7]]);
        if (f1 || f2) { const x = f1 ? X(i) : X(i + 1), z = f1 ? Z(i) : Z(i + 1); if (!may(x, z)) continue; jog = i; jx = x; jz = z; break; }
        const ax = X(i - 1), az = Z(i - 1), ux = X(i) - ax, uz = Z(i) - az, dx = X(i + 2), dz = Z(i + 2), vx = X(i + 1) - dx, vz = Z(i + 1) - dz, den = ux * vz - uz * vx;
        if (Math.abs(den) >= 1e-6) { const t = ((dx - ax) * vz - (dz - az) * vx) / den, x = ax + ux * t, z = az + uz * t; if (t > 0 && Math.hypot(x - (X(i) + X(i + 1)) / 2, z - (Z(i) + Z(i + 1)) / 2) <= 3 * l + 8 && may(x, z)) { jog = i; jx = x; jz = z; break; } }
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
