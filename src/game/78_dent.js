// ---------- dents in the vehicles: the body gives where the blow lands, as deep as its energy goes ----------
// Anton: dents on cars on whichever side takes the blow. Every blow a vehicle takes (a wall, a post, another vehicle, lying down on its
// side after a roll, a blast) is one call of blow(): the point of the contact, the inward normal there, the energy along that normal. The
// energy becomes a depth the way a crumple zone takes it: ½·k·x² = E, so x = √(2E/k), and a narrow contact (a post, a corner of another car)
// is softer than a whole bumper against a wall (k grows with the share of the face that takes the blow). The dent is kept in the voxels of
// the model of that unit ([cx, cy, cz, ex, ey, ez, nx, ny, nz, d], see 59_dent.js), so it is the same for every vehicle whatever drew it: the
// cars of the generator, the bus, the tractor, the monster trucks, the three-wheelers. Blows of one crash (the moments of one ram, the
// sub-steps of one frame) join one dent that goes deeper; a unit keeps at most DENT.cap of them (a further one joins the nearest).
// The dented model is drawn from the description of the vehicle with the dents pressed in (dentModel) and replaces the unit's model while it
// is near; a far one goes back to the clean model and is drawn again when it comes near (the dents themselves stay with the unit).
// The dents are kept with the vehicle (Ent 'cars', field dn), travel over the network (the rows of the traffic and the vehicle a player rides),
// go away with an undo of the crash that made them, and a car repair shop (the 🛠️ venue of a town) beats them out: stop in front of it.
const DENT = { k: 500, min: .7, cap: 12, join: 1.4, near: 240, far: 300, max: .34, fix: 4, shop: 16 };
// k — the stiffness of a whole face of a body, kN/m (500: a car into a wall at 43 km/h is crushed by about 60 cm); min — a dent less
// deep than this (voxels) is nothing; cap — dents a unit keeps; join — seconds in which blows join one dent; near / far — cells from the player
// where a dented model is drawn / dropped again; max — the deepest a dent goes, a share of the body across it; fix — seconds a repair takes;
// shop — how near to a repair shop the vehicle has to stand
const Dent = {
  live: new Set(), q: new Map(), t: 0, n: 0, clk: 0,   // clk: the game's seconds (the frames that ran, the same headless and live)
  reset() { for (const it of this.live) it.model.free(); this.live.clear(); this.q.clear(); this.t = 0; },
  // can this unit be dented: a vehicle on wheels with a model drawn from a description (not an animal, not a big airliner)
  can(u) { const it = u && u.it, m = it && it.model; return !!(m && !m.big && u.veh && u.veh.wr && !Drive.steed(u) && this.src(it.dbase || it)); },
  // the description the model of an item is drawn from: a look of the car generator or a catalog item (a sized one too)
  src(it) {
    if (it.vn != null && CARS_N[it.id]) { const mk = CAR.make(CAR.look(it.id, it.vn)); return { id: it.id, meta: { name: 'Автомобиль', cat: 'cars', emoji: it.emoji, size: mk.size, slots: mk.slots }, fn: mk.draw }; }
    return it.def && it.def.fn ? it.def : null;
  },
  // ---- a blow ----
  // u — the unit hit, q — the contact box in its model voxels [cx, cy, cz, ex, ey, ez], n — the inward normal in the model (x across, y up,
  // z forward), E — the energy along it (kJ), wf — the share of the face that takes it. Returns the dent (or null: too weak)
  add(u, q, n, E, wf, cmd) {
    if (!(E > 0) || !this.can(u)) return null;
    const s = u.it.model.size, l = Math.hypot(n[0], n[1], n[2]); if (!(l > 0)) return null; n = n.map(v => v / l);
    const k = DENT.k * (.3 + .7 * clamp(wf, 0, 1)); let d = Math.sqrt(2 * E / k) * 20;   // metres → voxels (5 cm)
    const A = Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : 2;
    d = Math.min(d, s[A] * DENT.max); if (d < DENT.min) return null;
    // onto the face of the body: the box touches the outside of the model on the side the blow came from
    const c = [clamp(q[0], 0, s[0]), clamp(q[1], 0, s[1]), clamp(q[2], 0, s[2])], e = [Math.max(1, q[3]), Math.max(1, q[4]), Math.max(1, q[5])];
    e[A] = Math.min(e[A], 3); c[A] = n[A] > 0 ? e[A] : s[A] - e[A];
    const r1 = v => Math.round(v * 10) / 10, nd = [r1(c[0]), r1(c[1]), r1(c[2]), r1(e[0]), r1(e[1]), r1(e[2]), Math.round(n[0] * 100), Math.round(n[1] * 100), Math.round(n[2] * 100), r1(d)];
    const L = u.dn || (u.dn = []), t = this.clk;
    // a blow of the same crash at the same place joins its dent (the energies add: the depths add as squares); too many dents: the nearest one
    let J = null, jd = 1e9;
    for (const o of L) {
      const dot = (o[6] * nd[6] + o[7] * nd[7] + o[8] * nd[8]) / 1e4, gap = Math.max(0, Math.abs(o[0] - nd[0]) - o[3] - nd[3], Math.abs(o[1] - nd[1]) - o[4] - nd[4], Math.abs(o[2] - nd[2]) - o[5] - nd[5]);
      const fresh = t - (o.t || 0) < DENT.join && dot > .8 && gap < 6, dd = Math.hypot(o[0] - nd[0], o[1] - nd[1], o[2] - nd[2]) - (dot > .8 ? 1e3 : 0);
      if (fresh) { J = o; break; } if (L.length >= DENT.cap && dd < jd) { jd = dd; J = o; }
    }
    if (J) {
      const was = J.slice();
      for (let i = 0; i < 3; i++) { const lo = Math.min(J[i] - J[3 + i], nd[i] - nd[3 + i]), hi = Math.max(J[i] + J[3 + i], nd[i] + nd[3 + i]); J[i] = r1((lo + hi) / 2); J[3 + i] = r1((hi - lo) / 2); }
      J[9] = r1(Math.min(s[A] * DENT.max * 1.5, Math.hypot(J[9], nd[9]))); J.t = t;
      if (cmd) (cmd.dn || (cmd.dn = [])).push({ u, o: J, was, now: J.slice() });
    } else { nd.t = t; L.push(nd); if (cmd) (cmd.dn || (cmd.dn = [])).push({ u, o: nd }); }
    this.q.set(u, t + .06); const c0 = u.car || u; Save.touch(); Net.touch(c0); c0.dnS = (c0.dnS || 0) + 1;
    return J || nd;
  },
  // a blow given in the world: P the point of the contact, N the inward direction (unit), E kJ; lat, up — half the size of the patch across
  // the face and up it (cells). The patch is put onto the face of the body that N points into
  blow(u, P, N, E, lat, up, cmd) {
    if (!this.can(u)) return null;
    const s = u.it.model.size, sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), dx = P[0] - u.x, dz = P[2] - u.z;
    const a = dx * sn + dz * cs, b = dx * cs - dz * sn, n = [N[0] * cs - N[2] * sn, N[1], N[0] * sn + N[2] * cs];
    const q = [s[0] / 2 + b * 4, (P[1] - u.y) * 4, s[2] / 2 + a * 4, 0, up * 4, 0], A = Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2;
    q[3 + (A === 0 ? 2 : 0)] = lat * 4; if (Math.abs(n[1]) > .7) { q[3] = lat * 4; q[5] = up * 4; q[4] = 2; }
    const wf = Math.abs(n[1]) > .7 ? lat * 8 / s[2] : lat * 8 / s[A === 0 ? 2 : 0];
    return this.add(u, q, n, E, wf, cmd);
  },
  // ---- the sources of the blows ----
  // a wall, a post, a tree (Crash.hit): cells — the blocks inside the body at the pose it moves to (x, z, yaw), sg — forwards (1) or
  // backwards (-1), E — the energy the blow took (kJ). The patch is where those blocks are in each unit; the normal follows from where the patch
  // is on the body (the front, a corner, a side) and only the part of the motion along it crushes
  wall(c, cells, x, z, yaw, sg, E, cmd) {
    if (!(E > 0) || !cells.length) return;
    const sn = Math.sin(yaw), cs = Math.cos(yaw), all = [];
    for (const u of c.units) {
      if (!this.can(u)) continue;
      // the blocks by the face of the body they are at (front, back, left, right): every face that met something gets its own dent
      const s = u.it.model.size, ux = x + sn * u.off, uz = z + cs * u.off, hl = u.len / 2 + .6, hw = u.wid / 2 + .6, F = [null, null, null, null];
      for (let i = 0; i < cells.length; i += 4) {
        const dx = cells[i] + .5 - ux, dz = cells[i + 2] + .5 - uz, a = dx * sn + dz * cs, b = dx * cs - dz * sn; if (Math.abs(a) > hl || Math.abs(b) > hw) continue;
        const f = Math.abs(a) / hl >= Math.abs(b) / hw ? (a > 0 ? 0 : 1) : (b > 0 ? 2 : 3), p = [s[0] / 2 + b * 4, (cells[i + 1] + .5 - c.y) * 4, s[2] / 2 + a * 4];
        const B = F[f] || (F[f] = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], n: 0 }); B.n++;
        for (let k = 0; k < 3; k++) { if (p[k] - 2 < B.lo[k]) B.lo[k] = p[k] - 2; if (p[k] + 2 > B.hi[k]) B.hi[k] = p[k] + 2; }
      }
      for (const B of F) if (B) all.push([u, B, s]);
    }
    let tot = 0; for (const [, B] of all) tot += B.n;
    for (const [u, B, s] of all) {
      const lo = B.lo.map((v, k) => clamp(v, 0, s[k])), hi = B.hi.map((v, k) => clamp(v, 0, s[k]));
      const q = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2];
      // the outward normal of a rounded box at the patch: the front or the back where it is across the nose, a corner, a side along it
      const qx = (q[0] - s[0] / 2) / (s[0] / 2), qz = (q[2] - s[2] / 2) / (s[2] / 2), wx = Math.abs(qx) ** 4, wz = Math.max(Math.abs(qz) ** 4, .02);
      const nz = (qz ? -Math.sign(qz) : -sg) * wz, nx = -Math.sign(qx) * wx, l = Math.hypot(nx, nz), nn = [nx / l, 0, nz / l];
      const Ek = E * B.n / tot * nn[2] * nn[2], wf = Math.abs(nn[2]) > Math.abs(nn[0]) ? q[3] * 2 / s[0] : q[5] * 2 / s[2];   // the motion is along the body (z): a side that only scrapes takes little
      this.add(u, q, nn, Ek, wf, cmd);
    }
  },
  // two vehicles meet (Drive.shove): the unit u of c and the unit o of k. Once per meeting (a push that goes on is not a new blow): the energy
  // of the closing speed along the normal at the contact, with the reduced mass of the two, shared by both bodies
  meet(c, u, k, o) {
    const t = this.clk, key = o.dnW === u ? o : u.dnW === o ? u : null; if (key && t - key.dnT < .6) { key.dnT = t; return; }
    o.dnW = u; o.dnT = t;
    if (!this.can(u) && !this.can(o)) return;
    // the contact: the middle of the outline points of each inside the other
    let px = 0, pz = 0, m = 0; const pts = (A, B) => { const s = Math.sin(A.yaw), cs = Math.cos(A.yaw), na = Math.max(2, Math.ceil(A.len)), nb = Math.max(2, Math.ceil(A.wid)); for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { if (i && i < na && j && j < nb) continue; const a = A.len * (i / na - .5), b = A.wid * (j / nb - .5), x = A.x + s * a + cs * b, z = A.z + cs * a - s * b; if (Drive.inside(B, B.x, B.z, B.yaw, x, z, .3)) { px += x; pz += z; m++; } } };
    pts(u, o); pts(o, u); if (!m) return; px /= m; pz /= m;
    const vc = [Math.sin(c.yaw) * c.v, Math.cos(c.yaw) * c.v], vk = [Math.sin(k.yaw) * k.v, Math.cos(k.yaw) * k.v], mc = Vcls.get(c).m, mk = Vcls.get(k).m, mu = mc * mk / (mc + mk);
    const y0 = Math.max(c.y, k.y) + .6, y1 = Math.min(c.y + (u.ht || 6), k.y + (o.ht || 6)) * .9 + Math.max(c.y, k.y) * .1, py = (y0 + Math.max(y0 + .5, y1)) / 2, up = Math.max(.6, (y1 - y0) / 2);
    for (const [U, V] of [[o, u], [u, o]]) {
      if (!this.can(U)) continue;
      const N = this.normal(U, px, pz); if (!N) continue;
      const vs = (U === o ? (vc[0] - vk[0]) * N[0] + (vc[1] - vk[1]) * N[2] : (vk[0] - vc[0]) * N[0] + (vk[1] - vc[1]) * N[2]) / 5;   // the closing speed into this body, m/s
      if (vs <= 0) continue;
      const E = .5 * mu * vs * vs / 2, lat = Math.max(1, Math.min(V.wid, V.len) * .35);
      const d = this.blow(U, [px, py, pz], N, E, lat, up); if (d && d[9] >= 2) { Sfx.play('crash', U); (U.car || U).shake = Math.max((U.car || U).shake || 0, .8); }
    }
  },
  // the inward normal of a unit's body at a point beside it, in the world (the rounded box again)
  normal(u, x, z) {
    const s = Math.sin(u.yaw), cs = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z, a = (dx * s + dz * cs) / (u.len / 2), b = (dx * cs - dz * s) / (u.wid / 2);
    const wa = Math.abs(a) ** 4, wb = Math.abs(b) ** 4; if (wa + wb < 1e-6) return null;
    const na = -Math.sign(a) * wa, nb = -Math.sign(b) * wb, l = Math.hypot(na, nb);
    return [(s * na + cs * nb) / l, 0, (cs * na - s * nb) / l];
  },
  // tipped over (Drive.tip): it falls onto its side, the upper edge first. side — the side it lies on (+1: the model's +x side); the energy is
  // the fall of the centre of mass from where it was at the balance point to where it lies, and a little of the slide
  roll(c, side, T) {
    const u = c.units[0]; if (!this.can(u)) return;
    const s = u.it.model.size, m = Vcls.get(c).m, dh = Math.max(.3, Math.hypot(T.h, T.d) - T.d) / 5, E = m * 9.81 * dh + Vcls.energy(c, Math.abs(c.v)) * .15;
    const q = [side > 0 ? s[0] - 2 : 2, s[1] * .72, s[2] / 2, 2, s[1] * .26, s[2] * .3];
    this.add(u, q, [-side * .82, -.57, 0], E, .7);
  },
  // a blast nearby (Boom.blast): loss — the share of the mass it took, from the point (x, z)
  blast(c, x, y, z, loss, cmd) {
    for (const u of c.units) {
      if (!this.can(u)) continue;
      const dx = u.x - x, dz = u.z - z, l = Math.hypot(dx, dz); if (l < .5) continue;
      const N = [dx / l, 0, dz / l], s = Math.sin(u.yaw), cs = Math.cos(u.yaw), ext = Math.abs(N[0] * s + N[2] * cs) > .7 ? u.wid : u.len;
      this.blow(u, [x + N[0] * (l - ext / 2), u.y + (u.ht || 6) * .45, z + N[2] * (l - ext / 2)], N, Vcls.get(c).m * loss * 70 / c.units.length, ext * .4, (u.ht || 6) * .3, cmd);
    }
  },
  // ---- the undo of a crash or a blast takes its dents back (Crash.cmd, Boom: cmd.dn) ----
  undo(cmd) { for (const r of cmd.dn || []) { const L = r.u.dn; if (!L) continue; if (r.was) { r.o.splice(0, 10, ...r.was); } else { const i = L.indexOf(r.o); if (i >= 0) L.splice(i, 1); } this.q.set(r.u, 0); } },
  redo(cmd) { for (const r of cmd.dn || []) { const L = r.u.dn || (r.u.dn = []); if (r.was) r.o.splice(0, 10, ...r.now); else if (L.indexOf(r.o) < 0) L.push(r.o); this.q.set(r.u, 0); } },
  // ---- the model ----
  // the unit wears its dents (or its clean model again when it has none, or is far: off), in every look of it (Town.wear: the beacons swap two)
  bake(u, off) {
    const it0 = u.it.dbase || u.it, D = u.dn;
    if (u.it.dbase) { u.it.model.free(); this.live.delete(u.it); }
    if (off || !D || !D.length || !this.can(u)) { Town.wear(u, it0); return; }
    const def = this.src(it0); if (!def) { Town.wear(u, it0); return; }
    const glass = def.meta.slots.map(s => s[2] === 'glass'), t0 = now();
    const b = bakeItem({ id: def.id, meta: def.meta, fn: m => { def.fn(m); dentModel(m, D, glass); } });
    const it = { i: it0.i, id: it0.id, vn: it0.vn, name: it0.name, cat: it0.cat, top: it0.top, cul: it0.cul, emoji: it0.emoji, def: null, state: 2, meta: it0.meta, model: null, thumb: null, veh: it0.veh, sz: it0.sz, dbase: it0 };
    decodeItem(it, b.meta, b.chunks, true); it.model.own(); it.model.kin = it0.model.kin; it.model.hc = it0.model.hc;
    Town.wear(u, it); this.live.add(it); this.n++; this.ms = now() - t0;
  },
  // every frame: the units waiting for their model (at most two a frame), and once a second the near and far ones and the models nobody wears
  tick(dt) {
    const t = this.clk += dt; let k = 0;
    for (const [u, due] of this.q) { if (due > t) continue; this.q.delete(u); this.bake(u, !this.close(u, DENT.far)); if (++k >= 2) break; }
    if ((this.t -= dt) > 0) return; this.t = 1;
    const used = new Set();
    for (const c of Town.cars) for (const u of c.units) { if (u.it.dbase) used.add(u.it); if (u.dn && u.dn.length && !this.q.has(u)) { const near = this.close(u, u.it.dbase ? DENT.far : DENT.near); if (near !== !!u.it.dbase) this.q.set(u, 0); } }
    for (const pl of Net.players.values()) if (pl.vu) for (const u of pl.vu) if (u.it.dbase) used.add(u.it);
    if (typeof Boom !== 'undefined') for (const c of Boom.gone) for (const u of c.units) if (u.it.dbase) used.add(u.it);
    if (typeof Vis !== 'undefined') Vis.held(c => { if (c.units) { for (const u of c.units) if (u.it.dbase) used.add(u.it); } else if (c.inst && c.inst.it.dbase) used.add(c.inst.it); });
    for (const it of this.live) if (!used.has(it)) { it.model.free(); this.live.delete(it); }
    this.shop(dt);
  },
  close(u, r) { const p = Walk.p; return !p || Math.hypot(u.x - p.x, u.z - p.z) < r; },
  // ---- repairs ----
  // all the dents of a vehicle gone (a repair shop, the fire brigade after a fire)
  clear(c) { let any = false; for (const u of c.units) if (u.dn && u.dn.length) { u.dn = null; this.bake(u); any = true; } if (any) { Save.touch(); Net.touch(c); c.dnS = (c.dnS || 0) + 1; } return any; },
  dented(c) { return c.units.some(u => u.dn && u.dn.length); },
  // the player's vehicle standing in front of a car repair shop (the 🛠️ venue of a town): the mechanic beats the dents out in a few seconds
  shop() {
    const v = Walk.ride, c = v && v.car; if (!c || c.net != null || Walk.seat !== 0 || !this.dented(c)) { if (c) c.fixT = 0; return; }
    if (Math.abs(c.v) > .5 || !this.atShop(c.x, c.z)) { if (c.fixT) toast(tr('🛠️ Ремонт прерван', '🛠️ The repair stopped'), 1400); c.fixT = 0; return; }
    if (!c.fixT) toast(tr('🛠️ Автосервис: механик выправляет вмятины, постойте немного', '🛠️ Car repair: the mechanic is beating out the dents, wait a moment'), 2400);
    if ((c.fixT = (c.fixT || 0) + 1) > DENT.fix) { c.fixT = 0; this.clear(c); Sfx.play('ok'); toast(tr('🛠️ Готово: кузов как новый', '🛠️ Done: the body is as good as new'), 2600); }
  },
  atShop(x, z) {
    const w = Walk.w, T = w && w.T; if (!T || typeof Settle === 'undefined' || !Settle.on) return false;
    const s = Settle.at(T, x, z), P = s && s.plan; if (!P || !P.shops) return false; const r = DENT.shop;
    for (const sh of P.shops) { if (sh.kind !== 'service') continue; const v = sh.v; if (x >= v.x0 - r && x <= v.x1 + r && z >= v.z0 - r && z <= v.z1 + r) return true; }
    return false;
  },
  // ---- kept and sent: [unit, the 10 numbers of a dent] one after another ----
  row(c) { const out = []; c.units.forEach((u, i) => { if (u.dn) for (const d of u.dn) out.push(i, ...d); }); return out; },
  set(c, a) {
    if (!Array.isArray(a)) a = [];
    const by = c.units.map(() => []); for (let i = 0; i + 11 <= a.length; i += 11) { const u = a[i] | 0, d = a.slice(i + 1, i + 11).map(Number); if (by[u] && d.every(Number.isFinite) && by[u].length < DENT.cap) by[u].push(d); }
    c.units.forEach((u, i) => { const was = JSON.stringify(u.dn || []), now = by[i]; if (JSON.stringify(now) === was) return; u.dn = now.length ? now : null; if (this.can(u)) this.q.set(u, 0); });
    c.dnS = (c.dnS || 0) + 1;
  },
  // the dents of one unit of another player's vehicle as they came (81_net.js: Net.units)
  setU(u, d) { const L = Array.isArray(d) ? d.filter(q => Array.isArray(q) && q.length === 10 && q.every(Number.isFinite)).slice(0, DENT.cap) : []; u.dn = L.length ? L.map(q => q.map(Number)) : null; if (u.dn && this.can(u)) this.q.set(u, 0); },
};
