// The viewer of the film page (?drive) looks around: mouse, touch and a headset in a real page. node tools/ridelook.test.mjs   (SHOTS=<dir>: pictures too)
// Fails when: a drag with the mouse or a finger does not turn the camera round the vehicle, or counts as a click as well; two fingers or the wheel do
// not bring it nearer; a click does not end the shot; 🥽 shows where there is no headset or does not start one; in a headset (a made-up one: two
// eyes side by side on the canvas, a head turned by the test) the eyes are not over the vehicle, do not look where the head looks, or the page
// throws; a trigger or a pinch does something in the world; the director does not get the camera back when the headset comes off.
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOTS = process.env.SHOTS;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files', '--window-size=960,540'] });
const fails = [], ok = (v, m) => { console.log(v ? 'ok  ' : 'FAIL', m); if (!v) fails.push(m); }, sleep = ms => new Promise(r => setTimeout(r, ms));
// a headset that is not there: the parts of WebXR 76_vr.js asks for
const XR = `(() => { const S = window.HEAD = { yaw: 0, pitch: 0, on: 0, ls: {} };
  const eye = x => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw), a = Math.cos(S.pitch), b = Math.sin(S.pitch); const m = new Float32Array([c, 0, -s, 0, s * b, a, c * b, 0, s * a, -b, c * a, 0, c * x, 1.6, -s * x, 1]); return m; };
  const views = () => [-.032, .032].map((x, i) => ({ eye: i ? 'right' : 'left', i, projectionMatrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.0002, -1, 0, 0, -.14, 0]), transform: { matrix: eye(x) } }));
  const frame = { getViewerPose: () => ({ transform: { matrix: eye(0) }, views: views() }), getJointPose: () => null, getPose: () => null };
  const session = { inputSources: [], renderState: {}, updateRenderState(r) { Object.assign(this.renderState, r); }, requestReferenceSpace: async () => ({}), requestAnimationFrame: f => requestAnimationFrame(t => { if (S.on) f(t, frame); }),
    addEventListener: (k, f) => { (S.ls[k] = S.ls[k] || []).push(f); }, end: async () => { S.on = 0; for (const f of S.ls.end || []) f({}); } };
  window.XRWebGLLayer = class { constructor(s, gl) { this.gl = gl; this.framebuffer = null; this.antialias = false; } get framebufferWidth() { return this.gl.drawingBufferWidth; } get framebufferHeight() { return this.gl.drawingBufferHeight; } getViewport(v) { const w = this.framebufferWidth >> 1; return { x: v.i * w, y: 0, width: w, height: this.framebufferHeight }; } };
  WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
  Object.defineProperty(navigator, 'xr', { configurable: true, value: { isSessionSupported: async k => k === 'immersive-vr', requestSession: async () => { S.on = 1; S.ls = {}; return session; } } }); })()`;
