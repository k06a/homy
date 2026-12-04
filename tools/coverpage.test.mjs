// A tunnel is seen and lit to its end: node tools/coverpage.test.mjs      (the built index.html in headless Chrome, about four minutes)
// The picture of the rule of tools/cover.test.mjs (docs/ARCHITECTURE.md "A way under the ground keeps its light and its bore at every
// distance", src/game/35_tunnel.js Cover). A night, the eye on the axis of the longest road tunnel of the world (220 m), a third of
// its length in, no traffic. Read from the float target of the frame the game drew, round points of the side wall of the tunnel
// (the brightest of four heights; no farther than 50 m: this road has a crest there, and past it the floor hides the wall):
//   1. the lining 24, 40 and 50 m ahead is as bright as the lining 8 m ahead (within a factor of two either way). Before the rule the
//      light of the lamps ended with the light volume 16 m ahead, the exact voxels 30 m ahead (84 m on a phone), and past them the
//      picture showed the night through the mountain;
//   2. a body 40 m ahead on the carriageway is under the cover (Cover.of), one beside the eye is left to the light volume.
// Knobs: V=1, SEED, PAGE=<index.html> another build, SHOT=<file.png> the picture that was read.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), E = process.env, V = !!E.V, SEED = +(E.SEED || 20261139);
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } else if (V) console.log('  ✓ ' + m); };
{
  const { game, TOWN, LOAD } = await import('./shots/lib.mjs');
  // the eye on the axis of the longest road tunnel, f of its length in, looking along it; window.TW: the points of its wall d cells ahead
  const LIB = `window.proj = (x, y, z) => { const m = G.Walk.cam.vp, rt = G.Render.rt, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Wc = m[3] * x + m[7] * y + m[11] * z + m[15]; return Wc <= 0 ? null : [Math.round((X / Wc * .5 + .5) * rt.w), Math.round((Y / Wc * .5 + .5) * rt.h)]; };
  window.tun = f => { const W = G.Walk, p = W.p, T = W.w.T, o = G.Tunnel.find(T, 0, 0, 9000).sort((a, b) => b.t.L - a.t.L)[0], r = o.r, C = G.RD_CLS[r.cls], lane = C.md ? (C.md + 1 + C.w) / 2 : 0, wall = (C.md ? C.md + 1 : -C.w - 5) - .4;
    const at = (t, l) => { const i = Math.max(0, Math.min(r.n - 2, Math.floor(t / 16))), g = t / 16 - i, ux = r.px[i + 1] - r.px[i], uz = r.pz[i + 1] - r.pz[i], ul = Math.hypot(ux, uz) || 1; return [r.px[i] + ux * g + uz / ul * l, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * g, r.pz[i] + uz * g - ux / ul * l]; };
    const t = (o.t.i0 - .5) * 16 + o.t.L * f, a = at(t, lane), b = at(t + 48, lane); W.dayT = 1224; G.Life.h = 1; G.Sky.t = null; G.Sky.tick(0, W.dayT); p.fly = true;   /* one o'clock at night */ const put = () => { p.x = a[0]; p.z = a[2]; p.y = a[1] + 1; p.vy = 0; }; put(); p.yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); p.pitch = 0; for (let i = 0; i < 30; i++) { W.update(1 / 60); put(); }
    const Tn = G.Town; Tn.carT = 1e9; Tn.routeT = 1e9; Tn.rdN = 1e9; Tn.cars.length = 0; if (G.Fp) G.Fp.on = false;
    window.TW = { at, t, lane, wall, L: o.t.L, left: o.t.L * (1 - f) }; return 'tunnel ' + o.t.L + ' cells, class ' + r.cls; }; 1`.replace(/\n/g, ' ');
  const READ = `(()=>{ const W = G.Walk, R = G.Render, rt = R.rt, gl = document.querySelector('canvas').getContext('webgl2'), n = 5, a = new Float32Array(n * n * 4), out = { rd: 1, day: +R.day.toFixed(3), lum: {}, body: {} };
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo);
    for (const d of [40, 120, 200, 250]) { let best = -1; for (const h of [10, 13, 16, 19]) { let s = 0, k = 0; const q = TW.at(TW.t + d, TW.wall), p = proj(q[0], q[1] + h, q[2]); if (!p || p[0] < n || p[1] < n || p[0] >= rt.w - n || p[1] >= rt.h - n) continue;
      gl.readPixels(p[0] - 2, p[1] - 2, n, n, gl.RGBA, gl.FLOAT, a); for (let i = 0; i < n * n; i++) { s += .2126 * a[i * 4] + .7152 * a[i * 4 + 1] + .0722 * a[i * 4 + 2]; k++; } if (k && s / k > best) best = s / k; } out.lum[d] = +best.toFixed(4); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); out.err = gl.getError();
    if (G.Cover) for (const d of [8, 200]) { const q = TW.at(TW.t + d, TW.lane), M = new Float32Array(16); M[0] = M[5] = M[10] = M[15] = 1; M[12] = q[0]; M[13] = q[1] + 1; M[14] = q[2]; out.body[d] = G.Cover.of({ M }, W.w, W.cam.eye); }
    out.road = G.Cover ? G.Cover.byte(G.COVER.road) : 0; return JSON.stringify(out) })()`.replace(/\n/g, ' ');
  const LIT = 'until:(()=>{const w=G.Walk.w,lv=w.lv;return !!(lv&&lv.tex&&!lv.job&&!w.ltDirty)})()';
  const steps = [...game({ ...TOWN }, SEED), LIB, 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:3000', 'tun(.3)', LOAD, 'wait:15000', LOAD, 'wait:5000', LIT, 'wait:3000', READ, ...(E.SHOT ? ['shot:' + E.SHOT] : [])];
  const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...E, ...(E.PAGE ? { URL: 'file://' + path.resolve(E.PAGE) } : {}) } });
  const ln = out.split('\n').find(l => l.startsWith('=> {"rd"')); if (!ln) { console.log(out.slice(-3000)); console.log('FAIL: no measurement'); process.exit(1); }
  const r = JSON.parse(ln.slice(3)), l = r.lum; console.log(JSON.stringify(r));
  ok(r.err === 0, 'no GL error'); ok(r.day < .1, 'it is night: day ' + r.day);
  ok(l[40] > .08, 'the lining 8 m ahead is lit by the lamps of the tunnel: ' + l[40]);
  for (const d of [120, 200, 250]) ok(l[d] >= .5 * l[40] && l[d] <= 2 * l[40], `the lining ${d / 5} m ahead is as bright as the lining 8 m ahead: ${l[d]} against ${l[40]}`);
  ok(r.body[200] === r.road && r.road > 0, 'a body 40 m ahead on the carriageway is under the cover of the tunnel: ' + r.body[200]);
  ok(r.body[8] === 0, 'a body beside the eye is left to the light volume: ' + r.body[8]);
  console.log(bad ? `\n${bad} FAILED` : '\n✓ cover page'); process.exit(bad ? 1 : 0);
}
