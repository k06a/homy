// ---------- 3D model of the house on the start screen: it can be rotated and zoomed with the fingers, and cut by floors ----------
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
  // draw one 3D house model in the rectangle of its element (c.view); budget — ms for finishing meshes/light
  drawCard(c, dt, budget) {
    const v = c.view.getBoundingClientRect(); if (v.width < 4 || v.height < 4) return budget;
    const asp = Render.view(v.left, v.top, v.width, v.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const w = c.world, cam = c.cam;
    if (!w) { gl.clearColor(.15, .17, .27, 1); gl.clear(gl.COLOR_BUFFER_BIT); return budget; }
    if (budget > 0 && !w.remesh(budget)) budget = 0;
    // the furniture is real from the first frame: the models this house needs are drawn out of turn (Lib.get), the rest of the library follows
    if (!w.meta.furn) furnishWorld(w, UIStart.PP || P);
    if (budget > 0) w.lightTick(4);
    if (c.auto) c.yaw += dt * .22;
    cam.fov = .6;
    const R0 = .5 * Math.hypot(w.sx, w.sz) / Math.tan(cam.fov / 2) * .62 * c.zoom / Math.min(1, asp * .9), cp = Math.cos(c.pitch);
    const tx = w.sx / 2, ty = GY + c.plan.F * fhOf(c.plan) * .35, tz = w.sz / 2, dx = cp * Math.sin(c.yaw), dy = Math.sin(c.pitch), dz = cp * Math.cos(c.yaw);
    cam.eye = [tx + dx * R0, ty + dy * R0, tz + dz * R0]; cam.f = [-dx, -dy, -dz];
    // the view distance of the world around is a setting of the start screen; both cameras share one far plane (one depth buffer)
    if (c.land) c.land.fogR = Math.min(Quality.view() * (navigator.webdriver ? 1 : RayFar.on ? 3 : 1), navigator.webdriver ? 1250 : 12000);
    const far = c.land ? Math.max(1200, c.land.fogR * 2 + R0) : 1200; cam.far = far; Render.far = far; Render.fogA = 0; Render.fogD = 0;   // the little planet hides the edge of the world, as in the game: no fog
    cam.update(asp); Render.sky(cam);
    // "little planet", always on here: the world bends down around the lot and hides its edge below the horizon
    const po = c.land ? { planet: 1, fogR: c.land.fogR, pc: [tx, tz], pw: Math.max(c.land.fogR * .4, .5 * Math.hypot(w.sx, w.sz) + 12) } : null;
    const clipY = c.cut ? GY + (c.plan.F - c.cut) * fhOf(c.plan) + 11 : null, L = c.land;
    // the world around the lot (the same seed as in the game): drawn by a camera raised by L.ly, because the lot sits that much higher in the world
    let cl = null;
    if (L) {
      cl = c.camL || (c.camL = new Camera()); cl.fov = cam.fov; cl.far = far; cl.eye = [cam.eye[0], cam.eye[1] + L.ly, cam.eye[2]]; cl.f = cam.f; cl.update(asp);
      L.gaze(cl); L.update(tx, ty + L.ly, tz, Math.max(3, budget));   // (the camera before the update: what it sees is made first, LOOK)
      // everything taller than the ground between the camera and the lot is cut away (giant trees across the street would hide the house)
      // only what rises above the line of sight from the camera to the near edge of the lot: a neighbour's house a little way off stays whole
      const rl = .5 * Math.hypot(w.sx, w.sz) + 6, de = Math.max(0, R0 * cp - rl);
      c.lcut = [cl.eye[0], cl.eye[2], LG + 3, de]; c.lcut2 = [tx, tz, rl, de > 1 ? .85 * (cl.eye[1] - LG - 3) / de : 0];
      const lo = Object.assign({ fog: .0007, cut: c.lcut, cut2: c.lcut2, clipY: clipY == null ? null : clipY + L.ly }, po);
      Render.main(cl, lo); L.drawOpaque(cl);
      if (RayFar.on && L.inf) { RayFar.draw(L, cl, lo); gl.useProgram(PM.p); }
    }
    Render.main(cam, Object.assign({ fog: 0, clipY, light: c.cut ? null : w }, po));
    w.drawOpaque(cam);
    const all = c.cut > 0 || c.zoom < .45, vis = this.vis; vis.length = 0;
    w.drawFurn(cam, 0, all);
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim) && (all || !inst.inside)) { const d = inst.d; if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst); }
    for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
    Render.blend(true); w.drawTransp(cam);
    w.drawFurn(cam, 1, all);
    for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    if (L) { Render.main(cl, Object.assign({ fog: .0007, cut: c.lcut, cut2: c.lcut2, clipY: clipY == null ? null : clipY + L.ly }, po)); L.drawTransp(cl); }
    Render.blend(false);
    return budget;
  },
  // a saved world in the same rectangle: the lot is part of the land here (edits and furniture as they were saved), the camera circles the lot
  drawLand(c, dt, budget) {
    const v = c.view.getBoundingClientRect(); if (v.width < 4 || v.height < 4) return;
    const asp = Render.view(v.left, v.top, v.width, v.height); gl.clear(gl.DEPTH_BUFFER_BIT);
    const L = c.land, cam = c.cam;
    if (!L) { gl.clearColor(.15, .17, .27, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const lot = L.lot; if (c.auto) c.yaw += dt * .22; cam.fov = .6;
    const R0 = .5 * Math.hypot(lot.sx, lot.sz) / Math.tan(cam.fov / 2) * .62 * c.zoom / Math.min(1, asp * .9), cp = Math.cos(c.pitch);
    const tx = lot.sx / 2, ty = LG + (L.meta.nf || 2) * (L.meta.fh || FH) * .35, tz = lot.sz / 2, dx = cp * Math.sin(c.yaw), dy = Math.sin(c.pitch), dz = cp * Math.cos(c.yaw);
    cam.eye = [tx + dx * R0, ty + dy * R0, tz + dz * R0]; cam.f = [-dx, -dy, -dz];
    L.fogR = Math.min(Quality.view() * (navigator.webdriver ? 1 : RayFar.on ? 3 : 1), navigator.webdriver ? 1250 : 12000);
    const far = Math.max(1200, L.fogR * 2 + R0); cam.far = far; Render.far = far; Render.fogA = 0; Render.fogD = 0;
    cam.update(asp); Render.sky(cam);
    L.gaze(cam); L.update(tx, ty, tz, Math.max(3, budget));
    // the furniture of the save, as soon as its models are there
    if (c.pend && c.pend.length) c.pend = c.pend.filter(s => { const it = Lib.byId[s[0]]; if (!it) return false; if (!Lib.get(s[0])) return it.state < 2; L.addInst(rowInst(it, s)); return false; });
    // what stands between the camera and the lot is cut away, as around a new house (see drawCard)
    const rl = .5 * Math.hypot(lot.sx, lot.sz) + 6, de = Math.max(0, R0 * cp - rl);
    c.lcut = [cam.eye[0], cam.eye[2], LG + 3, de]; c.lcut2 = [tx, tz, rl, de > 1 ? .85 * (cam.eye[1] - LG - 3) / de : 0];
    const ro = { fog: .0007, cut: c.lcut, cut2: c.lcut2, planet: 1, fogR: L.fogR, pc: [tx, tz], pw: Math.max(L.fogR * .4, .5 * Math.hypot(lot.sx, lot.sz) + 12) }, vis = this.vis; vis.length = 0;
    Render.main(cam, ro); L.drawOpaque(cam); L.drawFurn(cam, 0, true);
    if (RayFar.on && L.inf) { RayFar.draw(L, cam, ro); gl.useProgram(PM.p); }
    for (const inst of L.insts) if (inst && (inst.h || inst.it.model.anim)) { const d = inst.d; if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst); }
    for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
    Render.blend(true); L.drawTransp(cam); L.drawFurn(cam, 1, true);
    for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    Render.blend(false);
  },
};
