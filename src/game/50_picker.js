// ---------- выбор дома: несколько 3D-моделей, каждую можно крутить и зумить пальцами ----------
const Picker = {
  root: null, cards: [], queue: [], vis: [],
  open() {
    Game.state = 'pick';
    if (!this.root) {
      this.root = el(`<div id="pick"><div class="top"><button class="btn" data-act="back">⬅️</button>
        <div class="ttl">${tr('🏘️ Выбери дом — крути 👆 и зумь 🤏', '🏘️ Pick a house — drag 👆 to rotate, pinch 🤏 to zoom')}</div><button class="btn" data-act="more">${tr('🎲 Ещё', '🎲 More')}</button></div><div class="grid"></div></div>`);
      const grid = $('.grid', this.root);
      for (let i = 0; i < 4; i++) grid.appendChild(el(`<div class="pcard"><div class="view" data-i="${i}"><div class="lbls"></div></div>
        <div class="bar"><span class="name">⏳</span><button class="btn sm" data-act="cut" data-i="${i}">${tr('🔪 Срез', '🔪 Cutaway')}</button><button class="btn sm go" data-act="pick" data-i="${i}">${tr('✅ Выбрать', '✅ Choose')}</button></div></div>`));
      $('#ui').appendChild(this.root);
      this.root.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act, c = this.cards[+b.dataset.i];
        if (a === 'back') { this.close(); Game.toStart(); }
        else if (a === 'more') this.regen();
        else if (a === 'cut' && c && c.plan) { c.cut = (c.cut + 1) % (c.plan.F + 1); c.auto = false; this.labels(c); }
        else if (a === 'pick' && c && c.world) Game.enter(c);
      });
      $$('.view', this.root).forEach(v => this.bind(v, () => this.cards[+v.dataset.i]));
    }
    this.root.classList.remove('hidden');
    this.regen();
  },
  close(keep) {
    for (const c of this.cards) if (c.world && c !== keep) c.world.free();
    this.cards = []; this.queue = [];
    if (this.root) this.root.classList.add('hidden');
  },
  bind(v, card) {
    const ptrs = new Map();
    v.addEventListener('pointerdown', e => { const c = card(); if (!c) return; v.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); c.auto = false; });
    v.addEventListener('pointermove', e => {
      const c = card(), p = ptrs.get(e.pointerId); if (!c || !p) return;
      if (ptrs.size === 1) { c.yaw -= (e.clientX - p[0]) * .008; c.pitch = clamp(c.pitch + (e.clientY - p[1]) * .006, .06, 1.5); }
      else if (ptrs.size === 2) {
        let o; for (const [id, q] of ptrs) if (id !== e.pointerId) o = q;
        const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
        if (d0 > 4 && d1 > 4) c.zoom = clamp(c.zoom * d0 / d1, .18, 2.2);
      }
      p[0] = e.clientX; p[1] = e.clientY;
    });
    const up = e => ptrs.delete(e.pointerId);
    v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
    v.addEventListener('wheel', e => { const c = card(); if (c) { c.zoom = clamp(c.zoom * Math.exp(e.deltaY * .0015), .18, 2.2); c.auto = false; } e.preventDefault(); }, { passive: false });
  },
  regen() {
    for (const c of this.cards) if (c.world) c.world.free();
    const seed = (Math.random() * 1e9) | 0, views = $$('.pcard', this.root); this.rot = seed % 5;
    const PP = this.PP = Object.assign({}, P); if (!SITES.includes(PP.site)) PP.site = SITES[(seed >>> 3) % SITES.length]; if (BIO[PP.biome] == null) PP.biome = BIOMES[(seed >>> 7) % 9 < 4 ? 0 : (seed >>> 11) % 6];
    $('.ttl', this.root).textContent = `${SITE_UI[PP.site][0]} ${SITE_UI[PP.site][1]} · ${BIOME_UI[PP.biome][0]} ${BIOME_UI[PP.biome][1]} — ${tr('выбери дом', 'pick a house')} 👆🤏`;
    this.cards = [0, 1, 2, 3].map(i => ({ i, seed: seed + i * 1013, world: null, plan: null, yaw: .6 + i * .9, pitch: .5, zoom: 1, cut: 0, auto: true, cam: new Camera(), el: views[i], view: $('.view', views[i]), lbl: [] }));
    for (const c of this.cards) { $('.name', c.el).textContent = tr('⏳ строим…', '⏳ building…'); $('.lbls', c.el).innerHTML = ''; }
    this.queue = this.cards.slice();
  },
  buildNext() {
    const c = this.queue.shift(), t = now();
    c.plan = genPlan(this.PP, c.seed, c.i, this.rot + c.i); c.world = buildHouse(c.plan, this.PP); c.world.markAll();
    const T = HTYPES[c.plan.type];
    $('.name', c.el).textContent = `${T.e} ${T.n} · ${c.plan.area} ${tr('м²', 'm²')}`;
    c.genMs = now() - t;
  },
  labels(c) {
    const box = $('.lbls', c.el); box.innerHTML = ''; c.lbl = [];
    if (!c.cut) return;
    const f = c.plan.F - c.cut, m = c.world.meta;
    for (const r of c.plan.floors[f].rooms) {
      const d = ROOM[r.type]; if (!d.e) continue;
      const s = el(`<span class="lbl">${d.e}</span>`); box.appendChild(s);
      c.lbl.push({ s, x: m.ox + (r.x0 + r.x1) / 2 + .5, y: GY + f * FH + 2, z: m.oz + (r.z0 + r.z1) / 2 + .5 });
    }
  },
  // отрисовка одной 3D-модели дома в прямоугольнике её элемента (c.view); budget — мс на достройку мешей/света
  drawCard(c, dt, budget) {
    const v = c.view.getBoundingClientRect(); if (v.width < 4 || v.height < 4) return budget;
    const asp = Render.view(v.left, v.top, v.width, v.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const w = c.world, cam = c.cam;
    if (!w) { gl.clearColor(.15, .17, .27, 1); gl.clear(gl.COLOR_BUFFER_BIT); return budget; }
    if (budget > 0 && !w.remesh(budget)) budget = 0;
    if (!w.meta.furn && Lib.done && Lib.loaded >= Lib.total) furnishWorld(w, this.PP && c.i != null ? this.PP : P);
    if (budget > 0) w.lightTick(4);
    if (c.auto) c.yaw += dt * .22;
    cam.fov = .6;
    const R0 = .5 * Math.hypot(w.sx, w.sz) / Math.tan(cam.fov / 2) * .62 * c.zoom / Math.min(1, asp * .9), cp = Math.cos(c.pitch);
    const tx = w.sx / 2, ty = GY + c.plan.F * FH * .35, tz = w.sz / 2, dx = cp * Math.sin(c.yaw), dy = Math.sin(c.pitch), dz = cp * Math.cos(c.yaw);
    cam.eye = [tx + dx * R0, ty + dy * R0, tz + dz * R0]; cam.f = [-dx, -dy, -dz];
    cam.update(asp); Render.sky(cam);
    Render.main(cam, { fog: 0, clipY: c.cut ? GY + (c.plan.F - c.cut) * FH + 11 : null, light: c.cut ? null : w });
    w.drawOpaque(cam);
    const all = c.cut > 0 || c.zoom < .45, vis = this.vis; vis.length = 0;
    w.drawFurn(cam, 0, all);
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim) && (all || !inst.inside)) { const d = inst.d; if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst); }
    for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
    Render.blend(true); w.drawTransp(cam);
    w.drawFurn(cam, 1, all);
    for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    Render.blend(false);
    for (const l of c.lbl) { const p = M4.tp(cam.vp, l.x, l.y, l.z); l.s.style.transform = `translate(-50%,-50%) translate(${((p[0] * .5 + .5) * v.width).toFixed(1)}px,${((.5 - p[1] * .5) * v.height).toFixed(1)}px)`; }
    return budget;
  },
  draw(t, dt) {
    if (this.queue.length) this.buildNext();
    Anim.tick(t);
    let budget = 10;
    for (const c of this.cards) budget = this.drawCard(c, dt, budget);
  },
};
