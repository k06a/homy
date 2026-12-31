// Light brighter than white (19_glow.js, 20_hdr.js):  node tools/glow.test.mjs
// @parts PART=sdr,hdr,set,slow
// A night street with the player's car, head lights on:
//   · the mirrors of the GLSL: emit() leaves L = 1 alone and makes a lamp L^(1/2.2) in the picture at night, less by day; the SDR tone
//     curve leaves every value up to white exactly as it is; the 8-bit codes of the HDR picture bring every 1/48 step back exactly;
//   · the picture before the post pass is a float target and holds lights over white (head lamps, glowing plants);
//   · glow off (the same frame drawn again with Glow.ok false) changes only pixels near what is over white: the rest of the picture is
//     the same bit for bit, so the look of everything that does not shine is untouched; the brightest lamp ends white-ish, not clipped;
//     (the light in the air, 58_shaft.js, is left out of these frames: it lies over the whole picture and has a test of its own, air.test);
//   · the cost: frames drawn by turns with and without it (gl.finish), printed as ms per frame;
//   · hdr (WebGPU in software, Hdr.dry: into a texture, not a canvas): the HDR way is on and draws every frame; its pixels, read back from WebGPU, are the values of
//     the post pass (over white where the lamps are, the same as the ordinary picture wherever it is not over white);
//   · set (☰ → Screen and sound, the HDR setting Anton asked for on 2026-12-02): the ✨ Glow slider is one knob for every light (0: nothing
//     over white, no bloom, no HDR; 2: brighter than 1), saved; the 🌈 HDR switch turns the HDR way off and on and is saved; on a screen
//     without HDR it only says so and changes nothing;
//   · slow (HDR came on and went off half a second later on an iPhone while the switch stayed pressed, 2026-12-02; and switching
//     off by itself is not wanted at all): the hand-over of the picture has two ways and the device takes the cheaper, and HDR is
//     never switched off for speed. With a copy that costs 25 ms a frame (a fake clock that only the hand-over advances: what a
//     browser does that passes the canvas through the CPU) HDR stays on by the other way (the codes read back a frame late), and
//     that way brings exactly the values of the post pass, the right way up. With both ways slow HDR still stays on, at the cheaper
//     of the two, for as long as the player leaves the switch on. Only what cannot be shown is off, each by its name (Hdr.why): a
//     start the browser refuses (the switch of the open menu goes off by itself and the toast has the browser's words), a picture
//     lost as HDR came on, the Glow slider at zero, a screen without HDR. At every step the switch shows exactly what Hdr.lit says,
//     and "on" means a picture is shown. A picture lost on a page in the background, or long after HDR came on, is not put down
//     to HDR (Hdr.blame).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/372.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PART = process.env.PART || '';
// helpers in the page: read a target as floats, draw one frame the same way twice
const LIB = `window.rdF = (fbo, w, h) => { const gl = document.getElementById('c').getContext('webgl2'); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); const a = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; };
window.rd8 = (fbo, w, h) => { const gl = document.getElementById('c').getContext('webgl2'); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; };
window.frm = (on) => { G.Shaft.on = false; const R = G.Render, gl = document.getElementById('c').getContext('webgl2'); G.Glow.ok = on; R.frame(window.T0 || (window.T0 = performance.now()), 0); gl.finish(); G.Glow.ok = true; };
1`.replace(/\n/g, ' ');
const SCENE = [...S.start, LIB, 'car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(40, -.6)', 'cam(Math.PI / 2 + .35, -.15, .35)', 'wait:12000'];
const PAGE = `(()=>{ const out = {}, Gl = G.Glow, GL = G.GLOW, R = G.Render, rt = R.rt, gl = document.getElementById('c').getContext('webgl2');
  out.ok = Gl.ok; out.fmt = Gl.fmt()[0] === gl.RGBA16F;
  out.one = Gl.scale(1, 0); out.lampN = +Gl.scale(6, 0).toFixed(3); out.lampD = +Gl.scale(6, 1).toFixed(3);
  let id = 1; for (const v of [0, .3, .5, .99, 1]) for (const g of [0, .4, 1]) { const c = [v, v * g, v * .2], t = Gl.sdr(c); if (t.some((x, i) => x !== c[i])) id = 0; } out.toneId = id;
  { const t = Gl.sdr([3, .6, .3]); out.toneHot = t.map(x => +x.toFixed(3)); }
  let rt8 = 1; for (let k = 0; k <= GL.E * 48; k++) if (Gl.dec(Gl.enc(k / 48), 48) !== k / 48) rt8 = 0; out.codes = rt8;
  const w = rt.w, h = rt.h; let col, on, on2, off, tries = 0;
  /* on, off, on again: the world may still stream in between draws (a new tile), so only a triple whose two "on" frames agree counts */
  for (; tries < 8; tries++) { frm(true); col = rdF(rt.fbo, w, h); on = rd8(rt.fbo2, w, h); frm(false); off = rd8(rt.fbo2, w, h); frm(true); on2 = rd8(rt.fbo2, w, h); let d = 0; for (let i = 0; i < on.length; i++) if (on[i] !== on2[i]) d++; if (!d) break; }
  out.tries = tries;
  let mx = 0, at = 0, over = 0; const hot = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const m = Math.max(col[i * 4], col[i * 4 + 1], col[i * 4 + 2]); if (m > mx) { mx = m; at = i; } if (m > 1.001) { over++; hot[i] = 1; } }
  out.max = +mx.toFixed(2); out.over = over;
  let same = 0; for (let i = 0; i < on.length; i++) if (on[i] !== on2[i]) same++; out.redraw = same;
  /* pixels that differ with the glow off must lie near a pixel over white (the bloom reaches ~2^mips pixels) */
  const D = 2 << GL.mips, near = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (hot[i]) { const x = i % w, y = (i / w) | 0; for (let yy = Math.max(0, y - D); yy <= Math.min(h - 1, y + D); yy++) for (let xx = Math.max(0, x - D); xx <= Math.min(w - 1, x + D); xx++) near[yy * w + xx] = 1; }
  let diff = 0, far = 0, dark = 0; for (let i = 0; i < w * h; i++) { const d = Math.max(Math.abs(on[i * 4] - off[i * 4]), Math.abs(on[i * 4 + 1] - off[i * 4 + 1]), Math.abs(on[i * 4 + 2] - off[i * 4 + 2])); if (d) { diff++; if (!near[i]) { far++; if (on[i * 4] < off[i * 4] || on[i * 4 + 1] < off[i * 4 + 1] || on[i * 4 + 2] < off[i * 4 + 2]) dark++; } } }
  out.diff = diff; out.far = far; out.dark = dark; out.px = w * h;
  out.hotOut = [on[at * 4], on[at * 4 + 1], on[at * 4 + 2]];
  /* the cost: frames by turns */
  const t = [0, 0]; for (let r = 0; r < 12; r++) for (const s of r & 1 ? [0, 1] : [1, 0]) { const a = performance.now(); frm(!!s); t[s] += performance.now() - a; }
  out.msOn = +(t[1] / 12).toFixed(1); out.msOff = +(t[0] / 12).toFixed(1);
  return JSON.stringify(out); })()`.replace(/\n/g, ' ');
