// The sun's shadows from the air (tools/shade.test.mjs, the shots list of the build): helpers in the page.
//   sea()            open sea near the start with nothing between it and the sun (every point of a disc of 260 cells), into SEA0
//   over(dayT, up)   the time of day, clear weather, the first person view without the own body, and the player held `up` cells
//                    over that sea up the light from it, looking down the light: the middle of the picture is the middle of every
//                    shadow map. false while no such sea is found
//   look(name)       the frame drawn with all the maps, with the still maps only, and with the still maps reaching eight times as
//                    far along the light (Shadow.zk); the middle of the three compared
export const LIB = `window.rdF = (fbo, w, h) => { const gl = document.getElementById('c').getContext('webgl2'); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); const a = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; };
window.sea = () => { const W = G.Walk, T = W.w.T, p = window.SEAP || (window.SEAP = { x: W.p.x, z: W.p.z }), L = G.Sky.L, lh = Math.hypot(L[0], L[2]), is = (x, z) => { T.at(x, z); return !!T.sea; };
  /* nothing between the place and the sun: the land towards the sun, with the 90 cells of a giant tree on it, stays under the ray */
  const free = (x, z) => { for (let t = 0; t < 5000; t += 80) { const h = T.at(x + L[0] / lh * t, z + L[2] / lh * t); if (!T.sea && h + 90 > 61 + t * L[1] / lh) return false; } return true; };
  for (let r = 400; r < 9000; r += 200) for (let a = 0; a < 16; a++) { const x = p.x + r * Math.cos(a * Math.PI / 8), z = p.z + r * Math.sin(a * Math.PI / 8); let ok = true;
    for (let q = 0; q <= 260 && ok; q += 65) for (let b = 0; b < 8 && ok; b++) ok = is(x + q * Math.cos(b * Math.PI / 4), z + q * Math.sin(b * Math.PI / 4));
    /* …and nothing that stands (a pier, a house, a tree of the shore: up to 120 cells) near enough up the light to cast into the disc: open sea that far towards the sun, 700 cells with a low sun */
    for (let t = 60, t1 = 120 * lh / Math.max(.05, L[1]) + 260; t <= t1 && ok; t += 60) for (let b = -2; b <= 2 && ok; b++) ok = is(x + L[0] / lh * t - L[2] / lh * b * 130, z + L[2] / lh * t + L[0] / lh * b * 130);
    for (let b = 0; b < 5 && ok; b++) ok = free(x + (b ? 200 : 0) * Math.cos(b * Math.PI / 2), z + (b ? 200 : 0) * Math.sin(b * Math.PI / 2)); if (ok) return window.SEA0 = [x, z]; }
  return window.SEA0 = null; };
window.over = (dayT, up) => { const W = G.Walk, p = W.p, S = G.Sky; W.night = false; W.dayT = dayT; S.t = null; S.tick(0, dayT); G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); /* (the sea of a case is looked for from where the game began, not from where the last case left the player: from there it was another place every time, and one of them had the thin shadow of something that stands in the sea across the picture) */ if (!sea()) return 0;
  const L = S.L, D = up / L[1], y0 = 61; /* the surface of the sea: WL0 of 31_terrain.js + 1 */ window.PUT = [SEA0[0] + L[0] * D, y0 + up, SEA0[1] + L[2] * D, Math.atan2(-L[0], -L[2]), -Math.asin(L[1])];
  if (!window.HOLD) { window.HOLD = 1; const f = W.update; W.update = function (dt) { const P = PUT; p.x = P[0]; p.y = P[1] - (W.eyeY - p.y); p.z = P[2]; p.vy = 0; p.yaw = P[3]; p.pitch = P[4]; return f.apply(this, arguments); }; }
  return 1; };
window.look = (name) => { const W = G.Walk, S = G.Shadow, R = G.Render, rt = R.rt, gl = document.getElementById('c').getContext('webgl2'), w = rt.w, h = rt.h;
  const fr = () => { R.frame(window.T0 || (window.T0 = performance.now()), 0); gl.finish(); return rdF(rt.fbo, w, h); };
  for (let i = 0; i < 10; i++) fr();
  /* four frames: all the maps; the maps without what moves; the same with ranges eight times as long (every map reaches all the land under it); no maps */
  const all = fr(), c = W.casters; W.casters = function (cam, i) { if (i < 3) c.call(this, cam, i); }; const on = fr();
  S.zk = 8; S.off(); for (let i = 0; i < 6; i++) fr(); const ref = fr(), rok = S.ok; S.zk = 1; S.off(); W.casters = c; for (let i = 0; i < 6; i++) fr();
  const lum = (a, i) => a[i] * .3 + a[i + 1] * .6 + a[i + 2] * .1; let n = 0, dark = 0, min = 9, own = 9, x0 = w * .38 | 0, x1 = w * .62 | 0, y0 = h * .38 | 0, y1 = h * .62 | 0;
  /* only the texels over the sea that was looked at (the disc of 260 cells round SEA0) are compared: looking down a low sun the middle of the picture runs on for kilometres, to a shore with trees, houses and a pier whose own thin shadows a map of a longer range does not hold */
  const cam = W.cam, tf = Math.tan((cam && cam.fov || 1.2) / 2), th0 = Math.asin(G.Sky.L[1]), up = PUT[1] - 61, d0 = up / Math.tan(th0), over = (x, y) => { const th = th0 - Math.atan((y + .5 - h / 2) / (h / 2) * tf); if (th < .02) return false; const d = up / Math.tan(th), side = Math.hypot(d, up) * (x + .5 - w / 2) / (h / 2) * tf; return Math.hypot(d - d0, side) < 260; };
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (!over(x, y)) continue; const i = (y * w + x) * 4, o = Math.max(lum(on, i), 1e-4), r = o / Math.max(lum(ref, i), 1e-4), m = lum(all, i) / o; n++; if (r < .85) dark++; if (r < min) min = r; if (m < own) own = m; }
  return JSON.stringify({ name, at: SEA0.map(Math.round), n, dark, min: +min.toFixed(3), own: +own.toFixed(3), ok: S.ok && rok, Ly: +G.Sky.L[1].toFixed(3), eye: +W.eyeY.toFixed(1), w, h }); }; 1`.replace(/\n/g, ' ');
