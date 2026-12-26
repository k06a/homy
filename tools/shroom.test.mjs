// Small mushrooms under wheels (src/game/79_grass.js, Grass.knock), in headless Chrome:
//   node tools/shroom.test.mjs
// A mushroom forest (seed 7); the test finds a small mushroom near the start with an open way to it, puts the player's car 14 cells
// before it and drives into it. Then:
//  - the whole mushroom is gone at once (every block of it), as flagged records of its columns, and the car went on through it, nothing
//    broken for good (no edited chunk): to the wheels a small mushroom is no wall;
//  - a reload (the Ent rows into columns made again) keeps it knocked down; another player's cell (Net 'gt' with the flag) knocks it too;
//  - it grows back from the stem up by the world clock: after all the steps every block is what the generator made, the records gone;
//  - a big mushroom (a mushroom tree) is not small: Grass.comp says so, and the wheels still meet it as a wall: the car runs into one at
//    speed and breaks blocks off it (Crash, an edit of the land, sent and saved like any), and they never grow back.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate(() => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 1, site: [], town: 0, biome: 'mushroom', fence: 0, trees: 0, pets: 0 }); G.UIStart.setSeed(7); });
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
const res = await page.evaluate(() => {
  const W = G.Walk, L = W.w, Gr = G.Grass, GR = G.GRASS, M = G.MAT, p = W.p, out = {};
  const step = n => { for (let i = 0; i < n; i++) W.update(1 / 60); };
  const flush = () => { Gr.fT = 1; Gr.gT = 1; step(1); };
  const ground = (x, z) => { for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && !L.shroom[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone].includes(L.pm[id])) return y; } return -1; };
  const hard = (x, y, z) => { L.veh = 1; const s = L.solid(x, y, z); L.veh = 0; return s; };
  // a small mushroom with level open land before it for the whole car and some more, and after it (cells of the mushroom itself do not count)
  const s0 = L.meta.spawn; let T = null, big = null;
  const c = G.Town.build('car', s0.x, s0.z, 0, { solo: 1, seed: 7 }), hl = Math.ceil(c.units[0].len / 2), hw = Math.ceil(c.units[0].wid / 2);
  for (let gz = -300; gz <= 300 && !T; gz += 3) for (let gx = -300; gx <= 300 && !T; gx += 3) {
    const x = Math.floor(s0.x + gx), z = Math.floor(s0.z + gz), g = ground(x, z); if (g < 0) continue;
    for (let y = g + 1; y <= g + 3; y++) { const id = L.get(x, y, z); if (L.shroom[id] !== 1) continue;
      const m = Gr.comp(L, x, y, z); if (!m) { if (!big) big = [x, y, z]; continue; }
      let ok = m.cells.length >= 8; for (let k = -2 * hl - 8; k <= hl + 6 && ok; k++) for (let d = -hw - 1; d <= hw + 1 && ok; d++) { const gg = ground(x + d, z + k); if (gg < 0 || Math.abs(gg - g) > 1) ok = false; for (let Y = gg + 1; Y < gg + 7 && ok; Y++) if (hard(x + d, Y, z + k)) ok = false; }
      if (ok) { T = { x, y, z, g, m }; break; } } }
  if (!T) return { err: 'no small mushroom with an open way', big };
  out.at = [T.x, T.y, T.z, T.m.cells.length / 4, T.m.cols.length / 3];
  const orig = []; for (let i = 0; i < T.m.cells.length; i += 4) orig.push([T.m.cells[i], T.m.cells[i + 1], T.m.cells[i + 2], T.m.cells[i + 3]]);
  const now = () => orig.filter(([x, y, z, id]) => L.get(x, y, z) === id).length;
  const mods0 = [...L.cols.values()].filter(o => o.mod).length;
  const X0 = T.x + .5, Z0 = T.z - hl - 6; c.x = X0; c.z = Z0; c.yaw = 0; if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = T.g + 1; c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: X0 + 3, y: c.y, z: Z0, vy: 0, yaw: 0, ground: true }); G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end();
  out.hl = hl; G.Drive.tank = 1, W.joy = [0, -.6]; for (let i = 0; i < 400 && c.z < T.z + 3; i++) step(1); G.Drive.tank = 1, W.joy = [0, 0]; c.v = 0; step(30); flush();   // through it, then stop: the way is open only so far
  out.car = [c.x - X0, c.z - Z0];
  out.left = now(); out.knocked = out.left === 0;
  const recs = [...Gr.cells.values()].filter(r => r.sh && orig.some(o => o[0] === r.x && o[2] === r.z));
  out.recs = recs.length; out.through = c.z > T.z + 2; out.mode = [c.mode, c.v, !!W.ride]; out.mods = [...L.cols.values()].filter(o => o.mod).length - mods0;
  // a reload: the rows into columns made again by the generator
  const rows = G.Ent.kinds.grass.save(); out.rowFlag = rows.filter(r => r.c & GR.sh).length;
  const cks = new Set(recs.map(r => r.ck)); Gr.cells = new Map(); Gr.byCol = new Map();
  for (const k of cks) { const o = L.cols.get(k); if (!o || o.mod) continue; L.cols.delete(k); L.lastCol = null; const n = L.col(o.cx, o.cz); n.mesh = o.mesh; n.ready = o.ready; }
  out.regen = now(); G.Ent.kinds.grass.load(rows); flush(); out.reload = now() === 0;
  // it grows back: a step later some of it stands again (from the stem up), after all the steps all of it
  const t0 = Math.max(...recs.map(r => r.t)); G.Life.T = t0 + GR.grow * 1.001; flush(); out.grow1 = now();
  G.Life.T = t0 + GR.grow * (GR.up + 3); flush(); out.back = now(); out.restored = out.back === orig.length && ![...Gr.cells.values()].some(r => r.sh);
  // another player's knock: the flagged cells of its columns
  const q = []; for (let i = 0; i < T.m.cols.length; i += 3) q.push(T.m.cols[i], T.m.cols[i + 2], T.m.cols[i + 1], GR.sh); Gr.netIn(G.Life.T, q); flush(); out.net = now() === 0;
  G.Life.T += GR.grow * (GR.up + 3); flush(); out.net2 = now() === orig.length;
  // a big one is no small mushroom: a wall to the wheels
  out.big = big ? [big, Gr.comp(L, ...big) === null, hard(...big)] : null;
  // a mushroom tree (a stem from the ground up over 5 cells) with an open way to it: the car runs into it at speed and breaks it, for good
  let B = null;
  for (let gz = -320; gz <= 320; gz += 3) for (let gx = -320; gx <= 320 && gz < 1e9; gx += 3) {
    const x = Math.floor(s0.x + gx), z = Math.floor(s0.z + gz), g = ground(x, z); if (g < 0) continue;
    let h = 0; while (h < 12 && L.shroom[L.get(x, g + 1 + h, z)] === 1) h++; if (h < 6 || Gr.comp(L, x, g + 1, z)) continue;
    let dm = 0; for (let k = -2 * hl - 12; k <= -4 && dm < 9; k++) for (let d = -hw - 1; d <= hw + 1 && dm < 9; d++) { const gg = ground(x + d, z + k); dm = Math.max(dm, gg < 0 ? 9 : Math.abs(gg - g)); }
    if (!B || dm < B.dm) B = { x, z, g, h, dm }; if (dm <= 1) gz = 1e9;
  }
  if (B) {
    const tree = () => { let n = 0; for (let z = B.z - 8; z <= B.z + 8; z++) for (let x = B.x - 8; x <= B.x + 8; x++) for (let y = B.g + 1; y < B.g + 30; y++) if (L.shroom[L.get(x, y, z)] === 1 && !Gr.comp(L, x, y, z)) n++; return n; };   // (of trees: a small mushroom at its foot grows back, as it should)
    // the forest is dense: the way to it is cleared in the land data (no edit), from the ground up over the car's height
    for (let k = -2 * hl - 12; k <= -4; k++) for (let d = -hw - 1; d <= hw + 1; d++) { const gg = ground(B.x + d, B.z + k); for (let Y = gg + 1; Y < gg + 14; Y++) L.put(B.x + d, Y, B.z + k, 0); }
    const n0 = tree(), m0 = [...L.cols.values()].filter(o => o.mod).length;
    c.x = B.x + .5; c.z = B.z - hl - 10; c.y = B.g + 1; c.yaw = 0; c.v = 0; G.Town.place(c, 0);
    G.Drive.tank = 1, W.joy = [0, -1]; step(240); G.Drive.tank = 1, W.joy = [0, 0]; step(120); flush(); for (let i = 0; i < 30; i++) step(4);
    const n1 = tree(); G.Life.T += GR.grow * (GR.up + 3); flush(); const n2 = tree();
    out.tree = { at: [B.x, B.z, B.h, B.dm], car: [c.x - B.x, c.z - B.z], before: n0, hit: n1, later: n2, mods: [...L.cols.values()].filter(o => o.mod).length - m0 };
  }
  return out;
});
console.log(JSON.stringify(res));
await browser.close();
const fail = [];
if (res.err) fail.push(res.err);
else {
  if (!res.knocked) fail.push('the mushroom is still standing: ' + res.left + ' blocks');
  if (!res.through) fail.push('the car did not go through: ' + res.car);
  if (res.mods) fail.push('chunks edited: ' + res.mods);
  if (!(res.recs > 0) || !(res.rowFlag > 0)) fail.push('no flagged records');
  if (!res.reload) fail.push('reload');
  if (!(res.grow1 > 0 && res.grow1 < res.at[3])) fail.push('one step of regrowth: ' + res.grow1);
  if (!res.restored) fail.push('not all back: ' + res.back);
  if (!res.net || !res.net2) fail.push('net');
  if (!res.big || !res.big[1] || !res.big[2]) fail.push('big mushroom');
  if (!res.tree) fail.push('no mushroom tree with an open way');
  // (a small mushroom that stands against the stem is one body with it here, and it does grow back: a cell or two of the tenth allowed)
  else if (!(res.tree.hit < res.tree.before && res.tree.later - res.tree.hit <= (res.tree.before - res.tree.hit) * .1 && res.tree.mods > 0)) fail.push('the mushroom tree: ' + JSON.stringify(res.tree));
}
console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'OK');
process.exit(fail.length ? 1 : 0);
