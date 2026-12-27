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
  wait: 30, V: 30, far: 420, near: 360, crew: 3, dur: [18, 720], run: 8, give: 5, back: 25, span: 2000, max: 16, pad: 12, pick: 48, debs: 2e6,
  reach: 3.5, up: 10, dn: 2, top: 2, band: 8, arm: 8, trips: 12, trip: 12, hand: .7, clear: 2, swing: 6, late: 40, pile: 10, climb: 7, hop: 3.5, lean: .15, at: .8, tall: 248,
};
// wait — seconds after the last blow before the truck leaves; V — its speed (cells/s); far — at most this far away it starts; near — bodies are
// drawn this near the player; crew — builders; dur — the shortest / longest work in seconds; run — walking speed;
// give — seconds a builder tries to get to a block before it is set without him; back — at most this long to get back in;
// span — the largest site (cells); max — sites at once; pad — how close new damage must be to join a site; pick — how far a builder looks for
// the fallen block of the same kind that goes back into a hole (farther, or none left: a new one from the truck).
// The hands: reach — how far from his body a builder sets or takes a block (cells, level), up / dn — how far above and below his feet;
// top — on a ladder he stands this far below the block; band — the work goes up in bands this high; arm — blocks of an armful, trips — armfuls a job at most (more blocks: bigger
// armfuls), trip — seconds an armful takes there and back, hand — blocks a second the clock gives him at the wall (swing: what his hands do); late — seconds a
// block waits for the hands of a builder in sight before it is set without him; pile — with a fallen block in his hands he goes on to the next one this near;
// climb — cells a second on a ladder; hop — a ledge up to this high is jumped as everybody does, a higher one takes the
// ladder; lean — how far the front of the stepladder stands out per unit of height; tall — voxels one piece of the ladder is high
// a builder on foot walks as everybody does (Nav.MAN); where that finds no way (o.tall) he looks again as one with a ladder: a ledge of 3 m is on his way
const FIX_MAN = { up: 1, dn: 2, ju: 16, jd: 16, hh: 8, r: 1, l: .7 };
const FIX_COL = { vest: '#f07a1a', legs: '#2c3a52', hat: '#f6c516', boots: '#4a3626' };
const Fix = {
  sites: [], units: [], props: [], far: 0, byHand: 0, rc: new Map(), bkc: [], cmds: new WeakMap(), looks: new Map(), n: 0, on: 1, later: [], got: new Map(), pf: 0,
  deb: new Set(),   // debris (Crash.ck keys): the blocks a crash put down, here (rec) or on another device (its edits carry a mark, 81_net.js)
  reset(w) {
    for (const s of this.sites) this.unbody(s);
    this.sites = []; this.units = []; this.rc.clear(); this.bkc = []; this.cmds = new WeakMap(); this.n = 0; this.w = w; this.deb.clear(); this.later = []; this.got.clear();
  },
  debAdd(k) { const D = this.deb; D.add(k); if (D.size > FIX.debs) D.delete(D.values().next().value); },
  debIn(x, y, z) { this.debAdd(Crash.ck(x, y, z)); },
  // ---- the made layer: what people made is told from nature's by records of the generator, never by a band of coordinates (found
  // 2026-12-03: the builders filled a pit dug in the beach beside the house, because the whole strip the neighbours' lots stand in counted
  // as lots). Three records say "made": a way (the home street, a road, a track, a railway: Terr.at → T.rd), a lot somebody built on
  // (Terr.built → Land.slot) and a block that is not nature's (Land.nat; ground people made is said by its type too: Land.made). Everything else is the wild, whatever stands next to it ----
  own(x, z) { return Law.own(x, z); },
  way(T, x, z) { if (!T.noRoad && T.road(x, z) > 0) return true; T.at(x, z); return T.rd > 0; },
  lot(T, x, z) { if (T.noRoad || z < 0 || z >= SLOT) return false; const i = Math.floor(x / SLOT); if (!i || !T.built(i)) return false; const s = Walk.w.slot(i); return x >= s.x0 && x < s.x0 + s.sx; },
  // where damage is looked at at all (the work list decides what of it is the builders'): a way, a neighbour's lot, a settlement
  zone(T, x, z) {
    if (this.own(x, z)) return 0;
    const s = Settle.on ? Settle.at(T, x, z) : null; if (s && Math.hypot(x - s.x, z - s.z) < s.R) return 1;
    return this.way(T, x, z) || this.lot(T, x, z) ? 1 : 0;
  },
  // a tree's block (bark, leaves, petals, moss on the bark: Land.nat 2) and anything nature made (the ground, rocks, water, plants)
  plant(id) { const w = Walk.w, m = w.pm[id]; return m === MAT.leaves || m === MAT.petal || m === MAT.biolum || !!(w.nat && w.nat[id] === 2); },
  wild(id) { const w = Walk.w; if (w.made && w.made[id]) return false; return !!(w.nat && w.nat[id]) || LAW_NAT.includes(w.pm[id]); },   // (the earth of a lane is made ground: Land.made)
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
    const w = Walk.w, g = w.base(x >> 4, z >> 4), i0 = (z & 15) << 4 | (x & 15); r = -1;
    for (let y = w.topOf(g, i0, LSY - 1); y >= 0; y = w.topOf(g, i0, y - 1)) if (!this.wild(w.cell(g, i0, y))) { r = y; break; }
    if (R.size > 65536) R.clear(); R.set(k, r); return r;
  },
  // ---- the damage: rec = the changes (x, y, z, was, now) of a command (from: the first new one). A block taken away (was ≠ 0, now = 0) is damage,
  // a block put down (was = 0) by a crash is debris. A command keeps its site, so a collapse that comes a moment later joins it ----
  rec(cmd, from) { for (const _ of this.recG(cmd, from, 1e9)); },
  *recG(cmd, from, cut) {   // (cut: so many rows a step)
    const w = Walk.w, n = (cmd.rec || cmd).length; if (!this.on || !w || !w.inf || !w.T || Net.ro) return;   // (n: the rows that come while the steps run bring their own call)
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
      if (cmd.rec) { if (!this.cmds.has(cmd)) from = 0; this.cmds.set(cmd, s); }   // (its first site: what it threw down before, on ground where nothing counts, is a part of the same damage)
    }
    if (n - from > cut) yield;
    let add = 0;
    for (let i = from; i < n; i++) {
      if (i > from && !((i - from) % cut)) { yield; if (this.sites.indexOf(s) < 0 || s.ph >= 3) return yield* this.recG(cmd, i, cut); s.rs = null; s.dirty = 1; }   // (a site that was finished meanwhile takes no more: the rest is a new one)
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
      return s.yd = { x: sh ? sh.x : t.x, z: sh ? sh.z : t.z, name: t.name, st: t, sh };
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
  prep(s) {
    const w = Walk.w;
    if (!s.P || s.dirty) { s.dirty = 0; const cols = []; for (let cz = s.z0 >> 4; cz <= s.z1 >> 4; cz++) for (let cx = s.x0 >> 4; cx <= s.x1 >> 4; cx++) cols.push(cx, cz); s.P = { cols, i: 0, out: [], pl: [], bb: [s.x0, s.x1, s.z0, s.z1, s.y0, s.y1] }; s.job = null; }
    const P = s.P, [bx0, bx1, bz0, bz1, by0, by1] = P.bb, D = this.deb;   // (the debris: the same on every device, so the list is too)
    while (P.i < P.cols.length) {
      const cx = P.cols[P.i++], cz = P.cols[P.i++], col = w.cols.get(ckey(cx, cz)); if (!col || !col.mod) continue;
      const g = w.base(cx, cz), X0 = Math.max(bx0, cx * 16), X1 = Math.min(bx1, cx * 16 + 15), Z0 = Math.max(bz0, cz * 16), Z1 = Math.min(bz1, cz * 16 + 15);
      for (let cy = Math.max(0, by0 - 2) >> 4; cy <= Math.min(LNCY - 1, (by1 + 2) >> 4); cy++) {
        if (!(col.mod >> cy & 1)) continue;
        for (let y = Math.max(cy * 16, by0 - 2); y <= Math.min(cy * 16 + 15, by1 + 2); y++) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
          const i = (z & 15) << 4 | (x & 15), u = w.cell(col, i, y), v = w.cell(g, i, y); if (u === v && !(u && this.plant(u) && D.has(Crash.ck(x, y, z)))) continue; const own = this.own(x, z);   // (a fallen tree may lie where it grew)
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
  // what is left over (broken furniture, what does not belong here) is gathered into the bed at the end. The order of the work: grow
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
    const G = this.grow(L, used, bb, this.holds), parts = G.parts.map(q => ({ q, i: 0, c: 0, tries: 0 })); let m = 0; for (const q of G.parts) if (q.length > m) m = q.length;
    s.mv = fall.reduce((c, j) => c + used[j], 0);
    // the pace: what hands do. A builder carries an armful (J.arm blocks) a trip, FIX.trips trips at most (a bigger job: bigger armfuls),
    // FIX.trip seconds a trip there and back, and sets FIX.hand blocks a second while he stands at the wall
    let trip = FIX.trip; if (s.id != null && s.x1 != null) { const pk = this.park(s), [mx, mz] = this.mid(s); trip = Math.max(trip, 2 * Math.hypot(pk.x - mx, pk.z - mz) / FIX.run + 4); }   // (the truck stands where there is room for it: the walk there and back)
    let work = 0; for (const q of G.parts) { let t = 0; for (let i = 0; i < q.length; i++) if (q[i] >= 0) t += L[q[i] * 5 + 4] ? 1 / FIX.hand : 1 / FIX.clear; if (t > work) work = t; }   // (a fallen block is picked up faster than a block is set)
    const trips = Math.min(FIX.trips, Math.ceil(m / FIX.arm)), dur = clamp(trips * trip + work, FIX.dur[0], FIX.dur[1]);
    s.job = { L, src, parts, n: G.n, m, dur, rate: m / dur, done: 0, bb, h: this.hashL(L), loose: G.loose, arm: Math.max(FIX.arm, Math.ceil(m / FIX.trips)) };
  },
  // does a block set into cell (x, y, z) now touch one that stands?
  held(x, y, z) { return this.holds(x, y - 1, z) || this.holds(x, y + 1, z) || this.holds(x + 1, y, z) || this.holds(x - 1, y, z) || this.holds(x, y, z + 1) || this.holds(x, y, z - 1); },
  // does the block of cell (x, y, z) hold another one up: anything solid people or the ground made (not water, not a plant)
  holds(x, y, z) { const w = Walk.w, id = w.get(x, y, z); return !!id && w.transp[id] !== 2 && !Fix.plant(id); },
  // ---- the order of building: out from what still stands, never a block in the air ----
  // Anton (2026-12-03): the builders mend by building on from the places that are not damaged. The rule of every scaffold-free
  // assembly (TERMES, Werfel, Petersen, Nagpal, Science 2014: a brick goes only where it touches the structure built so far; NASA
  // ARMADAS: a voxel is attached to the build front; Dwarf Fortress: a construction needs a neighbouring tile that is held): a hole may
  // be filled when one of its six neighbours is a block that stands: one the damage left (holds), or one set in an EARLIER round.
  // The front (the holes that may be filled now) grows as blocks are set: a hole over a standing block first (tier 0: it rests on
  // something), the lowest band first (FIX.band cells: what a builder reaches from one place; within a band the hole the last
  // block opened goes first, so he builds up what is before him and then steps on); a hole that only has a neighbour beside or above it (tier 1: a lintel, a deck between piers) when
  // nothing rests any more. A round gives every builder one hole of the front as it was when the round began, so whatever order the
  // builders of a round work in, each block touches one that already stands. A builder takes holes of his own stretch of the site
  // (thirds along its long side) while it has any, else of a neighbour's; with no hole in the front he waits (-1 in his share). Holes
  // nothing leads to (what held them is nature's and is not mended) are begun from their lowest block (G.loose counts those).
  // What is left over (debris nobody needs) goes last, from the top of a heap down, each third to its builder.
  // L: the list (x, y, z, id, k); used: debris that goes back into a hole (not cleared by itself); holds(x, y, z): the world.
  // Returns { parts: one array of cells per builder (-1: a wait), n: cells of work, loose, edges (begun from an edge) }
  grow(L, used, bb, holds) {
    const N = L.length / 5, nb = FIX.crew, ax = bb[1] - bb[0] >= bb[3] - bb[2] ? 0 : 2, key = i => L[i * 5 + ax];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < N; i++) { const x = L[i * 5], y = L[i * 5 + 1], z = L[i * 5 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const W = x1 - x0 + 1, H = y1 - y0 + 1, D = z1 - z0 + 1, vol = N ? W * H * D : 0, grid = vol && vol <= 1 << 24 ? new Int32Array(vol) : null, map = grid ? null : new Map();
    const at = (x, y, z) => { if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) return -1; const k = ((y - y0) * D + z - z0) * W + x - x0; return (grid ? grid[k] : map.get(k) || 0) - 1; };   // the cell of the list at a place; -1: none
    const puts = [], rest = [];
    for (let i = 0; i < N; i++) { const k = ((L[i * 5 + 1] - y0) * D + L[i * 5 + 2] - z0) * W + L[i * 5] - x0; if (grid) grid[k] = i + 1; else map.set(k, i + 1); if (L[i * 5 + 4]) puts.push(i); else if (!used[i]) rest.push(i); }
    const k0 = ax ? z0 : x0, KW = ax ? D : W, OW = ax ? W : D, o0 = ax ? x0 : z0, across = i => L[i * 5 + 2 - ax] - o0, third = (a, n) => { this.tsort(a, i => (key(i) - k0) * OW + across(i), KW * OW); const per = Math.ceil(a.length / n) || 1, r = new Uint8Array(N); a.forEach((i, k) => r[i] = Math.min(n - 1, (k / per) | 0)); return r; };
    // st: 0 — nothing leads to it yet, 1 — in the front beside or under a block, 2 — in the front on a block, 3 — given to a builder
    const reg = third(puts, nb), st = new Uint8Array(N), Q = [], lo = new Int32Array(nb * 2).fill(1 << 30), out = []; for (let k = 0; k < nb * 2; k++) Q.push([]); for (let b = 0; b < nb; b++) out.push([]);
    const BH = Math.ceil(H / FIX.band), push = (i, t) => { const k = reg[i] * 2 + t, yy = ((L[i * 5 + 1] - y0) / FIX.band) | 0; (Q[k][yy] || (Q[k][yy] = [])).push(i); if (yy < lo[k]) lo[k] = yy; st[i] = 2 - t; };
    const pop = k => { const q = Q[k], t = 2 - (k & 1); for (; lo[k] < BH; lo[k]++) { const a = q[lo[k]]; while (a && a.length) { const i = a.pop(); if (st[i] === t) return i; } } return -1; };
    const take = b => { for (let t = 0; t < 2; t++) for (let d = 0; d < nb; d++) for (let sg = -1; sg <= 1; sg += 2) { const r = b + sg * d; if (r < 0 || r >= nb || !d && sg > 0) continue; const i = pop(r * 2 + t); if (i >= 0) return i; } return -1; };
    const DX = [0, 0, 1, -1, 0, 0], DY = [-1, 1, 0, 0, 0, 0], DZ = [0, 0, 0, 0, 1, -1];
    const stands = (x, y, z) => { const n = at(x, y, z); return n < 0 ? holds(x, y, z) : false; };   // (a cell of the list is a hole, or debris that will be gone)
    for (let k = puts.length - 1; k >= 0; k--) {   // the front at the start: the holes next to what the damage left (pushed backwards: taken along the long side)
      const i = puts[k], x = L[i * 5], y = L[i * 5 + 1], z = L[i * 5 + 2];
      if (stands(x, y - 1, z)) push(i, 0); else for (let d = 1; d < 6; d++) if (stands(x + DX[d], y + DY[d], z + DZ[d])) { push(i, 1); break; }
    }
    const byY = puts.slice(), pick = new Int32Array(nb); this.tsort(byY, i => L[i * 5 + 1] - y0, H); let left = puts.length, seed = 0, loose = 0, edges = 0;
    while (left > 0) {
      let any = 0; for (let b = 0; b < nb; b++) { const i = pick[b] = take(b); if (i >= 0) { st[i] = 3; any++; left--; } }
      if (!any) {   // nothing stands next to what is left: its lowest block begins it
        while (st[byY[seed]] === 3) seed++; const i = byY[seed], x = L[i * 5], y = L[i * 5 + 1], z = L[i * 5 + 2]; let edge = 0;
        for (let a = -1; a <= 1 && !edge; a++) for (let b = -1; b <= 1 && !edge; b++) for (let c = -1; c <= 1; c++) if ((a !== 0) + (b !== 0) + (c !== 0) === 2) { const n = at(x + a, y + b, z + c); if (n < 0 ? holds(x + a, y + b, z + c) : st[n] === 3 && L[n * 5 + 4] === 1) { edge = 1; break; } }
        if (edge) edges++; else loose++;   // (a block that meets the structure along an edge, as the steps of a roof do, is held)
        push(i, 1); continue;
      }
      for (let b = 0; b < nb; b++) out[b].push(pick[b]);
      for (let b = 0; b < nb; b++) {
        const i = pick[b]; if (i < 0) continue; const x = L[i * 5], y = L[i * 5 + 1], z = L[i * 5 + 2];
        for (let d = 0; d < 6; d++) { const n = at(x - DX[d], y - DY[d], z - DZ[d]); if (n < 0 || L[n * 5 + 4] !== 1 || st[n] === 3) continue; if (!d) { if (st[n] < 2) push(n, 0); } else if (!st[n]) push(n, 1); }   // (d 0: the hole over this block now rests on it)
      }
    }
    for (const q of out) while (q.length && q[q.length - 1] < 0) q.pop();
    const rr = third(rest, nb), heaps = []; for (let b = 0; b < nb; b++) heaps.push([]); for (const i of rest) heaps[rr[i]].push(i);
    for (let b = 0; b < nb; b++) { const q = heaps[b]; if (!this.tsort(q, i => ((y1 - L[i * 5 + 1]) * KW + key(i) - k0) * OW + across(i), H * KW * OW)) q.sort((i, j) => L[j * 5 + 1] - L[i * 5 + 1] || key(i) - key(j) || across(i) - across(j)); for (const i of q) out[b].push(i); }
    return { parts: out.map(q => Int32Array.from(q)), n: puts.length + rest.length, loose, edges };
  },
  // a stable sort of the numbers a by key(v), a whole number from 0 below top, in place: the keys and the places packed into one typed
  // array of doubles (a sort with a function over a million cells of a crater took seconds); false when they do not fit into 53 bits
  tsort(a, key, top = 2 ** 31) {
    const n = a.length, m = 2 ** Math.ceil(Math.log2(n + 1)); if (top * m > 2 ** 53) return false;
    const f = new Float64Array(n), b = a.slice(); for (let k = 0; k < n; k++) f[k] = key(b[k]) * m + k;
    f.sort(); for (let k = 0; k < n; k++) a[k] = b[f[k] % m]; return true;
  },
  // ---- one cell of the list: back to what the world made (k = 1) or debris taken away (k = 0). Nothing flies: with builders in sight
  // the cell is written when the hands of its builder are at it (crewTick), else when the clock passes it (work) ----
  // returns false when the cell has to wait (somebody stands in it). J.got: the fallen blocks a builder has in his hands
  one(V, j) {
    const w = Walk.w, J = V.job, L = J.L, x = L[j * 5], y = L[j * 5 + 1], z = L[j * 5 + 2], id = L[j * 5 + 3], k = L[j * 5 + 4], p = Walk.p, got = J.got;
    if (k) {
      const q = J.src[j], held = q >= 0 && got && got[q], sx = q >= 0 ? L[q * 5] : 0, sy = q >= 0 ? L[q * 5 + 1] : 0, sz = q >= 0 ? L[q * 5 + 2] : 0;
      if (w.get(x, y, z) === id) { if (q >= 0 && !held) this.one(V, q); return true; }   // already there: its fallen block is just cleared
      if (Math.abs(x + .5 - p.x) < 1.3 && Math.abs(z + .5 - p.z) < 1.3 && y >= Math.floor(p.y) - 1 && y <= p.y + EYE + 1) return false;   // the player stands there
      if (w.get(x, y, z)) { this.clean(V, x, y, z); this.put(x, y, z, 0); }   // debris (or water let in) where the block belongs: away
      // its own block from the heap, when it is still lying there (in his hands: it has left the heap already); else a new one from the truck
      if (!held && q >= 0) { if (w.get(sx, sy, sz) === id) { this.put(sx, sy, sz, 0); this.clean(V, sx, sy, sz); } else this.one(V, q); }   // (something else lies there now: cleared like any debris)
      w.set(x, y, z, id); return true;
    }
    if (got && got[j]) return true;   // (it went into a hole from a builder's hands)
    if (!w.get(x, y, z)) return true;
    this.put(x, y, z, 0); this.clean(V, x, y, z);
    return true;
  },
  // a fallen block goes from its heap into the hands of a builder (the hole it belongs to gets it from there, one)
  lift(V, q) {
    const J = V.job, L = J.L, x = L[q * 5], y = L[q * 5 + 1], z = L[q * 5 + 2]; (J.got || (J.got = new Uint8Array(L.length / 5)))[q] = 1;
    Net.det++; try { this.put(x, y, z, 0); this.clean(V, x, y, z); } finally { Net.det--; }
  },
  // a block taken away by the builders: the water it lets in belongs to nobody (77_flood.js)
  put(x, y, z, id) { Flood.cur = 0; try { Walk.w.set(x, y, z, id); } finally { Flood.cur = null; } },
  // a cell of debris cleared: it is debris no more (true: it was); the owner's site forgets it too (what its save keeps)
  clean(V, x, y, z) { const k = Crash.ck(x, y, z), was = this.deb.delete(k); if (V.rub && V.rub.delete(k) && V.S) V.S.rs = null; return was; },
  // ---- the progress of the work is the same on every device: builder b has done idx(job, w, b) cells of his share after w ticks of work
  // (every share at the same pace, so they finish together; nothing waits for a walk). job: { L, src, P (shares), n, r (cells a tick) } ----
  idx(J, w, b) { return Math.min(J.P[b].length, Math.floor(w * J.r)); },
  over(J, w) { const m = J.m; return w * J.r >= m && w >= Math.ceil(m / J.r) + FIX_T.tail * LOCK.HZ; },   // (m: the longest share)
  // every device writes the cells the progress has passed, itself: the list, the pace and the world are the same everywhere, so are the
  // blocks, and not one of them travels (Net.det). A cell where this device's player stands waits for them to step aside (Fix.later).
  // With builders in sight (crew) a cell is written by the hands of its builder (crewTick): the clock only says what he may do by now.
  // A cell he has not got to FIX.late seconds after its time, not counting what he waited for the answers of the way search (o.lag),
  // is written without him (Fix.far counts those: a way he cannot go)
  work(V, crew) {
    const J = V.job; let snd = 0;
    if (V.wj !== J) { V.wj = J; V.wr = J.parts.map(() => 0); }
    const late = crew && V.ph === 2 ? Math.max(1, Math.ceil(J.r * LOCK.HZ * FIX.late)) : 0;
    Net.det++;
    try {
      const to = J.parts.map((P, b) => { const o = late && V.crew ? V.crew[b] : null; return P.i - late - (o && o.lag ? Math.ceil(J.r * LOCK.HZ * o.lag) : 0); });   // (lag: what he waited for his ways)
      // every builder is late by his own time: a block whose support is in the share of one who is further behind waits for it (Fix.grow gives
      // the support an earlier place; with nobody behind there is nothing to wait for, a beginning nothing leads to)
      for (let go = 1; go;) {
        go = 0;
        J.parts.forEach((P, b) => {
          const wr = V.wr;
          while (wr[b] < to[b]) {
            const j = P.q[wr[b]]; if (j < 0) { wr[b]++; go = 1; continue; }
            if (J.L[j * 5 + 4] && J.parts.some((O, c) => c !== b && wr[c] < wr[b] && wr[c] < O.q.length) && !this.held(J.L[j * 5], J.L[j * 5 + 1], J.L[j * 5 + 2])) break;
            wr[b]++; go = 1; if (!this.one(V, j)) this.later.push(V, j); snd++; if (crew) this.far++;
          }
        });
      }
    } finally { Net.det--; }
    if (snd) Save.touch();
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
  brief(J) { let m = 0; for (const q of J.parts) if (q.q.length > m) m = q.q.length; return { n: J.n, h: J.h, r: m ? m / J.dur / LOCK.HZ : 0, m, bb: J.bb }; },
  view(J, d) { return { L: J.L, src: J.src, arm: J.arm, loose: J.loose, P: J.parts.map(q => q.q), r: d.r, n: d.n, h: d.h, parts: J.parts.map(q => ({ q: q.q, i: 0 })) }; },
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
  // ---- the hands of a builder: is the middle of cell (x, y, z) within his reach from where he stands (on the ground or on his ladder)?
  within(o, x, y, z) { const d = y - Math.floor(o.y + .01), l = o.lad; return Math.hypot(x + .5 - (l ? l.x : o.x), z + .5 - (l ? l.z : o.z)) <= FIX.reach && d <= FIX.up && d >= -FIX.dn; },
  // ---- the bodies: a works truck with three builders in hard hats ----
  look(k) {
    let it = this.looks.get(k); if (it) return it;
    const R = RNG(9001 + k * 77); it = Ppl.bake({ b: R.pick([1, 2, 2, 3]), h: R.pick([0, 1, 1, 3]), f: R.pick([0, 0, 1, 2, 3]), g: 0, t: 8, s: 0, o: 0, x: 0 });
    this.looks.set(k, it); return it;
  },
  man(s, k) {
    const R = RNG(s.id * 131 + k * 7 + 3), it = this.look((s.id + k) % 5), C = TOWN_COL;
    const o = Town.make(it, [R.pick(C.skin), R.pick(C.hair), FIX_COL.vest, FIX_COL.legs, FIX_COL.boots, '#1b1b1f', FIX_COL.hat, '#1b1b1f', FIX_COL.vest].map((v, i) => [v, MAT[PPL.slots[i][2]]]), 0, LG, 0, 0);
    o.role = 'a'; o.sex = R.chance(.8) ? 'm' : 'f'; o.name = R.pick(TOWN_NAMES[o.sex]); o.inst.hip = it.hip; o.inst.legs = 0; o.inst.arms = 0; o.blk = 0; o.ph = R() * 9; o.fix = s; o.sw = 0; o.hn = 0;
    if (typeof FolkWork !== 'undefined') FolkWork.bindFix(s, k, o);
    return o;
  },
  truck(s, x, z, yaw) {
    if (!Town.it('car_works')) return null;
    const seed = (s.id * 2654435761) >>> 0, c = Town.build('car_works', x, z, yaw, { R: RNG(seed), seed, solo: true, col: '#f2b21b' }); if (!c) return null;
    if (c.inst.slots.length > 12) { const sl = c.inst.slots.map(q => q.slice()); sl[11][0] = '#5a3a08'; sl[12][0] = '#5a3a08'; Town.looks(c, sl); }
    Object.assign(c, { mode: 'fix', ghost: true, v: 0, edge: false, dir: 1, empty: false, fix: s });
    return Spawn.way(c, 'must');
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
    if (s.crew) for (const o of s.crew) this.hands(o, null);
    s.car = null; s.crew = null;
  },
  // the crew gets out at the doors of the cab
  out(s) {
    const c = s.car; if (!c) return; s.crew = [];
    for (const o of c.crew.slice()) {
      const [x, z] = Drive.beside(c, o.seat, 1.4), q = [o.x, o.y, o.z], n = o.seat;
      Town.vacate(c, o); o.inst.legs = 0; o.inst.arms = 0;
      o.brd = Drive.board(c, n, 'out', [x, Spawn.life(null, x, z, { y: c.y, way: 1 }), z], q);
      Drive.through(o.brd, 0, o);
      o.yaw = c.yaw; o.nv = null; o.gait = 0; o.jy = 0; o.blk = 0; s.crew.push(o);
    }
    c.crew.length = 0; Sfx.play('door', c);
  },
  // and back in when the work is done; whoever is not back in time comes on board unseen
  board(s, dt) {
    const c = s.car; if (!c || !s.crew) return true;
    for (let i = s.crew.length - 1; i >= 0; i--) {
      const o = s.crew[i];
      if (o.brd) { if (Drive.through(o.brd, dt, o)) { o.brd = null; s.crew.splice(i, 1); c.crew.push(o); } continue; }   // getting in by the door of the seat (Drive.board)
      this.hands(o, null); o.full = 0; if (o.lad) { this.to(o, o.lad.x, o.lad.z, dt, null); this.tool(o); continue; }   // down his ladder first
      this.tool(o);
      let n = 0; while (c.occ[n]) n++;
      const [x, z] = Drive.beside(c, n, 1.4);
      if (Math.hypot(x - o.x, z - o.z) < 1) { const at = [o.x, o.y, o.z]; o.inst.legs = 1; o.inst.arms = n ? 0 : 4; Town.seat(c, o, n); o.brd = Drive.board(c, n, 'in', at, Drive.body(c, o.sz, o.sx, o.sy)); Sfx.play('door', c); continue; }
      this.walk(o, x, z, dt);
    }
    return !s.crew.length;
  },
  // one step of a builder towards (tx, tz): Nav finds the way round walls and furniture; a ledge on the way that is higher than a jump,
  // or a drop that is deeper, he takes by his ladder (o.cl), as high as it is
  walk(o, tx, tz, dt) {
    if (o.cl) return this.ledge(o, dt);
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, FIX.run * (o.hurry ? 1.5 : 1) * dt), ld = Town.loaded(o.x, o.z) && Town.loaded(tx, tz), px = o.x, pz = o.z; let r = 1;
    if (ld && o.blk < FIX.give) r = Nav.go(o, tx, tz, k, o.tall ? FIX_MAN : Nav.MAN); else { o.x += dx / d * k; o.z += dz / d * k; o.nx = dx / d; o.nz = dz / d; }
    // (a way that is still being looked for is no obstacle: the searches of a frame are shared by everybody on foot and counted in the
    // time they take, so on a slow device an answer comes later. That wait is his, o.lag: the clock of the site gives it to him, work)
    if (r === 0 && !(o.nv && o.nv.p)) o.lag = (o.lag || 0) + dt; else if (r < 0 || r === 0) o.blk += r < 0 ? dt * 4 : dt; else if (o.blk < FIX.give && !(o.hs > 1)) o.blk = Math.max(0, o.blk - dt);   // (no way: given up sooner than a way being looked for; o.hs: steps that led nowhere pay nothing back, Nav.go)
    if (o.nx != null) o.yaw = _turn(o.yaw, Math.atan2(o.nx, o.nz), dt * 8);
    o.gait += ((r > 0 ? 1 : 0) - o.gait) * Math.min(1, dt * 9); o.inst.arms = o.full ? 4 : 0;
    if (!ld) { o.y = Ground.road(o.x, o.z, o.y); return r; }
    const w = Walk.w, Y = Math.floor(o.y + .01);
    if (o.ny - o.y > FIX.hop) { o.cl = { x: px, z: pz, y0: o.y, to: o.ny, yaw: Math.atan2(o.nx, o.nz) }; o.x = px; o.z = pz; o.ny = -1; return 1; }   // a wall ahead: up the ladder
    const F = Ground.cell(w, Math.floor(o.x), Math.floor(o.z), Y + 1, Math.max(1, Y - FIX_MAN.jd - 1));
    if (o.air && (F >= Y - 1 || Math.hypot(o.x - o.air[0], o.z - o.air[1]) > 2.5)) o.air = null;   // (off the top of the ladder: on the ledge)
    if (o.air) return r;
    if (F >= 0 && F < Y - 3) { o.cl = { x: o.x, z: o.z, y0: o.y, to: F, yaw: Math.atan2(-(o.nx || 0), -(o.nz || 1)) }; return 1; }   // a drop: down the ladder
    this.floor(o, dt); return r;
  },
  // his feet to the floor under them
  floor(o, dt) { const g = Ground.at(o.x, o.z, o.y); if (g != null) Nav.lift(o, g, dt); else o.y = Ground.road(o.x, o.z, o.y); },
  // up or down the ladder that stands at a ledge of his way
  ledge(o, dt) {
    const c = o.cl, v = FIX.climb * (o.hurry ? 1.5 : 1) * dt, d = c.to - o.y;
    o.x = c.x; o.z = c.z; o.yaw = _turn(o.yaw, c.yaw, dt * 8); o.gait += (1 - o.gait) * Math.min(1, dt * 9); o.jy = 0; o.inst.arms = 4;
    if (Math.abs(d) <= v) { o.y = c.to; if (c.to > c.y0) o.air = [c.x, c.z]; o.cl = null; } else o.y += Math.sign(d) * v;
    return 1;
  },
  still(o, dt) { o.gait += (0 - o.gait) * Math.min(1, dt * 9); o.jy = 0; },
  // where a builder stands to get his hands to cell (x, y, z): a floor next to it, at its height or below. Below: his ladder stands
  // there and he stands on it FIX.top under the block (the column over that floor must be free for him). The lowest ladder, the
  // shortest walk. { x, z, f — the floor, fy — where his feet are at work, cx, cz }; null: no floor by it (over water, over a void)
  stand(o, x, y, z, bad) {
    const w = Walk.w, hh = FIX_MAN.hh, oy = o.lad ? o.lad.f : o.y; let best = null, bc = 1e9;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (!Nav.loaded(X, Z)) continue;
      for (let n = 0, top = y + FIX.dn; n < 3; n++) {   // the floors of the column from the block down: a roof, a storey, the ground
        const F = Ground.cell(w, X, Z, top, Math.max(1, y - 250), hh); if (F < 0) break; top = F - 1;
        const u = w.get(X, F + 1, Z); if (u && w.transp[u] === 2 || bad && bad.has(X + ',' + Z + ',' + F)) continue;
        // where his feet are at work: FIX.top under the block (it goes in before him), or as low under it as his raised hands get it
        // from (a ceiling, a roof from inside): nothing of his body is where a block belongs, it may be set while he stands there
        for (let m = 0; m < 2; m++) {
          const fy = Math.max(F, y - (m ? FIX.up : FIX.top)); if (m && fy === Math.max(F, y - FIX.top)) break;
          if (fy > F && !Ground.clear(w, X, Z, F, fy + hh)) continue;
          let wall = 0; for (let yy = F; yy < fy + hh && !wall; yy++) { const v = w.baseAt(X, yy, Z); if (v && w.transp[v] !== 2 && !this.plant(v)) wall = 1; } if (wall) continue;
          const c = m * 3 + (fy - F) + Math.abs(F - oy) * 2 + Math.hypot(X + .5 - o.x, Z + .5 - o.z) * .15 + Math.hypot(dx, dz) * .5;   // (a floor at another level: he has to get there first)
          if (c < bc) { bc = c; best = { x: X, z: Z, f: F, fy, cx: x, cz: z }; }
          break;
        }
      }
    }
    return best;
  },
  // the builder goes to (tx, tz) and, with a stand S there, up his ladder to where he works from; true: he is there. On his ladder he
  // goes up or down it; to get anywhere else he comes down first and the ladder is folded
  to(o, tx, tz, dt, S) {
    const l = o.lad;
    if (l) {
      const here = !!S && l.x === tx && l.z === tz, goal = here ? S.fy : l.f, v = FIX.climb * (o.hurry ? 1.5 : 1) * dt, d = goal - l.y;
      if (here && S.fy - l.f > l.H) l.H = S.fy - l.f;
      if (Math.abs(d) <= v) l.y = goal; else l.y += Math.sign(d) * v;
      this.rung(o, dt, Math.abs(d) > v);
      if (l.y === goal && goal <= l.f) { o.lad = null; o.x = l.x; o.z = l.z; o.y = l.f; }
      return here && l.y === goal;
    }
    if (Math.hypot(tx - o.x, tz - o.z) > (S ? FIX.at : .45) || o.cl) { this.walk(o, tx, tz, dt); return false; }   // (by a wall his shoulders keep him off the middle of the cell: FIX.at)
    if (S && Math.abs(o.y - S.f) > 1.5) { this.still(o, dt); return false; }   // (on another floor of this column: reach looks for another place)
    if (S && S.fy > o.y + .5) { o.lad = { x: tx, z: tz, f: o.y, y: o.y, H: S.fy - o.y, yaw: Math.atan2(S.cx + .5 - tx, S.cz + .5 - tz) }; o.air = null; this.rung(o, dt, 1); return false; }
    this.still(o, dt); return true;
  },
  // on the ladder: his feet on its front, which leans (FIX.lean): at its foot he stands out from where its top is
  rung(o, dt, moving) {
    const l = o.lad, h = l.y - l.f, off = FIX.lean * l.H * (1 - (l.H > 0 ? Math.min(1, h / l.H) : 1)) * Math.min(1, h / 2);
    o.x = l.x - Math.sin(l.yaw) * off; o.z = l.z - Math.cos(l.yaw) * off; o.y = l.y; o.jy = 0; o.yaw = _turn(o.yaw, l.yaw, dt * 8); o.gait += ((moving ? 1 : 0) - o.gait) * Math.min(1, dt * 9); if (moving) o.inst.arms = 4;
  },
  // his hands to cell (x, y, z): true when it is within their reach from where he stands. Else he goes to the place to stand by it
  // (key: what the place is looked for once for). No place, or no way to it: he stays (the block is set without him, work)
  reach(V, o, x, y, z, dt, key, tries = 5, give = FIX.give) {
    if (!o.cl && this.within(o, x, y, z)) { o.blk = 0; o.tall = 0; if (o.lad) this.rung(o, dt, 0); else this.still(o, dt); o.yaw = _turn(o.yaw, Math.atan2(x + .5 - o.x, z + .5 - o.z), dt * 7); return true; }
    const no = { has: k => !!(o.bad && o.bad.has(k) || o.bt && o.bt.has(k)) };   // o.bad: no way there (for the job), o.bt: no good for this block
    if (o.tk !== key) { o.tk = key; o.bn = 0; o.bt = null; o.sd = this.stand(o, x, y, z, no);   // (a place he found no way to is not tried again for the next block: o.bad lives as long as the job)
      o.stt = 0; }   // (what he could not get round on the way to the last place is still there: o.blk, o.tall stay)
    const S = o.sd; if (!S) { if (o.lad) this.to(o, o.lad.x, o.lad.z, dt, null); else if (!this.off(o, dt)) this.still(o, dt); return false; }
    const at = this.to(o, S.x + .5, S.z + .5, dt, S);
    if (o.blk >= give && !o.tall && tries > 1) { o.tall = 1; o.blk = 0; o.nv = null; return false; }   // no way on foot: with the ladder over what is in the way
    // no way to that place, or he came to it on another floor, or the block is out of reach from it after all: the next best place
    if (o.blk >= give || at && (o.stt += dt) > .4 || !o.lad && !o.cl && Math.hypot(S.x + .5 - o.x, S.z + .5 - o.z) <= FIX.at && Math.abs(o.y - S.f) > 1.5) {
      const k = S.x + ',' + S.z + ',' + S.f; if (o.blk >= give) { if (!o.bad || o.bad.size > 400) o.bad = new Set(); o.bad.add(k); } else (o.bt || (o.bt = new Set())).add(k);
      o.sd = ++o.bn < tries ? this.stand(o, x, y, z, no) : null; o.blk = 0; o.stt = 0; o.tall = 0; o.nv = null;
    }
    return false;
  },
  // on a roof with no place for the block to be had from there (the places are down by the wall, on another floor of the same columns):
  // to the nearest edge and down it by his ladder (walk), then the places are looked for anew. Up to build 766 he stood on the roof for
  // the rest of the job, the clock set his share, and the others waited for his blocks. False: he stands on the ground already
  off(o, dt) {
    if (o.cl) { this.ledge(o, dt); if (!o.cl) { o.tk = null; o.edge = null; } return true; }
    if (o.edge === undefined || o.edge && Math.abs(o.edge[2] - o.y) > 1.5 || o.eg !== o.tk) {
      const w = Walk.w, X = Math.floor(o.x), Z = Math.floor(o.z), Y = Math.floor(o.y + .01); o.edge = null; o.eg = o.tk;
      if (Y > w.T.at(X, Z) + FIX.hop) for (let r = 1, bd = 1e9; r <= 24 && r < bd; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a += Math.abs(b) === r ? 1 : 2 * r) {
        const d = Math.hypot(a, b); if (d >= bd || !Nav.loaded(X + a, Z + b)) continue;
        const F = Ground.cell(w, X + a, Z + b, Y + 1, Math.max(1, Y - 250), FIX_MAN.hh); if (F >= 0 && F < Y - FIX.hop && Ground.clear(w, X + a, Z + b, F, Y + FIX_MAN.hh)) { bd = d; o.edge = [X + a + .5, Z + b + .5, o.y]; }
      }
    }
    const e = o.edge; if (!e) return false;
    const dx = e[0] - o.x, dz = e[1] - o.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, FIX.run * dt); o.nx = dx / d; o.nz = dz / d; o.x += o.nx * k; o.z += o.nz * k; o.yaw = _turn(o.yaw, Math.atan2(o.nx, o.nz), dt * 8); o.gait += (1 - o.gait) * Math.min(1, dt * 9);
    const F = Ground.cell(Walk.w, Math.floor(o.x), Math.floor(o.z), Math.floor(o.y + .01) + 1, 1);
    if (F >= 0 && F < o.y - FIX.hop) o.cl = { x: e[0], z: e[1], y0: o.y, to: F, yaw: Math.atan2(-o.nx, -o.nz) }; else this.floor(o, dt);
    return true;
  },
  // where a builder stands at the back of the truck (the bed: new blocks out of it, debris into it)
  rear(c, b) { const [x, z] = Drive.world(c, 0, (b - 1) * 3.2); return [x - Math.sin(c.yaw) * (c.len / 2 + 2), z - Math.cos(c.yaw) * (c.len / 2 + 2)]; },
  // the fallen blocks that go back into holes, by kind (J.heap), and the hole each belongs to (J.dst, the other way round of J.src)
  heaps(J) {
    const L = J.L, N = L.length / 5, H = J.heap = new Map(), D = J.dst = new Int32Array(N).fill(-1);
    for (let j = 0; j < N; j++) { const d = J.src[j]; if (d < 0) continue; D[d] = j; let a = H.get(L[d * 5 + 3]); if (!a) H.set(L[d * 5 + 3], a = []); a.push(d); }
  },
  // the nearest fallen block of a kind that still lies within R of a builder, about on his level (J.skip: he found no way to it)
  lying(J, o, id, R) {
    const a = J.heap.get(id), L = J.L, w = Walk.w, oy = o.lad ? o.lad.f : o.y; if (!a) return -1; let best = -1, bd = R, n = 0;
    for (let k = 0; k < a.length; k++) {
      const d = a[k], x = L[d * 5], y = L[d * 5 + 1], z = L[d * 5 + 2]; if (J.got && J.got[d] || w.get(x, y, z) !== id) continue; a[n++] = d;
      if (J.skip && J.skip[d] || Math.abs(y - oy) > 8) continue; const r = Math.hypot(x + .5 - o.x, z + .5 - o.z); if (r < bd) { bd = r; best = d; }
    }
    a.length = n; return best;
  },
  // an armful for the holes of his share from place nx on. Fallen blocks of the kind the next hole takes lie near (FIX.pick): he goes
  // to the nearest and lifts it (it leaves the heap: Fix.lift), then the next hole's from within FIX.pile of where he is, until his
  // arms are full (J.arm) or none lies near. A block is as good as another of its kind: the one in his hands is the hole's own now
  // (J.src). No such block for the first hole, or no way to it: an armful of new blocks from the bed of the truck.
  // o.hn: the blocks in his hands (a block the clock set without him stays in them for the next hole)
  fetch(V, o, b, nx, dt) {
    const J = V.job, L = J.L, q = J.parts[b].q, w = Walk.w, c = V.car; if (!J.heap) this.heaps(J);
    let k = o.pk; if (!k || k.nx !== nx || k.J !== J) k = o.pk = { J, nx, t: nx, n: 0, d: -1 };
    for (let g = 0; g < 64; g++) {
      while (k.t < q.length && q[k.t] < 0) k.t++;
      const i = k.t < q.length ? q[k.t] : -1, hole = i >= 0 && L[i * 5 + 4] === 1 && k.n < J.arm;
      if (hole && k.d < 0) k.d = k.n ? this.lying(J, o, L[i * 5 + 3], FIX.pile) : this.lying(J, { x: L[i * 5] + .5, z: L[i * 5 + 2] + .5, y: o.y }, L[i * 5 + 3], FIX.pick);
      if (!hole || k.d < 0) break;
      const d = k.d; if (J.got && J.got[d] || w.get(L[d * 5], L[d * 5 + 1], L[d * 5 + 2]) !== L[d * 5 + 3]) { k.d = -1; continue; }   // (somebody else has it)
      if (!this.reach(V, o, L[d * 5], L[d * 5 + 1], L[d * 5 + 2], dt, -1 - d, 1, 1.5)) { if (o.sd || o.lad) return; (J.skip || (J.skip = new Uint8Array(L.length / 5)))[d] = 1; k.d = -1; continue; }   // (no way to it: another one)
      this.lift(V, d); { const j2 = J.dst[d], q0 = J.src[i]; if (j2 !== i) { J.src[i] = d; J.dst[d] = i; if (j2 >= 0) J.src[j2] = q0; if (q0 >= 0) J.dst[q0] = j2; } }
      k.n++; k.t++; k.d = -1; o.full = 1; o.inst.arms = 4;
    }
    if (!k.n) {
      if (c) { const [x, z] = this.rear(c, b); if (!this.to(o, x, z, dt, null)) { if (o.blk < FIX.give) return; if (!o.tall) { o.tall = 1; o.blk = 0; o.nv = null; return; } } }
      for (; k.t < q.length && k.n < J.arm; k.t++) { const i = q[k.t]; if (i < 0) continue; if (!L[i * 5 + 4]) break; k.n++; }
    } else Save.touch();
    o.hn = Math.max(k.n, 1); o.pk = null; o.full = 1; o.tall = 0; o.tk = null; o.blk = 0; o.sw = .25; o.inst.arms = 4;
  },
  // the debris in his hands goes into the bed of the truck
  dump(V, o, b, dt) {
    const c = V.car; if (c) { const [x, z] = this.rear(c, b); if (!this.to(o, x, z, dt, null)) { if (o.blk < FIX.give) return; if (!o.tall) { o.tall = 1; o.blk = 0; o.nv = null; return; } } }
    o.tall = 0; o.rub = null; o.full = 0; o.blk = 0; o.tk = null; o.sw = .25;
  },
  // the armful as it is seen: up to four cubes of the blocks he carries, held before his chest (drawn with the flying cubes, which
  // these are not: they stay with him, as the charge of 79_boom.js stays where it was put)
  hands(o, ids) {
    const n = ids ? Math.min(4, ids.length) : 0; let C = o.hc;
    if (C && (C.length !== n || C.some((p, i) => p.id !== ids[i]) || Crash.list.indexOf(C[0]) < 0)) { Crash.list = Crash.list.filter(p => p.fx !== o); Crash.dirty = true; C = o.hc = null; }
    if (!n) return;
    if (!C) { if (Crash.list.length > CRASH.max - 60) return; C = o.hc = []; for (let i = 0; i < n; i++) { const p = { x0: 0, y0: 0, z0: 0, vx: 0, vy: 0, vz: 0, t: 0, T: 1e9, id: ids[i], cmd: null, s: .5, s0: .5, g: 0, fx: o }; Crash.list.push(p); C.push(p); } }
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), y = o.y + (o.jy || 0) + o.ht * .5;
    C.forEach((p, i) => { const a = n > 1 ? (i & 1 ? .27 : -.27) : 0; p.x0 = o.x + sn + cs * a - .5; p.z0 = o.z + cs - sn * a - .5; p.y0 = y + (i >> 1) * .52 - .5; p.t = 0; }); Crash.dirty = true;
  },
  // his stepladder: as tall as it has to be (the catalog's stepladder at another size, Lib.sized; taller than one model may be: pieces
  // one on another). a: { x, z — where its top stands, y — its foot, H — cells, yaw — its back looks that way }; null: folded away
  ladder(o, a) {
    const it = a && a.H >= 1 ? Town.it('stepladder') : null; if (!it) { o.lp = null; o.lk = ''; return; }
    const Hv = Math.ceil(a.H / 2) * 8, key = Hv + '|' + a.x.toFixed(2) + '|' + a.z.toFixed(2) + '|' + a.y + '|' + a.yaw.toFixed(2); if (o.lk === key) return;
    o.lk = key; o.lp = []; const sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
    for (let y0 = 0; y0 < Hv; y0 += FIX.tall) {
      const v = Lib.sized(it, [it.meta.size[0], Math.min(FIX.tall, Hv - y0), 3 + Math.ceil((Hv - y0) * FIX.lean)]), q = Town.make(v, defSlots(v), 0, a.y + y0 / 4, 0, a.yaw + Math.PI), mid = .5 - (v.sz || it.meta.size)[2] / 8;
      q.x = a.x + sn * mid; q.z = a.z + cs * mid; q.ph = 0; o.lp.push(q);
    }
  },
  // the ladder as it stands now: at the ledge he climbs, or where he works; folded away on the ground
  tool(o) { const c = o.cl, l = o.lad; this.ladder(o, c ? { x: c.x + Math.sin(c.yaw) * .4, z: c.z + Math.cos(c.yaw) * .4, y: Math.min(c.y0, c.to), H: Math.abs(c.to - c.y0), yaw: c.yaw } : l ? { x: l.x, z: l.z, y: l.f, H: l.H, yaw: l.yaw } : null); },
  // at work. The clock of the site says which cells of his share are due (P.i); his hands do them: an armful from the heap or the
  // truck, to the block's place, up the ladder when it is high, the block set where his hands are; debris the other way, into the bed
  crewTick(V, dt) {
    const J = V.job; if (!V.crew) return;
    if (J && V.wj !== J) { V.wj = J; V.wr = J.parts.map(() => 0); }
    let snd = null;
    V.crew.forEach((o, b) => {
      if (o.brd) { if (Drive.through(o.brd, dt, o)) o.brd = null; return; }   // still getting out by the door
      const P = J && J.parts[b]; if (!P) { this.still(o, dt); o.inst.arms = 0; return; }
      if (o.wj !== J) { o.wj = J; o.lag = 0; o.bad = null; o.hn = 0; o.rub = null; o.tk = null; o.full = 0; o.pk = null; }
      const q = P.q, L = J.L, rate = J.r * LOCK.HZ; let wr = V.wr[b], nx = wr; o.sw = Math.max(-dt, (o.sw || 0) - dt);
      for (let n = 0; n < 4096; n++) {
        while (wr < P.i && wr < q.length && q[wr] < 0) wr++;   // a wait that is over
        V.wr[b] = wr; nx = wr; while (nx < q.length && q[nx] < 0) nx++;
        const j = nx < q.length ? q[nx] : -1, put = j >= 0 && L[j * 5 + 4] === 1; o.hurry = (P.i - wr) / rate > 3;
        if (o.rub && (j < 0 || put || o.rub.length >= J.arm)) { this.dump(V, o, b, dt); break; }
        if (j < 0) { if (o.lad) this.to(o, o.lad.x, o.lad.z, dt, null); else this.still(o, dt); o.inst.arms = 0; break; }
        if (put && !(o.hn > 0)) { this.fetch(V, o, b, nx, dt); break; }
        if (!this.reach(V, o, L[j * 5], L[j * 5 + 1], L[j * 5 + 2], dt, j)) break;
        o.inst.arms = put ? 9 : 4;
        if (nx >= P.i || o.sw > 0) break;   // not its time yet: he stands ready
        if (put && !this.held(L[j * 5], L[j * 5 + 1], L[j * 5 + 2])) break;   // the block it builds on is another builder's and not set yet: he waits for it
        let ok; Net.det++; try { ok = this.one(V, j); } finally { Net.det--; } if (!ok) break;
        if (put) o.hn--; else { (o.rub || (o.rub = [])).push(L[j * 5 + 3]); o.full = 1; }
        wr = nx + 1; V.wr[b] = wr; o.sw += 1 / Math.max(FIX.swing, rate * 2.5); snd = o; this.byHand++;
      }
      if (!(o.hn > 0) && !o.rub) o.full = 0;
      let ids = null; if (o.rub) ids = o.rub.slice(-4); else if (o.hn > 0) { ids = []; for (let t = V.wr[b]; t < q.length && ids.length < Math.min(4, o.hn); t++) if (q[t] >= 0 && L[q[t] * 5 + 4]) ids.push(L[q[t] * 5 + 3]); if (!ids.length) ids = null; }
      this.hands(o, ids);
      this.tool(o);
    });
    if (snd) { Save.touch(); if ((this.sT = (this.sT || 0) - dt) <= 0) { this.sT = .22; Sfx.play('block', [snd.x, snd.y + 2, snd.z]); } }
  },
  // ---- every frame ----
  // the owner's records (Fix.sites): damage gathers while the site waits; then the truck sets out and the site becomes a Lock agent, which
  // every device steps and draws alike (frame). The owner goes on to find the ways and the list of work and sends them as events
  update(dt, p) {
    const w = Walk.w; if (!w || !w.inf) { this.units.length = 0; this.props.length = 0; return; }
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
    const U = this.units, R = this.props; U.length = 0; R.length = 0;
    for (const a of Lock.A.values()) if (a.k === 'fix' && a.s && !a.gone) { const V = this.frame(a, dt, p); if (V && V.crew) for (const o of V.crew) { U.push(o); if (o.lp) for (const q of o.lp) R.push(q); if (!o.lad && !o.cl && !o.air) Nav.mind(o, Nav.MAN, 0); } }   // (on their feet: kept out of the walls, 71_nav.js; on a ladder they stand on it)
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
    let x, z, yaw, qS = 0; const mv = (go || away) && f > 0 && f < 1;
    if (R) {
      const D = Math.min(pk.D, R.L) * f; qS = go ? R.L - D : D; const a = Navi.at(R, qS); x = a.x; z = a.z;
      yaw = go && R.L - qS < 8 ? this.pyaw(s) : Navi.at(R, qS + 6).yaw;
    } else { const D = pk.D * f, k = away ? -1 : 1; x = pk.x + pk.ux * D * k; z = pk.z + pk.uz * D * k; yaw = go || away ? Math.atan2(-pk.ux * k, -pk.uz * k) : this.pyaw(s); }
    c.fid = c.fid || ('fix:' + s.id);
    const id0 = c.id; c.id = c.fid;
    const kit = {
      plan: car => {
        car.yaw = dt && car.dr ? _turn(car.yaw, yaw, dt * 4) : yaw; car.dr = 1;
        const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), hl = car.len * .35;
        const gf = Ground.road(x + fx * hl, z + fz * hl, car.y), gr = Ground.road(x - fx * hl, z - fz * hl, car.y), e = dt ? Math.min(1, dt * 10) : 1;
        car.x = x; car.z = z; car.v = mv ? FIX.V : 0; car.dist += car.v * dt;
        car.y += ((gf + gr) / 2 - car.y) * e; car.tilt = (car.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (car.tilt || 0)) * e;
      },
      exact: (car, _t, sdt) => {
        if (!mv || !R || !(sdt > 0) || typeof Pilot === 'undefined' || !Town.loaded(car.x, car.z) || Math.hypot(x - car.x, z - car.z) > 26) return kit.plan(car);
        car.dr = 1;
        const W = Pilot.navi(R), sp = Pilot.proj(W, car.x, car.z, qS, 16, 20);
        const vt = clamp(FIX.V + (qS - sp) * 1.5, 0, FIX.V * 1.25);
        Pilot.drive(car, W, sp, vt, sdt);
      },
    };
    Sim.step(c, [typeof PILOT_R !== 'undefined' ? PILOT_R : Sim.R, FIX.near], kit, s.t, dt);
    c.id = id0;
    if (c.instB) c.inst = s.ph >= 1 && s.ph <= 3 && Math.floor(Anim.t * 3 + s.id) % 2 ? c.instB : c.instA;
    Town.place(c, dt);
  },
  // the work is done: the parts of the columns that are the generator's again are given back to it (the save keeps only real edits).
  // One column a frame; true when all are through
  tidy(s) {
    const w = Walk.w, Q = s.td || (s.td = { cx: s.x0 >> 4, cz: s.z0 >> 4 });
    while (Q.cz <= s.z1 >> 4) {
      const cx = Q.cx, cz = Q.cz; if (++Q.cx > s.x1 >> 4) { Q.cx = s.x0 >> 4; Q.cz++; }
      const col = w.cols.get(ckey(cx, cz)); if (!col || !col.mod) continue;
      for (let cy = 0; cy < LNCY; cy++) {
        if (col.mod >> cy & 1 && w.asBase(col, cy)) w.back(col, cy);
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
const FIX_T = { tail: 6, board: 4, lost: 90 };   // seconds: after the last cube; to get back in; at work with no list ever coming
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
