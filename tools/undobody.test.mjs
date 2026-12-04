// Blocks that come where a body is never leave the body inside them: node tools/undobody.test.mjs
// An undo or a redo puts a whole command of blocks at once. The undo of a blast puts the ground back into a crater, and whatever has come
// into the crater since the blast (a tow truck for the wreck, the truck of the builders, a passer-by, a dog, the player) was left under
// the ground. A vehicle of the traffic looked whether it was in blocks only four times a second, so in the frame after the undo it drove
// on, hit the ground in front of it and broke through: a crash, which is a step of the history of its own. The world was then not the
// one before the blast, and the blast could not be redone: a new step cuts off the steps that were taken back
// (tools/boomhang.test.mjs, its last case: one run in three).
// 1. a blast of power 6 on the home lawn; then a parked car, a person, an animal and the player are put into the crater; the undo of the
//    blast, and before any frame: nobody is inside blocks (Occ.scan), everybody stands at the level of the lawn that came back;
// 2. three seconds on: still nobody in blocks, and the history holds no step that the undo made;
// 3. a redo puts the rubble back where it lay: a car parked on such a place meanwhile is not left with rubble inside it;
// 4. a vehicle that is in blocks and has speed does not break its way out (Drive.glide): it is put out of them, no step of the history.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 900, height: 600 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    G.Law.harm = () => false; G.Grass.on = 0; G.Grass.reset(w); G.Fix.on = 0;   // (the builders mend what a blast broke: their work is not a part of this test)
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.solid(x, y - 1, z)) y--; return y; };
    window.car = (x, z, yaw, kind, seed) => { const c = G.Town.build(kind, x, z, yaw, { solo: 1, seed }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = gy(Math.floor(x), Math.floor(z)); Object.assign(c, { edge: false, mode: 'park', dir: 1, v: 0, empty: true, still: 1 }); G.Town.place(c, 0); return c; };
    // the bodies of this test that are inside blocks now, by the invariant scan of the game (Occ.scan) and by the tests the game drives by
    window.inside = () => { const o = G.Occ.scan(W.p, 120).filter(v => v.rule === 'occ.vehicle-block' || v.rule === 'occ.body-block').map(v => v.what + ': ' + v.a + ' at ' + Math.round(v.x) + ',' + Math.round(v.z));
      for (const c of (window.CARS || [])) if (G.Town.cars.includes(c) && G.Drive.buried(c, c.x, c.z, c.yaw, 1)) o.push('a vehicle of the test in blocks at ' + [c.x, c.y, c.z].map(Math.round));
      for (const [n, q] of (window.FEET || [])) { const [hh, r] = G.Occ.size(q); if (G.Occ.foot(q.x, q.y, q.z, hh, r * .6)) o.push(n + ' of the test in blocks at ' + [q.x, q.y, q.z].map(Math.round)); }
      return o; };
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 8.5, y: 110, z: -20.5, vy: 0 }); return 1; })()`);
  // the land round the place, loaded and drawn as in a game that runs (a page without a window draws only a few frames by itself)
  const land = () => page.evaluate(async () => { const W = G.Walk, w = W.w, p = W.p; for (let t = performance.now(), n = 0; (n++ < 3 || !w._idle) && performance.now() - t < 90000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 0)); } return w._idle; });
  assert.ok(await land(), 'the land round the home is loaded');

  // 1. a blast on the lawn, then bodies come into the crater, then the undo
  const at = await ev('(() => { const x = 8, z = 8; return [x, gy(x, z), z]; })()'), h0 = await ev('G.Hist.at');
  assert.deepEqual(await ev('inside()'), [], 'nobody is in blocks before the test');
  await ev(`(() => { G.Boom.add(${at[0]}, ${at[1]}, ${at[2]}, 6, .25, true); return 1; })()`);
  await ev('run(1)'); for (let k = 0; k < 600 && ((await ev('G.Hist.at')) === h0 || await ev('G.Boom.jobs.length')); k++) await ev('run(.25)');
  await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(4); G.Crash.settle(); run(2)');
  await land();
  const pit = await ev(`gy(${at[0]}, ${at[2]})`);
  assert.ok(pit < at[1] - 5, `a crater: its bottom is at ${pit}, the lawn was at ${at[1]}`);
  const put = await ev(`(() => { const W = G.Walk, w = W.w, x = ${at[0]}, z = ${at[2]}, o = {};
    // a small vehicle on the bottom of the crater (the nearest pose where it is free there)
    const c = car(x + .5, z + .5, Math.PI / 2, 'quad', 3); G.Occ.fit(c, { R: 4, turn: 0 }); G.Town.place(c, 0); window.CARS = [c]; o.car = [c.x, c.y, c.z].map(Math.round);
    const feet = (q, dx, dz) => { const to = G.Occ.stand(x + dx + .5, gy(x + dx, z + dz), z + dz + .5, 12, q); if (!to) return null; q.x = to[0]; q.y = to[1]; q.z = to[2]; q.vy = 0; if (q.hp) q.hp = null; q.go = false; q.nv = null; q.em = null; q.wait = 30; return to.map(Math.round); };
    const far = q => Math.hypot(q.x - x, q.z - z) > 30, man = [...G.Town.ppl, ...G.Folk.list].find(q => q && !q.hide && !q.in && q.seat == null && !q.car && !(q.alt > 0) && !far(q)) || [...G.Town.ppl, ...G.Folk.list].find(q => q && !q.hide && !q.in && q.seat == null && !q.car && !(q.alt > 0)),
      pet = [...G.Fauna.list, ...G.Life.dogs].find(q => q && !q.in && !q.hide && !q.aq && !q.ufo && q.mv !== 'fly' && q.mv !== 'swim' && q.seat == null);
    o.n = [G.Town.ppl.length, G.Folk.list.length, G.Fauna.list.length, G.Life.dogs.length];
    window.FEET = []; if (man) { o.man = feet(man, 3, 0); FEET.push(['a person', man]); } if (pet) { o.pet = feet(pet, -3, 0); FEET.push(['an animal', pet]); }
    // the player, on foot
    const p = W.p; if (p.fly) W.act('fly'); const to = G.Occ.stand(x + .5, gy(x, z + 3), z + 3.5, 8, p); if (to) { Object.assign(p, { x: to[0], y: to[1], z: to[2], vy: 0 }); o.me = to.map(Math.round); FEET.push(['the player', p]); }
    // all in one go, so that no frame of the page comes in between: nobody is in blocks in the crater; the undo; who is in blocks now
    o.before = inside(); o.steps = G.Hist.list.slice(${h0}, G.Hist.at).map(c => c.e); window.BC = G.Hist.list.slice(${h0}, G.Hist.at).find(c => c.e === '🧨');
    while (G.Hist.at > ${h0}) G.Build.undoLast();
    o.after = inside(); o.inStreet = G.Town.cars.includes(c); o.up = { car: c.y, feet: FEET.map(f => [f[0], f[1].y]) };
    return o; })()`);
  // (a passer-by too when there is one about: the street may be empty after a blast)
  assert.ok(put.car && put.pet && put.me, 'a car, an animal and the player are put into the crater: ' + JSON.stringify(put));
  for (const k of ['car', 'man', 'pet', 'me']) if (put[k]) assert.ok(put[k][1] < at[1] - 3, `${k} stands in the crater, below the lawn: ${put[k]}`);
  assert.deepEqual(put.before, [], 'nobody is in blocks in the crater');
  const steps = put.steps; assert.ok(steps.includes('🧨'), 'the blast is a step of the history: ' + steps);
  assert.ok(put.inStreet, 'the car is still in the street');
  assert.deepEqual(put.after, [], 'after the undo of the blast, before any frame, nobody is inside the ground that came back');
  const up = put.up;
  assert.ok(up.car > at[1] - 2, `the car stands on the lawn again (${up.car}, the lawn ${at[1]})`);
  for (const [n, y] of up.feet) assert.ok(y > at[1] - 2.5, `${n} stands on the lawn again (${y}, the lawn ${at[1]})`);
  pass(`the undo of a blast: a car, ${put.man ? 'a person, ' : ''}an animal and the player in the crater (bottom ${pit}) stand on the lawn that came back (${at[1]}), nobody in blocks`);

  // 2. three seconds on
  await ev('run(3)');
  assert.deepEqual(await ev('inside()'), [], 'three seconds later nobody is in blocks');
  assert.deepEqual(await ev(`[G.Hist.at, G.Hist.list.slice(${h0}).map(c => c.e).join(' ')]`), [h0, steps.join(' ')], 'the undo made no step of the history (nobody broke a way out of the ground)');
  pass('three seconds on: nobody in blocks, no new step of the history');

  // 3. the redo puts rubble back: a car parked meanwhile on a place where rubble lay
  const rub = await ev(`(() => { const w = G.Walk.w, R = BC.rec, x0 = ${at[0]}, z0 = ${at[2]}; let best = null;
    for (let i = 0; i < R.length; i++) { if (!R.to(i) || R.was(i)) continue; const x = R.x(i), y = R.y(i), z = R.z(i), d = Math.hypot(x - x0, z - z0); if (d < 20 || d > 40 || y !== gy(x, z)) continue;
      const c = car(x + .5, z + .5, 0, 'quad', 5); if (!G.Occ.free(c, c.x, c.z, c.yaw) || Math.abs(c.y - y) > .6) { G.Town.cars.splice(G.Town.cars.indexOf(c), 1); continue; } CARS.push(c); best = [x, y, z, c.y]; break; }
    if (!best) return null;
    G.Build.redo(); const c = CARS[CARS.length - 1]; return best.concat([w.get(best[0], best[1], best[2]), G.Town.cars.includes(c), inside().filter(s => /vehicle/.test(s)), c.y]); })()`);
  assert.ok(rub, 'a place where rubble of the blast lay, free now, with a car parked on it');
  assert.ok(rub[4] > 0, 'the redo put the rubble back there'); assert.ok(rub[5], 'the car is still in the street');
  assert.deepEqual(rub[6], [], 'after the redo, before any frame, no vehicle has rubble inside it');
  await ev('run(3)');
  assert.deepEqual((await ev('inside()')).filter(s => /vehicle/.test(s)), [], 'three seconds after the redo no vehicle is in blocks');
  pass(`the redo of the blast: rubble came back at ${rub.slice(0, 3)} under a car parked there meanwhile, the car is not left with it inside`);
  await ev(`(() => { while (G.Hist.at > ${h0}) G.Build.undoLast(); return run(1); })()`);

  // 4. a vehicle in blocks that has speed is put out, it does not break its way out
  const hit = await ev(`(() => { const W = G.Walk, w = W.w; let at = null;
    const flat = (x, z, y) => { for (let k = -8; k <= 8; k++) for (let i = -8; i <= 8; i++) { if (gy(x + i, z + k) !== y) return false; for (let Y = y; Y < y + 8; Y++) if (w.solid(x + i, Y, z + k)) return false; } return true; };
    for (let r = 30; r < 160 && !at; r += 4) for (let a = 0; a < 24 && !at; a++) { const x = Math.round(8 + r * Math.cos(a * Math.PI / 12)), z = Math.round(8 + r * Math.sin(a * Math.PI / 12)); if (G.Town.cars.some(c => Math.hypot(c.x - x, c.z - z) < 20)) continue; if (flat(x, z, gy(x, z))) at = [x, z, gy(x, z)]; }
    if (!at) return 'no flat open ground';
    const c = car(at[0] + .5, at[1] + .5, 0, 'car', 9), id = w.get(at[0], at[2] - 1, at[1]), h = G.Hist.at; if (G.Drive.buried(c, c.x, c.z, c.yaw, 1)) return 'the car does not stand free';
    // the ground comes back over it, as an undo puts it: three layers through its body
    for (let z = at[1] - 7; z <= at[1] + 7; z++) for (let x = at[0] - 4; x <= at[0] + 4; x++) for (let y = at[2] + 1; y <= at[2] + 3; y++) w.set(x, y, z, id);
    if (!G.Drive.buried(c, c.x, c.z, c.yaw, 1)) return 'the blocks are not in the car';
    c.v = 40; c.buT = 1; let n = 0; for (let i = 0; i < 12; i++) { G.Drive.glide(c, c.yaw, c.v / 60, 1 / 60); if (G.Hist.at !== h) n++; }
    return [G.Hist.at - h, G.Drive.buried(c, c.x, c.z, c.yaw, 1), Math.round(c.y - at[2]), G.Hist.list.slice(h).map(q => q.e + ' ' + (q.rec ? q.rec.length : '')).join(' ')]; })()`);
  assert.ok(Array.isArray(hit), String(hit));
  assert.equal(hit[0], 0, `a vehicle that blocks came into does not break its way out: no step of the history (${hit[3]})`);
  assert.equal(hit[1], false, 'and it is out of the blocks');
  pass(`a car with speed that blocks came into is lifted out of them (${hit[2]} cells up), it breaks nothing`);
  assert.deepEqual(errs, [], 'no errors');
  console.log(`✅ ${ok} checks passed`);
} finally { await browser.close(); }
