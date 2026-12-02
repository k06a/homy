// ---------- the travelling circus ----------
// A circus tours the towns of a region (CIRCUS.reg × CIRCUS.reg settlement cells): one town a week, round the region in the order of their
// angle about its middle. Like the rest of town life (79_fest.js) it is a pure function of the world and the day, nothing is stored:
//   1. the circuit (Circus.towns): the towns of the region, from the settlement cells alone (no plans needed);
//   2. the week (Circus.here): which town has it; a circus week starts on a Wednesday: the caravan comes in that morning, the big top is
//      up by noon, the first show is that evening, shows every afternoon and evening, three on the weekend; on Monday morning it is
//      taken down and on Tuesday the road is empty (the caravan is on its way to the next town of the circuit);
//   3. the ground (Circus.site): the widest free ground of the town (bare land, a field, a lawn) inside its levelled disc, away from
//      buildings, things and tree crowns; a town with none has no circus that week (the caravan passes by);
//   4. the people: the row 'circus' of FOLK_DO; a resident picks one show and a seat round the ring (Circus.spot);
//   5. the moment, near the player (Circus.tick, from Fest.tick): the big top, the wagons, the animals in their pen; during a show the
//      ringmaster, a clown juggling, horses running round the ring and a march; it all comes and goes only where nobody looks.
// worlds since GENV.gw CIRCUS_GW: a town keeps the ground of its circus free of wild plants (Settle.keep → Circus.keep); older worlds have no circus
const CIRCUS_GW = 45;
const CIRCUS = { reg: 3, room: 36, tent: 31, ring: 9, seat: [14, 25], show: 1.25, R: 420, sound: 40 };
(() => {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('circus', '🎪', tr('идёт в цирк', 'is going to the circus'), { at: 'circus', per: 2.2, h: [11.5, 21], d: [1.3, 1.4], we: 1.6, kid: 2.5, t: 'soc', pri: 4 });
})();

