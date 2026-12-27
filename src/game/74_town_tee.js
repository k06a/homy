// ---------- where a road ends at another road ----------
// Contract. A road may end not at the gate of a town but at the side of another road (a T). Town.tee(c, code, at) gives car c, whose lane
// ends there, its way on: a turn into the other road and that road from there on, in the shape of a way through a town (Town.leave:
// { path, s, rm: the number of the lane, out: the lane, os: where on it the turn comes out, lead: how many cells before the end of the old lane it
// begins }); null: no road is near. Without it the driver found no streets behind the end and turned round on the junction itself, one after
// another, across the lanes of the big road: six cars stood there in a knot, and the row behind them on both roads.
//   The near side of the other road first or the far one as the seed says; over a median nobody turns. A full lane (Town.rdFull) comes last, but it is
//   still better than turning round on a junction. Who goes first among the bodies there is the matter of Town.giveWay, as at any crossing.
//   The turn is an arc tangent to both lanes (the fillet of two alignments; drawn as the cubic that stands for a circular arc, Goldapp, "Approximation of circular arcs
//   by cubic polynomials", CAGD 1991, with the headings the two lanes really have there): Town.teeArc, plain geometry.
//   Only into a road with lanes: on a track of one lane two that meet pass at the places made for it (Town.pass), and one that joins it between them blocks it.
//   code: that lane alone (the row of another device names it, Town.rtOf); at: the pose it has there.
const TEE = { near: 60, side: 14, r: 34, rmin: 13, out: 26, told: 260, lead: 230 };   // near: how far from the end the other road is looked for; side: its edge is no further from the end; r, rmin: the radius of the turn and the least one; out: cells along the new lane till the leg ends; told: so far before the end the driver asks (Town.stepRoute); lead: the turn begins no further from it
Object.assign(Town, {
  // the number that names the lane of road r in direction dir (the same as in Town.rdExits)
  rdCode(r, dir) { let h = dir; for (let i = 0; i < r.key.length; i++) h = Math.imul(h ^ r.key.charCodeAt(i), 16777619) >>> 0; return RM_OUT + h % 800000; },
  // the turn from path P (near its end) into path L: { V: the points [x, z, …], from: the place on P it begins, to: the place on L it ends }; null: they do not meet
  // hw: half the width of the other road and a little: P may cross it at most so far before its end, measured across it. Further back it is a crossing, not the end
  teeArc(P, L, R, hw = 60) {
    const e = P.n - 1, a = Math.max(0, e - 160); let i0 = -1, j0 = 0, b = 1e9; const near = (i, j) => { const d = Math.hypot(P.x[i] - L.x[j], P.z[i] - L.z[j]); if (d < b) { b = d; i0 = i; j0 = j; } };
    for (let i = a; i <= e; i += 3) for (let j = 0; j < L.n; j += 5) near(i, j);
    if (i0 < 0 || b > TEE.near) return null; const i1 = i0, j1 = j0; for (let i = Math.max(a, i1 - 4); i <= Math.min(e, i1 + 4); i++) for (let j = Math.max(0, j1 - 6); j <= Math.min(L.n - 1, j1 + 6); j++) near(i, j);
    const hd = (Q, k) => { const p = clamp(k - 4, 0, Q.n - 1), q = clamp(k + 4, 0, Q.n - 1), x = Q.x[q] - Q.x[p], z = Q.z[q] - Q.z[p], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    // the corner, in cells along each: where they cross, or where the line of P goes on to beyond its end
    let ic = i0, jc = j0; if (b > 2) { const u = hd(P, i0), w = hd(L, j0), cr = u[0] * w[1] - u[1] * w[0]; if (Math.abs(cr) < .2) return null; const dx = L.x[j0] - P.x[i0], dz = L.z[j0] - P.z[i0]; ic += (dx * w[1] - dz * w[0]) / cr; jc += (dx * u[1] - dz * u[0]) / cr; if (ic > e + TEE.near) return null; }
    { const u = hd(P, clamp(ic | 0, 0, e)), w = hd(L, clamp(jc | 0, 0, L.n - 1)); if ((e - ic) * Math.max(.6, Math.abs(u[0] * w[1] - u[1] * w[0])) > hw * 1.2) return null; }
    let T = R, from = 0, to = 0, th = 0, r = 0, u, w;
    for (let k = 0; k < 3; k++) {   // (the headings are those of the lanes where the turn begins and ends, both may bend)
      from = Math.floor(clamp(ic - T, 0, e)); to = Math.ceil(clamp(jc + T, 0, L.n - 1)); u = hd(P, from); w = hd(L, to); th = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1));
      const h = Math.tan(Math.min(th, 2.6) / 2); r = Math.min(R, (Math.min(ic, 150) - 4) / Math.max(h, .1)); T = Math.max(14, r * h); }
    if (th < .25 || r < TEE.rmin || to + TEE.out > L.n - RD_STUB) return null;   // (side by side; too sharp to drive; at the end of the new lane at once)
    const x0 = P.x[from], z0 = P.z[from], x3 = L.x[to], z3 = L.z[to], q = Math.hypot(x3 - x0, z3 - z0) / 2 / Math.max(.2, Math.sin(th / 2)) * 4 / 3 * Math.tan(th / 4), V = [], a0 = Math.max(0, from - 12); if (a0 < P.n - TEE.lead) return null;
    for (let i = a0; i < from; i += 4) V.push(P.x[i], P.z[i]);
    for (let k = 0, n = Math.max(6, Math.ceil(T / 3)); k <= n; k++) { const t = k / n, m = 1 - t, A = m * m * m, B = 3 * m * m * t, C = 3 * m * t * t, D = t * t * t; V.push(A * x0 + B * (x0 + u[0] * q) + C * (x3 - w[0] * q) + D * x3, A * z0 + B * (z0 + u[1] * q) + C * (z3 - w[1] * q) + D * z3); }
    for (let j = to + 5; j <= to + TEE.out; j += 5) V.push(L.x[j], L.z[j]);
    to += Math.floor(TEE.out / 5) * 5; return { V, from: a0, to };
  },
  // the lanes a car can turn into where road path P ends: [{ k, L, A: the turn, x: 1 over the lanes of the other way }]
  teeAt(P) {
    if (P.tee) return P.tee; const e = P.n - 1, x = P.x[e], z = P.z[e], N = TEE.near + 70, out = [];
    for (const r of Roads.listAvail(this.w, x - N, z - N, x + N, z + N, 1)) {
      if (r === P.rd || r.ring || r.home) continue; const C = RD_CLS[r.cls]; if (!C.ln) continue; let b = 1e9; for (let j = 0; j < r.n; j++) b = Math.min(b, Math.hypot(r.px[j] - x, r.pz[j] - z)); if (b > C.w + TEE.side) continue;
      for (let dir = 0; dir < 2; dir++) {
        // (a lane lies to one side of the middle of its road, Town.rdPath: it is the near one when that side looks back at the car that comes)
        const L0 = this.rdPath(r, dir, 0), A0 = this.teeArc(P, L0, TEE.r, C.w + TEE.side); if (!A0) continue; const a = Math.max(0, A0.from - 4), j = A0.to;
        const far = (L0.x[j] - L0.x[j - 4]) * (P.z[a + 4] - P.z[a]) - (L0.z[j] - L0.z[j - 4]) * (P.x[a + 4] - P.x[a]) > 0; if (far && C.md) continue;
        const l = far ? 0 : C.ln - 1, L = l ? this.rdPath(r, dir, l) : L0, A = l ? this.teeArc(P, L, TEE.r, C.w + TEE.side) : A0; if (A) out.push({ k: this.rdCode(r, dir), L, A, x: far ? 1 : 0 });
      }
    }
    if (out.length) P.tee = out; return out;   // (a road may still be on its way: nothing found is asked again)
  },
  tee(c, code, at) {
    const P = c.route && c.route.path; if (!P || !P.rd || P.rd.town || c.units.length > 1) return null;
    const X = this.teeAt(P).filter(q => code == null || q.k === code); if (!X.length) return null;
    const w = k => hash2(c.seed, k, 3313), full = new Map(X.map(q => [q, X.length > 1 && this.rdFull(q.L) ? 1 : 0])), q = X.sort((a, b) => full.get(a) - full.get(b) || w(a.k) - w(b.k))[0], A = q.A;
    const W = this.pathOf(A.V); W.rd = { town: 1 }; W.via = P.rd; W.vl = Math.min(P.vl || TOWN_VL, 40);
    return { path: W, s: at ? clamp(Pilot.proj(Pilot.arr(W), at.x, at.z, W.n / 2, W.n / 2, W.n / 2), 0, W.n - 2) : 0, stops: [], i: 0, wait: 0, at: 0, rm: q.k, out: q.L, os: A.to, lead: P.n - A.from };
  },
});
