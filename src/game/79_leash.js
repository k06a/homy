// ---------- walking a dog or a cat on a leash ----------
// Near a dog or a cat the green button offers "🦮 Leash" (key E, a double pinch in VR): the pet is clipped to a leash held in the player's
// free hand and walks with them. The leash is a rope of LEASH.N points (Verlet, gravity, lying on whatever is under it), drawn as a chain of
// small voxels in the colour of the collar. Between the two bodies it is a limit of length that pulls both ways: past its length the excess is
// shared by the inverse masses, so a dog that tugs drags the player along and a cat that digs in holds them back. What neither can give
// (the pet stands behind a fence the leash is caught on) is not forced: the pet walks round by itself, along the trail the player left.
// On the walk the pet has a mind of its own (think): it trots beside the player, stops to sniff, pulls towards another animal, sits down
// when the player stands; a cat is slower, stubborn (sits down and lets itself be dragged) and goes its own way now and then.
// Over the network the holder's device decides everything about its pet (Net.faOut carries the holder and the pose in the row of the
// animal); the other devices walk it to the place it chose and keep it within the leash of the holder's body. It survives a reload (own kind
// 'leash' at the end of the file). The townsfolk walk their dogs too (76_life.js, 77_folk.js): their dogs follow the trail of their owner
// (Leash.follow), and their leashes are the same ropes.
const LEASH = { L: 9, N: 16, T: .2, MP: 70, R: 7 };   // length in cells (1.8 m), points of a rope, the size of its voxels, the player's mass, how near a pet must be to be taken
// per kind: its mass, the mass it puts against the leash while it pulls (tug) and while it digs in (balk), its top pace on the leash
// (× its own speed), the collar: ahead of the middle and up the body; prey: what it wants to go after
const LEASH_PET = {
  pet_dog: { m: 22, tug: 60, balk: 26, run: 2.4, cf: 1.5, cy: .72, dog: 1, prey: { pet_cat: 1, squirrel: 1, rabbit: 1, duck: 1, chicken: 1, pet_dog: 1, hedgehog: 1, fox: 1, sparrow: .5, pigeon: .5, deer: .5, goat: .5 } },
  pet_cat: { m: 6, tug: 16, balk: 55, run: 2.6, cf: .95, cy: .75, dog: 0, prey: { sparrow: 1, butterfly: 1, pigeon: 1, frog: 1, duck: .5, bee: .5, chicken: .5, seagull: .5 } },
};