const HDR = `(()=>{ const out = {}, H = G.Hdr, R = G.Render, rt = R.rt; out.state = H.state; out.err = H.err; out.live = H.live(); out.shown = H.shown; out.frames = H.frames;
  out.ms = +(H.ms / Math.max(1, H.frames)).toFixed(2); const w = rt.w, h = rt.h; window.HW = [w, h]; H.got = null; H.grab = 1; frm(true);
  window.HC = rdF(rt.fbo, w, h); window.HO = rd8(rt.fbo2, w, h); window.HH = rd8(rt.fbo3, w, h); return JSON.stringify(out); })()`.replace(/\n/g, ' ');
const HDR2 = `(()=>{ const out = {}, H = G.Hdr, E = G.GLOW.E, [w, h] = HW; out.got = !!H.got && H.got.w === w && H.got.h === h; if (!out.got) return JSON.stringify(out);
  let mx = 0, bad = 0, sdr = 0, n = 0; for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const i = y * w + x, p = H.px(x, y);
    for (let c = 0; c < 3; c++) { const v = HH[i * 4 + c] / 255 * E, q = Math.round(v * 48) / 48; if (Math.abs(p[c] - q) > 2e-3) bad++; if (p[c] > mx) mx = p[c]; }
    if (Math.max(p[0], p[1], p[2]) < 1) { n++; for (let c = 0; c < 3; c++) if (Math.abs(p[c] - HO[i * 4 + c] / 255) > 3e-3) sdr++; } }
  out.max = +mx.toFixed(2); out.bad = bad; out.sdr = sdr; out.n = n; return JSON.stringify(out); })()`.replace(/\n/g, ' ');

