// ---------- repair crews: builders come and put the roads and the houses back the way the world made them ----------
// Anton's design: whatever a crash, a blast or a pickaxe breaks on a road or in a house of the world is mended by builders who drive out
// from the works yard of the nearest town. They pick up the blocks that fell and put each back into its own place, block by block
// (the bricks did not go anywhere: they lie scattered around); what is missing comes new from the truck. Furniture is not repaired:
// its broken bits, and whatever else is left over, are picked up and carried off. The player's own lot is never touched.
// What "as it was made" means needs no memory: a column of the world is the generator's answer for its place (Law.born uses the same
// fact), so the work list of a site is the difference between the blocks there now and the generator's blocks. Only one thing cannot be
// recomputed: which of the extra blocks lying around are debris (and not something the player built). Those cells are noted when the
// debris lands (Crash.cmd → grow, the one place every crash, collapse and blast writes its landings) and kept with the site.
// Trees are nature's business (Anton): the builders never grow a tree back. A fallen one is cleared whole (every block of it that lies
// together) when it touches something built: a road, a lot, a house, a fence; one that fell in the forest stays where it fell.
// A site lives by its own clock (age in seconds of play, like a fire): it waits a little after the last blow, then the truck leaves the
// yard, arrives, the crew gets out and works through the list at a pace that fits its length, and the truck drives off. Far from the
// player the same clock runs without bodies: the blocks come back at the same pace, nobody is drawn.
const FIX = {
  wait: 30, V: 30, far: 420, near: 360, crew: 3, per: 20, dur: [18, 150], reach: 9, up: 16, run: 8, give: 5, back: 25, span: 2000, max: 16, pad: 12, pick: 48, debs: 2e6,
};
// wait — seconds after the last blow before the truck leaves; V — its speed (cells/s); far — at most this far away it starts; near — bodies are
// drawn this near the player; crew — builders; per, dur — cells a second for the whole crew, and the shortest / longest work in seconds;
// reach — how far a builder reaches from where he stands (a cube flies from his hands), up — how much higher; run — walking speed;
// give — seconds a builder tries to walk round before he works from where he is; back — at most this long to get back in;
// span — the largest site (cells); max — sites at once; pad — how close new damage must be to join a site; pick — how far a builder looks for
// the fallen block of the same kind that goes back into a hole (farther, or none left: a new one from the truck)
const FIX_COL = { vest: '#f07a1a', legs: '#2c3a52', hat: '#f6c516', boots: '#4a3626' };
const FIX_PUT = { on: true, det: 1 }, FIX_TAKE = { on: false };   // the flying cubes (Crash.list): one lands as a block (on every device by itself: det), the other only flies
const Fix = {
  sites: [], units: [], gc: new Map(), rc: new Map(), bkc: [], cmds: new WeakMap(), looks: new Map(), n: 0, on: 1, later: [], got: new Map(), pf: 0,
  deb: new Set(),   // debris (Crash.ck keys): the blocks a crash put down, here (rec) or on another device (its edits carry a mark, 81_net.js)
  reset(w) {
    for (const s of this.sites) this.unbody(s);
    this.sites = []; this.units = []; this.gc.clear(); this.rc.clear(); this.bkc = []; this.cmds = new WeakMap(); this.n = 0; this.w = w; this.deb.clear(); this.later = []; this.got.clear();
  },
  debAdd(k) { const D = this.deb; D.add(k); if (D.size > FIX.debs) D.delete(D.values().next().value); },
  debIn(x, y, z) { this.debAdd(Crash.ck(x, y, z)); },
  // ---- the made layer: what people made is told from nature's by records of the generator, never by a band of coordinates (found
  // 2026-12-03: the builders filled a pit dug in the beach beside the house, because the whole strip the neighbours' lots stand in counted
  // as lots). Three records say "made": a way (the home street, a road, a track, a railway: Terr.at → T.rd), a lot somebody built on
  // (Terr.built → Land.slot) and a block that is not nature's (Land.nat). Everything else is the wild, whatever stands next to it ----
  own(x, z) { return Law.own(x, z); },
  way(T, x, z) { if (!T.noRoad && z >= ROAD.side0 - 4 && z < 0) return true; T.at(x, z); return T.rd > 0; },
  lot(T, x, z) { if (T.noRoad || z < 0 || z >= SLOT) return false; const i = Math.floor(x / SLOT); if (!i || !T.built(i)) return false; const s = Walk.w.slot(i); return x >= s.x0 && x < s.x0 + s.sx; },
  // where damage is looked at at all (the work list decides what of it is the builders'): a way, a neighbour's lot, a settlement
  zone(T, x, z) {
    if (this.own(x, z)) return 0;
    const s = Settle.on ? Settle.at(T, x, z) : null; if (s && Math.hypot(x - s.x, z - s.z) < s.R) return 1;
    return this.way(T, x, z) || this.lot(T, x, z) ? 1 : 0;
  },
  // a tree's block (bark, leaves, petals, moss on the bark: Land.nat 2) and anything nature made (the ground, rocks, water, plants)
  plant(id) { const w = Walk.w, m = w.pm[id]; return m === MAT.leaves || m === MAT.petal || m === MAT.biolum || !!(w.nat && w.nat[id] === 2); },
  wild(id) { const w = Walk.w; return !!(w.nat && w.nat[id]) || LAW_NAT.includes(w.pm[id]); },
  // ground people use (a way, a lot, the player's own one too): a fallen tree or a heap of earth lying on it is in the way
  paved(T, x, z) { return this.own(x, z) || this.way(T, x, z) || this.lot(T, x, z); },
  // ---- what the builders mend: only what people built (roads, houses, the infrastructure: bridges, rails, stations, lamps, fences), never
  // nature (sand, soil, snow, water, plants). A cell is theirs when its generated block is not nature's, or when it is the ground that holds
  // a built thing up: the bed of a way, or the ground below a built block of the generated column (a wall, a pole, a fence). A lot is no
  // reason by itself: the lawn or the beach of a neighbour is nature's, only what stands on it is built. The one place that says it: the
  // work list (prep), the tests and whoever asks what counts as damage to the shared world ----
  mends(x, y, z, v) { if (!v || this.own(x, z) || this.plant(v)) return false; return !this.wild(v) || this.way(Walk.w.T, x, z) || y < this.roof(x, z); },
  // a fallen block that is in the way: anything built; the ground's own blocks only on a way, a lot or among built things
  clears(x, z, u) { return !this.own(x, z) && (!this.wild(u) || this.paved(Walk.w.T, x, z) || this.roof(x, z) >= 0); },
  // the highest block people built in the generated column (x, z); -1: nature's only
  roof(x, z) {
    const k = x * 65536 + z, R = this.rc; let r = R.get(k); if (r !== undefined) return r;
    const g = this.gen(x >> 4, z >> 4), i0 = (z & 15) << 4 | (x & 15); r = -1;
    for (let cy = g.length - 1; cy >= 0 && r < 0; cy--) { const b = g[cy]; if (typeof b === 'number') { if (b && !this.wild(b)) r = cy * 16 + 15; continue; } for (let y = 15; y >= 0; y--) { const v = b[y << 8 | i0]; if (v && !this.wild(v)) { r = cy * 16 + y; break; } } }
    if (R.size > 65536) R.clear(); R.set(k, r); return r;
  },
  // ---- the damage: rec = the changes (x, y, z, was, now) of a command (from: the first new one). A block taken away (was ≠ 0, now = 0) is damage,
  // a block put down (was = 0) by a crash is debris. A command keeps its site, so a collapse that comes a moment later joins it ----
  rec(cmd, from) {
    const w = Walk.w; if (!this.on || !w || !w.inf || !w.T || Net.ro) return;
    const R0 = cmd.rec || cmd, T = w.T, t = [0, 0, 0, 0, 0], R = R0 instanceof Recs ? { length: R0.length, at: i => { t[0] = R0.x(i); t[1] = R0.y(i); t[2] = R0.z(i); t[3] = R0.was(i); t[4] = R0.to(i); return t; } } : { length: R0.length, at: i => R0[i] }; let s = cmd.rec ? this.cmds.get(cmd) : null;   // a command keeps its changes in typed arrays (Recs, 68_hist.js), the pickaxe gives plain rows
    if (s && (this.sites.indexOf(s) < 0 || s.ph >= 3)) s = null;   // (a site that is being finished takes nothing new)
    if (!s) {   // does anything here count?
      const zc = new Map(), st = Math.max(1, Math.floor((R.length - from) / 4096)); let lot = 0, cut = null;   // (every row of a tree: a crown may touch a road with a few leaves)
      for (let i = from; i < R.length && !s; i += st) {
        const r = R.at(i); if (!r[3] === !r[4]) continue;
        if (this.own(r[0], r[2])) { if (!r[3] && this.plant(r[4])) lot = 1; continue; }   // a tree of the world fell onto the player's lot
        if (r[3] && !cut && this.plant(r[3])) cut = [r[0], r[1], r[2]];
        const k = ckey(r[0] >> 4, r[2] >> 4); let q = zc.get(k); if (q == null) { q = this.zone(T, r[0], r[2]); zc.set(k, q); }
        if (q) s = this.find(r[0], r[2]) || this.make(r[0], r[1], r[2]);
      }
      if (!s && lot && cut) s = this.find(cut[0], cut[2]) || this.make(cut[0], cut[1], cut[2]);
      if (!s) return;
      if (cmd.rec) this.cmds.set(cmd, s);
    }
    let add = 0;
    for (let i = from; i < R.length; i++) {
      const r = R.at(i), x = r[0], y = r[1], z = r[2]; if (!r[3] === !r[4] || this.own(x, z) && (r[3] || !this.plant(r[4]))) continue;   // on the lot: only a fallen tree
      if (x < s.x0) s.x0 = x; if (x > s.x1) s.x1 = x; if (z < s.z0) s.z0 = z; if (z > s.z1) s.z1 = z; if (y < s.y0) s.y0 = y; if (y > s.y1) s.y1 = y;
      if (!r[3]) { const k = Crash.ck(x, y, z); s.rub.add(k); this.debAdd(k); } add++;
    }
    if (!add) return;
    s.rs = null; s.dirty = 1; if (s.ph === 0) s.a = 0;   // the list is made again; waiting: the clock starts again
  },
  find(x, z) { const d = FIX.pad; for (const s of this.sites) if (x >= s.x0 - d && x <= s.x1 + d && z >= s.z0 - d && z <= s.z1 + d && s.ph < 3 && s.x1 - s.x0 < FIX.span && s.z1 - s.z0 < FIX.span) return s; return null; },
  make(x, y, z) {
    if (this.sites.length >= FIX.max) { const o = this.sites.shift(); this.unbody(o); }
    const s = { id: ++this.n, x0: x, x1: x, z0: z, z1: z, y0: y, y1: y, rub: new Set(), a: 0, ph: 0, t: 0, rs: null, dirty: 0, job: null, P: null, car: null, crew: null };
    this.sites.push(s); return s;
  },
  mid(s) { return [(s.x0 + s.x1 + 1) / 2, (s.z0 + s.z1 + 1) / 2]; },
  // ---- the yard: the works of the nearest town (planned towns, 37_urban.js), else its town hall, else its middle; no towns: down the road ----
  yard(s) {
    if (s.yd) return s.yd;
    const w = Walk.w, T = w.T, [mx, mz] = this.mid(s), cx = Math.floor(mx / ST_G), cz = Math.floor(mz / ST_G), all = [];
    if (Settle.on) for (let gz = cz - 2; gz <= cz + 2; gz++) for (let gx = cx - 2; gx <= cx + 2; gx++) { const t = Settle.cell(T, gx, gz).s; if (t && t.kind) all.push([Math.hypot(t.x - mx, t.z - mz), t]); }
    all.sort((a, b) => a[0] - b[0]);
    for (const [, t] of all.slice(0, 2)) {
      const P = Settle.plan(w, t), sh = P && (P.shops.find(q => q.kind === 'works') || P.shops.find(q => q.kind === 'townhall'));
      return s.yd = { x: sh ? sh.x : t.x, z: sh ? sh.z : t.z, name: t.name };
    }
    return s.yd = { x: mx + 2000, z: T.noRoad ? mz : TOWN_LANE[1], name: '' };
  },
  // where the truck stands: the best spot with room for it just outside the damage, on a road if one is near, on the side of the yard.
  // It comes along a straight line (u: from the stand back towards where it comes from); on the home street it comes along the road
  park(s) {
    if (s.pk) return s.pk;
    const w = Walk.w, T = w.T, [mx, mz] = this.mid(s), Y = this.yard(s), d = Math.hypot(Y.x - mx, Y.z - mz) || 1, yx = (Y.x - mx) / d, yz = (Y.z - mz) / d;
    const r0 = Math.max(s.x1 - s.x0, s.z1 - s.z0) / 2 + 5; let best = null, bs = 1e9;
    for (let k = 0; k < 16; k++) for (let r = r0; r <= r0 + 60; r += 3) {
      const a = k / 16 * TAU, x = mx + Math.sin(a) * r, z = mz + Math.cos(a) * r; if (this.own(x, z)) continue;
      const home = !T.noRoad && z > ROAD.z0 + 3 && z < ROAD.z1 - 3, road = home || (T.at(x, z), T.rd > 0 && T.rd < 5);
      const sc = r + (road ? -30 : 0) + (1 - Math.sin(a) * yx - Math.cos(a) * yz) * 8; if (sc >= bs) continue;
      let ux = home ? Math.sign(Y.x - x) || 1 : Y.x - x, uz = home ? 0 : Y.z - z; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L;
      if (Town.loaded(x, z) && !this.room(x, z, ux, uz)) continue;
      best = [x, z, ux, uz]; bs = sc;
    }
    if (!best) best = [mx + yx * r0, mz + yz * r0, yx, yz];
    const D = Math.min(FIX.far, Math.max(60, Math.hypot(Y.x - best[0], Y.z - best[1])));
    return s.pk = { x: best[0], z: best[1], ux: best[2], uz: best[3], D, dT: D / FIX.V };
  },
  // the ways along the roads (Navi.way, as the police and the fire brigade drive): from the yard to the stand (s.rt) and back (s.rb). Asked once
  // when the truck is near the player; until they are found the truck waits in the yard (it is not drawn)
  route(s) {
    if (s.rq || !Navi.way) return; s.rq = 1; const Y = this.yard(s), pk = this.park(s), a = [Y.x, Y.z], b = [pk.x, pk.z], w = Walk.w, got = {};
    // the bends of the way near the stand (to the middle of the road and back to the kerb) are left out: it pulls over in one smooth line
    const cut = l => Lock.way(l.pts.filter((q, i, P) => !i || i === P.length - 1 || Math.hypot(q[0] - b[0], q[1] - b[1]) > 12), .25);   // (only the corners travel)
    const both = () => { if (got.rt && got.rb && this.sites.indexOf(s) >= 0 && s.lk) Lock.ev(s.lk, 'way', got); };
    Navi.way(w, a, b, l => { got.rt = cut(l); both(); }, null, Vcls.lim('truck'));
    Navi.way(w, b, a, l => { got.rb = cut(l); both(); }, null, Vcls.lim('truck'));
  },
  // which way the parked truck faces: along the road it came by
  pyaw(s) { const pk = this.park(s), P = s.rt && s.rt.pts, n = P ? P.length : 0; if (n >= 3) return Math.atan2(P[n - 2][0] - P[n - 3][0], P[n - 2][1] - P[n - 3][1]); return Math.atan2(-pk.ux, -pk.uz); },
  // a flat patch of the truck's size along (ux, uz) with nothing standing on it
  room(x, z, ux, uz) {
    const w = Walk.w, g = Ground.road(x, z);
    for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) { const X = Math.floor(x + ux * i * 2.6 + uz * j * 3), Z = Math.floor(z + uz * i * 2.6 - ux * j * 3), h = Ground.road(X, Z, g); if (Math.abs(h - g) > 2 || !Ground.clear(w, X, Z, h, h + 7)) return false; }
    return true;
  },
  // ---- the list of work: the difference between the world and the generator inside the site, one column a frame ----
  gen(cx, cz) {
    const k = ckey(cx, cz); let g = this.gc.get(k); if (g) return g;
    if (this.gc.size > 12) this.gc.delete(this.gc.keys().next().value);
    g = Walk.w.gen(cx, cz).ch; this.gc.set(k, g); return g;
  },
  prep(s) {
    const w = Walk.w;
    if (!s.P || s.dirty) { s.dirty = 0; const cols = []; for (let cz = s.z0 >> 4; cz <= s.z1 >> 4; cz++) for (let cx = s.x0 >> 4; cx <= s.x1 >> 4; cx++) cols.push(cx, cz); s.P = { cols, i: 0, out: [], pl: [], bb: [s.x0, s.x1, s.z0, s.z1, s.y0, s.y1] }; s.job = null; }
    const P = s.P, [bx0, bx1, bz0, bz1, by0, by1] = P.bb, D = this.deb;   // (the debris: the same on every device, so the list is too)
    while (P.i < P.cols.length) {
      const cx = P.cols[P.i++], cz = P.cols[P.i++], col = w.cols.get(ckey(cx, cz)); if (!col || !col.mod) continue; if (col.z) w.thaw(col);
      const g = this.gen(cx, cz), X0 = Math.max(bx0, cx * 16), X1 = Math.min(bx1, cx * 16 + 15), Z0 = Math.max(bz0, cz * 16), Z1 = Math.min(bz1, cz * 16 + 15);
      for (let cy = Math.max(0, by0 - 2) >> 4; cy <= Math.min(LNCY - 1, (by1 + 2) >> 4); cy++) {
        if (!(col.mod >> cy & 1)) continue; const a = col.ch[cy], b = g[cy];
        for (let y = Math.max(cy * 16, by0 - 2); y <= Math.min(cy * 16 + 15, by1 + 2); y++) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
          const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), u = typeof a === 'number' ? a : a[i], v = typeof b === 'number' ? b : b[i]; if (u === v && !(u && this.plant(u) && D.has(Crash.ck(x, y, z)))) continue; const own = this.own(x, z);   // (a fallen tree may lie where it grew)
          if (!own && this.mends(x, y, z, v)) { if (!w.occAt(x, y, z)) P.out.push(x, y, z, v, 1); }   // (debris lying there is cleared when the block goes in; a tree is not grown back, nor nature's ground)
          else if (u && D.has(Crash.ck(x, y, z))) { if (this.plant(u)) P.pl.push(x, y, z, u); else if (this.clears(x, z, u)) P.out.push(x, y, z, u, 0); }   // a fallen tree: below, as a whole
        }
      }
      return false;   // one column a frame
    }
    this.trees(P); this.split(s, Int32Array.from(P.out), P.bb); s.P = null; return true;   // typed: a crater holds a million cells for minutes
  },
  // the fallen trees among the debris: the blocks that lie together (two cells apart at most: a crown that broke on landing is still one
  // tree) are one tree. It goes away whole when any of its blocks lies on a road or a lot or touches a block that is not nature's (a wall,
  // a fence, a kerb, the rubble of a house); otherwise it stays where it fell
  trees(P) {
    const A = P.pl, n = A.length >> 2; if (!n) return;
    const w = Walk.w, T = w.T, at = new Map(), seen = new Uint8Array(n), r = n < 50000 ? 2 : 1, q = [], pv = new Map(), gone = [], chips = [];
    for (let i = 0; i < n; i++) at.set(Crash.ck(A[i * 4], A[i * 4 + 1], A[i * 4 + 2]), i);
    const D6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let i0 = 0; i0 < n; i0++) {
      if (seen[i0]) continue; seen[i0] = 1; q.length = 0; q.push(i0); let hit = false;
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = A[i * 4], y = A[i * 4 + 1], z = A[i * 4 + 2];
        if (!hit) {
          const ck = x * 65536 + z; let g = pv.get(ck); if (g === undefined) { g = this.paved(T, x, z); pv.set(ck, g); } hit = g;
          for (let d = 0; d < 6 && !hit; d++) { const X = x + D6[d][0], Y = y + D6[d][1], Z = z + D6[d][2], b = w.get(X, Y, Z); if (b && !this.wild(b) && !at.has(Crash.ck(X, Y, Z))) hit = true; }
        }
        for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const j = at.get(Crash.ck(x + dx, y + dy, z + dz)); if (j !== undefined && !seen[j]) { seen[j] = 1; q.push(j); } }
      }
      if (hit) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const i of q) { P.out.push(A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3], 0); for (let k = 0; k < 3; k++) { const v = A[i * 4 + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; } } gone.push(b); }
      else if (q.length <= 12) chips.push(q.slice());
    }
    // chips of the cut trunk fly a few cells off: near a tree that goes, they go with it
    for (const c of chips) if (gone.some(b => c.some(i => { for (let k = 0; k < 3; k++) { const v = A[i * 4 + k]; if (v < b[k] - 8 || v > b[k + 3] + 8) return false; } return true; }))) for (const i of c) P.out.push(A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3], 0);
  },
  // the list among the builders. Every hole is matched with the nearest fallen block of the same kind (the bricks did not go anywhere: they
  // lie scattered around): that block goes back into it (J.src: hole → debris). Holes with no such block get a new one from the truck;
  // what is left over (broken furniture, what does not belong here) is gathered into the bed at the end. Shares along the long side of
  // the site; each builds up from the lowest blocks, sweeping along its share, then clears what is left from the top of a heap down
  split(s, L, bb) {
    const N = L.length / 5, src = new Int32Array(N).fill(-1), used = new Uint8Array(N), P = FIX.pick, puts = [], fall = [];
    for (let i = 0; i < N; i++) (L[i * 5 + 4] ? puts : fall).push(i);
    if (puts.length * fall.length <= 4e7) {   // a house: each hole, from the lowest up, takes the nearest fallen block of its kind
      this.tsort(puts, i => L[i * 5 + 1]);
      const by = new Map(); for (const i of fall) { const id = L[i * 5 + 3]; let a = by.get(id); if (!a) by.set(id, a = []); a.push(i); }
      for (const i of puts) {
        const a = by.get(L[i * 5 + 3]); if (!a || !a.length) continue; const x = L[i * 5], y = L[i * 5 + 1], z = L[i * 5 + 2]; let bk = -1, bd = P * P;
        for (let k = 0; k < a.length; k++) { const j = a[k], dx = L[j * 5] - x, dy = L[j * 5 + 1] - y, dz = L[j * 5 + 2] - z, d = dx * dx + dy * dy * 2 + dz * dz; if (d < bd) { bd = d; bk = k; } }
        if (bk < 0) continue; const j = a[bk]; a[bk] = a[a.length - 1]; a.pop(); src[i] = j; used[j] = 1;
      }
    }   // a crater of a huge blast (a million holes, most of it went to dust): the truck brings the blocks, the rubble is carted off
    const ord = [], ax = bb[1] - bb[0] >= bb[3] - bb[2] ? 0 : 2, key = i => L[i * 5 + ax];
    for (let i = 0; i < N; i++) if (!used[i]) ord.push(i);
    const n = ord.length; s.mv = fall.reduce((c, j) => c + used[j], 0);
    let k0 = 1e9, k1 = -1e9, o0 = 1e9, o1 = -1e9, y0 = 1e9, y1 = -1e9; for (const i of ord) { const a = key(i), b = L[i * 5 + 2 - ax], y = L[i * 5 + 1]; if (a < k0) k0 = a; if (a > k1) k1 = a; if (b < o0) o0 = b; if (b > o1) o1 = b; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    this.tsort(ord, i => key(i) - k0);
    const KW = k1 - k0 + 1, OW = o1 - o0 + 1, YW = y1 - y0 + 1;
    const nb = FIX.crew, per = Math.ceil(n / nb), parts = [];
    for (let b = 0; b < nb; b++) {
      const q = ord.slice(b * per, (b + 1) * per);
      // holes first, from the lowest up; then the debris from the top of a heap down; each along the long side, then across
      if (!this.tsort(q, i => (((L[i * 5 + 4] ? 0 : YW) + (L[i * 5 + 4] ? L[i * 5 + 1] - y0 : y1 - L[i * 5 + 1])) * KW + key(i) - k0) * OW + L[i * 5 + 2 - ax] - o0, 2 * YW * KW * OW))
        q.sort((i, j) => L[j * 5 + 4] - L[i * 5 + 4] || (L[i * 5 + 4] ? L[i * 5 + 1] - L[j * 5 + 1] : L[j * 5 + 1] - L[i * 5 + 1]) || key(i) - key(j) || L[i * 5 + 2 - ax] - L[j * 5 + 2 - ax]);
      parts.push({ q, i: 0, c: 0, tries: 0 });
    }
    const dur = clamp(n / FIX.per, FIX.dur[0], FIX.dur[1]);
    s.job = { L, src, parts, n, dur, rate: n / dur / nb, done: 0, bb, h: this.hashL(L) };
  },
  // a stable sort of the numbers a by key(v), a whole number from 0 below top, in place: the keys and the places packed into one typed
  // array of doubles (a sort with a function over a million cells of a crater took seconds); false when they do not fit into 53 bits
  tsort(a, key, top = 2 ** 31) {
    const n = a.length, m = 2 ** Math.ceil(Math.log2(n + 1)); if (top * m > 2 ** 53) return false;
    const f = new Float64Array(n), b = a.slice(); for (let k = 0; k < n; k++) f[k] = key(b[k]) * m + k;
    f.sort(); for (let k = 0; k < n; k++) a[k] = b[f[k] % m]; return true;
  },
  // ---- one cell of the list: back to what the world made (k = 1) or debris taken away (k = 0); o — the builder (null: nobody is drawn) ----
  // returns false when the cell has to wait (somebody stands in it)
  one(V, j, o, truck) {
    const w = Walk.w, J = V.job, L = J.L, x = L[j * 5], y = L[j * 5 + 1], z = L[j * 5 + 2], id = L[j * 5 + 3], k = L[j * 5 + 4], p = Walk.p;
    if (k) {
      const q = J.src[j], sx = q >= 0 ? L[q * 5] : 0, sy = q >= 0 ? L[q * 5 + 1] : 0, sz = q >= 0 ? L[q * 5 + 2] : 0;
      if (w.get(x, y, z) === id) { if (q >= 0) this.one(V, q, o, truck); return true; }   // already there: its fallen block is just cleared
      if (Math.abs(x + .5 - p.x) < 1.3 && Math.abs(z + .5 - p.z) < 1.3 && y >= Math.floor(p.y) - 1 && y <= p.y + EYE + 1) return false;   // the player stands there
      const fly = o && Crash.list.length < CRASH.max - 40;
      { const u = w.get(x, y, z); if (u) { if (this.clean(V, x, y, z) && fly) this.bed(V, x, y, z, u, o, truck); this.put(x, y, z, 0); } }   // debris (or water let in) where the block belongs: away
      // its own block from the heap, when it is still lying there; else a new one from the truck (out of the builder's hands)
      const own = q >= 0 && w.get(sx, sy, sz) === id;
      if (own) { this.put(sx, sy, sz, 0); this.clean(V, sx, sy, sz); }
      else if (q >= 0) this.one(V, q, o, truck);   // something else lies there now: cleared like any debris
      if (!fly) { w.set(x, y, z, id); return true; }
      const hx = own ? sx : o.x + Math.sin(o.yaw) * .9 - .5, hy = own ? sy : o.y + o.ht * .62 - .5, hz = own ? sz : o.z + Math.cos(o.yaw) * .9 - .5, d = Math.hypot(x - hx, y - hy, z - hz);
      Crash.list.push({ x0: hx, y0: hy, z0: hz, x1: x, y1: y, z1: z, t: 0, T: .3 + Math.sqrt(d) * (own ? .07 : .09), h: 1 + d * (own ? .18 : .12), id, cmd: FIX_PUT, s: 1 });
      return true;
    }
    const v = w.get(x, y, z); if (!v) return true;
    this.put(x, y, z, 0); this.clean(V, x, y, z);
    if (o && Crash.list.length < CRASH.max - 40) this.bed(V, x, y, z, v, o, truck);
    return true;
  },
  // a block taken away by the builders: the water it lets in belongs to nobody (77_flood.js)
  put(x, y, z, id) { Flood.cur = 0; try { Walk.w.set(x, y, z, id); } finally { Flood.cur = null; } },
  // a cell of debris cleared: it is debris no more (true: it was); the owner's site forgets it too (what its save keeps)
  clean(V, x, y, z) { const k = Crash.ck(x, y, z), was = this.deb.delete(k); if (V.rub && V.rub.delete(k) && V.S) V.S.rs = null; return was; },
  // a cube of what is left over flies into the bed of the truck when it is near, else into the builder's hands
  bed(s, x, y, z, v, o, truck) {
    const tb = truck && Math.hypot(truck.x - x, truck.z - z) < 40, tx = tb ? truck.x - Math.sin(truck.yaw) * truck.len * .3 : o.x, tz = tb ? truck.z - Math.cos(truck.yaw) * truck.len * .3 : o.z, ty = tb ? truck.y + 3 : o.y + o.ht * .6, d = Math.hypot(tx - x, tz - z);
    Crash.list.push({ x0: x, y0: y, z0: z, x1: tx - .5, y1: ty - .5, z1: tz - .5, t: 0, T: .35 + Math.sqrt(d) * .1, h: 1.5 + d * .15, id: v, cmd: FIX_TAKE, s: 1 });
  },
  // ---- the progress of the work is the same on every device: builder b has done idx(job, w, b) cells of his share after w ticks of work
  // (every share at the same pace, so they finish together; nothing waits for a walk). job: { L, src, P (shares), n, r (cells a tick) } ----
  idx(J, w, b) { return Math.min(J.P[b].length, Math.floor(w * J.r)); },
  over(J, w) { const m = J.m; return w * J.r >= m && w >= Math.ceil(m / J.r) + FIX_T.tail * LOCK.HZ; },   // (m: the longest share)
  // every device writes the cells the progress has passed, itself: the list, the pace and the world are the same everywhere, so are the
  // blocks, and not one of them travels (Net.det). A cell where this device's player stands waits for them to step aside (Fix.later)
  work(V, crew) {
    const J = V.job, truck = V.car; let snd = 0, at = null;
    if (V.wj !== J) { V.wj = J; V.wr = J.parts.map(() => 0); }
    Net.det++;
    try {
      J.parts.forEach((P, b) => {
        const o = crew ? V.crew[b] : null, to = P.i;
        while (V.wr[b] < to) { const j = P.q[V.wr[b]++]; if (!this.one(V, j, o, truck)) this.later.push(V, j); snd++; if (o) at = o; }
      });
    } finally { Net.det--; }
    if (snd) { Save.touch(); if (at && (this.sT = (this.sT || 0) - Lock.DT) <= 0) { this.sT = .22; Sfx.play('block', [at.x, at.y + 2, at.z]); } }
  },
  // ---- the list of work of an agent on this device. The owner's event carries only its hash, length, pace and box: every device works the
  // list out from the world, the generator and the debris it knows (Fix.deb), one column a frame, and checks it by the hash. A device that
  // comes out different (it came in during the work: the world it got is half mended) asks for a copy (Lock.want) ----
  // the hash of a list, the same on every device: a block by its name (material and colour), never by its id. Ids are numbered by each
  // device as its palette grows (Land.bid), so the same brick is 699 here and 692 there (a list hashed by ids differed now and then)
  hashL(L) { let h = 0x811c9dc5 | 0; for (let i = 0, j = 0; i < L.length; i++, j = j === 4 ? 0 : j + 1) h = Math.imul(h ^ (j === 3 ? this.bk(L[i]) : L[i]), 16777619); return h >>> 0; },
  bk(id) { let h = this.bkc[id]; if (h === undefined) { const q = Walk.w.pal[id], t = q ? q[0] + '|' + q[1] : ''; h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); this.bkc[id] = h = h >>> 0; } return h; },
  // a list as bytes for another device: the blocks as places in a palette of names (JSON) sent with it, then the cells (pack/unpack are the save's)
  toBytes(L) {
    const w = Walk.w, at = new Map(), pal = [], M = new Int32Array(L);
    for (let i = 3; i < M.length; i += 5) { const id = M[i]; let k = at.get(id); if (k === undefined) { k = pal.length; pal.push(w.pal[id] || null); at.set(id, k); } M[i] = k; }
    const head = new TextEncoder().encode(JSON.stringify(pal)), n = (head.length + 3) & ~3, out = new Uint8Array(4 + n + M.byteLength);
    new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); out.set(new Uint8Array(M.buffer), 4 + n); return out;
  },
  fromBytes(b) {
    try {
      const len = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true), n = (len + 3) & ~3; if (4 + n > b.length) return null;
      const pal = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len))), raw = b.slice(4 + n), M = new Int32Array(raw.buffer, 0, raw.byteLength >> 2), w = Walk.w;
      if (!Array.isArray(pal) || M.length % 5) return null; const ids = pal.map(q => Array.isArray(q) ? w.bid(q[0], String(q[1])) : 0);
      for (let i = 3; i < M.length; i += 5) M[i] = ids[M[i]] || 0; return M;
    } catch (e) { return null; }
  },
  brief(J) { let m = 0; for (const q of J.parts) if (q.q.length > m) m = q.q.length; return { n: J.n, h: J.h, r: J.n ? J.n / J.dur / FIX.crew / LOCK.HZ : 0, m, bb: J.bb }; },
  view(J, d) { return { L: J.L, src: J.src, P: J.parts.map(q => q.q), r: d.r, n: d.n, h: d.h, parts: J.parts.map(q => ({ q: q.q, i: 0 })) }; },
  box(b) { return { x0: b[0], x1: b[1], z0: b[2], z1: b[3], y0: b[4], y1: b[5], P: null, dirty: 0, job: null }; },
  want(V, a, d) {
    if (!d.n || !Array.isArray(d.bb) || d.bb.length < 6) return;
    const S = this.sites.find(q => q.lk === a.id), J = S && S.job && S.job.h === d.h ? S.job : this.got.get(d.h);
    if (J) V.job = this.view(J, d); else V.mk = { s: this.box(d.bb), d };
  },
  figure(V, a) {
    const M = V.mk; if (!this.prep(M.s)) return;
    V.mk = null; const J = M.s.job;
    if (J.h === M.d.h && J.n === M.d.n) V.job = this.view(J, M.d); else { this.miss = J; Lock.want(a.id, M.d.h); }   // (miss: what this device worked out, for the tests)
  },
  // the copy (71_lock.js): the cells only, the rest of the list follows from them
  blob(a, h) { const S = this.sites.find(q => q.lk === a.id), J = S && S.job && S.job.h === h ? S.job : a.v && a.v.job && a.v.job.h === h ? a.v.job : this.got.get(h); return J ? this.toBytes(J.L) : null; },
  blobIn(a, h, b) {
    const L = this.fromBytes(b), d = a.s && a.s.job; if (!L || !d || d.h !== h || this.hashL(L) !== h) return;
    const s = this.box(d.bb); this.split(s, L, d.bb); this.got.set(h, s.job); if (this.got.size > 8) this.got.delete(this.got.keys().next().value);
    if (a.v && a.v.ja === d) { a.v.mk = null; a.v.job = this.view(s.job, d); }
  },
  within(o, L, j) { const x = L[j * 5] + .5, y = L[j * 5 + 1], z = L[j * 5 + 2] + .5; return Math.hypot(x - o.x, z - o.z) <= FIX.reach && y - o.y <= FIX.up && o.y - y <= FIX.up; },
  // ---- the bodies: a works truck with three builders in hard hats ----
  look(k) {
    let it = this.looks.get(k); if (it) return it;
    const R = RNG(9001 + k * 77); it = Ppl.bake({ b: R.pick([1, 2, 2, 3]), h: R.pick([0, 1, 1, 3]), f: R.pick([0, 0, 1, 2, 3]), g: 0, t: 8, s: 0, o: 0, x: 0 });
    this.looks.set(k, it); return it;
  },
  man(s, k) {
    const R = RNG(s.id * 131 + k * 7 + 3), it = this.look((s.id + k) % 5), C = TOWN_COL;
    const o = Town.make(it, [R.pick(C.skin), R.pick(C.hair), FIX_COL.vest, FIX_COL.legs, FIX_COL.boots, '#1b1b1f', FIX_COL.hat, '#1b1b1f', FIX_COL.vest].map((v, i) => [v, MAT[PPL.slots[i][2]]]), 0, LG, 0, 0);
    o.role = 'a'; o.sex = R.chance(.8) ? 'm' : 'f'; o.name = R.pick(TOWN_NAMES[o.sex]); o.inst.hip = it.hip; o.inst.legs = 0; o.inst.arms = 0; o.blk = 0; o.ph = R() * 9; o.fix = s;
    return o;
  },
  truck(s, x, z, yaw) {
    if (!Town.it('car_works')) return null;
    const seed = (s.id * 2654435761) >>> 0, c = Town.build('car_works', x, z, yaw, { R: RNG(seed), seed, solo: true, col: '#f2b21b' }); if (!c) return null;
    if (c.inst.slots.length > 12) { const sl = c.inst.slots.map(q => q.slice()); sl[11][0] = '#5a3a08'; sl[12][0] = '#5a3a08'; Town.looks(c, sl); }
    Object.assign(c, { mode: 'fix', ghost: true, v: 0, edge: false, dir: 1, empty: false, fix: s });
    c.y = Ground.road(x, z); Town.place(c, 0); return Occ.add(c, 'must');
  },
  body(s, p) {
    const pk = this.park(s);
    if (s.ph === 1 || s.ph === 4) {   // on the road: in the cab
      if (!(s.ph === 1 ? s.rt : s.rb || s.car)) return;   // the way is not known yet: the truck is not out yet
      const c = s.car || (s.car = this.truck(s, pk.x, pk.z, 0)); if (!c) return;
      if (!c.crew.length) for (let k = 0; k < FIX.crew; k++) { const o = this.man(s, k); o.inst.legs = 1; o.inst.arms = k ? 0 : 4; Town.seat(c, o, k); c.crew.push(o); }
      s.crew = null; return;
    }
    if (!s.car) { s.car = this.truck(s, pk.x, pk.z, this.pyaw(s)); if (!s.car) return; }
    if (!s.crew && s.car.crew.length) this.out(s);
    if (!s.crew) { s.crew = []; for (let k = 0; k < FIX.crew; k++) { const o = this.man(s, k), [x, z] = Drive.world(s.car, 0, (k - 1) * 3.2); o.x = x - Math.sin(s.car.yaw) * (s.car.len / 2 + 2); o.z = z - Math.cos(s.car.yaw) * (s.car.len / 2 + 2); o.y = Ground.road(o.x, o.z, s.car.y); o.yaw = s.car.yaw; s.crew.push(o); } }
  },
  unbody(s) {
    const c = s.car; if (c) { const i = Town.cars.indexOf(c); if (i >= 0 && (!Walk.ride || Walk.ride.car !== c)) Town.cars.splice(i, 1); }
    s.car = null; s.crew = null;
  },
  // the crew gets out at the doors of the cab
  out(s) {
    const c = s.car; if (!c) return; s.crew = [];
    for (const o of c.crew.slice()) { const [x, z] = Drive.beside(c, o.seat, 1.4), q = [o.x, o.y, o.z], n = o.seat; Town.vacate(c, o); o.inst.legs = 0; o.inst.arms = 0; o.brd = Drive.board(c, n, 'out', [x, Ground.road(x, z, c.y), z], q); Drive.through(o.brd, 0, o); /* out by the door of the seat: the one way, Drive.board */ o.yaw = c.yaw; o.nv = null; o.gait = 0; o.jy = 0; o.blk = 0; s.crew.push(o); }
    c.crew.length = 0; Sfx.play('door', c);
  },
  // and back in when the work is done; whoever is not back in time comes on board unseen
  board(s, dt) {
    const c = s.car; if (!c || !s.crew) return true;
    for (let i = s.crew.length - 1; i >= 0; i--) {
      const o = s.crew[i];
      if (o.brd) { if (Drive.through(o.brd, dt, o)) { o.brd = null; s.crew.splice(i, 1); c.crew.push(o); } continue; }   // getting in by the door of the seat (Drive.board)
      let n = 0; while (c.occ[n]) n++;
      const [x, z] = Drive.beside(c, n, 1.4);
      if (Math.hypot(x - o.x, z - o.z) < 1) { const at = [o.x, o.y, o.z]; o.inst.legs = 1; o.inst.arms = n ? 0 : 4; Town.seat(c, o, n); o.brd = Drive.board(c, n, 'in', at, Drive.body(c, o.sz, o.sx, o.sy)); Sfx.play('door', c); continue; }
      this.walk(o, x, z, dt);
    }
    return !s.crew.length;
  },
  // one step of a builder towards (tx, tz): Nav finds the way round walls and furniture, what cannot be walked round is climbed a little
  walk(o, tx, tz, dt) {
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, FIX.run * dt), ld = Town.loaded(o.x, o.z) && Town.loaded(tx, tz); let r = 1;
    if (ld && o.blk < FIX.give) r = Nav.go(o, tx, tz, k, Nav.MAN); else { o.x += dx / d * k; o.z += dz / d * k; o.nx = dx / d; o.nz = dz / d; }
    if (r < 0 || r === 0) o.blk += dt; else if (o.blk < FIX.give) o.blk = Math.max(0, o.blk - dt);
    if (o.nx != null) o.yaw = _turn(o.yaw, Math.atan2(o.nx, o.nz), dt * 8);
    const g = ld ? Ground.at(o.x, o.z, o.y) : null; if (g != null) Nav.lift(o, g, dt); else o.y = Ground.road(o.x, o.z, o.y);
    o.gait += ((r > 0 ? 1 : 0) - o.gait) * Math.min(1, dt * 9); o.inst.arms = 0;
    return r;
  },
  // at work: to the next cell of his share, then cubes go from his hands (a hammer for blocks, both hands for debris)
  crewTick(s, dt) {
    const J = s.job; if (!s.crew) return;
    s.crew.forEach((o, b) => {
      if (o.brd) { if (Drive.through(o.brd, dt, o)) o.brd = null; return; }   // still getting out by the door
      const P = J && J.parts[b], j = P && P.i < P.q.length ? P.q[P.i] : -1;
      if (j < 0) { o.go = 0; o.any = 0; o.gait += (0 - o.gait) * Math.min(1, dt * 9); o.inst.arms = 0; o.jy = 0; return; }
      const L = J.L, x = L[j * 5] + .5, z = L[j * 5 + 2] + .5, ok = this.within(o, L, j);
      if (ok || o.blk >= FIX.give) {   // near enough, or walled off for good: he works from where he stands, and a while later tries to walk again
        if (!ok && (o.blk += dt) > FIX.give + 8) o.blk = 0;
        o.go = 0; o.any = !ok; o.gait += (0 - o.gait) * Math.min(1, dt * 9); o.yaw = _turn(o.yaw, Math.atan2(x - o.x, z - o.z), dt * 7); o.inst.arms = L[j * 5 + 4] ? 9 : 4; o.jy = 0;
        return;
      }
      // the stand: a step short of the cell, on the side he comes from
      const d = Math.hypot(x - o.x, z - o.z) || 1;
      // no nearer for a while: a hedge or a wall slides him along it (straight ahead looks free to Nav.go, 71_nav.js keeps his shoulders
      // off it), so the way round is searched for (a gate, the garden path); still no nearer after that: as walled off
      if (o.tj !== j) { const k = Math.min(d, 2.5); o.tj = j; o.bd = d; o.bt = 0; o.fs = 0; o.sx = x - (x - o.x) / d * k; o.sz = z - (z - o.z) / d * k; }
      else if (d < o.bd - .5) { o.bd = d; o.bt = 0; }
      else if ((o.bt += dt) > 1.2 && !o.fs) { const q = Nav.find(o.x, o.y, o.z, o.sx, o.sz, Nav.MAN); if (q !== undefined) { o.fs = 1; o.bt = 0; o.nv = q && q.length ? { gx: o.sx, gz: o.sz, p: q, i: 0, t: Nav.t + .4, bad: 1 } : null; } }
      else if (o.bt > FIX.give * 2) { o.blk = FIX.give; o.tj = -1; }
      o.go = 1; o.any = 0; this.walk(o, o.sx, o.sz, dt);
    });
  },
  // ---- every frame ----
  // the owner's records (Fix.sites): damage gathers while the site waits; then the truck sets out and the site becomes a Lock agent, which
  // every device steps and draws alike (frame). The owner goes on to find the ways and the list of work and sends them as events
  update(dt, p) {
    const w = Walk.w; if (!w || !w.inf) { this.units.length = 0; return; }
    if (this.hold) return;   // frozen for a picture
    let prepped = false; this.pf = 0;
    if (this.later.length) { const L = this.later; this.later = []; Net.det++; try { for (let i = 0; i < L.length; i += 2) if (!this.one(L[i], L[i + 1], null, null)) this.later.push(L[i], L[i + 1]); } finally { Net.det--; } }   // cells that waited for the player to step aside
    for (let i = this.sites.length - 1; i >= 0; i--) {
      const S = this.sites[i]; S.a += dt;
      if (S.ph === 0) {   // the list is made before the truck sets out: nothing to do (a tree fell where it is in nobody's way), no truck
        if (S.a < FIX.wait) continue;
        if (S.P || S.dirty || !S.job) { if (!prepped) { prepped = true; this.pf = 1; this.prep(S); } continue; }
        if (!S.job.n) { this.sites.splice(i, 1); continue; }
        this.depart(S, p); S.sent = 0; continue;
      }
      const a = Lock.A.get(S.lk), A = a && a.s;
      if (S.ph === 1 && (!a || a.gone || A && A.ph >= 3)) S.ph = 3;   // (a site being finished takes nothing new; a.s is null until the tick the truck sets out)
      if (S.ph === 1 && !prepped && (S.P || S.dirty || !S.job)) {   // one column of one site a frame
        prepped = true; this.pf = 1; if (this.prep(S)) S.sent = 0;
      }
      if (S.ph === 1 && S.job && !S.sent) { S.sent = 1; Lock.ev(S.lk, 'job', this.brief(S.job)); }   // a few dozen bytes: the list itself never travels
      if (S.ph === 3 && (S.tid || (S.tid = this.tidy(S))) && (!a || a.gone)) this.sites.splice(i, 1);
    }
    const U = this.units; U.length = 0;
    for (const a of Lock.A.values()) if (a.k === 'fix' && a.s && !a.gone) { const V = this.frame(a, dt, p); if (V && V.crew) for (const o of V.crew) { U.push(o); Nav.mind(o, Nav.MAN, 0); } }   // (on their feet: kept out of the walls, 71_nav.js)
  },
  // the truck sets out: the yard, the stand and the time on the road go to everybody
  depart(S, p) {
    S.ph = 1; S.yd = null; S.pk = null; const Y = this.yard(S), pk = this.park(S), [mx, mz] = this.mid(S);
    S.lk = Lock.add('fix', { pk: [pk.x, pk.z, pk.ux, pk.uz, pk.D], dT: pk.dT, bb: [S.x0, S.x1, S.z0, S.z1, S.y0, S.y1], sid: S.id, yn: Y.name || '' }, 'fix.' + Lock.me() + '.' + S.id + '.' + Lock.n);
    this.route(S);
  },
  // one site on this device, every frame: the phases come from the agent (a.s); the bodies, the cubes and the owner's writes from here
  frame(a, dt, p) {
    const s = a.s, P0 = a.p, w = Walk.w;
    const V = a.v || (a.v = { a, id: s.sid, ph: -1, car: null, crew: null, rub: null, rq: 1 });
    const S = this.sites.find(q => q.lk === a.id); V.rub = S ? S.rub : null; V.S = S || null;
    if (V.pa !== s.pk) { V.pa = s.pk; V.pk = { x: s.pk[0], z: s.pk[1], ux: s.pk[2], uz: s.pk[3], D: s.pk[4], dT: s.dT * Lock.DT }; }
    if (V.ra !== s.rt) { V.ra = s.rt; V.rt = s.rt ? Navi.line(this.pts(s.rt)) : null; }
    if (V.rba !== s.rb) { V.rba = s.rb; V.rb = s.rb ? Navi.line(this.pts(s.rb)) : null; }
    if (V.ja !== s.job) { V.ja = s.job; V.job = null; V.mk = null; if (s.job) this.want(V, a, s.job); }
    if (V.mk && !this.pf) { this.pf = 1; this.figure(V, a); }   // (one column of one list a frame)
    V.x0 = s.bb[0]; V.x1 = s.bb[1]; V.z0 = s.bb[2]; V.z1 = s.bb[3];
    // seconds into the phase, between the last two ticks
    V.t = (P0 && P0.ph === s.ph ? P0.t + (s.t - P0.t) * Lock.f : s.t) * Lock.DT;
    const [mx, mz] = this.mid(V), near = Math.hypot(mx - p.x, mz - p.z) < FIX.near, was = V.ph; V.ph = s.ph;
    if (was !== s.ph && near) {   // what the people near see and hear when the phase turns
      if (was < 0 && s.ph === 1) toast(s.yn ? tr('🚧 Строители из {0} выехали чинить разрушения', '🚧 Builders from {0} are on their way to repair the damage', s.yn) : tr('🚧 Строители выехали чинить разрушения', '🚧 Builders are on their way to repair the damage'), 3600);
      if (was === 1 && s.ph === 2) { if (V.car) this.out(V); Sfx.play('door', p); }
      if (was === 2 && s.ph === 3 && V.job && V.job.n) { toast(tr('✅ Строители всё починили и увезли мусор', '✅ The builders have repaired everything and taken the debris away'), 3200); Sfx.play('ok'); }
    }
    const J = V.job; if (J) for (let b = 0; b < J.parts.length; b++) J.parts[b].i = s.ph === 2 ? this.idx(J, s.w, b) : s.ph > 2 ? J.parts[b].q.length : 0;
    if (V.car && Town.cars.indexOf(V.car) < 0) { V.car = null; V.crew = null; }   // the truck was taken off the road by something else: drawn anew
    if (near) this.body(V, p); else this.unbody(V);
    if (s.ph === 3 && V.car && V.crew) this.board(V, dt);
    if (J && s.ph >= 2) { if (near && s.ph === 2) this.crewTick(V, dt); this.work(V, near && !!V.crew); }
    if (V.car) this.drive(V, V.car, dt);
    return V;
  },
  pts(r) { const out = []; for (let i = 0; i + 1 < r.length; i += 2) out.push([r[i], r[i + 1]]); return out; },
  unview(a) { if (a.v) this.unbody(a.v); },
  // the truck: the last pk.D cells of its way along the roads from the yard (s.t on that stretch), the amber lamps blink while it works; back
  // along the roads when the work is done. Without a way (not asked yet: far from the player) a straight line
  drive(s, c, dt) {
    const pk = this.park(s), go = s.ph === 1, away = s.ph === 4, f = go ? clamp(1 - s.t / pk.dT, 0, 1) : away ? clamp(s.t / pk.dT, 0, 1) : 0, R = go ? s.rt : away ? s.rb : null;
    let x, z, yaw; const mv = (go || away) && f > 0 && f < 1;
    if (R) {
      const D = Math.min(pk.D, R.L) * f, q = go ? R.L - D : D, a = Navi.at(R, q); x = a.x; z = a.z;
      yaw = go && R.L - q < 8 ? this.pyaw(s) : Navi.at(R, q + 6).yaw;
    }
    else { const D = pk.D * f, k = away ? -1 : 1; x = pk.x + pk.ux * D * k; z = pk.z + pk.uz * D * k; yaw = go || away ? Math.atan2(-pk.ux * k, -pk.uz * k) : this.pyaw(s); }
    c.yaw = dt && c.dr ? _turn(c.yaw, yaw, dt * 4) : yaw; c.dr = 1;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.len * .35, gf = Ground.road(x + fx * hl, z + fz * hl, c.y), gr = Ground.road(x - fx * hl, z - fz * hl, c.y), e = dt ? Math.min(1, dt * 10) : 1;
    c.x = x; c.z = z; c.v = mv ? FIX.V : 0; c.dist += c.v * dt; c.y += ((gf + gr) / 2 - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (c.tilt || 0)) * e;
    if (c.instB) c.inst = s.ph >= 1 && s.ph <= 3 && Math.floor(Anim.t * 3 + s.id) % 2 ? c.instB : c.instA;
    Town.place(c, dt);
  },
  // the work is done: the parts of the columns that are the generator's again are given back to it (the save keeps only real edits).
  // One column a frame; true when all are through
  tidy(s) {
    const w = Walk.w, Q = s.td || (s.td = { cx: s.x0 >> 4, cz: s.z0 >> 4 });
    while (Q.cz <= s.z1 >> 4) {
      const cx = Q.cx, cz = Q.cz; if (++Q.cx > s.x1 >> 4) { Q.cx = s.x0 >> 4; Q.cz++; }
      const col = w.cols.get(ckey(cx, cz)); if (!col || !col.mod) continue; if (col.z) w.thaw(col); const g = this.gen(cx, cz);
      for (let cy = 0; cy < LNCY; cy++) {
        if (!(col.mod >> cy & 1)) continue; const a = col.ch[cy], b = g[cy]; let same = a === b;
        if (!same && typeof a !== 'number') { same = true; if (typeof b === 'number') { for (let i = 0; i < 4096; i++) if (a[i] !== b) { same = false; break; } } else for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) { same = false; break; } }
        if (same) { col.ch[cy] = typeof b === 'number' ? b : b.slice(); col.mod &= ~(1 << cy); }
      }
      Save.touch(); return false;
    }
    return true;
  },
  // ---- between sessions: the box, the age, the phase and the debris (cells relative to the box, 11 + 11 + 9 bits) ----
  pack(s) {
    if (s.rs != null) return s.rs;
    const a = new Uint32Array(s.rub.size); let n = 0;
    for (const k of s.rub) { const x = k % 65536 - 32768, z = Math.floor(k / 65536) % 65536 - 32768, y = Math.floor(k / 4294967296), dx = x - s.x0, dz = z - s.z0; if (dx < 0 || dz < 0 || dx > 2047 || dz > 2047 || y < 0 || y >= LSY) continue; a[n++] = (dx | dz << 11 | y << 22) >>> 0; }
    const b = new Uint8Array(a.buffer, 0, n * 4); let str = ''; for (let i = 0; i < b.length; i += 8192) str += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    return s.rs = btoa(str);
  },
  unpack(s, str) {
    if (!str) return; let b; try { b = Uint8Array.from(atob(str), c => c.charCodeAt(0)); } catch (e) { return; }
    const a = new Uint32Array(b.buffer, 0, b.length >> 2);
    for (const v of a) { const k = Crash.ck(s.x0 + (v & 2047), v >>> 22, s.z0 + (v >>> 11 & 2047)); s.rub.add(k); this.debAdd(k); }
  },
};
// ---- the site on every device (71_lock.js): phases 1 on the way, 2 at work, 3 getting back in, 4 driving away; t — ticks in the phase,
// w — ticks of work on the current list. Events: 'way' (both ways along the roads), 'job' (the list as { n cells, h its hash, r cells a tick
// per builder, m the longest share, bb the box }: a new one starts the count again; the cells are worked out on every device, Fix.want)
const FIX_T = { tail: 1, board: 4, lost: 90 };   // seconds: after the last cube; to get back in; at work with no list ever coming
Lock.reg('fix', {
  make: d => ({ ph: 1, t: 0, dT: Math.max(1, Math.round(d.dT * LOCK.HZ)), pk: d.pk, bb: d.bb, sid: d.sid | 0, yn: String(d.yn || ''), rt: 0, rb: 0, job: 0, w: 0 }),
  on(s, e) {
    if (e.k === 'way' && e.d) { s.rt = e.d.rt || 0; s.rb = e.d.rb || 0; }
    else if (e.k === 'job' && e.d && typeof e.d.n === 'number' && typeof e.d.m === 'number' && typeof e.d.r === 'number') { s.job = e.d; s.w = 0; if (s.ph === 1 && !e.d.n) { s.ph = 4; s.t = Math.max(0, s.dT - s.t); } }   // nothing to do any more (undone): the truck turns back
  },
  step(s) {
    s.t++;
    if (s.ph === 1) { if (s.t >= s.dT) { s.ph = 2; s.t = 0; } }
    else if (s.ph === 2) { if (s.job) s.w++; if (s.job ? Fix.over(s.job, s.w) : s.t > FIX_T.lost * LOCK.HZ) { s.ph = 3; s.t = 0; } }
    else if (s.ph === 3) { if (s.t >= FIX_T.board * LOCK.HZ) { s.ph = 4; s.t = 0; } }
    else if (s.t >= s.dT) return 'end';
  },
  hash: s => [s.ph, s.t, s.w, s.job ? s.job.n : -1, s.rt ? s.rt.length : 0, s.rb ? s.rb.length : 0],
  gone: a => Fix.unview(a),
  blob: (a, h) => Fix.blob(a, h), blobIn: (a, h, b) => Fix.blobIn(a, h, b),
});
Ent.reg('fix', { v: 1, q: { a: 4, t: 4 },
  save: () => Fix.sites.filter(s => s.ph < 3).map(s => ({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y0: s.y0, y1: s.y1, a: s.ph ? FIX.wait - 5 : s.a, t: 0, ph: 0, id: s.id, r: Fix.pack(s) })),   // (a truck already out sets out again)
  load(rows) {
    for (const r of rows || []) {
      if (![r.x0, r.x1, r.z0, r.z1, r.y0, r.y1].every(Number.isFinite)) continue;
      const s = Fix.make(r.x0, r.y0, r.z0); Object.assign(s, { x1: r.x1, z1: r.z1, y1: r.y1, a: r.a || 0, t: 0, ph: 0, id: r.id || s.id }); Fix.n = Math.max(Fix.n, s.id);
      Fix.unpack(s, r.r);
    }
  },
});