const Leash = {
  c: null,             // the player's own pet on the leash
  near: null, look: false, lab: '', nearT: 0, want: 0, wantT: 0, stuck: 0, taut: 0, ah: null, said: 0,
  T: [],               // the player's trail
  ropes: new Map(), at: NaN, fr: 0, ft: 0, vis: [], buf: null, vb: null, va: null,
  _h: [0, 0, 0], _c: [0, 0, 0], _q: [0, 0], _a: [0, 0, 0],
  reset() { this.c = null; this.near = null; this.lab = ''; this.want = 0; this.T = []; this.ropes.clear(); this.ah = null; this.stuck = 0; },
  pet(c) { return c && c.it ? LEASH_PET[c.it.id] : null; },
  nm(c) { return (c.it.meta.emoji || '🐾') + ' ' + c.it.name; },
  // the hand of a body that holds a leash (the arms pose 6 of 76_life.js): beside the hip, a little ahead; the hand that does not lead
  // (63_side.js: the leading one stays free for a tool), on every screen and in every view
  hand(o, out) { const cs = Math.cos(o.yaw), sn = Math.sin(o.yaw), hs = 1.3 * Side.off(o); out[0] = o.x + cs * hs + sn * .9; out[1] = o.y + (o.ht || PH) * .47; out[2] = o.z - sn * hs + cs * .9; return out; },
  // the collar: in front of the middle of the body, at the neck (a nose down to the ground takes it down too)
  collar(c, K, out) { const f = K ? K.cf : 1.4, s = Math.sin(c.yaw), co = Math.cos(c.yaw), n = c.nod || c.tilt || 0; out[0] = c.x + s * f; out[1] = c.y + (c.hop || 0) + c.ht * (K ? K.cy : .72) + n * f * .6; out[2] = c.z + co * f; return out; },
  // who holds the leash of c: the player's own body, or another player's (81_net.js)
  holder(c) {
    if (c === this.c) { const me = Walk.me, p = Walk.p, o = this._me || (this._me = { x: 0, y: 0, z: 0, yaw: 0, ht: PH }); o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = me ? me.yaw : p.yaw; o.me = true; return o; }   // (the body is put where the player is only when a frame is drawn)
    const pl = Net.players && Net.players.get(c.lh); return pl && pl.c && pl.e ? pl.c : null;
  },
  // ---- trails: one point per cell a body walked. Whoever follows a trail goes only where that body could go: round the corner of a fence,
  // through the gate, never through the wall the leash is caught on ----
  trail(o, T) {
    const l = T.length ? T[T.length - 1] : null, d = l ? Math.hypot(o.x - l[0], o.z - l[1]) : 0;
    if (d > 25) T.length = 0;   // carried somewhere else: an old trail leads nowhere
    if (!l || d > 25 || d > 1) { T.push([o.x, o.z]); if (T.length > 48) T.shift(); }
  },
  // the point of the trail `back` cells behind the body, measured along the trail
  behind(o, T, back, out) {
    let x = o.x, z = o.z, left = back;
    for (let i = T.length - 1; i >= 0; i--) { const q = T[i], d = Math.hypot(q[0] - x, q[1] - z); if (d >= left && d > 1e-6) { const f = left / d; out[0] = x + (q[0] - x) * f; out[1] = z + (q[1] - z) * f; return out; } left -= d; x = q[0]; z = q[1]; }
    out[0] = x - Math.sin(o.yaw || 0) * left; out[1] = z - Math.cos(o.yaw || 0) * left; return out;   // the trail is shorter: on behind the body
  },
  // is the straight leash caught on something solid between the hand and the collar (at the height of the pet's body)?
  snag(H, C, y) {
    const w = Walk.w, d = Math.hypot(C[0] - H[0], C[2] - H[2]), n = Math.ceil(d / .7), Y = Math.floor(y + 1.2);
    for (let i = 1; i < n; i++) { const t = i / n; if (w.solid(Math.floor(H[0] + (C[0] - H[0]) * t), Y, Math.floor(H[2] + (C[2] - H[2]) * t))) return true; }
    return false;
  },
  // ---- the green button ----
  find(p) {
    let best = null, bs = 1e9, look = false;
    for (const c of Fauna.list) {
      if (!this.pet(c) || c.in || c.lw || c.lh != null || c.frozen || c.aq || c.ufo || c.hd) continue;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d > LEASH.R || Math.abs(c.y - p.y) > 4) continue;
      const a = Math.abs(_wrap(Math.atan2(dx, dz) - p.yaw)), s = d * (1 + a);
      if (s < bs) { bs = s; best = c; look = a < .75 || d < 2.6; }
    }
    this.look = look; return best;
  },
  looking(c, p) { const dx = c.x - p.x, dz = c.z - p.z; return Math.hypot(dx, dz) < LEASH.L + 4 && Math.abs(_wrap(Math.atan2(dx, dz) - p.yaw)) < .75; },
  btn() { return this.lab === 'take' ? `<button class="btn go" data-act="leash">${tr('🦮 На поводок', '🦮 Leash')}</button>` : this.lab === 'free' ? `<button class="btn go" data-act="leash">${tr('🐾 Отпустить', '🐾 Let go')}</button>` : ''; },
  rnd(c, s) { return Sim.rnd(Fauna.w ? Fauna.w.seed | 0 : 1, c && c.nid || 'lsh', this._rn = (this._rn | 0) + 1, s | 0); },
  emo() { return this.lab === 'take' ? '🦮' : this.lab === 'free' ? '🐾' : ''; },
  toggle() { if (this.c) this.free(0); else { const n = this.near || this.find(Walk.p); if (n) this.take(n); } },
  take(c, quiet) {
    if (!c || c.lw || c.lh != null || Fauna.list.indexOf(c) < 0) return;
    if (this.c) this.free(0, true);
    c.lw = { m: 'heel', t: 1 + this.rnd(c, 0) * 2, sx: c.x, sz: c.z, at: 0, nod: 0, tg: null, bk: 0, pull: 0 };
    c.go = false; c.nv = null; c.wait = 0; c.run = 1; c.goHome = false; c.perch = false;
    this.c = c; this.stuck = 0; this.said = 0; this.want = 0; this.lab = 'free'; this.T.length = 0;
    if (!quiet) { Sfx.animal(c.it.id, c); toast(tr('🦮 {0} на поводке. Гуляем!', '🦮 {0} is on the leash. Walkies!', this.nm(c)), 2200); }
    Save.touch(); Walk.refreshActs();
  },
  // why: 0 — let go by the player, 1 — the player rode, flew or was carried away (the pet waits there), 2 — the pet is gone, 3 — the leash slipped
  free(why, quiet) {
    const c = this.c; if (!c) return; this.why = why; this.c = null; this.ah = null; this.lab = '';
    c.lw = null; c.nod = 0; c.go = false; c.nv = null; c.run = 1; c.wait = why === 1 ? 40 : 1 + this.rnd(c, 1) * 2;
    if (!quiet && why !== 2) toast(why === 1 ? tr('{0} подождёт тебя здесь', '{0} will wait for you here', this.nm(c)) : why === 3 ? tr('😮 Поводок выскользнул из рук', '😮 The leash slipped out of your hand') : tr('🐾 {0} — без поводка', '🐾 {0} is off the leash', this.nm(c)), 2000);
    Save.touch(); Walk.refreshActs();
  },
  // ---- every frame (Walk.update, after the animals have moved) ----
  tick(dt, p) {
    if (this.want && Lib.done) {   // after a reload: the pet that was on the leash, once the animals of the save are back
      const q = Fauna.list.find(k => k.nid === this.want && this.pet(k));
      if (q && !q.lw && q.lh == null) { this.want = 0; this.take(q, true); } else if ((this.wantT += dt) > 30) this.want = 0;
    }
    const c = this.c;
    if (c) {
      const gone = Fauna.list.indexOf(c) < 0, away = !!Walk.ride || !!p.fly || !!Plane.go || !!Ufo.me || !!Law.cuff;
      const H = this.hand(this.holder(c), this._h), C = this.collar(c, this.pet(c), this._c);
      if (gone) this.free(2); else if (away || Math.hypot(H[0] - C[0], H[2] - C[2]) > LEASH.L * 6) this.free(1);
    }
    if (this.c) {   // where the pet is for the eyes: the hand that holds it comes into the first person view when it is ahead (79_fp.js)
      const k = this.c, dx = k.x - p.x, dz = k.z - p.z, s = Math.sin(p.yaw), co = Math.cos(p.yaw), a = Math.atan2(-dx * co + dz * s, dx * s + dz * co);
      this.ah = Math.abs(a) < 1.25 ? [a, this.taut] : null;
      this.trail(p, this.T);
    }
    // the leashes of the other players: a holder who has gone quiet has let go
    const t = now(); for (const k of Fauna.list) if (k.lh != null && !(k.netT > t - 8000)) { k.lh = null; k.lw = null; k.nod = 0; }
    if ((this.nearT -= dt) <= 0) {
      this.nearT = .2; let lab = '';
      if (this.c) lab = this.looking(this.c, p) || !Sit.near && !Sit.on ? 'free' : '';
      else if (!Walk.ride && !p.fly && Build.mode === 'look' && Fauna.w && Fauna.w.inf) { const n = this.near = this.find(p); lab = n && (this.look || !Sit.near) ? 'take' : ''; }
      else this.near = null;
      if (lab !== this.lab) { this.lab = lab; Walk.refreshActs(); }
    }
  },
  // ---- the pet on the leash, instead of Fauna.step ----
  step(c, dt) {
    const K = this.pet(c), L = c.lw; if (!K) { c.lw = null; return; }
    const o = this.holder(c), H = o ? this.hand(o, this._h) : null, local = c === this.c;
    if (local && H) this.think(c, K, L, dt, Walk.p, H);
    // walking where it wants to go: round what is in the way (Nav.go)
    const x0 = c.x, z0 = c.z;
    if (c.go) {
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), k = Math.min(d - .3, c.sp * c.run * dt);
      if (d < .6) c.go = false;
      else if (k > 0) { const g = Nav.go(c, c.tx, c.tz, k, c.no); if (g > 0) { const fy = Nav.foot(c, c.x, c.z); if (fy !== null) Drop.feet(c, fy, dt); c.yaw = _turn(c.yaw, Math.atan2(c.nx, c.nz), dt * 9); } else if (g < 0) c.go = false; }
    } else if (H && L.m !== 'sniff' && L.m !== 'balk') { const a = Math.atan2(H[0] - c.x, H[2] - c.z); if (L.m === 'sit') c.yaw = _turn(c.yaw, a, dt * 2); }
    // the leash: past its length the excess is shared by the inverse masses (the rope may slant down to a pet below or up to one above)
    let taut = 0;
    if (H) {
      // caught on a wall or a fence between them: the rope goes round it (over it, as drawn), so the straight distance it allows is longer
      // while the pet finds its way round (think); caught for long, it slips out of the hand
      // (and for a moment after the line is clear again, while it rounds the corner; and while it walks a way round something it found)
      const C = this.collar(c, K, this._c), hit = this.snag(H, C, c.y); L.sn = hit ? (L.sn || 0) + dt : 0; L.sg = hit ? 0 : (L.sg == null ? 9 : L.sg + dt);
      if (local && L.sn > 9) return this.free(3);
      const wrap = L.sg < 2.5 || !!(c.go && c.nv && c.nv.p);
      const dx = C[0] - H[0], dz = C[2] - H[2], d = Math.hypot(dx, dz), dy = C[1] - H[1], Lr = Math.sqrt(Math.max(1, LEASH.L * LEASH.L - dy * dy)) * (wrap ? 2.5 : 1);
      if (d > Lr) {
        const ex = d - Lr, ux = dx / d, uz = dz / d, mA = L.m === 'tug' ? K.tug : L.m === 'balk' ? K.balk : K.m, wA = 1 / mA, wP = local && this.loose() ? 1 / LEASH.MP : 0;
        const got = this.drag(c, -ux * ex * wA / (wA + wP), -uz * ex * wA / (wA + wP));
        let rest = ex - got;
        if (wP && rest > 1e-3) { const p = Walk.p, x1 = p.x, z1 = p.z, n = Math.max(1, Math.ceil(rest / .4)); for (let i = 0; i < n; i++) Walk.moveStep(ux * rest / n, 0, uz * rest / n); rest -= Math.hypot(p.x - x1, p.z - z1); }
        taut = 1;
        if (got > .01 && L.m !== 'balk' && L.m !== 'sit') c.yaw = _turn(c.yaw, Math.atan2(-ux, -uz), dt * 6);   // pulled along: it turns and trots after the hand (a cat that digs in slides on its bottom)
        if (local) { if (rest > 1.5) { if ((this.stuck += dt) > 3) return this.free(3); } else this.stuck = Math.max(0, this.stuck - dt * 2); }
        else if (rest > LEASH.L * 2) { c.x = H[0] - ux * Lr * .9; c.z = H[2] - uz * Lr * .9; const fy = Ground.drop(c.x, c.z, c.y + 6, 14); if (fy != null) c.y = fy; }   // a copy that fell far behind its holder catches up at once
      } else taut = d / Lr;
    }
    if (local) this.taut += (taut - this.taut) * Math.min(1, dt * 8);
    const v = dt > 0 ? Math.hypot(c.x - x0, c.z - z0) / dt : 0, still = L.m === 'balk' || L.m === 'sit' || L.m === 'sniff' && L.at;
    c.gait += ((still ? 0 : clamp(v / 9, 0, 1.3)) - c.gait) * Math.min(1, dt * 9);
    c.nod = (c.nod || 0) + (L.nod - (c.nod || 0)) * Math.min(1, dt * 6);
    c.hop = 0;
  },
  // the player gives way to the leash: not seated, not riding, not held by the police
  loose() { return !Sit.on && !Walk.ride && !Plane.go && !Law.frozen(); },
  // the pet is pulled (dx, dz): over the ground it can stand on; returns how far it went
  drag(c, dx, dz) {
    const l = Math.hypot(dx, dz); if (l < 1e-5) return 0;
    const n = Math.max(1, Math.ceil(l / .5)); let got = 0;
    for (let i = 0; i < n; i++) { const nx = c.x + dx / n, nz = c.z + dz / n, fy = Nav.foot(c, nx, nz); if (fy === null) break; c.x = nx; c.z = nz; c.y = fy > c.y ? Math.min(fy, c.y + 1.2) : fy; got += l / n; }
    if (got > 0) c.nv = null;
    return got;
  },
  set(L, m, t) { L.m = m; L.t = t; L.at = 0; L.tg = null; L.bk = 0; L.pull = 0; },
  // something near that this pet wants: another animal, a dog of the neighbours
  prey(c, K) {
    let best = null, bd = 22;
    for (const k of Fauna.list) { const w = K.prey[k.it.id]; if (!w || k === c || k.in || k.aq) continue; const d = Math.hypot(k.x - c.x, k.z - c.z) / w; if (d < bd) { bd = d; best = k; } }
    if (K.dog) for (const k of Life.dogs.concat(Folk.dogs)) { if (k.hide || k.on === 0) continue; const d = Math.hypot(k.x - c.x, k.z - c.z); if (d < bd) { bd = d; best = k; } }
    return best;
  },
  // ---- the mind of the pet on the walk (only on the holder's device) ----
  think(c, K, L, dt, p, H) {
    const pv = this.pv = (this.pv || 0) + ((dt > 0 ? Math.hypot(p.x - (this.px || p.x), p.z - (this.pz || p.z)) / dt : 0) - (this.pv || 0)) * Math.min(1, dt * 4); this.px = p.x; this.pz = p.z;
    const moving = pv > 3, hy = moving && this.T.length > 1 ? Math.atan2(p.x - this.T[Math.max(0, this.T.length - 3)][0], p.z - this.T[Math.max(0, this.T.length - 3)][1]) : (Walk.me ? Walk.me.yaw : p.yaw);
    L.t -= dt;
    if (L.t <= 0 || L.m === 'tug' && (!L.tg || L.tg.in || L.tg.hide || Math.hypot(L.tg.x - c.x, L.tg.z - c.z) < 3.5)) this.choose(c, K, L, moving, hy, H);
    // a cat dragged along for a while digs in
    if (!K.dog && L.m !== 'balk' && this.taut > .9 && (L.pull += dt) > 1.4) { L.pull = 0; if (this.rnd(c, 2) < .55) this.set(L, 'balk', 2 + this.rnd(c, 3) * 3); }
    const q = this._q, snag = L.sg < 2.5;
    L.nod = 0; c.run = 1;
    switch (L.m) {
      case 'heel': {   // beside the player, a little ahead (a dog) or behind (a cat); where that spot is not free, or the leash is caught, along the player's trail
        const s = Math.sin(hy), co = Math.cos(hy), f = moving ? (K.dog ? 2.5 : -1.5) : 0, x = p.x + s * f + co * 2.2, z = p.z + co * f - s * 2.2;
        if (!snag && Nav.free(x, z, c.y, c.no)) { q[0] = x; q[1] = z; } else this.behind(p, this.T, Math.min(LEASH.L * .6, Math.hypot(c.x - p.x, c.z - p.z)), q);
        this.goTo(c, q[0], q[1], moving ? clamp(Math.hypot(q[0] - c.x, q[1] - c.z) / 2.5, .8, K.run) : 1);
        if (!moving && Math.hypot(q[0] - c.x, q[1] - c.z) < 1.5) c.go = false;
        break;
      }
      case 'sniff': {   // goes to a spot and puts its nose down to it
        if (!L.at) { this.goTo(c, L.sx, L.sz, 1.3); if (Math.hypot(L.sx - c.x, L.sz - c.z) < 1.2 || !c.go) { L.at = 1; L.t = 1.5 + this.rnd(c, 4) * 2.5; } }
        else { c.go = false; L.nod = -.42; }
        break;
      }
      case 'tug': {   // after something: as fast as it can, the leash taut
        const g = L.tg; this.goTo(c, g.x, g.z, K.run); L.bk -= dt;
        if (L.bk <= 0 && K.dog) { L.bk = .7 + this.rnd(c, 5) * .8; Sfx.animal(c.it.id, c); }
        break;
      }
      case 'roam': this.goTo(c, L.sx, L.sz, 1.1); if (!c.go) this.set(L, 'idle', 1 + this.rnd(c, 6) * 2); break;   // a cat goes its own way
      case 'idle': if (!c.go && (L.at -= dt) <= 0) { L.at = 2 + this.rnd(c, 7) * 3; const a = this.rnd(c, 8) * TAU, r = this.rnd(c, 9) * LEASH.L * .6; if (this.spot(c, H[0] + Math.sin(a) * r, H[2] + Math.cos(a) * r, q)) this.goTo(c, q[0], q[1], .8); } break;
      case 'sit': case 'balk': c.go = false; L.nod = L.m === 'sit' ? .3 : .22; break;
    }
    if (snag && L.m !== 'balk') {
      const tr = this.T;
      if (tr.length > 0) {
        let bestIdx = 0, bestDist = 1e9;
        for (let i = 0; i < tr.length; i++) {
          const d = Math.hypot(tr[i][0] - c.x, tr[i][1] - c.z);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        const nextIdx = Math.min(tr.length - 1, bestIdx + 2);
        this.goTo(c, tr[nextIdx][0], tr[nextIdx][1], K.run * 1.3);
      } else {
        this.goTo(c, p.x, p.z, 1.6);
      }
    }   // the leash is caught: round the wall to the player (Nav.go finds the way), whatever it had in mind
  },
  goTo(c, x, z, run) { if (Math.hypot(x - c.x, z - c.z) < .8) { c.go = false; return; } if (!c.go || Math.abs(c.tx - x) + Math.abs(c.tz - z) > .5) { c.tx = x; c.tz = z; c.ty = c.y; } c.go = true; c.run = run; c.stuck = 0; },
  // a free spot near (x, z) on the ground the pet stands on
  spot(c, x, z, out) { for (let i = 0; i < 4; i++) { const X = x + (i ? (this.rnd(c, 10) - .5) * 4 : 0), Z = z + (i ? (this.rnd(c, 11) - .5) * 4 : 0); if (Fauna.loaded(X, Z) && Nav.free(X, Z, c.y, c.no)) { out[0] = X; out[1] = Z; return true; } } return false; },
  choose(c, K, L, moving, hy, H) {
    const r = this.rnd(c, 12), g = this.rnd(c, 13) < (K.dog ? .45 : .3) ? this.prey(c, K) : null;
    if (g) {
      this.set(L, 'tug', 2 + this.rnd(c, 14) * 2.5); L.tg = g;
      if (K.dog && !(this.said & 1)) { this.said |= 1; toast(tr('{0} тянет поводок: там {1}!', '{0} pulls at the leash: {1} over there!', this.nm(c), g.it && g.it.meta.emoji || '🐕'), 1800); }
      return;
    }
    let m;
    if (K.dog) m = moving ? (r < .6 ? 'heel' : 'sniff') : (r < .4 ? 'sit' : r < .8 ? 'sniff' : 'idle');
    else m = moving ? (r < .45 ? 'heel' : r < .7 ? 'balk' : r < .85 ? 'roam' : 'sniff') : (r < .45 ? 'idle' : r < .75 ? 'balk' : 'sniff');
    this.set(L, m, m === 'heel' ? 3 + this.rnd(c, 15) * 4 : m === 'sit' ? 4 + this.rnd(c, 16) * 6 : m === 'balk' ? 2 + this.rnd(c, 17) * 3 : 4 + this.rnd(c, 18) * 3);
    if (m === 'sniff' || m === 'roam') {   // a spot ahead of the player (sniffing) or off to a side (a cat's own way), within the leash or just past it
      const a = hy + (this.rnd(c, 19) < .5 ? -1 : 1) * (m === 'roam' ? 1.2 + this.rnd(c, 20) * 1.4 : .3 + this.rnd(c, 21) * .9), r2 = LEASH.L * (m === 'roam' ? 1.1 : .6 + this.rnd(c, 22) * .7);
      if (this.spot(c, H[0] + Math.sin(a) * r2, H[2] + Math.cos(a) * r2, this._q)) { L.sx = this._q[0]; L.sz = this._q[1]; } else this.set(L, 'heel', 2);
    }
    if (m === 'balk') { Sfx.animal(c.it.id, c); if (!(this.said & 2)) { this.said |= 2; toast(tr('{0} упирается: дальше ни шагу!', '{0} digs in: not one step further!', this.nm(c)), 1800); } }
  },
  // ---- over the network (81_net.js): the holder's number and the pose travel in the flags of the animal's row ----
  // 1024 × (holder + 1), 64 — nose down, 128 — sitting or digging in
  netFl(c) { const L = c.lw; return L && c === this.c ? (Net.pid + 1) * 1024 | ((c.nod || 0) < -.2 ? 64 : 0) | (L.m === 'sit' || L.m === 'balk' ? 128 : 0) : 0; },
  netIn(c, h, fl) {
    if (h >= 0) { c.lh = h; const L = c.lw || (c.lw = { m: 'heel', t: 0, at: 0, nod: 0 }); L.m = fl & 128 ? 'sit' : fl & 16 ? 'tug' : 'heel'; L.at = fl & 64 ? 1 : 0; L.nod = fl & 64 ? -.42 : fl & 128 ? .25 : 0; }
    else if (c.lh != null) { c.lh = null; c.lw = null; c.nod = 0; }
  },
  // ---- the townsfolk's dogs (76_life.js, 77_folk.js): along the trail of the owner, a few steps behind; now and then a stop to sniff
  // until the leash pulls it on; when the owner stands, it sits beside them on the trail. The way it moves: d.tx/d.tz (the caller walks it)
  // or, with put, it is put there at most at sp cells a second (the townsfolk of 77_folk.js are placed, not stepped)
  follow(d, o, dt, moving, put) {
    const T = d.T || (d.T = []); this.trail(o, T);
    const q = this._q, H = this.hand(o, this._h);
    if (moving && (d.sn = (d.sn == null ? 3 + this.rnd(d, 23) * 6 : d.sn) - Math.max(0, dt)) < 0) {   // sniffing: stays until it is near the end of the leash
      const C = this.collar(d, null, this._c);
      if (d.sn > -2.5 && Math.hypot(C[0] - H[0], C[2] - H[2]) < LEASH.L * .85) { d.tilt = -.28; if (put) d.gait *= .8; q[0] = d.x; q[1] = d.z; d.tx = d.x; d.tz = d.z; return q; }
      d.sn = 3 + this.rnd(d, 24) * 7;
    }
    d.tilt = 0;
    this.behind(o, T, moving ? 3.4 : 2.2, q); d.tx = q[0]; d.tz = q[1];
    if (put) {
      const dx = q[0] - d.x, dz = q[1] - d.z, l = Math.hypot(dx, dz), sp = 13;
      if (dt < 0 || l > LEASH.L * 2) { d.x = q[0]; d.z = q[1]; } else if (l > .05) { const k = Math.min(l, sp * dt) / l; d.x += dx * k; d.z += dz * k; }
      if (l > .3 && dt >= 0) d.yaw = _turn(d.yaw, Math.atan2(dx, dz), Math.max(0, dt) * 9); else if (!moving) d.yaw = _turn(d.yaw, o.yaw, Math.max(0, dt) * 3);
      d.gait += ((l > .4 ? clamp(l / 3, .4, 1.2) : 0) - d.gait) * Math.min(1, dt < 0 ? 1 : dt * 9);
    }
    return q;
  },
  // ---- drawing: every leash in view, as ropes of voxels (Town.drawLines, once per eye; the ropes move once per frame) ----
  // the hand the player's leash is drawn from: the hand of the headset, the fist of the first person view, or the body's
  myHand(out) {
    const hd = Walk.lh ? 'right' : 'left', v = VR.two && VR.lp && VR.lp[hd], t = now();
    if (v && t - v[3] < 300) { out[0] = v[0]; out[1] = v[1]; out[2] = v[2]; return out; }
    if (!VR.two && Fp.lhT && t - Fp.lhT < 150 && !Walk.body && !(Walk.tpD > 0)) { const f = Fp.lh; out[0] = f[0]; out[1] = f[1]; out[2] = f[2]; return out; }
    return this.hand(this.holder(this.c), out);
  },
  frame(cam) {
    const e = Walk.cam ? Walk.cam.eye : cam.eye, t = now(), dt = clamp((t - (this.ft || t)) / 1000, 0, .05); this.ft = t; this.fr++;
    const vis = this.vis; vis.length = 0;
    const add = (key, A, B, col) => {
      if (Math.hypot(B[0] - e[0], B[2] - e[2]) > 110) return;
      let r = this.ropes.get(key); if (!r) this.ropes.set(key, r = { P: new Float32Array(LEASH.N * 3), Q: new Float32Array(LEASH.N * 3), n: 0 });
      this.sim(r, A, B, dt); r.f = this.fr; r.col = col; vis.push(r);
    };
    const A = this._a, B = this._c, col = c => { const s = c.inst && c.inst.slots, h = s && s[2] && s[2][0]; return typeof h === 'string' && h[0] === '#' ? h : '#c8302a'; };
    for (const c of Fauna.list) if (c.lw && !c.frozen) { const o = this.holder(c); if (!o) continue; if (c === this.c) this.myHand(A); else this.hand(o, A); add(c, A, this.collar(c, this.pet(c), B), this.pet(c).dog ? col(c) : '#3a7ad8'); }
    for (const d of Life.dogs.concat(Folk.dogs)) { const o = d.owner; if (!o || !d.leash || o.hide || d.hide || d.on === 0) continue; add(d, this.hand(o, A), this.collar(d, null, B), col(d)); }
    for (const [k, r] of this.ropes) if (this.fr - r.f > 90) this.ropes.delete(k);
    this.mesh(vis);
  },
  // a rope: Verlet points under gravity, segments that only pull (slack sags and lies on the ground), the ends held by the hand and the collar
  sim(r, A, B, dt) {
    const N = LEASH.N, P = r.P, Q = r.Q, seg = LEASH.L / (N - 1), w = Walk.w, g = GRAV * dt * dt, last = (N - 1) * 3;
    const far = !r.n || Math.hypot(P[0] - A[0], P[1] - A[1], P[2] - A[2]) > 15 || Math.hypot(P[last] - B[0], P[last + 1] - B[1], P[last + 2] - B[2]) > 15;
    if (far) { r.n = 1; for (let i = 0; i < N; i++) { const f = i / (N - 1); for (let k = 0; k < 3; k++) P[i * 3 + k] = Q[i * 3 + k] = A[k] + (B[k] - A[k]) * f; } }
    for (let i = 1; i < N - 1; i++) { const o = i * 3; for (let k = 0; k < 3; k++) { const v = (P[o + k] - Q[o + k]) * .96; Q[o + k] = P[o + k]; P[o + k] += v; } P[o + 1] -= g; }
    P[0] = A[0]; P[1] = A[1]; P[2] = A[2]; P[last] = B[0]; P[last + 1] = B[1]; P[last + 2] = B[2];
    for (let it = 0; it < 10; it++) for (let i = 0; i < N - 1; i++) {
      const a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz); if (d <= seg) continue;
      const e = (d - seg) / d, wa = i ? 1 : 0, wb = i + 1 < N - 1 ? 1 : 0, s = wa + wb; if (!s) continue;
      P[a] += dx * e * wa / s; P[a + 1] += dy * e * wa / s; P[a + 2] += dz * e * wa / s; P[b] -= dx * e * wb / s; P[b + 1] -= dy * e * wb / s; P[b + 2] -= dz * e * wb / s;
    }
    for (let i = 1; i < N - 1; i++) {   // on the ground: a point inside a solid cell rests on top of it and stops sliding
      const o = i * 3, X = Math.floor(P[o]), Y = Math.floor(P[o + 1]), Z = Math.floor(P[o + 2]);
      if (w && w.solid(X, Y, Z) && !w.solid(X, Y + 1, Z)) { P[o + 1] = Y + 1.05; Q[o] = P[o] - (P[o] - Q[o]) * .3; Q[o + 1] = P[o + 1]; Q[o + 2] = P[o + 2] - (P[o + 2] - Q[o + 2]) * .3; }
    }
    if (Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) >= LEASH.L * .985) for (let i = 1; i < N - 1; i++) { const f = i / (N - 1); for (let k = 0; k < 3; k++) P[i * 3 + k] = Q[i * 3 + k] = A[k] + (B[k] - A[k]) * f; }   // taut: a straight line
  },
  // the voxels of the ropes: cells of LEASH.T along each one, the faces grouped by which way they look (they are lit differently)
  mesh(vis) {
    const S = LEASH.T; let need = 0; for (const r of vis) need += 160; need *= 36 * 3;
    if (!this.buf || this.buf.length < need) this.buf = new Float32Array(Math.max(need, 4096));
    const out = this.buf; let n = 0;
    const face = (x0, y0, z0, x1, y1, z1, f) => {   // two triangles of one face of the box
      const q = f === 0 ? [x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1] : f === 1 ? [x0, y0, z0, x0, y0, z1, x1, y0, z1, x1, y0, z0] : f === 2 ? [x0, y0, z0, x0, y1, z0, x0, y1, z1, x0, y0, z1] : f === 3 ? [x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0] : f === 4 ? [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0] : [x0, y0, z1, x0, y1, z1, x1, y1, z1, x1, y0, z1];
      for (const k of [0, 1, 2, 0, 2, 3]) { out[n++] = q[k * 3]; out[n++] = q[k * 3 + 1]; out[n++] = q[k * 3 + 2]; }
    };
    for (const r of vis) {
      const P = r.P, cells = []; let lx = NaN, ly = NaN, lz = NaN;
      for (let i = 0; i < LEASH.N - 1; i++) {
        const a = i * 3, l = Math.hypot(P[a + 3] - P[a], P[a + 4] - P[a + 1], P[a + 5] - P[a + 2]), m = Math.max(1, Math.ceil(l / (S * .6)));
        for (let j = 0; j < m; j++) { const f = j / m, X = Math.floor((P[a] + (P[a + 3] - P[a]) * f) / S), Y = Math.floor((P[a + 1] + (P[a + 4] - P[a + 1]) * f) / S), Z = Math.floor((P[a + 2] + (P[a + 5] - P[a + 2]) * f) / S); if (X !== lx || Y !== ly || Z !== lz) { cells.push(X, Y, Z); lx = X; ly = Y; lz = Z; } }
        if (cells.length > 480) break;
      }
      r.o = n / 3; r.g = [];
      for (let f = 0; f < 6; f++) { const s = n; for (let i = 0; i < cells.length; i += 3) { const x = cells[i] * S, y = cells[i + 1] * S, z = cells[i + 2] * S; face(x, y, z, x + S, y + S, z + S, f); } r.g.push([s / 3, (n - s) / 3, f]); }
    }
    this.nv = n / 3;
  },
  draw(cam) {
    if (Anim.t !== this.at) { this.at = Anim.t; this.frame(cam); }   // the second eye of a headset draws the same ropes
    const vis = this.vis; if (!vis.length || !this.nv) return;
    if (!this.va) { this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
    gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    if (this.up !== this.fr) { this.up = this.fr; gl.bufferData(gl.ARRAY_BUFFER, this.buf.subarray(0, this.nv * 3), gl.DYNAMIC_DRAW); }
    const u = PFLAT.u, day = .3 + .7 * Render.day, LIT = [1, .55, .82, .82, .7, .7];   // top, bottom, the sides along x, along z
    gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3f(u.uOff, 0, 0, 0); gl.uniform3f(u.uSize, 1, 1, 1); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    for (const r of vis) { const c = hex2rgb(r.col); for (const q of r.g) { const k = LIT[q[2]] * day / 255; gl.uniform4f(u.uColor, c[0] * k, c[1] * k, c[2] * k, 1); gl.drawArrays(gl.TRIANGLES, q[0], q[1]); } }
    gl.enable(gl.CULL_FACE); gl.depthMask(false); gl.bindVertexArray(null); gl.useProgram(PM.p);
  },
};

// ---- between sessions (see Ent): the pet on the player's leash is the player's own story (own: a guest keeps theirs across a reload) ----
Ent.reg('leash', { v: 1, own: 1,
  save: () => { const c = Leash.c; return c && c.nid > 0 ? [{ id: c.nid }] : []; },
  load(rows) { Leash.reset(); const r = rows[0]; Leash.want = r && r.id > 0 ? r.id : 0; Leash.wantT = 0; },
});