const SETP = `(()=>{ const out = {}, Gl = G.Glow, GL = G.GLOW, H = G.Hdr, W = G.Walk, R = G.Render, rt = R.rt, w = rt.w, h = rt.h, hud = document.querySelector('#menu');
  H.dry = true; W.mtab = 'd'; W.menu(1);
  const sl = () => document.querySelector('#menu [data-rng=glow]'), sw = () => document.querySelector('#menu [data-act=m-hdr]');
  out.rows = !!sl() && !!sw();
  const mx = () => { frm(true); const c = rdF(rt.fbo, w, h); let m = 0; for (let i = 0; i < w * h; i++) m = Math.max(m, c[i * 4], c[i * 4 + 1], c[i * 4 + 2]); return +m.toFixed(3); };
  /* the picture against the one drawn with the glow off; on, off, on again until both "on" agree (the world may stream in between) */
  const df = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; };
  const bl = () => { let d = -1; for (let t = 0; t < 8; t++) { frm(true); const a = rd8(rt.fbo2, w, h); frm(false); const b = rd8(rt.fbo2, w, h); frm(true); if (df(a, rd8(rt.fbo2, w, h))) continue; d = df(a, b); break; } return d; };
  const set = k => { const e = sl(); e.value = GL.ks.indexOf(k); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  out.k0 = Gl.k; out.m1 = mx();
  set(0); out.kz = Gl.k; out.sz = localStorage.getItem('hsh.glow'); out.mz = mx(); out.dz = bl(); out.wz = (H.want = 2, H.wanted()); H.want = 0;
  set(2); out.k2 = Gl.k; out.m2 = mx(); out.lamp2 = +Gl.scale(6, 0).toFixed(3); out.lbl = document.querySelector('#menu [data-rv=glow]').textContent;
  set(1);
  /* the 🌈 switch on this screen (headless: no HDR): it says so and changes nothing */
  out.can = H.can(); const u0 = H.user; sw().click(); out.noScreen = H.user === u0 && !H.wanted();
  /* a screen that shows HDR (forced like ?hdr=1 but through the player's switch: want 0 with can() true) */
  H.can = () => true; H.want = 0; out.w1 = H.wanted(); W.menu(1); sw().click(); out.offU = H.user; out.offS = localStorage.getItem('hsh.hdr'); out.offW = H.wanted(); out.offOn = sw().classList.contains('on');
  sw().click(); out.onU = H.user; out.onW = H.wanted(); out.onOn = document.querySelector('#menu [data-act=m-hdr]').classList.contains('on');
  return JSON.stringify(out); })()`.replace(/\n/g, ' ');

