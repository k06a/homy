// ---------- the circus caravan ----------
// The circus comes to town and leaves it by the streets. On the Wednesday morning of its week its trucks, each towing a circus wagon,
// come in at the end of the town that looks towards the last town of the circuit, drive the streets to the ground, leave the street there
// and pull up on the ground side by side; at noon, where nobody looks, the big top stands in their place (79_circus.js). On the Monday
// morning, once the big top is down, they stand there again facing the street and leave one after another for the end of the town that
// looks towards the next town. Like the rest of the circus it is a pure function of the town and the day: the ways (Caravan.plan) and
// where rig k is at hour h (Caravan.at). Near the player a rig is a vehicle of the town (Town.addRoute 'circus': a truck towing a
// wagon, 74_town.js): its driver works the same pedals and wheel with the same physics as everybody (73_pilot.js) and keeps its distance.
// Off the street the way is found over free ground wide enough for a rig (Caravan.off): no building, thing, yard or tree trunk on it.
// n: rigs; lat: cells between them side by side; gap: seconds between rigs; v: cells/s of the timetable; arr, dep: the hours the first
// rig comes in and leaves; near: how far from the player rigs are put on the streets; clr: the half width a rig needs (half-cell nodes)
const CARAVAN = { n: 3, lat: 12, gap: 25, v: 11, arr: 8.5, dep: 10, near: 420, clr: 2.5, park: 30, fan: 18, E: 28 };
const Caravan = {
  car: [], key: null,
  reset() { this.car = []; this.key = null; },
  // the end of the town that looks towards town t: the dead end of its streets furthest out that way (where the road from there comes in)
  edge(P, net, t) {
    const s = P.s, N = net.N, E = net.E, dx = t.x - s.x, dz = t.z - s.z, dl = Math.hypot(dx, dz) || 1; let b = -1, bv = -1e9;
    for (let i = 0; i < N.length; i++) {
      const n = N[i]; if (n.g !== net.main || !n.e.length) continue; const r = Math.hypot(n.x - s.x, n.z - s.z);
      const v = ((n.x - s.x) * dx + (n.z - s.z) * dz) / dl + (n.e.length === 1 ? r * .5 : 0); if (v > bv) { bv = v; b = i; }
    }
    if (b < 0) return null; const ei = N[b].e[0], e = E[ei]; return { e: ei, t: e.a === b ? 0 : 1, x: N[b].x, z: N[b].z };
  },
  // the points of the main streets nearest to the ground, a street a car can take (wider than a lane), nearest first
  gates(P, net, x, z) {
    const N = net.N, E = net.E, L = [];
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = N[e.a], B = N[e.b]; if (A.g !== net.main || e.w < 3.5 || e.len < 12) continue;
      const hx = B.x - A.x, hz = B.z - A.z, t = clamp(((x - A.x) * hx + (z - A.z) * hz) / (hx * hx + hz * hz || 1), .1, .9), px = A.x + hx * t, pz = A.z + hz * t;
      L.push({ e: i, t, x: px, z: pz, d: Math.hypot(px - x, pz - z) });
    }
    L.sort((a, b) => a.d - b.d); const out = []; for (const g of L) { if (g.d > 260 || out.length >= 4) break; if (out.every(q => Math.hypot(q.x - g.x, q.z - g.z) > 30)) out.push(g); }
    return out;
  },
  // ---- the way off the street: from street point g to point (ex, ez) on the ground over free ground as wide as a rig; [x, z, …] or null ----
  off(P, g, ex, ez) {
    const S = P.S, m = P.m, W = Math.ceil(S / 2), open = new Uint8Array(W * W);
    const GO = 1 << 0 | 1 << SM.FIELD | 1 << SM.FIELD2 | 1 << SM.PARK | 1 << 13 | 1 << SM.ROAD | 1 << SM.LINE | 1 << SM.LOT | 1 << SM.PLAZA | 1 << SM.WALK | 1 << SM.PATH;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const v = m[Math.min(S - 1, 2 * z) * S + Math.min(S - 1, 2 * x)]; if (GO >> v & 1) open[z * W + x] = 1; }
    const busy = (x0, z0, x1, z1) => { for (let z = Math.max(0, (z0 - P.oz) >> 1); z <= Math.min(W - 1, (z1 - P.oz) >> 1); z++) for (let x = Math.max(0, (x0 - P.ox) >> 1); x <= Math.min(W - 1, (x1 - P.ox) >> 1); x++) open[z * W + x] = 0; };
    for (const b of P.boxes) if (b[4] < P.s.y + 40) busy(b[0] - 1, b[2] - 1, b[3] + 1, b[5] + 1);
    for (const b of P.bld) for (const v of b.vols) busy(v.x0 - 2, v.z0 - 2, v.x1 + 2, v.z1 + 2);
    for (const t of P.trees) busy(t.x - 2, t.z - 2, t.x + 2, t.z + 2);
    const D = Settle.room(open, W), node = (x, z) => clamp(Math.round((z - P.oz - 1) / 2), 0, W - 1) * W + clamp(Math.round((x - P.ox - 1) / 2), 0, W - 1);
    const a = node(g.x, g.z), b = node(ex, ez), ax = a % W, az = (a / W) | 0;
    // a rig keeps its half width clear of everything; by the street it may squeeze (the street itself is narrow by the kerbs)
    const pass = q => open[q] && (D[q] >= CARAVAN.clr || Math.hypot(q % W - ax, ((q / W) | 0) - az) <= 6);
    if (!pass(a) || !pass(b)) return null;
    const from = new Int32Array(W * W).fill(-1), Q = new Int32Array(W * W); let h = 0, t = 0; Q[t++] = a; from[a] = a;
    const NB = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1];
    while (h < t && from[b] < 0) { const q = Q[h++], x = q % W; for (const d of NB) { const o = q + d, ox = o % W; if (o < 0 || o >= W * W || Math.abs(ox - x) > 1 || from[o] >= 0 || !pass(o)) continue; from[o] = q; Q[t++] = o; } }
    if (from[b] < 0) return null;
    const seq = []; for (let q = b; ; q = from[q]) { seq.push(q); if (q === a) break; } seq.reverse();
    // pulled straight: from each corner to the furthest node of the way seen over passable ground
    const see = (p, q) => { const px = p % W, pz = (p / W) | 0, qx = q % W, qz = (q / W) | 0, k = Math.ceil(Math.hypot(qx - px, qz - pz) * 2); for (let i = 1; i < k; i++) { if (!pass(Math.round(pz + (qz - pz) * i / k) * W + Math.round(px + (qx - px) * i / k))) return false; } return true; };
    const X = q => (q % W) * 2 + 1 + P.ox, Z = q => ((q / W) | 0) * 2 + 1 + P.oz, out = [g.x, g.z];
    for (let i = 0; i < seq.length - 1;) { let j = seq.length - 1; while (j > i + 1 && !see(seq[i], seq[j])) j--; if (j < seq.length - 1) out.push(X(seq[j]), Z(seq[j])); i = j; }
    out.push(ex, ez); return out;
  },
  // ---- the ways of a town: { n: rigs, A: [{ p: [x, z, …], s: where on it the truck stops (set by Caravan.path) }], B: the ways out, u, v } ----
  plan(P) {
    if (P.cv !== undefined) return P.cv; P.cv = null;
    const s = P.s, cs = Circus.site(P), T = P.L && P.L.T; if (!cs || !T || typeof Urban === 'undefined' || !P.rd || !P.rd.length) return null;
    const net = Urban.net(P); if (!net || !net.E.length) return this.no = 'net', null;
    const L = Circus.towns(T, s).list, n = L.length, i = L.findIndex(t => t.gx === s.gx && t.gz === s.gz);
    const prev = n > 1 && i >= 0 ? L[(i - 1 + n) % n] : { x: s.x - 1, z: s.z }, next = n > 1 && i >= 0 ? L[(i + 1) % n] : { x: s.x + 1, z: s.z };
    const gin = this.edge(P, net, prev), gout = this.edge(P, net, next); if (!gin || !gout) return this.no = 'edge', null;
    for (const g of this.gates(P, net, cs.x, cs.z)) {
      // the rigs come onto the ground from the side of that street and stand side by side across it
      let ux = g.x - cs.x, uz = g.z - cs.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul; const vx = uz, vz = -ux;
      const at = (f, o) => [cs.x + ux * f + vx * o, cs.z + uz * f + vz * o], E = at(CARAVAN.E, 0);
      const off = this.off(P, g, E[0], E[1]); if (!off) continue;
      const wi = Urban.way(P, gin, g), wo = Urban.way(P, g, gout); if (!wi || !wo) continue;
      const li = Urban.lane(wi, null, null, P), lo = Urban.lane(wo, null, null, P); if (!li || !lo) continue;
      const back = []; for (let k = off.length - 2; k >= 0; k -= 2) back.push(off[k], off[k + 1]);
      // in: the street, the way off it, then each rig to its own row (the outer rows first, the middle one last, so nobody crosses a rig
      // standing there); out: the middle row first, then the outer ones, into the way back to the street and on to the end of the town
      const ROW = [-1, 1, 0], OUT = [0, -1, 1], A = [], B = [];
      for (let k = 0; k < CARAVAN.n; k++) {
        const o = ROW[k] * CARAVAN.lat, f = at(CARAVAN.fan, o), q = at(-CARAVAN.park, o), r = at(-CARAVAN.park - 60, o);
        A.push({ p: [...li.p, ...off.slice(2), ...f, ...q, ...r], stop: at(-CARAVAN.park + 11.5, o), o0: li.p.length - 2, o1: li.p.length + off.length + 2 });   // o0…o1: off the street
        const o2 = OUT[k] * CARAVAN.lat, b0 = at(-CARAVAN.park, o2), b1 = at(CARAVAN.fan - 2, o2);
        B.push({ p: [...b0, ...b1, ...back, ...lo.p.slice(2)], stop: at(CARAVAN.park - 11.5 - 4, o2), o0: 0, o1: 4 + back.length });
      }
      return P.cv = { n: CARAVAN.n, A, B, u: [ux, uz], g };
    }
    return this.no = 'ground', null;
  },
  // a way as a path of the town's vehicles (74_town.js), and where on it the truck stands
  path(w) {
    if (w.P) return w.P; const P = w.P = Town.pathOf(w.p); P.rd = { town: 1 }; P.vl = 18;
    let b = 0, bd = 1e9; for (let i = 0; i < P.n; i++) { const d = Math.hypot(P.x[i] - w.stop[0], P.z[i] - w.stop[1]); if (d < bd) { bd = d; b = i; } } w.s = b; return P;
  },
  // ---- the timetable: rig k at hour h of day D: null (not in town) or { w: the way, s: how far along it (cells; Infinity: at its stop), go } ----
  at(P, D, h, k) {
    const q = Circus.here(P, D); if (!q || (q.d !== 0 && q.d !== 5)) return null; const cv = this.plan(P); if (!cv) return null;
    const g = k * CARAVAN.gap / HOUR_S;
    if (q.d === 0) { const t0 = CARAVAN.arr + g; return h < t0 || h >= 12 ? null : { w: cv.A[k], s: (h - t0) * HOUR_S * CARAVAN.v, go: 0 }; }
    const t0 = CARAVAN.dep + g; if (h < 9) return null; return { w: cv.B[k], s: h < t0 ? 0 : (h - t0) * HOUR_S * CARAVAN.v, go: 1, wait: Math.max(0, (t0 - h) * HOUR_S) };
  },
  // ---- the moment: the rigs near the player (from Circus.tick); free — the ground is clear of the big top ----
  tick(dt, p, P, D, h, free) {
    if (typeof Town === 'undefined' || !Town.addRoute || !Town.cars) return;
    if (P.cv === undefined && typeof Urban !== 'undefined' && Urban.wait(P)) return;   // (the net of the town is still being made: Urban.soon)
    const key = P.s.seed + ':' + D; if (key !== this.key) { this.clear(); this.key = key; }
    const cam = Walk.cam, seen = (x, z) => Math.hypot(x - p.x, z - p.z) < 160 && cam && cam.boxVisible && cam.boxVisible(x - 25, P.s.y, z - 25, x + 25, P.s.y + 16, z + 25);
    for (let k = 0; k < CARAVAN.n; k++) {
      let c = this.car[k]; if (c && Town.cars.indexOf(c) < 0) c = this.car[k] = null;
      if (c && c.route && c.route.at && (c.route.stops[c.route.i] || 0).end && !seen(c.x, c.z)) { Town.cars.splice(Town.cars.indexOf(c), 1); continue; }   // on its way to the next town
      const a = free ? this.at(P, D, h, k) : null;
      if (c || !a) continue;
      const path = this.path(a.w), s0 = a.go ? a.w.s : 40, s = Math.min(a.go ? path.n - 40 : a.w.s, s0 + a.s); if (a.go && s >= path.n - 40) continue;
      const x = path.x[s | 0], z = path.z[s | 0], d = Math.hypot(x - p.x, z - p.z, (p.y - P.s.y) * .7); if (d > CARAVAN.near) continue;
      if (d < 40 || seen(x, z)) continue;   // it comes where nobody looks
      if (Town.cars.some(o => !o.circus && o.units.some(u => Math.hypot(u.x - x, u.z - z) < 30))) continue;   // nor on top of somebody
      // on the way in it stops on its row for good; on the way out it waits on its row for its turn
      // (out of town it stands at the end of its way until nobody looks: the road on to the next town is not part of the town)
      c = Town.addRoute('circus', path, s, a.go ? (a.wait > 0 ? [{ s: s + .3, t: a.wait, pause: 1 }] : []).concat([{ s: path.n - 36, t: 1e9, pause: 1, end: 1 }]) : [{ s: a.w.s, t: 1e9, pause: 1 }], { seed: (P.s.seed ^ 0xca7a0 ^ k * 977) >>> 0, col: ['#e43b44', '#3a5fa8', '#e8a33a'][k % 3], wcol: ['#e43b44', '#3a5fa8', '#2f8a4a'][(k + 1) % 3] });
      if (!c) continue; c.rdn = 1; c.circus = 1; this.car[k] = c; if (!a.go && s >= a.w.s - 1) c.v = 0;
    }
  },
  // the rigs that stand on the ground or drive (the big top waits for them to go)
  any() { return this.car.some(c => c && Town.cars.indexOf(c) >= 0); },
  // gone where nobody looks: the big top comes in their place
  clear() { for (const c of this.car) if (c) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } this.car = []; },
};
