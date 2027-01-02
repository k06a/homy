// A vehicle never stays hung up over the ground: node tools/ledge.test.mjs. Rule of docs/ARCHITECTURE.md "Out of what it is in by the
// shortest way, and down to its wheels". The physics lifted a car that was caught in something straight up until it was free: one pressed
// into the foot of a monument rose 13 cells to the first ledge that carried its tail and stayed there for good, the wheels in the air
// (law:e: the patrol car with the arrested player on board).
// 1. the tail of a car in the foot of a tower with ledges: put out beside it, on the ground;
// 2. blocks through a car on open ground, lower than a step or two: it stands on them, where it was (no jump to the side);
// 3. a car that hangs by its nose, its tail, its middle or a side on something 13 cells up slides off and stands on its wheels; nobody
//    works its pedals.
// 4. a contact is one-sided: a car whose nose has got under the cap of a toadstool backs out of it, and does not get any deeper into it
//    (the points of the outline a cell apart had let the edge of the cap in; from then on every pose a quarter of a cell back was "in the
//    blocks" as well, and the car stood there for good: rdend, a pickup at the end of a track).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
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
  await undrawn(page); await page.setViewport({ width: 900, height: 600 });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  // (the nearest open place, and always the same one: the search waits for the land of a place instead of passing it by. A place found by
  // what had been loaded so far was another one in every run: in one the pickup of part 4, which backs 14 cells, brushed what stood 21 cells
  // behind it, at the edge of the land loaded there was nowhere to put the car of part 1. So: open 34 cells to the back, land 48 all round)
  const find = () => ev(`(() => { const W = G.Walk, w = W.w; G.Bake.soft = make => make(); G.Town.update = () => {}; let at = null;
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.solid(x, y - 1, z)) y--; return y; };
    const flat = (x, z, y) => { for (let k = -34; k <= 20; k++) for (let i = -20; i <= 20; i++) { if (Math.abs(gy(x + i, z + k) - y) > 1) return false; for (let Y = y + 1; Y < y + 24; Y += 2) if (w.solid(x + i, Y, z + k)) return false; } return true; };
    for (let r = 20; r < 200 && !at; r += 4) for (let a = 0; a < 32 && !at; a++) { const x = Math.round(8 + r * Math.cos(a * Math.PI / 16)), z = Math.round(8 + r * Math.sin(a * Math.PI / 16)); for (const i of [-48, 0, 48]) for (const k of [-48, 0, 48]) if (!G.Town.loaded(x + i, z + k)) return null; if (flat(x, z, gy(x, z))) at = [x, z, gy(x, z)]; }
    window.AT = at; if (!at) return null; G.Town.cars = G.Town.cars.filter(c => Math.hypot(c.x - at[0], c.z - at[1]) > 60); const id = window.ID = w.get(at[0], at[2] - 1, at[1]);
    window.box = (x0, x1, y0, y1, z0, z1, on) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) w.set(at[0] + x, at[2] + y, at[1] + z, on ? id : 0); };
    window.car = dy => { const c = G.Town.build('car', at[0] + .5, at[1] + .5, 0, { solo: 1, seed: 9 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); Object.assign(c, { y: at[2] + dy, mode: 'back', dir: 1, v: 0, edge: false, empty: true, tilt: 0, bank: 0, vy: 0, sg: null }); G.Town.place(c, 0); return c; };
    window.gone = c => G.Town.cars.splice(G.Town.cars.indexOf(c), 1);
    window.go = (c, s) => { for (let i = 0; i < s * 30; i++) G.Drive.phys(c, 0, 0, 1 / 30); return { y: +(c.y - gy(Math.floor(c.x), Math.floor(c.z))).toFixed(2), off: +Math.hypot(c.x - at[0] - .5, c.z - at[1] - .5).toFixed(1), air: +(c.air || 0).toFixed(1), vy: +(c.vy || 0).toFixed(1), stuck: G.Drive.buried(c, c.x, c.z, c.yaw, 1) }; };
    return at; })()`);
  let at = null; for (let i = 0; i < 60 && !(at = await find()); i++) await sleep(1000);   // (the land round the home comes in a while)
  assert.ok(at, 'open flat ground near the home');
  const down = (r, t) => assert.ok(Math.abs(r.y) < 1.5 && r.air < .3 && !r.stuck, t + ' ' + JSON.stringify(r));

  // 1. a tower with ledges behind the car, its foot in the tail
  const foot = await ev(`(() => { box(-3, 3, 0, 12, -14, -9, 1); box(-1, 1, 13, 20, -13, -11, 1); const c = car(0), was = G.Drive.buried(c, c.x, c.z, c.yaw, 1), r = go(c, 1.5); r.was = was; gone(c); box(-3, 3, 0, 20, -14, -9, 0); return r; })()`);
  assert.ok(foot.was, 'the tail is in the foot of the tower'); down(foot, 'a car with its tail in the foot of a tower is put out beside it, on the ground:'); assert.ok(foot.off < 9, 'by a short way: ' + JSON.stringify(foot));
  pass('a car caught in the foot of a tower stands beside it: ' + JSON.stringify(foot));

  // 2. three layers of blocks through the car
  const low = await ev(`(() => { const c = car(0); box(-6, 6, 0, 2, -14, 14, 1); const r = go(c, 1.5); r.up = +(c.y - AT[2]).toFixed(1); gone(c); box(-6, 6, 0, 2, -14, 14, 0); return r; })()`);
  assert.ok(!low.stuck && low.off < 1 && Math.abs(low.up - 3) < 1, 'it stands on blocks that came under it, where it was: ' + JSON.stringify(low));
  pass('blocks a step or two high under a car: it stands on them ' + JSON.stringify(low));

  // 3. hung up 13 cells over the ground
  for (const [name, b] of [['its tail', [-3, 3, -13, -8]], ['its nose', [-3, 3, 8, 13]], ['its middle', [-1, 1, -1, 1]], ['its left side', [3, 9, -2, 2]], ['a mast under it', [0, 0, 2, 2]]]) {
    const r = await ev(`(() => { const [x0, x1, z0, z1] = ${JSON.stringify(b)}; box(x0, x1, 0, 12, z0, z1, 1); const c = car(13), a = go(c, .5), r = go(c, 8); r.hung = a.y; gone(c); box(x0, x1, 0, 12, z0, z1, 0); return r; })()`);
    down(r, 'a car hung by ' + name + ' comes down onto its wheels:'); assert.ok(r.off < 26, 'and lies near: ' + JSON.stringify(r));
    pass(`hung by ${name}: down on its wheels ${JSON.stringify(r)}`);
  }

  // 4. the nose under a cap on a stalk, a pickup about the pose it was found in: backing takes it out, whatever tenth of a cell it stands at
  const cap = await ev(`(() => { const out = []; const lay = on => { box(-3, -1, 2, 2, 12, 13, on); box(-2, -2, 0, 3, 12, 12, on); };
    for (const yaw of [-.09, 0, .06]) for (let k = -3; k <= 6; k++) {
      const c = G.Town.build('car_pickup', AT[0] + .5, AT[1] + .1, 0, { solo: 1, seed: 9 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); Object.assign(c, { y: AT[2], mode: 'back', dir: 1, v: 0, edge: false, empty: true, tilt: 0, bank: 0, vy: 0, sg: null }); G.Town.place(c, 0);
      go(c, .3); lay(1); const z0 = AT[1] + .1 - k * .1; Object.assign(c, { x: AT[0] + .5, z: z0, yaw, v: 0 }); G.Kin.sync(c, false); const was = G.Drive.buried(c, c.x, c.z, c.yaw, 1);
      if (!was) { for (let i = 0; i < 90; i++) G.Drive.phys(c, G.Pilot.pedals(c, -6, .5), 0, 1 / 30); out.push([yaw, k, +(z0 - c.z).toFixed(1), +(c.yaw - yaw).toFixed(2)]); } lay(0); gone(c); }
    return out; })()`);
  assert.ok(cap.length > 9, 'poses in which the outline lets the car be: ' + cap.length);
  assert.ok(cap.every(r => r[2] > 6 && Math.abs(r[3]) < .05), 'a car backs straight out of what its nose has touched: [yaw, k, cells back, turned by] ' + JSON.stringify(cap.filter(r => !(r[2] > 6 && Math.abs(r[3]) < .05))));
  // …and a pickup beside such a stalk with the wheel hard over, looked after as in the traffic (Occ.keep): backing or going on it gets away. The
  // look after the step had a law of its own, and put back every frame what the physics had let go
  const side = await ev(`(() => { const out = []; const lay = on => { box(6, 8, 2, 2, 4, 5, on); box(7, 7, 0, 3, 4, 4, on); };
    for (const [X, Z, yaw] of [[.67, .68, .149], [.69, .3, .15], [1.43, .6, .071], [-1.45, -.04, .4548], [4.44, -1.2, -.74]]) for (const dir of [-1, 1]) for (const st of [-.9, 0, .9]) for (const mode of ['route', 'you']) {
      const c = G.Town.build('car_pickup', AT[0] + .5, AT[1] + .1, 0, { solo: 1, seed: 9 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); Object.assign(c, { y: AT[2], mode, dir: 1, v: 0, edge: false, empty: true, tilt: 0, bank: 0, vy: 0, sg: null }); G.Town.place(c, 0); go(c, .3); lay(1);
      const x0 = AT[0] + X, z0 = AT[1] + Z; Object.assign(c, { x: x0, z: z0, yaw, v: 0, steer: st }); G.Kin.sync(c, false); if (!G.Drive.buried(c, c.x, c.z, c.yaw, 1)) {
        let j = 0; for (let i = 0; i < 60; i++) { const q = G.Occ.pose(c), a = [c.x, c.y, c.z]; G.Drive.phys(c, G.Pilot.pedals(c, dir * 6, .5), st, 1 / 30); G.Occ.keep(c, q, 1 / 30); if (i) j = Math.max(j, Math.hypot(c.x - a[0], c.z - a[2]), Math.abs(c.y - a[1])); } out.push([X, dir, st, +Math.hypot(c.x - x0, c.z - z0).toFixed(1), +j.toFixed(2), mode]); } lay(0); gone(c); }
    return out; })()`);
  assert.ok(side.length > 20 && side.every(r => r[3] > 3), 'a pickup beside a stalk gets away whichever way it turns the wheel: [x, way, wheel, cells in 2 s] ' + JSON.stringify(side.filter(r => r[3] <= 3)));
  // (a touch is not a burial: whoever puts out what blocks have come over, Drive.unstick, Occ.keep, took it for one and set the car down eleven cells off)
  assert.ok(side.every(r => r[4] < .7), 'nobody moves a car that touches a stalk to another place: [x, way, wheel, cells in 2 s, the longest step, whose] ' + JSON.stringify(side.filter(r => r[4] >= .7)));
  pass(`and one beside the stalk, the wheel hard over, in ${side.length} of ${side.length}, the least ${Math.min(...side.map(r => r[3]))} cells in 2 s`);
  pass(`a pickup with its nose under a cap backs out in ${cap.length} poses of ${cap.length}, the least ${Math.min(...cap.map(r => r[2]))} cells in 3 s`);
  assert.deepEqual(errs, [], 'no errors');
  console.log(`✅ ${ok} checks passed`);
} finally { await browser.close(); }