// --- slow: the two ways of the hand-over, the governor and the switch ---
const SL0 = `(()=>{ const H = G.Hdr, W = G.Walk; H.dry = true; window.H0 = [H.scr, H.can]; H.scr = () => true; H.can = () => true; H.want = 0; localStorage.removeItem('hsh.hdrWay'); H.way = 'copy'; H.judged = 0; H.cost = {}; H.user = 0; H.set(1); W.mtab = 'd'; W.menu(1); return 1 })()`;
const SL1 = `(()=>{ const H = G.Hdr, q = H.dev.queue, out = {}; window.TT = 0; H.now = () => TT; H.cap = 4; H.go('copy'); window.SLOW = { copy: 25, read: 0 };
  const c0 = q.copyExternalImageToTexture.bind(q), w0 = q.writeTexture.bind(q);
  /* the frames of RUN only count hand-overs by the clock above, so nothing is drawn or copied in them: the hand-over waits for the picture, and a cloud machine
     draws a night picture 5 seconds. 190 frames were 20 minutes, more than the 25 of a job on a slow runner. The picture compared below is drawn whole */
  window.LEAN = 0; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const P = WebGL2RenderingContext.prototype, f = P[k]; P[k] = function (...a) { if (!LEAN) f.apply(this, a); }; }
  q.copyExternalImageToTexture = (...a) => { TT += SLOW.copy; if (!LEAN) return c0(...a); }; q.writeTexture = (...a) => { TT += SLOW.read; return w0(...a); };
  window.ST = () => { const sw = document.querySelector('#menu [data-act=m-hdr]'); return { state: H.state, way: H.way, lit: H.lit(), sw: !!sw && sw.classList.contains('on'), shown: H.shown, why: H.why(), err: H.err, user: H.user, judged: H.judged, toast: (document.querySelector('#toast') || {}).textContent || '' }; };
  window.RUN = n => { LEAN = 1; try { for (let i = 0; i < n; i++) frm(true); } finally { LEAN = 0; } return ST(); };
  out.a0 = ST(); out.mid = RUN(5); out.a = RUN(40); out.cost = H.cost.copy; out.saved = localStorage.getItem('hsh.hdrWay');
  /* the picture that went over by the 'read' way: grabbed from WebGPU; it is one of the last few frames */
  const rt = G.Render.rt, w = rt.w, h = rt.h; window.HW = [w, h]; for (let i = 0; i < 3; i++) frm(true); H.got = null; H.grab = 1; window.HHS = [rd8(rt.fbo3, w, h)]; let n = 0; while (H.grab && n++ < 8) { frm(true); HHS.push(rd8(rt.fbo3, w, h)); }
  out.grabbed = !H.grab; return JSON.stringify(out); })()`.replace(/\n/g, ' ');
const SL2 = `(()=>{ const out = {}, H = G.Hdr, E = G.GLOW.E, [w, h] = HW, sw = () => document.querySelector('#menu [data-act=m-hdr]'); out.got = !!H.got && H.got.w === w && H.got.h === h; if (!out.got) return JSON.stringify(out);
  let best = 1e9, mx = 0; for (const HH of HHS) { let bad = 0; for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const i = y * w + x, p = H.px(x, y);
    for (let c = 0; c < 3; c++) { const q = Math.round(HH[i * 4 + c] / 255 * E * 48) / 48; if (Math.abs(p[c] - q) > 2e-3) bad++; if (p[c] > mx) mx = p[c]; } } best = Math.min(best, bad); }
  out.bad = best; out.max = +mx.toFixed(2);
  /* both ways slow: it stays on, at the cheaper of the two (here the read-back is the dearer, so back to the copy), and that is settled */
  SLOW.read = 400; out.b = RUN(60); out.costs = [H.cost.copy, H.cost.read]; out.c = RUN(80); out.frames = H.frames;
  /* off by the player */
  sw().click(); out.d = RUN(2);
  /* a start the browser refuses */
  H.dev = null; H.state = 'off'; navigator.gpu.requestAdapter = async () => null; sw().click(); out.e0 = ST();
  return JSON.stringify(out); })()`.replace(/\n/g, ' ');
const SL3 = `(()=>{ const out = {}, H = G.Hdr, W = G.Walk; out.e = RUN(2); delete navigator.gpu.requestAdapter;
  /* the picture was lost with HDR on in this build */
  H.state = 'off'; H.err = ''; H.user = 1; localStorage.setItem('hsh.hdrLost', JSON.stringify(G.BUILD.n)); W.menu(1); out.f = ST();
  localStorage.setItem('hsh.hdrLost', '0'); G.Glow.setK(0); W.menu(1); out.g = ST(); G.Glow.setK(1);
  H.scr = H0[0]; H.can = H0[1]; W.menu(1); out.h = ST();
  /* a lost picture is HDR's doing only soon after it came on, on a page in view, or the third time in this build */
  H.state = 'on'; H.born = performance.now(); out.bl = [H.blame()]; H.born = performance.now() - 6e4; out.bl.push(H.blame(), H.blame(), H.blame());
  H.born = performance.now(); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); out.bl.push(H.blame()); delete document.visibilityState; H.state = 'off'; out.bl.push(H.blame());
  return JSON.stringify(out); })()`.replace(/\n/g, ' ');

