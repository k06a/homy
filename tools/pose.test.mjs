// A pose that is not a number goes nowhere (Town.place, Walk.update, Sfx.hear), and an arrest never stands still without its car:
// node tools/pose.test.mjs
// @parts PART=foot,call,car
// Anton, build 484: in a police car the game reported `Failed to set the 'value' property on 'AudioParam': non-finite` 1192 times, once in
// every frame's draw: the height of the camera was not a number (the report printed it as 0), and nothing ever gave it one again.
// 1. the ears: a camera that is not a number does not throw, the ears stay where they were, it is told once by name;
// 2. the arrested player in the police car: the car's height (then its tilt, then its speed) is made not a number: the next frame it is
//    back at its last good pose with its springs at rest, told once with the car's name; the player, the eye and the camera stay numbers,
//    the frames go on without an error of their own, and the ride goes on;
// 3. the player on foot: a place that is not a number goes back to the last one that was, told once;
// 4. the car that carries the arrested player is destroyed on the way: another one takes them and drives on (before: handcuffed for good).
// 5. Build 509, the whole suite on main: the same car with a speed that was not a number said `x NaN, y NaN, z NaN, yaw NaN, tilt NaN` 32
//    times and its ride ended: the step read the speed before place() at its end looked, so the place along the way was not a number
//    for good and counted as arrived. Now the vehicle is asked where its step begins (Town.whole): told once, by the number that was
//    none, nothing in the vehicle is made from it (nans()), and the same holds for every other vehicle of the town, whoever drives it.
// 6. Where the number came from (the police car of build 484 and every driver's car since): the name c.bw was the rate of the body's
//    roll for the springs (Susp, Roll) and the block that stopped the car for Occ.keep, Town.ahead and the taxi. A driver's car stopped
//    at a block carried a list where the springs read a number: its roll, its height and its speed were no numbers one frame later, and
//    the taxi read the springs' number as its block (no way round it was ever found). The block has its own name now (c.wbk):
//    a) read without running: no line of the game gives a list, an object or words to a name of the pose;
//    b) the list of a block written where the springs read their rate (as Occ.keep did): told once by that name, nothing made from it.
// 7. Anton, build 566: a fire engine on a call said `car_fire (call): y NaN, tpd NaN is not a number` and then `y NaN` in every frame
//    (414 times in half a minute). The same kind of cause as 6: the name c.rl was the way of the call along the roads (Town.dispatch,
//    build 239) and, since the tumble (78_roll.js), the record of a body that went over. From the moment the way was found the body
//    "tumbled" with a way for its record: no speed in it, so its height was no number, the gate put it back, the next frame again.
//    The way of a call has names of its own now (c.cwy, c.cwb, c.cwV), and what the gate puts back is on its wheels again:
//    a) read without running: the records of the body (c.rl the tumble, c.sg the springs) are made by the body's own files; elsewhere
//       they are only taken away (null);
//    b) a call from one road of the town to another: the way is found, the engine drives it on its wheels and says nothing;
//    c) a tumble whose record lost its numbers: told once, the engine stands on its wheels, the next frames say nothing.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// ----- 6a. the names of the pose hold numbers only (read without running) -----
{ const fs = await import('node:fs'), dir = path.join(ROOT, 'src/game'), bad = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => { for (const m of l.matchAll(/\b(?:c|car|u|q|o)\.(tilt|bank|jy|vy|tw|bw)\s*=\s*[\[{'"`]/g)) bad.push(`${f}:${i + 1} ${m[0]}`); });
  assert.deepEqual(bad, [], 'a name of the pose is given a list, an object or words (one name, one meaning: the springs read it as a number)');
  console.log('ok the names of the pose are given numbers only');
  // ----- 7a. the records of the body belong to the body (read without running) -----
  const own = ['78_roll.js', '78_susp.js', '78_drive.js'], took = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && !own.includes(f))) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => { for (const m of l.matchAll(/\b(?:c|car|u|q|o|v)\.(rl|sg)\s*=(?!=)(?!\s*null\b)[^;,)]{0,24}/g)) took.push(`${f}:${i + 1} ${m[0]}`); });
  assert.deepEqual(took, [], 'a record of the body (c.rl the tumble, c.sg the springs) is given something outside the files of the body: one name, one meaning');
  console.log('ok the records of the body are made by the body alone'); }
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
  await ev(`(() => { const W = G.Walk, L = G.Law, Gd = G.Guard; window.W0 = W;
    window.num = v => typeof v === 'number' && v - v === 0;
    window.E = () => [...Gd.errs.values()].map(e => e.sys + ': ' + e.msg + ' ×' + e.n);
    window.frames = n => new Promise(done => { let i = 0; const f = () => i++ >= n ? done(1) : requestAnimationFrame(f); f(); });
    window.run = s => { for (let i = 0; i < s * 30; i++) W.update(1 / 30); return 1; };
    window.all = () => { const p = W.p, c = L.car, cam = W.cam, o = { p: [p.x, p.y, p.z, p.yaw, p.pitch], eye: W.eyeY, cam: [...cam.eye, ...cam.f, ...(cam.u || [])], car: c ? [c.x, c.y, c.z, c.yaw, c.tilt || 0, c.v, c.vy || 0] : [] };
      o.ok = [...o.p, o.eye, ...o.cam, ...o.car].every(num); return o; };
    window.nans = c => { const o = [], walk = (x, pre, d) => { for (const k in x) { const v = x[k]; if (typeof v === 'number') { if (v !== v) o.push(pre + k); } else if (d < 2 && v && typeof v === 'object' && !ArrayBuffer.isView(v) && k !== 'units' && k !== 'inst' && k !== 'veh') walk(v, pre + k + '.', d + 1); } }; walk(c, '', 0); return o; };
    /* the car's place along its way, and which way that is: a new way (the road found after a short leg across a yard, a way round something) counts from 0 again */
    window.along = () => { const g = L.car && L.car.lg, l = g && g.l; if (l && !l.tid) l.tid = window.TID = (window.TID || 0) + 1; return { s: g ? g.s : null, way: l ? l.tid : 0, k: g ? g.k : '' }; };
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
  if (on('call')) {
  // ----- 7b. a fire engine on a call drives its way on its wheels -----
  const k0 = await ev(`(() => { const W = G.Walk, p = W.p, T = G.Town, R = G.Roads, A = R.snap(W.w.T, p.x, p.z, 80); if (!A) return null; let B = null;
    for (const [dx, dz] of [[220, 0], [-220, 0], [0, 220], [0, -220], [160, 160], [-160, -160], [160, -160], [-160, 160], [320, 0], [-320, 0], [0, 320], [0, -320]]) { const q = R.snap(W.w.T, p.x + dx, p.z + dz, 80); if (q && Math.hypot(q.x - A.x, q.z - A.z) > 120) { B = q; break; } }
    if (!B) return null; G.Guard.errs.clear();
    const q = G.Fire.callOf({ gx: 9001, gz: 9001, fx: A.x, fz: A.z, x: B.x, z: B.z, a: 0, c0: 0, cA: 14, o: 120 }), ok = T.dispatch(q), c = window.CE = T.calls.get(q.id); window.Q0 = q;
    return { ok, id: c && c.id, d: Math.hypot(B.x - A.x, B.z - A.z), at: c && [c.x, c.y, c.z] }; })()`);
  assert.ok(k0 && k0.ok && k0.id === 'car_fire', 'the town of the test has two roads 120 cells apart and sends its engine: ' + JSON.stringify(k0));
  let k1; for (let i = 0; i < 120; i++) { k1 = await ev('(() => { run(.25); const c = CE; return { way: !!(c.cl && c.wG && c.cl !== c.wG), E: E() }; })()'); if (k1.way || k1.E.length) break; await sleep(250); }
  assert.ok(k1.way, 'the way of the call along the roads is found: ' + JSON.stringify(k1));
  let k2, far = 0; for (let i = 0; i < 40 && far <= 60; i++) { k2 = await ev('(() => { run(1); const c = CE; return { p: [c.x, c.y, c.z], v: c.v, tpd: c.tpd || 0, rl: c.rl == null ? null : typeof c.rl, bank: c.bank || 0, nan: nans(c), E: E(), go: c.cgo || 0, here: G.Town.cars.includes(c) }; })()'); far = Math.hypot(k2.p[0] - k0.at[0], k2.p[2] - k0.at[2]); if (k2.E.length) break; }
  console.log('on a call', JSON.stringify(k0), JSON.stringify(k2), Math.round(far));
  assert.deepEqual(k2.E, [], 'the engine on its way says nothing');
  assert.ok(k2.rl === null && !k2.tpd && Math.abs(k2.bank) < .5, 'it is on its wheels (no tumble: ' + JSON.stringify(k2) + ')'); assert.deepEqual(k2.nan, [], 'every number of it is one');
  assert.ok(far > 60 && k2.p.every(num => num - num === 0), `it drives its way (${Math.round(far)} cells of ${Math.round(k0.d)})`);
  pass('a fire engine on a call drives the way found along the roads, on its wheels, without a word');
  // ----- 7c. a tumble whose record lost its numbers ends at the gate -----
  // (a second engine, still at the station by the player: far from the player a vehicle goes along its way without its body's physics)
  // (and it waits there with its way found and its body in the physics: a way that comes under a standing engine takes it out of the
  // physics for a second, Pilot.drive)
  assert.ok(await ev(`(() => { const q = G.Fire.callOf({ gx: 9002, gz: 9002, fx: Q0.from.x, fz: Q0.from.z, x: Q0.to.x, z: Q0.to.z, a: 0, c0: 0, cA: 60, o: 180 }); if (!G.Town.dispatch(q)) return false; window.CF = G.Town.calls.get(q.id); return true; })()`), 'a second engine is sent');
  let k4; for (let i = 0; i < 120; i++) { k4 = await ev('(() => { run(.25); const c = CF; return { way: !!(c.cl && c.wG && c.cl !== c.wG), phy: c.phy || 0, pk: c.pk || 0, v: c.v }; })()'); if (k4.way && k4.phy && !(k4.pk > 0)) break; await sleep(250); }
  assert.ok(k4.way && k4.phy, 'it stands at the station in the physics, its way found: ' + JSON.stringify(k4));
  const k3 = await ev(`(() => { const c = CF, T = G.Kin.tip(c); G.Guard.errs.clear(); if (!T) return null; G.Roll.start(c, T, 1.2, 2); c.rl.u = NaN; run(1); const mid = { E: E(), rl: c.rl == null ? null : typeof c.rl, tpd: c.tpd || 0, nan: nans(c) }; run(2); return { mid, E: E(), nan: nans(c), y: c.y }; })()`);
  console.log('a tumble without numbers', JSON.stringify(k3));
  assert.ok(k3, 'the engine can tip over (Kin.tip)');
  assert.ok(k3.E.length === 1 && /^Town\.place: car_fire \(call\): /.test(k3.E[0]) && / ×1$/.test(k3.E[0]), 'told once by the name of the engine: ' + k3.E);
  assert.ok(k3.mid.rl === null && !k3.mid.tpd, 'put back on its wheels, the tumble is over: ' + JSON.stringify(k3.mid)); assert.deepEqual(k3.nan, [], 'nothing in it is left without a number'); assert.ok(k3.y - k3.y === 0);
  pass('a tumble that lost its numbers is told once and ends on its wheels');
  }
  if (on('car')) {
  // ----- 2a. the ride comes back on its road, and waits for that road -----
  // The land a worker makes comes a moment after the land under the player. A ride that came back in that moment (a reload while
  // arrested, this test on a fast start) found its piece of road not there yet and was put beside the player: inside the house, thrown
  // onto its roof (y 74.5 over a floor at 64), where it stood for good, v 0, at 0.02 cells of its way (main, builds 537 and 538).
  // Here the road is "not there yet" for a second of the game by the same question the game asks (Town.loaded).
  const b0 = await ev(`(() => { const W = G.Walk, p = W.p, T = G.Town, B = G.Roads.snap(W.w.T, p.x, p.z, 60); if (!B || !B.r) return null; window.B0 = B; window.P0 = { x: p.x, z: p.z }; window.loaded0 = T.loaded;
    T.loaded = function (x, z) { return Math.hypot(x - B.x, z - B.z) < 8 ? false : loaded0.call(this, x, z); }; jail(); run(1); return { pend: !!G.Law.pend, car: !!G.Law.car, d: Math.hypot(B.x - p.x, B.z - p.z), st: G.Law.st }; })()`);
  assert.ok(b0, 'the home of the test has a road within 60 cells'); console.log('the road is not there yet', JSON.stringify(b0));
  assert.ok(b0.pend && !b0.car, 'while its piece of road is not there the ride waits (no car put beside the player): ' + JSON.stringify(b0));
  await ev('G.Town.loaded = loaded0; 1'); await until('!G.Law.pend', 'the ride to the station', 240);
  const b1 = await ev(`(() => { const c = G.Law.car, D = G.Drive; return { d: Math.hypot(c.x - B0.x, c.z - B0.z), y: c.y, road: G.Ground.road(c.x, c.z, c.y), buried: D.buried(c, c.x, c.z, c.yaw, 1), ride: !!(G.Walk.ride && G.Walk.ride.car === c) }; })()`);
  console.log('the road is there', JSON.stringify(b1));
  assert.ok(b1.ride && b1.d < 3 && Math.abs(b1.y - b1.road) < 1.5 && !b1.buried, 'then it stands on that road, in nothing, with the player on board: ' + JSON.stringify(b1));
  // ... and where no road is within reach, or something is built on it: the nearest place around the player where its body is in nothing
  const b2 = await ev(`(() => { const L = G.Law, p = P0, c = L.make('car_police', p.x, p.z, 0); c.y = G.Spawn.level(c, p.x, p.z);
    const was = G.Drive.buried(c, p.x, p.z, 0, 1), ok = L.clear(c, p); return { was, ok, d: Math.hypot(c.x - p.x, c.z - p.z), buried: G.Drive.buried(c, c.x, c.z, c.yaw, 1), y: c.y, road: G.Ground.road(c.x, c.z, c.y) }; })()`);
  console.log('no road in reach', JSON.stringify(b2));
  assert.ok(b2.was, 'a car at the place the player starts at would stand inside the house (the sample means something)');
  assert.ok(b2.ok && !b2.buried && b2.d <= 40, 'a place is found near the player where the car is in nothing: ' + JSON.stringify(b2));
  pass('a ride that comes back waits for its piece of road and stands on it; with no road it stands in nothing');
  // ----- 2. the arrested player in the police car -----
  await ev('run(3)'); await ev('frames(3)');
  const r0 = await ev('({ a: all(), st: G.Law.st, ride: !!(G.Walk.ride && G.Walk.ride.car === G.Law.car), at: along() })');
  assert.ok(r0.ride && r0.st === 3 && r0.a.ok, 'on the back seat of the police car: ' + JSON.stringify(r0));
  // Its place along the way stays a number and the ride goes on. (The place itself may go back for good reasons: it is the car's pose
  // projected on the way each frame, so a car that waits reads 47.427709265604335 and then 47.42770926560433; a car that ran into a
  // corner backs out of it; a new way, the road found after a short leg across a yard or a way round something, counts from 0. On the
  // tip of main with the trunk lines the car backed 4 cells to the start of its way here, and a check of "never behind" called it broken.)
  let last = r0.a.car;
  for (const [k, v] of [['y', NaN], ['tilt', Infinity], ['v', NaN], ['yaw', NaN], ['bw', '[5, 64, 7]']]) {
    await ev(`(() => { G.Guard.errs.clear(); G.Law.car['${k}'] = ${v}; return 1; })()`); await ev('run(.5)'); await ev('frames(4)'); await ev('run(1)');
    const r = await ev('({ a: all(), E: E(), st: G.Law.st, ride: !!(G.Walk.ride && G.Walk.ride.car === G.Law.car), id: G.Walk.ride && G.Walk.ride.id, nan: nans(G.Law.car), at: along() })');
    console.log(k, v, JSON.stringify(r.E), JSON.stringify(r.a.car.map(x => +(+x).toFixed(2))), JSON.stringify(r.at));
    assert.ok(r.a.ok, `the car's ${k} was ${v}: the car, the player, the eye and the camera are numbers again ` + JSON.stringify(r.a));
    assert.ok(r.E.length >= 1 && r.E.every(s => /^Town\.place: car_police \(cop\): /.test(s)) && r.E.some(s => s.includes(' ' + k + ' ')), `told by the car's name and the number that was none: ` + r.E);
    assert.ok(!r.E.some(s => /^frame|AudioParam/.test(s)), 'no frame stopped: ' + r.E); assert.ok(r.ride && r.st === 3, 'the ride goes on');
    assert.ok(r.E.length === 1 && / ×1$/.test(r.E[0]), 'told once: ' + r.E); assert.deepEqual(r.nan, [], `nothing in the car was made from its ${k}`);
    assert.ok(r.at.s - r.at.s === 0, `its place along the way is a number: ${JSON.stringify(r.at)}`); last = r.a.car;
  }
  // it drives on: 20 cells from where the last number was lost, within half a minute (a car held by something gets round it first)
  let r1, far = 0; for (let i = 0; i < 30 && far <= 20; i++) { await ev('run(1)'); r1 = await ev('({ at: along(), a: all(), st: G.Law.st })'); far = Math.hypot(r1.a.car[0] - last[0], r1.a.car[2] - last[2]); }
  assert.ok(r1.a.ok && r1.at.s - r1.at.s === 0 && far > 20, `the car drives on (${Math.round(far)} cells, ${JSON.stringify(r1.at)})`);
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
  // ----- 5. every vehicle of the town -----
  // (who is about depends on the world and on where the ride has come to: the test takes whoever comes by in a minute of the ride, one
  // of each kind of driver, and needs one at least besides the police car of part 2)
  const any = [];
  for (let i = 0; i < 60 && any.length < 3; i++) {
    any.push(...await ev(`(() => { const T = G.Town, seen = new Map(), had = ${JSON.stringify(any.map(a => a.m))}; for (const c of T.cars) if (!seen.has(c.mode) && !had.includes(c.mode) && c !== G.Law.car && T.loaded(c.x, c.z)) seen.set(c.mode, c);
      const out = []; for (const [m, c] of seen) { G.Guard.errs.clear(); c.v = NaN; run(.3); out.push({ m, id: c.id || c.kind, E: E(), nan: nans(c), v: c.v, here: T.cars.includes(c) }); } return out; })()`));
    if (any.length < 3) await ev('run(1)');
  }
  console.log('every vehicle', JSON.stringify(any));
  assert.ok(any.length >= 1, 'a vehicle besides the police car is about');
  for (const a of any) { assert.ok(a.E.length === 1 && a.E[0].startsWith('Town.place: ' + a.id + ' (' + a.m + '): v NaN is not a number') && / ×1$/.test(a.E[0]), a.m + ': told once, by its speed: ' + a.E); assert.deepEqual(a.nan, [], a.m + ': nothing was made from it'); assert.ok(a.v - a.v === 0); }
  pass('a speed that is not a number goes no further than the start of the step, whoever drives: ' + any.map(a => a.m).join(', '));
  }
  await ev('frames(3)'); assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }
