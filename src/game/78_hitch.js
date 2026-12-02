// ---------- the hitch: one vehicle takes another in tow ----------
// One mechanism for everything that is pulled behind something else: a car on the wheel-lift of a tow truck, a caravan or a boat
// trailer on the ball of a car, a car dragged on the cable of a winch. Two ways of being joined:
//  - on the hitch (join): the towed vehicle becomes a unit of the chain of the one in front (c.units, as the horse box behind a pickup),
//    so the shared physics sees the whole chain: its mass slows the pull (Vcls.get), its body hits walls and shoves cars (Drive.glide,
//    Drive.shove), and it swings on the hitch through the bends (Kin.tow: the pivot stays on the hitch, the trailing axle follows the
//    tractrix). u.hk says how it hangs: k 'lift' (one axle up on the cradle of a wheel-lift) or 'ball' (the tip of a drawbar on a tow
//    ball); ho — where the hitch is on the one in front (cells from its middle, + ahead), hb / ta — the pivot and the trailing axle of the
//    towed one along the line it is pulled on (cells from its middle), rv — it is pulled backwards (its rear end lifted), dy — how high
//    the lifted end is now (cells), dyT — how high it goes;
//  - on a cable (rope): the towed vehicle stays a vehicle of its own (mode 'tow') and is dragged by its hooked end towards the cradle as
//    the winch reels in, over the ground, out of a ditch or along the bottom out of the water (it climbs ledges of up to HITCH.climb cells,
//    the cable pulls it up). What it cannot get over holds the truck back: a stuck car on a taut cable is an anchor. While the cable is
//    taut and the truck pulls, the dragged mass is added to the truck's (c.hm). When the hooked end reaches the cradle it is lifted (join).
// The player at the wheel gets one button for it (🪝, key T, offer / act). Between sessions the links are fields of the rows of the 'cars'
// kind (74_town.js: tw — 1 + the row of the vehicle in front, tk — 1 lift, 2 ball, 3 cable, te — the end hooked, tl — the cable out).
// Over the network the towed vehicle travels as a unit of the vehicle of the player who tows it (81_net.js: rideNow, pose), and its own
// row says "a player has it" (fl 1) so that the copies of the others go away.
const HITCH = { reach: 60, wv: 5, lift: 2, climb: 4, top: 36, ball: 2.6, cap: 4.5 };   // cable (cells), winch speed (cells/s), how high the wheel-lift raises (cells), what a dragged car climbs (cells), top speed with something on the hitch, how near a drawbar must be to be hooked on (cells), what a wheel-lift lifts (t)
const HITCH_NO = { dragon: 1, plane: 1, train: 1, ferry: 1, boat: 1, rider: 1, wagon: 1, bike: 1, scoot: 1 };   // kinds that are never taken in tow (one too heavy for a wheel-lift is refused when hooked: act)
const Hitch = {
  ropes: [],
  reset() { this.ropes = []; this.of = null; this.ofT = 0; },
  // the end of a vehicle at the hitch, along the line it is pulled on: lift — its axle at that end (rv: the rear one), ball — the tip of its drawbar
  geo(b, k, rv) {
    const g = Kin.geo(b);
    if (k === 'ball') { const am = (g.af + g.ar) / 2; return { hb: b.len / 2, ta: am }; }
    return rv ? { hb: -g.ar, ta: -g.af } : { hb: g.af, ta: g.ar };
  },
  // where the hitch of the vehicle in front is: the cradle of a tow truck, else the ball under its rear bumper
  spot(a) { const t = a.veh.wl; return t ? t.lz : -a.len / 2 - .2; },
  // b goes on the hitch of a (b is a vehicle of the street, alone; at: already up, a reload)
  join(a, b, k, rv, at) {
    if (b.units.length > 1 || b === a || b.hk) return false;
    const i = Town.cars.indexOf(b); if (i >= 0) Town.cars.splice(i, 1);
    this.unrope(b, true);
    const g = this.geo(b, k, rv), ho = this.spot(a);
    b.hk = { k, ho, hb: g.hb, ta: g.ta, rv: !!rv, dy: at && k === 'lift' ? HITCH.lift : 0, dyT: k === 'lift' ? HITCH.lift : 0 };
    b.off = ho - g.hb; b.car = a; b.v = 0; b.mode = 'hitch'; a.units.push(b); a.vc = null; this.ends(a);
    // it keeps the heading it stands at (its trailing axle stays where it is, Kin.tow swings it in behind as the car moves off)
    const sg = rv ? -1 : 1; b.ka = at ? null : [b.x + sg * Math.sin(b.yaw) * g.ta, b.z + sg * Math.cos(b.yaw) * g.ta];
    if (a.veh.wl) a.inst.cab = 0;
    Kin.tow(a, at ? 0 : 1e-6); if (!at) Save.touch(); return true;
  },
  // and off again: it stands where it is (a car of the street is parked there, one of the player's own becomes furniture where it can)
  part(a, b) {
    const i = a.units.indexOf(b); if (i < 1 || !b.hk) return false;
    a.units.splice(i, 1); a.vc = null; this.ends(a); if (a.inst) a.inst.lift = 0;
    b.hk = null; b.off = 0; b.car = b; b.units = [b]; b.ka = null; b.kt = null; b.tilt = 0; b.v = 0; b.dist = b.dist || 0;
    const y = Ground.at(b.x, b.z, b.y + 2); if (y != null) b.y = y;
    b.mode = b.occ[0] && b.occ[0] !== 'you' ? 'back' : 'park'; b.stuck = 0; b.rev = 0; b.lost = 0; b.empty = !b.occ[0];
    Town.cars.push(b); Town.place(b, 0); Net.touch(b);
    if (b.own && !b.occ.includes('you')) Drive.park(b);   // an own trailer (or a car let down off the lift) left behind is furniture again, unless the player sits in it
    Save.touch(); return true;
  },
  ends(a) { a.head = 0; a.tail = 0; for (const u of a.units) { a.head = Math.max(a.head, u.off + u.len / 2 - a.len / 2); a.tail = Math.max(a.tail, -u.off + u.len / 2 - a.len / 2); } },
  // ---- the winch cable ----
  // the world points of a tow truck: the pulley at the tip of the boom (where the cable comes from) and the cradle of the wheel-lift
  tip(a) { const t = a.veh.wl, s = Math.sin(a.yaw), c = Math.cos(a.yaw); return [a.x + s * t.bz, a.y + t.by, a.z + c * t.bz]; },
  cradle(a) { const t = a.veh.wl, s = Math.sin(a.yaw), c = Math.cos(a.yaw); return [a.x + s * t.lz, a.z + c * t.lz]; },
  // the end of b the cable is hooked to (end: 1 its front, −1 its rear), a little inside the bumper
  hook(b, end) { const o = end * (b.len / 2 - .4); return [b.x + Math.sin(b.yaw) * o, b.z + Math.cos(b.yaw) * o]; },
  rope(a, b, end) {
    if (this.ropes.some(r => r.a === a || r.b === b)) return null;
    const C = this.cradle(a), H = this.hook(b, end), r = { a, b, end, len: Math.hypot(H[0] - C[0], H[1] - C[1]), reel: 1, t: 0 };
    this.ropes.push(r); b.mode = 'tow'; b.v = 0; a.inst.cab = 1; Net.touch(b); Save.touch(); return r;
  },
  unrope(b, quiet) {
    const r = this.ropes.find(q => q.b === b || q.a === b); if (!r) return;
    this.ropes.splice(this.ropes.indexOf(r), 1); r.a.hm = 0; r.a.vc = null; if (r.a.inst) r.a.inst.cab = 0;
    if (!quiet && r.b.mode === 'tow') { r.b.mode = 'park'; r.b.v = 0; Net.touch(r.b); }
  },
  held(c) { return this.ropes.some(r => r.b === c); },
  // can the body of b stand at this pose, dragged: the ground under it at most HITCH.climb above where it is (water does not stop it, it
  // goes along the bottom), and nothing solid inside the body above that ground. Returns the new height and the tilt, or null.
  fits(b, x, z, yaw) {
    const w = Walk.w, s = Math.sin(yaw), cs = Math.cos(yaw), hl = b.len / 2 - .3, hw = Math.max(.2, b.wid / 2 - .3), na = Math.max(1, Math.ceil(hl)), top = clamp(Math.ceil(b.ht), 4, 8);
    let gf = null, gr = null;
    for (let i = -na; i <= na; i++) for (const j of [-1, 0, 1]) {
      if (j === 0 && i % 2) continue;
      const a = hl * i / na, px = x + s * a + cs * hw * j, pz = z + cs * a - s * hw * j, g = Ground.drop(px, pz, b.y + HITCH.climb + 1, 72);
      if (g == null || g > b.y + HITCH.climb) return null;
      const X = Math.floor(px), Z = Math.floor(pz); for (let k = 1; k < top; k++) if (w.solid(X, g + k, Z) && !CRASH_DUST[w.pm[w.get(X, g + k, Z)]]) return null;
      if (i === na) gf = Math.max(gf == null ? -1e9 : gf, g); if (i === -na) gr = Math.max(gr == null ? -1e9 : gr, g);
    }
    return [(gf + gr) / 2, Math.atan2(gr - gf, hl * 2), gf, gr];
  },
  // b stands level with the truck: the ground under both its ends within a step of the ground under the truck
  level(a, b) { const q = this.fits(b, b.x, b.z, b.yaw); return !!q && Math.abs(q[2] - a.y) < 1.2 && Math.abs(q[3] - a.y) < 1.2; },
  // every frame: the winches reel in and the cables drag what hangs on them
  tick(dt) {
    for (const r of this.ropes.slice()) {
      const { a, b } = r;
      if (Town.cars.indexOf(a) < 0 && !(Walk.ride && Walk.ride.car === a) || Town.cars.indexOf(b) < 0 || b.mode !== 'tow') { this.unrope(b); continue; }
      const C = this.cradle(a), mb = VCLS[Vcls.name(b)].m, cap = (a.veh.wl ? a.veh.wl.cap : HITCH.cap);
      const l0 = r.len; if (r.reel) r.len = Math.max(0, r.len - HITCH.wv * clamp(cap / mb, .3, 1) * dt);
      let H = this.hook(b, r.end), dx = C[0] - H[0], dz = C[1] - H[1], d = Math.hypot(dx, dz);
      a.hm = d > r.len - .05 && Math.abs(a.v) > .2 ? mb : 0;
      if (d > r.len + .01) {
        // the hooked end goes towards the cradle by what the cable is short of, the other end trails (the same tractrix as a trailer)
        const e = Math.min(d - r.len, 8 * dt + .02), hx = H[0] + dx / d * e, hz = H[1] + dz / d * e, o = b.len / 2 - .4, T = this.hook(b, -r.end);
        const ax = Math.atan2(hx - T[0], hz - T[1]), yaw = r.end > 0 ? ax : ax + Math.PI, x = hx - Math.sin(ax) * o, z = hz - Math.cos(ax) * o, q = this.fits(b, x, z, yaw);
        if (q) {
          b.dist = (b.dist || 0) + e * (r.end > 0 ? 1 : -1); b.x = x; b.z = z; b.yaw = yaw; b.y += (q[0] - b.y) * Math.min(1, dt * 8); b.tilt = (b.tilt || 0) + (q[1] - (b.tilt || 0)) * Math.min(1, dt * 6); b.vy = 0;
          if ((r.t -= dt) <= 0) { r.t = .6; Sfx.play('step', b); }
          H = this.hook(b, r.end); dx = C[0] - H[0]; dz = C[1] - H[1]; d = Math.hypot(dx, dz);
        } else { r.stuck = (r.stuck || 0) + dt; r.len = l0; }   // it does not budge: the winch stalls (and never pays the cable out)
        // still too far (the truck drove off faster than it follows): the cable holds the truck back
        if (d > r.len + .05) { const k = (d - r.len) / d; a.x -= dx * k; a.z -= dz * k; if ((a.v || 0) * ((-dx) * Math.sin(a.yaw) + (-dz) * Math.cos(a.yaw)) < 0) a.v *= Math.max(0, 1 - dt * 12); Town.place(a, 0); }
        Town.place(b, dt);
      }
      const lv = r.reel && d < 1.2 && this.level(a, b);
      if (lv) {   // at the cradle, both axles up out of the ditch: up it goes
        this.unrope(b, true); this.join(a, b, 'lift', r.end < 0);
        if (Walk.ride && Walk.ride.car === a) { Sfx.play('ok'); toast(tr('🪝 Машина на подъёмнике. Можно ехать', '🪝 The car is on the wheel-lift. Off you go'), 2400); Walk.refreshActs(); }
      } else if (r.reel && d < 1.2 && !lv && !r.hint) {   // up to the truck but still down in a ditch or a pond: the truck has to pull it out onto the level
        r.hint = 1; if (Walk.ride && Walk.ride.car === a) toast(tr('🪝 Трос выбран. Отъезжайте вперёд потихоньку, чтобы вытянуть машину', '🪝 The cable is in. Drive forward slowly to pull the car out'), 3200);
      }
    }
    // the wheel-lifts go up and down as their cars are lifted or set down (the part of the model swings, 71_cars.mjs TOW)
    const v = Walk.ride && Walk.ride.car; if (v && v.veh && v.veh.wl) { let k = 0; for (const u of v.units) if (u.hk && u.hk.k === 'lift') k = u.hk.dy / HITCH.lift; v.inst.lift = k; }
    for (const c of Town.cars) if (c.veh.wl && c.units.length > 1) { let k = 0; for (const u of c.units) if (u.hk && u.hk.k === 'lift') k = u.hk.dy / HITCH.lift; c.inst.lift = k; }
    this.ui(dt);
  },
  // ---- the player at the wheel ----
  // what the 🪝 button would do now: { k: 'drop', b } set down / unhook what is on the hitch, { k: 'free', b } let go of the cable,
  // { k: 'hook', b } (a tow truck) put the cable on the nearest vehicle behind it, { k: 'ball', b } hook a trailer whose drawbar is at the
  // ball; b may be a piece of furniture (a car of the catalog standing in the garden: { i })
  offer() {
    const u = Walk.ride, a = u && u.car; if (!a || u !== a || Walk.seat !== 0 || a.net != null || Math.abs(a.v || 0) > 1.2 || !a.units) return null;
    const on = a.units.find(q => q.hk); if (on) return { k: 'drop', b: on };
    const r = this.ropes.find(q => q.a === a); if (r) return { k: 'free', b: r.b };
    if (a.veh.wl) {
      const C = this.cradle(a), fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); let best = null, bd = HITCH.reach;
      const look = (b, i) => {
        if (!b.veh || !b.veh.wr || HITCH_NO[b.kind || b.id] || b.mode === 'you' || b.mode === 'cop' || b.mode === 'taxi' || b.mode === 'call' || b.mode === 'fix' || b.mode === 'tow') return;
        for (const e of [1, -1]) {
          const H = this.hook(b, e), d = Math.hypot(H[0] - C[0], H[1] - C[1]);
          if (d < bd && (H[0] - C[0]) * fx + (H[1] - C[1]) * fz < 2 && Math.abs(b.y - a.y) < HITCH.reach * .6) { bd = d; best = { k: 'hook', b, e, i }; }
        }
      };
      for (const b of Town.cars) if (b !== a && b.units.length === 1 && Math.abs(b.v || 0) < .5) look(b);
      for (const i of Walk.w.insts) if (i && TOWN_VEH[i.id] && DRIVE_TOP[i.id] && !HITCH_NO[i.id] && i.id !== 'car_tow' && Math.hypot(i.x + i.d[0] / 2 - a.x, i.z + i.d[2] / 2 - a.z) < HITCH.reach + 12) {
        const d = i.d, yaw = -(i.r * 2 + (i.h ? 1 : 0)) * Math.PI / 4, it = Lib.get(i.id); if (!it) continue;
        look({ veh: TOWN_VEH[i.id], id: i.id, x: i.x + d[0] / 2, y: i.y, z: i.z + d[2] / 2, yaw, len: it.model.size[2] / 4 }, i);
      }
      return best;
    }
    // a trailer standing behind: its drawbar within reach of the ball
    const P = [a.x + Math.sin(a.yaw) * this.spot(a), a.z + Math.cos(a.yaw) * this.spot(a)], gy = Ground.at(P[0], P[1], a.y + 2), py = gy == null ? a.y : gy;   // the ground under the ball: on a slope the car's middle stands higher or lower than the coupling it meets
    for (const b of Town.cars) if (b !== a && b.veh.tr && b.units.length === 1 && !b.occ[0]) {
      const H = this.hook(b, 1); if (Math.hypot(H[0] - P[0], H[1] - P[1]) < HITCH.ball && Math.min(Math.abs(b.y - py), Math.abs(b.y - a.y)) < 3) return { k: 'ball', b };
    }
    // or one standing as furniture (a caravan in the garden, one left by a lake)
    for (const i of Walk.w.insts) if (i && TOWN_VEH[i.id] && TOWN_VEH[i.id].tr && Math.min(Math.abs(i.y - py), Math.abs(i.y - a.y)) < 3 && Math.hypot(i.x + i.d[0] / 2 - P[0], i.z + i.d[2] / 2 - P[1]) < 40) {
      const it = i.it, b = { veh: TOWN_VEH[i.id], id: i.id, x: i.x + i.d[0] / 2, y: i.y, z: i.z + i.d[2] / 2, yaw: Camp.yaw(i), len: it.model.size[2] / 4 }, H = this.hook(b, 1);
      if (Math.hypot(H[0] - P[0], H[1] - P[1]) < HITCH.ball) return { k: 'ball', b, i };
    }
    return null;
  },
  label(o) {
    return o.k === 'drop' ? (o.b.hk.k === 'lift' ? tr('🪝 Опустить машину', '🪝 Set the car down') : tr('🔗 Отцепить прицеп', '🔗 Unhitch the trailer'))
      : o.k === 'free' ? tr('🪝 Отпустить трос', '🪝 Let go of the cable') : o.k === 'hook' ? tr('🪝 Зацепить тросом', '🪝 Hook the cable on') : tr('🔗 Прицепить', '🔗 Hitch up');
  },
  // the button press (or the key T)
  act() {
    const o = this.offer(), a = Walk.ride && Walk.ride.car; if (!o) { Sfx.play('err'); return; }
    if (o.k === 'drop') { const ball = o.b.hk.k === 'ball'; this.part(a, o.b); Sfx.play('door', a); toast(ball ? tr('🔗 Прицеп отцеплен', '🔗 The trailer is off') : tr('🪝 Машина стоит на земле', '🪝 The car stands on the ground'), 1800); }
    else if (o.k === 'free') { this.unrope(o.b); toast(tr('🪝 Трос отцеплен', '🪝 The cable is off'), 1600); }
    else if (o.k === 'hook') {
      let b = o.b; if (o.i) { b = Drive.adopt(o.i); if (!b) return; }
      const mb = VCLS[Vcls.name(b)].m, cap = a.veh.wl.cap; if (mb > cap) { Sfx.play('err'); toast(tr('🪝 Слишком тяжёлая: подъёмник берёт до {0} т', '🪝 Too heavy: the wheel-lift takes up to {0} t', cap), 2400); return; }
      if (!this.rope(a, b, o.e)) return;
      Sfx.play('swish', a); toast(tr('🪝 Трос зацеплен, лебёдка тянет', '🪝 The cable is on, the winch pulls'), 2000);
    } else if (o.k === 'ball') {
      let b = o.b; if (o.i) { if (Camp.is(o.i) && o.i.on) Camp.pack(o.i); b = Drive.adopt(o.i); if (!b) return; }   // a camp is packed up first
      if (this.join(a, b, 'ball', false)) { Sfx.play('door', a); toast(tr('🔗 Прицеп на крюке. Поехали', '🔗 The trailer is on the ball. Off we go'), 2000); } }
    Walk.refreshActs();
  },
  // the button appears and goes as the offer changes (looked at a few times a second)
  ui(dt) {
    if ((this.ofT -= dt) > 0) return; this.ofT = .25;
    const o = this.offer(), k = o ? o.k + (o.b && (o.b.seed || o.b.id)) : ''; if (k !== (this.of || '')) { this.of = k; this.lab = o ? this.label(o) : ''; Walk.refreshActs(); }
  },
  btn() { return this.of ? `<button class="btn big low" data-act="hitch" data-k="T" title="${esc(loc(this.lab))}">${this.lab && loc(this.lab).split(' ')[0] || '🪝'}</button>` : ''; },
  // the cables, as lines from the pulley to the hooked end (74_town.js drawLines)
  lines(f) { for (const r of this.ropes) { const P = this.tip(r.a), H = this.hook(r.b, r.end); f(P[0], P[1], P[2], H[0], r.b.y + 1.4, H[1]); } },
  // ---- between sessions: the rows of the 'cars' kind (74_town.js) ----
  // a vehicle on a hitch, as a row after the one of the vehicle in front (ti: 1 + its row)
  row(u, ti) { return { seed: u.seed >>> 0, kind: u.kind || u.id, x: u.x, y: u.y, z: u.z, yaw: _ang(u.yaw), v: 0, mode: 3, you: 0, rs: 0, rt: 0, own: u.own ? 1 : 0, vo: u.own ? u.own.vo : 0, sl: u.own ? JSON.stringify(u.inst.slots) : '', tw: ti, tk: u.hk.k === 'lift' ? 1 : 2, te: u.hk.rv ? -1 : 1, on: u.inst && u.inst.on ? 1 : 0 }; },   // on: a boat trailer without its boat (79_slip.js)
  // the cables, as fields of the row of the dragged vehicle
  mark(out, idx) { for (const r of this.ropes) { const ia = idx.get(r.a), ib = idx.get(r.b); if (ia && ib) Object.assign(out[ib - 1], { tw: ia, tk: 3, te: r.end, tl: r.len }); } },
  // after the rows are back: the links again
  relink(rows, made) {
    rows.forEach((r, i) => {
      const b = made[i], a = r.tw ? made[r.tw - 1] : null; if (!b || !r.tw) return;
      if (!a) { if (b.mode === 'tow') b.mode = 'park'; return; }
      if (r.tk === 3) { const q = this.rope(a, b, r.te || 1); if (q && r.tl != null) q.len = r.tl; }
      else this.join(a, b, r.tk === 2 ? 'ball' : 'lift', r.te < 0, true);
    });
  },
};