async function open(o) {
  const p = await b.newPage(); await p.setViewport({ width: 960, height: 540, hasTouch: !!o.touch }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); if (o.xr) await p.evaluateOnNewDocument(XR);
  await p.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')) + '?drive'); await p.waitForFunction(() => window.G && G.Cine.on && G.Cine.shot && document.querySelector('#ride.off'), { timeout: 900000, polling: 300 }); await sleep(1500);
  p.at = () => p.evaluate(() => { const c = G.Taxi.car, E = G.Cine.E, h = G.Cine.hold, f = G.Walk.cam.f; return { id: G.Cine.shot.id, az: h.az, el: h.el, r: h.r, dx: E[0] - c.x, dy: E[1] - c.y, dz: E[2] - c.z, f: [...f], yaw: G.Walk.p.yaw, pitch: G.Walk.p.pitch, ride: !!G.Walk.ride, vr: G.VR.mode, left: G.Cine.shot.T - G.Cine.shot.t }; });
  p.pic = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); }; return p;
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// ---- the mouse ----
{
  const p = await open({}); await p.mouse.move(400, 300); await sleep(600); ok(await p.evaluate(() => { const e = document.querySelector('#rideb'); return !e.textContent; }), 'mouse: no 🥽 where there is no headset');
  await p.mouse.down(); await p.mouse.move(404, 301); const a = await p.at(); ok(a.id !== 'own', 'mouse: a hand that trembles takes nothing'); await p.mouse.move(420, 300); const c = await p.at(); await p.mouse.move(620, 360, { steps: 8 }); await p.mouse.up(); const d = await p.at();
  ok(c.id === 'own' && d.id === 'own' && wrap(d.az - c.az) < -.9 && d.el > c.el + .2, `mouse: a drag turns the camera (${c.az.toFixed(2)} to ${d.az.toFixed(2)}, up ${c.el.toFixed(2)} to ${d.el.toFixed(2)})`); ok(d.left > 15, 'mouse: the end of a drag is no click'); await sleep(1500); await p.pic('look-mouse');
  const r0 = (await p.at()).r, until = async f => { let r; for (let i = 0; i < 40 && !f(r = (await p.at()).r); i++) await sleep(100); return r; };   // (the frame that takes the wheel comes late on a busy machine)
  await p.mouse.wheel({ deltaY: -200 }); const r1 = await until(r => r < r0 - .5); await p.mouse.wheel({ deltaY: 200 }); await p.mouse.wheel({ deltaY: 200 }); const r2 = await until(r => r > r1 + .5);
  ok(r1 < r0 - .5 && r2 > r1 + .5, `mouse: the wheel brings the camera nearer and further (${r0.toFixed(0)}, ${r1.toFixed(0)}, ${r2.toFixed(0)})`);
  await p.mouse.click(300, 200); await sleep(200); ok((await p.at()).left <= 0 || (await p.at()).id !== 'own', 'mouse: a click asks for the next view'); ok(!p.errs.length, 'mouse: no errors ' + p.errs.slice(0, 2)); await p.close();
}
// ---- fingers ----
{
  const p = await open({ touch: 1 }), cdp = await p.createCDPSession(), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  await T('touchStart', [[300, 300]]); for (let i = 1; i <= 10; i++) await T('touchMove', [[300 + i * 20, 300]]); const a = await p.at(); await T('touchEnd', []); await sleep(200); const e = await p.at(); ok(a.id === 'own' && e.id === 'own' && e.left > 15, 'touch: a finger turns the camera, and its end is no tap');
  await T('touchStart', [[400, 270], [500, 270]]); for (let i = 1; i <= 10; i++) await T('touchMove', [[400 - i * 10, 270], [500 + i * 10, 270]]); await T('touchEnd', []); await sleep(200); const c = await p.at(); ok(c.r < e.r * .6 && Math.abs(wrap(c.az - e.az)) < .05, `touch: two fingers bring it nearer (${e.r.toFixed(0)} to ${c.r.toFixed(0)}) and do not turn it`);
  await sleep(1500); await p.pic('look-touch'); await T('touchStart', [[300, 200]]); await T('touchEnd', []); await sleep(400); const d = await p.at(); ok(d.left <= 0 || d.id !== 'own', 'touch: a tap asks for the next view'); ok(!p.errs.length, 'touch: no errors ' + p.errs.slice(0, 2)); await p.close();
}
// ---- the head ----
{
  const p = await open({ xr: 1 }); await p.mouse.move(400, 300); await sleep(700); const q = await p.evaluate(() => { const e = document.querySelector('#rideb'), r = e.getBoundingClientRect(); return [e.textContent, r.x + r.width / 2, r.y + r.height / 2]; }); ok(q[0] === '🥽', 'headset: 🥽 shows'); await p.mouse.click(q[1], q[2]); await sleep(2500);
  const a = await p.at(); ok(a.vr === 'xr' && a.id === 'head', `headset: it starts (${a.vr}, ${a.id})`); ok(Math.hypot(a.dx, a.dz) < 14 && a.dy > 9 && a.dy < 20, `headset: the eye is over the vehicle (${a.dx.toFixed(1)}, ${a.dy.toFixed(1)}, ${a.dz.toFixed(1)})`); await p.pic('look-head');
  // (the turn is waited for by the frames that show it, not by the clock: drawn in software a frame takes a second)
  await p.evaluate(() => { HEAD.yaw = 1.2; HEAD.pitch = -.25; }); await p.waitForFunction(() => Math.abs(G.Walk.p.pitch + .25) < .02, { timeout: 60000, polling: 100 }).catch(() => {}); await sleep(300);
  const c = await p.at(), g = await p.evaluate(() => { const f = G.VR.eyes[0].f; return [...f]; });
  ok(Math.abs(c.pitch + .25) < .02 && Math.abs(g[1] - Math.sin(-.25)) < .03, 'headset: the eyes look down with the head'); ok(Math.abs(wrap(Math.atan2(g[0], g[2]) - c.yaw)) < .05 && Math.abs(wrap(c.yaw - a.yaw)) > .6, 'headset: the eyes turn with the head'); await sleep(300); await p.pic('look-head-side');
  await p.evaluate(() => { for (let i = 0; i < 3; i++) { for (const f of HEAD.ls.selectstart) f({ inputSource: { targetRayMode: 'gaze', handedness: i ? 'right' : 'none' }, frame: {} }); for (const f of HEAD.ls.selectend) f({ inputSource: { targetRayMode: 'gaze', handedness: i ? 'right' : 'none' }, frame: {} }); } }); await sleep(600);
  const d = await p.at(); ok(d.ride && d.id === 'head', 'headset: a pinch does nothing in the world'); ok(await p.evaluate(() => { let n = 0; const V = G.VR, R = G.Render, box = R.box; R.box = function () { n++; return box.apply(this, arguments); }; const s = V.signs ? V.signs.size : 0; return new Promise(r => setTimeout(() => { R.box = box; r(!n && !s); }, 500)); }), 'headset: no sign and no dot over the view'); const err = await p.evaluate(() => G.VR.dbg && (G.VR.dbg.err || G.VR.dbg.gl)); ok(!err, 'headset: it draws without a fault ' + (err || ''));
  await p.evaluate(() => { G.VR.session.end(); }); await sleep(800); const e = await p.at(); ok(!e.vr && e.id !== 'head', 'headset: off, and the director has the camera'); ok(!p.errs.length, 'headset: no errors ' + p.errs.slice(0, 2)); await p.close();
}
await b.close(); console.log(fails.length ? `${fails.length} FAILED` : 'ok'); process.exit(fails.length ? 1 : 0);
