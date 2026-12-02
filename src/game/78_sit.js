// ---------- sitting down: furniture, benches and any ledge of seat height ----------
// One mechanism for every seat in the world, with three sources of seats:
//   · furniture with `sit` points in its model (build/dsl.mjs): sofas, chairs, stools, beds, a swing… A point on a swinging part
//     (a swing, a rocking chair, a hammock) carries the player along, and the part swings wider while somebody sits on it;
//   · the same points on things that move (the bench of the ferry);
//   · voxels, by their shape alone (Sit.ledge): any top the player could stand on, with room for a seated body above it and a side
//     with room for the knees and air under them. A seat with air under it (a bench) and an edge at the level of the feet with a
//     drop (a roof, a wall top, a cliff, a pier: the legs dangle) are offered when the player is near them; any other top (a stump,
//     a rock, a hummock, a kerb, a step of a roof, a low wall, a stool, a crate or a table without seats of its own) when the
//     player looks at it. Built or generated, near or far from home, it is the same test.
// The 🪑 button of the action column (key G, the contextual action in VR) sits the player down from where they stand; the same button,
// the joystick or a jump stands them up again. Nothing around is touched; seen from outside, the body sits and swings too.
const SIT_R = 3.4, SIT_HEAD = 17 / 4, SIT_DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // reach (cells, to the edge of a big thing); from the hips to the eyes of a seated person (cells)
const Sit = {
  on: null, near: null, nearT: 0, lab: '', t: 0, dir: 0, k: 0, from: null, dy: 0, dp: 0, armed: false, q: null, fade: [], UM: new Float32Array(16), O: { x: 0, y: 0, z: 0, yaw: 0, ux: 0, uy: 1, uz: 0, tilt: 0 },
  reset() { this.on = this.near = this.q = null; this.nearT = 0; this.lab = ''; this.t = this.dir = this.k = 0; this.fade = []; },
  // ---- where a seat is right now: o.x, o.y, o.z — the middle of the hips on its surface, o.yaw — where the sitter looks, o.u* — "up" of the seat, o.tilt — its lean ----
  pose(v, o) {
    o.ux = 0; o.uy = 1; o.uz = 0; o.tilt = 0;
    if (v.k === 'v') { o.x = v.x; o.y = v.y; o.z = v.z; o.yaw = v.yaw; return o; }
    const M = v.u ? this.unitM(v.u) : v.inst.M, s = v.s, f = s[3] || 0; let x = s[0], y = s[1], z = s[2], ux = 0, uy = 1, uz = 0;
    if (v.a) { rotL(v.a.axis, swingAng(v.a, v.inst, Anim.t), v.a.p); const L = _L, X = L[0] * x + L[4] * y + L[8] * z + L[12], Y = L[1] * x + L[5] * y + L[9] * z + L[13]; z = L[2] * x + L[6] * y + L[10] * z + L[14]; x = X; y = Y; ux = L[4]; uy = L[5]; uz = L[6]; }
    o.x = M[0] * x + M[4] * y + M[8] * z + M[12]; o.y = M[1] * x + M[5] * y + M[9] * z + M[13]; o.z = M[2] * x + M[6] * y + M[10] * z + M[14];
    if (f < 0 || f > 3) o.yaw = v.yaw; else { const a = f * Math.PI / 2, dx = Math.sin(a), dz = Math.cos(a); o.yaw = Math.atan2(M[0] * dx + M[8] * dz, M[2] * dx + M[10] * dz); }
    if (v.a) { o.ux = (M[0] * ux + M[4] * uy + M[8] * uz) * 4; o.uy = (M[1] * ux + M[5] * uy + M[9] * uz) * 4; o.uz = (M[2] * ux + M[6] * uy + M[10] * uz) * 4; o.tilt = Math.atan2(o.ux * Math.sin(o.yaw) + o.uz * Math.cos(o.yaw), o.uy); }
    return o;
  },
  // model voxels → world for a thing that moves (the same as in Town.draw, which fills the matrix only for what is on the screen)
  unitM(u) { const M = this.UM, s = u.it.model.size, cs = Math.cos(u.yaw) * .25, sn = Math.sin(u.yaw) * .25, hx = s[0] / 2, hz = s[2] / 2; M[0] = cs; M[2] = -sn; M[5] = .25; M[8] = sn; M[10] = cs; M[12] = u.x - (cs * hx + sn * hz); M[13] = u.y + (u.jy || 0); M[14] = u.z - (cs * hz - sn * hx); return M; },
  // the swinging part a seat point of a model rides on (found once per model)
  part(it, i) {
    const m = it.meta, A = m.sitA || (m.sitA = m.sit.map(s => { for (const p of m.parts) { const a = p.a; if (a && a.t === 'swing' && !a.walk && s[0] >= p.o[0] && s[0] <= p.o[0] + p.d[0] && s[1] - 1 >= p.o[1] && s[1] - 1 <= p.o[1] + p.d[1] && s[2] >= p.o[2] && s[2] <= p.o[2] + p.d[2]) return a; } return null; }));
    return A[i];
  },
  // somebody already sits there
  taken(x, y, z) { for (const L of [Town.ppl, Folk.list]) for (const c of L) if (Math.abs(c.x - x) < 1.3 && Math.abs(c.z - z) < 1.3 && Math.abs(c.y + 2 - y) < 4) return true; return false; },
  // ---- a voxel as a seat, by its shape alone ----
  // firm: something to sit on. Strictly: a block that is not a plant (benches and edges offered just by walking up to them);
  // any: whatever the player can stand on, a mossy stump, a tussock, a hedge, sand and grass, and the cells of a piece of furniture
  // without seats of its own (a crate, a table, a boulder of the catalog); then it is minus the number of the piece.
  firm(w, x, y, z, any) {
    const id = w.get(x, y, z);
    if (id) { const m = w.pm[id]; return w.transp[id] !== 2 && m !== MAT.flame && m !== MAT.lava && (any || m !== MAT.leaves && m !== MAT.petal && m !== MAT.biolum) ? id : 0; }
    if (!any || !w.occAt) return 0; const o = w.occAt(x, y, z), i = o && w.insts[o - 1]; return i && !i.it.meta.sit ? -o : 0;
  },
  // the top of (X, Y, Z) as a seat: room for a seated body above it (5 cells), and a side to face with room for the knees and the
  // chest and somewhere for the legs to go down. drop: air cells under the knees, 1 a kerb or a hummock, 2 to 3 a bench, more an
  // edge to dangle the legs from (a roof, a wall, a cliff, a pier). null: not a seat
  ledge(w, X, Y, Z, p, any) {
    if (!this.firm(w, X, Y, Z, any)) return null;
    for (let j = 1; j <= 5; j++) if (w.solid(X, Y + j, Z)) return null;
    let b = null, bs = -1e9; const tx = p.x - X - .5, tz = p.z - Z - .5, tl = Math.hypot(tx, tz) || 1;
    for (const [dx, dz] of SIT_DIRS) {
      if (w.solid(X + dx, Y + 1, Z + dz) || w.solid(X + dx, Y + 2, Z + dz)) continue;
      let drop = 0; while (drop < 6 && !w.solid(X + dx, Y - drop, Z + dz)) drop++;
      if (!drop) continue;   // a floor on that side: nowhere to put the legs
      // what decides the way the sitter looks: a back rest or a wall right behind (or behind a second row of the seat), else a table in front
      const deep = this.firm(w, X - dx, Y, Z - dz, any) && !w.solid(X - dx, Y + 1, Z - dz), back = w.solid(X - dx, Y + 1, Z - dz) || deep && w.solid(X - 2 * dx, Y + 1, Z - 2 * dz);
      const table = (w.solid(X + 2 * dx, Y + 1, Z + 2 * dz) || w.solid(X + 2 * dx, Y + 2, Z + 2 * dz)) && !w.solid(X + 2 * dx, Y + 5, Z + 2 * dz);   // a table or a bar (not a wall) one cell away
      const sc = (back ? 1.5 : 0) + (table ? 3 : 0) + (tx * dx + tz * dz) / tl;   // with neither, the sitter faces where the player stands
      // over a real drop the legs hang down and the hips move up to the edge (seen from outside and in first person, see posed())
      if (sc > bs) { const hang = drop >= 3 && !table, o = hang ? .3 : deep ? -.5 : 0; bs = sc; b = { k: 'v', X, Y, Z, any, drop, legs: hang ? 4 : drop >= 2 ? 6 : 1, x: X + .5 + dx * o, y: Y + 1, z: Z + .5 + dz * o, yaw: Math.atan2(dx, dz) }; }
    }
    return b;
  },
  // ---- the best seat within reach: the nearest one, those in front of the player first ----
  find(p) {
    const w = Walk.w, O = this.O, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw); let best = null, bs = 1e9;
    const rate = (x, y, z, bonus, inset) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d - (inset || 0) > SIT_R || y < p.y - 1.5 || y > p.y + 5.6) return 1e9; return d + (d < .6 ? 0 : 1.5 * (1 - (dx * sy + dz * cy) / d)) - (bonus || 0); };
    const item = (inst, u) => {
      const S = inst.it.meta.sit, sz = inst.it.model.size;
      for (let i = 0; i < S.length; i++) {
        const v = { k: 'i', inst, s: S[i], a: this.part(inst.it, i), u, yaw: 0 }, f = S[i][3] || 0; this.pose(v, O);
        const sc = rate(O.x, O.y, O.z, 0, Math.min(S[i][0], sz[0] - S[i][0], S[i][2], sz[2] - S[i][2]) / 4); if (sc >= bs || this.taken(O.x, O.y, O.z)) continue;   // a seat deep inside a sofa is reached from its edge
        if (f < 0 || f > 3) {   // no back: the player sits the way they came (a bench at a table: one of its two sides)
          v.yaw = Math.hypot(O.x - p.x, O.z - p.z) > .4 ? Math.atan2(O.x - p.x, O.z - p.z) : p.yaw;
          if (f === 4) { const M = u ? this.unitM(u) : inst.M, a = Math.atan2(M[8], M[10]); v.yaw = Math.abs(_wrap(v.yaw - a)) < Math.PI / 2 ? a : a + Math.PI; }
        }
        bs = sc; best = v;
      }
    };
    for (const inst of w.insts) { if (!inst || !inst.it.meta.sit) continue; const d = inst.d; if (Math.abs(inst.x + d[0] / 2 - p.x) > d[0] / 2 + SIT_R || Math.abs(inst.z + d[2] / 2 - p.z) > d[2] / 2 + SIT_R || Math.abs(inst.y - p.y) > 8) continue; item(inst, null); }
    for (const c of Town.cars) if (Math.abs(c.x - p.x) < 70 && Math.abs(c.z - p.z) < 70) for (const u of c.units) if (u.it.meta.sit && !(u.veh && u.veh.seats)) item(u.inst, u);
    // voxels, by shape alone. Around the player: a bench (a seat with air under it) and an edge at the level of the feet with a real
    // drop (a roof, a wall top, a cliff, a pier) are offered as soon as they are within reach; any other top with a side to sit facing
    // (a stump, a rock, a hummock, a kerb, a step of a roof, a crate, a table) when the player looks at it or right next to it
    const F = Math.round(p.y), X0 = Math.floor(p.x), Z0 = Math.floor(p.z), cp = Math.cos(p.pitch), ex = sy * cp, ey = Math.sin(p.pitch), ez = cy * cp, eye = Walk.eyeY;
    if (!w.hasBox(X0 - 6, Z0 - 6, X0 + 6, Z0 + 6)) return best;   // the land around is still loading: its shapes are read, never made for this (32_land.js col)
    const h = w.raycast(p.x, eye, p.z, ex, ey, ez, 12, 0), T = h && [p.x + ex * h.t, eye + ey * h.t, p.z + ez * h.t];
    for (let Y = F - 2; Y <= F + 4; Y++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const X = X0 + dx, Z = Z0 + dz, id = this.firm(w, X, Y, Z, 1); if (!id || w.solid(X, Y + 1, Z)) continue;
      let g = 0;   // how much it is looked at: its own column met by the ray at its top or below, or its top right next to the point met
      if (T) {
        if (h.x === X && h.z === Z && h.y <= Y && h.y >= Y - 6) { g = 2; for (let k = h.y + 1; k < Y; k++) if (!w.solid(X, k, Z)) { g = 0; break; } }
        if (!g) { const e = Math.hypot(T[0] - X - .5, T[2] - Z - .5); if (e < 1.6 && Math.abs(T[1] - Y - 1) < 1.3) g = 2 - e; }
      }
      const bench = id > 0 && !!this.firm(w, X, Y, Z, 0) && Y >= F && Y <= F + 2 && !w.solid(X, Y - 1, Z), edge = Y === F - 1;   // on top of anything, its edge is a seat
      if (!g && !bench && !edge) continue;
      const v = this.ledge(w, X, Y, Z, p, g || edge ? 1 : 0); if (!v || !g && !bench && v.drop < 3) continue;
      if (id < 0) v.o = -id;   // a piece of furniture: its cells are the seat
      const sc = rate(v.x, v.y, v.z, g ? 1.5 + g : 0, g ? 1.6 : 0); if (sc < bs && !this.taken(v.x, v.y, v.z)) { bs = sc; best = v; }
    }
    return best;
  },
  // the button for the action column (see Walk.refreshActs)
  btn() { return this.on ? `<button class="btn go" data-act="sit">${tr('🧍 Встать', '🧍 Stand up')}</button>` : this.near && !Walk.ride ? `<button class="btn go" data-act="sit">${tr('🪑 Сесть', '🪑 Sit down')}</button>` : ''; },
  emo() { return this.on ? '🧍' : this.near && !Walk.ride ? '🪑' : ''; },
  toggle() { if (this.on) { if (this.dir > 0) this.stand(); } else if (!Walk.ride) { const v = this.find(Walk.p); if (v) this.sit(v); } },
  // the seat of a neighbour's house is kept for the player, so nobody sits down on their lap
  book(v) {
    if (this.q) { if (this.q.by === this) this.q.by = null; this.q = null; }
    const f = v && Life.lotAt(v.x, v.z); if (f && f.spots) for (const s of f.spots) for (const q of s.seats) if (!q.by && Math.hypot(q.x - v.x, q.z - v.z) < 1.3) { q.by = this; this.q = q; return; }
  },
  // ---- sitting down: the player moves from where they stand to the seat and turns to look ahead ----
  sit(v) {
    const p = Walk.p, O = this.pose(v, this.O); if (p.fly) Walk.act('fly');
    this.on = v; this.dir = 1; this.t = this.k = 0; this.from = [p.x, p.y, p.z]; this.armed = false; this.L = null;
    v.oi = v.k === 'i' && !v.u ? Walk.w.insts.indexOf(v.inst) + 1 : v.o || 0;   // for the third-person camera: its rays pass through the seat
    this.dy = _wrap(O.yaw - p.yaw); this.dp = clamp(p.pitch, -.35, .3) - p.pitch;
    if (v.a) { const i = this.fade.indexOf(v.inst); if (i >= 0) this.fade.splice(i, 1); if (!v.inst.sw || v.inst.sw.a !== v.a) v.inst.sw = { a: v.a, k: 1 }; }
    this.book(O); this.near = null; this.lab = 'on'; Sfx.play('step', Walk.p); Walk.refreshActs();
  },
  // the feet position that puts the eyes of the seated player where a sitter's eyes are
  seat(o) { return [o.x + o.ux * SIT_HEAD, o.y + .1 + o.uy * SIT_HEAD - EYE, o.z + o.uz * SIT_HEAD]; },
  // a free place to stand up to: where the player came from, else in front of the seat, beside it, behind it, and at last on top of it
  way() {
    const v = this.on, O = this.pose(v, this.O), f = this.from; this.on = null;   // the walls are solid again for the search
    const free = (x, y, z) => !Walk.hitTest(x, y, z);
    let r = !v.u && Math.hypot(f[0] - O.x, f[2] - O.z) < 6 && free(f[0], f[1], f[2]) ? f : null;
    for (const d of [1.7, 2.5, 3.3]) for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      if (r) break; const x = O.x + Math.sin(O.yaw + a) * d, z = O.z + Math.cos(O.yaw + a) * d;
      for (let y = Math.ceil(O.y) + 1; y >= Math.ceil(O.y) - 5; y--) if (free(x, y, z) && !free(x, y - 1, z)) { r = [x, y, z]; break; }
    }
    if (!r) { r = [O.x, Math.ceil(O.y), O.z]; for (let i = 0; i < 12 && !free(r[0], r[1], r[2]); i++) r[1]++; }
    this.on = v; return r;
  },
  stand() { if (!this.on || this.dir < 0) return; this.from = this.way(); this.L = null; this.dir = -1; this.dy = this.dp = 0; Walk.refreshActs(); },
  // gets the player up at once (a teleport, flying off, leaving the world)
  end() { if (!this.on) return; const r = this.dir < 0 ? this.from : this.way(), p = Walk.p; p.x = r[0]; p.y = r[1]; p.z = r[2]; p.vy = 0; this.free(); },
  free() {
    const v = this.on, me = Walk.me; this.on = null; this.dir = 0; this.k = this.t = 0; this.lab = ''; this.nearT = 0; this.book(null);
    if (v && v.a && this.fade.indexOf(v.inst) < 0) this.fade.push(v.inst);
    if (me) { me.inst.legs = 0; me.inst.arms = 0; me.tilt = 0; }
    Walk.refreshActs();
  },
  // the joystick or a jump stands the player up (once the stick has been let go after sitting down)
  input(ml, jump) { if (ml < .2 && !jump) this.armed = true; else if (this.armed && this.dir > 0 && (ml > .5 || jump)) this.stand(); },
  // the seat is still there
  alive(v) { const w = Walk.w; return v.k === 'v' ? v.o ? w.occAt(v.X, v.Y, v.Z) === v.o : !!this.firm(w, v.X, v.Y, v.Z, v.any) : v.u ? Town.cars.indexOf(v.u.car || v.u) >= 0 : w.insts.indexOf(v.inst) >= 0; },
  tick(dt, p) {
    for (let i = this.fade.length - 1; i >= 0; i--) { const s = this.fade[i].sw; if (!s || (s.k += (1 - s.k) * Math.min(1, dt * 1.5)) < 1.02) { this.fade[i].sw = null; this.fade.splice(i, 1); } }
    if ((this.nearT -= dt) <= 0) {
      this.nearT = .2;
      if (this.on) { if (!this.alive(this.on)) this.end(); }
      else { const v = this.near = Walk.ride || p.fly || Drive.near || Who.on ? null : this.find(p), lab = v ? 'sit' : ''; if (lab !== this.lab) { this.lab = lab; Walk.refreshActs(); } }
    }
    const v = this.on; if (!v) return;
    const f = this.from; if (v.u) { const u = v.u, L = this.L; if (L) { f[0] += u.x - L[0]; f[1] += u.y - L[1]; f[2] += u.z - L[2]; } this.L = [u.x, u.y, u.z]; }   // the place on a deck sails along with it
    this.t = clamp(this.t + dt * this.dir / .5, 0, 1); const k = this.t * this.t * (3 - 2 * this.t), s = this.seat(this.pose(v, this.O));
    p.x = f[0] + (s[0] - f[0]) * k; p.y = f[1] + (s[1] - f[1]) * k; p.z = f[2] + (s[2] - f[2]) * k; p.vy = 0; p.ground = true; p.air = 0; Walk.jumpBuf = 0;
    p.yaw += this.dy * (k - this.k); p.pitch += this.dp * (k - this.k); this.k = k;
    if (v.a && v.inst.sw) { const s = v.inst.sw, K = this.dir > 0 ? clamp(.6 / v.a.amp, 1, 2.5) : 1; s.k += (K - s.k) * Math.min(1, dt * .9); }
    if (this.dir < 0 && this.t <= 0) this.free();
  },
  // First person on a seat that swings: the head leans with the seat, so the view pitches up and down (by how much of the lean
  // lies along the look; looking across the swing it stays level). Anything the player sits on or rides should carry the view like this.
  lean(yaw) { const v = this.on, O = this.O; return v && v.a ? -Math.atan2(O.ux * Math.sin(yaw) + O.uz * Math.cos(yaw), O.uy) * this.k : 0; },
  // the player's own body (third person, the neighbours' screens): walks to the seat, sits, leans with a swing
  body(me) {
    const v = this.on, p = Walk.p, O = this.pose(v, this.O), k = this.k, s = this.seat(O), f = this.from, h = me.inst.hip / 4, sat = k > .6, q = sat ? (k - .6) / .4 : 0;
    // the feet under the eyes while walking up; in the seat, the hips on its surface
    const bx = O.x + O.ux * (.1 - h), by = O.y + O.uy * (.1 - h), bz = O.z + O.uz * (.1 - h);
    me.x = p.x + (bx - s[0]) * q; me.y = p.y + (by - s[1]) * q; me.z = p.z + (bz - s[2]) * q;
    me.inst.legs = sat ? v.legs || v.s && v.s[4] || 1 : 0; me.inst.arms = sat ? Jam.on ? 1 : v.s && v.s[5] || 0 : 0; me.gait = sat ? 0 : 1; me.tilt = sat ? O.tilt : 0;
    me.yaw = sat ? O.yaw : Math.atan2((s[0] - f[0]) * this.dir, (s[2] - f[2]) * this.dir);
  },
};
