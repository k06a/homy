// ---------- Reeds–Shepp: the shortest way between two poses for a car that drives forward and back ----------
// A car turns no tighter than its smallest circle (Kin.rmin) and may change gear any time. Reeds and Shepp (1990) showed that the shortest
// way from one pose to another is then always one of 48 words of at most five pieces: L (an arc at full lock to the left), R (to the
// right) and S (straight), each driven forward or back, and gave each word in closed form. Two uses here (Plan, 73_plan.js):
//  - the heuristic of the search: with nothing in the way no manoeuvre is shorter than this, so it never overestimates, and unlike the
//    distance as the crow flies it knows that turning round in place costs a whole circle;
//  - the last stretch of a search (the analytic expansion of hybrid A*): from a pose near the goal the exact Reeds–Shepp way is tried, and
//    when the car keeps clear of everything along it the search is done there and then, landing on the goal pose itself.
// The formulas are those of the paper as corrected in OMPL (ReedsSheppStateSpace), for a unit circle: a pose (x, y, φ) of the goal in the
// frame of the start (x ahead, y to the left, φ the turn to the left). Words are kept as letters ('LSR…') and signed lengths (radians of
// the unit circle on an arc, its radius on a straight; below 0: backing up). Game poses (x, z, yaw: ahead is (sin yaw, cos yaw), a growing
// yaw turns left) map to this frame directly; see local / sample.
// API: RS.words(x, y, φ) → [{ w, l }]; RS.best(x, y, φ) → the shortest length; RS.local(x0, z0, y0, x1, z1, y1, r) → [x, y, φ] for a
// radius r; RS.sample(word, x0, z0, y0, r, step) → poses along it [{ x, z, y, dir, k }] (k: +1 left, −1 right, 0 straight).
const RS_Z = 1e-9, RS_PI = Math.PI, RS_H = Math.PI / 2;
const RS = {
  m2p(a) { let v = a % (2 * RS_PI); if (v < -RS_PI) v += 2 * RS_PI; else if (v > RS_PI) v -= 2 * RS_PI; return v; },
  // the eleven base words (each gives t, u, v or nothing); out: a scratch array [t, u, v]
  LpSpLp(x, y, p, o) { const a = x - Math.sin(p), b = y - 1 + Math.cos(p), u = Math.hypot(a, b), t = Math.atan2(b, a); if (t < -RS_Z) return false; const v = this.m2p(p - t); if (v < -RS_Z) return false; o[0] = t; o[1] = u; o[2] = v; return true; },
  LpSpRp(x, y, p, o) { const a = x + Math.sin(p), b = y - 1 - Math.cos(p), u1 = a * a + b * b, t1 = Math.atan2(b, a); if (u1 < 4) return false; const u = Math.sqrt(u1 - 4), t = this.m2p(t1 + Math.atan2(2, u)), v = this.m2p(t - p); if (t < -RS_Z || v < -RS_Z) return false; o[0] = t; o[1] = u; o[2] = v; return true; },
  LpRmL(x, y, p, o) { const a = x - Math.sin(p), b = y - 1 + Math.cos(p), u1 = Math.hypot(a, b), th = Math.atan2(b, a); if (u1 > 4) return false; const u = -2 * Math.asin(.25 * u1), t = this.m2p(th + .5 * u + RS_PI), v = this.m2p(p - t + u); if (t < -RS_Z || u > RS_Z) return false; o[0] = t; o[1] = u; o[2] = v; return true; },
  tauOmega(u, v, xi, eta, p, o) {
    const d = this.m2p(u - v), A = Math.sin(u) - Math.sin(d), B = Math.cos(u) - Math.cos(d) - 1, t1 = Math.atan2(eta * A - xi * B, xi * A + eta * B), t2 = 2 * (Math.cos(d) - Math.cos(v) - Math.cos(u)) + 3;
    const tau = t2 < 0 ? this.m2p(t1 + RS_PI) : this.m2p(t1); o[0] = tau; o[2] = this.m2p(tau - u + v - p);
  },
  LpRupLumRm(x, y, p, o) { const xi = x + Math.sin(p), eta = y - 1 - Math.cos(p), rho = .25 * (2 + Math.hypot(xi, eta)); if (rho > 1) return false; const u = Math.acos(rho); this.tauOmega(u, -u, xi, eta, p, o); o[1] = u; return o[0] >= -RS_Z && o[2] <= RS_Z; },
  LpRumLumRp(x, y, p, o) { const xi = x + Math.sin(p), eta = y - 1 - Math.cos(p), rho = (20 - xi * xi - eta * eta) / 16; if (rho < 0 || rho > 1) return false; const u = -Math.acos(rho); if (u < -RS_H) return false; this.tauOmega(u, u, xi, eta, p, o); o[1] = u; return o[0] >= -RS_Z && o[2] >= -RS_Z; },
  LpRmSmLm(x, y, p, o) { const xi = x - Math.sin(p), eta = y - 1 + Math.cos(p), rho = Math.hypot(xi, eta), th = Math.atan2(eta, xi); if (rho < 2) return false; const r = Math.sqrt(rho * rho - 4), u = 2 - r, t = this.m2p(th + Math.atan2(r, -2)), v = this.m2p(p - RS_H - t); if (t < -RS_Z || u > RS_Z || v > RS_Z) return false; o[0] = t; o[1] = u; o[2] = v; return true; },
  LpRmSmRm(x, y, p, o) { const xi = x + Math.sin(p), eta = y - 1 - Math.cos(p), rho = Math.hypot(-eta, xi), th = Math.atan2(xi, -eta); if (rho < 2) return false; const t = th, u = 2 - rho, v = this.m2p(t + RS_H - p); if (t < -RS_Z || u > RS_Z || v > RS_Z) return false; o[0] = t; o[1] = u; o[2] = v; return true; },
  LpRmSLmRp(x, y, p, o) { const xi = x + Math.sin(p), eta = y - 1 - Math.cos(p), rho = Math.hypot(xi, eta); if (rho < 2) return false; const u = 4 - Math.sqrt(rho * rho - 4); if (u > RS_Z) return false; const t = this.m2p(Math.atan2((4 - u) * xi - 2 * eta, -2 * xi + (u - 4) * eta)), v = this.m2p(t - p); if (t < -RS_Z || v < -RS_Z) return false; o[0] = t; o[1] = u; o[2] = v; return true; },
  // every word that joins (0, 0, 0) to (x, y, φ): each base word as it is, driven backwards in time (timeflip: −x, φ → the lengths change
  // sign), mirrored left to right (reflect: −y, φ → L and R swap) and both; the CCC and CCSC words also read from the goal back (the
  // letters and lengths in reverse order)
  words(x, y, p) {
    const out = [], o = [0, 0, 0], sw = w => w.replace(/[LR]/g, ch => ch === 'L' ? 'R' : 'L');
    const four = (fn, w, mk, X, Y, back) => {
      const V = [[X, Y, p, 1, 0], [-X, Y, -p, -1, 0], [X, -Y, -p, 1, 1], [-X, -Y, p, -1, 1]];
      for (const [a, b, q, s, r] of V) if (this[fn](a, b, q, o)) { let l = mk(o[0], o[1], o[2]).map(e => e * s), ww = r ? sw(w) : w; if (back) { l = l.reverse(); ww = ww.split('').reverse().join(''); } out.push({ w: ww, l }); }
    };
    const xb = x * Math.cos(p) + y * Math.sin(p), yb = x * Math.sin(p) - y * Math.cos(p);
    four('LpSpLp', 'LSL', (t, u, v) => [t, u, v], x, y); four('LpSpRp', 'LSR', (t, u, v) => [t, u, v], x, y);
    four('LpRmL', 'LRL', (t, u, v) => [t, u, v], x, y); four('LpRmL', 'LRL', (t, u, v) => [t, u, v], xb, yb, 1);
    four('LpRupLumRm', 'LRLR', (t, u, v) => [t, u, -u, v], x, y); four('LpRumLumRp', 'LRLR', (t, u, v) => [t, u, u, v], x, y);
    four('LpRmSmLm', 'LRSL', (t, u, v) => [t, -RS_H, u, v], x, y); four('LpRmSmRm', 'LRSR', (t, u, v) => [t, -RS_H, u, v], x, y);
    four('LpRmSmLm', 'LRSL', (t, u, v) => [t, -RS_H, u, v], xb, yb, 1); four('LpRmSmRm', 'LRSR', (t, u, v) => [t, -RS_H, u, v], xb, yb, 1);
    four('LpRmSLmRp', 'LRSLR', (t, u, v) => [t, -RS_H, u, -RS_H, v], x, y);
    return out;
  },
  len(W) { let s = 0; for (const e of W.l) s += Math.abs(e); return s; },
  best(x, y, p) { let b = 1e9; for (const W of this.words(x, y, p)) { const l = this.len(W); if (l < b) b = l; } return b; },
  // the same from a table (a quarter of the radius, 5° of heading): the heuristic of a search asks for it at every pose. Rounding the goal
  // by up to an eighth of a radius may overestimate a little: the search is weighted anyway, and the table is the same for every car
  bestQ(x, y, p) {
    const i = Math.round(x * 4), j = Math.round(y * 4), k = Math.round(this.m2p(p) / (2 * RS_PI) * 72); if (Math.abs(i) > 120 || Math.abs(j) > 120) return Math.hypot(x, y);
    const key = ((i + 128) * 256 + (j + 128)) * 80 + k + 36, T = this.tab || (this.tab = new Map()); let v = T.get(key);
    if (v === undefined) { if (T.size > 400000) T.clear(); v = this.best(i / 4, j / 4, k / 72 * 2 * RS_PI) - .18; T.set(key, Math.max(0, v)); }   // (less the most the rounding can shorten it by)
    return v;
  },
  // the goal (x1, z1, y1) in the frame of the start, in radii r
  local(x0, z0, y0, x1, z1, y1, r) { const dx = x1 - x0, dz = z1 - z0, s = Math.sin(y0), c = Math.cos(y0); return [(dx * s + dz * c) / r, (dx * c - dz * s) / r, this.m2p(y1 - y0)]; },
  // the poses along a word from (x0, z0, y0) with radius r, every `step` cells or less (each piece starts with a pose of its own, so the
  // gear changes where it should); the last pose is the end of the word
  sample(W, x0, z0, y0, r, step) {
    const out = []; let x = x0, z = z0, y = y0;
    for (let i = 0; i < W.l.length; i++) {
      const L = W.l[i], ch = W.w[i]; if (Math.abs(L) < 1e-9) continue;
      const k = ch === 'L' ? 1 : ch === 'R' ? -1 : 0, dir = L < 0 ? -1 : 1, D = Math.abs(L) * r, n = Math.max(1, Math.ceil(D / step)), ds = D / n;
      for (let j = 1; j <= n; j++) {
        if (k) { const a = dir * ds / r * k, y1 = y + a; x += k * r * (Math.cos(y) - Math.cos(y1)); z += k * r * (Math.sin(y1) - Math.sin(y)); y = y1; }   // an exact arc of radius r (the centre is to the left for L)
        else { x += dir * ds * Math.sin(y); z += dir * ds * Math.cos(y); }
        out.push({ x, z, y, dir, k });
      }
    }
    return out;
  },
};
