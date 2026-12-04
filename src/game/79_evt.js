// ---------- events and reactions ----------
// Something happens in the world (a fire, a crash, a theft, a beast in the street, a honk): whoever causes it calls Evt.emit({ k, x, z }).
// Every resident who is outdoors and close enough notices it and reacts. The reaction is one more generator: a pure function of the person
// (role, job, temper) and the event, so the same people always behave the same way: some run, some stay to watch, the staff of the right
// service hurry to help, and the nearest grown-up phones the service. The services listen through Evt.on.call = (service, ev, who) => true
// when they take the call (the fire brigade: 79_fire.js). Nothing is stored: an event lives for seconds (a fire: while it burns), and
// afterwards everybody walks back into the day they would have had anyway.
// An event: { k, x, y, z, r — how far it is noticed, t — the hour of the world clock it began, life — seconds it lasts, src — what it moves with,
//   must — the danger zone round it (a blast: twice its reach): whoever is inside gets up from whatever they were doing and runs out of
//   it, whatever their temper, and nobody stops to watch or help inside it (build 466: after a blast every inhabitant gets up and
//   disperses); animals keep the same rule (Etho.danger, kind blast) }.
//   r — how far people react; t — how long it lasts unless emitted again (seconds); call — the service to phone;
//   far — the distance to watch from (0 — heads only turn); w — how strongly people want to [run, watch]
const EVT = {
  fire: { e: '🔥', r: 80, t: 40, call: 'fire', far: 24, w: [1, 2], n: tr('пожар', 'a fire') },
  crash: { e: '💥', r: 55, t: 25, call: 'ambulance', far: 9, w: [.3, 2], n: tr('авария', 'a crash') },
  hurt: { e: '🤕', r: 40, t: 25, call: 'ambulance', far: 6, w: [0, 2], n: tr('человеку плохо', 'somebody is hurt') },
  theft: { e: '🦹', r: 45, t: 20, call: 'police', far: 14, w: [1, 1.5], n: tr('кража', 'a theft') },
  monster: { e: '😱', r: 60, t: 3, call: 'police', far: 38, w: [3, 1], n: tr('чудовище', 'a monster') },
  wonder: { e: '😮', r: 45, t: 3, far: 9, w: [.3, 2], n: tr('чудо', 'a wonder') },
  legend: { e: '📸', r: 70, t: 3, far: 20, w: [.4, 3], n: tr('легенда', 'a legend') },   // a creature of folk tales (72_legend.js): mostly they stop and stare; ev.n names it
  boom: { e: '🧨', r: 70, t: 14, call: 'police', far: 34, w: [4, .5], n: tr('взрыв', 'an explosion') },
  vandal: { e: '🔨', r: 60, t: 20, call: 'police', far: 16, w: [.8, 2], n: tr('погром', 'vandalism') },   // the player wrecks somebody's house (79_law.js)
  arson: { e: '🔥', r: 70, t: 15, call: 'police', far: 24, w: [1, 2], n: tr('поджог', 'arson') },
  ufo: { e: '🛸', r: 80, t: 3, call: 'police', far: 30, w: [2.2, 2.4], n: tr('летающая тарелка', 'a flying saucer') },   // a saucer low over the roofs (79_ufo.js); ev.ph: what the caller says
  quake: { e: '🌍', r: 400, t: 20, far: 0, w: [2.5, 1], n: tr('землетрясение', 'an earthquake') },   // the ground shakes (79_quake.js): people run into the open
  erupt: { e: '🌋', r: 900, t: 12, far: 140, w: [1.2, 2], n: tr('извержение вулкана', 'a volcano erupting') },
  noise: { e: '👂', r: 32, t: 1.6, far: 0, w: [0, 1], n: tr('шум', 'a noise') },
};
// service → the venue its people work at, the sign, whom the caller asks for
const EVT_SVC = {
  fire: ['fire', '🚒', tr('пожарных', 'the fire brigade'), tr('Алло, пожарная? Горит!', 'Hello, fire brigade? There is a fire!')],
  police: ['police', '🚓', tr('полицию', 'the police'), tr('Алло, полиция? Скорее сюда!', 'Hello, police? Come quickly!')],
  ambulance: ['hospital', '🚑', tr('скорую', 'an ambulance'), tr('Алло, скорая? Нужна помощь!', 'Hello, ambulance? We need help!')],
};
const EVT_BEAST = { dragon: 'monster', bear: 'monster', wolf: 'monster', alien: 'wonder', ufo: 'wonder', unicorn: 'wonder' };   // an animal in the street that is an event by itself
const Evt = {
  list: [], on: {}, rules: 1, n: 0, scan: 0, cool: {},   // rules: the characters' own rules do the noticing and the calling
  reset() { this.list.length = 0; this.cool = {}; },
  // a new event (the object given is the event and comes back), or more life for the one already going on there
  emit(o) {
    const E = EVT[o.k]; if (!E) return o;
    const ev = this.list.find(e => e.k === o.k && !e.f && !o.f && (o.src ? e.src === o.src : !e.src && Math.hypot(e.x - o.x, e.z - o.z) < 12));
    if (ev) { ev.x = o.x; ev.z = o.z; ev.left = o.life || E.t; if (o.must > (ev.must || 0)) ev.must = o.must; if (o.r > ev.r) ev.r = o.r; return ev; }
    Object.assign(o, { id: ++this.n, E, src: o.src || null, who: null, dial: 0, called: null, age: 0, left: o.life || E.t }); if (o.r == null) o.r = E.r; if (o.t == null) o.t = Life.T;
    this.list.push(o); if (this.list.length > 16) this.list.shift().dead = 1; if (this.on.emit) this.on.emit(o); return o;
  },
  end(ev) { if (ev) ev.left = 0; },
  // phone a service: its own code answers through Evt.on.call; one kind of trouble is not reported more often than once a minute
  call(service, ev, who) {
    if (ev.called) return true; ev.called = service; const S = EVT_SVC[service];
    if (this.on.call && this.on.call(service, ev, who || null)) return true;
    if (!S || this.cool[ev.k] > 0) return false; this.cool[ev.k] = 60;
    toast('📞 ' + (who && who.name ? who.name + ': ' : '') + tr('«{0}»', '“{0}”', ev.ph || S[3]) + ' ' + S[1], 3200); Sfx.play('hi'); return false;
  },
  // what this person does about this event: 'help', 'flee', 'watch', 'look' or 'pass'
  // (d: how far the person is from it; inside the danger zone everybody runs)
  pick(ag, ev, d) {
    const E = ev.E, S = E.call && EVT_SVC[E.call]; if (ev.must && d < ev.must) return 'flee'; if (!E.far) return 'look';
    if (S && ag.job.sh && ag.job.sh.kind === S[0] && ag.role !== 'k') return 'help';
    const R = Folk.R(ag.seed, 900 + ev.id, 0), f = E.w[0] * (ag.role === 'k' ? 2 : ag.role === 'o' ? 1.5 : 1) * (1.3 - ag.go), g = E.w[1] * (.5 + ag.go), p = .5 * (1.2 - ag.soc), q = R() * (f + g + p);
    return q < f ? 'flee' : q < f + g ? 'watch' : 'pass';
  },
  text(a, ev) {
    const E = ev.E, n = ev.n || E.n, S = E.call && EVT_SVC[E.call];
    return a === 'flee' ? '😱 ' + tr('убегает: {0}', 'is running away: {0}', n) : a === 'watch' ? '👀 ' + tr('смотрит: {0}', 'is watching: {0}', n) : a === 'help' ? S[1] + ' ' + tr('спешит на помощь: {0}', 'is hurrying to help: {0}', n)
      : a === 'call' ? '📞 ' + tr('вызывает {0}', 'is calling {0}', S[2]) : '';
  },
  tick(dt, p) {
    for (const k in this.cool) this.cool[k] -= dt;
    // beasts in a settlement are an event that moves with them
    if ((this.scan -= dt) <= 0 && Folk.P) {
      this.scan = .5; const P = Folk.P, near = c => Math.hypot(c.x - P.s.x, c.z - P.s.z) < P.s.R * .8 && c.y - P.y < 34;
      for (const c of Fauna.list) if (EVT_BEAST[c.it.id] && !c.own && near(c)) this.emit({ k: EVT_BEAST[c.it.id], x: c.x, z: c.z, src: c });
      for (const c of Town.cars) if (c.kind === 'dragon' && near(c)) this.emit({ k: 'monster', x: c.x, z: c.z, src: c });
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const ev = this.list[i], E = ev.E; ev.age += dt;
      if (ev.f ? ev.age > 2 && !ev.f.live : (ev.left -= dt) <= 0) { ev.dead = 1; if (ev.nb) ev.nb.inst.arms = ev.nb0; this.list.splice(i, 1); continue; }
      if (ev.f) { ev.x = ev.f.x; ev.z = ev.f.z; }
      // the neighbours of the home street who are outdoors: the same generator decides; the frightened run home, the others stop and look for a while
      if (E.far) for (const c of Town.ppl) {
        if (!c.fam || c.hide || c === ev.nb || c.ufo || c.ufoL) continue;
        const dc = Math.hypot(c.x - ev.x, c.z - ev.z);
        if (!(c.evMax >= ev.id) && dc < Math.max(ev.r, ev.must || 0) && !Life.inHouse(c.fam, c.x, c.z)) {
          c.evMax = ev.id; const ag = c.evAg || (c.evAg = { role: c.role, seed: ((c.fam.i * 16 + c.n) * 2654435761) >>> 0, go: hash2(c.fam.i, c.n, 7), soc: hash2(c.fam.i, c.n, 8), job: {} }), a = this.pick(ag, ev, dc);
          c.evW = a === 'flee' || a === 'pass' ? 0 : 5 + c.n * 1.5; c.evL = ev; if (a === 'flee') Life.flee(c, this.text('flee', ev), 0, 0, ev);
        }
        if (c.evW > 0 && c.evL === ev) { c.evW -= dt; c.pause = Math.max(c.pause, .3); c.yaw = _turn(c.yaw, Math.atan2(ev.x - c.x, ev.z - c.z), dt * 8); }
      }
      // on the home street the nearest neighbour who sees it stops and phones (the residents of settlements: see body())
      if (E.call && !ev.who && !ev.called && ev.age > 1) {
        let best = null, bd = ev.r; for (const c of Town.ppl) if (!c.hide && !c.ufo && !c.ufoL && c.inst && c.inst.hip) { const d = Math.hypot(c.x - ev.x, c.z - ev.z); if (d < bd) { bd = d; best = c; } }
        if (best) { ev.who = best; ev.dial = 3; ev.nb = best; ev.nb0 = best.inst.arms; best.inst.arms = 2; if (best.pause != null) best.pause = Math.max(best.pause, 3.2); }
      }
      if (ev.who && !ev.called && (ev.dial -= dt) <= 0) { const c = ev.who; if (ev.nb) { ev.nb.inst.arms = ev.nb0; ev.nb = null; } this.call(E.call, ev, { name: c.ag ? c.ag.full : c.name || '', ag: c.ag || null }); }
    }
  },
  // is the body inside the danger zone of an event (then it reacts even indoors: the blast reaches into the house)
  must(c) { for (const ev of this.list) if (ev.must && Math.hypot(ev.x - c.x, ev.z - c.z) < ev.must) return true; return false; },
  // one body, every frame, after the plan has put it in its place (Folk.update): notice, react, and later walk back
  body(c, st, dt, P, y) {
    let re = c.re; if (re && re.ev.dead) re = c.re = null;
    const out = st.go || !(st.v.p.sh || st.v.p.home);
    // close by people react; from further away (as far as it can be seen) they only notice it, and one of them may phone
    if (!re && (out || this.must(c))) for (const ev of this.list) { const d = Math.hypot(ev.x - c.x, ev.z - c.z); if (d < Math.max(ev.r, ev.must || 0)) { const a = d < Math.max(ev.E.r, ev.must || 0) ? this.pick(c.ag, ev, d) : 'pass'; re = c.re = { ev, a, t: 9 + c.ag.seed % 9, tx: this.text(a, ev) }; break; } }
    const o = c.ev; if (!re && !o) return;
    let tx = st.x, tz = st.z, sp = 10, arms = 0, face = null;
    if (re) {
      const ev = re.ev, E = ev.E, px = o ? o.x : c.x, pz = o ? o.z : c.z, d = Math.hypot(px - ev.x, pz - ev.z) || 1, ux = (px - ev.x) / d, uz = (pz - ev.z) / d, M = ev.must || 0;   // nobody stops inside the danger zone
      // the nearest grown-up who is not running phones the service
      if (E.call && !ev.who && !ev.called && c.ag.role !== 'k' && re.a !== 'flee' && ev.age > .6) { ev.who = c; ev.dial = 3; re.tx = this.text('call', ev); }
      if (ev.who === c && !ev.called) { tx = px; tz = pz; arms = 2; face = ev; }
      else if (re.a === 'look' || re.a === 'pass') { if (re.a === 'look') c.yaw = _turn(c.yaw, Math.atan2(ev.x - c.x, ev.z - c.z), dt * 10); if (!o) return; }
      else if (re.a === 'flee') { const D = Math.max(E.far * 2 + 12, M + 12); tx = ev.x + ux * D; tz = ev.z + uz * D; sp = 14; arms = 5; if (d >= D - 1) { arms = 0; face = ev; } }
      else if (re.a === 'help') { const D = Math.max(4, E.far * .3, M + 4); tx = ev.x + ux * D; tz = ev.z + uz * D; sp = 13; arms = d < D + 2 ? 1 : 0; face = ev; }
      else { const D = Math.max(E.far, M) + 2 + c.ag.seed % 6; tx = ev.x + ux * D; tz = ev.z + uz * D; sp = d < E.far ? 12 : 7; face = ev; if ((re.t -= dt) <= 0) { re.a = 'pass'; re.tx = ''; } }
    }
    const b = o || (c.ev = { x: c.x, z: c.z }), dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz); let moved = 0;
    if (d > .6) {
      const s = Math.min(d, sp * dt), nx = b.x + dx / d * s, nz = b.z + dz / d * s, nv = Folk.nav(P), W = nv.W, free = (x, z) => { const ix = Math.floor(x - P.ox) >> 1, iz = Math.floor(z - P.oz) >> 1; return ix < 0 || iz < 0 || ix >= W || iz >= W || nv.c[iz * W + ix] > 0; };
      if (!re || free(nx, nz)) { b.x = nx; b.z = nz; moved = 1; } else if (free(nx, b.z)) { b.x = nx; moved = 1; } else if (free(b.x, nz)) { b.z = nz; moved = 1; }
      if (moved) c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 12);
    } else if (!re || (re.a === 'pass' || re.a === 'look') && !arms) { c.ev = null; return; }   // back in the day
    if (!moved && face) c.yaw = _turn(c.yaw, Math.atan2(face.x - b.x, face.z - b.z), dt * 10);
    // the body and what it carries move over; whoever was sitting or riding gets up and goes on foot. The height is not written here:
    // the day asked it of the ground at this very place (c.fy, Folk.place) and the feet stand there. Up to build 614 this line wrote
    // the level of the town again, over a crater too: one more writer of a height, undone by Nav.keep every frame (tools/feet.test.mjs)
    const ox = b.x - st.x, oz = b.z - st.z; c.x = b.x; c.z = b.z; c.y = c.fy; c.inst.legs = 0; c.inst.arms = arms || (st.carry ? 7 : st.dog ? 6 : 0); c.gait += ((moved ? 1 : 0) - c.gait) * Math.min(1, dt * 9);
    if (c.bag && c.bag.on) { c.bag.x += ox; c.bag.z += oz; } if (c.pet && c.pet.on) { c.pet.x += ox; c.pet.z += oz; c.pet.gait = c.gait; }
    if (re && re.tx) c.say = re.tx;
  },
};
