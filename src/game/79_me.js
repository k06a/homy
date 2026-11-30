// ---------- the player's own character and its editor ----------
// The character is put together from parts (PPL in build/items/96_town.mjs): build, hair, face, glasses, hat, top, bottom,
// extra, and nine colours. The look is a handful of small numbers kept on the device (store key `me`), so the same person
// walks through every world; the model is drawn from them on the spot, like the catalog items.
// The editor has no preview window: the camera turns to the character where it stands (see Walk.third), a small sheet
// steps through the parts and picks the colours, and every change is seen (and kept) at once.
const ME_PARTS = [['b', '📏'], ['h', '💇'], ['f', '🧔'], ['g', '👓'], ['t', '🧢'], ['s', '👕'], ['o', '👖'], ['x', '🎒']];
const ME_COLS = ['✋', '💇', '👕', '👖', '👟', '👁️', '🧢', '👓', '🎒'];   // the colour slots, in the order of PPL.slots
const Me = {
  q: null, it: null, on: false, el: null, slot: 2, before: null,
  // how many choices a part has
  n(k) { const P = PPL; return k === 'b' ? P.build.length : k === 'h' ? P.hair.length : k === 'f' ? P.face.length : k === 'g' ? P.glass.length : k === 't' ? P.hat.length : k === 's' ? P.top : k === 'o' ? P.bottom : P.extra.length; },
  // the look: from the device, or made once (a look of an older build was a number: the same neighbour is put together from parts)
  look() {
    if (this.q) return this.q;
    let q = store.get('me', 0);
    if (!q || typeof q !== 'object') { q = q ? this.legacy(q) : this.random(); store.set('me', q); }
    return this.q = this.fix(q);
  },
  fix(q) {
    const o = { c: [] };
    for (const [k] of ME_PARTS) o[k] = clamp(q[k] | 0, 0, this.n(k) - 1);
    if (q.b == null) o.b = 2;
    PPL.slots.forEach((s, i) => { const c = q.c && q.c[i]; o.c.push(/^#[0-9a-f]{6}$/i.test(c) ? c : s[1]); });
    return o;
  },
  random() {
    const R = RNG((Math.random() * 0x7fffffff) | 0), C = TOWN_COL, pk = k => R.int(0, this.n(k) - 1);
    return {
      b: R.pick([2, 2, 2, 2, 3, 1, 0]), h: R.chance(.06) ? 0 : R.int(1, this.n('h') - 1), f: R.chance(.25) ? pk('f') : 0, g: R.chance(.2) ? pk('g') : 0, t: R.chance(.4) ? pk('t') : 0,
      s: pk('s'), o: R.pick([0, 0, 0, 1, 2]), x: R.chance(.35) ? pk('x') : 0,
      c: [R.pick(C.skin), R.pick(C.hair), R.pick(C.top), R.pick(C.legs), R.pick(C.shoes), '#1b1b1f', R.pick(C.top), '#1b1b1f', R.pick(C.top)],
    };
  },
  // the same random draws as Life.person made for the old seed-only character
  legacy(sd) {
    const R = RNG(sd >>> 0), C = TOWN_COL, f = !R.chance(.5), skin = R.pick(C.skin), alt = R.chance(.4);
    const c = [R.chance(.75) ? skin : R.pick(C.skin), R.pick(C.hair), R.pick(C.top), R.pick(C.legs), '#3a2a22', '#1b1b1f', '#d8443c', '#1b1b1f', '#feae34'];
    if (R.chance(.5)) c[4] = R.pick(C.shoes);
    if (alt) c[6] = R.pick(C.top);
    return f ? (alt ? { b: 2, h: 3, f: 0, g: 0, t: 3, s: 0, o: 0, x: 0, c } : { b: 2, h: 2, f: 0, g: 0, t: 0, s: 0, o: 2, x: 0, c })
      : (alt ? { b: 2, h: 1, f: 2, g: 0, t: 1, s: 0, o: 0, x: 0, c } : { b: 2, h: 1, f: 0, g: 0, t: 0, s: 0, o: 0, x: 0, c });
  },
  slots() { return this.look().c.map((c, i) => [c, MAT[PPL.slots[i][2]]]); },
  // draws the model of the look (again after a part has changed: a few thousand voxels, about a millisecond)
  bake() {
    const mk = PPL.make(this.look()), it = this.it || (this.it = { i: -1, id: 'npc_me', name: '', cat: 'town', top: 'town', cul: '', emoji: '🧍', def: null, state: 2, meta: null, model: null, thumb: null });
    if (it.model) it.model.mesh.free();
    const b = bakeItem({ id: 'npc_short', meta: { name: 'Сосед', cat: 'town', emoji: '🧍', size: mk.size, slots: PPL.slots }, fn: m => pplDraw(m, mk.size, mk.o) });
    decodeItem(it, b.meta, b.chunks); it.hip = mk.hip;
    return it;
  },
  // the body of the player: the same kind of object as a neighbour (see Town.make, Life.person)
  body(p) {
    const it = this.bake(), c = Town.make(it, this.slots(), p.x, p.y, p.z, p.yaw);
    c.role = 'a'; c.sex = 'm'; c.me = true; c.inst.hip = it.hip; c.inst.legs = 0; c.inst.arms = 0;
    return c;
  },
  // a change of the look reaches the body that already walks around (shape: a part changed, not only a colour)
  apply(shape) {
    const me = Walk.me; store.set('me', this.q); VR.hc = null;
    if (!me) return;
    if (shape) { const it = this.bake(), s = it.model.size; me.rad = Math.max(s[0], s[2]) / 8; me.ht = s[1] / 4; me.inst.hip = it.hip; }
    me.inst.slots = this.slots(); instColors(me.inst);
  },

  // ---- the editor ----
  open() {
    if (this.on || VR.two || Game.state !== 'walk') return;
    const h = Walk.hud, p = Walk.p;
    if (!this.el || !this.el.isConnected) {
      const e = this.el = el('<div id="mee" class="px"></div>'); h.appendChild(e);
      for (const ev of ['pointerdown', 'pointerup', 'pointercancel']) e.addEventListener(ev, x => x.stopPropagation());
      e.addEventListener('click', x => { x.stopPropagation(); this.click(x); });
      e.addEventListener('input', x => { if (x.target.type === 'color') this.color(x.target.value, true); });
      e.addEventListener('change', x => { if (x.target.type === 'color') this.render(); });
    }
    this.on = true; this.before = JSON.stringify(this.look());
    Mouse.unlock(); if (typeof Catalog !== 'undefined') Catalog.close(); $('#menu', h).classList.add('hidden'); Walk.setMode('look');
    h.classList.add('med'); this.el.classList.remove('hidden');
    if (!Walk.me) Walk.mkMe();
    if (Walk.me && !Walk.ride && !Sit.on) {
      // the camera looks from the side with the most room (a wall behind the camera would push it into the face), then face to face
      const w = Walk.w, y = p.y + 4.5; let best = -1, yaw = p.yaw;
      for (let i = 0; i < 8; i++) { const a = p.yaw + i * Math.PI / 4, h = w.raycast(p.x, y, p.z, -Math.sin(a), .05, -Math.cos(a), 15, 0), d = (h ? h.t : 15) - (i ? .5 + Math.min(i, 8 - i) * .1 : 0); if (d > best) { best = d; yaw = a; } }
      p.yaw = yaw; p.pitch = -.06; Walk.me.yaw = yaw + Math.PI;
    }
    this.render(); Sfx.play('ui');
  },
  close() {
    if (!this.on) return; this.on = false;
    if (this.el) this.el.classList.add('hidden'); if (Walk.hud) Walk.hud.classList.remove('med');
  },
  // which colours the look really shows
  used(i) { const q = this.q; return i === 1 ? q.h > 0 || q.f > 0 : i === 6 ? q.t > 0 : i === 7 ? q.g > 0 : i === 8 ? q.x > 0 : true; },
  render() {
    const q = this.look(); if (!this.used(this.slot)) this.slot = 2;
    this.el.innerHTML = `<div class="meg">${ME_PARTS.map(([k, e]) => `<div class="mes"><button class="btn sm" data-mk="${k}" data-md="-1">◀</button><span><i>${e}</i>${q[k] + 1}/${this.n(k)}</span><button class="btn sm" data-mk="${k}" data-md="1">▶</button></div>`).join('')}</div>
      <div class="mec">${ME_COLS.map((e, i) => this.used(i) ? `<button class="btn sm${i === this.slot ? ' on' : ''}" data-ms="${i}"><span class="sw" style="background:${q.c[i]}"></span>${e}</button>` : '').join('')}</div>
      <div class="pal">${palHtml(q.c[this.slot])}</div>
      <div class="mea"><button class="btn" data-ma="rnd">🎲</button><button class="btn" data-ma="undo">↩️</button><button class="btn go" data-ma="done">${tr('✔️ Готово', '✔️ Done')}</button></div>`;
  },
  color(hex, live) { this.q.c[this.slot] = hex; this.apply(false); if (!live) this.render(); },
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, q = this.q; Sfx.play('ui');
    if (d.mk) { const n = this.n(d.mk); q[d.mk] = (q[d.mk] + +d.md + n) % n; this.apply(true); return this.render(); }
    if (d.ms != null) { this.slot = +d.ms; return this.render(); }
    if (d.col) return this.color(d.col);
    switch (d.ma) {
      case 'rnd': this.q = this.fix(this.random()); this.apply(true); this.render(); break;
      case 'undo': this.q = this.fix(JSON.parse(this.before)); this.apply(true); this.render(); break;
      case 'done': this.close(); break;
    }
  },
};
