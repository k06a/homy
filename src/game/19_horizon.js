// ---------- the horizon of the little planet: what the globe itself hides ----------
// The contract. On the little planet the picture of the world is bent: a point at the distance d from the eye is drawn lower by
// k·(d − w)² (Render.planetK gives k, the curve starts at w). A bent world has a horizon, and what lies behind it is hidden by the
// body of the globe, not by whatever land happens to be drawn in between: while the near land is still on its way, a hole in it
// must show the sky and never the land of "the other side" (reported on build 588: far levels seen through the floor).
//
// The body of the globe is the lowest level the wide surface of the world has, g, bent as everything is: the still water (WL0 − 1;
// no land and no sea lies below it), and where the basin under the cliff of the home is near, the water of that basin (WLB − 1:
// Land.hzFloor). Seen from an eye at the height E over the centre of the curve it rises to the angle a (a slope, dy/dx, negative)
// at the distance d and sinks behind it:
//     d = √(w² + (E − g) / k),   a = −2·k·(d − w)
// (the tangent from the eye to the parabola y = g − k·(t − w)²). A point farther than d whose bent height stands under the line
// of that slope from the eye is behind the globe. This is the horizon culling of globe renderers (Cesium: the smooth body under
// all terrain is the occluder, and a thing is tested against the cone of the tangents from the eye) written for the parabola this
// game bends with; the body being inside all land, the law never hides what a whole world would show (horizon.test,
// horizonpage.test).
//
// One law for every layer, and every layer asks it here:
//   · Horizon.line(k, w, E, g, o)   the line of an eye: o.d, o.a (d = 1e9: no horizon, nothing is hidden);
//   · Horizon.set(cam, centred, L)  the line of a camera, kept on it (cam.hd, cam.ha): Render.uni calls it with the curve;
//   · Horizon.hid(cam, d, y)        is the real point at the distance d and the height y behind the globe;
//   · Horizon.box(cam, dn, df, y1)  is a whole box (nearest and farthest distance, real top): Camera.boxVisible, so every
//                                   layer that culls by the frustum culls by the horizon too (far tiles, things, movers);
//   · Land.hzPast(dn, df)           the plan of the far tiles: a tile wholly behind the horizon is not made at all (32_land.js);
//   · HZ_GLSL + Horizon.uni(u, cam) the same test per pixel in a shader (uHz): the main shader (voxels, far meshes, things,
//                                   the sea sheet), the lamps (57_flare.js) and the ray horizon (33_ray.js: a ray under the
//                                   line stops at d).
// A layer that bends its picture (uPlanet, uPl) and does not ask the law is a defect: horizon.test reads the sources for it.
const HZ_FLOOR = 59;   // g of a land that says nothing: the still water of the world (WL0 − 1, 31_terrain.js; horizon.test holds the two together)
const HZ_GLSL = `uniform vec4 uHz;   // the horizon of the little planet (19_horizon.js): x the distance d, y the slope a, z and w the curve (k, w)
bool hzHid(vec3 p, vec3 eye){ float d = distance(p.xz, eye.xz); if (d <= uHz.x) return false; float b = max(0., d - uHz.w); return p.y - b*b*uHz.z - eye.y < uHz.y*d; }
`;
const Horizon = {
  on: 1,   // (a test switches the law off to see what it takes away)
  line(k, w, E, g, o) {
    o = o || {};
    if (!(k > 0) || !(E > g)) { o.d = 1e9; o.a = 0; return o; }   // a flat world, or an eye inside the globe (under water, under the ground)
    const d = Math.sqrt(w * w + (E - g) / k); o.d = d; o.a = -2 * k * (d - w); return o;
  },
  _o: { d: 1e9, a: 0 },
  // The line of a camera. centred: the eye stands on the axis of the curve (the game); a globe looked at from aside (the lot on the
  // start screen) has no one line round the eye, and nothing is hidden there. L: the land drawn, which says two things of the body.
  //   · L.hzFloor(x, z, d): the lowest level its wide surface has within d of the eye (the sea of the basin under the cliff lies
  //     40 cells lower than the sea of the world: a body at the level of the world there cut a band of sky under a far shore).
  //   · L.lodQ(d): its far levels stand on coarse steps, a surface of a level with steps of q cells is drawn up to q lower than it
  //     is (Land.lodData), so the body lies under the lowest step of the coarsest level drawn nearer than the horizon.
  // A lower body has its horizon farther, hence the rounds.
  floor(g, q) { return Math.min(g, Math.floor(g / q) * q + 1); },
  set(cam, centred, L) {
    let o = null;
    if (this.on && centred && cam.bk > 0) {
      let q = 1, g = HZ_FLOOR; const e = cam.eye; o = this._o;
      for (let i = 0; i < 4; i++) {
        this.line(cam.bk, cam.bw, e[1], this.floor(g, q), o);
        const n = L && L.lodQ ? L.lodQ(o.d) : 1, f = L && L.hzFloor ? L.hzFloor(e[0], e[2], o.d) : HZ_FLOOR; if (n <= q && f >= g) break; q = Math.max(q, n); g = Math.min(g, f);
      }
    }
    cam.hd = o ? o.d : 1e9; cam.ha = o ? o.a : 0;
    if (L) { if (o) L.hzCam = cam; else if (L.hzCam === cam) L.hzCam = null; }
  },
  // the horizon line for a camera looking at the lot from aside (the start screen preview)
  setPreview(cam, pc, fogR, L) {
    if (!this.on || !(cam.bk > 0)) { cam.hd = 1e9; cam.ha = 0; return; }
    const e = cam.eye, off = Math.hypot(e[0] - pc[0], e[2] - pc[1]);
    const o = this.line(cam.bk, cam.bw, e[1], HZ_FLOOR, this._o);
    cam.hd = (o.d < 1e9 ? o.d + off : (fogR || 140) * 1.05);
    cam.ha = -2 * cam.bk * Math.max(0, cam.hd - off - cam.bw);
    if (L) L.hzCam = cam;
  },
  hid(cam, d, y) { if (!(d > cam.hd)) return false; const b = Math.max(0, d - cam.bw); return y - b * b * cam.bk - cam.eye[1] < cam.ha * d; },
  // a box: dn, df — the nearest and the farthest distance of it from the eye, y1 — its real top. Its highest slope is that of the
  // top at the near side when it stands over the eye level, at the far side when under
  box(cam, dn, df, y1) { if (!(dn > cam.hd)) return false; const b = Math.max(0, dn - cam.bw), num = y1 - b * b * cam.bk - cam.eye[1]; return num / (num > 0 ? dn : df) < cam.ha; },
  uni(u, cam) { if (u.uHz) gl.uniform4f(u.uHz, cam.hd == null ? 1e9 : cam.hd, cam.ha || 0, cam.bk || 0, cam.bw || 0); },
};
