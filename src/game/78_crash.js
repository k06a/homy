// ---------- crashes: a vehicle driven fast enough breaks through fences and walls, and their blocks scatter around ----------
// One rule, no simulation. When the player's vehicle is stopped by blocks (Drive.glide), the blocks inside its body at the next pose are the
// obstacle (a step of one or two cells is not: the wheels climb it). Each has a strength by material; the blow has the energy ½·m·v² of the
// class of the vehicle (73_vcls.js). Enough energy → the blocks leave the world, the vehicle keeps going and loses that much speed, and the next
// moment hits the next layer; not enough → a dent: the blocks nearest to the bumper go as far as the energy reaches, a few around its rim
// crumble with them, and the vehicle bounces back. So a wall is chipped by a slow blow, holed by a fast one and gone through by a heavy fast
// one, and how deep the dent is follows the energy. Anything breaks, the hill and the rock too; only water and furniture stop the blow.
// Whatever lost its support comes down too, as if there were gravity (the kernel in 77_fall.js): the masonry over a hole, the wall and the
// edge of the floor over a long cut, a tree or a lamp post cut through. The pieces are rigid while they move: a part of a building drops
// straight down, a tree or a post turns about its foot and lies down. Where each of their blocks ends up is known before they start, so
// what is drawn is only a picture of an answer that is already there.
// The blocks are not lost: each flies along an arc to a free place on the ground nearby that is known at the moment of the blow, and becomes
// an ordinary block there. So the rubble costs nothing once it lies, is saved with the world like any edit, and the whole crash is one
// command of the history (68_hist.js): undo puts the wall back and takes the rubble away. Glass, leaves and cloth just burst into dust.
const CRASH = { v0: 8, v1: 2, K: 11, max: 800, wave: 1.2, G: 45, lose: .12, rim: .3 };   // below this speed (cells/s) a wall gets a push, not a blow (no dent); below v1 nothing breaks at all, above it light things (a bush, a stump, a picket fence) go even at a crawl when the energy is enough; units of strength one kJ breaks; flying cubes, seconds one crash lasts, gravity of the falling pieces (cells/s²), the share of their blocks that crumbles to dust; how many blocks around a dent crumble with it
// strength of a block by material (0 — water: never breaks) and the materials that leave no rubble
const CRASH_S = (() => { const s = new Float32Array(64).fill(1.5), M = MAT; for (const [m, v] of [[M.brick, 3], [M.wood, 1], [M.tile, 2], [M.grass, 2], [M.stone, 3.5], [M.concrete, 3.5], [M.metal, 3], [M.glass, .3], [M.water, 0], [M.fabric, .3], [M.dirt, 2], [M.sand, 1.2], [M.leaves, .1], [M.glow, .5], [M.marble, 3.5], [M.leather, .5], [M.screen, .5], [M.siding, 1.2], [M.books, .5], [M.flame, .1], [M.checker, 2], [M.petal, .05], [M.biolum, .1]]) s[m] = v; return s; })();
const CRASH_DUST = (() => { const s = new Uint8Array(64), M = MAT; for (const m of [M.glass, M.fabric, M.leaves, M.glow, M.flame, M.petal, M.biolum, M.screen]) s[m] = 1; return s; })();
const CRASH_SOIL = (() => { const s = new Uint8Array(64), M = MAT; for (const m of [M.grass, M.dirt, M.sand]) s[m] = 1; return s; })();   // the ground: a car cuts a hillside down to a step its wheels climb
// what a block is to the gravity kernel (77_fall.js) by its material: 255 an anchor (what never breaks), else what it may hang on. The ground
// is no anchor (Anton, build 462: after a blast nothing hangs, earth and sand included): a hill as generated stands because the kernel
// measures every block against how it stood before the blow; the rim of a crater that lost what held it comes down
const fallCls = m => CRASH_S[m] ? FALL_L[m] : 255;
const CRASH_N = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]];
const Crash = {
  list: [], res: new Set(), cur: null, t: 0, mesh: null, buf: null, n: 0, dirty: false, M: new Float32Array([1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1]),
  parts: [], rc: new Set(), bat: null, jobs: new Map(), wait: new Set(), cls: new Uint8Array(65536), sync: 0, PMx: new Float32Array(16),
  reset() { this.list.length = 0; this.res.clear(); this.cur = null; this.t = 0; this.n = 0; for (const p of this.parts) p.mesh.free(); this.parts.length = 0; this.rc.clear(); this.bat = null; this.jobs.clear(); this.wait.clear(); this.cls.fill(0); },
  // the blocks inside the body of the vehicle at a pose: { cells: [x, y, z, id, ...], cost, hard }, or null when nothing there is in the way.
  // hard: something there cannot be broken (furniture, water), so at most a dent; hcs: where those things are (the vehicle is dented there)
  scan(c, x, z, yaw) {
    const w = Walk.w, s = Math.sin(yaw), cs = Math.cos(yaw), slope = Math.tan(c.tilt || 0), seen = new Set(), cells = [], hcs = []; let cost = 0, hard = false;
    // the ground the wheels stand on (the lowest of them, 78_susp.js c.sg) is the road, not part of the blow: a nose that dives on its springs
    // under the braking of a crash does not dig the road away under itself (the vehicle would sink into the hole it made)
    let gl = -1e9; if (c.sg) { let m = 1e9; for (const g of c.sg) if (g != null && g < m) m = g; if (m < 1e9) gl = Math.round(m); }
    for (const u of c.units) {
      const ux = x + s * u.off, uz = z + cs * u.off, hl = u.len / 2 + .1, hw = u.wid / 2 + .1, na = Math.ceil(hl * 2), nb = Math.ceil(hw * 2), top = clamp(Math.ceil(u.ht), 4, 14);
      for (let i = -na; i <= na; i++) for (let j = -nb; j <= nb; j++) {
        const a = hl * i / na, b = hw * j / nb, X = Math.floor(ux + s * a + cs * b), Z = Math.floor(uz + cs * a - s * b), k = (X + 32768) * 65536 + Z + 32768;
        if (seen.has(k)) continue; seen.add(k);
        const by = Math.max(gl, Math.round(c.y - slope * (u.off + a)));   // where the wheels are; two cells up are a step they climb, anything higher is in the way
        const v0 = w.veh; w.veh = 1; const any = !Ground.clear(w, X, Z, by + 2, by + top); w.veh = v0;
        if (!any) continue;
        for (let Y = by; Y < by + top; Y++) {
          const id = w.get(X, Y, Z);
          if (!id) { if (w.occAt(X, Y, Z)) { hard = true; hcs.push(X, Y, Z, 0); } continue; }   // furniture stays (a lamp post, a bench): only the vehicle is dented
          if (w.transp[id] === 2 || w.plant[id] || w.shroom[id] === 1 && Grass.small(w, X, Y, Z)) continue;   // plants (grass, flowers, reeds, crops) lie down under the wheels (79_grass.js), they do not break
          const st = CRASH_S[w.pm[id]]; if (!st) { hard = true; hcs.push(X, Y, Z, id); continue; }
          if (CRASH_SOIL[w.pm[id]] && Y < by + DRIVE_STEP) continue;   // a hillside is cut down to a step the wheels then climb
          cells.push(X, Y, Z, id); cost += st;
        }
      }
    }
    return cells.length || hard ? { cells, cost, hard, hcs } : null;
  },
  // a blow too weak to go through: the blocks nearest to the middle of the bumper go first, as long as the energy lasts (a round dent with
  // a ragged edge), then a share of the blocks around its rim crumbles with them. Returns the cells, in the order of scan
  dent(c, S, E, x, z, yaw) {
    const w = Walk.w, s = Math.sin(yaw), cs = Math.cos(yaw), sg = Math.sign(c.v || 1), yb = c.y + 3, src = S.cells, ord = [];
    for (let i = 0; i < src.length; i += 4) {
      const dx = src[i] + .5 - x, dz = src[i + 2] + .5 - z, al = (dx * s + dz * cs) * sg, lat = dx * cs - dz * s;
      ord.push([al * 1.4 + Math.abs(lat) * .45 + Math.abs(src[i + 1] + .5 - yb) * .55 + hash2(src[i] * 7 + src[i + 1], src[i + 2], 41) * 1.2, i]);
    }
    ord.sort((a, b) => a[0] - b[0]);
    const out = [], got = new Set(), key = (X, Y, Z) => (X & 1023) + (Z & 1023) * 1024 + (Y & 1023) * 1048576; let left = E;
    for (const [, i] of ord) { const st = CRASH_S[w.pm[src[i + 3]]]; if (st > left) continue; left -= st; out.push(src[i], src[i + 1], src[i + 2], src[i + 3]); got.add(key(src[i], src[i + 1], src[i + 2])); }
    if (!out.length) return out;
    // the rim: neighbours across the face of the blow (up, down and to both sides) may crumble too; whatever hangs over the dent then is gravity's (note)
    const ax = Math.abs(cs) > Math.abs(s) ? [1, 0] : [0, 1], n0 = out.length, fl = Math.floor(c.y), cap = Math.ceil(n0 / 4 * .6) * 4;
    for (let i = 0; i < n0 && out.length - n0 < cap; i += 4) {
      const X = out[i], Y = out[i + 1], Z = out[i + 2];
      for (const [ex, ey, ez] of [[0, 1, 0], [0, -1, 0], [ax[0], 0, ax[1]], [-ax[0], 0, -ax[1]]]) {
        const nx = X + ex, ny = Y + ey, nz = Z + ez, k = key(nx, ny, nz); if (ny < fl || got.has(k)) continue;
        const id = w.get(nx, ny, nz); if (!id || w.transp[id] === 2 || !CRASH_S[w.pm[id]] || hash2(nx * 13 + ny, nz, 77) > CRASH.rim) continue;
        got.add(k); out.push(nx, ny, nz, id); if (out.length - n0 >= cap) break;
      }
    }
    return out;
  },
  // the blow: 1 — the way has been cleared, 2 — a dent (the vehicle bounced back), 0 — nothing broke
  hit(c, x, z, yaw) {
    const sp = Math.abs(c.v), w = Walk.w, me = !!Walk.ride && (Walk.ride === c || Walk.ride.car === c); if (sp < CRASH.v1 || c.ghost || !w.inf || !w.T || Net.ro || me && Law.ro()) return 0;
    const S = this.scan(c, x, z, yaw); if (!S) return 0;
    const E = Vcls.energy(c, sp) * CRASH.K, dent = S.hard || S.cost > E; if (dent && sp < CRASH.v0) return 0;
    const cells = dent ? this.dent(c, S, E, x, z, yaw) : S.cells, sg = Math.sign(c.v || 1);   // the way it was going
    if (!cells.length) {   // nothing gives (a lamp post, a bollard, a bench): the vehicle alone takes the blow and bounces back
      if (!dent || !S.hcs.length) return 0;
      c.v = -Math.sign(c.v) * Math.min(3, sp * .12); { const tn = now(); if (tn - (this.sT || 0) > 130) { this.sT = tn; Sfx.play('crash', c); } } c.shake = Math.max(c.shake || 0, 1);
      Dent.wall(c, S.hcs, x, z, yaw, sg, Vcls.energy(c, sp) * .8, null); return 2;
    }
    if (dent) c.v = -Math.sign(c.v) * Math.min(3, sp * .12); else c.v *= Math.sqrt(Math.max(.04, 1 - S.cost / E));
    this.smash(c, cells, x, z, yaw, sg, sp, dent, dent ? E : S.cost, false);
    Dent.wall(c, S.hcs.length ? S.cells.concat(S.hcs) : S.cells, x, z, yaw, sg, dent ? Vcls.energy(c, sp) * .8 : S.cost / CRASH.K, this.cur);   // the vehicle takes its share of the blow where it landed (78_dent.js)
    return dent ? 2 : 1;
  },
  // the blocks of a blow leave the world: one command of the history for the whole crash, the rubble flies to the ground around
  // (dust: everything bursts into splinters, as a stick under a wheel)
  smash(c, cells, x, z, yaw, sg, sp, dent, en, dust) {
    const w = Walk.w, me = !!Walk.ride && (Walk.ride === c || Walk.ride.car === c);
    if (me) Law.harm(cells, 4, 'crash');   // the player broke into somebody else's house: the police (79_law.js); an angry driver is not the player
    Net.cr = 1;   // playing together: the owner's record of this guest's actions marks it as a crash
    const ox = Math.floor(x), oz = Math.floor(z);
    // one command for the whole crash: the blows of the next moments join it
    let cmd = this.cur; const fresh = !cmd || this.t <= 0 || Hist.list[Hist.at - 1] !== cmd;
    if (this.bat && (fresh || !this.fits(this.bat, cells))) this.flush();
    if (fresh) cmd = this.cur = this.cmd(); this.t = CRASH.wave; this.wait.add(cmd);
    this.note(cells, cmd, c, x, z, Math.sin(yaw) * sg, Math.cos(yaw) * sg);   // the building as it stood before the blow: gravity is worked out from it a moment later
    Flood.cur = cmd; try { for (let i = 0; i < cells.length; i += 4) w.set(cells[i], cells[i + 1], cells[i + 2], 0); } finally { Flood.cur = null; }
    const fb = dent ? -.4 : 1, fx = Math.sin(yaw) * sg * fb, fz = Math.cos(yaw) * sg * fb, nAll = cells.length / 4, sd = (ox * 73 + oz * 31 + cmd.rec.length) | 0, before = cmd.rec.length;
    for (let i = 0; i < cells.length; i += 4) cmd.rec.push(cells[i], cells[i + 1], cells[i + 2], cells[i + 3], 0);   // all removals before the landings: undo walks backwards
    for (let i = 0, q = 0; i < cells.length; i += 4, q++) {
      const X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id = cells[i + 3], h = hash2(X + Y * 57, Z, sd), h2 = hash2(Z - Y * 31, X, sd + 9);
      if (dust || CRASH_DUST[w.pm[id]]) { if (dust || q % 3 === 0) this.dust(X, Y, Z, id, fx * sp * .3 + (h - .5) * 8, 3 + h2 * 6, fz * sp * .3 + (h2 - .5) * 8); continue; }
      let to = null;
      for (let k = 0; k < 3 && !to; k++) {
        const hk = hash2(X + k * 7, Z + Y, sd + 21 + k), a = Math.atan2(fx, fz) + (hk - .5) * (dent ? 3.4 : 2.2 + k), d = dent ? 1 + h * 3 + k : 2 + h * (3 + sp * .12 + Math.sqrt(nAll) * .3) + k * 2;   // a dent: the rubble pours down at the foot of the wall, back towards the vehicle and aside
        to = this.spot(c, Math.floor(X + .5 + Math.sin(a) * d), Math.floor(Z + .5 + Math.cos(a) * d), Y);
      }
      if (!to || this.list.length >= CRASH.max) { this.dust(X, Y, Z, id, (h - .5) * 6, 2 + h2 * 3, (h2 - .5) * 6); continue; }
      const ri = cmd.rec.push(to[0], to[1], to[2], 0, id); this.keep(to[0], to[1], to[2]);
      const dy = Y - to[1], dist = Math.hypot(to[0] - X, to[2] - Z);
      this.list.push({ x0: X, y0: Y, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: 0, T: .3 + dist * .035 + Math.sqrt(Math.max(0, dy)) * .09 + h2 * .25, h: 1.5 + h2 * (2 + sp * .08), id, cmd, s: 1, ri });
    }
    cmd.grow(before);
    if (fresh) { Build.push(cmd); if (nAll >= 12) Evt.emit({ k: 'crash', x, z }); } else { Save.touch(); Walk.refreshHist(); }
    { const tn = now(); if (tn - (this.sT || 0) > 130) { this.sT = tn; Sfx.play(dust ? 'step' : 'crash', c); } } c.shake = Math.max(c.shake || 0, dust ? .4 : 1); if (me) Drive.wild += Math.min(1.2, en / 120);
  },
  // A lone low thing at the bumper (a stick, a stump, a post two or three cells high, at most two by two cells): the wheels just go over it
  // and crush it, at any speed, pulling away from a standstill too. A wall, a fence across the way, a kerb or the ground is not lone and is
  // left to the blow (hit). (x, z, yaw): the pose the vehicle moves to, sg: forwards (1) or backwards (-1). Returns true when it crushed something
  crush(c, x, z, yaw, sg) {
    const w = Walk.w; if (c.ghost || !w.inf || Net.ro) return false;
    const s = Math.sin(yaw), cs = Math.cos(yaw), slope = Math.tan(c.tilt || 0), hl = c.len / 2, hw = c.wid / 2 - .2, seen = new Set(), cells = [];
    // a column that is such a thing: a breakable block two cells up from the wheels, nothing three and four up
    const post = (X, by, Z) => { const id = w.get(X, by + 1, Z); return id && w.solid(X, by + 1, Z) && w.transp[id] !== 2 && CRASH_S[w.pm[id]] && !CRASH_SOIL[w.pm[id]] && !w.solid(X, by + 3, Z) && !w.solid(X, by + 4, Z) && !w.occAt(X, by + 1, Z); };
    for (let a = hl - 1.2; a <= hl + .31; a += .5) for (let b = -hw; b <= hw + 1e-6; b += .5) {
      const aa = a * sg, X = Math.floor(x + s * aa + cs * b), Z = Math.floor(z + cs * aa - s * b), k = (X + 32768) * 65536 + Z + 32768;
      if (seen.has(k)) continue; seen.add(k);
      { const dx = X + .5 - x, dz = Z + .5 - z, al = (dx * s + dz * cs) * sg, lt = dx * cs - dz * s; if (al > hl + .45 || Math.abs(lt) > c.wid / 2 + .45) continue; }   // only a column the body reaches at that pose (not the next cell over)
      const by = Math.round(c.y - slope * aa); if (!post(X, by, Z)) continue;
      // the thing at the height of the bumper around it: at most four columns, all of them as low
      const blob = [[X, Z]], bs = new Set([k]); let lone = true;
      for (let i = 0; i < blob.length && lone; i++) for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = blob[i][0] + ex, nz = blob[i][1] + ez, nk = (nx + 32768) * 65536 + nz + 32768; if (bs.has(nk) || !w.solid(nx, by + 1, nz)) continue;
        if (blob.length >= 4 || !post(nx, by, nz)) { lone = false; break; }
        bs.add(nk); blob.push([nx, nz]);
      }
      if (!lone) continue;
      for (const [bx, bz] of blob) { seen.add((bx + 32768) * 65536 + bz + 32768); for (let Y = by; Y <= by + 2; Y++) { const id = w.get(bx, Y, bz); if (id && w.transp[id] !== 2 && CRASH_S[w.pm[id]] && !(CRASH_SOIL[w.pm[id]] && Y === by)) cells.push(bx, Y, bz, id); } }
    }
    if (!cells.length) return false;
    this.smash(c, cells, x, z, yaw, sg, Math.max(3, Math.abs(c.v)), false, cells.length, true);
    c.v *= .92; return true;   // a small jolt
  },
  // ---- gravity (77_fall.js) ----
  // The blows of one pass through a wall are worked out together: the first takes a picture of the blocks around (snap), the next ones
  // only add their cells, and a moment after the last one the kernel says what comes down (flush → collapse).
  // the region of the picture round the cells (x, y, z, id, …)
  // (reach: a blast looks this far round its cells instead of FALL.r: whatever stands within twice the reach of a charge is measured)
  reg(cells, reach) {
    const R = Math.max(FALL.r, reach || 0) + 2; let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9;
    for (let i = 0; i < cells.length; i += 4) { const X = cells[i], Y = cells[i + 1], Z = cells[i + 2]; if (X < ax) ax = X; if (X > bx) bx = X; if (Y < ay) ay = Y; if (Y > by) by = Y; if (Z < az) az = Z; if (Z > bz) bz = Z; }
    // layer 0 and the outer ring stay empty (the kernel checks no bounds); layer 1 and the ring next to the outer one are anchors
    const x0 = ax - R, z0 = az - R, y0 = ay - 2, nx = bx - ax + 1 + 2 * R, nz = bz - az + 1 + 2 * R, y1 = Math.min(LSY - 1, by + FALL.up);
    return { x0, y0, z0, nx, nz, y1, nyA: y1 - y0 + 2 };
  },
  // the picture: the cells (or a region from reg); core: the chunks of the region are staged in the Rust core (BoomCore, 79_boom.js)
  snap(cells, core, reach) {
    const w = Walk.w, r = cells.nyA ? cells : this.reg(cells, reach), { x0, y0, z0, nx, nz, y1, nyA } = r;
    if (core) { const [g, top] = BoomCore.snap(r); if (Core.verify) { const j = this.snap(r); if (j.ny !== top + 2 || j.g.some((v, k) => v !== g[k])) Core.miss('snap', [x0, y0, z0, nx, nz, j.ny, top + 2, j.g.findIndex((v, k) => v !== g[k])]); } return { w, g, x0, y0, z0, nx, ny: top + 2, nz, hit: [], t: 0, T: 0 }; }
    return this.drain(this.snapG(r));
  },
  drain(g) { let r; while (!(r = g.next()).done); return r.value; },
  // the same picture taken a column of chunks at a time (a blast takes it over a few frames, Boom.work)
  *snapG(cells, reach) {
    const w = Walk.w, r = cells.nyA ? cells : this.reg(cells, reach), { x0, y0, z0, nx, nz } = r;
    // the highest chunk with anything in it bounds the picture (the region reaches FALL.up over the blow, mostly air: a power-14 blast
    // allocated 66 MB where 25 do)
    let hc = -1, nq = 0; for (let cz = (z0 + 1) >> 4; cz <= (z0 + nz - 2) >> 4; cz++) for (let cx = (x0 + 1) >> 4; cx <= (x0 + nx - 2) >> 4; cx++) { const col = w.own(cx, cz); for (let cy = Math.min(LNCY - 1, r.y1 >> 4); cy > hc; cy--) if (w.one(col, cy) !== 0 || col.occ && col.occ[cy]) { hc = cy; break; } if (!(++nq & 7)) yield; }   // (a column kept packed is unpacked here: a few at a time)
    const y1 = r.y1, yc = Math.max(y0 + 2, Math.min(y1, (hc << 4) + 15)), nyA = yc - y0 + 2;
    const g = new Uint8Array(nx * nyA * nz), cls = this.cls, pm = w.pm, tp = w.transp; let top = 1;
    yield;
    for (let cz = (z0 + 1) >> 4; cz <= (z0 + nz - 2) >> 4; cz++) for (let cx = (x0 + 1) >> 4; cx <= (x0 + nx - 2) >> 4; cx++, yield) {
      const col = w.own(cx, cz), X0 = Math.max(cx << 4, x0 + 1), X1 = Math.min((cx << 4) + 15, x0 + nx - 2), Z0 = Math.max(cz << 4, z0 + 1), Z1 = Math.min((cz << 4) + 15, z0 + nz - 2);
      for (let cy = Math.max(0, (y0 + 1) >> 4); cy <= yc >> 4; cy++) {
        const ch = w.brick(col, cy), oc = col.occ && col.occ[cy]; if (ch === 0 && !oc) continue; const uni = typeof ch === 'number', Y0 = Math.max(cy << 4, y0 + 1, 0), Y1 = Math.min((cy << 4) + 15, yc);
        if (uni && !oc) {   // a chunk of one block (rock underground): whole rows at once
          let v = cls[ch]; if (!v) { const m = pm[ch]; v = cls[ch] = tp[ch] === 2 ? 1 : fallCls(m); } if (v === 1) continue;
          for (let Y = Y0; Y <= Y1; Y++) {
            const ly = Y - y0; if (ly > top) top = ly;
            for (let Z = Z0; Z <= Z1; Z++) { const lz = Z - z0, o = (ly * nz + lz) * nx - x0; if (ly === 1 || lz === 1 || lz === nz - 2) g.fill(255, o + X0, o + X1 + 1); else { g.fill(v, o + X0, o + X1 + 1); if (X0 - x0 === 1) g[o + X0] = 255; if (X1 - x0 === nx - 2) g[o + X1] = 255; } }
          }
          continue;
        }
        for (let Y = Y0; Y <= Y1; Y++) for (let Z = Z0; Z <= Z1; Z++) for (let X = X0; X <= X1; X++) {
          const o = (Y & 15) << 8 | (Z & 15) << 4 | (X & 15), id = uni ? ch : ch[o];
          if (!id) { if (oc && oc[o]) { const ly = Y - y0; g[(ly * nz + Z - z0) * nx + X - x0] = 255; if (ly > top) top = ly; } continue; }   // furniture stands and holds what rests on it
          let v = cls[id]; if (!v) { const m = pm[id]; v = cls[id] = tp[id] === 2 ? 1 : fallCls(m); } if (v === 1) continue;
          const lx = X - x0, ly = Y - y0, lz = Z - z0; if (lx === 1 || lx === nx - 2 || lz === 1 || lz === nz - 2 || ly === 1) v = 255;
          g[(ly * nz + lz) * nx + lx] = v; if (ly > top) top = ly;
        }
      }
    }
    if (top >= y1 - y0) { const o = top * nz * nx; for (let i = 0; i < nz * nx; i++) if (g[o + i]) g[o + i] = 255; }   // a tower taller than the region: its top is held
    const ny = top + 2;
    return { w, g: g.subarray(0, nx * ny * nz), x0, y0, z0, nx, ny, nz, hit: [], t: 0, T: 0 };
  },
  fits(b, cells) {
    for (let i = 0; i < cells.length; i += 4) { const lx = cells[i] - b.x0, ly = cells[i + 1] - b.y0, lz = cells[i + 2] - b.z0; if (lx < 2 + FALL.r / 2 || lx > b.nx - 3 - FALL.r / 2 || lz < 2 + FALL.r / 2 || lz > b.nz - 3 - FALL.r / 2 || ly < 2 || ly > b.ny - 2) return false; }
    return true;
  },
  note(cells, cmd, c, x, z, fx, fz, reach) { this.drain(this.noteG(cells, cmd, c, x, z, fx, fz, reach)); },
  *noteG(cells, cmd, c, x, z, fx, fz, reach) {
    const b = this.bat || (this.bat = this.snap(cells, false, reach));
    // typed pieces, one a blow (a blast: a million cells; a JS array of them took 8 bytes a number and its slack)
    const n = cells.length >> 2, h = new Int32Array(n); b.hit.push(h);
    for (let i = 0, k = 0; k < n; i += 4, k++) { h[k] = ((cells[i + 1] - b.y0) * b.nz + cells[i + 2] - b.z0) * b.nx + cells[i] - b.x0; if ((k & 65535) === 65535) { b.t = 0; yield; } }
    b.cmd = cmd; b.c = c; b.x = x; b.z = z; b.fx = fx; b.fz = fz; b.t = 0;
  },
  // the blows are over: ask the kernel (in a worker thread when there is one; the answer comes back to solved)
  flush(now) {
    const b = this.bat; if (!b) return; this.bat = null; if (!b.cmd) return;   /* a blow that failed before it was noted asks nothing */ const H = b.hit, hit = H.length === 1 ? H[0] : new Int32Array(H.reduce((n, h) => n + h.length, 0)), g = b.g; if (H.length > 1) H.reduce((o, h) => (hit.set(h, o), o + h.length), 0); b.g = b.hit = null;
    if (!now && !this.sync) { const m = { g, nx: b.nx, ny: b.ny, nz: b.nz, hit }, j = LodPool.fall(m, [g.buffer, hit.buffer]) || MeshW.fall(m, [g.buffer, hit.buffer]); if (j) { this.jobs.set(j, b); return; } }
    this.collapse(b, Fall.solve(g, b.nx, b.ny, b.nz, hit));
  },
  solved(j, r) { const b = this.jobs.get(j); if (!b) return; this.jobs.delete(j); this.answer(b, r); },
  // (a question of the world's gravity, 78_bear.js, may ask again with a larger picture before anything comes down)
  answer(b, r) { if (b.gv && !Bear.heard(b, r)) { if (b.gv.sent) Bear.done(b); return; } this.collapse(b, r); if (b.gv) Bear.done(b); },
  ck(x, y, z) { return (y * 65536 + z + 32768) * 65536 + x + 32768; },
  // the cell is kept for a block on its way to it: nothing else comes to rest there (rest), here and in the copy of the land the
  // blasts work on (BoomCore.mark: a crash or a fall in the middle of a blast's work kept its cells in JS only, and the core laid
  // the rubble of the next charge into them)
  keep(x, y, z) { this.rc.add(this.ck(x, y, z)); if (typeof BoomCore !== 'undefined') BoomCore.mark(x, y, z); },
  // … and let go when that block will never come (it crumbled on a body, went into the water, came to rest elsewhere): a cell kept
  // for nothing held up whatever was laid on it (loose: "a block still on its way there"), one cell over the ground, for good:
  // stones in the air after a blast where people or cars stood (tools/rubble.test.mjs, the blast among bodies). (No copy in the
  // core to tell: nothing lands while the blasts that staged one still work, update)
  free(x, y, z) { this.rc.delete(this.ck(x, y, z)); },
  open(w, x, y, z) { return !w.get(x, y, z) && !w.occAt(x, y, z) && !this.rc.has(this.ck(x, y, z)); },
  // where a block let go at (X, ys, Z) comes to rest: down its column to the first thing that holds it; roll: how many times it may
  // slide off into a lower neighbouring column on the way (that makes heaps with slopes instead of towers). Null: lost (water, no room)
  rest(w, X, ys, Z, roll, h) {
    let y = ys, n = 0; while (!this.open(w, X, y, Z)) { if (++n > 24) return null; y++; }
    for (let r = 0; ; r++) {
      while (this.open(w, X, y - 1, Z)) if (--y < ys - 60 || y < 1) return null;
      const id = w.get(X, y - 1, Z); if (id && w.transp[id] === 2) return null;
      if (r >= roll) break; let moved = false;
      for (let k = 0; k < 4 && !moved; k++) { const d = CRASH_N[1 + ((k + h) & 3)], x = X + d[0], z = Z + d[2]; if (this.open(w, x, y, z) && this.open(w, x, y - 1, z)) { X = x; Z = z; moved = true; } }
      if (!moved) break;
    }
    return [X, y, Z];
  },
  // the answer of the kernel becomes pieces in the air. Everything is added to the command of the crash, so one undo step brings it all back
  collapse(b, r) {
    const cmd = b.cmd, w = b.w; if (!cmd.on || w !== Walk.w || Hist.list.indexOf(cmd) < 0 || !r.idx.length) return;
    const nx = b.nx, nz = b.nz, before = cmd.rec.length, P = []; Net.cr = 1; this.wait.add(cmd);   // what comes down is checked once it lies (firm)
    cmd.rec.room(2 * r.idx.length + 16);   // room for the cells and their landings at once, not doubling on the way (a blast: a million)
    for (let c = 0; c + 1 < r.comp.length; c++) {
      const cells = [];
      for (let i = r.comp[c]; i < r.comp[c + 1]; i++) { const q = r.idx[i], X = q % nx + b.x0, Z = Math.floor(q / nx) % nz + b.z0, Y = Math.floor(q / (nx * nz)) + b.y0, id = w.get(X, Y, Z); if (id && w.transp[id] !== 2) cells.push(X, Y, Z, id); }
      Bear.mute++; try { for (let i = 0; i < cells.length; i += 4) { w.set(cells[i], cells[i + 1], cells[i + 2], 0); cmd.rec.push(cells[i], cells[i + 1], cells[i + 2], cells[i + 3], 0); } } finally { Bear.mute--; }   // (what falls is the answer of gravity, not a new question to it)
      if (cells.length) P.push(cells, r.att[c]);
    }
    let all = 0;
    for (let i = 0; i < P.length; i += 2) { all += P[i].length >> 2; if (this.slim(P[i])) this.topple(b, P[i]); else this.sink(b, P[i]); }
    cmd.grow(before); cmd.rec.pack(); Save.touch(); Walk.refreshHist();
    if (all >= 12) Evt.emit({ k: 'crash', x: b.x, z: b.z });
  },
  // a tree, a post, a chimney: tall on a narrow foot
  slim(cells) {
    let y0 = 1e9, y1 = -1e9; for (let i = 1; i < cells.length; i += 4) { if (cells[i] < y0) y0 = cells[i]; if (cells[i] > y1) y1 = cells[i]; }
    let ax = 1e9, az = 1e9, bx = -1e9, bz = -1e9; for (let i = 0; i < cells.length; i += 4) if (cells[i + 1] <= y0 + 1) { if (cells[i] < ax) ax = cells[i]; if (cells[i] > bx) bx = cells[i]; if (cells[i + 2] < az) az = cells[i + 2]; if (cells[i + 2] > bz) bz = cells[i + 2]; }
    const H = y1 - y0 + 1, fw = Math.max(bx - ax, bz - az) + 1; return H >= 6 && fw <= 12 && H >= 2.5 * fw;
  },
  // a part of a building comes straight down. Blocks that fall the same distance move as one rigid piece; the bottom ones land first,
  // the next ones on top of them or, off a heap, beside it
  sink(b, cells) {
    const w = b.w, cmd = b.cmd, n = cells.length >> 2, ord = new Int32Array(n), sd = (b.x0 * 73 + b.z0 * 31 + cmd.rec.length) | 0; for (let i = 0; i < n; i++) ord[i] = i;
    ord.sort((p, q) => cells[p * 4 + 1] - cells[q * 4 + 1] || cells[p * 4 + 2] - cells[q * 4 + 2] || cells[p * 4] - cells[q * 4]);
    const G = new Map(), yb = cells[ord[0] * 4 + 1];
    for (let o = 0; o < n; o++) {
      const i = ord[o] * 4, X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id = cells[i + 3], h = hash2(X + Y * 57, Z, sd), dustM = CRASH_DUST[w.pm[id]];
      if (dustM || h < CRASH.lose) { if (o % 3 === 0) this.dust(X, Y, Z, id, (h - .5) * 5, 1 + h * 3, (hash2(Z, X + Y, sd + 5) - .5) * 5); continue; }
      const to = this.rest(w, X, Y, Z, 2, (h * 64) | 0); if (!to) continue;
      this.keep(to[0], to[1], to[2]); const rec = cmd.rec.push(to[0], to[1], to[2], 0, id);
      const d = Y - to[1]; if (d <= 0 && to[0] === X && to[2] === Z) { w.set(X, Y, Z, id); continue; }   // it lies on something after all
      if ((to[0] !== X || to[2] !== Z) && this.list.length < CRASH.max - 200) { this.list.push({ x0: X, y0: Y, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: -(Y - yb) * .012, T: Math.sqrt(2 * Math.max(1, d) / CRASH.G) + .12, h: .4, id, cmd, s: 1 }); continue; }
      let g = G.get(d); if (!g) G.set(d, g = { src: [], fin: [] }); g.src.push(X, Y, Z, id); g.fin.push(rec);
    }
    for (const [d, g] of G) this.piece({ k: 0, cmd, c: b.c, d, src: g.src, fin: g.fin, t: -(g.src[1] - yb) * .012, T: Math.sqrt(2 * Math.max(d, .5) / CRASH.G) });
  },
  // a tree or a post cut through lies down: it turns a quarter about the front edge of its foot, the way the car pushed it.
  // A quarter turn about an axis of the grid maps blocks to blocks exactly; then each one settles down its column, so the trunk lies
  // on the ground (or over a fence) and the crown is a heap at its end
  topple(b, cells) {
    const w = b.w, cmd = b.cmd, n = cells.length >> 2; let y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < cells.length; i += 4) { if (cells[i + 1] < y0) y0 = cells[i + 1]; if (cells[i + 1] > y1) y1 = cells[i + 1]; }
    const dx = Math.abs(b.fx) >= Math.abs(b.fz) ? Math.sign(b.fx) || 1 : 0, dz = dx ? 0 : Math.sign(b.fz) || 1;   // pushed ahead by the car: a post lies flat in its way and is driven over
    // the hinge: the front edge of the foot, on the ground under it
    let f = -1e9, hx = 0, hz = 0; for (let i = 0; i < cells.length; i += 4) if (cells[i + 1] === y0) { const s = cells[i] * dx + cells[i + 2] * dz; if (s > f) { f = s; hx = cells[i]; hz = cells[i + 2]; } }
    let hy = y0; while (hy > y0 - 30 && hy > 1 && this.open(w, hx, hy - 1, hz)) hy--;
    const ord = new Int32Array(n), ys = new Int32Array(n); for (let i = 0; i < n; i++) { ord[i] = i; ys[i] = Math.max(hy, hy - (cells[i * 4] * dx + cells[i * 4 + 2] * dz - f)); }
    ord.sort((p, q) => ys[p] - ys[q] || cells[p * 4 + 1] - cells[q * 4 + 1] || cells[p * 4] - cells[q * 4] || cells[p * 4 + 2] - cells[q * 4 + 2]);
    const fin = [], src = [];
    for (let o = 0; o < n; o++) {
      const i = ord[o] * 4, X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id = cells[i + 3], a = f + 1 + Y - hy; src.push(X, Y, Z, id);
      const to = this.rest(w, dx ? dx * a : X, ys[ord[o]], dz ? dz * a : Z, 0, 0); if (!to) continue;
      this.keep(to[0], to[1], to[2]); fin.push(cmd.rec.push(to[0], to[1], to[2], 0, id));
    }
    const H = y1 - hy + 1;
    this.piece({ k: 1, cmd, c: b.c, src, fin, t: -.1, T: .75 + Math.sqrt(H) * .13, dx, dz, px: dx ? (dx > 0 ? f + 1 : -f) : hx + .5, py: hy, pz: dz ? (dz > 0 ? f + 1 : -f) : hz + .5 });
  },
  // ---- the rubble lies on something ----
  // Where a thrown block or a falling piece lands is worked out when it sets off, from the world as it is then; the kernel may answer
  // later and bring down the very roof a block was aimed at, so a block could land on air. Once nothing of a command is in the air any
  // more (idle), every block it put down that lies on nothing goes on down its column (firm), the lowest first, so a heap settles as a
  // whole. The old landing is taken back (its record puts nothing) and the new one is added at the end of the command: undo walks
  // backwards, so the cell is emptied before what the blow took from there comes back
  // (a blast waits for its last look at the things around too: a thing that came down leaves the rubble that lay on it on nothing; Boom.after)
  idle(c) { return c.on && this.quiet(c); },
  quiet(c) { return !this.parts.some(p => p.cmd === c) && !this.list.some(p => p.cmd === c) && !(typeof Boom !== 'undefined' && (Boom.jobs.length || Boom.q.some(p => p.cmd === c) || Boom.aft.some(a => a.cmd === c))); },
  firm(cmd) {
    const w = Walk.w; if (!cmd.on || !w) return 0; if (Hist.list.indexOf(cmd) < 0) { this.wets(cmd, w); return 0; }
    const R = cmd.rec, n = R.length, L = [];
    for (let i = 0; i < n; i++) if (R.to(i)) this.rc.delete(this.ck(R.x(i), R.y(i), R.z(i)));   // all of it has landed: its cells are no longer kept for it
    const wq = cmd.wq && cmd.wq.length ? new Set(cmd.wq) : null;   // its water is not down yet (wets): water standing in such a cell is the sea's
    for (let i = 0; i < n; i++) if (R.to(i) && !(wq && wq.has(i)) && w.get(R.x(i), R.y(i), R.z(i)) === R.to(i) && this.loose(w, R.x(i), R.y(i), R.z(i))) L.push(i);
    if (!L.length) { this.wets(cmd, w); return 0; }
    L.sort((a, b) => R.y(a) - R.y(b) || a - b);
    const before = R.length, newer = Hist.list[Hist.at - 1] !== cmd; let k = 0; Net.cr = 1;
    for (const i of L) {
      const X = R.x(i), Y = R.y(i), Z = R.z(i), id = R.to(i); if (w.get(X, Y, Z) !== id || !this.loose(w, X, Y, Z)) continue;
      Flood.cur = cmd; Bear.mute++; try { w.set(X, Y, Z, 0); } finally { Flood.cur = null; Bear.mute--; } k++;
      if (newer) R.push(X, Y, Z, id, 0); else R.set(i, 0);   // (a newer step may have lifted the stone and put it down here again: what was is not rewritten then)
      const to = this.rest(w, X, Y, Z, 2, (hash2(X + Y * 57, Z, 11) * 64) | 0); if (!to) continue;   // into the water: gone, as a thrown block
      if (Occ.body(to[0], to[1], to[2])) { this.dust(to[0], to[1] + 1, to[2], id, 0, 3, 0); continue; }   // never into a body (71_occ.js): it crumbles on it
      R.push(to[0], to[1], to[2], w.get(to[0], to[1], to[2]), id); w.set(to[0], to[1], to[2], id);
    }
    // A heap is settled from the bottom up, a layer a look: a piece that lay on one that just went down had something under it when the
    // list was made, and has nothing now. So the caller looks again while anything moved (Crash.update), and the water comes last
    // (stones thrown onto a roof that then came down stayed in the air in a layer, 13 to 15 cells over the ground: only the ones at the bottom of the heap were let down)
    if (!k) this.wets(cmd, w);   // then its water, onto what lies now
    cmd.grow(before); Save.touch(); Walk.refreshHist(); return k;
  },
  // A THING IS MATTER (docs/ARCHITECTURE.md). A thing that nothing holds comes down as cubes: it leaves (a step of block command cmd: undo
  // puts it back) and each of its cubes, the lowest first, comes to rest as a block where a block let go there would (rest: down its
  // column, a roll or two off a heap), a row of the command. → how many cubes lie
  melt(w, i, cmd) { const B = Cmd.cells(w, i); Cmd.swap(cmd, w, i, null, 1, 0); return this.down(w, B, null, cmd); },
  // the cubes B (x, y, z, id, …; only the ones K marks, when given) come to rest as blocks, rows of cmd
  down(w, B, K, cmd) {
    const O = []; for (let q = 0; q < B.length; q += 4) if (!K || K[q >> 2]) O.push(q); O.sort((a, b) => B[a + 1] - B[b + 1] || a - b);
    let n = 0; Net.cr = 1;
    for (const q of O) {
      const id = B[q + 3], to = w.inb(B[q], B[q + 1], B[q + 2]) ? this.rest(w, B[q], B[q + 1], B[q + 2], 2, (hash2(B[q] + B[q + 1] * 57, B[q + 2], 11) * 64) | 0) : null; if (!to) continue;   // into the water: gone, as a thrown block
      if (Occ.body(to[0], to[1], to[2])) { this.dust(to[0], to[1] + 1, to[2], id, 0, 3, 0); continue; }   // never into a body (71_occ.js): it crumbles on it
      cmd.rec.push(to[0], to[1], to[2], w.get(to[0], to[1], to[2]), id); this.lay(w, to[0], to[1], to[2], id, cmd); n++;
    }
    return n;
  },
  // A part of a thing that a cut left joined to nothing that holds it comes down the same way, and the thing goes on without it (a step
  // of cmd). Held: a cube that rests on a block or on another thing, or touches a block beside or above it, and every cube joined to
  // such a one by a face. Asked only of a thing some cubes of which were taken, and only of the cubes that were joined to a taken one:
  // a part that hangs by itself in the drawing of the item (the shade of a lamp) stays. → the thing as it is then (null: nothing left)
  shed(w, i, cmd) {
    const it = i.it, cut = it.cut; if (!cut || !it.model) return i;
    const m = it.model, cw = m.cw, cd = m.cd, L = cw * cd, B = m.body, n = B.length, Q = [], P = Cmd.cells(w, i, [], Q), me = w.insts.indexOf(i) + 1;
    const key = (x, y, z) => (y * 65536 + z + 32768) * 65536 + x + 32768, own = new Set(); for (let k = 0; k < Q.length; k++) own.add(key(P[k * 4], P[k * 4 + 1], P[k * 4 + 2]));
    const S = new Uint8Array(n), C = new Uint8Array(n), st = [];
    const flood = A => { while (st.length) { const q = st.pop(), x = q % cw, z = ((q / cw) | 0) % cd; for (const d of [x > 0 ? -1 : 0, x < cw - 1 ? 1 : 0, z > 0 ? -cw : 0, z < cd - 1 ? cw : 0, -L, L]) { const o = q + d; if (d && o >= 0 && o < n && B[o] && !A[o]) { A[o] = 1; st.push(o); } } } };
    for (let k = 0; k < Q.length; k++) {
      const q = Q[k]; if (S[q]) continue; const x = P[k * 4], y = P[k * 4 + 1], z = P[k * 4 + 2]; let on = !own.has(key(x, y - 1, z)) && Boom.busy(w, x, y - 1, z, me);
      for (let j = 1; j < 6 && !on; j++) { const d = CRASH_N[j === 5 ? 0 : j]; if (d[1] < 0) continue; const id = w.get(x + d[0], y + d[1], z + d[2]); on = !!id && w.transp[id] !== 2; }
      if (on) { S[q] = 1; st.push(q); }
    }
    flood(S);
    for (let k = 0; k < cut.length; k += 2) if (!cut[k + 1]) { C[cut[k]] = 2; st.push(cut[k]); }   // (2: a taken cube, the flood starts beside it)
    flood(C);
    const off = [], K = new Uint8Array(Q.length); for (let q = 0; q < n; q++) if (C[q] === 1 && !S[q]) off.push(q); if (!off.length) return i;
    for (let k = 0; k < Q.length; k++) if (C[Q[k]] === 1 && !S[Q[k]]) K[k] = 1;
    const o = Cmd.recut(i, off, null); if (o === i) return i;
    Cmd.swap(cmd, w, i, o, 1, 0); this.down(w, P, K, cmd); return o;
  },
  // a block with air (or water) under it: nothing there holds it (a thing standing there does, as does a block still on its way there)
  loose(w, x, y, z) { if (y < 2) return false; const id = w.get(x, y - 1, z); return !(id && w.transp[id] !== 2) && !w.occAt(x, y - 1, z) && !this.rc.has(this.ck(x, y - 1, z)); },
  faces() {
    if (this.face) return this.face; const F = this.face = [];   // the corners of a unit cube, face by face, in the order of the block mesher (10_vox.js)
    for (let dir = 0; dir < 6; dir++) { const ax = dir >> 1, side = dir & 1, u = (ax + 1) % 3, v = (ax + 2) % 3; for (const cn of side ? [0, 3, 2, 1] : [0, 1, 2, 3]) { const c = [0, 0, 0]; if (!side) c[ax] = 1; if (cn === 1 || cn === 2) c[u] = 1; if (cn >= 2) c[v] = 1; F.push(c[0], c[1], c[2]); } }
    return F;
  },
  // a rigid piece: its outer faces as one mesh that is only moved by a matrix while it falls
  piece(p) { const m = this.mesh1(p.src); p.o = m.o; p.nq = m.nq; p.mesh = m.mesh; p.src = null; p.n = m.n; this.parts.push(p); },
  // the outer faces of blocks [x, y, z, id, …] as one mesh (positions in 1/16 of a cell around the first block, o); also the load of a crane (79_arm.js)
  mesh1(src) {
    const w = Walk.w, n = src.length >> 2, F = this.faces(), S = new Set(), ox = src[0], oy = src[1], oz = src[2];
    for (let i = 0; i < src.length; i += 4) S.add(this.ck(src[i], src[i + 1], src[i + 2]));
    const buf = new ArrayBuffer(n * 6 * 4 * 16), i16 = new Int16Array(buf), u8 = new Uint8Array(buf); let v = 0;
    for (let i = 0; i < src.length; i += 4) {
      const X = src[i], Y = src[i + 1], Z = src[i + 2], id = src[i + 3], r = w.pr[id], g = w.pg[id], bl = w.pb[id], m = w.pm[id];
      for (let dir = 0; dir < 6; dir++) {
        const ax = dir >> 1, sg = dir & 1 ? -1 : 1; if (S.has(this.ck(X + (ax === 0 ? sg : 0), Y + (ax === 1 ? sg : 0), Z + (ax === 2 ? sg : 0)))) continue;
        for (let f = dir * 4; f < dir * 4 + 4; f++, v++) {
          const s = v * 8, q = v * 16, e = f * 3;
          i16[s] = (X - ox + F[e]) * 16; i16[s + 1] = (Y - oy + F[e + 1]) * 16; i16[s + 2] = (Z - oz + F[e + 2]) * 16; i16[s + 3] = 0;
          u8[q + 8] = r; u8[q + 9] = g; u8[q + 10] = bl; u8[q + 11] = 255; u8[q + 12] = dir; u8[q + 13] = m; u8[q + 14] = 255; u8[q + 15] = 0;
        }
      }
    }
    const mesh = new Mesh(); mesh.upload(new Uint8Array(buf, 0, v * 16), v / 4); return { o: [ox, oy, oz], nq: v / 4, mesh, n };
  },
  // a piece has landed: its blocks become ordinary blocks. One that would land inside the vehicle bounces off to the side of it
  put(p) {
    const w = Walk.w, c = p.c, on = p.cmd.on && w.inf; p.mesh.free(); if (!on) return; Net.cr = 1; let k = 0, add = p.cmd.rec.length;
    const R = p.cmd.rec, F = p.fin;
    for (let f = 0; f < F.length; f++) {
      const r = F[f], X = R.x(r), Y = R.y(r), Z = R.z(r), id = R.to(r); if (!id) continue;   // (a landing that never happens)
      let inCar = false; if (c && c.units && Y >= c.y - 1 && Y < c.y + 12) for (const u of c.units) if (Drive.inside(u, u.x, u.z, u.yaw, X + .5, Z + .5, .4)) { inCar = true; break; }
      if (!inCar && Occ.body(X, Y, Z)) inCar = true;   // any other body under it too (71_occ.js): a piece never lands inside one
      if (inCar) {
        R.set(r, 0); const h = hash2(X + Y * 57, Z, 3), to = this.list.length < CRASH.max - 100 ? this.spot(c, Math.floor(X + (h - .5) * 14), Math.floor(Z + (hash2(Z, X, Y) - .5) * 14), Y) : null;
        if (to) { const ri = R.push(to[0], to[1], to[2], 0, id); this.list.push({ x0: X, y0: Y + 1, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: 0, T: .45 + h * .3, h: 2 + h * 2, id, cmd: p.cmd, s: 1, ri }); }
        continue;
      }
      { const o = w.get(X, Y, Z); if (!o || w.pm[o] === MAT.water) w.set(X, Y, Z, id); }   // into a pond it goes to the bottom
      if (k++ % Math.max(1, p.n >> 4) === 0) { const h = hash2(X, Z, Y); this.dust(X, Y, Z, id, (h - .5) * 7, 2 + h * 4, (hash2(Z, X, Y + 9) - .5) * 7, .5 + h * .3, .7); }
    }
    if (p.cmd.rec.length > add) p.cmd.grow(add);
    Save.touch(); const tn = now(); if (p.n > 6 && tn - (this.sT || 0) > 130) { this.sT = tn; Sfx.play('crash', F.length ? [R.x(F[0]), R.y(F[0]), R.z(F[0])] : p.o); } if (c && c === Walk.ride && p.n > 40) c.shake = Math.max(c.shake || 0, .6);
  },
  // where a block comes to rest near (X, Z): a free cell on solid ground, one block per column; off a lone bump it rolls down beside it
  spot(c, X, Z, y) {
    const w = Walk.w, free = (x, Y, z) => !w.get(x, Y, z) && !w.occAt(x, Y, z), firm = (x, Y, z) => { const id = w.get(x, Y, z); return id && w.transp[id] !== 2; };
    const ok = (x, Y, z) => { if (this.res.has(x + '_' + z) || !free(x, Y, z) || !firm(x, Y - 1, z)) return false; if (c && c.units) for (const u of c.units) if (Drive.inside(u, u.x, u.z, u.yaw, x + .5, z + .5, 1.5)) return false; return true; };   // (a piece nobody drove into has no vehicle: a load a crane set down, Arm.lay)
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
  cmd() { return Cmd.diff('💥'); },
  cancel(cmd) { Bear.cancel(cmd); this.wait.delete(cmd); cmd.wq = null; this.list = this.list.filter(p => p.cmd !== cmd); this.parts = this.parts.filter(p => p.cmd !== cmd || (p.mesh.free(), false)); if (this.bat && this.bat.cmd === cmd) this.bat = null; for (const [j, b] of this.jobs) if (b.cmd === cmd) this.jobs.delete(j); if (this.cur === cmd) this.cur = null; if (typeof Boom !== 'undefined') Boom.q = Boom.q.filter(p => p.cmd !== cmd); this.dirty = true; },
  land(p) {
    if (!p.cmd || !p.cmd.on) return; const w = Walk.w;
    if (p.ri != null && p.cmd.rec && !p.cmd.det && w.pm[p.id] === MAT.water) return this.damp(p.cmd, p.ri, p.x1, p.y1, p.z1, p.id, 1);   // water: it comes down with the rest of the command's water (wets)
    // into water it goes to the bottom, as a fallen body does (put): a block takes its cell whether it or the water came there first.
    // (The builders put their blocks on every device, and the water runs at its own pace on each: where the sea had come back into a
    // cell they cleared, their block was left out on that device only; floodnet: 35 cells of sand apart at the foot of a crater)
    { const o = w.get(p.x1, p.y1, p.z1); if (o && w.pm[o] !== MAT.water) return; }
    if (p.cmd.det) { Net.det++; try { w.set(p.x1, p.y1, p.z1, p.id); } finally { Net.det--; } return; }   // a block every device puts by itself (the builders, 79_fix.js): it does not travel (and the same on every device: no local bodies asked)
    // a body moved under it while it flew (the vehicle that broke it drives on into its own rubble, somebody walks by): it crumbles on
    // the body instead of landing inside it (nothing is inside anything, 71_occ.js), and its row of the command writes nothing
    if (Occ.body(p.x1, p.y1, p.z1)) { if (p.ri != null && p.cmd.rec) p.cmd.rec.set(p.ri, 0); this.free(p.x1, p.y1, p.z1); this.dust(p.x1, p.y1 + 1, p.z1, p.id, 0, 3, 0); return; }
    Net.cr = 1; this.lay(w, p.x1, p.y1, p.z1, p.id, p.cmd);
  },
  // a piece comes down as a block of the world; one of water is water again where the land holds it (wets) and goes on by the water's
  // own rules (Land.set › Flood.hang), as a part of the command that threw it (one undo takes it back with the rest)
  lay(w, x, y, z, id, cmd) { const c = Flood.cur; Flood.cur = cmd; try { w.set(x, y, z, id); } finally { Flood.cur = c; } },
  // The water a command threw comes down last and all at once, when its solid pieces lie (firm). A piece of it that has arrived is
  // spray until then (damp), its row of the command waits. So the water engine takes the water from a world that stands still, and
  // its drops run the same on every device the cells travel to: put while rubble was still coming down, a drop went one way here and
  // another way on a device where that rubble had already arrived (floodnet: 28 cells of puddles apart after a blast on a beach)
  damp(cmd, i, x, y, z, id, seen) { (cmd.wq || (cmd.wq = [])).push(i); if (seen) this.dust(x, y + 1, z, id, 0, 3, 0); },
  wets(cmd, w) {
    const q = cmd.wq; if (!q || !q.length) return; cmd.wq = null; const R = cmd.rec, C = [], I = [], seen = new Set(); q.sort((a, b) => a - b);
    for (const i of q) {
      const id = R.to(i); if (!id) continue; let x = R.x(i), y = R.y(i), z = R.z(i);
      if (w.get(x, y, z)) { const to = this.rest(w, x, y + 1, z, 3, 7); if (!to) { R.set(i, 0); continue; } R.move(i, x = to[0], y = to[1], z = to[2]); }   // its place was taken meanwhile (into the water: gone)
      let k = this.ck(x, y, z), up = 0; while (seen.has(k) && up++ < 8 && !w.get(x, y + 1, z)) k = this.ck(x, ++y, z);   // onto the piece that came down there before it
      if (seen.has(k) || Occ.body(x, y, z)) { R.set(i, 0); continue; }   // never inside a body (71_occ.js), one piece a cell
      if (up) R.move(i, x, y, z); seen.add(k); C.push(x, y, z); I.push(i);
    }
    // thrown water is spray: it is water again only where the land holds it (Flood.holds), the rest writes nothing
    const keep = Flood.holds(w, C);
    for (let j = 0; j < I.length; j++) { const i = I[j]; if (!keep[j]) { R.set(i, 0); continue; } Net.cr = 1; this.lay(w, C[j * 3], C[j * 3 + 1], C[j * 3 + 2], R.to(i), cmd); }
  },
  // everything still in the air lands at once (before the world is written)
  settle() { if (typeof Boom !== 'undefined') Boom.finish(); if (typeof Arm !== 'undefined') Arm.settle(); this.flush(1); if (typeof Boom !== 'undefined') Boom.settle(); for (const p of this.parts) this.put(p); this.parts.length = 0; if (this.list.some(p => p.cmd)) { this.rc.clear(); for (const p of this.list) this.land(p); this.list = this.list.filter(p => !p.cmd); this.res.clear(); this.dirty = true; } this.rc.clear(); for (const c of this.wait) for (let k = 0; k < 256 && this.firm(c); k++);   /* (a heap settles a layer a look) */ this.wait.clear(); },   // dust and droplets write nothing: they fly on
  update(dt) {
    if (this.hold) return;   // the flight frozen (for pictures)
    if (this.t > 0) this.t -= dt;
    Bear.update(dt);   // whatever lost its support since the last frame (78_bear.js)
    const b = this.bat; if (b && !(typeof Boom !== 'undefined' && Boom.jobs.length)) { b.t += dt; b.T += dt; if (b.t > .12 || b.T > .4) this.flush(); }   // (a blast still being carved adds its cells first, Boom.work)
    const P = this.parts; if (P.length) { let k = 0; for (let i = 0; i < P.length; i++) { const p = P[i]; p.t += dt; if (p.t >= p.T) this.put(p); else P[k++] = p; } P.length = k; }
    if (this.wait.size && !this.bat && !this.jobs.size) for (const c of this.wait) if (this.idle(c)) { this.wait.delete(c); if (this.firm(c)) this.wait.add(c); }   // (a piece went down: what lay on it is looked at next frame, until nothing moves)
    const L = this.list; if (!L.length) { if (!P.length && this.rc.size && !this.bat && !this.jobs.size && !(typeof Boom !== 'undefined' && Boom.q.length)) this.rc.clear(); return; }
    // NOTHING LANDS IN THE WORK OF A BLAST. The charges of a frame are carved over many frames (Boom.work), and what they do must not
    // depend on how many: a block that came down between two of them was taken by the second on a slow device and lay in its crater
    // on a fast one. While that work goes on a block that has arrived stays a cube at its place, and is laid when the work is done
    // (as in the blast of one frame, where every charge went off before anything landed)
    const busy = typeof Boom !== 'undefined' && Boom.jobs.length > 0; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt;
      if (p.t >= p.T) { if (!busy || !p.cmd) { this.land(p); continue; } p.t = p.T; }
      const k = Math.max(0, p.t / p.T);
      if (p.cmd) { p.x = p.x0 + (p.x1 - p.x0) * k; p.z = p.z0 + (p.z1 - p.z0) * k; p.y = p.y0 + (p.y1 - p.y0) * k * k + p.h * 4 * k * (1 - k); }
      else { p.x = p.x0 + p.vx * p.t; p.z = p.z0 + p.vz * p.t; p.y = p.y0 + p.vy * p.t - p.g * p.t * p.t; p.s = p.s0 * (p.s0 < 1 ? Math.min(1, 3 * (1 - k)) : 1 - k); }
      L[n++] = p;
    }
    L.length = n; this.dirty = true; if (!n) this.res.clear();
  },
  // the flying cubes: one small buffer rebuilt while anything is in the air (positions in 1/16 of a cell around the first cube)
  draw() {
    const L = this.list, w = Walk.w;
    for (const p of this.parts) {
      const M = this.PMx, t = Math.max(0, p.t), o = p.o, e = 1 / 16;
      if (p.k) {   // a quarter turn about the hinge: up goes to (dx, dz), the offset of the mesh turns with it
        const a = Math.PI / 2 * Math.pow(Math.min(1, t / p.T), 2.4), c = Math.cos(a), s = Math.sin(a), dx = p.dx, dz = p.dz, qx = o[0] - p.px, qy = o[1] - p.py, qz = o[2] - p.pz;
        const m0 = c * dx * dx + dz * dz, m1 = -s * dx, m2 = dx * dz * (c - 1), m4 = s * dx, m5 = c, m6 = s * dz, m8 = dx * dz * (c - 1), m9 = -s * dz, m10 = c * dz * dz + dx * dx;
        M[0] = m0 * e; M[1] = m1 * e; M[2] = m2 * e; M[3] = 0; M[4] = m4 * e; M[5] = m5 * e; M[6] = m6 * e; M[7] = 0; M[8] = m8 * e; M[9] = m9 * e; M[10] = m10 * e; M[11] = 0;
        M[12] = p.px + m0 * qx + m4 * qy + m8 * qz; M[13] = p.py + m1 * qx + m5 * qy + m9 * qz; M[14] = p.pz + m2 * qx + m6 * qy + m10 * qz; M[15] = 1;
      } else { M.fill(0); M[0] = M[5] = M[10] = e; M[15] = 1; M[12] = o[0]; M[13] = o[1] - Math.min(p.d, .5 * CRASH.G * t * t); M[14] = o[2]; }
      useModel(M); useLit(1); p.mesh.draw(0, p.nq);
    }
    if (!L.length) return;
    if (this.dirty || !this.mesh) {
      this.dirty = false;
      if (!this.mesh) { this.mesh = new Mesh(); this.buf = new ArrayBuffer(CRASH.max * 6 * 4 * 16); this.i16 = new Int16Array(this.buf); this.u8 = new Uint8Array(this.buf); this.faces(); }
      const i16 = this.i16, u8 = this.u8, F = this.face, ox = Math.floor(L[0].x0), oy = Math.floor(L[0].y0), oz = Math.floor(L[0].z0), M = this.M; M[12] = ox; M[13] = oy; M[14] = oz;
      let v = 0;
      for (const p of L) {
        if (v >= CRASH.max * 24) break;   // more in the air than the buffer holds (a hundred charges at once, each a cube of its own): the rest wait for room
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
    useModel(this.M); useLit(1); this.mesh.draw(0, this.n);
  },
};
