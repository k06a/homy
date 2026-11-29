// ---------- 3D model of the house on the start screen: it can be rotated and zoomed with the fingers, and cut by floors ----------
// Room icons of the cut view are part of the scene: an emoji lies flat in the plane of the cut, over the middle of its room (a quad in the
// world, depth-tested and foreshortened like the floor plan around it), turned around the vertical so that its top points away from the camera.
const RoomMark = {
  prog: null, tex: null, col: new Map(), n: 0,
  init() {
    this.prog = compile(`#version 300 es
uniform mat4 uVP; uniform vec3 uC, uR, uU; uniform vec2 uCell; out vec2 vUV;
void main(){ vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1))*2. - 1.; vUV = vec2((uCell.x + q.x*.5 + .5)*uCell.y, .5 - q.y*.5); gl_Position = uVP*vec4(uC + uR*q.x + uU*q.y, 1.); }`, `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform float uLit; in vec2 vUV; out vec4 o;
void main(){ vec4 c = texture(uTex, vUV, -.6); if (c.a < .04) discard; o = vec4(c.rgb*uLit, c.a); }`);
    // one row of emoji, a 64 px cell each
    const es = [...new Set(Object.values(ROOM).map(d => d.e).filter(Boolean))], S = 64, cv = document.createElement('canvas'); cv.width = S * es.length; cv.height = S; this.n = es.length;
    const g = cv.getContext('2d'); g.font = `${S * .78}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    es.forEach((e, i) => { this.col.set(e, i); g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.fillText(e, i * S + S / 2, S * .54); g.restore(); });
    this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // seen at a low angle the quad is squeezed along one axis only: anisotropic filtering keeps the other one sharp
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.activeTexture(gl.TEXTURE0);
  },
  // list: [{e, x, y, z, h}], h is half the size in cells; drawn after the opaque geometry and before the glass
  draw(cam, list) {
    if (!this.prog) this.init();
    const u = this.prog.u, f = cam.f, k = Math.hypot(f[0], f[2]); if (k < 1e-4) return;
    const ux = f[0] / k, uz = f[2] / k;   // the top of an icon points away from the camera, its right side is then (-uz, ux)
    gl.useProgram(this.prog.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform1f(u.uLit, .6 + .4 * Render.day);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uTex, 4); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null); Render.blend(true);
    for (const l of list) {
      gl.uniform3f(u.uC, l.x, l.y, l.z); gl.uniform3f(u.uR, -uz * l.h, 0, ux * l.h); gl.uniform3f(u.uU, ux * l.h, 0, uz * l.h); gl.uniform2f(u.uCell, this.col.get(l.e), 1 / this.n);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    Render.blend(false);
  },
};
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
  // room icons of the cut floor: decals in the plane of the cut (see RoomMark), one over the middle of each room
  labels(c) {
    c.lbl = []; if (!c.cut || !c.world) return;
    const f = c.plan.F - c.cut, m = c.world.meta, y = GY + f * FH + 10.9;   // just under the clip plane, level with the tops of the cut walls
    for (const r of c.plan.floors[f].rooms) {
      const d = ROOM[r.type]; if (!d.e) continue;
      c.lbl.push({ e: d.e, x: m.ox + (r.x0 + r.x1) / 2 + .5, y, z: m.oz + (r.z0 + r.z1) / 2 + .5, h: clamp(Math.min(r.x1 - r.x0, r.z1 - r.z0) * .3, 3, 6.5) });
    }
  },
  // draw one 3D house model in the rectangle of its element (c.view); budget — ms for finishing meshes/light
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
    // the view distance of the world around is a setting of the start screen; both cameras share one far plane (one depth buffer)
    const far = c.land ? Math.max(1200, c.land.fogR * 2 + R0) : 1200; cam.far = far; Render.far = far; Render.fogA = c.land ? 1 : 0; Render.fogD = c.land ? c.land.fogR + R0 : 0;   // the same fog of war as in the game
    cam.update(asp); Render.sky(cam);
    // "little planet", always on here: the world bends down around the lot and hides its edge below the horizon
    const po = c.land ? { planet: 1, fogR: c.land.fogR, pc: [tx, tz], pw: Math.max(c.land.fogR * .4, .5 * Math.hypot(w.sx, w.sz) + 12) } : null;
    const clipY = c.cut ? GY + (c.plan.F - c.cut) * FH + 11 : null, L = c.land;
    // the world around the lot (the same seed as in the game): drawn by a camera raised by L.ly, because the lot sits that much higher in the world
    let cl = null;
    if (L) {
      cl = c.camL || (c.camL = new Camera()); cl.fov = cam.fov; cl.far = far; cl.eye = [cam.eye[0], cam.eye[1] + L.ly, cam.eye[2]]; cl.f = cam.f; cl.update(asp);
      L.update(tx, ty + L.ly, tz, Math.max(3, budget));
      // everything taller than the ground between the camera and the lot is cut away (giant trees across the street would hide the house)
      c.lcut = [cl.eye[0], cl.eye[2], LG + 3, Math.max(0, R0 * cp - .5 * Math.hypot(w.sx, w.sz) - 6)];
      Render.main(cl, Object.assign({ fog: .0007, cut: c.lcut, clipY: clipY == null ? null : clipY + L.ly }, po)); L.drawOpaque(cl);
    }
    Render.main(cam, Object.assign({ fog: 0, clipY, light: c.cut ? null : w }, po));
    w.drawOpaque(cam);
    const all = c.cut > 0 || c.zoom < .45, vis = this.vis; vis.length = 0;
    w.drawFurn(cam, 0, all);
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim) && (all || !inst.inside)) { const d = inst.d; if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst); }
    for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    if (c.lbl.length) { RoomMark.draw(cam, c.lbl); gl.useProgram(PM.p); }
    gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); gl.uniform1f(PM.u.uLit, 1);
    Render.blend(true); w.drawTransp(cam);
    w.drawFurn(cam, 1, all);
    for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    if (L) { Render.main(cl, Object.assign({ fog: .0007, cut: c.lcut, clipY: clipY == null ? null : clipY + L.ly }, po)); L.drawTransp(cl); }
    Render.blend(false);
    return budget;
  },
};