const run = (steps, env) => {
  const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, ...env } });
  const err = out.split('\n').filter(l => /\[pageerror\]|\[eval error\]|\[until\] gave up/.test(l)); if (err.length) console.log(err.join('\n'));
  const r = out.split('\n').filter(l => l.startsWith('=> {')).map(l => JSON.parse(l.slice(3)));
  if (!r.length) console.log(out.split('\n').slice(-12).join('\n'));
  return r;
};
let bad = 0; const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } else console.log('ok  ', why); };
if (!PART || PART === 'sdr') {
  const [R] = run([...SCENE, PAGE]); console.log(R);
  ok(R.ok && R.fmt, 'the picture before the post pass is a float target');
  ok(R.one === 1, 'emit() leaves L = 1 alone');
  ok(Math.abs(R.lampN - Math.pow(6, 1 / 2.2)) < 1e-3, 'a lamp of 6× white is 6^(1/2.2) in the picture at night: ' + R.lampN);
  ok(R.lampD > 1 && R.lampD < R.lampN, 'by day the eye takes less of it: ' + R.lampD);
  ok(R.toneId === 1, 'the SDR tone curve leaves every value up to white as it is');
  ok(R.toneHot[0] === 1 && R.toneHot[1] > .2 && R.toneHot[1] < R.toneHot[0] && R.toneHot[2] < R.toneHot[1], 'a hot orange over white stays orange at full strength, washed a little towards white: ' + R.toneHot);
  ok(R.codes === 1, 'the 8-bit codes of the HDR picture bring every 1/48 step back exactly');
  ok(R.max > 1.5 && R.over > 20, 'lamps at night are over white in the picture: max ' + R.max + ', ' + R.over + ' pixels');
  ok(R.redraw === 0, 'the same frame drawn again after the glow-off one is the same (the comparison below is fair): ' + R.redraw + ' differ, ' + R.tries + ' retries');
  ok(R.diff > 0 && R.dark === 0, 'glow off changes only pixels near what is over white or what glows itself, and glow never darkens anything: ' + R.diff + ' differ, ' + R.far + ' of them away from light over white (glowing plants, lamp halos), ' + R.dark + ' darker');
  ok(R.diff < R.px * .35, 'and most of the picture is untouched: ' + R.diff + ' of ' + R.px);
  ok(Math.max(...R.hotOut) === 255 && Math.min(...R.hotOut) > 120, 'the brightest lamp ends near white, its hue kept: ' + R.hotOut);
  console.log(`cost: ${R.msOn} ms per frame with glow, ${R.msOff} without (software GL, ${R.px} pixels)`);
}
if (!PART || PART === 'hdr') {
  // Hdr.dry: the whole way into a WebGPU texture of its own (headless Chrome in software loses WebGL once a WebGPU canvas is presented)
  const res = run([...SCENE, '(()=>{ const H = G.Hdr; H.dry = true; H.want = 2; H.check(); return 1 })()', 'until:G.Hdr.state !== "init"', 'until:G.Hdr.frames >= 2', HDR, 'until:G.Hdr.got', HDR2], { W: '480', H: '360' }), [A, B] = res; console.log(A, B);
  ok(A.state === 'on' && A.live && A.shown, 'switched on, the HDR way is live and draws the frame: ' + A.state + ' ' + A.err);
  ok(A.frames >= 2, 'it is drawn every frame: ' + A.frames + ' so far, ' + A.ms + ' ms each on the main thread (here the copy goes through the CPU: software GL and software WebGPU share nothing)');
  ok(B.got, 'its pixels can be read back from WebGPU');
  ok(B.bad === 0, 'the WebGPU canvas holds exactly the values of the post pass: ' + B.bad + ' off');
  ok(B.max > 1.4, 'lamps are over white on the HDR canvas: ' + B.max);
  ok(B.sdr === 0 && B.n > 1000, 'wherever the HDR picture is below white it is the ordinary picture: ' + B.sdr + ' of ' + B.n + ' differ');
}
if (!PART || PART === 'set') {
  const [R] = run([...SCENE, SETP]); console.log(R);
  ok(R.rows, '☰ → Screen and sound has the ✨ Glow slider and the 🌈 HDR switch');
  ok(R.k0 === 1 && R.m1 > 1.5, 'Glow ×1 by default, lamps over white: ' + R.m1);
  ok(R.kz === 0 && R.sz === '0' && R.mz <= 1.001 && R.dz === 0 && !R.wz, 'Glow off: nothing over white (' + R.mz + '), the picture is the one without glow (' + R.dz + ' differ), no HDR even when forced, and it is saved');
  ok(R.k2 === 2 && R.m2 > R.m1 && Math.abs(R.lamp2 - Math.pow(11, 1 / 2.2)) < 1e-3 && R.lbl === '×2', 'Glow ×2: the excess over white doubles (a 6× lamp is 11^(1/2.2)), lamps brighter than at ×1: ' + R.m2 + ' > ' + R.m1);
  ok(!R.can && R.noScreen, 'on a screen without HDR the 🌈 switch only says so');
  ok(R.w1 && R.offU === 0 && R.offS === '0' && !R.offW && !R.offOn, '🌈 off on an HDR screen: the HDR way is off, the switch shows it, saved');
  ok(R.onU === 1 && R.onW && R.onOn, '🌈 on again: the HDR way is wanted again');
}
if (!PART || PART === 'slow') {
  const res = run([...SCENE, SL0, 'until:G.Hdr.state !== "init"', SL1, 'until:G.Hdr.got', SL2, 'until:G.Hdr.state !== "init"', SL3], { W: '480', H: '360' }), [A, B, C] = res; console.log(A, B, C);
  const same = (s, n) => ok(s.sw === s.lit && (!s.sw || s.state !== 'on' || s.shown), 'the switch shows what the screen shows (' + n + '): switch ' + s.sw + ', lit ' + s.lit + ', ' + s.state + (s.shown ? ', shown' : ''));
  ok(A.a0.state === 'on' && A.a0.way === 'copy' && A.a0.sw, 'switched on by the player, the copy way first');
  ok(A.mid.state === 'on' && A.mid.way === 'copy', 'the governor does not judge a way by its first frames: ' + A.mid.way);
  ok(A.a.state === 'on' && A.a.way === 'read' && A.a.shown && A.a.sw, 'a copy of 25 ms a frame: HDR stays on by the other way (it was ' + A.a.state + ' by ' + A.a.way + ', cost of the copy ' + A.cost + ' ms)');
  ok(/"read"/.test(A.saved || ''), 'and the device remembers its way for this build: ' + A.saved);
  same(A.a, 'the other way');
  ok(A.grabbed && B.got, 'the picture of the read-back way can be read from WebGPU');
  ok(B.bad === 0 && B.max > 1.4, 'it holds exactly the values of the post pass, the right way up, lamps over white: ' + B.bad + ' off, max ' + B.max);
  ok(B.b.state === 'on' && B.b.shown && B.b.sw && B.b.why === '', 'both ways slow: HDR stays on, speed is never a reason to switch it off: ' + B.b.state + ' (copy ' + B.costs[0] + ' ms, read ' + (+B.costs[1]).toFixed(1) + ' ms)');
  ok(B.b.way === 'copy' && B.b.judged === 1, 'and the cheaper of the two ways is the one that stays: ' + B.b.way);
  same(B.b, 'both slow');
  ok(B.c.state === 'on' && B.c.shown && B.c.sw && B.c.way === 'copy' && B.frames >= 80, 'it is still on 80 slow frames later, by the same way: ' + B.c.state + ' by ' + B.c.way);
  same(B.c, 'slow for long');
  ok(B.d.user === 0 && !B.d.sw && !B.d.shown, 'off by the player: off');
  same(B.d, 'off');
  ok(C.e.state === 'fail' && !C.e.sw && C.e.why === 'fail' && /no WebGPU adapter/.test(C.e.err) && C.e.toast.includes('no WebGPU adapter'), 'a start the browser refuses: off, the toast has the browser\'s words: ' + C.e.toast);
  same(C.e, 'refused');
  ok(C.f.why === 'lost' && !C.f.sw, 'the picture lost as HDR came on in this build: off, by the name "lost"'); same(C.f, 'lost');
  ok(C.g.why === 'glow' && !C.g.sw, 'Glow at zero: off, by the name "glow"'); same(C.g, 'glow');
  ok(C.h.why === 'screen' && !C.h.sw, 'a screen without HDR: off, by the name "screen"'); same(C.h, 'screen');
  ok(C.bl.join() === 'true,false,false,false,false,false', 'a lost picture counts against HDR only as it came on, never later, on a hidden page or with HDR off: ' + C.bl);
}
if (bad) { console.log(bad + ' failed'); process.exit(1); }
console.log('all ok');
