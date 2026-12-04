// ---------- who is it: the card of a resident and the "follow" camera ----------
// A tap on one of the townsfolk opens a card: who they are (name, age, family, home, job, friends, hobbies), what they are doing now
// and the plan of their whole day (see 77_folk.js: it is the same plan they really walk). 👁 makes the camera follow them: the player
// flies behind as an observer and can look around; ⏩ runs the clock eight times faster to watch a whole day in a minute.
// Nothing is kept: a person is found again by the settlement and the number, and where they are follows from the clock.
const Who = {
  el: null, P: null, ag: null, on: false, fast: false, t: 0, hold: 0, tg: null, fly0: false, d: 20,
  open(P, ag) {
    if (!ag) return; this.P = P; this.ag = ag;
    if (!this.el || !this.el.isConnected) {
      const e = this.el = el('<div id="who"></div>'); (Walk.hud || $('#ui')).appendChild(e);
      for (const ev of ['pointerdown', 'pointerup', 'pointercancel', 'click']) e.addEventListener(ev, x => { x.stopPropagation(); this.hold = ev === 'pointerdown' ? 1.5 : 0; if (ev !== 'click') return; const b = x.target.closest('[data-who]'); if (b) this.act(b.dataset.who); });
    }
    this.el.classList.remove('hidden'); this.t = 0; this.draw();
  },
  close() { this.follow(false); this.ag = null; if (this.el) this.el.classList.add('hidden'); },
  act(a) {
    if (a === 'x') this.close();
    else if (a === 'f') this.follow(!this.on);
    else if (a === 't') { this.fast = !this.fast; this.draw(); }
    else { const b = this.ag.fam ? this.ag.fam.mem[+a] : this.P.folk[+a]; if (b) { this.ag = b; this.tg = null; this.draw(); } }   // a relative or a friend: their card (and the camera goes to them)
  },
  follow(on) {
    const p = Walk.p; if (on === this.on) return; if (!p) { this.on = false; return; }
    if (on) { if (Walk.ride) { toast(tr('Сначала выйдите из машины', 'Leave the vehicle first')); return; } Sit.end(); this.fly0 = p.fly; this.tg = null; p.pitch = -.3; }
    else { p.fly = this.fly0; this.fast = false; }
    this.on = on; this.draw();
  },
  draw() {
    const P = this.P, ag = this.ag, e = this.el; if (!ag || !e) return; if (ag.fam) return this.drawN();
    const D = Folk.dayN(), h = Life.h, day = Folk.day(P, ag, D), J = ag.job, hh = ag.hh, link = a => `<a data-who="${a.i}">${esc(a.name)}</a>`;
    const kin = hh.mem.filter(m => m !== ag).map(link).join(', '), fr = ag.fr.filter(f => f.hh !== hh).map(a => `<a data-who="${a.i}">${esc(a.full)}</a>`).join(', ');
    const hob = [...new Set(ag.hob)].map(id => FOLK_DO[id].e).join(' ');
    let k = -1; for (let i = 0; i < day.V.length; i++) if (day.V[i].dep <= h) k = i;
    const rows = day.V.map((v, i) => `<div class="${i < k ? 'wp' : i === k ? 'wc' : ''}"><i>${Folk.hm(v.s)}</i>${esc(sexed(ag.sex, v.tx))}${v.hm ? '' : ' · ' + esc(Folk.plName(v.p))}</div>`).join('');
    e.innerHTML = `<div class="wh"><b>${ag.role === 'k' ? (ag.sex === 'f' ? '👧' : '👦') : ag.role === 'o' ? (ag.sex === 'f' ? '👵' : '👴') : ag.sex === 'f' ? '👩' : '👨'} ${esc(ag.full)}, ${ag.age}</b><button class="xb" data-who="x"><i class="xx"></i></button></div>
      <div class="wj">${J.e0} ${esc(sexed(ag.sex, J.t))}${J.sh ? ' · ' + esc(Venue.name(J.sh.kind)) + (J.k === 'staff' ? ' ' + Folk.hm(J.s + .12) + '–' + Folk.hm(J.e - .05) + (J.off != null ? ' · ' + tr('выходной: {0}', 'day off: {0}', FOLK_DAYS[J.off]) : '') : '') : J.pl && J.pl.home !== hh ? ' · ' + esc(Folk.plName(J.pl)) : ''}</div>
      <div class="wj">🏡 ${esc(P.s.name)}${P.zones ? ', ' + esc(P.zones[hh.home.zn].nm) : ''}, ${tr('дом {0}', 'house {0}', hh.no)}${kin ? ' · ' + tr('семья: ', 'family: ') + kin : ''}${hh.dog ? ' · 🐕 ' + esc(hh.dog.name) : ''}</div>
      ${fr ? `<div class="wj">🤝 ${fr}</div>` : ''}${hob || ag.bike ? `<div class="wj">${tr('Любит: ', 'Likes: ')}${hob}${ag.bike ? ' 🚲' : ''}</div>` : ''}${hh.car ? `<div class="wj">🚗 ${hh.car.drv === ag ? tr('Водит машину семьи', 'Drives the family car') : tr('Машину семьи водит {0}', 'The family car is driven by {0}', esc(hh.car.drv.name))}</div>` : ''}
      ${Mind.card(ag)}<div class="wn">${esc(sexed(ag.sex, Folk.say(P, ag)))}</div>
      <div class="wd">${FOLK_DAYS[day.wd]} · 🕗 ${Life.time()}</div><div class="wl">${rows}</div>
      <div class="wb"><button data-who="f" class="${this.on ? 'on' : ''}">👁 ${this.on ? tr('Отпустить', 'Stop') : tr('Следовать', 'Follow')}</button>${this.on && Net.admin() ? `<button data-who="t" class="${this.fast ? 'on' : ''}">⏩ ×8</button>` : ''}</div>`;
    const cur = e.querySelector('.wc'); if (cur) cur.parentNode.scrollTop = cur.offsetTop - cur.parentNode.offsetTop - 34;
  },
  // a neighbour of the home street (76_life.js). They live step by step, not by a plan of the day, so the card shows the steps
  // of what they are up to now and what everybody else in the family is doing
  drawN() {
    const a = this.ag, f = a.fam, e = this.el, ico = m => m.role === 'k' ? (m.sex === 'f' ? '👧' : '👦') : m.role === 'o' ? (m.sex === 'f' ? '👵' : '👴') : m.sex === 'f' ? '👩' : '👨';
    const rows = []; let last = a.say; for (const s of a.steps) { const t = typeof s.say === 'string' ? s.say : ''; if (t && t !== last) { rows.push(t); last = t; } }
    const kin = f.mem.filter(m => m !== a).map(m => `<div><a data-who="${m.n}">${ico(m)} ${esc(m.name)}</a> ${esc(sexed(m.sex, m.say || ''))}</div>`).join('');
    e.innerHTML = `<div class="wh"><b>${ico(a)} ${esc(a.name)} (${esc(f.sur)})</b><button class="xb" data-who="x"><i class="xx"></i></button></div>
      <div class="wj">🏡 ${tr('Соседи по вашей улице', 'Neighbours of your street')}${f.dog ? ' · 🐕 ' + esc(f.dog.name) : ''}</div>
      ${Mind.card(a)}<div class="wn">${esc(sexed(a.sex, a.say || tr('дома', 'is at home')))}</div>
      <div class="wd">🕗 ${Life.time()}${rows.length ? ' · ' + tr('дальше', 'next') : ''}</div>${rows.length ? `<div class="wl">${rows.map(t => `<div>${esc(sexed(a.sex, t))}</div>`).join('')}</div>` : ''}
      ${kin ? `<div class="wd">${tr('Семья сейчас', 'The family now')}</div><div class="wl">${kin}</div>` : ''}
      <div class="wb"><button data-who="f" class="${this.on ? 'on' : ''}">👁 ${this.on ? tr('Отпустить', 'Stop') : tr('Следовать', 'Follow')}</button></div>`;
  },
  // every frame, before the camera is set: keep the card fresh and, while following, fly the player behind the person
  tick(dt, p) {
    const ag = this.ag; if (!ag) return;
    if (ag.fam ? Life.fams.get(ag.fam.i) !== ag.fam : Folk.P !== this.P) return this.close();   // the player left the settlement (or the street)
    if ((this.hold -= dt) > 0) this.t = .2; else if ((this.t -= dt) <= 0) { this.t = .5; this.draw(); }   // not under a finger: a tap needs the same button on both ends
    if (!this.on) return;
    if (Walk.ride || Math.hypot(Walk.joy[0], Walk.joy[1]) > .5) return this.follow(false);   // the stick takes the player back
    if (this.fast && Net.admin()) { const q = dt * 7 * Walk.tk; Life.clock(q); Walk.dayT = ((Walk.dayT || 0) + q) % CYC_S; }   // ×8 of the pace the clock runs at
    // the point to look at: the body if there is one, otherwise the place where the person is (a door they went into)
    const c = ag.fam ? ag : Folk.act.get(ag.i), q = c ? [c.x, c.z] : Folk.where(this.P, ag), y = (c ? c.y : this.P.y) + 5, T = this.tg || (this.tg = [q[0], y, q[1]]), k = Math.hypot(q[0] - T[0], q[1] - T[2]) > 60 ? 1 : 1 - Math.exp(-dt * 8);
    T[0] += (q[0] - T[0]) * k; T[1] += (y - T[1]) * k; T[2] += (q[1] - T[2]) * k;
    // the eye: behind the look direction, pulled in by walls
    const cp = Math.cos(p.pitch), fx = cp * Math.sin(p.yaw), fy = Math.sin(p.pitch), fz = cp * Math.cos(p.yaw), w = Walk.w, hit = w.raycast(T[0], T[1], T[2], -fx, -fy, -fz, this.d, 0), d = hit ? Math.max(1.5, hit.t - .6) : this.d;
    p.fly = true; p.vy = 0; p.x = T[0] - fx * d; p.z = T[2] - fz * d; p.y = T[1] - fy * d - EYE; Walk.eyeY = p.y + EYE;
  },
};