const Circus = {
  units: [], o: null, s: null, tc: new Map(),
  reset() { this.units = []; this.o = null; this.s = null; if (typeof Caravan !== 'undefined') Caravan.reset(); },
  // ---- 1. the circuit of the region of town s: { list: towns round the middle of the region, off: where the round starts } ----
  towns(T, s) {
    const n = CIRCUS.reg, rx = Math.floor(s.gx / n), rz = Math.floor(s.gz / n), key = rx + ',' + rz; let c = this.tc.get(key); if (c && c.T === T) return c;
    const list = [], mx = (rx + .5) * n * ST_G, mz = (rz + .5) * n * ST_G;
    for (let gz = rz * n; gz < (rz + 1) * n; gz++) for (let gx = rx * n; gx < (rx + 1) * n; gx++) { const t = Settle.cell(T, gx, gz).s; if (t && t.kind >= 1) list.push(t); }
    list.sort((a, b) => Math.atan2(a.z - mz, a.x - mx) - Math.atan2(b.z - mz, b.x - mx));
    c = { T, list, off: Math.floor(hash2(rx, rz, 7919) * 64) }; if (this.tc.size > 32) this.tc.clear(); this.tc.set(key, c); return c;
  },
  // ---- 2. the week: { W, d: the day of the circus week (0 Wednesday … 6 Tuesday) } when the circus is in town on day D, else null ----
  week(D) { const W = Math.floor((D - 2) / 7); return { W, d: D - 2 - W * 7 }; },
  here(P, D) {
    const s = P.s, T = P.L && P.L.T; if (!s || !s.kind || !T) return null;
    const c = this.towns(T, s), n = c.list.length; if (!n) return null; const q = this.week(D), t = c.list[(((q.W + c.off) % n) + n) % n];
    return t.gx === s.gx && t.gz === s.gz && this.site(P) ? q : null;
  },
  // the start hours of the shows of day D (none when the circus is not in town)
  shows(P, D) { const q = this.here(P, D); if (!q || q.d > 4) return []; return q.d === 0 ? [19] : q.d >= 3 ? [12, 15.5, 19] : [15.5, 19]; },
  // the big top stands: from noon of the first day to the morning of the sixth
  up(P, D, h) { const q = this.here(P, D); return !!q && (q.d === 0 ? h >= 12 : q.d < 5 || q.d === 5 && h < 9); },
  // ---- 3. the ground: { x, z: the middle of the ring, yaw: the way in looks at the middle of the town, room, wag: wagons, pen: animals } ----
  site(P, s0) {
    if (P.cs !== undefined) return P.cs; const s = P.s || s0; if (!s) return null; P.cs = null; if ((((P.L || 0).opt || 0).gw | 0) < CIRCUS_GW) return null;
    const S = P.S, m = P.m, W = Math.ceil(S / 2), open = new Uint8Array(W * W);
    const FREE = 1 << 0 | 1 << SM.FIELD | 1 << SM.FIELD2 | 1 << SM.PARK | 1 << 13;   // bare land, fields, lawns, dirt
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const v = m[Math.min(S - 1, 2 * z) * S + Math.min(S - 1, 2 * x)]; if (FREE >> v & 1) open[z * W + x] = 1; }
    const busy = (x0, z0, x1, z1) => { for (let z = Math.max(0, (z0 - P.oz) >> 1); z <= Math.min(W - 1, (z1 - P.oz) >> 1); z++) for (let x = Math.max(0, (x0 - P.ox) >> 1); x <= Math.min(W - 1, (x1 - P.ox) >> 1); x++) open[z * W + x] = 0; };
    for (const b of P.boxes) busy(b[0] - 2, b[2] - 2, b[3] + 2, b[5] + 2);
    for (const b of P.bld) for (const v of b.vols) busy(v.x0 - 3, v.z0 - 3, v.x1 + 3, v.z1 + 3);
    for (const t of P.trees) { const r = Math.max(3, Math.round(t.H * .35)); busy(t.x - r, t.z - r, t.x + r, t.z + r); }
    const D = Fest.room(open, W), X = q => (q % W) * 2 + 1 + P.ox, Z = q => ((q / W) | 0) * 2 + 1 + P.oz;
    let b = -1, bv = -1e9;
    for (let q = 0; q < D.length; q++) {
      if (D[q] * 2 < CIRCUS.room) continue; const x = X(q), z = Z(q), r = Math.hypot(x - s.x, z - s.z), room = Math.min(D[q] * 2, s.R + 6 - r); if (room < CIRCUS.room) continue;
      const v = Math.min(room, CIRCUS.room + 14) - r * .03 + hash2(q, s.seed & 0xffff, 7) * 2; if (v > bv) { bv = v; b = q; }
    }
    if (b < 0) return null;
    const x = X(b), z = Z(b), yaw = Math.atan2(s.x - x, s.z - z), room = D[b] * 2, at = (a, r) => [x + Math.sin(a) * r, z + Math.cos(a) * r];
    // free ground for something of radius r: room round it, and all of it on the levelled disc
    const ok = (px, pz, r) => { const i = Math.round((px - P.ox - 1) / 2), j = Math.round((pz - P.oz - 1) / 2); return i >= 0 && j >= 0 && i < W && j < W && D[j * W + i] * 2 >= r + 3 && Math.hypot(px - s.x, pz - s.z) + r <= s.R + 6; };
    // the wagons in an arc round the big top, the pen of the animals on another side: on whichever sides the ground is free
    const wag = [], pen = [], R = RNG((s.seed ^ 0xc12c05) >>> 0), kinds = ['elephant', 'zebra', 'zebra', 'llama', 'camel'], cols = ['#e43b44', '#3a5fa8', '#2f8a4a', '#e8a33a'];
    const arc = (c, n, rr, sp, r) => { const L = []; for (let k = 0; k < n; k++) { const a = yaw + c + (k - (n - 1) / 2) * sp, [px, pz] = at(a, rr); if (ok(px, pz, r)) L.push({ x: px, z: pz, a }); } return L; };
    const sides = [Math.PI, Math.PI * .75, -Math.PI * .75, Math.PI / 2, -Math.PI / 2], score = c => arc(c, 5, CIRCUS.tent + 13, .42, 8).length;
    let cw = sides[0]; for (const c of sides) if (score(c) > score(cw)) cw = c;
    for (const q of arc(cw, 5, CIRCUS.tent + 13, .42, 8)) wag.push({ x: q.x, z: q.z, yaw: q.a + Math.PI / 2, col: R.pick(cols) });
    let cp = null, best = 0; for (const c of sides) { if (Math.abs(Math.atan2(Math.sin(c - cw), Math.cos(c - cw))) < 1) continue; const n = arc(c, 5, CIRCUS.tent + 11, .3, 6).length; if (n > best) { best = n; cp = c; } }
    if (cp != null) arc(cp, 5, CIRCUS.tent + 11, .3, 6).forEach((q, k) => pen.push({ x: q.x, z: q.z, yaw: R() * TAU, id: kinds[k] }));
    return P.cs = { x, z, yaw, room, wag, pen };
  },
  // the ground stays free of wild plants: the big top, its wagons and its pen (Land.gen asks for each 16×16 column block of a town)
  keep(P, s, X0, Z0, kp) {
    const cs = this.site(P, s), y = s.y; if (!cs || Math.abs(cs.x - X0 - 8) > CIRCUS.tent + 40 || Math.abs(cs.z - Z0 - 8) > CIRCUS.tent + 40) return;
    const L = [[cs.x, cs.z, CIRCUS.tent + 4], ...cs.wag.map(w => [w.x, w.z, 8]), ...cs.pen.map(a => [a.x, a.z, 6])];
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) { const x = X0 + i + .5, z = Z0 + k + .5; for (const q of L) if ((x - q[0]) ** 2 + (z - q[1]) ** 2 < q[2] * q[2]) { kp[k << 4 | i] = Math.max(kp[k << 4 | i], y + 60); break; } }
  },
  // ---- 4. a seat round the ring for one of the shows of day D (the arbiter of the day picks the resident's hours from hr) ----
  spot(P, ag, D) {
    const L = this.shows(P, D); if (!L.length) return null; const cs = P.cs, h = ag.hh.home;
    if (Math.hypot(cs.x - h.x, cs.z - h.z) > P.s.R * 2.2) return null;
    const t = L[Math.floor(hash2(ag.i, D, 4201) * L.length) % L.length];
    // all round the ring but the way in; nearer or further back by who they are
    const a = cs.yaw + .6 + hash2(ag.i, D, 4203) * (TAU - 1.2), r = CIRCUS.seat[0] + hash2(ag.i, D, 4207) * (CIRCUS.seat[1] - CIRCUS.seat[0]);
    const x = cs.x + Math.sin(a) * r, z = cs.z + Math.cos(a) * r;
    const fx = Math.sin(cs.yaw), fz = Math.cos(cs.yaw), bk = { x: cs.x + fx * (CIRCUS.tent + 12) + fz * 14, z: cs.z + fz * (CIRCUS.tent + 12) - fx * 14, yaw: cs.yaw };   // bikes in a row beside the way in
    return { x, z, nm: '🎪 ' + tr('цирк', 'the circus'), hr: [t - .3, t + CIRCUS.show + .05], fy: Math.atan2(cs.x - x, cs.z - z), circus: cs, bk };
  },
  // ---- 5. the moment ----
  tick(dt, p, P, D, h, y, unseen, out) {
    if (P.s !== this.s) { this.s = P.s; this.o = null; }
    const cs = P.cs !== undefined ? P.cs : this.site(P); if (!cs) { this.o = null; return; }
    const far = Math.hypot(cs.x - p.x, cs.z - p.z), cv = typeof Caravan !== 'undefined';
    if (cv && far < CIRCUS.R + 400) Caravan.tick(dt, p, P, D, h, !this.o);   // the trucks and wagons come in and leave by the streets (79_caravan.js)
    if (far > CIRCUS.R) { this.o = null; return; }
    const want = this.up(P, D, h), R = CIRCUS.tent + 6, hid = !Walk.cam || !Walk.cam.boxVisible || !Walk.cam.boxVisible(cs.x - R, y, cs.z - R, cs.x + R, y + 50, cs.z + R);
    if (want !== !!this.o && hid) { if (want && cv) Caravan.clear(); this.o = want ? this.make(P, cs, y) : null; }   // the big top stands where the rigs stood
    const o = this.o; if (!o) return;
    for (const u of o.u) out.push(u);
    // the show: the ringmaster, a clown, horses round the ring, the march
    const t = this.shows(P, D).find(t => h >= t && h < t + CIRCUS.show), on = t != null;
    if (on !== o.on && (hid || unseen(cs.x, cs.z))) o.on = on;
    if (!o.on) return;
    for (const u of o.act) out.push(u);
    const s = Life.T * HOUR_S, fx = Math.sin(cs.yaw), fz = Math.cos(cs.yaw);
    o.rm.x = cs.x - fx * 4; o.rm.z = cs.z - fz * 4; o.rm.yaw = cs.yaw; o.rm.inst.arms = Math.floor(s / 6) % 3 === 0 ? 15 : 10;
    o.cl.x = cs.x + fx * 3 + fz * 2; o.cl.z = cs.z + fz * 3 - fx * 2; o.cl.yaw = cs.yaw; o.cl.inst.arms = 11;
    o.hs.forEach((u, i) => { const a = s * .55 + i * Math.PI, r = CIRCUS.ring - 2.5; u.x = cs.x + Math.sin(a) * r; u.z = cs.z + Math.cos(a) * r; u.yaw = a + Math.PI / 2; u.gait = 1.6; });
    o.cl.balls.forEach((b, i) => { const ph = (s * 1.6 + i / 3) % 1, k = i % 2 ? 1 : -1; b.x = o.cl.x + Math.cos(cs.yaw) * k * (1.4 - 2.8 * ph); b.z = o.cl.z - Math.sin(cs.yaw) * k * (1.4 - 2.8 * ph); b.y = y + 8 + 6 * Math.sin(Math.PI * ph); });
    Fest.tune(o.band, { x: cs.x, y, z: cs.z }, dt, p);
  },
  make(P, cs, y) {
    const fx = Math.sin(cs.yaw), fz = Math.cos(cs.yaw), u = [], seed = (P.s.seed ^ 0xc12c05) >>> 0;
    const tent = Fest.prop('circus_tent', cs.x + fx * 3.5, y, cs.z + fz * 3.5, cs.yaw); if (tent) { tent.circus = 1; u.push(tent); }   // (the ring is 14 voxels behind the middle of the model)
    for (const w of cs.wag) { const c = Fest.prop('circus_wagon', w.x, y, w.z, w.yaw, w.col); if (c) { c.circus = 1; u.push(c); } }
    for (const a of cs.pen) { const c = Fest.prop(a.id, a.x, y, a.z, a.yaw); if (c) { c.circus = 1; u.push(c); } }
    const rm = Fest.person(seed, 2, '#b8372c', '#1b1b1f', '#1b1b1f'), cl = Fest.person(seed + 1, 3, '#fee761', '#3a5fa8', '#e43b44');
    rm.circus = cl.circus = 1; rm.y = cl.y = y; cl.balls = [];
    for (let i = 0; i < 3; i++) { const b = Fest.prop('prop_jball', cs.x, y, cs.z, 0, ['#e43b44', '#fee761', '#3fa7f5'][i]); if (b) cl.balls.push(b); }
    const hs = []; for (let i = 0; i < 2; i++) { const c = Fest.prop('horse', cs.x, y, cs.z, 0, ['#f4f1ea', '#2a2a30'][i]); if (c) { c.circus = 1; hs.push(c); } }
    return { u, rm, cl, hs, act: [rm, cl, ...cl.balls, ...hs], on: false, band: { r: { inst: 'accordion', tune: 0 }, N: Fest.notes(CIRCUS_MARCH) } };
  },
  tap(c) {
    const w = Walk.w, s = w && Settle.at(w.T, c.x, c.z), P = s && Settle.plan(w, s), L = P ? this.shows(P, Folk.dayN()) : [], hm = t => Math.floor(t) + ':' + String(Math.round(t % 1 * 60)).padStart(2, '0');
    Sfx.play('hi', c); return toast('🎪 ' + tr('Цирк приехал!', 'The circus is in town!') + (L.length ? ' ' + tr('Представления сегодня:', 'Shows today:') + ' ' + L.map(hm).join(', ') : ''), 2400);
  },
};
// a march for the band of the circus (78_jam.js steps of a major key, '-' longer)
const CIRCUS_MARCH = '0-2-4-4-5-4-2-0-1-1-3-3-2-1-0---4-4-6-6-7-6-5-4-3-3-2-1-0---';
