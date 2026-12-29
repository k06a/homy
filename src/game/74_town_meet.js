// ---------- the ground of the street is given out: one place, one body ----------
// A car of a route (Town.stepRoute) looked at the bodies in its lane and nowhere else. Two cars that come to one bend of a narrow street
// from its two ends, each in its own lane, saw nothing: a long body swings over the middle of the road in a bend, the two touched, each
// then had the other in its way, and both stood there for good with a queue behind each (62 of 75 cars of a small town in three minutes).
//
// So the ground ahead is given out before anybody drives on it, as in the managers of crossroads without lights (Dresner and Stone, "A
// Multiagent Approach to Autonomous Intersection Management", JAIR 2008: tiles of ground reserved for one body at a time; the conflict
// areas of VISSIM and the junction rules of SUMO are the same idea for drivers who look). Five times a second, for all cars of routes at once:
//  1. everybody keeps the ground under the body and as far as it needs to stop: that was given before, and cannot be taken back;
//  2. then one after the other they are given the ground ahead, up to the first place that is somebody's: first who was let into a
//     meeting place already, then who is there first (a long wait counts as being nearer), the lower seed when all is equal;
//  3. nobody is let into a place where ways cross unless it can leave it: a car stops before the crossing, never in it;
//  4. those that got into one another's way all the same (put there, an old jam): the one with room behind it backs up and lets the
//     other pass, and with no room behind anybody they drive by each other after YIELD.last seconds. A town never stands for good.
//     So do two side by side in lanes that close up, one after the other like a zip (Town.first), and nobody waits for one that is parked.
// Pure geometry of the ways (R.path), the same on every device. Tests: tools/giveway.test.mjs.
const YIELD = { step: 4, far: 5, max: 30, turn: 1.5, pad: .8, every: .2, wait: 3, last: 12, again: 60,  bend: 60, opp: -.2, half: new Float32Array(4) };
Object.assign(Town, {
  ywT: 0,
  // does car c take part: on its way along lanes (not on a track of one lane, not out of its lane round something, not in a car park, and not
  // one that has come to its stall and stays there: a car at the kerb was waited for like one that drives on, and a queue stood behind it for
  // good. Whoever comes sees it as a thing by the road and drives round it, Town.round)
  yields(c) { const R = c.route, P = R && R.path; return !!P && !P.one && !(R.at && R.visit) && c.loS == null && !c.edge && !c.ram && !(R.tb && R.tb.m) && !(P.rv && R.s > P.rv[0] - 20 && R.s < P.rv[1] + 4); },
  // the crossings of the streets of a plan (Urban.rd: pieces of streets [x0, z0, x1, z1, half width]): the places where three arms or more
  // meet, [x, z, radius]. The arms are counted where the pieces leave a circle round the place, for the pieces are short (a winding
  // street is made of dozens, and has two arms everywhere)
  crosses(P) {
    if (P.crs) return P.crs; const L = Urban.rd(P), C = [], R = 22, H = new Map(), key = (x, z) => Math.floor(x / 32) * 65536 + Math.floor(z / 32);
    for (const g of L) for (let x = Math.floor(Math.min(g[0], g[2]) / 32) - 1; x <= Math.floor(Math.max(g[0], g[2]) / 32) + 1; x++) for (let z = Math.floor(Math.min(g[1], g[3]) / 32) - 1; z <= Math.floor(Math.max(g[1], g[3]) / 32) + 1; z++) { const k = x * 65536 + z; if (!H.has(k)) H.set(k, []); H.get(k).push(g); }
    const arms = (x, z) => {
      const D = []; let w = 0;
      for (const g of H.get(key(x, z)) || []) {
        const ax = g[0] - x, az = g[1] - z, dx = g[2] - g[0], dz = g[3] - g[1], A = dx * dx + dz * dz, B = ax * dx + az * dz, q = B * B - A * (ax * ax + az * az - R * R); if (!A || q < 0) continue;
        for (const m of [-1, 1]) { const t = (-B + m * Math.sqrt(q)) / A; if (t < -.02 || t > 1.02) continue; const y = Math.atan2(ax + dx * t, az + dz * t); w = Math.max(w, g[4]); if (!D.some(o => Math.cos(o - y) > .8)) D.push(y); }
      }
      return D.length > 2 ? w : 0;
    };
    for (const g of L) for (const [x, z] of [[g[0], g[1]], [g[2], g[3]], [(g[0] + g[2]) / 2, (g[1] + g[3]) / 2]]) {
      const w = arms(x, z); if (!w) continue; const q = C.find(q => Math.hypot(q.x / q.n - x, q.z / q.n - z) < 18); if (q) { q.x += x; q.z += z; q.n++; q.w = Math.max(q.w, w); } else C.push({ x, z, n: 1, w });
    }
    return P.crs = C.map(q => [q.x / q.n, q.z / q.n, q.w + 8]);
  },
  // the crossings on a way through the streets of a town: [from, to] along the way. Two with no room for a car between them are one; where
  // that would be longer than a look ahead there is a place to stop after the first all the same
  crossings(P) {
    if (P.jx !== undefined || !P.plan) return P.jx; const J = [];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.n; i += 8) { x0 = Math.min(x0, P.x[i]); x1 = Math.max(x1, P.x[i]); z0 = Math.min(z0, P.z[i]); z1 = Math.max(z1, P.z[i]); }
    for (const [x, z, r] of this.crosses(P.plan)) {
      if (x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r) continue;
      let a = -1; for (let i = 0; i < P.n; i += 3) { const inn = (P.x[i] - x) * (P.x[i] - x) + (P.z[i] - z) * (P.z[i] - z) < r * r; if (inn && a < 0) a = i; if (a >= 0 && (!inn || i + 3 >= P.n)) { if (i - a > r * .8) J.push([a - 12, i + 12]); a = -1; } }
    }
    // …and the sharp bends of a two-lane street, where two long bodies do not pass each other (the one outside cuts the bend with its middle,
    // the one inside swings its corner out): the middle line of the street turns there with less than YIELD.bend
    let a = -1; const yaw = i => { const p = Math.max(0, i - 4), q = Math.min(P.n - 1, i + 4); return Math.atan2(P.x[q] - P.x[p], P.z[q] - P.z[p]); };
    for (let i = 12; i < P.n - 12; i += 2) { const d = yaw(i + 8) - yaw(i - 8), t = Math.atan2(Math.sin(d), Math.cos(d)), inn = Math.abs(t) > .1 && 16 / Math.abs(t) + (t < 0 ? 7 : -7) < YIELD.bend; if (inn && a < 0) a = i; if (a >= 0 && (!inn || i + 2 >= P.n - 12)) { J.push([a - 12, i + 12]); a = -1; } }
    J.sort((a, b) => a[0] - b[0]); const O = [];
    for (const q of J) { const l = O[O.length - 1], to = l ? Math.max(l[1], q[1]) : 0; if (!l || q[0] - l[1] >= 28) O.push(q); else if (to - l[0] < 84) l[1] = to; else if (to - l[1] > 48) O.push([l[1] + 28, to]); }
    return P.jx = O.length ? O : null;
  },
  // the way it goes on when this one ends (the way of the town after the road, the road after the town): c.ywF = { P: that path, e: where along
  // this way it begins, d: what to add to a place on it to count along this way }. Without it a car knew nothing of what stood right behind
  // the end of its way, and came upon it with the speed of the road
  onward(c) {
    const R = c.route, n = R.next, P = n ? n.path : R.out; if (!P) return c.ywF = null;
    const e = Town.legEnd(R); return c.ywF = { P, e, d: e - (n ? n.s || 0 : R.os || RM_ON) };
  },
  // the poses of the body along its way from where it is, one every YIELD.step cells (YIELD.far where the way turns sharply), as far as it may want to go now: x, z, sin and cos of
  // the heading. The front axle keeps to the way and drags the rear one after it, as in Kin.track: a long body cuts its bends. far: at least so many cells
  swept(c, far0 = 0) {
    c.ywS = 0; const Q = c.ywQ || (c.ywQ = new Float32Array(YIELD.max * 4)); Q[0] = c.x; Q[1] = c.z; Q[2] = Math.sin(c.yaw); Q[3] = Math.cos(c.yaw); c.ywN = 1; c.ywF = null; if (!c.ywP) return;
    const R = c.route, P = R.path, F = this.onward(c), v = Math.max(0, c.v), J = c.ywH = this.zones(c, F), h = c.len / 2 + 1; let want = Math.max(far0, v * v / 24 + 30 + v + c.len / 2);
    const H = c.ywD = this.winds(P, R.s) ? YIELD.far : YIELD.step; if (H > YIELD.step) want = Math.max(want, YIELD.max * H);   // (round an acute corner it does not see that somebody stands on its way behind it)
    if (J) for (const q of J) if (q[1] + h > R.s && q[0] - h < R.s + want) want = Math.max(want, q[1] + h - R.s + H * 2);   // (as far as out of the crossing)
    const end = P.rv && R.s < P.rv[0] ? P.rv[0] : F ? F.P.n - 1 + F.d : P.n - 1, far = Math.min(want, (c.ywL == null ? 1e9 : c.ywL) - R.s + H, end - R.s), n = Math.min(YIELD.max, Math.ceil(far / H) + 1);
    const on = e => { let L = P; if (F && e > F.e) { L = F.P; e -= F.d; } const i = Math.max(0, Math.min(L.n - 1, Math.round(e))); return [L.x[i], L.z[i]]; };
    const g = Kin.geo(c), kin = g.st && !g.rs; let rx = c.x + Q[2] * g.ar, rz = c.z + Q[3] * g.ar;
    for (let i = 1; i < n; i++) {
      const e = R.s + i * H, m = i * 4; if (e - c.len * .4 > end - 1) break;
      if (kin) { const [x, z] = Kin.wide(...on(e + g.af), ...on(e + g.ar), rx + Q[m - 2] * H, rz + Q[m - 1] * H, Q[m - 2], Q[m - 1]), l = Math.hypot(x - rx, z - rz) || 1, s = (x - rx) / l, k = (z - rz) / l; rx = x - s * g.wb; rz = z - k * g.wb; Q[m] = rx - s * g.ar; Q[m + 1] = rz - k * g.ar; Q[m + 2] = s; Q[m + 3] = k; }
      else { const [ax, az] = on(e - c.len * .4), [bx, bz] = on(e + c.len * .32), s = bx - ax, k = bz - az, l = Math.hypot(s, k) || 1; Q[m + 2] = s / l; Q[m + 3] = k / l; Q[m] = ax + s / l * c.len * .4; Q[m + 1] = az + k / l * c.len * .4; }
      c.ywN = i + 1;
    }
    const st = R.stops && R.stops[R.i]; c.ywS = R.s + c.ywN * c.ywD >= Math.min(st ? st.s : 1e9, end) - 1 ? 1 : 0;   // (it looks as far as the place where it goes to)
  },
  // does a path turn by more than YIELD.turn within the farthest look from s on: there a long body sweeps the lane beside its own, and where it may stop and
  // who may come in is decided by what is behind the bend. (A look of 50 cells on a corner of 120: who came in found somebody at the way out, whose
  // stop was in the sweep of the first one; one had to roll back through all of it, 24 cars did so 15 times)
  winds(P, s) {
    let y0 = 9, sum = 0; for (let i = 0, k = YIELD.max * YIELD.far / 6; i <= 6; i++) { const a = Math.max(0, Math.min(P.n - 5, Math.round(s + i * k))), y = Math.atan2(P.x[a + 4] - P.x[a], P.z[a + 4] - P.z[a]); if (y0 < 9) { const d = Math.abs(y - y0); sum += d > Math.PI ? 2 * Math.PI - d : d; } y0 = y; }
    return sum > YIELD.turn;
  },
  // the crossings ahead, on its way and on the one after it, along this way
  zones(c, F) { const J = this.crossings(c.route.path), K = F && this.crossings(F.P); return !K ? J : (J || []).concat(K.map(q => [q[0] + F.d, q[1] + F.d])); },
  // the bodies of a in its pose i and b in its pose j overlap (the axes of both). The poses are a step apart, so a margin stands for
  // what lies between two of them; two that pass side by side in the lanes of a street have little room for one. Who has waited a while (fine)
  // looks closer: the true bodies with a finger between them, and half way between the poses too
  touch(a, i, b, j, fine) {
    if (fine && i && this.touch1(a, i - .5, b, j, 1)) return true; return this.touch1(a, i, b, j, fine);
  },
  touch1(a, i, b, j, fine) {
    let A = a.ywQ; const B = b.ywQ; if (i % 1) { const m = (i - .5) * 4, H = YIELD.half; for (let q = 0; q < 4; q++) H[q] = (A[m + q] + A[m + q + 4]) / 2; const l = Math.hypot(H[2], H[3]) || 1; H[2] /= l; H[3] /= l; A = H; i = 0; }
    i *= 4; j *= 4; const dx = B[j] - A[i], dz = B[j + 1] - A[i + 1], al = a.len / 2 + (fine ? .4 : 1.2) + (j || !b.ywB ? 0 : 4), bl = b.len / 2;
    if (dx * dx + dz * dz > (al + bl + 4) * (al + bl + 4)) return false;
    const as = A[i + 2], ac = A[i + 3], bs = B[j + 2], bc = B[j + 3], dt = as * bs + ac * bc, pd = dt < -.8 ? YIELD.opp : fine ? .1 : YIELD.pad, aw = a.wid / 2 + pd, bw = b.wid / 2 + pd, co = Math.abs(dt), si = Math.abs(as * bc - ac * bs);
    return Math.abs(dx * as + dz * ac) < al + bl * co + bw * si && Math.abs(dx * ac - dz * as) < aw + bl * si + bw * co
      && Math.abs(dx * bs + dz * bc) < bl + al * co + aw * si && Math.abs(dx * bc - dz * bs) < bw + al * si + aw * co;
  },
  // may c in its pose i (or half way to it) touch k anywhere on its way: asked of the box round that way before pose by pose
  nigh(c, i, k) { const m = Math.ceil(i) * 4, q = k.ywO4, r = c.len / 2 + 4 + (i % 1 ? c.ywD : 0), x = c.ywQ[m], z = c.ywQ[m + 1]; return x > q[0] - r && x < q[1] + r && z > q[2] - r && z < q[3] + r; },
  // the free room behind a body, whoever stands there (up to 30 cells)
  roomBack(c) {
    if (c.units && c.units.length > 1) return 0;   // (nobody backs up a trailer along a lane)
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw); let r = 30;
    for (const o of this.cars) {
      if (o === c || !Pilot.level(c, o, 8)) continue; const dx = o.x - c.x, dz = o.z - c.z, b = -(dx * s + dz * k), co = Math.abs(Math.cos(o.yaw - c.yaw)), si = Math.abs(Math.sin(o.yaw - c.yaw));
      if (b > 0 && b < 80 && Math.abs(dx * k - dz * s) < (c.wid + o.wid * co + o.len * si) / 2 + 1) r = Math.min(r, b - c.len / 2 - (c.tail || 0) - (o.len * co + o.wid * si) / 2 - (o.head || 0) - (Math.cos(o.yaw - c.yaw) > 0 && o.v > 0 ? o.v * o.v / 20 : 0));   // (one that comes on needs its way to stop)
    }
    return Math.max(0, r);
  },
  // the ground is given out: c.yw1 — how far along its way (R.s) car c may go, c.ywB — it has to back up
  giveWay(dt) {
    if ((this.ywT -= dt) > 0) return; this.ywT = YIELD.every;
    const L = this.cars.filter(c => c.route), every = YIELD.every;
    for (const c of L) {
      c.ywP = this.yields(c); this.swept(c); c.ywG = c.ywA0 = 0; c.ywA = c.ywC; c.ywC = null; if (!c.ywP) { c.yw1 = null; c.ywB = 0; c.ywW = 0; continue; }
      const v = c.v > 0 ? c.v : 0, had = c.ywR === c.route && c.yw1 != null ? (c.yw1 + 1 - c.route.s) / c.ywD : 1e9;
      c.ywG = Math.max(0, Math.min(c.ywN - 1, Math.ceil(v * v / 26 / c.ywD), Math.ceil(had - .3)));
      c.ywA0 = Math.min(c.ywN - 1, Math.floor(v * v / 26 / c.ywD));   // (the pose it comes to rest in when it brakes now)   (a speed that is not a number is none here: the step of the car reports and mends it, Town.place)
      c.ywW = Math.abs(c.v) < .5 && !(c.route.at || this.stood(c)) ? (c.ywW || 0) + every : Math.max(0, (c.ywW || 0) - every * 2);
    }
    // (who was let into a crossing keeps all it was given: the way out of it. But where the one in its way was let in too, each before the way of the
    // other came in sight, both kept it, drove into an acute corner from two sides and neither got out: the later of the two keeps what takes it out of
    // the crossing it is in, and what it needs to stop, and gives back the rest)
    for (const c of L) if (c.ywP && c.ywI && c.ywR === c.route && !c.ywU) {
      const n = Math.min(c.ywN - 1, Math.floor((c.ywE - c.route.s) / c.ywD + .1)), k = c.ywA; let i = c.ywG;
      if (k && k.ywI && k.route && !this.along(c, k) && (k.ywO < c.ywO || k.ywO === c.ywO && k.seed < c.seed)) while (i < n && c.ywX >> i & 1) i++; else i = n;
      c.ywG = Math.max(c.ywG, Math.min(n, i));
    }
    // (those whose ground ahead may meet: the boxes round it. A fixed distance was shorter than two ways ahead together, and two cars that came
    // to a crossing at right angles were both let in)
    for (const c of L) { const B = c.ywO4 || (c.ywO4 = new Float32Array(4)), h = c.len / 2 + 6; B[0] = B[2] = 1e9; B[1] = B[3] = -1e9; for (let i = 0; i < c.ywN * 4; i += 4) { const x = c.ywQ[i], z = c.ywQ[i + 1]; B[0] = Math.min(B[0], x - h); B[1] = Math.max(B[1], x + h); B[2] = Math.min(B[2], z - h); B[3] = Math.max(B[3], z + h); } }
    const near = (a, b) => { const p = a.ywO4, q = b.ywO4; return Math.abs(a.y - b.y) < 8 && !!q && p[0] < q[1] && q[0] < p[1] && p[2] < q[3] && q[2] < p[3]; }, A = L.filter(c => c.ywP);
    for (const c of A) { c.ywK = L.filter(k => k !== c && near(c, k)); c.ywX = c.ywJ = 0; }
    // the places where its way crosses another's (not where the two go the same way, one behind the other): a bit for each pose
    for (const c of A) for (const k of c.ywK) if (k.ywP) for (let i = 0; i < c.ywN; i++) if (!(c.ywX >> i & 1) && this.nigh(c, i, k)) for (let j = 0; j < k.ywN; j++) {
      if (c.ywQ[i * 4 + 2] * k.ywQ[j * 4 + 2] + c.ywQ[i * 4 + 3] * k.ywQ[j * 4 + 3] < .8 && this.touch(c, i, k, j)) { c.ywX |= 1 << i; break; }
    }
    // …and the crossings of the net of streets, whoever is there now: a car that stops in one is in the way of the next that comes
    for (const c of A) if (c.ywH) { for (const q of c.ywH) for (let i = 0; i < c.ywN; i++) { const e = c.route.s + i * c.ywD, h = c.len / 2 + 1; if (e + h > q[0] && e - h < q[1]) c.ywJ |= 1 << i; } c.ywX |= c.ywJ; }
    for (const c of A) { let i = 1; while (i < c.ywN && !(c.ywX >> i & 1)) i++; c.ywO = i >= c.ywN ? 1e3 - c.ywW * .5 : c.ywI ? -1e6 + i : i * c.ywD / Math.max(5, c.v) - c.ywW * .5; }
    for (const c of A) if (c.ywU) { if (A.some(k => k.ywA === c && !this.after(k, c))) c.ywU = 1;   // (who waited for whom a moment ago: it is worked out anew below)
      else if ((c.ywU -= every) < .01) c.ywU = 0; }
    // (who stands on the ground of one that waits longer than itself goes in its place, for that one cannot go before it: priority inheritance, as in PIBT.
    // Two at right angles waited like that, the first in line for the body of the other one, and that one because the first was next)
    for (const c of A) for (let b = c, i = 0; i < 6 && b.ywW > YIELD.wait; i++) { const k = b.ywA; if (!k || !k.ywP || k.ywI || k.ywU || k.v > 1 || k.ywO < c.ywO || !this.touches(b, k)) break; k.ywO = c.ywO - .01; b = k; }
    A.sort((a, b) => a.ywO - b.ywO || a.seed - b.seed); const W = [];   // (W: those who have waited for one that crosses, and go next)
    for (const c of A) {
      const F = c.ywK.filter(k => !(c.ywZ && c.ywZ.includes(k)) && !this.inWay(c, k) && !(k.ywP && this.leads(c, k)));
      const H = c.ywI ? W : W.filter(k => !this.touches(k, c));   // (who is on the ground of one that waits already goes on, out of its way)
      const V = new Set(F.filter(k => k.ywP && this.zip(c, k)));   // (those abreast that go in first where the lanes become one: the ground before them is theirs as far as they look)
      // (those that drive on before it on its own way: what counts of them is where they come to rest, not where they are now. So a row goes through a corner
      // on one another's heels, as through any road works with one lane, and the next one is not let in when the first is out of it at the far end)
      const D = new Set(F.filter(k => k.ywP && !V.has(k) && !k.ywU && k.v > 1 && this.leads(k, c)));
      const g0 = c.ywG, was = c.ywR === c.route ? c.yw1 : null; let g = g0, by = null;
      for (let i = g + 1; i < c.ywN && !by; i++) {
        for (const k of F) { if (!this.nigh(c, i - .5, k)) continue; for (let j = D.has(k) ? k.ywG : 0, m = V.has(k) ? k.ywN - 1 : k.ywG; j <= m; j++) if (this.touch(c, i, k, j, c.ywW > YIELD.wait)) { by = k; break; } if (by) break; }
        if (!by && !c.ywI) for (const k of H) if (this.nigh(c, i, k) && c.ywK.includes(k) && !(c.ywZ && c.ywZ.includes(k))) { for (let j = 0; j < k.ywN; j++) if (this.touch(c, i, k, j)) { by = k; break; } if (by) break; }
        if (!by) g = i;
      }
      // it stops before a crossing it cannot leave; one that was let in goes on as far as it can. (Crossing after crossing as far as it
      // looks, all of it free: it is let in. A long body has no place to stop between two of them, and waited there for good)
      let lt = g0; if (c.ywI) { while (lt < g && c.ywX >> lt & 1) lt++; }   // (the end of the crossing it is in; the next one is asked for like any)
      if (g < YIELD.max - 1 && (by || !c.ywS)) { const X = by ? c.ywX : c.ywJ; while (g > lt && X >> g & 1) g--; }
      // (nor does it go into the ground of one whose way it shuts there and that stands on its own way further on: it could not leave it, and that one could not either.
      // It followed the car ahead into a long corner, past the nose of one that waited in it: seen only when the one ahead was gone, and one of the two had to back out.
      // The same for the one it is stopped by now, when it is let into one crossing and the ground of the next, held by another, begins with no room between them)
      if (g > g0) for (const k of F) if (k.ywP && (k === by || Math.abs(k.v) < 1) && !D.has(k) && !this.along(c, k) && !this.leads(k, c)) {
        let e = k === by ? g : g0 + 1; if (k !== by) while (e < c.ywN && !this.touch(c, e, k, 0, c.ywW > YIELD.wait)) e++; if (e >= c.ywN) continue;
        const m = i => { if (this.nigh(c, i, k)) for (let j = 0; j < k.ywN; j++) if (this.touch(c, i, k, j)) return true; return false; }; if (m(g0)) continue;
        while (e > g0 && m(e)) e--; if (e < g) { g = e; by = by || k; } }
      // (one that stands in a crossing and cannot get out of it now, for another one was let in and comes: it stays as it stands. It crept on to the very edge
      // of the ground of that one, shut the way out for both, and one of them had to roll back through the whole crossing)
      if (by && c.ywI && g > g0 && g < lt + 1 && c.ywX >> g & 1 && by.ywI && by.v > 1 && !this.along(c, by)) g = g0;
      c.ywI = (c.ywI || g > g0) && !!(c.ywX & (1 << g + 1) - 1); c.ywG = g; c.ywC = by; c.ywB = 0; c.ywR = c.route; if (c.ywU) { g = c.ywG = 0; c.ywI = !!(c.ywX & 1); c.ywB = A.some(k => k.ywA === c && !this.after(k, c) && this.touches(k, c)) ? 1 : 0; }
      // (a row that crosses or comes in from the side, each on the heels of the one before, is let in one after another as long as it lasts, and who waits
      // for it is first in line every time and never gets the ground: after YIELD.wait seconds nobody else is let into the ground it wants)
      if (by && !c.ywI && !c.ywU && c.ywW > YIELD.wait && by.ywP && (by.v > 1 || !by.ywI && !by.ywU)) W.push(c);
      const to = c.route.s + Math.max(0, g * c.ywD - 1); c.ywE = c.route.s + g * c.ywD; c.yw1 = g >= c.ywN - 1 ? null : g > g0 || was == null ? to : Math.min(to, was);   // (nothing new is given: it stops where it was going to)
      // one ahead that brakes harder than it thought, or came in between: it stops short of where that one will come to rest
      for (const k of c.ywK) if (!(c.ywZ && c.ywZ.includes(k)) && (this.along(c, k) || D.has(k)) && !this.after(k, c)) for (let i = 1; i <= (D.has(k) ? g : g0); i++) if (this.touch1(c, i, k, k.ywA0, 1) && !this.touch1(c, 0, k, k.ywA0, 1)) { c.ywC = c.ywC || k; c.yw1 = Math.min(c.yw1 == null ? 1e9 : c.yw1, c.route.s + Math.max(0, (i - 1) * c.ywD - 1)); break; }
    }
    // (who backs up with a queue behind it: the queue backs up too)
    for (const c of A) if (c.ywU && c.ywB) for (let b = c, i = 0; i < 12 && this.roomBack(b) < 5; i++) { const k = A.find(k => k.ywC === b && !k.ywB && this.behindOf(k, b)); if (!k) break; k.ywB = 1; k.yw1 = k.route.s; b = k; }
    // a ring of bodies in one another's way: the one that has least to roll back (backFor) and the room for it backs up until the one that
    // waits for it can pass, and lets it pass; where nobody has that room the one with most of it; with no room behind anybody one of them drives by its
    // neighbour at a walk. (The one with most room was asked first: a van rolled back 55 cells across a whole crossing, with the other one at its nose,
    // that stood a cell inside the ground it wanted)
    for (const c of A) {
      if (c.ywZ && !(c.ywZ = c.ywZ.filter(k => k.route && this.cars.includes(k) && near(c, k) && (!this.along(c, k) || this.first(c, k)) && this.touches(c, k))).length) c.ywZ = null;
      if (c.ywU && c.ywW > YIELD.last) { c.ywU = c.ywB = c.ywW = 0; const k = A.find(k => k.ywC === c && !this.along(k, c)); if (k) (k.ywZ = k.ywZ || []).push(c); continue; }   // (it cannot back up)
      if (c.ywV > 0) c.ywV -= every;   // (it has just backed up, and that did not help)
      if (c.ywW < YIELD.wait) continue;
      // (who stands in its bay stays there: one that turns in beside it with the nose brushing it held the whole street behind it for good. It
      // squeezes in, as by any other that gives no room)
      const K = c.ywC; if (K && K.route && K.route.at && K.route.visit) { if (c.ywW > YIELD.last) (c.ywZ = c.ywZ || []).push(K); continue; }
      const Q = this.ring(c); if (!Q || Q.some(k => k.ywU || Math.abs(k.v) > 1)) continue;   // (one that still drives on the ground it was given waits for nobody yet)
      let b = c, br = -1, bn = 1e9; Q.forEach((k, i) => { const r = k.ywV > 0 ? 0 : this.roomBack(k), n = r ? this.backCost(k, Q[i ? i - 1 : Q.length - 1], A, r) : 1e3; if (n < bn - .5 || n < bn + .5 && k.seed > b.seed) { b = k; br = r; bn = n; } });
      if (br > 5 || bn < 9e2) { b.ywU = 1; b.ywV = YIELD.again; } else if (this.along(c, c.ywC) ? this.first(c, c.ywC) : c.ywW > YIELD.last) (c.ywZ = c.ywZ || []).push(c.ywC);
    }
  },
  // k goes the same way right behind c: it is not in the way of c, whatever it does (measured along the mean of the two headings: of two
  // that stand in one another exactly one is behind)
  after(k, c) {
    const A = c.ywQ, B = k.ywQ, hs = A[2] + B[2], hc = A[3] + B[3], l = Math.hypot(hs, hc); if (l < 1.73) return false;   // (30 degrees each)
    const dx = B[0] - A[0], dz = B[1] - A[1], u = (dx * hs + dz * hc) / l; return (u < -.5 || u <= .5 && k.seed > c.seed) && Math.abs(dx * hc - dz * hs) / l < (c.wid + k.wid) / 2;
  },
  // the two go the same way: one follows the other, and never drives by it
  along(k, c) { return c.ywQ[2] * k.ywQ[2] + c.ywQ[3] * k.ywQ[3] > .5; },
  // k drives on before c, on the way of c: its body is on a pose of it and headed the same way there, round whatever bend
  leads(k, c) {
    const A = c.ywQ, B = k.ywQ; for (let m = 4; m < c.ywN * 4; m += 4) if (A[m + 2] * B[2] + A[m + 3] * B[3] > .8) { const dx = B[0] - A[m], dz = B[1] - A[m + 1]; if (Math.abs(dx * A[m + 2] + dz * A[m + 3]) <= c.ywD * .75 && Math.abs(dx * A[m + 3] - dz * A[m + 2]) < 6) return true; } return false;
  },
  // of two abreast that go the same way (lanes that close up beside an island, a merge) the one whose nose is ahead goes first, and the other one falls
  // in behind it, as in a zip: neither is behind the other, so each had the other in its way, and with a queue behind both they stood for good
  first(c, k) {
    const A = c.ywQ, B = k.ywQ, hs = A[2] + B[2], hc = A[3] + B[3], l = Math.hypot(hs, hc) || 1, u = ((A[0] - B[0]) * hs + (A[1] - B[1]) * hc) / l + (c.len - k.len) / 2; return u > .5 || u > -.5 && c.seed < k.seed;
  },
  // c and k are abreast and go the same way, and k goes first: c keeps out of all the ground that k wants to drive on, not only of what it was
  // given. So it stops before the wedge where two lanes become one, k has it free, and the next one of the lane of k finds the nose of c
  // ahead of its own: by turns, one from each lane (a merge behind a virtual vehicle: Uno, Sakaguchi and Tsugawa, "A merging control algorithm based on
  // inter-vehicle communication", ITSC 1999). With the ground given alone both came into the wedge, crept forward an inch by turns and
  // stood wheel to wheel until one of them backed up with its whole row: ten seconds a car
  zip(c, k) {
    if (!this.along(c, k) || this.first(c, k)) return false; const A = c.ywQ, B = k.ywQ, hs = A[2] + B[2], hc = A[3] + B[3], l = Math.hypot(hs, hc) || 1, dx = B[0] - A[0], dz = B[1] - A[1];
    return Math.abs(dx * hs + dz * hc) / l < (c.len + k.len) / 2 && Math.abs(dx * hc - dz * hs) / l > (c.wid + k.wid) / 4;
  },
  // k comes on behind c, round a bend too
  behindOf(k, c) { const A = c.ywQ, B = k.ywQ; return (B[0] - A[0]) * A[2] + (B[1] - A[1]) * A[3] < 0 && A[2] * B[2] + A[3] * B[3] > -.2; },
  // is c in front of all the ground that was given to k, or on it with k behind: then it does best to go on. (One behind that comes from
  // another street has its ground too: who drove on to that in front of it, for it was only one behind, was run into)
  inWay(c, k) {
    const A = c.ywQ, B = k.ywQ, m = k.ywG * 4, dx = B[m] - A[0], dz = B[m + 1] - A[1];
    if (A[2] * B[m + 2] + A[3] * B[m + 3] > .5 && dx * A[2] + dz * A[3] < -.5 && Math.abs(dx * A[3] - dz * A[2]) < (c.wid + k.wid) / 2) return true;
    if (this.after(k, c)) for (let j = 0; j <= k.ywG; j++) if (this.touch1(k, j, c, 0, 1)) return true; return false;
  },
  // does the body of k stand in the way of c
  touches(c, k) { for (let i = 0; i < c.ywN; i++) if (this.touch(c, i, k, 0)) return true; return false; },
  // how far k has to roll back along its way until the way of c is free of it, as far ahead as the two could meet (c looks only as far as it stops:
  // with that alone k backed up, c came on after it, and so on across the whole crossing; and its body sweeps its bends wide of its line), and what it takes to
  // stop first; 2e2: further
  backFor(k, c) {
    const P = k.route.path, M = YIELD.step, on = q => { const i = Math.max(0, Math.min(P.n - 1, Math.round(q))); return [P.x[i], P.z[i]]; }, C = { ...c, ywQ: null, ywL: null }, K = { ...k, ywQ: k.ywQ, ywB: 1 }; this.swept(C, YIELD.max * M);
    let d = 0; while (this.touches(C, K)) { d += M; if (k.route.s - d < 4 || d > 160) return 2e2; const [ax, az] = on(k.route.s - d - k.len * .3), [bx, bz] = on(k.route.s - d + k.len * .3), l = Math.hypot(bx - ax, bz - az) || 1; K.ywQ = [(ax + bx) / 2, (az + bz) / 2, (bx - ax) / l, (bz - az) / l]; }
    return d + (k.v > 0 ? k.v * k.v / 26 : 0);
  },
  // the cells rolled back in all when k backs up for c: its own (r: the room behind it), and those of the queue behind it that has to go too, less the
  // gaps in it; a thousand less the room where that room is not enough
  backCost(k, c, A, r) {
    const g = this.backFor(k, c); if (g >= 2e2) return 1e3 - r; let n = g, left = g, b = k, q = r;
    for (let i = 0; i < 12; i++) { if (q > 29 || (left -= Math.max(0, q - 1.5)) <= 0) return n; const o = b; b = A.find(k => k.ywC === o && k !== c && this.behindOf(k, o)); if (!b) break; n += left; q = this.roomBack(b); }
    return 1e3 - r;
  },
  // those who wait for one another in a ring, c among them (null: no ring)
  ring(c) { const Q = [c]; let k = c.ywC; while (k && k.ywP && Q.length < 40) { if (k === c) return Q; Q.push(k); k = k.ywC; } return null; },
});
