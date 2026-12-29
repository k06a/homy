// ---------- boarding UI, view sway, traffic recovery pilot and tamed dragon flight (extends Drive, 78_drive.js) ----------
// CONTRACT. Handles player boarding/disembarking UI & camera alignment, displaced-driver recovery steering (Drive.pilot / pilotRoute),
// and shared winged-mount flight (Drive.fly, Drive.petAI, Drive.dragonTick) using Veh archetypes with zero vehicle namechecks.
const DRIVE_JOIN = {
  bicycle: () => tr('🚲 Прокатиться', '🚲 Ride'),
  horse: () => tr('🐎 В седло', '🐎 Mount'),
  unicorn: () => tr('🦄 В седло', '🦄 Mount'),
  camel: () => tr('🐪 В седло', '🐪 Mount'),
  dragon: () => tr('🐉 Верхом', '🐉 Mount'),
  plane: () => tr('✈️ За штурвал', '✈️ Take the controls'),
  rowboat: n => n ? tr('🚣 Сесть в лодку', '🚣 Get in the boat') : tr('🚣 На вёсла', '🚣 Take the oars'),
  kayak: () => tr('🛶 Сесть в каяк', '🛶 Get in the kayak'),
  lift_cab: () => tr('🛗 Войти в лифт', '🛗 Step into the lift'),
  skateboard: () => tr('🛹 Встать на скейт', '🛹 Get on the skateboard'),
  longboard: () => tr('🛹 Встать на лонгборд', '🛹 Get on the longboard'),
  roller_skates: () => tr('🛼 Надеть ролики', '🛼 Put on the roller skates'),
};

const DRIVE_GLIDE_SAY = {
  ski_pair: () => tr('🎿 На снегу лыжи скользят сами, склон разгоняет. Тяни джойстик, куда ехать: резкая дуга гасит скорость, на ходу назад — плуг. ⤴️ прыжок', '🎿 On snow the skis glide by themselves and the slope speeds you up. Pull the joystick where to go: a sharp turn sheds speed, pulled back while moving it is the snowplough. ⤴️ jumps'),
  snowboard: () => tr('🏂 На снегу доска скользит сама, склон разгоняет. Тяни джойстик, куда ехать: дуга на канте, резкая гасит скорость, на ходу назад — тормоз. ⤴️ прыжок', '🏂 On snow the board glides by itself and the slope speeds you up. Pull the joystick where to go: carve on the edge, a sharp turn sheds speed, pulled back while moving it brakes. ⤴️ jumps'),
  longboard: () => tr('🛹 Держи джойстик вперёд: нога толкает раз за разом, отпусти и катись. В гору толчков не хватит. На ходу назад — тормоз', '🛹 Hold the joystick forward: the leg pushes again and again; let go and coast. Pushes will not take you up a steep hill. Pulled back while rolling, it brakes'),
  skateboard: () => tr('🛹 Тяни джойстик, куда ехать, на ходу назад — тормоз. ⤴️ олли: прыгни на перила или край бордюра, и скейт поедет по нему', '🛹 Pull the joystick where to ride; pulled back while rolling, it brakes. ⤴️ is an ollie: jump onto a rail or a ledge and the board grinds along it'),
};

