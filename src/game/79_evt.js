// ---------- events and reactions ----------
// Something happens in the world (a fire, a crash, a theft, a beast in the street, a honk): whoever causes it calls Evt.emit({ k, x, z }).
// Every resident who is outdoors and close enough notices it and reacts. The reaction is one more generator: a pure function of the person
// (role, job, temper) and the event, so the same people always behave the same way: some run, some stay to watch, the staff of the right
// service hurry to help, and the nearest grown-up phones the service. Other systems listen through Evt.on.call = (service, ev, who) => ...
// Nothing is stored: an event lives for seconds, and afterwards everybody walks back into the day they would have had anyway.
//   r — how far it is noticed; t — how long it lasts unless emitted again (seconds); call — the service to phone;
//   far — the distance to watch from (0 — heads only turn); w — how strongly people want to [run, watch]
const EVT = {
  fire: { e: '🔥', r: 80, t: 40, call: 'fire', far: 24, w: [1, 2], n: ['пожар', 'a fire'] },
  crash: { e: '💥', r: 55, t: 25, call: 'ambulance', far: 9, w: [.3, 2], n: ['авария', 'a crash'] },
  hurt: { e: '🤕', r: 40, t: 25, call: 'ambulance', far: 6, w: [0, 2], n: ['человеку плохо', 'somebody is hurt'] },
  theft: { e: '🦹', r: 45, t: 20, call: 'police', far: 14, w: [1, 1.5], n: ['кража', 'a theft'] },
  monster: { e: '😱', r: 60, t: 3, call: 'police', far: 38, w: [3, 1], n: ['чудовище', 'a monster'] },
  noise: { e: '👂', r: 32, t: 1.6, far: 0, w: [0, 1], n: ['шум', 'a noise'] },
};
// service → the venue its people work at, the sign, whom the caller asks for
const EVT_SVC = {
  fire: ['fire', '🚒', 'пожарных', 'the fire brigade', 'Алло, пожарная? Горит', 'Hello, fire brigade? There is a fire'],
  police: ['police', '🚓', 'полицию', 'the police', 'Алло, полиция? Скорее сюда', 'Hello, police? Come quickly'],
  ambulance: ['hospital', '🚑', 'скорую', 'an ambulance', 'Алло, скорая? Нужна помощь', 'Hello, ambulance? We need help'],
};
const EVT_BEAST = { dragon: 1, bear: 1, wolf: 1, alien: 1, ufo: 1 };
const Evt = {
  list: [], on: {}, n: 0, scan: 0, cool: {},
  reset() { this.list.length = 0; this.cool = {}; },
  // { k, x, z, [y, r, t, src] }: a new event, or more life for the one already going on there (src — the thing it moves with)
  emit(o) {
    const E = EVT[o.k]; if (!E) return null;
    let ev = this.list.find(e => e.k === o.k && (o.src ? e.src === o.src : !e.src && Math.hypot(e.x - o.x, e.z - o.z) < 12));
    if (!ev) this.list.push(ev = { id: ++this.n, k: o.k, E, src: o.src || null, who: null, dial: 0, called: null, age: 0 });
    ev.x = o.x; ev.z = o.z; ev.y = o.y || 0; ev.r = o.r || E.r; ev.t = o.t || E.t; return ev;
  },
  end(ev) { if (ev) ev.t = 0; },
  // the service is called: once per event, and not more often than every minute for one kind of trouble
  call(service, ev, who) {
    if (ev.called) return; ev.called = service; const S = EVT_SVC[service];
    if (this.cool[ev.k] > 0) return; this.cool[ev.k] = 60;
    toast('📞 ' + (who ? who.full + ': ' : '') + '«' + tr(S[4], S[5]) + '!» ' + S[1], 3200); Sfx.play('hi');
    if (this.on.call) this.on.call(service, ev, who || null);
  },
  // what this person does about this event: 'help', 'flee', 'watch', 'look' or 'pass'
  pick(ag, ev) {
    const E = ev.E, S = E.call && EVT_SVC[E.call]; if (!E.far) return 'look';
    if (S && ag.job.sh && ag.job.sh.kind === S[0] && ag.role !== 'k') return 'help';
    const R = Folk.R(ag.seed, 900 + ev.id, 0), f = E.w[0] * (ag.role === 'k' ? 2 : ag.role === 'o' ? 1.5 : 1) * (1.3 - ag.go), g = E.w[1] * (.5 + ag.go), p = .5 * (1.2 - ag.soc), q = R() * (f + g + p);
    return q < f ? 'flee' : q < f + g ? 'watch' : 'pass';
  },
  text(a, ev) {
    const E = ev.E, n = tr(E.n[0], E.n[1]), S = E.call && EVT_SVC[E.call];
    return a === 'flee' ? '😱 ' + tr('убегает: ', 'is running away: ') + n : a === 'watch' ? '👀 ' + tr('смотрит: ', 'is watching: ') + n : a === 'help' ? S[1] + ' ' + tr('спешит на помощь: ', 'is hurrying to help: ') + n
      : a === 'call' ? '📞 ' + tr('вызывает ', 'is calling ') + tr(S[2], S[3]) : '';
  },
  tick(dt, p) {
    for (const k in this.cool) this.cool[k] -= dt;
    // beasts in a settlement are an event that moves with them
    if ((this.scan -= dt) <= 0 && Folk.P) {
      this.scan = .5; const P = Folk.P, near = c => Math.hypot(c.x - P.s.x, c.z - P.s.z) < P.s.R + 20 && c.y - P.y < 34;
      for (const c of Fauna.list) if (EVT_BEAST[c.it.id] && !c.own && near(c)) this.emit({ k: 'monster', x: c.x, z: c.z, src: c });
      for (const c of Town.cars) if (c.kind === 'dragon' && near(c)) this.emit({ k: 'monster', x: c.x, z: c.z, src: c });
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const ev = this.list[i]; ev.age += dt;
      if ((ev.t -= dt) <= 0) { ev.dead = 1; this.list.splice(i, 1); continue; }
      if (ev.who && !ev.called && (ev.dial -= dt) <= 0) this.call(ev.E.call, ev, ev.who.ag);
    }
  },
  // one body, every frame, after the plan has put it in its place (Folk.update): notice, react, and later walk back
  body(c, st, dt, P, y) {
    let re = c.re; if (re && re.ev.dead) re = c.re = null;
    const out = st.go || !(st.v.p.sh || st.v.p.home);
    if (!re && out) for (const ev of this.list) if (Math.hypot(ev.x - c.x, ev.z - c.z) < ev.r) { const a = this.pick(c.ag, ev); re = c.re = { ev, a, t: 9 + c.ag.seed % 9, tx: this.text(a, ev) }; break; }
    const o = c.ev; if (!re && !o) return;
    let tx = st.x, tz = st.z, sp = 10, arms = 0, face = null;
    if (re) {
      const ev = re.ev, E = ev.E, px = o ? o.x : c.x, pz = o ? o.z : c.z, d = Math.hypot(px - ev.x, pz - ev.z) || 1, ux = (px - ev.x) / d, uz = (pz - ev.z) / d;
      // the nearest grown-up who is not running phones the service
      if (E.call && !ev.who && !ev.called && c.ag.role !== 'k' && re.a !== 'flee' && ev.age > .6) { ev.who = c; ev.dial = 3; re.tx = this.text('call', ev); }
      if (re.a === 'look' || re.a === 'pass') { if (re.a === 'look') c.yaw = _turn(c.yaw, Math.atan2(ev.x - c.x, ev.z - c.z), dt * 10); if (!o) return; }
      else if (ev.who === c && !ev.called) { tx = px; tz = pz; arms = 2; face = ev; }
      else if (re.a === 'flee') { const D = E.far * 2 + 12; tx = ev.x + ux * D; tz = ev.z + uz * D; sp = 14; arms = 5; if (d >= D - 1) { arms = 0; face = ev; } }
      else if (re.a === 'help') { const D = Math.max(4, E.far * .3); tx = ev.x + ux * D; tz = ev.z + uz * D; sp = 13; arms = d < D + 2 ? 1 : 0; face = ev; }
      else { const D = E.far + 2 + c.ag.seed % 6; tx = ev.x + ux * D; tz = ev.z + uz * D; sp = d < E.far ? 12 : 7; face = ev; if ((re.t -= dt) <= 0) { re.a = 'pass'; re.tx = ''; } }
    }
    const b = o || (c.ev = { x: c.x, z: c.z }), dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz); let moved = 0;
    if (d > .6) {
      const s = Math.min(d, sp * dt), nx = b.x + dx / d * s, nz = b.z + dz / d * s, nv = Folk.nav(P), W = nv.W, free = (x, z) => { const ix = Math.floor(x - P.ox) >> 1, iz = Math.floor(z - P.oz) >> 1; return ix < 0 || iz < 0 || ix >= W || iz >= W || nv.c[iz * W + ix] > 0; };
      if (!re || free(nx, nz)) { b.x = nx; b.z = nz; moved = 1; } else if (free(nx, b.z)) { b.x = nx; moved = 1; } else if (free(b.x, nz)) { b.z = nz; moved = 1; }
      if (moved) c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 12);
    } else if (!re || re.a === 'pass' || re.a === 'look') { c.ev = null; return; }   // back in the day
    if (!moved && face) c.yaw = _turn(c.yaw, Math.atan2(face.x - b.x, face.z - b.z), dt * 10);
    // the body and what it carries move over; whoever was sitting or riding gets up and goes on foot
    const ox = b.x - st.x, oz = b.z - st.z; c.x = b.x; c.z = b.z; c.y = y; c.inst.legs = 0; c.inst.arms = arms || (st.carry ? 7 : st.dog ? 6 : 0); c.gait += ((moved ? 1 : 0) - c.gait) * Math.min(1, dt * 9);
    if (c.bag && c.bag.on) { c.bag.x += ox; c.bag.z += oz; } if (c.pet && c.pet.on) { c.pet.x += ox; c.pet.z += oz; c.pet.gait = c.gait; }
    if (re && re.tx) c.say = re.tx;
  },
};
