// A pose that is not a number goes nowhere (Town.place, Walk.update, Sfx.hear), and an arrest never stands still without its car:
// node tools/pose.test.mjs
// @parts PART=foot,car
// Anton, build 484: in a police car the game reported "Failed to set the 'value' property on 'AudioParam': non-finite" 1192 times, once in
// every frame's draw: the height of the camera was not a number (the report printed it as 0), and nothing ever gave it one again.
// 1. the ears: a camera that is not a number does not throw, the ears stay where they were, it is told once by name;
// 2. the arrested player in the police car: the car's height (then its tilt, then its speed) is made not a number: the next frame it is
//    back at its last good pose with its springs at rest, told once with the car's name; the player, the eye and the camera stay numbers,
//    the frames go on without an error of their own, and the ride goes on;
// 3. the player on foot: a place that is not a number goes back to the last one that was, told once;
// 4. the car that carries the arrested player is destroyed on the way: another one takes them and drives on (before: handcuffed for good).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const on = k => !process.env.PART || process.env.PART.split(',').includes(k);   // @parts: foot, car
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 480, height: 320, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await page.mouse.click(240, 160); await sleep(500);   // a touch: the sound may start
  await ev(`(() => { const W = G.Walk, L = G.Law, Gd = G.Guard;
    window.num = v => typeof v === 'number' && v - v === 0;
    window.E = () => [...Gd.errs.values()].map(e => e.sys + ': ' + e.msg + ' ×' + e.n);
    window.frames = n => new Promise(done => { let i = 0; const f = () => i++ >= n ? done(1) : requestAnimationFrame(f); f(); });
    window.run = s => { for (let i = 0; i < s * 30; i++) W.update(1 / 30); return 1; };
    window.all = () => { const p = W.p, c = L.car, cam = W.cam, o = { p: [p.x, p.y, p.z, p.yaw, p.pitch], eye: W.eyeY, cam: [...cam.eye, ...cam.f, ...(cam.u || [])], car: c ? [c.x, c.y, c.z, c.yaw, c.tilt || 0, c.v, c.vy || 0] : [] };
      o.ok = [...o.p, o.eye, ...o.cam, ...o.car].every(num); return o; };
    window.jail = () => { const K = G.Ent.kinds.law; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(W.w); K.load([{ s: 3 }], 1, W.w); return 1; };
    return 1; })()`);
  // ----- 1. the ears -----
  const ears = await ev(`(() => { const S = G.Sfx, L = S.L, W = G.Walk; G.Guard.errs.clear(); S.hear({ eye: [5, 70, 9], f: [0, 0, 1], u: [0, 1, 0] }, W.w, 0); const was = [L.x, L.y, L.z, ...L.f, ...L.u]; let thrown = null;
    try { for (let i = 0; i < 5; i++) { S.hear({ eye: [5, NaN, 9], f: [0, 0, 1], u: [0, 1, 0] }, W.w, 0); S.hear({ eye: [5, 70, 9], f: [0, Infinity, 1], u: [0, 1, 0] }, W.w, 0); S.hear({ eye: [5, 70, 9], f: [0, 0, 1], u: [undefined, 1, 0] }, W.w, 0); } } catch (e) { thrown = String(e); }
    const l = S.ctx && S.ctx.listener; return { thrown, was, now: [L.x, L.y, L.z, ...L.f, ...L.u], E: E(), ctx: S.ctx ? S.ctx.state : 'none', ly: l && l.positionY ? l.positionY.value : null }; })()`);
  console.log('ears', JSON.stringify(ears));
  assert.equal(ears.thrown, null, 'a camera that is not a number does not throw in the ears');
  assert.deepEqual(ears.now, ears.was, 'the ears stay where they were'); assert.ok(ears.now.every(v => Number.isFinite(v)));
  assert.ok(ears.E.length === 3 && ears.E.every(s => /^Sfx\.hear: the ears got a pose that is not a number/.test(s)), 'told by name, once a kind: ' + ears.E);
  if (ears.ctx === 'running') assert.equal(ears.ly, 70, 'the listener of the browser kept its place');
  pass('the ears keep their place when the camera is not a number (sound ' + ears.ctx + ')');
  // ----- 3. on foot -----
  if (on('foot')) {
  const f = await ev(`(() => { const W = G.Walk, p = W.p; run(1); G.Guard.errs.clear(); const was = [p.x, p.y, p.z]; p.y = NaN; run(.2); const a = [p.x, p.y, p.z]; p.x = Infinity; run(.2); return { was, a, b: [p.x, p.y, p.z], eye: W.eyeY, E: E() }; })()`);
  console.log('on foot', JSON.stringify(f));
  assert.ok([...f.a, ...f.b, f.eye].every(v => Number.isFinite(v)), 'the player has a place again'); assert.ok(Math.hypot(f.a[0] - f.was[0], f.a[1] - f.was[1], f.a[2] - f.was[2]) < 3, 'the last one they had');
  assert.ok(f.E.length === 2 && f.E.every(s => /^Walk\.update: the player is at /.test(s)), 'told by name: ' + f.E);
  pass('a player whose place lost its number is back at the last one that was');
  }
  if (on('car')) {
  // ----- 2. the arrested player in the police car -----
  await ev('jail()'); await until('!G.Law.pend', 'the ride to the station', 240); await ev('run(3)'); await ev('frames(3)');
  const r0 = await ev('({ a: all(), st: G.Law.st, ride: !!(G.Walk.ride && G.Walk.ride.car === G.Law.car), s: G.Law.car.lg && G.Law.car.lg.s })');
  assert.ok(r0.ride && r0.st === 3 && r0.a.ok, 'on the back seat of the police car: ' + JSON.stringify(r0));
  for (const [k, v] of [['y', NaN], ['tilt', Infinity], ['v', NaN], ['yaw', NaN]]) {
    await ev(`(() => { G.Guard.errs.clear(); G.Law.car['${k}'] = ${v}; return 1; })()`); await ev('run(.5)'); await ev('frames(4)'); await ev('run(1)');
    const r = await ev('({ a: all(), E: E(), st: G.Law.st, ride: !!(G.Walk.ride && G.Walk.ride.car === G.Law.car), id: G.Walk.ride && G.Walk.ride.id })');
    console.log(k, v, JSON.stringify(r.E), JSON.stringify(r.a.car.map(x => +(+x).toFixed(2))));
    assert.ok(r.a.ok, `the car's ${k} was ${v}: the car, the player, the eye and the camera are numbers again ` + JSON.stringify(r.a));
    assert.ok(r.E.length >= 1 && r.E.every(s => /^Town\.place: car_police \(cop\): /.test(s)) && r.E.some(s => s.includes(' ' + k + ' ')), `told by the car's name and the number that was none: ` + r.E);
    assert.ok(!r.E.some(s => /^frame|AudioParam/.test(s)), 'no frame stopped: ' + r.E); assert.ok(r.ride && r.st === 3, 'the ride goes on');
  }
  await ev('run(4)'); const r1 = await ev('({ s: G.Law.car.lg && G.Law.car.lg.s, a: all() })'); assert.ok(r1.a.ok && r1.s > r0.s + 20, `the car drives on (${Math.round(r0.s)} → ${Math.round(r1.s)} cells of its way)`);
  pass('a police car whose pose lost its number goes back to its last good one, told once by name; the frames and the ride go on');
  // ----- 4. the car is destroyed on the way -----
  const w0 = await ev(`(() => { const L = G.Law, c = L.car; window.C0 = c; G.Guard.errs.clear(); G.Boom.hurt(c, 1, null, [], c.x + 4, c.z); return { gone: G.Boom.gone.has(c), st: L.st }; })()`);
  assert.ok(w0.gone, 'the police car is destroyed');
  for (let i = 0; i < 40 && !(await ev('!G.Law.pend && G.Law.car && G.Law.car !== C0 && !!G.Walk.ride')); i++) { await ev('run(.5)'); await sleep(500); }
  await ev('run(5)');
  const w1 = await ev('({ st: G.Law.st, other: !!G.Law.car && G.Law.car !== C0, ride: !!(G.Walk.ride && G.Law.car && G.Walk.ride.car === G.Law.car), v: G.Law.car ? G.Law.car.v : 0, k: G.Law.car && G.Law.car.lg && G.Law.car.lg.k, a: all(), E: E() })');
  console.log('destroyed on the way', JSON.stringify({ ...w1, a: w1.a.ok }));
  assert.ok(w1.other && w1.ride && w1.st === 3 && w1.k === 'go', 'another car takes the arrested player on to the station: ' + JSON.stringify({ ...w1, a: 0 }));
  assert.ok(w1.a.ok && w1.E.length === 0, 'without an error: ' + w1.E);
  pass('the car carrying the arrested player destroyed: another one takes them on');
  }
  await ev('frames(3)'); assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }
