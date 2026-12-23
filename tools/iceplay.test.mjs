// Lake ice in the game (79_ice.js with 78_drive.js, 70_walk.js, 32_land.js): node tools/iceplay.test.mjs
// A snowy world by a lake (seed 20261129), early in the winter. 1. A person stands on the ice: nothing. 2. A sedan stands on it:
// nothing. 3. A monster truck at the same spot: cracks come first, then the plate under it drops; the truck sinks to the bottom
// through the one shared vehicle physics, nose first; when the water reaches the seats the player is out and swimming, and the truck
// is not offered to get into. 4. The hole freezes over: young ice after a few game hours, ordinary ice after some days.
// 5. A snowy world by the sea (seed 42): the sea is frozen over and the sheet of waves lifts no column over its ice.
// Env: SHOTS=dir for pictures, PAGE.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms)), SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
let fail = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fail++; };
try {
  const page = await (await browser.createBrowserContext()).newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { site: ['lake'], biome: 'snow' }); G.UIStart.setSeed(20261129); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  // helpers: the page's own frames stopped (FRZ) so the steps below are the only clock; a deep spot of lake ice; the player at the wheel there
  const spot = await page.evaluate(() => {
    window.U = G.Walk._u || (G.Walk._u = G.Walk.update); G.Walk.update = function (dt) { if (!window.FRZ) return U.call(G.Walk, dt); }; window.FRZ = 1;
    window.step = n => { const W = G.Walk; G.Drive.tank = 1, W.joy = [0, 0]; for (let i = 0; i < n; i++) U.call(W, 1 / 60); };
    const W = G.Walk, w = W.w, s = w.meta.spawn; let best = null, bd = 0;
    for (let r = 20; r < 500 && bd < 14; r += 8) for (let a = 0; a < 48 && bd < 14; a++) { const x = Math.round(s.x + Math.cos(a / 48 * 6.283) * r), z = Math.round(s.z + Math.sin(a / 48 * 6.283) * r);
      let y = 90; for (; y > 30 && !w.get(x, y, z); y--); if (w.get(x, y, z) !== G.Ice.B.ice) continue; let d = 0; for (let k = y - 1; k > y - 40 && w.transp[w.get(x, k, z)] === 2; k--) d++;
      if (d < 7) continue; let ok = true; for (let dz = -20; dz <= 20 && ok; dz += 2) for (let dx = -20; dx <= 20 && ok; dx += 2) { ok = w.get(x + dx, y, z + dz) === G.Ice.B.ice; for (let k = 1; k <= 14 && ok; k++) ok = !w.get(x + dx, y + k, z + dz); }   // open sky over it: no boardwalk or jetty over a car
      // (sound ice: not over a spring or in narrow water, where it is thin by its place, Ice.spot. The deepest spot of the lake was such a place once the lake changed its shape)
      if (ok && G.Ice.spot(w, x, y, z) < .9) ok = false;
      if (ok && d > bd) { bd = d; best = [x + .5, y, z + .5, d]; } }
    window.AT = best;
    window.car = kind => { const W = G.Walk, p = W.p, [x, y, z] = AT; if (p.fly) W.act('fly'); if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (window.HC) { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); }
      Object.assign(p, { x: x + 60, z });   // out of the way first: a vehicle is never made over a body (71_occ.js), it would be put beside
      const c = G.Town.build(kind, x, z, 0, { solo: 1, seed: 7 }); c.empty = true; c.crew.length = 0; c.occ.length = 0;   /* (nobody in it, like a car left parked, 74_town.js: with every seat taken the wheel is not given up) */ if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = y + 1; c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
      Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw: 0, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); return c; };
    window.cells = () => { const w = G.Walk.w, [x0, y, z0] = AT, o = { water: 0, crack: 0, young: 0 }; for (let z = z0 - 22; z < z0 + 22; z++) for (let x = x0 - 22; x < x0 + 22; x++) { const id = w.get(Math.floor(x), y, Math.floor(z)); if (w.transp[id] === 2) o.water++; else if (id === G.Ice.B.crack) o.crack++; else if (id === G.Ice.B.young) o.young++; } return o; };
    return best;
  });
  ok(!!spot, 'a spot of lake ice over deep water: ' + JSON.stringify(spot));
  if (!spot) throw new Error('no ice');
  console.log('ice there now: ' + await page.evaluate(() => { const [x, y, z] = AT, w = G.Walk.w; return G.Ice.thick(w, Math.floor(x), y, Math.floor(z)).toFixed(1) + ' cm, holds ' + (G.Ice.cap(w, Math.floor(x), y, Math.floor(z)) / 1000).toFixed(2) + ' t, air ' + G.Ice.air(x, z).toFixed(1) + ' °C'; }));
  // 1. a person
  const man = await page.evaluate(() => { const W = G.Walk, p = W.p, [x, y, z] = AT; Object.assign(p, { x, y: y + 1, z, vy: 0, ground: true }); step(600); return cells(); });
  ok(man.water + man.crack === 0, 'a person stands on the ice for 10 s: ' + JSON.stringify(man));
  // 2. a sedan
  const sedan = await page.evaluate(() => { car('car'); step(600); return { ...cells(), r: HC.ice ? HC.ice.r : null, ride: !!G.Walk.ride }; });
  ok(sedan.water + sedan.crack === 0 && sedan.ride && sedan.r > 0 && sedan.r < .55, 'a sedan stands on it for 10 s: ' + JSON.stringify(sedan));
  // 3. a monster truck
  const mon = await page.evaluate(() => {
    const c = car('car_monster'), y0 = AT[1], o = { cracksFirst: 0, brokeAt: 0, maxTilt: 0, outAt: 0, out: null };
    for (let i = 1; i <= 60 * 40; i++) { step(1); const k = cells();
      if (!o.brokeAt && k.water) { o.brokeAt = i / 60; o.cracksFirst = k.crack; }
      if (o.brokeAt) o.maxTilt = Math.max(o.maxTilt, c.tilt || 0);
      if (!o.outAt && o.brokeAt && !G.Walk.ride) { o.outAt = i / 60; o.out = { y: c.y, wet: G.Drive.sunk(c) }; }
      if (o.outAt && i / 60 > o.outAt + 4) break; }
    const W = G.Walk, n = G.Drive.find(W.p); Object.assign(o, { y: c.y, bottom: G.Ground.drop(c.x, c.z, c.y + 1, 72), top: y0, offered: !!n && n.u === c, hole: cells(), holes: G.Ice.holes.size, wet: W.wet, roof: !W.wet && W.p.y > c.y + 6 && Math.hypot(W.p.x - c.x, W.p.z - c.z) < c.len / 2 });
    return o;
  });
  console.log(JSON.stringify(mon));
  ok(mon.brokeAt > 0 && mon.brokeAt < 15, 'a monster truck breaks through within 15 s (' + mon.brokeAt.toFixed(2) + ' s)');
  ok(mon.cracksFirst >= 10, 'cracks run before the ice gives way (' + mon.cracksFirst + ')');
  ok(mon.hole.water > 150, 'open water under the truck (' + mon.hole.water + ' cells)');
  ok(mon.maxTilt > .15, 'it goes down nose first (tilt ' + mon.maxTilt.toFixed(2) + ')');
  ok(mon.y < mon.top - 4 && Math.abs(mon.y - mon.bottom) < 1.5, 'it sinks to the bottom (' + mon.y.toFixed(1) + ', the bottom ' + mon.bottom + ', the ice ' + mon.top + ')');
  ok(mon.outAt > 0 && mon.out.wet, 'the player is thrown out when the water reaches the seats');
  // (a truck as tall as the lake is deep sits on its wheels at the bottom with its roof at the surface: the player may stand on it)
  ok((mon.wet || mon.roof) && !mon.offered, 'the player swims (or stands on the roof of the sunk truck) and is not offered to get back in (' + (mon.wet ? 'swims' : mon.roof ? 'on the roof' : 'neither') + ')');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'iceplay-hole.png') });
  // 4. the hole freezes over
  const fr = await page.evaluate(() => { const L = G.Life, w = G.Walk.w, [x, y, z] = AT, X = Math.floor(x), Z = Math.floor(z), at = () => w.get(X, y, Z); let young = 0, full = 0;
    for (let h = 0; h < 24 * 20 && !full; h += .25) { L.T += .25; G.Ice.t = 0; G.Ice.tick(1, G.Walk.p); if (!young && at() === G.Ice.B.young) young = h; if (at() === G.Ice.B.ice) full = h; }
    return { young, full, left: G.Ice.holes.size }; });
  ok(fr.young > 0 && fr.young < 8, 'young ice closes the hole after ' + fr.young + ' game h');
  ok(fr.full > 24 && fr.full < 24 * 20, 'ordinary ice again after ' + (fr.full / 24).toFixed(1) + ' game days');
  // 5. a frozen sea has no waves: the sheet of waves (23_sea.js) leaves the ice of the snow biome still, also by the shore of open water
  await page.close(); const sea = await browser.createBrowserContext().then(c => c.newPage()); sea.on('pageerror', e => errs.push(e.message));
  await sea.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 }); await sea.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 0 });
  const until2 = async (js, what) => { for (let i = 0; i < 600; i++) { if (await sea.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until2('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await sea.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { site: ['sea'], biome: 'snow' }); G.UIStart.setSeed(42); G.Game.play(); 1`);
  await until2('!!G.Walk.w && !!G.Walk.hud', 'the sea world'); await sleep(8000);
  await until2('!G.Walk.w.T.wS || G.Sea.cur >= 16384', 'the depth field of the sea');
  const fz = await sea.evaluate(() => { const W = G.Walk, w = W.w, s = w.meta.spawn, o = { ice: 0, lifted: 0, sea: 0, nsea: G.Sea.nsea, wS: !!w.T.wS, cur: G.Sea.cur };
    for (let z = s.z - 160; z < s.z + 160; z += 3) for (let x = s.x - 160; x < s.x + 160; x += 3) { const X = Math.floor(x), Z = Math.floor(z); let y = 120; for (; y > 1 && !w.get(X, y, Z); y--);
      const id = w.get(X, y, Z); if (id === G.Ice.B.ice) { o.ice++; if (G.Sea.lift(X + .5, Z + .5) > 0) o.lifted++; } else if (w.transp[id] === 2) o.sea++; }
    return o; });
  console.log('frozen sea: ' + JSON.stringify(fz));
  ok(fz.wS && fz.ice > 500 && fz.lifted === 0, 'no waves over the ice of a frozen sea (' + fz.lifted + ' of ' + fz.ice + ' ice cells lifted, ' + fz.nsea + ' wave texels)');
  if (SHOTS) await sea.screenshot({ path: path.join(SHOTS, 'iceplay-sea.png') });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) { console.log('✗ ' + (e.stack || e)); fail++; }
await browser.close();
console.log(fail ? fail + ' failed' : 'iceplay: all good'); process.exit(fail ? 1 : 0);
