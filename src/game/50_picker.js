// ---------- 3D-модель дома на стартовом экране: её можно крутить и зумить пальцами, смотреть срез по этажам ----------
const Picker = {
  vis: [],
  close() {},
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
  labels(c) {
    const box = $('.lbls', c.el); box.innerHTML = ''; c.lbl = [];
    if (!c.cut || !c.world) return;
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
    if (!w.meta.furn && Lib.done && Lib.loaded >= Lib.total) furnishWorld(w, UIStart.PP || P);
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
};