Object.assign(Drive, {
  find(p) {
    let best = null, bd = 4;
    for (const c of Town.cars) {
      if (c.mode === 'cop' || !c.units.some(u => Math.abs(u.x - p.x) < u.len / 2 + 20 && Math.abs(u.z - p.z) < u.len / 2 + 20)) continue;
      if (c.mode === 'taxi') {
        const u = c.units[0]; if (c !== Taxi.car || Taxi.st !== 2 || Math.abs(p.y - u.y) > 7) continue;
        const [pa, pb] = this.local(u, p.x, p.z), d = Math.hypot(Math.max(0, Math.abs(pa) - u.len / 2), Math.max(0, Math.abs(pb) - u.wid / 2)) * .8, n = Taxi.seat(u, p);
        if (n >= 0 && d < 3) return { u, n }; continue;
      }
      for (const u of c.units) {
        const S = u.veh.seats; if (!S || Math.abs(p.y - u.y) > 7 || (u !== c && Veh.has(u, 'steed')) || this.sunk(u)) continue;
        const [pa, pb] = this.local(u, p.x, p.z), hw = (u.veh.hw || u.wid / 2) + .8;
        if (c.mode === 'lift') {
          if (!Lift.open(u)) continue;
          let fj = -1, fd = 1e9; for (let j = 0; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[1] - pb); if (d < fd) { fd = d; fj = j; } }
          const d = Math.hypot(pa, pb) * .3; if (fj >= 0 && d < bd) { bd = d; best = { u, n: fj }; } continue;
        }
        if (c.mode === 'coast') {
          if (!Coaster.open(c) || Math.abs(pa) > u.len / 2 + 2 || Math.abs(pb) > hw + 4) continue;
          let fj = -1, fd = 1e9; for (let j = 0; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } }
          const d = Math.max(0, Math.abs(pb) - hw) * .5 + fd * .1; if (fj >= 0 && d < bd) { bd = d; best = { u, n: fj }; } continue;
        }
        if (c.mode === 'rail') {
          if (!u.coach || !Train.open(c) || bd <= 1 || Math.abs(pa) > u.len / 2 + 1 || Math.abs(pb) > hw + 5) continue;
          let fj = -1, fd = 1e9; for (let j = 0; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } }
          if (fj >= 0) { bd = 1; best = { u, n: fj }; } continue;
        }
        if (Veh.plane(c)) {
          if (!PLANE_OF[u.id] || PLANE_OF[u.id].prop || c.mode === 'air' || c.air) continue;
          const d = Math.hypot(pa - (PLANE.door[0] + PLANE.door[1] - PLANE.D) / 8, pb + hw) * .6;
          if (d < bd) { bd = d; best = { u, n: 0 }; } continue;
        }
        if (Veh.bus(u) && bd > 1 && pa < u.len / 2 - 7 && pa > -u.len / 2 - 1 && Math.abs(pb) < hw + 5) {
          let fj = -1, fd = 1e9; for (let j = 1; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } }
          if (fj > 0) { bd = 1; best = { u, n: fj }; }
        }
        if (Veh.dragon(u)) { const d = Math.hypot(Math.max(0, Math.abs(pa) - u.len * .35), Math.max(0, Math.abs(pb) - hw)) + .5; if (d < bd) { bd = d; best = { u, n: 0 }; } continue; }
        for (let n = 0; n < S.length; n++) {
          const [a, b] = this.seatAB(u, n), both = !S[n][0] || (n === 0 && Veh.bus(u));
          for (const sb of both ? [hw, -hw] : [Math.sign(b) * hw]) { const d = Math.hypot(pa - a, pb - sb); if (d < bd) { bd = d; best = { u, n: this.solo(u) ? 0 : n }; } }
        }
      }
    }
    if (Net.role) for (const pl of Net.players.values()) {
      const U = pl.vn ? pl.vu : null; if (!U) continue;
      for (const u of U) {
        const S = u.veh.seats; if (!S || this.sunk(u) || Math.abs(p.y - u.y) > 7 || Math.abs(u.x - p.x) > 60 || Math.abs(u.z - p.z) > 60 || Veh.plane(u) && u.car.spd > 1) continue;
        const [pa, pb] = this.local(u, p.x, p.z), hw = (u.veh.hw || u.wid / 2) + .8;
        for (let n = 0; n < S.length; n++) {
          if (!Net.seatFree(pl, u.ui, n)) continue; const [a, b] = this.seatAB(u, n);
          for (const sb of !S[n][0] ? [hw, -hw] : [Math.sign(b) * hw]) { const d = Math.hypot(pa - a, pb - sb); if (d < bd) { bd = d; best = { u, n, pl }; } }
        }
      }
    }
    if (best) return best;
    for (const c of Fauna.list) {
      if (!Veh.dragon(c.it) || Math.abs(c.x - p.x) > 40 || Math.abs(c.z - p.z) > 40) continue;
      const dy = c.y - p.y, d = Math.hypot(Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - 8) * .5, dy > 0 ? dy * .2 : dy * .5) + .5;
      if (d < bd) { bd = d; best = { beast: c, n: 0 }; }
    }
    for (const b of Fauna.list) {
      if (!Veh.has(b.it.id, 'steed') || b.alt > 0 || b.hide || b.in || Math.abs(b.y - p.y) > 6) continue;
      const d = Math.max(0, Math.hypot(b.x - p.x, b.z - p.z) - 3) + .5;
      if (d < bd) { bd = d; best = { beast: b, n: 0 }; }
    }
    if (best) return best;
    for (const i of Walk.w.insts) {
      if (!i || !TOWN_VEH[i.id] || !DRIVE_TOP[i.id] || Veh.has(i.id, 'steed') || Veh.has(i.id, 'towed')) continue;
      const d = i.d, dx = i.x + d[0] / 2 - p.x, dz = i.z + d[2] / 2 - p.z; if (Math.abs(i.y - p.y) > 6) continue;
      const r = Math.hypot(dx, dz) - Math.min(d[0], d[2]) / 2;
      if (r < bd && Math.hypot(dx, dz) < Math.max(d[0], d[2]) / 2 + 3 && !this.wet(i.x + d[0] / 2, i.y + 3, i.z + d[2] / 2)) { bd = r; best = { inst: i, n: 0 }; }
    }
    // Also detect parked or Folk-owned bicycles/scooters in fields, parks & countryside (Mind.props / Ppl.show / Folk.list)
    const propLists = [
      typeof Mind !== 'undefined' && Mind.props || [],
      typeof Ppl !== 'undefined' && Ppl.show || [],
      typeof Folk !== 'undefined' && Folk.list ? Folk.list.map(c => c && c.bike).filter(Boolean) : [],
    ];
    for (const L of propLists) for (const b of L) {
      if (!b || b.on === 0 || b.fheld || !b.it) continue;
      const id = b.it.id;
      if (!TOWN_VEH[id] || !DRIVE_TOP[id] || Veh.has(id, 'steed') || Veh.has(id, 'towed')) continue;
      if (Math.abs(b.y - p.y) > 6) continue;
      const d = Math.max(0, Math.hypot(b.x - p.x, b.z - p.z) - 1.2);
      if (d < bd && !this.wet(b.x, b.y + 3, b.z)) { bd = d; best = { fprop: b, n: 0 }; }
    }
    return best;
  },
  // the catalog id of what Drive.find gave, whatever kind it is: a vehicle of the traffic or of a player { u }, an animal to ride { beast },
  // a model put down { inst }, a thing of a resident, such as the bicycle one rides { fprop }. The one reader of the kind of a find (board.test 7).
  what(n) { const o = n.u || n.inst || (n.beast || n.fprop || 0).it; return o ? o.id : ''; },
  btn() {
    if (Walk.ride && Law.held()) return '';
    if (Walk.ride) return `<button class="btn go" data-act="ride">${tr('🚪 Выйти', '🚪 Get out')}</button>`;
    const n = this.near; if (!n) return '';
    const id = this.what(n), e = TOWN_EMO[id] || '🚗';
    if (n.pl) return `<button class="btn go" data-act="ride">${n.n ? e + tr(' Сесть пассажиром', ' Ride as a passenger') : e + tr(' За руль', ' Drive')}</button>`;
    if (n.u && n.u.car.mode === 'taxi') return `<button class="btn go" data-act="ride">${tr('🚕 Сесть в такси', '🚕 Get in the taxi')}</button>`;
    const fn = DRIVE_JOIN[id], txt = fn ? fn(n.n) : n.n === 0 && (n.inst || n.fprop || n.u === n.u.car) ? e + tr(' За руль', ' Drive') : e + tr(' Сесть', ' Get in');
    return `<button class="btn go" data-act="ride">${txt}</button>`;
  },
  up(yaw) {
    const u = Walk.ride, V = this.V || (this.V = [0, 0]); V[0] = V[1] = 0; if (!u || !this.sit) return V;
    const c = u.car, t = (u.tilt || 0) * (1 - (c.lk || 0)), b = (u !== c && u.bank != null ? u.bank : c.bank) || 0;
    const sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), ts = Math.sin(t), bc = Math.cos(b), bs = Math.sin(b);
    const ux = sn * ts * bc - cs * bs, uz = cs * ts * bc + sn * bs, sy = Math.sin(yaw), cy = Math.cos(yaw);
    V[0] = (ux * sy + uz * cy) * this.sit; V[1] = (uz * sy - ux * cy) * this.sit; return V;
  },
  lean(yaw) { return -this.up(yaw)[0]; },
  roll(yaw) { return -this.up(yaw)[1] * .8; },
  end() {
    const T = this.tr; if (!T) return; this.tr = null; if (T.u.inst.dr) T.u.inst.dr.fill(0);
    if (T.k === 'in') { this.sit = 1; const p = Walk.p; p.yaw += T.dy * (1 - T.s); p.pitch += T.dp * (1 - T.s); } else this.leave(T.u, T.seat, T.at);
  },
  hold(u, p) {
    const [a, b] = this.seatAB(u, Walk.seat), q = this.body(u, a, b, (u.veh.hip + 18) / 4);
    p.x = q[0]; p.z = q[2]; p.y = q[1] - EYE;
    if (Veh.plane(u)) { const q2 = Plane.eye(u, Walk.seat); p.x = q2[0]; p.y = q2[1]; p.z = q2[2]; }
    p.vy = 0;
    if (u.veh.sway && u.bank) { const r = Math.sin(u.bank) * 18 / 4; p.x -= Math.cos(u.yaw) * r; p.z += Math.sin(u.yaw) * r; }
    p.ground = true; if (this.yaw0 != null) p.yaw += u.yaw - this.yaw0; this.yaw0 = u.yaw;
  },
  toggle() { if (this.tr || this.halt) return; if (Walk.ride) this.exit(); else { const n = this.find(Walk.p); if (n) this.enter(n); } },
  wheelFree() {
    const u = Walk.ride, c = u && u.car; if (!c || !Walk.seat || this.tr || this.halt || u !== c.units[0] || !c.veh.seats) return false;
    if (c.net != null) { const pl = Net.players.get(c.net); return !!pl && Net.seatFree(pl, 0, 0); }
    return !u.occ[0] && (c.mode === 'park' || c.mode === 'back') && (!Veh.has(c, 'apart') || this.hullBoat(c)) && !c.veh.pax;
  },
  wheel() {
    const u = Walk.ride, c = u && u.car, p = Walk.p; if (!this.wheelFree()) return;
    u.occ[Walk.seat] = null; u.occ[0] = 'you'; Walk.seat = 0; this.wf = 1;
    this.tr = { k: 'in', u, seat: 0, t: 0, T: .6, d: -1, at: [p.x, p.y, p.z], dy: 0, dp: 0, s: 0 }; this.sit = 0;
    if (c.net != null) Net.paxT = now();
    else {
      c.mode = 'you'; c.stuck = 0; c.rev = 0;
      toast(tr('🕹️ Тяни джойстик, куда ехать: чем дальше, тем быстрее. Назад на ходу — тормоз, с места — задний ход', '🕹️ Pull the joystick where to drive: the farther, the faster. Pulled back while rolling it brakes, from a standstill it reverses'), 3200);
    }
    this.label = ''; this.nearT = 0; Walk.refreshActs();
  },
  enter(n) {
    const p = Walk.p; let u = n.u, mine = 0;
    if (n.inst) { u = this.adopt(n.inst); if (!u) return; }
    else if (n.fprop) {
      const b = n.fprop;
      if (b.of && b.of.gu === b) { b.of.gu = null; if (b.of.inst) b.of.inst.legs = 0; }
      b.fheld = 1; b.on = 0;
      const sl = b.inst && b.inst.slots ? b.inst.slots.map(s => s.slice()) : null;
      u = this.own(b.it.id, sl, b.x, b.y, b.z, b.yaw || 0, 0);
      if (!u) return;
    }
    if (n.beast) { mine = Veh.dragon(n.beast.it) && !this.dr.tame; u = this.mount(n.beast); if (!u) return; mine = mine && !u.fa; }
    const c = u.car, seat = n.n;
    if (!this.cede(u, seat, 1)) return;
    if (n.pl) Net.paxT = now();
    c.empty = false; u.occ[seat] = 'you'; Walk.ride = u; Walk.seat = seat; this.yaw0 = u.yaw; this.in = [0, 0]; this.aim.on = this.aim.rev = 0; this.wild = 0; this.fast = 0; Walk.refreshActs();
    if (p.fly) { p.fly = false; Walk.syncButtons(); }
    const T = Veh.dragon(c) ? clamp(.6 + Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z) * .04, .6, 1.5) : u.veh.sway ? CAMEL_T : this.door(u, seat) < 0 ? .6 : .95;
    const kn = n.beast && n.beast.kn ? n.beast.kn * n.beast.kn * (3 - 2 * n.beast.kn) : 0;
    this.tr = { k: 'in', u, seat, t: 0, T, d: this.door(u, seat), at: [p.x, p.y, p.z], dy: _wrap(u.yaw - p.yaw), dp: Math.max(p.pitch, -.3) - p.pitch, s: 0, kn };
    this.sit = 0; Sfx.play('door', c); if (n.now) this.end();
    if (n.pl) toast((TOWN_EMO[u.id] || '🚗') + tr(' Едем вместе с игроком {0}', ' Riding along with {0}', Net.label(n.pl, 1)), 2600);
    else if (Veh.dragon(c)) {
      c.mode = 'you'; c.met = 1; Walk.refreshActs(); Sfx.animal('dragon', c);
      const msg = mine
        ? tr('🐉 Дракон теперь твой и будет прилетать в гости! Вперёд, и он летит туда, куда ты смотришь. 🔼 🔽 тоже меняют высоту', '🐉 The dragon is yours now and will come to visit! Push forward and it flies where you look. 🔼 🔽 change the height too')
        : tr('🐉 Вперёд, и дракон летит туда, куда ты смотришь. Джойстик в стороны поворачивает, 🔼 🔽 меняют высоту', '🐉 Push forward and the dragon flies where you look. The joystick sideways turns it, 🔼 🔽 change the height');
      toast(msg, mine ? 6000 : 4200);
    } else if (Veh.plane(c) && seat === 0 && c.mode !== 'air') {
      c.mode = 'you'; c.empty = false;
      toast(tr('✈️ Джойстик вперёд — полная тяга, назад — сбросить тягу и тормозить, в стороны — руль. На скорости 🔼 поднимает нос, а в небе самолёт летит туда, куда ты смотришь', '✈️ Joystick forward: full power, back: cut the power and brake, sideways: steer. Fast enough, 🔼 lifts the nose, and in the sky the plane flies where you look'), 6000);
    } else if (c.mode === 'lift') toast(Lift.hail(c), 3600);
    else if (c.mode === 'coast') toast(tr('🎢 Рама опустилась, держись крепче! Поезд сам поедет на подъём', '🎢 The lap bar is down, hold on tight! The train sets off up the lift by itself'), 3600);
    else if (seat === 0 && u === c && Veh.body(u) === 'hull' && Veh.has(u, 'solo') && u.veh.seats.length === 1) {
      c.mode = 'you';
      toast(tr('🛶 Тяни джойстик, куда грести. Река сама несёт каяк по течению: против течения грести тяжелее', '🛶 Pull the joystick where to paddle. A river carries the kayak downstream by itself: against the current paddling is harder'), 4200);
    } else if (seat === 0 && u === c && c.veh.glide) {
      c.mode = 'you'; c.air = false; c.gr = null; c.vy = 0; c.gy = null;
      const gfn = DRIVE_GLIDE_SAY[c.id];
      toast(gfn ? gfn() : tr('🛼 Тяни джойстик, куда катиться, на ходу назад — тормоз. ⤴️ прыжок: на перилах ролики скользят', '🛼 Pull the joystick where to skate; pulled back while rolling, it brakes. ⤴️ jumps: on a rail the skates grind'), 4200);
    } else if (seat === 0 && u === c && c.veh.sway) {
      c.mode = 'you'; c.stuck = 0; c.vy = 0;
      toast(tr('🐪 Верблюд опустился на колени, чтобы ты сел. Джойстик правит, ⤴️ прыжок через низкую стенку. Разгоняется не спеша и идёт иноходью, покачиваясь', '🐪 The camel knelt for you to get on. The joystick steers, ⤴️ hops a low wall. It is slow to get going and paces with a sway'), 4200);
    } else if (seat === 0 && u === c && this.steed(c)) {
      c.mode = 'you'; c.stuck = 0; c.vy = 0;
      toast(tr('🐎 Джойстик правит, ⤴️ прыжок. Конь перешагнёт уступ и пройдёт там, где нет дороги', '🐎 The joystick steers, ⤴️ jumps. The horse steps over ledges and goes where there is no road'), 3600);
    } else if (seat === 0 && u === c) {
      c.mode = 'you'; c.stuck = 0;
      toast(tr('🕹️ Тяни джойстик, куда ехать: чем дальше, тем быстрее. Назад на ходу — тормоз, с места — задний ход', '🕹️ Pull the joystick where to drive: the farther, the faster. Pulled back while rolling it brakes, from a standstill it reverses'), 3200);
    } else if (c.mode !== 'swat') toast((TOWN_EMO[u.id] || '🚗') + tr(' Едем пассажиром', ' Riding as a passenger'), 1800);
    this.label = ''; this.nearT = 0;
  },
  exit(force) {
    const u = Walk.ride; if (!u) return; const c = u.car, seat = Walk.seat;
    if (!force && Law.held() && !Law.let) return Law.deny();
    if (c.net != null && c.spd > 3) force = true;
    if (this.tr) { if (!force) return; this.end(); if (!Walk.ride) return; }
    if (!force && Veh.plane(c) && Plane.exit()) return;
    if (Veh.plane(c) && c.air) { this.halt = 0; this.in = [0, 0]; return this.leave(u, seat, null); }
    if (!force && c.mode === 'lift' && !Lift.open(Walk.ride)) { Sfx.play('err'); return toast(Lift.stay(c), 2400); }
    if (!force && c.mode === 'coast' && !Coaster.open(c)) { Sfx.play('err'); return toast(tr('🎢 Держись! Выйти можно на станции, когда поднимется рама', '🎢 Hold on! You can get off at the station once the lap bar goes up'), 2400); }
    if (!force && c.mode === 'rail' && !Train.open(c)) { Sfx.play('err'); return toast(tr('🚃 Двери откроются на станции', '🚃 The doors open at the next station'), 2200); }
    if (!force && (c.mode === 'you' || c.mode === 'taxi') && !Veh.dragon(c) && Math.abs(c.v) > 1.5) { this.halt = 1; return; }
    this.halt = 0;
    if (c.own && c.units.length < 2 && !force && !Net.heir(c) && !this.park(c, true)) { Sfx.play('err'); return toast(tr('🅿️ Здесь не припарковаться, отъезжай чуть дальше', '🅿️ No room to park here, move on a little'), 2200); }
    const [a, b] = this.seatAB(u, seat), hw = (u.veh.hw || u.wid / 2) + 1.2, s = Train.open(c) ? -Train.sd(u, Train.side(c, c.tr.r.st[c.tr.k])) : b < 0 ? -1 : 1; let done = false;
    if (c.mode === 'lift') done = Lift.out(c) || false;   // (a car in a shaft has one way out: its door)
    if (!done) for (const [qa, qb] of [[a, s * hw], [a, -s * hw], [a + 3, s * hw], [a - 3, s * hw], [a - 3, -s * hw], [u.len / 2 + 1.5, 0], [-u.len / 2 - 1.5, 0]]) {
      const [x, z] = this.world(u, qa, qb), y = Ground.at(x, z, u.y + 1);
      if (y != null && Math.abs(y - u.y) < 5 && !Walk.hitTest(x, y, z) && !Occ.onCar(x, y, z)) { done = [x, y, z]; break; }
    }
    this.in = [0, 0];
    if (done && !force) { this.tr = { k: 'out', u, seat, t: 0, T: u.veh.sway ? CAMEL_T : this.door(u, seat) < 0 ? .6 : .95, d: this.door(u, seat), at: done, dy: 0, dp: 0, s: 0 }; Sfx.play('door', Walk.p); return; }
    this.leave(u, seat, done || null);
  },
  drown(u) {
    this.halt = 0; this.in = [0, 0]; Sfx.play('door', Walk.p);
    toast(tr('🌊 Машина уходит под воду: выбирайся! Прыжок — всплыть', '🌊 The vehicle is going under: get out! Jump to swim up'), 4200);
    this.leave(u, Walk.seat, null, 1); Walk.p.vy = 6;
  },
  leave(u, seat, at, wet) {
    const c = u.car, p = Walk.p, [a, b] = this.seatAB(u, seat);
    Walk.ride = null; u.occ[seat] = null; this.yaw0 = null; this.in = [0, 0]; this.sit = 0; c.nos = false; Walk.refreshActs();
    if (c.arm) Arm.stow(c);
    const gave = !wet && Net.give(c);
    if (c.own && !wet && !gave && c.units.length < 2) this.park(c);
    if (at && !Occ.onCar(at[0], at[1], at[2]) && !Walk.hitTest(at[0], at[1], at[2])) { p.x = at[0]; p.y = at[1]; p.z = at[2]; }
    else {
      const [x, z] = this.world(u, a, b); p.x = x; p.z = z; p.y = u.y + u.ht + .5;
      if (Veh.has(c, 'fly')) p.fly = true;
      else { const q = Occ.stand(x, u.y + 1, z, 12, p); if (q) { p.x = q[0]; p.y = q[1]; p.z = q[2]; } }
    }
    if (Veh.dragon(c)) { c.mode = 'pet'; c.pet = 'come'; c.petT = 50; c.spot = null; c.bank = 0; Walk.syncButtons(); }
    if (c.fa) {
      const f = c.fa, i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1);
      f.x = c.x; f.y = c.y; f.z = c.z; f.yaw = c.yaw; f.go = false; f.wait = 2; f.tx = c.x; f.ty = c.y; f.tz = c.z;
      if (f.own) { f.hx = c.x; f.hy = Ground.under(c.x, c.z, c.y); f.hz = c.z; }
      if (Fauna.list.indexOf(f) < 0) Fauna.list.push(f); Save.touch();
    }
    p.vy = 0; if (!at) Sfx.play('door', Walk.p); if (Walk.me) Walk.me.inst.legs = 0;
    if (gave) { this.label = ''; this.nearT = 0; return; }
    for (const o of u.crew) if (o.back != null && !u.occ[o.back]) { this.move(u, o, o.back); o.back = null; if (o.seat === 0) o.inst.arms = 4; }
    if (c.mode === 'you') { c.mode = c.fk && c.units[0].occ[0] ? 'farm' : c.units[0].occ[0] ? 'back' : 'park'; c.stuck = 0; c.rev = 0; if (c.fg) c.fg.re = 1; }
    this.label = ''; this.nearT = 0;
  },
  mount(b) {
    if (Veh.dragon(b.it)) return this.saddle(b);
    const u = this.own(b.it.id, b.inst.slots, b.x, b.y, b.z, b.yaw, b.own ? 1 : 0); if (!u) return null;
    u.beast = b; const i = Fauna.list.indexOf(b); if (i >= 0) Fauna.list.splice(i, 1); Sfx.animal(b.it.id, b); return u;
  },
  park(c, dry) {
    if (c.beast || this.steed(c)) { if (!dry) this.release(c); return true; }
    if (Dent.dented(c)) { c.mode = 'park'; c.v = 0; return true; }
    const w = Walk.w, it = c.it, n = ((Math.round(-c.yaw / (Math.PI / 4)) % 8) + 8) % 8, r = n >> 1, h = n & 1, d = instDims(it, r, h);
    for (const dy of [0, 1, 2]) for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = Math.round(c.x - d[0] / 2) + ox, y = Math.round(c.y) + dy, z = Math.round(c.z - d[2] / 2) + oz;
      if (w.canPlace(it, x, y, z, r, 0, h)) { if (dry) return true; const ni = makeInst(it, x, y, z, r, c.inst.slots, c.own.vo, h); if (c.inst.on) ni.on = ni.use = c.inst.on; w.addInst(ni); Town.cars.splice(Town.cars.indexOf(c), 1); Save.touch(); return true; }
    }
    return false;
  },
  scream(c) {
    this.wild = 0; this.fast = 0; this.cool = 3.5; c.shake = 1; let n = 0, beast = null;
    for (const u of c.units) for (const o of u.crew) { if (o.inst.hip) { n++; this.scared.push({ o, t: 1.7, arms: o.inst.arms }); o.inst.arms = 5; } else beast = o; }
    if (n) { Sfx.play('eek', c); toast(DRIVE_SAY[Math.floor(this.rnd('say:' + (c.seed | 0), 1) * DRIVE_SAY.length)], 1900); } else if (beast) Sfx.animal(beast.it.id, c);
  },
  startle(q) {
    if (this.cool > 0) return; this.cool = 2.5;
    if (q.inst && q.inst.hip) { this.scared.push({ o: q, t: 1.4, arms: q.inst.arms }); q.inst.arms = 5; if (q.pause != null) q.pause = Math.max(q.pause, 1.4); Sfx.play('eek', q); toast(tr('😠 Эй! Смотри, куда едешь!', '😠 Hey! Watch where you are going!'), 1900); }
    else if (q.it) Sfx.animal(q.it.id, q);
  },
  pilot(c, dt) {
    if (c.route) return this.pilotRoute(c, dt);
    const lz = Town.lz(c), y0 = c.dir * Math.PI / 2;
    if (Math.abs(lz - c.z) < 40 && this.farOn(c, 'lane')) return [0, 0];
    if (!c.um && Math.abs(lz - c.z) < .3 && Math.abs(_wrap(y0 - c.yaw)) < .08) { c.z = lz; c.yaw = y0; c.y = LG; c.tilt = 0; c.mode = 'lane'; c.ghost = false; c.lost = 0; c.uf = 0; c.v = Math.max(0, c.v); return [0, 0]; }
    const u = Pilot.unbox(c, dt, () => Pilot.goal(c, Pilot.ray(lz, c.dir), c.x * c.dir), c.stuck > 1 || c.rev > 0 || Math.abs(_wrap(y0 - c.yaw)) > 1.75 && !(c.uf > 0));
    if (u) { c.lost = 0; c.stuck = 0; c.rev = 0; return u; }
    if (c.stuck > 0 || c.rev > 0) { c.lost = (c.lost || 0) + dt; if (c.lost > 9 && !Pilot.near(c)) c.ghost = true; }
    const off = lz - c.z, d = _wrap(Math.atan2(c.dir * (8 + Math.min(30, Math.abs(off))), off) - c.yaw), st = clamp(-d * 2.5, -1, 1);
    if (c.rev > 0) { c.rev -= dt; return Pilot.safe(c, -.8, -st); }
    c.stuck = Math.abs(c.v) < .4 || Pilot.still(c, dt, 1) > 1.5 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; }
    return Pilot.safe(c, c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0, st);
  },
  // A car that turns round, or comes back to its lane, does it in steps over the ground. Where the land is not there every step is refused,
  // so it stood across its lane for good with the whole street behind it. There it goes on as all that is far does: along its way, eased over
  // to it (Town.stepCar, Town.placeRoute)
  farOn(c, mode) {
    if (Town.loaded(c.x, c.z)) return false;
    c.mode = mode; c.um = null; c.ghost = false; c.eg = 0; c.lost = c.uf = c.stuck = c.rev = 0; c.v = Math.max(0, c.v); return true;
  },
  pilotRoute(c, dt) {
    const R = c.route, P = R.path; let bi = 0, bd = 1e9;
    if (c.um) { const u = Pilot.unbox(c, dt, null, false); if (u) return u; }
    const scan = (i0, i1, st) => { for (let i = Math.max(0, i0); i < Math.min(P.n - 1, i1); i += st) { const d = Math.hypot(P.x[i] - c.x, P.z[i] - c.z) + (Math.abs(_wrap(Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]) - c.yaw)) > 1.6 ? 30 : 0); if (d < bd) { bd = d; bi = i; } } };
    scan((R.s | 0) - 60, (R.s | 0) + 300, 2); if (bd > 40) { scan(0, P.n, 8); scan(bi - 8, bi + 8, 1); }
    if (Town.handOver(c, bi, 14)) return this.pilotRoute(c, dt);
    // (past the last cell of its way: the way is taken as going straight on there, and how far off it is is measured across it)
    const j = Math.min(P.n - 2, bi + 12), py = Math.atan2(P.x[bi + 1] - P.x[bi], P.z[bi + 1] - P.z[bi]), on = bi + 12 - j; if (bi >= P.n - 3 && bd < 40) bd = Math.abs((c.x - P.x[bi]) * Math.cos(py) - (c.z - P.z[bi]) * Math.sin(py));
    R.s = bi;
    if (bd < 40 && this.farOn(c, 'route')) { R.i = 0; R.at = 0; return [0, 0]; }
    if ((bd < 1.2 && Math.abs(_wrap(py - c.yaw)) < .22 || Town.onWay(c, .6)) && !c.eg) { c.mode = 'route'; c.ghost = false; c.lost = 0; c.uf = 0; c.v = Math.max(0, c.v); R.i = 0; R.at = 0; return [0, 0]; }
    const u = Pilot.unbox(c, dt, () => Pilot.goal(c, Pilot.arr(P), bi), c.eg || c.stuck > 1 || c.rev > 0 || Math.abs(_wrap(py - c.yaw)) > 1.75 && !(c.uf > 0));
    if (u) { c.lost = 0; c.stuck = 0; c.rev = 0; if (c.um) c.eg = 0; return u; }
    if (c.stuck > 0 || c.rev > 0) { c.lost = (c.lost || 0) + dt; if (c.lost > 9 && !Pilot.near(c)) c.ghost = true; }
    const past = Math.max(0, (c.x - P.x[bi]) * Math.sin(py) + (c.z - P.z[bi]) * Math.cos(py)), d = _wrap(Math.atan2(P.x[j] + Math.sin(py) * (on ? on + past : 0) - c.x, P.z[j] + Math.cos(py) * (on ? on + past : 0) - c.z) - c.yaw), st = clamp(-d * 2.5, -1, 1);
    if (c.rev > 0) { c.rev -= dt; return Pilot.safe(c, -.8, -st); }
    c.stuck = Math.abs(c.v) < .4 || Pilot.still(c, dt, 1) > 1.5 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; }
    return Pilot.safe(c, c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0, st);
  },

  // ---- tamed & ridden dragon flight ----
  tame(c) {
    this.dr = { tame: 1, t: 0, sl: c.inst.slots ? JSON.stringify(c.inst.slots) : '' };
    const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); Fauna.leave(c);
    const d = this.dragon(c.x, c.y, c.z, c.yaw); if (d) d.met = 1;
    Sfx.animal('dragon', c); Save.touch();
    toast(tr('🐉 Дракон: «Р-р-рау! Ты коснулся меня и приручил. Теперь я твой: буду прилетать в гости. Садись верхом, полетаем!» 🔥', '🐉 Dragon: “Rooaar! You touched me, so you tamed me. I am yours now: I will come to visit. Climb on my back and we will fly!” 🔥'), 6500);
  },
  saddle(c) {
    const i = Fauna.list.indexOf(c), sl = c.inst.slots || null; let u;
    if (!c.own && !this.dr.tame) { this.dr = { tame: 1, t: 0, sl: sl ? JSON.stringify(sl) : '' }; u = this.dragon(c.x, c.y, c.z, c.yaw); if (!u) { this.dr = { tame: 0, t: 0 }; return null; } Fauna.leave(c); }
    else { u = this.dragon(c.x, c.y, c.z, c.yaw, sl || 1); if (!u) return null; u.fa = c; }
    if (i >= 0) Fauna.list.splice(i, 1); u.v = 0; Save.touch(); return u;
  },
  landing(p) {
    const w = Walk.w;
    for (let n = 0; n < 14; n++) {
      const a = p.yaw + (this.rnd('lnd', n * 2) - .5) * (n < 6 ? 1.6 : 6.3), r = 9 + this.rnd('lnd', n * 2 + 1) * (n < 6 ? 11 : 17);
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, g = Ground.at(x, z, p.y);
      if (g == null || Math.abs(g - p.y) > 4 || [0, 3, -3].some(o => { const k = w.T.road(x + o, z + o); return k === 1 || k === 4; })) continue;
      let ok = true; for (const [ox, oz] of [[0, 0], [3, 0], [-3, 0], [0, 4], [0, -4]]) { const X = Math.floor(x + ox), Z = Math.floor(z + oz), id = w.get(X, g - 1, Z); if (!id || w.transp[id] === 2) ok = false; if (ok && !Ground.clear(w, X, Z, g, g + 8)) ok = false; }
      if (ok) return [x, g, z];
    }
    return null;
  },
  petAI(c, dt, p) {
    const dp = Math.hypot(p.x - c.x, p.z - c.z);
    const go = (tx, ty, tz, vmax) => {
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), a = _wrap(Math.atan2(dx, dz) - c.yaw);
      const want = d < 1.5 ? 0 : Math.min(vmax, 3 + d * .9) * (Math.abs(a) > 1 ? .3 : 1);
      return [c.v < want ? 1 : c.v > want + 2 ? -1 : 0, d < 1.5 ? 0 : clamp(-a * 2.2, -1, 1), clamp((ty - c.y) * .3, -1, 1)];
    };
    if (c.pet === 'leave') {
      if (dp > 300) { Town.cars.splice(Town.cars.indexOf(c), 1); this.dr.t = 100 + this.rnd('drg', 2) * 140; return [0, 0, 0]; }
      const a = Math.atan2(c.x - p.x, c.z - p.z); return go(c.x + Math.sin(a) * 90, Math.min(LG + 220, c.y + 40), c.z + Math.cos(a) * 90, 44);
    }
    if (c.pet === 'visit') {
      c.petT -= dt;
      if (dp > 55 || Math.abs(p.y - c.y) > 14) { c.pet = 'come'; c.spot = null; }
      else if (c.petT <= 0 && dp > 7) { c.pet = 'leave'; Sfx.animal('dragon', c); toast(tr('🐉 Дракон улетел по своим делам. Он ещё вернётся', '🐉 The dragon is off on its own business. It will be back'), 2400); }
      const a = _wrap(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw); return [c.v > 0 ? -1 : 0, Math.abs(a) > .3 ? clamp(-a * 2, -1, 1) : 0, -1];
    }
    c.petT -= dt * .5; if (c.petT <= 0) { c.pet = 'leave'; return [0, 0, 0]; }
    if ((c.spotT = (c.spotT || 0) - dt) <= 0) { c.spotT = 1.5; if (!c.spot || Math.hypot(c.spot[0] - p.x, c.spot[2] - p.z) > 34 || Math.abs(c.spot[1] - p.y) > 6) c.spot = p.fly ? null : this.landing(p); }
    const s = c.spot;
    if (!s) return p.fly ? go(p.x + Math.cos(p.yaw) * 13, p.y - 3, p.z - Math.sin(p.yaw) * 13, 60) : go(p.x, p.y + 26, p.z, 46);
    const d = Math.hypot(s[0] - c.x, s[2] - c.z);
    if (d < 2 && c.y - s[1] < .6) { c.pet = 'visit'; if (!c.met) { c.met = 1; Sfx.animal('dragon', c); toast(tr('🐉 Твой дракон прилетел в гости. Подойди и садись верхом!', '🐉 Your dragon has come to visit. Walk up and climb on!'), 3200); } }
    return go(s[0], s[1] + clamp((d - 5) * .5, 0, 70), s[2], 48);
  },
  fly(c, dt, p) {
    const you = c.mode === 'you', w = Walk.w; let thr = 0, st = 0, up = 0, lk = 0, look = 0;
    if (you) { const k = Walk.keys; st = this.in[0]; thr = this.in[1]; up = (k.hold_up || k.Space ? 1 : 0) - (k.hold_down || k.ShiftLeft ? 1 : 0); c.ghost = false; }
    else { [thr, st, up] = this.petAI(c, dt, p); c.ghost = true; if (Town.cars.indexOf(c) < 0) return; }
    const g = Ground.under(c.x, c.z, c.y), air = c.y > g + .3, top = air ? DRIVE_TOP.dragon : 12;
    if (you && thr > .2 && !this.tr) {
      const a = _wrap(p.yaw - c.yaw), q = Math.abs(p.pitch) - (air ? .12 : .3); look = clamp(a * 2.6, -1.7, 1.7);
      if (q > 0 && !up) { lk = Math.min(1, q / .5); up = Math.sign(p.pitch) * lk * thr; }
    }
    c.lk = (c.lk || 0) + (lk - (c.lk || 0)) * Math.min(1, dt * 4);
    if (thr > .05) c.v += 26 * thr * dt; else if (thr < -.05) c.v -= (c.v > 0 ? 50 : 10) * dt; else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (air ? 6 : 20) * dt);
    c.v = clamp(c.v, -6, top);
    { const yr = -st * (air ? 1.5 : 2.2) + look; c.yaw += yr * dt; if (you && this.yaw0 != null) this.yaw0 += look * dt;
      c.bank = (c.bank || 0) + ((air ? clamp(yr * (.25 + Math.abs(c.v) / 90), -.45, .45) : 0) - (c.bank || 0)) * Math.min(1, dt * 3); }
    c.vy += (up * 24 - c.vy) * Math.min(1, dt * 4);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.len * .42, sg = c.v < 0 ? -1 : 1;
    let nx = c.x + fx * c.v * dt, nz = c.z + fz * c.v * dt, ny = Math.min(LG + 260, c.y + c.vy * dt);
    if (!c.ghost) {
      const hx = Math.floor(nx + fx * hl * sg), hz = Math.floor(nz + fz * hl * sg);
      if (Math.abs(c.v) > .5 && (w.solid(hx, Math.floor(c.y + 3), hz) || w.solid(hx, Math.floor(c.y + 5), hz))) { nx = c.x; nz = c.z; c.v = 0; }
      if (c.vy > 0 && w.solid(Math.floor(nx), Math.floor(ny + c.ht + 2), Math.floor(nz))) { ny = c.y; c.vy = 0; }
    }
    const g2 = Ground.under(nx, nz, Math.max(ny, c.y)); if (ny <= g2) { ny = Math.min(g2, c.y + 30 * dt); c.vy = Math.max(0, c.vy); }
    c.x = nx; c.y = ny; c.z = nz; c.dist += c.v * dt;
    const up2 = c.y > g2 + .3;
    c.gait += ((up2 ? 1 : Math.abs(c.v) > 1 ? .6 : 0) - c.gait) * Math.min(1, dt * 5);
    c.tilt += ((up2 ? -Math.atan2(c.vy, Math.max(16, Math.abs(c.v))) * .7 : 0) - c.tilt) * Math.min(1, dt * 4);
    c.jy = up2 ? Math.sin(Anim.t * 4.5) * .22 : 0; c.dir = fx < 0 ? -1 : 1;
  },
  dragonTick(dt, p) {
    const D = this.dr; if (!D.tame || !Town.ready()) return;
    if (D.row) { const r = D.row; D.row = null; const c = this.dragon(r.x, r.y, r.z, r.yaw); if (c) { c.met = 1; c.pet = r.st === 2 ? 'visit' : 'come'; if (r.st === 3) { const yaw = p.yaw, pitch = p.pitch; this.enter({ u: c, n: 0, now: 1 }); p.yaw = yaw; p.pitch = pitch; } } return; }
    if (Town.cars.some(c => Veh.dragon(c) && !c.fa)) return;
    if ((D.t -= dt) > 0) return;
    const a = this.rnd('drg', 3) * TAU, x = p.x + Math.cos(a) * 230, z = p.z + Math.sin(a) * 230;
    const c = this.dragon(x, Math.max(Ground.under(x, z, p.y + 40), p.y) + 70, z, Math.atan2(p.x - x, p.z - z));
    if (c) c.v = 30; else D.t = 5;
  },
  tick(dt, p) {
    this.cool -= dt; this.dragonTick(dt, p); Horn.frame();
    if (this.back) { const c = this.back; this.back = null; if (!Walk.ride && Fauna.list.indexOf(c) >= 0) { const yaw = p.yaw, pitch = p.pitch; this.enter({ beast: c, n: 0, now: 1 }); p.yaw = yaw; p.pitch = pitch; } }
    for (let i = this.scared.length - 1; i >= 0; i--) { const s = this.scared[i]; if ((s.t -= dt) <= 0) { if (s.o.inst.arms === 5) s.o.inst.arms = s.arms; this.scared.splice(i, 1); } }
    for (let i = this.slid.length - 1; i >= 0; i--) { const o = this.slid[i]; if ((o.sl[3] -= dt * 2.2) <= 0) { o.sl = null; this.slid.splice(i, 1); } }
    if (this.halt && Walk.ride && !this.tr) this.exit();
    if (Walk.ride && !this.tr && Walk.ride.car.net == null && this.sunk(Walk.ride)) this.drown(Walk.ride);
    const u = Walk.ride, T = this.tr;
    if (u && u.car.net == null && Town.cars.indexOf(u.car) < 0 && u.car !== Law.H) {   // (its vehicle is gone; the helicopter of the police flies by itself, not in the list of the street: whoever it had taken on board fell off the rope at the next frame)
      Walk.ride = null; this.tr = null; this.sit = 0; this.label = ''; return; }
    if (T) {
      const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, sw = u.veh.sway, k = Math.min(1, (T.t + dt) / T.T);
      if (sw) this.kneel(u, Math.max(sm(k / .3), T.k === 'in' ? T.kn || 0 : 0) * sm((1 - k) / .3), k < .5);
      const done = this.through(T, dt, p), m = T.m, s = T.k === 'in' ? m : 1 - m;
      p.vy = 0; p.ground = true;
      p.yaw += T.dy * (m - T.s); p.pitch += T.dp * (m - T.s); T.s = m; this.sit = s; this.yaw0 = u.yaw;
      if (done) this.end();
    } else if (u) this.hold(u, p);
    if ((this.nearT -= dt) <= 0) {
      const wf = Walk.ride && this.wheelFree(); if (!Walk.ride) this.wf = 0; else if (wf && !this.wf) { this.wf = 1; toast(tr('🔑 Руль свободен: кнопка {0} пересаживает за руль', '🔑 The wheel is free: the {0} button moves you over to it', TOWN_EMO[Walk.ride.id] || '🚗'), 3600); }
      this.nearT = .2; const n = this.near = Walk.ride ? null : this.find(p), lab = Walk.ride ? 'out' + (wf ? 'w' : '') : n ? this.what(n) + n.n : '';
      if (lab !== this.label) { this.label = lab; Walk.refreshActs(); }
    }
  },
});

Ent.reg('dragon', {
  v: 1,
  q: { x: 8, y: 8, z: 8, yaw: 40 },
  save() {
    const D = Drive.dr; if (!D.tame) return []; if (D.row) return [D.row];
    const c = Town.cars.find(k => Veh.dragon(k) && !k.fa), r = { t: Math.round(Math.max(0, D.t || 0)), sl: D.sl || '', st: 0 };
    if (c && c.pet !== 'leave') Object.assign(r, { st: Walk.ride === c ? (Net.pk ? 0 : 3) : c.pet === 'visit' ? 2 : 1, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw) });
    return [r];
  },
  load(rows) { const r = rows[0]; Drive.dr = r ? { tame: 1, t: r.t || 0, sl: r.sl || '', row: r.st ? r : null } : { tame: 0, t: 0 }; },
});
