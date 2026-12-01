// ---------- crashes: a vehicle driven fast enough breaks through fences and walls, and their blocks scatter around ----------
// One rule, no simulation. When the player's vehicle is stopped by blocks (Drive.glide), the blocks inside its body at the next pose are the
// obstacle. Each has a strength by material; the blow has the energy mass × speed². Enough energy → the blocks leave the world, the vehicle
// keeps going and loses that much speed; not enough → nothing breaks and it slides along as before. The ground, water and furniture never break.
// Whatever lost its footing comes down too (a bounded flood fill: a felled tree falls, a wall with a hole in it stands).
// The blocks are not lost: each flies along an arc to a free place on the ground nearby that is known at the moment of the blow, and becomes
// an ordinary block there. So the rubble costs nothing once it lies, is saved with the world like any edit, and the whole crash is one
// command of the history (68_hist.js): undo puts the wall back and takes the rubble away. Glass, leaves and cloth just burst into dust.
const CRASH = { v0: 16, K: .31, max: 520, fall: 6000, flood: 20000, wave: 1.2 };   // cells per second, energy per unit of strength, flying cubes, flood fill limits, seconds one crash lasts
const CRASH_M = { car: 1, car_mini: .7, car_van: 1.4, car_pickup: 1.3, car_fire: 2.2, car_bus: 2.6, tractor: 1.8 };   // mass; whatever is not listed is too light to break anything
// strength of a block by material (0 — the ground: never breaks) and the materials that leave no rubble
const CRASH_S = (() => { const s = new Float32Array(64).fill(1.5), M = MAT; for (const [m, v] of [[M.brick, 3], [M.wood, 1], [M.tile, 2], [M.grass, 0], [M.stone, 3.5], [M.concrete, 3.5], [M.metal, 3], [M.glass, .3], [M.water, 0], [M.fabric, .3], [M.dirt, 0], [M.sand, 0], [M.leaves, .1], [M.glow, .5], [M.marble, 3.5], [M.leather, .5], [M.screen, .5], [M.siding, 1.2], [M.books, .5], [M.flame, .1], [M.checker, 2], [M.petal, .05], [M.biolum, .1]]) s[m] = v; return s; })();
const CRASH_DUST = (() => { const s = new Uint8Array(64), M = MAT; for (const m of [M.glass, M.fabric, M.leaves, M.glow, M.flame, M.petal, M.biolum, M.screen]) s[m] = 1; return s; })();
const CRASH_N = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]];
const Crash = {
  list: [], res: new Set(), cur: null, t: 0, mesh: null, buf: null, n: 0, dirty: false, M: new Float32Array([1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1]),
  reset() { this.list.length = 0; this.res.clear(); this.cur = null; this.t = 0; this.n = 0; },
  // the blocks inside the body of the vehicle at a pose: { cells: [x, y, z, id, ...], cost }, or null when something there cannot be broken
  scan(c, x, z, yaw) {
    const w = Walk.w, T = w.T, s = Math.sin(yaw), cs = Math.cos(yaw), slope = Math.tan(c.tilt || 0), seen = new Set(), cells = []; let cost = 0;
    for (const u of c.units) {
      const ux = x + s * u.off, uz = z + cs * u.off, hl = u.len / 2 + .1, hw = u.wid / 2 + .1, na = Math.ceil(hl * 2), nb = Math.ceil(hw * 2), top = clamp(Math.ceil(u.ht), 4, 14);
      for (let i = -na; i <= na; i++) for (let j = -nb; j <= nb; j++) {
        const a = hl * i / na, b = hw * j / nb, X = Math.floor(ux + s * a + cs * b), Z = Math.floor(uz + cs * a - s * b), k = (X + 32768) * 65536 + Z + 32768;
        if (seen.has(k)) continue; seen.add(k);
        const by = Math.round(c.y - slope * (u.off + a));   // where the wheels are; one cell up is a kerb, anything higher is in the way
        let any = false; for (let Y = by + 1; Y < by + top; Y++) if (w.solid(X, Y, Z)) { any = true; break; }
        if (!any) continue;
        let th = null;
        for (let Y = by; Y < by + top; Y++) {
          const id = w.get(X, Y, Z);
          if (!id) { if (w.occAt(X, Y, Z)) return null; continue; }   // furniture stays
          if (w.transp[id] === 2) continue;
          const st = CRASH_S[w.pm[id]]; if (th == null) th = Math.floor(T.at(X, Z));
          if (!st || Y < th) { if (Y > by) return null; continue; }   // the ground itself: a hillside, a rock face
          cells.push(X, Y, Z, id); cost += st;
        }
      }
    }
    return cells.length ? { cells, cost } : null;
  },
  // the blow. True when the way has been cleared
  hit(c, x, z, yaw) {
    const M = CRASH_M[c.id] || 0, sp = Math.abs(c.v), w = Walk.w; if (!M || sp < CRASH.v0 || c.ghost || !w.inf || !w.T || Net.ro) return false;
    const S = this.scan(c, x, z, yaw); if (!S) return false;
    const E = M * sp * sp * CRASH.K; if (S.cost > E) return false;
    Net.cr = 1;   // playing together: the owner's record of this guest's actions marks it as a crash
    c.v *= Math.sqrt(Math.max(.04, 1 - S.cost / E));
    const cells = S.cells, n0 = cells.length, ox = Math.floor(x), oz = Math.floor(z), gone = new Set(), key = (X, Y, Z) => (Y * 1024 + Z - oz + 512) * 1024 + X - ox + 512;
    let minY = 1e9; for (let i = 0; i < n0; i += 4) { w.set(cells[i], cells[i + 1], cells[i + 2], 0); gone.add(key(cells[i], cells[i + 1], cells[i + 2])); if (cells[i + 1] < minY) minY = cells[i + 1]; }
    this.drop(cells, gone, key, ox, oz, minY);   // what hung on them is appended to the same list
    for (let i = n0; i < cells.length; i += 4) w.set(cells[i], cells[i + 1], cells[i + 2], 0);
    // one command for the whole crash: the blows of the next moments join it
    let cmd = this.cur; const fresh = !cmd || this.t <= 0 || Hist.list[Hist.at - 1] !== cmd;
    if (fresh) cmd = this.cur = this.cmd(); this.t = CRASH.wave;
    const fx = Math.sin(yaw) * Math.sign(c.v || 1), fz = Math.cos(yaw) * Math.sign(c.v || 1), nAll = cells.length / 4, sd = (ox * 73 + oz * 31 + cmd.rec.length) | 0, before = cmd.rec.length;
    for (let i = 0, q = 0; i < cells.length; i += 4, q++) {
      const X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id = cells[i + 3], fell = i >= n0, h = hash2(X + Y * 57, Z, sd), h2 = hash2(Z - Y * 31, X, sd + 9);
      cmd.rec.push([X, Y, Z, id, 0]);
      if (CRASH_DUST[w.pm[id]]) { if (q % 3 === 0) this.dust(X, Y, Z, id, fx * sp * .3 + (h - .5) * 8, 3 + h2 * 6, fz * sp * .3 + (h2 - .5) * 8); continue; }
      let to = null;
      for (let k = 0; k < 3 && !to; k++) {
        const hk = hash2(X + k * 7, Z + Y, sd + 21 + k), a = fell ? hk * TAU : Math.atan2(fx, fz) + (hk - .5) * (2.2 + k), d = fell ? .5 + h * (2 + Math.sqrt(nAll) * .9) : 2 + h * (3 + sp * .12 + Math.sqrt(nAll) * .3) + k * 2;
        to = this.spot(c, Math.floor(X + .5 + Math.sin(a) * d), Math.floor(Z + .5 + Math.cos(a) * d), Y);
      }
      if (!to || this.list.length >= CRASH.max) { this.dust(X, Y, Z, id, (h - .5) * 6, 2 + h2 * 3, (h2 - .5) * 6); continue; }
      cmd.rec.push([to[0], to[1], to[2], 0, id]);
      const dy = Y - to[1], dist = Math.hypot(to[0] - X, to[2] - Z);
      this.list.push({ x0: X, y0: Y, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: fell ? -h2 * .25 : 0, T: .3 + dist * .035 + Math.sqrt(Math.max(0, dy)) * .09 + h2 * .25, h: fell ? h * 1.5 : 1.5 + h2 * (2 + sp * .08), id, cmd, s: 1 });
    }
    cmd.grow(before);
    if (fresh) { Build.push(cmd); if (nAll >= 12) Evt.emit({ k: 'crash', x, z }); } else { Save.touch(); Walk.refreshHist(); }
    { const tn = now(); if (tn - (this.sT || 0) > 130) { this.sT = tn; Sfx.play('crash', c); } } c.shake = 1; Drive.wild += Math.min(1.2, S.cost / 120);
    return true;
  },
  // whatever stood on the broken blocks and now hangs in the air: flood fill from their neighbours; a part that reaches down to the level
  // of the wheels (or is too large to tell) is held, the rest is appended to cells
  drop(cells, gone, key, ox, oz, minY) {
    const w = Walk.w, n0 = cells.length, all = new Set(); let budget = CRASH.flood;
    for (let i = 0; i < n0 && budget > 0; i += 4) for (let d = 0; d < 5; d++) {
      const X = cells[i] + CRASH_N[d][0], Y = cells[i + 1] + CRASH_N[d][1], Z = cells[i + 2] + CRASH_N[d][2], k = key(X, Y, Z);
      if (gone.has(k) || all.has(k)) continue; const id = w.get(X, Y, Z); if (!id || w.transp[id] === 2) continue;
      const q = [X, Y, Z, id], comp = new Set([k]); let held = Y <= minY || !CRASH_S[w.pm[id]];
      for (let h = 0; h < q.length && !held; h += 4) for (let e = 0; e < 6; e++) {
        const x = q[h] + CRASH_N[e][0], y = q[h + 1] + CRASH_N[e][1], z = q[h + 2] + CRASH_N[e][2];
        if (Math.abs(x - ox) > 500 || Math.abs(z - oz) > 500) { held = true; break; }
        const k2 = key(x, y, z); if (gone.has(k2) || comp.has(k2)) continue;
        const i2 = w.get(x, y, z); if (!i2) { if (w.occAt(x, y, z)) { held = true; break; } continue; } if (w.transp[i2] === 2) continue;
        if (y <= minY || !CRASH_S[w.pm[i2]] || all.has(k2) || comp.size >= CRASH.fall) { held = true; break; }
        comp.add(k2); q.push(x, y, z, i2);
      }
      budget -= comp.size; for (const k2 of comp) all.add(k2);
      if (!held) for (let h = 0; h < q.length; h += 4) { cells.push(q[h], q[h + 1], q[h + 2], q[h + 3]); gone.add(key(q[h], q[h + 1], q[h + 2])); }
    }
  },
  // where a block comes to rest near (X, Z): a free cell on solid ground, one block per column; off a lone bump it rolls down beside it
  spot(c, X, Z, y) {
    const w = Walk.w, free = (x, Y, z) => !w.get(x, Y, z) && !w.occAt(x, Y, z), firm = (x, Y, z) => { const id = w.get(x, Y, z); return id && w.transp[id] !== 2; };
    const ok = (x, Y, z) => { if (this.res.has(x + '_' + z) || !free(x, Y, z) || !firm(x, Y - 1, z)) return false; for (const u of c.units) if (Drive.inside(u, u.x, u.z, u.yaw, x + .5, z + .5, 1.5)) return false; return true; };
    for (let Y = y + 4; Y > y - 16; Y--) {
      if (!free(X, Y, Z) || !firm(X, Y - 1, Z)) { if (w.get(X, Y, Z) && w.transp[w.get(X, Y, Z)] === 2) return null; continue; }   // into the water: gone
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(X + dx, Y - 1, Z + dz)) { this.res.add((X + dx) + '_' + (Z + dz)); return [X + dx, Y - 1, Z + dz]; }
      if (!ok(X, Y, Z)) return null;
      this.res.add(X + '_' + Z); return [X, Y, Z];
    }
    return null;
  },
  dust(X, Y, Z, id, vx, vy, vz, T, s0 = 1, g = 20) { if (this.list.length < CRASH.max) this.list.push({ x0: X, y0: Y, z0: Z, vx, vy, vz, t: 0, T: T || .45 + (vy % 1) * .3, id, cmd: null, s: s0, s0, g }); },   // T, s0: its own lifetime and size (droplets of a splash)
  // the command of a crash: the diff grows while the crash goes on (rec: [x, y, z, old id, new id])
  cmd() {
    const C = { e: '💥', n: '', box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cells: 0, rec: [], on: true,
      grow(from) {
        for (let i = from; i < this.rec.length; i++) { const r = this.rec[i]; for (let k = 0; k < 3; k++) { if (r[k] < this.box[k]) this.box[k] = r[k]; if (r[k] > this.box[k + 3]) this.box[k + 3] = r[k]; } }
        const add = this.rec.length - this.cells; this.cells = this.rec.length; if (Hist.list.indexOf(this) >= 0) Hist.cells += add;
        let n = 0; for (const r of this.rec) if (!r[4]) n++; this.n = tr('Блоки убраны: {0}', 'Blocks removed: {0}', n);
      },
      do(w) { this.on = true; for (const r of this.rec) w.set(r[0], r[1], r[2], r[4]); },
      undo(w) { this.on = false; for (let i = this.rec.length - 1; i >= 0; i--) { const r = this.rec[i]; w.set(r[0], r[1], r[2], r[3]); } Crash.cancel(this); },
    };
    return C;
  },
  cancel(cmd) { this.list = this.list.filter(p => p.cmd !== cmd); if (this.cur === cmd) this.cur = null; this.dirty = true; },
  land(p) { if (p.cmd && p.cmd.on) { const w = Walk.w; if (!w.get(p.x1, p.y1, p.z1)) { Net.cr = 1; w.set(p.x1, p.y1, p.z1, p.id); } } },
  // everything still in the air lands at once (before the world is written)
  settle() { if (!this.list.some(p => p.cmd)) return; for (const p of this.list) this.land(p); this.list = this.list.filter(p => !p.cmd); this.res.clear(); this.dirty = true; },   // dust and droplets write nothing: they fly on
  update(dt) {
    if (this.hold) return;   // the flight frozen (for pictures)
    if (this.t > 0) this.t -= dt;
    const L = this.list; if (!L.length) return;
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt;
      if (p.t >= p.T) { this.land(p); continue; }
      const k = Math.max(0, p.t / p.T);
      if (p.cmd) { p.x = p.x0 + (p.x1 - p.x0) * k; p.z = p.z0 + (p.z1 - p.z0) * k; p.y = p.y0 + (p.y1 - p.y0) * k * k + p.h * 4 * k * (1 - k); }
      else { p.x = p.x0 + p.vx * p.t; p.z = p.z0 + p.vz * p.t; p.y = p.y0 + p.vy * p.t - p.g * p.t * p.t; p.s = p.s0 * (p.s0 < 1 ? Math.min(1, 3 * (1 - k)) : 1 - k); }
      L[n++] = p;
    }
    L.length = n; this.dirty = true; if (!n) this.res.clear();
  },
  // the flying cubes: one small buffer rebuilt while anything is in the air (positions in 1/16 of a cell around the first cube)
  draw() {
    const L = this.list; if (!L.length) return; const w = Walk.w;
    if (this.dirty || !this.mesh) {
      this.dirty = false;
      if (!this.mesh) {
        this.mesh = new Mesh(); this.buf = new ArrayBuffer(CRASH.max * 6 * 4 * 16); this.i16 = new Int16Array(this.buf); this.u8 = new Uint8Array(this.buf);
        const F = this.face = [];   // the corners of a unit cube, face by face, in the order of the block mesher (10_vox.js)
        for (let dir = 0; dir < 6; dir++) { const ax = dir >> 1, side = dir & 1, u = (ax + 1) % 3, v = (ax + 2) % 3; for (const cn of side ? [0, 3, 2, 1] : [0, 1, 2, 3]) { const c = [0, 0, 0]; if (!side) c[ax] = 1; if (cn === 1 || cn === 2) c[u] = 1; if (cn >= 2) c[v] = 1; F.push(c[0], c[1], c[2]); } }
      }
      const i16 = this.i16, u8 = this.u8, F = this.face, ox = Math.floor(L[0].x0), oy = Math.floor(L[0].y0), oz = Math.floor(L[0].z0), M = this.M; M[12] = ox; M[13] = oy; M[14] = oz;
      let v = 0;
      for (const p of L) {
        if (p.x == null) { p.x = p.x0; p.y = p.y0; p.z = p.z0; }
        const sz = p.s * 16, o = (1 - p.s) * 8, bx = (p.x - ox) * 16 + o, by = (p.y - oy) * 16 + o, bz = (p.z - oz) * 16 + o, r = w.pr[p.id], g = w.pg[p.id], b = w.pb[p.id], m = w.pm[p.id];
        for (let f = 0; f < 24; f++, v++) {
          const s = v * 8, q = v * 16, e = f * 3;
          i16[s] = bx + F[e] * sz; i16[s + 1] = by + F[e + 1] * sz; i16[s + 2] = bz + F[e + 2] * sz; i16[s + 3] = 0;
          u8[q + 8] = r; u8[q + 9] = g; u8[q + 10] = b; u8[q + 11] = 255; u8[q + 12] = f >> 2; u8[q + 13] = m; u8[q + 14] = 255; u8[q + 15] = 0;
        }
      }
      this.n = v / 4; this.mesh.upload(new Uint8Array(this.buf, 0, v * 16), this.n);
    }
    gl.uniformMatrix4fv(PM.u.uModel, false, this.M); gl.uniform1f(PM.u.uLit, 1); this.mesh.draw(0, this.n);
  },
};
