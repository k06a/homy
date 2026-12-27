// ---------- Occ: nothing is ever inside anything ----------
// One rule of the physics of bodies for everything that has a place in the world: vehicles and boats, people, animals, the player.
// A body never shares space with solid blocks or with another body: not when it is made (a spawn, a generator that puts it somewhere),
// not when it comes back (a reload, a hidden taxi coming into view), not when it is put somewhere (getting out of a vehicle, a mooring),
// not when it moves, not when blocks come where it is (an undo, a redo). Whatever puts a body somewhere asks here, and nowhere else:
//   Occ.solid(c, x, z, yaw)  — the first solid cell inside vehicle c at that pose (null: none). The same test drives every vehicle each
//                              frame (Drive.buried), and, with o.fine, every spawn, restore and the invariant scan (all model columns);
//   Occ.free(c, x, z, yaw)   — no block, no other vehicle, nobody on foot inside it, and its medium under it (a hull on open water);
//   Occ.fit(c, o)            — the nearest pose where it is free: rings of growing radius in one fixed order, so every device and every
//                              session finds the same place (deterministic, no random tries), or null;
//   Occ.add(c, how)          — the only door into the street (Town.cars): a vehicle that does not fit is not made (traffic waits for its
//                              next turn, a generator skips the place) instead of appearing in a rock;
//   Occ.foot(x, y, z, o)     — the same for a body on foot: its column from the feet to the head is clear (Nav.MAN, Fauna c.no, the player);
//   Occ.body(X, Y, Z)        — the body in a block cell: a block that lands (rubble, a repair) never lands inside one;
//   Occ.carIn(x, y, z, d)    — the vehicle in the box of a thing: furniture is never set down in one, whoever sets it;
//   Occ.out(box)           — many blocks came at once (an undo, a redo): every body in the box that is in them now is put out at once;
//   Occ.scan(p, R)           — every overlap there is now around p: what tools/occ.test.mjs fails on, G.Occ.scan() in the console.
// Generators keep the rule first: they put things only on space that is free by construction (a mooring is chosen over open water of the
// whole hull, Terr.moor, and Land.gen keeps that water clear). The runtime checks again with the real blocks: layers, not trust.
// See docs/ARCHITECTURE.md, "Nothing is inside anything".
const OCC_SLACK = .3;   // cells: bodies that touch do not overlap (two cars bumper to bumper, a person leaning on a car)
const OCC_HEAD = .9, OCC_PASS = 1.1, OCC_BRUSH = 1, OCC_WALK = 24;   // Occ.beside: seconds of way kept to whoever stands at the nose; cells of room to pass at any speed; cells a thing may stand in the strip; cells/s at which a driver passes with that much room, the closer the slower
const OCC_STEPS = 45;   // how many steps of time ahead a body is looked for (a count of steps, not a speed)
const OCC_TOUCH = 1.25;   // the margin of a body: what is no deeper in it than this touches it; deeper, in its core, the body is buried and is put out (Drive.unstick, Occ.leaves)
const OCC_SKIN = .05;   // cells a touch may deepen in a step the physics has made (Occ.leaves)
const Occ = {
  miss: 0, last: null, at: null, _grid: new Map(), _gPool: [], _gN: 0, _gStamp: -1,
  reset() { this.pend = []; this.miss = 0; this.last = null; this._grid.clear(); this._gN = 0; this._gStamp = -1; },
  // Rebuilds the 16x16 spatial hash grid of active vehicles, vessels, and walkers once per frame
  rebuildGrid(force) {
    const fr = typeof Render !== 'undefined' && Render.frame != null ? Render.frame : (typeof Nav !== 'undefined' ? Nav.fr : -1);
    if (!force && fr >= 0 && fr === this._gStamp) return this._grid;
    this._gStamp = fr;
    const G = this._grid, P = this._gPool;
    for (const l of G.values()) l.length = 0;
    this._gN = 0;
    const put = (o, x, y, z, vx, vz, r, fix, isCar, isHull) => {
      if (!Number.isFinite(x + z)) return;
      const e = P[this._gN] || (P[this._gN] = {}); this._gN++;
      e.o = o; e.x = x; e.y = y || 0; e.z = z; e.vx = vx || 0; e.vz = vz || 0; e.r = r; e.fix = fix; e.car = isCar; e.hull = isHull;
      const k = ((Math.floor(x) >> 4) + 32768) * 65536 + ((Math.floor(z) >> 4) + 32768);
      let l = G.get(k); if (!l) G.set(k, l = []); l.push(e);
    };
    if (typeof Town !== 'undefined' && Town.cars) {
      for (const c of Town.cars) {
        if (!c || c.hid || c.kind === 'dragon' || c.alt > 0) continue;
        const v = c.v || 0, sy = Math.sin(c.yaw || 0), cy = Math.cos(c.yaw || 0), vs = c.vs || 0;
        const vx = c.vx != null ? c.vx : sy * v + cy * vs, vz = c.vz != null ? c.vz : cy * v - sy * vs;
        const r = Math.max(1.2, ((c.wid || 6) + Math.min(c.len || 10, 14)) * 0.25);
        put(c, c.x, c.y, c.z, vx, vz, r, c.mode === 'park' ? 1 : 0, 1, this.hull(c) ? 1 : 0);
      }
    }
    if (typeof Nav !== 'undefined' && Nav.bodies && Nav.bodies.length) {
      for (const b of Nav.bodies) {
        const q = b.o; if (!q || b.car) continue;
        put(q, b.x, b.y, b.z, q.vx || 0, q.vz || 0, b.r || 0.5, b.fix ? 1 : 0, 0, 0);
      }
    } else if (typeof Walk !== 'undefined' && Walk.p) {
      this.walkers(q => { put(q, q.x, q.y, q.z, q.vx || 0, q.vz || 0, 0.5, q === Walk.p ? 1 : 0, 0, 0); return false; });
    }
    return G;
  },
  // Who is at the nose of a vehicle on wheels, and how fast it may roll for them: people, animals, carts, whatever is in Nav.bodies and is no
  // vehicle (those are Pilot.cars). The look along its way (Pilot.life) has the way; this one has the body, where it stands, and the size of
  // the other one. A car cannot step aside, so what counts is the strip its body is going to cover, a box and never a disc about its middle (it starts
  // at the nose, straight on, and is on the way W from s on one length further): a
  // disc as long as the car and wider than it stood before a cart at the kerb it would have passed four cells clear of, for good (the cart
  // does not go, the taxi took it for a wall and let its rider out on the way). In the strip: it stops short. Beside the strip within
  // OCC_PASS: it passes slowly, the closer the slower. Beside the body, behind the nose: past already, no reason to wait.
  // Returns the speed (never above vt); this.bw: who it is for, or null
  beside(c, vt, W, s) {
    const G = this.rebuildGrid(typeof Render === 'undefined' || Render.frame == null), hl = (c.len || 10) / 2, hw = (c.wid || 6) / 2, len = hl * 2;
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), v = Math.max(3, Math.abs(c.v || 0)), reach = hl + 12 + vt * OCC_HEAD, y0 = c.y || 0;
    let lim = vt; this.bw = null;
    const cr = Math.min(4, Math.ceil(reach / 16)), cx0 = Math.floor(c.x) >> 4, cz0 = Math.floor(c.z) >> 4;
    for (let dz = -cr; dz <= cr; dz++) for (let dx = -cr; dx <= cr; dx++) {
      const cell = G.get((cx0 + dx + 32768) * 65536 + (cz0 + dz + 32768)); if (!cell) continue;
      for (let i = 0; i < cell.length; i++) {
        const nb = cell[i], o = nb.o; if (nb.car || nb.hull || !o || o === c || this.linked(c, o) || Math.abs(nb.y - y0) > 6) continue;
        const px = nb.x - c.x, pz = nb.z - c.z, a = px * sy + pz * cy; if (a <= hl || a > reach) continue;   // (behind the nose; too far to matter)
        let ra = nb.r, rq = nb.r; if (o.len && o.wid && o.yaw != null) { const e = o.yaw - c.yaw, se = Math.abs(Math.sin(e)) / 2, ce = Math.abs(Math.cos(e)) / 2; ra = Math.min(ra, o.len * ce + o.wid * se); rq = Math.min(rq, o.len * se + o.wid * ce); }   // (a thing is a box too: how far it reaches along the car and across it)
        const d = Math.max(0, a - hl - ra - OCC_SLACK), t = Math.min(d / v, OCC_HEAD), P = W && W.at(s + a);   // when the nose gets there; the way at that place
        const q = px * cy - pz * sy - (P ? ((P[0] - c.x) * cy - (P[1] - c.z) * sy) * Math.min(1, (a - hl) / len) : 0) + (nb.vx * cy - nb.vz * sy) * t, gap = Math.abs(q) - hw - rq;   // to the side of the strip by then
        if (gap >= OCC_PASS) continue;
        const in0 = Town.isSolidProp && Town.isSolidProp(o) ? OCC_BRUSH : 0;   // (a thing is passed though it stands in the strip a little, as a car parked at the kerb is: Pilot.cars; the physics keeps the bodies apart)
        const u = Math.max(d / OCC_HEAD, gap > -in0 ? OCC_WALK * (gap + in0) / (OCC_PASS + in0) : 0, gap > -in0 ? 3 : 0); if (u < lim) { lim = u; this.bw = o; }
      }
    }
    return lim;
  },
  // Unified reciprocal velocity / clearance steering over Occ spatial grid (vehicles, boats, walkers)
  avoid(body, x, z, vx, vz, dt = 1 / 30) {
    const sp = Math.hypot(vx, vz);
    const out = [vx, vz]; out.vx = vx; out.vz = vz; out.scale = 1; out.turn = 0; out.who = null;
    if (sp < 1e-4) return out;
    const G = this.rebuildGrid(typeof Render === 'undefined' || Render.frame == null);
    const isHull = body && this.hull(body), isCar = !!(body && (body.units || body.veh || isHull));
    const rSelf = body && body.r != null && !isCar ? body.r : body && (body.wid || body.len) ? Math.max(1.2, ((body.wid || 6) + Math.min(body.len || 10, 14)) * 0.25) : 0.6;
    const ySelf = body && body.y != null ? body.y : 0;
    const H = clamp(Math.max(1.2, dt * OCC_STEPS), 0.8, 3.0), reach = sp * H + rSelf + 12;
    const cr = Math.min(4, Math.ceil(reach / 16)), cx0 = Math.floor(x) >> 4, cz0 = Math.floor(z) >> 4;
    const ux = vx / sp, uz = vz / sp;
    let dvx = 0, dvz = 0, scale = 1, who = null, minT = 1e9;
    for (let dz = -cr; dz <= cr; dz++) for (let dx = -cr; dx <= cr; dx++) {
      const cell = G.get((cx0 + dx + 32768) * 65536 + (cz0 + dz + 32768)); if (!cell) continue;
      for (let i = 0; i < cell.length; i++) {
        const nb = cell[i], o = nb.o;
        if (o === body || (body && o && this.linked(body, o)) || Math.abs(nb.y - ySelf) > 6) continue;
        if (isHull && !nb.hull) continue;
        if (!isHull && nb.hull) continue;
        if (isHull && body.H && o && o.H && o.H.m * 4 < body.H.m) continue;
        const px = nb.x - x, pz = nb.z - z, d2 = px * px + pz * pz;
        if (d2 > reach * reach) continue;
        const R = rSelf + nb.r + OCC_SLACK + 0.3;
        const rvx = vx - nb.vx, rvz = vz - nb.vz, rv2 = rvx * rvx + rvz * rvz;
        const tcpa = rv2 > 1e-3 ? clamp((px * rvx + pz * rvz) / rv2, 0, H) : 0;
        const ex = px - rvx * tcpa, ez = pz - rvz * tcpa, ed = Math.hypot(ex, ez);
        if (ed >= R) continue;
        const ahead = px * ux + pz * uz; if (ahead < -rSelf * 0.5) continue;
        const alpha = nb.fix ? 1.0 : 0.55;
        const pen = (R - ed) / Math.max(R, 0.5), w = alpha * pen * (1 - tcpa / (H + 0.5));
        // Right-hand passing rule in (x, z) where right of (ux, uz) is (-uz, ux)
        const rx = -uz, rz = ux, side = px * rx + pz * rz;
        const lat = side > 0.4 ? -1 : 1; // obstacle on right -> steer left, else keep right
        dvx += rx * lat * sp * w * 0.85 - ux * sp * w * 0.6;
        dvz += rz * lat * sp * w * 0.85 - uz * sp * w * 0.6;
        const dFront = Math.max(0, Math.sqrt(d2) - R);
        scale = Math.min(scale, clamp(dFront / Math.max(2, sp * 0.9), 0.15, 1));
        if (tcpa < minT) { minT = tcpa; who = o; }
      }
    }
    if (who) {
      let nvx = (vx + dvx) * Math.max(scale, 0.25), nvz = (vz + dvz) * Math.max(scale, 0.25);
      if (scale < 0.05) nvx = nvz = 0;
      const nsp = Math.hypot(nvx, nvz), cap = sp * Math.max(scale, 0.35);
      if (nsp > cap && nsp > 1e-4) { nvx *= cap / nsp; nvz *= cap / nsp; }
      out[0] = out.vx = nvx; out[1] = out.vz = nvz; out.scale = scale; out.who = who;
      out.turn = (nvx * (-uz) + nvz * ux) / Math.max(sp, 1);
    }
    return out;
  },
  // (foliage is passable: a crown over a bus roof, reeds and lilies round a hull, grass tufts under a car. What a body goes through
  // is said to the one loop that looks up a column, Ground.hit: soft 1 — foliage, 2 — whatever crumbles)
  wet(w, X, Y, Z) { const id = w.get(X, Y, Z); return !!id && w.transp[id] === 2; },
  // does vehicle c float (a hull: no slack for climbing, needs open water under every column)
  hull(c) { return c.kind === 'boat' || c.kind === 'ferry' || !!(c.veh && c.veh.row); },
  // the cells under the wheels a vehicle may share with the ground: a kerb, a step of a hill (they are climbed, Drive.glide)
  slack(c) { return this.hull(c) || c.kind === 'plane' && c.alt > 0 || c.kind === 'dragon' ? 0 : DRIVE_STEP + 1; },
  // ---- vehicle in the blocks ----
  // The body of unit u: the columns of its model (u.hc, one per cell of its footprint) standing on its floor, tilted along its length.
  // Coarse (the default, every frame of every vehicle that moves): points along the outline a cell apart and a sparse row down the
  // middle, up to 8 cells (what Drive.buried always looked at); fine (spawns, restores, the scan): every column of the model at four
  // points, to its full height. soft: leaves, glass and cloth do not count either (a car does not get lifted out of a crown).
  // Returns [X, Y, Z] of the first solid cell inside, or null.
  // Inside a frame the land it reads is the loaded land (Land.look): a column that is not there yet holds nothing for a body. Only the
  // vehicle the player drives is the player's own body and makes the land it stands on.
  solid(c, x, z, yaw, o) {
    const w = Walk.w; if (!w) return null;
    if (c.mode !== 'you') return this.inside(w, c, x, z, yaw, o);
    const sg = w.sg; w.sg = 1; try { return this.inside(w, c, x, z, yaw, o); } finally { w.sg = sg; }
  },
  // A contact is one-sided: it holds a body from going deeper and never from coming away (the contact law of every physics engine: Signorini's
  // condition, a contact pushes and does not pull). The outline is looked at a cell apart, so the edge of a block gets in between two points,
  // and a quarter of a cell back one of them lies in it: the way out was "in the blocks", and the car stood there for good. With o.leave a
  // column the body of unit u already touched where the car stands does not count at a pose where it is no deeper in the body than there: coming away from it, or sliding along it
  // (deep: how far inside the box of the body, by its nearest side, the middle of the column lies). (ux, uz, us, uc): the unit at that pose
  // leave: 1 from where the car stands, or the pose [x, z, yaw] it comes from (Occ.keep, once the step is made). A step already made has been
  // judged by the physics, before the springs moved the body by a hair: such a step may be deeper by OCC_SKIN while it is a touch
  // (the slop of a contact solver, Catto 2006). Without it the two disagreed for good about one and the same hair, sixty times a second
  leaves(c, u, X, Z, ux, uz, us, uc, hl, hw, sh, q) {
    const deep = (x, z, s, k) => { const dx = X + .5 - x, dz = Z + .5 - z; return Math.min(hl - Math.abs(dx * s + dz * k - sh), hw - Math.abs(dx * k - dz * s)); };
    const [x0, z0, , s0, k0] = q.length ? Drive.upose(c, u, q[0], q[1], q[2]) : Drive.upose(c, u, c.x, c.z, c.yaw), was = deep(x0, z0, s0, k0);
    const d = deep(ux, uz, us, uc); return was > -.71 && was < OCC_TOUCH && (d < was + 1e-6 || q.length > 0 && d < OCC_TOUCH && d < was + OCC_SKIN);
  },
  inside(w, c, x, z, yaw, o) {
    const fine = o && o.fine, soft = o && o.soft, sk = o && o.slack != null ? o.slack : this.slack(c);
    for (const u of c.units) {
      const [ux, uz, uy, us, uc, sl] = Drive.upose(c, u, x, z, yaw), [hl, hw, sh, T] = Drive.shape(c, u), rb = Drive.rollK(c, u);
      // a tool (the header of a combine, a plough: veh.tl) floats over the soil on its own lift: Drive.tool looks at it, not the columns
      if (T && Drive.tool(u, T, ux, uz, uy, us, uc, sl, rb, soft) < 0) return this.at = [Math.floor(ux), Math.floor(uy), Math.floor(uz)];
      const t0 = T ? u.len / 2 - T[0] : 1e9, tg = T && T[4] || 1;
      if (fine && u.hc && u.it && u.it.model.cw) {
        const m = u.it.model, cw = m.cw, cd = m.cd, L = u.len, W = u.wid;
        for (let k = 0; k < cd; k++) for (let i = 0; i < cw; i++) {
          const h = u.hc[k * cw + i]; if (!h) continue;
          for (let q = 0; q < 4; q++) {
            const a = k + (q & 1 ? .75 : .25) - L / 2, b = i + (q & 2 ? .75 : .25) - W / 2; if (tg * a > t0) continue;
            const X = Math.floor(ux + us * a + uc * b), Z = Math.floor(uz + uc * a - us * b), by = uy - sl * a + rb * b;
            const Y = Ground.hit(w, X, Z, Math.floor(by) + sk, by + h - .05, soft ? 2 : 1); if (Y >= 0) return this.at = [X, Y, Z];
          }
        }
        continue;
      }
      const na = Math.max(1, Math.ceil(hl)), nb = Math.max(1, Math.ceil(hw)), top = clamp(Math.ceil(u.ht), 4, 8);   // (Drive.shape: the body without its tool)
      // the outline, and where it touches something it may come away from (o.leave), its core as well, OCC_TOUCH further in: that is never in blocks
      for (let e = 0, core = 1; e < 2 && core; e++) { core = 0; for (let i = -na; i <= na; i++) for (let j = -nb; j <= nb; j++) {
        if (i > -na && i < na && j > -nb && j < nb && (j || i % 3)) continue;
        const a = sh + (hl - e * OCC_TOUCH) * i / na, b = Math.max(0, hw - e * OCC_TOUCH) * j / nb, X = Math.floor(ux + us * a + uc * b), Z = Math.floor(uz + uc * a - us * b), by = Math.round(uy - sl * a + rb * b);
        const Y = Ground.hit(w, X, Z, by + sk, by + top, soft ? 2 : 0); if (Y < 0) continue; if (e || !(o && o.leave && this.leaves(c, u, X, Z, ux, uz, us, uc, hl, hw, sh, o.leave))) return this.at = [X, Y, Z];
        core = 1;
      } }
    }
    return null;
  },
  // a hull at a pose: open water (not ice, not land, not a reed bed on the bank) under every column of every unit; the water level or 0
  afloat(c, x, z, yaw) {
    const w = Walk.w, wl = w.T.wl; let ok = 0;
    for (const u of c.units) {
      const [ux, uz, , us, uc] = Drive.upose(c, u, x, z, yaw), m = u.it && u.it.model; if (!m || !u.hc) continue;
      for (let k = 0; k < m.cd; k++) for (let i = 0; i < m.cw; i++) {
        if (!u.hc[k * m.cw + i]) continue;
        const a = k + .5 - u.len / 2, b = i + .5 - u.wid / 2, X = Math.floor(ux + us * a + uc * b), Z = Math.floor(uz + uc * a - us * b);
        if (!Fauna.loaded(X, Z) || !this.wet(w, X, wl - 1, Z) || !this.wet(w, X, wl - 2, Z)) return 0; ok = 1;   // two cells of water: not the shallows, not ice
      }
    }
    return ok ? wl : 0;
  },
  // ---- vehicle among the others ----
  // the body of unit u in its own frame: the box round the columns of its model that have a height (u.hc), [a0, a1, b0, b1] along and
  // across it from its middle. Not the box of the whole model: a kayak's paddle or a boat's oars (moving parts, out of u.hc) stick
  // far out to the sides, and two kayaks side by side at the jetty touch paddles, not hulls
  box(u) {
    const m = u.it && u.it.model; if (!m || !u.hc || !m.cw) return [-u.len / 2, u.len / 2, -u.wid / 2, u.wid / 2];
    if (m.hb) return m.hb; let k0 = m.cd, k1 = -1, i0 = m.cw, i1 = -1;
    for (let k = 0; k < m.cd; k++) for (let i = 0; i < m.cw; i++) if (u.hc[k * m.cw + i]) { if (k < k0) k0 = k; if (k > k1) k1 = k; if (i < i0) i0 = i; if (i > i1) i1 = i; }
    return m.hb = k1 < 0 ? [-u.len / 2, u.len / 2, -u.wid / 2, u.wid / 2] : [k0 - u.len / 2, k1 + 1 - u.len / 2, i0 - u.wid / 2, i1 + 1 - u.wid / 2];
  },
  // is (x, z) inside the body of unit u at (ux, uz) heading yaw, the box grown by pad (shrunk when pad < 0)
  inBox(u, ux, uz, yaw, x, z, pad) { const B = this.box(u), s = Math.sin(yaw), c = Math.cos(yaw), dx = x - ux, dz = z - uz, a = dx * s + dz * c, b = dx * c - dz * s; return a > B[0] - pad && a < B[1] + pad && b > B[2] - pad && b < B[3] + pad; },
  // do units u (at ux, uz heading uy) and o overlap by more than a touch: points along the outline of each body inside the other
  units(u, ux, uz, uy, o, pad) {
    if (Math.abs(o.x - ux) > (o.len + u.len) / 2 + 1 || Math.abs(o.z - uz) > (o.len + u.len) / 2 + 1) return false;
    const edge = (A, ax, az, ay, Q, qx, qz, qy) => {
      const B = this.box(A), s = Math.sin(ay), c = Math.cos(ay), a0 = B[0] + pad, a1 = B[1] - pad, b0 = B[2] + pad, b1 = B[3] - pad;
      if (a1 <= a0 || b1 <= b0) return false; const na = Math.max(1, Math.ceil(a1 - a0)), nb = Math.max(1, Math.ceil(b1 - b0));
      for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { if (i > 0 && i < na && j > 0 && j < nb) continue; const a = a0 + (a1 - a0) * i / na, b = b0 + (b1 - b0) * j / nb; if (this.inBox(Q, qx, qz, qy, ax + s * a + c * b, az + c * a - s * b, -pad)) return true; }
      return false;
    };
    return edge(u, ux, uz, uy, o, o.x, o.z, o.yaw) || edge(o, o.x, o.z, o.yaw, u, ux, uz, uy);
  },
  // linked bodies are one: the units of a vehicle, a vehicle and what hangs on its hitch (78_hitch.js), a ferry and what it carries
  linked(c, k) { return c === k || c.hk === k || k.hk === c || c.tow === k || k.tow === c || c.on === k || k.on === c; },
  // the other vehicle that vehicle c at a pose would overlap, or null
  carAt(c, x, z, yaw, pad = OCC_SLACK) {
    for (const u of c.units) {
      const [ux, uz, uy] = Drive.upose(c, u, x, z, yaw), uyaw = u.hk ? u.yaw : yaw;
      for (const k of Town.cars) if (!this.linked(c, k) && k.kind !== 'dragon' && !(k.alt > 0)) for (const o of k.units) if (Math.abs(o.y - uy) < Math.max(u.ht || 4, o.ht || 4) && this.units(u, ux, uz, uyaw, o, pad)) return k;
    }
    return null;
  },
  // everybody on foot (and the player), for the questions below
  walkers(f) {
    for (const list of [Town.ppl, Life.dogs, Fauna.list, Folk.list, typeof Law !== 'undefined' ? Law.cops || [] : []]) for (const q of list) if (!q.hide && !(q.alt > 0) && q.seat == null && !q.in && !q.car) if (f(q)) return q;
    const p = Walk.p; if (p && !Walk.ride && !p.fly && f(p)) return p;
    return null;
  },
  // the body on foot that vehicle c at a pose would stand on, or null (one sitting in it, riding it or standing on its deck does not count)
  footAt(c, x, z, yaw, pad = .4) {
    for (const u of c.units) {
      const [ux, uz, uy] = Drive.upose(c, u, x, z, yaw), uyaw = u.hk ? u.yaw : yaw;
      const q = this.walkers(q => { if (Math.abs(q.x - ux) > u.len || Math.abs(q.z - uz) > u.len || q.y + 2 < uy || !Drive.inside(u, ux, uz, uyaw, q.x, q.z, -pad)) return false; const t = this.top(u, ux, uz, uyaw, q.x, q.z); return t > 0 && q.y < uy + t - .5; });
      if (q) return q;
    }
    return null;
  },
  // the height of the body of unit u (at ux, uz heading uyaw) over the point (x, z): its model column there (Town.topU at a pose), 0 — none
  top(u, ux, uz, uyaw, x, z) {
    const m = u.it && u.it.model; if (!m || !u.hc) return u.ht || 4;
    const fx = Math.sin(uyaw), fz = Math.cos(uyaw), dx = x - ux, dz = z - uz, k = Math.floor(dx * fx + dz * fz + u.len / 2), i = Math.floor(dx * fz - dz * fx + u.wid / 2);
    if (k < 0 || i < 0 || k >= m.cd || i >= m.cw) return 0; const h = u.hc[k * m.cw + i]; return h && u.veh.sh ? u.veh.sh : h;
  },
  // ---- may vehicle c be at this pose: everything together. why (when not): 'block', 'water', 'car', 'foot' ----
  // (the cheap questions first: a search tries many poses)
  free(c, x, z, yaw, o) {
    this.why = null;
    if (this.carAt(c, x, z, yaw)) return !(this.why = 'car');
    if (this.footAt(c, x, z, yaw)) return !(this.why = 'foot');
    if (this.hull(c) && c.kind !== 'ferry' && !this.afloat(c, x, z, yaw)) return !(this.why = 'water');
    const sl = o && o.slack; if (this.solid(c, x, z, yaw, { slack: sl }) || this.solid(c, x, z, yaw, { fine: 1, slack: sl })) return !(this.why = 'block');
    return true;
  },
  // the height vehicle c rests at on (x, z): afloat at its draft, else on the ground under its middle (y0: the height it comes from)
  rest(c, x, z, y0) {
    if (this.hull(c)) { const wl = Walk.w.T.wl; return wl - (c.veh && c.veh.draft != null ? c.veh.draft : .45); }
    const g = Ground.at(x, z, y0 != null ? y0 : c.y); return g == null ? null : g;
  },
  // ---- the nearest free pose: rings a cell apart up to o.R cells (24 by default), points along a ring a cell apart starting from the
  // heading of the vehicle, at each point the heading it has and then turned round; the vehicle is moved there. false: nowhere ----
  fit(c, o) {
    const R = o && o.R != null ? o.R : 24, x0 = c.x, z0 = c.z, y0 = c.y, yaw0 = c.yaw, t0 = c.tilt;
    const tryAt = (x, z, yaw) => {
      if (!Fauna.loaded(x, z)) return false;
      const y = this.rest(c, x, z, y0); if (y == null || (!this.hull(c) && Math.abs(y - y0) > (o && o.dy || 6))) return false;
      c.y = y; c.tilt = 0; for (const u of c.units) u.y = y;
      return this.free(c, x, z, yaw, o);
    };
    let left = o && o.max || 900;   // tries at most (a vehicle boxed in everywhere must not freeze the frame)
    for (let r = 0; r <= R && left > 0; r++) {
      const n = r ? Math.max(6, Math.ceil(TAU * r)) : 1;
      for (let k = 0; k < n && left-- > 0; k++) {
        const a = yaw0 + k * TAU / n, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r;
        for (const yaw of (o && o.turn === 0 ? [yaw0] : [yaw0, yaw0 + Math.PI])) if (tryAt(x, z, yaw)) { c.x = x; c.z = z; c.yaw = yaw; Town.place(c, 0); return true; }
      }
    }
    c.x = x0; c.z = z0; c.y = y0; c.yaw = yaw0; c.tilt = t0; for (const u of c.units) u.y = y0;
    return false;
  },
  // ---- the door into the street. how: 'skip' — only where it stands (a car of the traffic on its lane or route: else it is not made
  // now, the stream makes another later); 'fit' (default) — the nearest free pose, else not made; 'must' — the nearest free pose, and
  // when there is none it is made anyway and counted (Occ.miss: the invariant test fails on it). Where the blocks are not loaded yet
  // nothing can be known: it is made and the scan watches it. Returns c or null ----
  add(c, how) {
    if (Town.cars.indexOf(c) >= 0) return c;
    if (!this.ready(c)) { this.pend.push([c, how]); Town.cars.push(c); return c; }   // its blocks are not all loaded: looked at again when they are (tick)
    if (!this.free(c, c.x, c.z, c.yaw)) {
      if (how === 'skip' || !this.fit(c, { R: how === 'must' ? 48 : 24 })) { this.last = { id: c.units[0].id, x: c.x, z: c.z, why: this.why, at: this.at }; if (how !== 'must') return null; this.miss++; }
    }
    Town.cars.push(c); return c;
  },
  // are the blocks under every unit of vehicle c loaded (its whole outline): only then can anything be known about it
  // (mem: enough that the blocks are in memory, drawn or not: asked where blocks have just been written, which may be a place the eye is
  // far from or a world that is still loading; the body is in them all the same)
  ready(c, mem) {
    const w = Walk.w, ok = mem ? (x, z) => w.cols.has(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4)) : (x, z) => Fauna.loaded(x, z);
    for (const u of c.units) { const s = Math.sin(u.yaw), k = Math.cos(u.yaw), a = u.len / 2, b = u.wid / 2; for (const [i, j] of [[a, b], [a, -b], [-a, b], [-a, -b], [0, 0]]) if (!ok(u.x + s * i + k * j, u.z + k * i - s * j)) return false; }
    return true;
  },
  // vehicles let in before their blocks were loaded: once they are, the same question as at the door (from Town.update). One that is in
  // something then: a car of the stream or a parked one goes (it was never seen: it is at the edge of the loaded land), the others take the nearest free place
  pend: [],
  tick() {
    const P = this.pend; if (!P.length) return;
    for (let i = P.length - 1; i >= 0; i--) {
      const [c, how] = P[i], k = Town.cars.indexOf(c); if (k < 0) { P.splice(i, 1); continue; }
      if (!this.ready(c)) continue; P.splice(i, 1);
      if (c.mode === 'you' || Walk.ride && Walk.ride.car === c || this.free(c, c.x, c.z, c.yaw)) continue;
      if (how === 'skip') { Town.cars.splice(k, 1); continue; }
      if (!this.fit(c, { R: how === 'must' ? 48 : 24 })) { this.last = { id: c.units[0].id, x: c.x, z: c.z, why: this.why, at: this.at }; if (how === 'must') this.miss++; else Town.cars.splice(k, 1); }
    }
  },
  // ---- on foot: the column of a body from its feet up (hh cells: Nav.MAN.hh for a person) over a disc of radius r. The cell the feet
  // stand in may hold a slab or a step (they climb it); null — clear, else the cell ----
  foot(x, y, z, hh, r) {
    const w = Walk.w, Y0 = Math.floor(y + .01) + 1, pts = r > .3 ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]];
    for (const [a, b] of pts) { const X = Math.floor(x + a), Z = Math.floor(z + b), Y = Ground.hit(w, X, Z, Y0, Y0 + hh - 1, 1); if (Y >= 0) return this.at = [X, Y, Z]; }
    return null;
  },
  // the size of a body on foot: [height in cells, radius]
  // (the same walker profile Nav keeps it on its feet with: a creature its own (Fauna c.no), dogs Nav.DOG (one goes under a table), people Nav.MAN)
  size(q) { if (q === Walk.p) return [Math.floor(PH), .5]; const o = q.no || (q.dog ? Nav.DOG : null); if (o) return [o.hh, Math.min(.5, q.rad * .5 || .3)]; return [Nav.MAN.hh, .45]; },
  // the nearest place for a body on foot to stand (the player getting out of a vehicle, a creature made at a spot): rings half a cell
  // apart up to R; the feet go onto the floor found within a step or two. [x, y, z] or null
  stand(x, y, z, R = 12, q) {
    const [hh, r] = q ? this.size(q) : [Nav.MAN.hh, .45], w = Walk.w;
    for (let ri = 0; ri <= R * 2; ri++) {
      const rr = ri / 2, n = ri ? Math.max(6, Math.ceil(TAU * rr * 2)) : 1;
      for (let k = 0; k < n; k++) {
        const a = k * TAU / n, px = x + Math.sin(a) * rr, pz = z + Math.cos(a) * rr; if (!Fauna.loaded(px, pz)) continue;
        const X = Math.floor(px), Z = Math.floor(pz), fy = Ground.drop(px, pz, y + 3, 9);
        if (fy == null || this.wet(w, X, fy, Z) && this.wet(w, X, fy + 1, Z)) continue;
        if (!this.foot(px, fy, pz, hh, r) && !this.onCar(px, fy, pz, hh)) return [px, fy, pz];
      }
    }
    return null;
  },
  // is the body of this vehicle the boxes of its units (a dragon's is not: necks and wings)
  boxed(c) { return c.kind !== 'dragon'; },
  // the body that holds block cell (X, Y, Z): a vehicle (its model column there) or somebody on foot (the cells Occ.foot keeps clear), or
  // null. Whatever puts a block into the world while bodies move (the rubble of a crash or a blast landing, a repair crew's block) asks
  // here first: a block never lands inside a body (it crumbles on it instead), or the body would be in the blocks
  body(X, Y, Z) {
    for (const c of Town.cars) if (this.boxed(c)) for (const u of c.units)   // the cell touches the body's box (the same cells Occ.solid looks at)
      if (Y + 1 > u.y && Y < u.y + (u.ht || 4) && Math.abs(u.x - X - .5) < u.len && Math.abs(u.z - Z - .5) < u.len && this.inBox(u, u.x, u.z, u.yaw, X + .5, Z + .5, .5)) return c;
    return this.walkers(q => { if (Math.abs(q.x - X - .5) > 1.5 || Math.abs(q.z - Z - .5) > 1.5) return false; const [hh, r] = this.size(q), Y0 = Math.floor(q.y + .01) + 1;
      return Y >= Y0 && Y < Y0 + hh - 1 && Math.abs(q.x - X - .5) < r + .5 && Math.abs(q.z - Z - .5) < r + .5; });
  },
  // the vehicle in the box of cells of a thing dx × dy × dz at (x, y, z), or null: furniture is never set down in one (the dog house of a new
  // yard went into a parked car, and the car was put out of it over its roof)
  carIn(x, y, z, dx, dy, dz) {
    const ax = x + dx / 2, az = z + dz / 2, R = Math.hypot(dx, dz) / 2;
    for (const c of Town.cars) if (this.boxed(c)) for (const u of c.units) {
      if (y + dy <= u.y || y >= u.y + (u.ht || 4) || Math.hypot(u.x - ax, u.z - az) > R + (u.len + u.wid) / 2) continue;
      for (let i = 0; i < dx; i++) for (let k = 0; k < dz; k++) if (this.inBox(u, u.x, u.z, u.yaw, x + i + .5, z + k + .5, .5)) return c;
    }
    return null;
  },
  // is a body on foot at (x, y, z) inside a vehicle (standing on its roof or its deck is fine)
  onCar(x, y, z, hh = Nav.MAN.hh) {
    for (const c of Town.cars) if (this.boxed(c)) for (const u of c.units) {
      if (!Town.nearU(u, x, z) || y + hh <= u.y || y > u.y + (u.ht || 4)) continue;
      const t = Town.topU(u, x, z); if (t > 0 && y < u.y + t - .5 && Drive.inside(u, u.x, u.z, u.yaw, x, z, -.4)) return c;
    }
    return null;
  },
  // ---- the guard every vehicle driven by a program shares (Town.update, around the step of each one): traffic, buses, the taxi, police,
  // works trucks, farm machines, a pet driving. A pose whose body is in blocks (the coarse test of Drive.buried, the one the player's own car
  // drives by every frame) is never taken from a free one: the vehicle stays where it was, stopped, and its driver sees a wall there next
  // frame (c.hit, c.wbk). One that is in blocks already (blocks built round it, a step of a manoeuvre) is put out to the nearest free pose
  // instead of driving on inside. Not the player's own vehicle (its physics does this, Drive.glide), nor what runs on rails, floats or flies ----
  held: 0,
  guarded(c) { return c.mode !== 'you' && !c.hid && !c.lk && c.units && !this.hull(c) && !(c.alt > 0) && c.kind !== 'dragon' && c.kind !== 'plane' && c.kind !== 'ship' && c.kind !== 'train' && c.kind !== 'coaster' && c.kind !== 'lift' && c.kind !== 'ski' && c.mode !== 'rail' && c.mode !== 'coast' && c.mode !== 'lift' && c.mode !== 'air' && c.mode !== 'sea' && c.mode !== 'ferry' && c.mode !== 'hook' && c.mode !== 'tow'; },
  pose(c) { return this.guarded(c) ? [c.x, c.z, c.yaw, c.y, c.tilt || 0, c.kt ? { ...c.kt } : null] : null; },
  keep(c, q, dt) {
    if (c.ofT > 0) c.ofT -= dt || 0;
    if (!q || c.hid || !this.guarded(c) || c.x === q[0] && c.z === q[1] && c.yaw === q[2] || !Number.isFinite(c.x + c.z + c.yaw)) return;
    if (!this.ready(c) || !Town.loaded(q[0], q[1]) || !this.solid(c, c.x, c.z, c.yaw, { soft: 1, leave: q })) return;   // (only where all its blocks are loaded: never a land made on the spot for this question)
    const b = this.at, y = c.y, t = c.tilt; c.y = q[3]; c.tilt = q[4]; const was = this.solid(c, q[0], q[1], q[2], { soft: 1, leave: q }); c.y = y; c.tilt = t;
    if (was) { if (!(c.ofT > 0)) { c.ofT = 2; if (this.fit(c, { R: 8, turn: 0 })) c.v = 0; } return; }   // inside before this step too: out to the nearest free pose (deterministic rings; tried again every 2 s)
    c.x = q[0]; c.z = q[1]; c.yaw = q[2]; c.y = q[3]; c.tilt = q[4]; c.kt = q[5]; c.v = 0; c.hit = 1; c.wbk = b; this.held++;
    Town.place(c, 0);
  },
  // ---- blocks came where bodies are. Whatever puts many blocks at once (an undo or a redo: the ground back into a crater where the
  // truck of the builders stands, rubble back onto a street where a car has parked since) asks here when it is done: every body within
  // the box [x0, y0, z0, x1, y1, z1] that is in blocks now is put out at once, each by the rule of its kind, before it takes a step
  // inside them. A vehicle: onto the ground under its wheels, else straight up (Drive.unstick), else to the nearest free pose (fit);
  // on foot (people, animals, the player): onto the nearest free floor (rise). Returns how many were moved ----
  out(b) {
    const w = Walk.w; if (!w || !b || !(b[0] <= b[3])) return 0; let n = 0;
    const near = (x, z, r) => x > b[0] - r && x < b[3] + 1 + r && z > b[2] - r && z < b[5] + 1 + r;
    for (const c of Town.cars) {
      if (c.mode !== 'you' && !this.guarded(c) || c.hid || !c.units || !near(c.x, c.z, (c.len || 8) / 2 + 2) || !this.ready(c, 1)) continue;
      if (Net.led && Net.led(c) || !this.solid(c, c.x, c.z, c.yaw, { soft: 1 })) continue;
      if (!(c.it && c.veh && Drive.unstick(c)) && !this.fit(c, { R: 8, turn: 0 })) continue;
      if (c.it && c.veh) Drive.settle(c);   // (out of the blocks is not yet on the ground: the wheels go onto it as it lies now)
      /* (the wheels' pose lets the lowest cells of the body be in a step, which is for a body that drives over it; a body put to rest on a heap lies
         on the highest block under it: up until nothing at all is inside) */
      for (let k = 0; k < 16 && this.solid(c, c.x, c.z, c.yaw, { soft: 1, fine: 1 }); k++) c.y += .5;
      c.v = 0; c.vy = 0; if (typeof Boom !== 'undefined') { const k = Boom.falls.findIndex(f => f.c === c); if (k >= 0) Boom.falls.splice(k, 1); }
      Town.place(c, 0); n++;
    }
    this.walkers(q => { if (near(q.x, q.z, 2) && this.rise(q, 1)) n++; return false; });
    return n;
  },
  // one body on foot that is in blocks stands up on the nearest free floor (stand: the same place on every device) and goes on from there
  // (a way planned before is void). slack: the part of its width that counts (all of it, or only its own cell: one that runs along a
  // fence touches it and is not inside it). True if it was moved
  rise(q, slack) {
    if (!q || q.hide || q.in || q.mv === 'fly' || q.mv === 'swim' || q.ufo || q !== Walk.p && Net.led && Net.led(q)) return false;
    const [hh, rr] = this.size(q); if (!this.foot(q.x, q.y, q.z, hh, slack ? rr : .05)) return false;
    const to = this.stand(q.x, q.y, q.z, 12, q) || this.stand(q.x, q.y + 8, q.z, 12, q); if (!to) return false;
    q.x = to[0]; q.y = to[1]; q.z = to[2]; if (q.vy) q.vy = 0; if (q.ev) { q.ev.x = to[0]; q.ev.z = to[2]; }
    if (q.hp) { q.hp = null; if (q.em === 'path') q.em = null; q.go = false; q.nv = null; }
    return true;
  },
  // ---- every overlap there is now within R of p (only where the blocks are loaded). [{ rule, what, a, b, x, z, at }]; rule is the id of
  // the law that is broken (the probe of a rule registry may use it as is) ----
  scan(p, R = Sim.R) {
    const out = [], w = Walk.w; if (!w) return out; p = p || Walk.p;
    const near = q => Math.abs(q.x - p.x) < R && Math.abs(q.z - p.z) < R && Fauna.loaded(q.x, q.z);
    const name = q => q === Walk.p ? 'player' : q.units ? (q.units[0].id + (q.mode ? ' (' + q.mode + ')' : '')) : q.it ? q.it.id : q.role ? 'person ' + (q.name || q.role) : 'person';
    const cars = Town.cars.filter(c => near(c) && this.ready(c) && c.kind !== 'dragon' && !(c.alt > 0) && !c.hid);   // (a ghost too: no driver passes through blocks) (one at the edge of the loaded land: nothing can be known about it yet)
    for (const c of cars) {
      const b = this.solid(c, c.x, c.z, c.yaw, { fine: 1 }); if (b) out.push({ rule: 'occ.vehicle-block', what: 'vehicle in blocks', a: name(c), x: c.x, z: c.z, at: b });
      if (this.hull(c) && c.kind !== 'ferry' && !this.afloat(c, c.x, c.z, c.yaw)) out.push({ rule: 'occ.hull-water', what: 'hull out of open water', a: name(c), x: c.x, z: c.z });
    }
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const c = cars[i], k = cars[j]; if (this.linked(c, k)) continue;
      for (const u of c.units) for (const o of k.units) if (Math.abs(o.y - u.y) < Math.max(u.ht || 4, o.ht || 4) && this.units(u, u.x, u.z, u.yaw, o, OCC_SLACK)) { out.push({ rule: 'occ.vehicle-vehicle', what: 'vehicles overlap', a: name(c), b: name(k), x: u.x, z: u.z }); break; }
    }
    // on their feet: not those who sit, lie or use a thing (a chair, a bench, a bed is shared by design: inst.legs, the same rule as Nav.keep),
    // nor what is carried or wheeled along by somebody (q.of: a bag, a bicycle)
    const feet = []; this.walkers(q => { if (near(q) && !q.of && !(q.inst && q.inst.legs) && !q.climb && !(q.vy > .5) && !q.ufo && !(q.mv === 'fly' || q.mv === 'swim' || q.deep)) feet.push(q); return false; });
    for (const q of feet) {
      const [hh, r] = this.size(q), b = this.foot(q.x, q.y, q.z, hh, r * .6); if (b) out.push({ rule: 'occ.body-block', what: 'body in blocks', a: name(q), x: q.x, z: q.z, at: b });
      const c = this.onCar(q.x, q.y, q.z, hh); if (c && !(Walk.ride && c === Walk.ride.car && q === Walk.p)) out.push({ rule: 'occ.body-vehicle', what: 'body inside a vehicle', a: name(q), b: name(c), x: q.x, z: q.z });
    }
    return out;
  },
};
