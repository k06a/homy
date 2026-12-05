// ---------- 3D model of the house on the start screen: it can be rotated and zoomed with the fingers, and cut by floors ----------
const Picker = {
  vis: [],
  close() {},
  bind(v, card) {
    const ptrs = new Map();
    v.addEventListener('pointerdown', e => { const c = card(); if (!c) return; v.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); c.auto = false; });
    v.addEventListener('pointermove', e => {
      const c = card(), p = ptrs.get(e.pointerId); if (!c || !p) return;
      if (ptrs.size === 1) {
        c.yaw -= (e.clientX - p[0]) * .008;
        c.pitch = clamp(c.pitch + (e.clientY - p[1]) * .006, c.tp ? -.75 : .06, c.tp ? 1.35 : 1.5);
      }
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
  // Fast ~3 ms exterior-only furnishing for the start-screen turntable (doors, terrace, pool, balcony, porch);
  // full indoor room furnishing (100+ ms) is deferred until floor slicing (cut > 0), zooming inside, or entering the game.
  furnExt(w, PP) {
    const m = w.meta; if (m.furn || m.furnExt || !m.plan) return;
    m.furnExt = true; w.initOcc();
    const plan = m.plan, { W, D } = plan, ox = m.ox, oz = m.oz, R = RNG(plan.seed + 997);
    const L = id => Lib.get(id);
    const put = (it, x, y, z, r) => {
      const ins = (x > ox && x < ox + W && z > oz && z < oz + D) || (plan.wings || []).some(g => x > ox + g.x0 && x < ox + g.x1 && z > oz + g.z0 && z < oz + g.z1);
      const i = makeInst(it, x, y, z, r, null);
      i.inside = it.id.slice(0, 4) !== 'door' && ins; w.addInst(i); return i;
    };
    const add = (it, x, y, z, r) => it && w.canPlace(it, x, y, z, r, 0) ? put(it, x, y, z, r) : null;
    for (const d of m.doors || []) if (d[2] === GY + 1 || d[3] <= oz + 1 || d[3] >= oz + D - 1 || d[1] <= ox + 1 || d[1] >= ox + W - 1) add(L(d[0]), d[1], d[2], d[3], d[4]);
    if (!PP.furnish) return;
    const g = (id, x, z, r, y) => { const it = L(id), d = it && instDims(it, r || 0); return it && !yardWay(m, x, z, d[0], d[2], 0) ? add(it, x, y == null ? GY : y, z, r || 0) : null; };
    if (m.pool) {
      const p = m.pool;
      for (let i = 0; i < 2; i++) g('lounger', p.x0 + 3 + i * 6, p.z1 + 5, 0);
      g('parasol', p.x0 + 16, p.z1 + 5, 0); g('pool_ladder', p.x1 - 3, p.z0 - 1, 0);
    }
    if (m.pond) g('bench', m.pond.x0 - 1, m.pond.z0 - 6, 0);
    if (m.balc) for (const q of m.balc.large) Detail.seat({ x0: ox + q.x0, z0: oz + q.z0, x1: ox + q.x1, z1: oz + q.z1, dw: q.dw, door: q.door.map(d => [ox + d[0], oz + d[1]]) }, (id, x, z, r) => { const it = L(id); return it ? add(it, x, q.y, z, r) : null; }, (id, r) => { const it = L(id); return it ? instDims(it, r) : null; });
    if (m.terrace) {
      const t = m.terrace, y = GY + 1;
      g('bench', t.x0 + 3, t.z0 + 1, 0, y);
      const tb = g('garden_table', t.x0 + 16, t.z0 + 4, 0, y);
      if (tb) { const d = instDims(tb.it, 0), ch = L('garden_chair'); if (ch) { g('garden_chair', tb.x - ch.model.cd, tb.z + 1, 3, y); g('garden_chair', tb.x + d[0], tb.z + 1, 1, y); } }
      g('bbq_grill', t.x0 + 30, t.z0 + 1, 0, y);
    }
    if (PP.garden) {
      const free = (x, z, cw, cd) => yardFree(w, m, GY, x, z, cw, cd);
      for (const id of R.shuffle(['swing_set', 'fire_pit', 'picnic_table', 'trampoline', 'dog_house', 'well']).slice(0, 3)) {
        const it = L(id); if (!it) continue;
        for (let t = 0; t < 20; t++) { const r = R.int(0, 3), d = instDims(it, r), x = R.int(4, w.sx - d[0] - 4), z = R.int(oz + D + 6, w.sz - d[2] - 4); if (z > 4 && free(x, z, d[0], d[2]) && add(it, x, GY, z, r)) break; }
      }
    }
    const px = ox + plan.door.x + 2;
    g('lantern_post', px - 6, 4, 0); g('mailbox', px + 7, 3, 2);
  },
  ensureFullFurn(w, PP) {
    if (!w || w.meta.furn) return;
    if (w.meta.furnExt) {
      for (const b of w.fb.values()) b.mesh.free();
      w.fb.clear(); if (w.fdirty) w.fdirty.clear();
      w.insts.length = 0; if (w.occ) w.occ.fill(0);
      w.meta.furnExt = false;
    }
    furnishWorld(w, PP);
  },
  // draw one 3D house model in the rectangle of its element (c.view); budget — ms for finishing meshes/light
  drawCard(c, dt, budget) {
    const v = c.view.getBoundingClientRect(); if (v.width < 4 || v.height < 4) return budget;
    const asp = Render.view(v.left, v.top, v.width, v.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const w = c.world, cam = c.cam;
    if (!w) { gl.clearColor(.15, .17, .27, 1); gl.clear(gl.COLOR_BUFFER_BIT); return budget; }
    const t0 = now();
    if (w.dirty.size) w.remesh(28);
    const all = c.cut > 0 || c.zoom < .45;
    if (all) this.ensureFullFurn(w, UIStart.PP || P);
    else if (!w.meta.furn && !w.meta.furnExt && !w.dirty.size) this.furnExt(w, UIStart.PP || P);
    else if (!w.meta.furn && w.meta.furnExt && !w.dirty.size && (w._fWarm = (w._fWarm | 0) + 1) === 4) this.ensureFullFurn(w, UIStart.PP || P);
    const rem = Math.max(0, budget - (now() - t0));
    if (rem > 1) w.lightTick(Math.min(3, rem));
    if (c.auto) c.yaw += dt * .22;
    cam.fov = .6;
    const R0 = .5 * Math.hypot(w.sx, w.sz) / Math.tan(cam.fov / 2) * .62 * c.zoom / Math.min(1, asp * .9), cp = Math.cos(c.pitch);
    const tx = w.sx / 2, ty = GY + c.plan.F * fhOf(c.plan) * .35, tz = w.sz / 2, dx = cp * Math.sin(c.yaw), dy = Math.sin(c.pitch), dz = cp * Math.cos(c.yaw);
    cam.eye = [tx + dx * R0, ty + dy * R0, tz + dz * R0]; cam.f = [-dx, -dy, -dz];
    const far = c.land ? Math.max(1200, c.land.fogR * 2 + R0) : 1200; cam.far = far; Render.far = far; Render.fogA = 0; Render.fogD = 0;
    cam.update(asp); Render.sky(cam);
    // "little planet", always on here: the world bends down around the lot and hides its edge below the horizon
    const po = c.land ? { planet: 1, fogR: c.land.fogR, pc: [tx, tz], pw: Math.max(c.land.fogR * .4, .5 * Math.hypot(w.sx, w.sz) + 12) } : null;
    const clipY = c.cut ? GY + (c.plan.F - c.cut) * fhOf(c.plan) + 11 : null, L = c.land;
    let cl = null;
    if (L) {
      cl = c.camL || (c.camL = new Camera()); cl.fov = cam.fov; cl.far = far; cl.eye = [cam.eye[0], cam.eye[1] + L.ly, cam.eye[2]]; cl.f = cam.f; cl.update(asp);
      const ov = c.zoom > .65;
      L.noX = ov; L.noGen = ov;
      L.gaze(ov ? null : cl); // whole little-planet disc is in view; null avoids 200ms turntable lookMoved re-plans!
      L.update(tx, ty + L.ly, tz, L._idle ? 4 : 22);
      const rl = .5 * Math.hypot(w.sx, w.sz) + 6, de = Math.max(0, R0 * cp - rl);
      c.lcut = [cl.eye[0], cl.eye[2], LG + 3, de]; c.lcut2 = [tx, tz, rl, de > 1 ? .85 * (cl.eye[1] - LG - 3) / de : 0];
      Render.main(cl, Object.assign({ fog: .0007, cut: c.lcut, cut2: c.lcut2, clipY: clipY == null ? null : clipY + L.ly }, po));
      L.drawOpaque(cl);
    }
    Render.main(cam, Object.assign({ fog: 0, clipY, light: c.cut ? null : w }, po));
    w.drawOpaque(cam);
    const vis = this.vis; vis.length = 0;
    const hasFurn = w.meta.furn || w.meta.furnExt;
    if (hasFurn) {
      w.drawFurn(cam, 0, all);
      for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim) && (all || !inst.inside)) {
        const d = inst.d;
        if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst);
      }
      for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    }
    gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
    Render.blend(true); w.drawTransp(cam);
    if (hasFurn) {
      w.drawFurn(cam, 1, all);
      for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    }
    if (L) { Render.main(cl, Object.assign({ fog: .0007, cut: c.lcut, cut2: c.lcut2, clipY: clipY == null ? null : clipY + L.ly }, po)); L.drawTransp(cl); }
    Render.blend(false);
    return budget;
  },
  // Saved world preview: live 3D render from the save in paused third-person mode (world frozen at saved clock & player pose)
  drawLand(c, dt, budget) {
    const v = c.view.getBoundingClientRect(); if (v.width < 4 || v.height < 4) return;
    const asp = Render.view(v.left, v.top, v.width, v.height); gl.clear(gl.DEPTH_BUFFER_BIT);
    const L = c.land, cam = c.cam;
    if (!L) { gl.clearColor(.15, .17, .27, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }

    const p = c.p || L.meta.spawn;
    cam.fov = 84 * Math.PI / 180 * (asp < 1 ? 1.15 : 1);
    cam.near = .35;

    // Decode nearest saved furniture around the player first (<= 4 ms per frame) so the room/yard around the player appears immediately
    if (c.pend && c.pend.length) {
      const pEnd = now() + (c.firstFrame ? 6 : 3);
      c.firstFrame = false;
      let pi = 0; const keep = [];
      for (; pi < c.pend.length; pi++) {
        if (now() > pEnd) { for (; pi < c.pend.length; pi++) keep.push(c.pend[pi]); break; }
        const s = c.pend[pi], it = Lib.byId[s[0]];
        if (!it) continue;
        if (!Lib.get(s[0])) { if (it.state < 2) keep.push(s); continue; }
        L.addInst(rowInst(it, s));
      }
      c.pend = keep.length ? keep : null;
    }

    // Stream deferred far edited chunks lazily without blocking initial unpack
    if (c.pendChunks && c.pendChunks.length) {
      const cEnd = now() + 2;
      while (c.pendChunks.length && now() <= cEnd) {
        const ch = c.pendChunks.pop();
        L.brickIn(ch[0], ch[1], ch[2], ch[3]);
      }
    }

    // Third-person pivot above player's head, pulled down under low indoor ceilings and pulled forward in front of walls (Walk.third)
    const cp = Math.cos(c.pitch), dx = cp * Math.sin(c.yaw), dy = Math.sin(c.pitch), dz = cp * Math.cos(c.yaw);
    const fx = -dx, fy = -dy, fz = -dz;
    const eyeY = p.y + EYE, up = 2.6;
    const top = L.raycast(p.x, eyeY, p.z, 0, 1, 0, up + .6, 0);
    const P0 = p.x, P1 = eyeY + (top ? Math.max(0, Math.min(up, top.t - .6)) : up), P2 = p.z;

    const want = 17 * c.zoom;
    let rx = -fz, rz = fx; const rl0 = Math.hypot(rx, rz) || 1; rx /= rl0; rz /= rl0;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    const th = Math.tan(cam.fov / 2) * cam.near * 1.6 + .25, tw = th * Math.max(1, asp);
    let lim = want;
    for (let i = 0; i < 5; i++) {
      const a = i === 1 ? -tw : i === 2 ? tw : 0, b = i === 3 ? -th : i === 4 ? th : 0;
      let qx = dx * want + rx * a + ux * b, qy = dy * want + uy * b, qz = dz * want + rz * a + uz * b;
      const ql = Math.hypot(qx, qy, qz) || 1; qx /= ql; qy /= ql; qz /= ql;
      const h = L.raycast(P0, P1, P2, qx, qy, qz, ql, 0);
      if (h) lim = Math.min(lim, Math.max(0, h.t * want / ql - .45));
    }
    const dist = Math.min(want, lim);
    cam.eye = [P0 + dx * dist, P1 + dy * dist, P2 + dz * dist];
    cam.f = [fx, fy, fz];

    const far = Math.max(1200, L.fogR * 2 + dist);
    cam.far = far; Render.far = far; Render.fogA = 0; Render.fogD = 0;
    cam.update(asp);

    // Paused time-of-day sky & sun for this save
    const prevDayT = Walk.dayT, prevLT = Life.T;
    if (c.dayT != null) Walk.dayT = c.dayT;
    if (c.lifeT != null) Life.T = c.lifeT;

    const prevW = Walk.w, prevP = Walk.p, prevMe = Walk.me, prevBody = Walk.body, prevLive = Vis.live;
    try {
      Walk.w = L; Walk.p = p; Walk.me = c.me; Walk.body = dist > 3.2;
      Vis.live = false;
      Vis.set(cam, Render.rt.h / (2 * Math.tan(cam.fov / 2)), Quality.err(), 0, L);

      const fl = Math.hypot(fx, fz) || 1;
      const hasSnap = !!(L._snapGroups && L._snapGroups.size);
      const fastColdSave = !hasSnap && !(L._pendBricks && L._pendBricks.size) && !L.cols.size;
      if (fastColdSave) { L.noX = true; L.noGen = true; }
      L.gaze(cam);
      if (!hasSnap || L.dirty.size || L.gdirty.size || (L._pendBricks && L._pendBricks.size)) {
        L.update(p.x, p.y, p.z, L._idle ? 4 : 24, fx / fl, fz / fl);
      } else L._idle = true;
      L.lightTick(2);
      if (!fastColdSave && L._idle && !L._snapSaved && c.id && (!c.pend || !c.pend.length)) {
        L._snapSaved = true;
        Save.saveSnap(c.id, L);
      }
      // Materialize only saved pending rows (pets on one frame, saved cars on the next) with dt=0, then keep 100% frozen on pause
      if (c.entLoaded && L.cols.size >= 4) {
        if (!c.hydrated) {
          c.hydrated = 1;
          if (Fauna.pending) try { Fauna.update(0, p); } catch (e) {}
        } else if (c.hydrated === 1) {
          c.hydrated = 2;
          if (Town.pend) try { Town.update(0, p); } catch (e) {}
        }
      }

      Render.sky(cam);
      const ro = { fog: .0007, light: L, planet: 1, fogR: L.fogR, pc: [p.x, p.z], pw: Math.max(L.fogR * .4, 60) };
      const vis = this.vis; vis.length = 0;
      Render.main(cam, ro);
      L.drawOpaque(cam);
      let camLot = null;
      if (fastColdSave && L.lot) {
        if (L.lot.dirty.size) L.lot.remesh(20);
        camLot = c._camLot || (c._camLot = new Camera());
        camLot.fov = cam.fov; camLot.far = cam.far; camLot.near = cam.near;
        camLot.eye = [cam.eye[0], cam.eye[1] - L.ly, cam.eye[2]]; camLot.f = cam.f; camLot.update(asp);
        gl.uniformMatrix4fv(PM.u.uModel, false, c._mLot || (c._mLot = new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, L.ly, 0, 1])));
        L.lot.drawOpaque(camLot);
        gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK);
      }
      L.drawFurn(cam, 0, true);
      for (const inst of L.insts) if (inst && (inst.h || inst.it.model.anim)) {
        const d = inst.d;
        if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst);
      }
      InstBatch.begin();
      for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
      if (c.entLoaded) { Fauna.draw(cam, 0); Ufo.draw(cam, 0); PlazaLife.draw(cam); Town.draw(cam, 0); }
      else if (c.me && Walk.body) { Town.mat(c.me); drawInst(c.me.inst, 0); }
      InstBatch.flush();

      gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
      Render.blend(true);
      L.drawTransp(cam);
      if (camLot && L.lot) {
        gl.uniformMatrix4fv(PM.u.uModel, false, c._mLot);
        L.lot.drawTransp(camLot);
        gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK);
      }
      L.drawFurn(cam, 1, true);
      InstBatch.begin();
      if (c.entLoaded) { Town.draw(cam, 1); Fauna.draw(cam, 1); Ufo.draw(cam, 1); }
      else if (c.me && Walk.body) { Town.mat(c.me); drawInst(c.me.inst, 1); }
      for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
      InstBatch.flush();
      Render.blend(false);
    } finally {
      Vis.live = prevLive;
      Walk.w = prevW; Walk.p = prevP; Walk.me = prevMe; Walk.body = prevBody;
      Walk.dayT = prevDayT; Life.T = prevLT;
    }
  },
};
