// The traffic of the home street comes from its roads and goes on: node tools/rdhome.test.mjs
// Rule (docs/ARCHITECTURE.md, "The home street is a road like any other"): a car whose road ends in the home street drives on along it, a
// dead end it is not; a stall is taken by a car that fits it; a car backs out of its stall only while the lane is free, and those who come
// then wait short of the ground it sweeps. So nobody stands for good. In a real page, nothing drawn (tools/undrawn.mjs), four minutes of
// traffic by the house:
//   in      cars come from the road into the lanes, none jumps as it does, and they pass the house;
//   stand   nobody stands in the street longer than STAND seconds, save at a stop of its own, parked, or behind the player;
//   out     the decision alone: with a car coming the one in the stall waits, with the lane empty it sets off;
//   fit     a stall between two wide cars is no stall for a third;
//   far     a car that has to turn round where the land is not loaded does so all the same (it stood across the lane, 60 cars behind it).
// SEED=777 another world, WHY=1 the cars that stood.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), seed = +(process.env.SEED || 20261139), STAND = 60, MIN = 4;
const sleep = ms => new Promise(r => setTimeout(r, ms)), wait = { timeout: 0, polling: 200 };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
try {
  const page = await b.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
  await page.goto(process.env.URL || 'file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', wait); await sleep(1000);
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', wait);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', wait); await sleep(3000);
  await page.evaluate(() => {
    G.Bake.soft = make => make();   // (no worker answers inside one script)
    const p = G.Walk.p; p.y += 30; p.fly = true; window.HP = [p.x, p.z]; window.ST = { in: 0, by: 0, jump: 0, worst: 0, long: [] };
  });
  await sleep(6000);   // (the roads are told)
  for (let k = 0; k < MIN * 2; k++) await page.evaluate(STAND => {
    const T = G.Town, p = G.Walk.p, [x, z] = HP, dt = 1 / 30, was = new Map();
    for (let i = 0; i < 900; i++) {
      p.x = x; p.z = z; was.clear(); for (const c of T.cars) was.set(c, [c.mode, c.x, c.z]);
      T.update(dt, p);
      for (const c of T.cars) {
        const q = was.get(c); if (q && q[0] === 'route' && c.mode === 'lane') { ST.in++; c._in = 1; const d = Math.hypot(c.x - q[1], c.z - q[2]) - Math.abs(c.v) * dt; if (d > ST.jump) { ST.jump = d; ST.who = `${c.kind} ${q.slice(1).map(Math.round)} to ${Math.round(c.x)},${Math.round(c.z)}`; } }
        if (c._in && Math.abs(c.x - x) < 200) { c._in = 0; ST.by++; }
        const own = c.mode !== 'lane' && c.mode !== 'route' || c.route && c.route.at || Math.abs(c.x - x) > 1200 || Math.abs(c.z - z) > 60;
        c._t = own || Math.abs(c.v) > .5 ? 0 : (c._t || 0) + dt; ST.worst = Math.max(ST.worst, c._t);
        if (c._t > STAND && !c._l) { c._l = 1; ST.long.push(`${c.kind} ${c.mode} at ${(c.x - x).toFixed(0)},${(c.z - z).toFixed(0)}` + (c.gb ? c.gb.wall ? ' before a wall' : ` behind ${c.gb.k.kind} ${c.gb.k.mode} at ${(c.gb.k.x - x).toFixed(0)},${(c.gb.k.z - z).toFixed(0)}` : '')); }
      }
    }
  }, STAND);
  const r = await page.evaluate(() => ST); if (process.env.WHY) console.log(r);
  assert(r.in >= 5, `cars come from the road into the home street: ${r.in}`);
  assert(r.by >= 3, `they drive on past the house: ${r.by}`);
  assert(r.jump < 4, `none jumps as it does: ${r.jump.toFixed(1)} cells, ${r.who}`);
  assert(!r.long.length, `nobody stands in the street longer than ${STAND} s:\n  ${r.long.join('\n  ')}`);
  console.log(`ok in, stand: ${r.in} cars came from the road in ${MIN} minutes, ${r.by} were by the house, the longest stand ${r.worst.toFixed(0)} s, the largest jump ${r.jump.toFixed(1)} cells`);
  const o = await page.evaluate(() => {
    const T = G.Town, p = G.Walk.p, RD = G.dbg.ROAD, Y = Math.floor(p.y) - 30, near = Math.floor(HP[0] / 100);
    let L = null; for (let d = 0; d < 14 && !L; d++) L = T.shopLot(near + d) || T.shopLot(near - d); if (!L) return null;
    T.cars.splice(0); const sp = L[2];
    const car = (kind, x, z, yaw, mode) => { const c = T.build(kind, x, z, yaw, { solo: 1, seed: 7 }); if (T.cars.indexOf(c) < 0) T.cars.push(c); Object.assign(c, { x, z, yaw, mode, dir: 1, v: 0 }); T.place(c, 0); return c; };
    const c = car('car', sp.x - 200, RD.ln[1], Math.PI / 2, 'lane'); T.shopTrip(c, sp, null); const R = c.route; R.s = R.path.rv[0] - .5; R.at = 1; T.placeRoute(c, 0); const stood = [c.yaw, c.z - sp.z];
    const k = car('car', sp.x - 60, RD.ln[1], Math.PI / 2, 'lane'), res = { stood }; k.y = c.y; k.v = 30; res.come = T.outFree(c); k.x = sp.x + 60; res.gone = T.outFree(c); k.x = sp.x - 400; res.far = T.outFree(c);
    const a = car('car_van', L[1].x, L[1].z, 0, 'park'); R.at = 0; T.cars.splice(T.cars.indexOf(c), 1); T.cars.splice(T.cars.indexOf(k), 1); sp.car = null;
    res.gap = sp.x - L[1].x; res.wid = a.wid; res.slim = T.free(sp, 2 * res.gap - a.wid - 2); res.wide = T.free(sp, 2 * res.gap - a.wid); T.cars.splice(0); return res;
  });
  assert(o, 'a shop with a car park by the home street');
  assert(Math.abs(o.stood[0]) < .2 && Math.abs(o.stood[1]) < 5, `in its stall it faces the shop, between the lines: ${JSON.stringify(o)}`);
  assert(o.come === false && o.gone && o.far, `out of the stall only while the lane is free: ${JSON.stringify(o)}`);
  assert(o.slim && !o.wide, `a stall is taken by a car that fits it: ${JSON.stringify(o)}`);
  const f = await page.evaluate(() => {
    const T = G.Town, p = G.Walk.p, RD = G.dbg.ROAD; let x = 0; for (let d = 500; d < 4000 && !x; d += 50) for (const s of [1, -1]) if (!x && !T.loaded(p.x + s * d, RD.ln[0]) && !T.loaded(p.x + s * (d + 60), RD.ln[0])) x = p.x + s * d;
    const out = []; T.cars.splice(0); for (const [k, yaw] of [[0, -1], [1, 1], [0, 0]]) {   // (facing the other way, or across, off its lane)
      const c = T.build('car', x, 0, 0, { solo: 1, seed: 7 }); if (T.cars.indexOf(c) < 0) T.cars.push(c); const dir = k ? -1 : 1;
      Object.assign(c, { x, z: T.lz(Object.assign(c, { dir })) + 14, yaw: yaw * Math.PI / 2, mode: 'back', v: 0, stuck: 0, rev: 0, lost: 0 }); T.place(c, 0); const x0 = c.x; let t = 0;
      for (; t < 20 && T.cars.includes(c) && !(c.mode === 'lane' && Math.abs(c.z - T.lz(c)) < 1 && (c.x - x0) * dir > 30); t += 1 / 30) T.update(1 / 30, p);
      out.push([+t.toFixed(1), c.mode, Math.round((c.x - x0) * dir), +(c.z - T.lz(c)).toFixed(1)]); T.cars.splice(0); }
    return { x: x - p.x, out };
  });
  assert(f.x && f.out.every(q => q[0] < 15), `far: a car turned round where the land is not loaded drives on: ${JSON.stringify(f)}`);
  console.log(`ok far: turned round ${Math.round(f.x)} cells away, on land that is not loaded: ${JSON.stringify(f.out)}`);
  console.log('ok out, fit: the lane is looked at before backing out, a stall is measured before it is taken');
} finally { await b.close(); }
