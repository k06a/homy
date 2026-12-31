// Tall grass and tyre tracks (src/game/79_grass.js), in headless Chrome:
//   node tools/grass.test.mjs
// A savanna world (seed 7); the test finds a strip of tall dry grass near the start itself. The player drives a car through it, then:
//  - the tyres leave ruts: no plants over the ground, the ground in the trodden colour; under the body the plants are one cell high;
//  - regrowth follows the world clock only: one GRASS.grow step later one more plant cell stands in every rut, after all the steps the
//    column is exactly what the generator made and the records are gone;
//  - what is drawn follows: the blades of every column (Blade.scan) are those of its cells once the marks are meshed;
//  - a column made again by the generator gets the same track back (Grass.got), so does a reload (the Ent rows) and another player
//    (Net 'gt' cells through Grass.netIn);
//  - a vehicle the player does not drive (traffic) leaves tracks the same way;
//  - the player walks through the grass on the ground (not over it), and the legs go to the shader's list of walkers;
//  - the car stays on the ground in tall grass and breaks none of it (Crash): plants are not obstacles.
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
await page.evaluate(() => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 1, site: [], town: 0, biome: 'savanna', fence: 0, trees: 0, pets: 0 }); G.UIStart.setSeed(7); });
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
const res = await page.evaluate(() => {
  const W = G.Walk, L = W.w, Gr = G.Grass, GR = G.GRASS, M = G.MAT, p = W.p, out = {};
  const ground = (x, z) => { for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone, M.plain].includes(L.pm[id])) return y + 1; } return 0; };
  const col = (x, z, y0) => { const a = []; for (let y = y0 - 1; y < y0 + 5; y++) a.push(L.get(x, y, z)); return a.join(','); };
  const step = n => { for (let i = 0; i < n; i++) W.update(1 / 60); };
  const flush = () => { Gr.fT = 1; Gr.gT = 1; step(1); };
  // the strip: where two tyres 8 cells apart run longest through tall grass along +z (as tools/shots/grass.mjs finds it)
  const plants = (x, z) => { const y0 = ground(x, z); let n = 0; for (let y = y0; y < y0 + 5; y++) { const id = L.get(x, y, z); if (L.plant[id] && L.pm[id] === M.leaves) n++; else break; } for (let y = y0 + n; y < y0 + 14; y++) if (L.get(x, y, z)) return -9; return n; };
  // the way of the car (from 20 cells before the strip to 140 after it) without steps: a slope is fine, a step of more than one cell under the car stops it
  const flat = (x, z0) => { let q = null; for (let k = -20; k < 140; k += 2) { const g = ground(x, z0 + k); if (q != null && Math.abs(g - q) > 1) return false; q = g; for (let d = -5; d <= 5; d++) { const gd = ground(x + d, z0 + k); if (Math.abs(gd - g) > 1) return false; for (let y = gd + 1; y < gd + 9; y++) { const id = L.get(x + d, y, z0 + k); if (id && !L.plant[id] || L.occAt(x + d, y, z0 + k)) return false; } } } return true; };   // and open: nothing but plants over the ground (a fence, a wall, a lot's furniture would stop the car)
  const s0 = L.meta.spawn; let S = null, bn = 0;
  const ROAD_S0 = -40; for (let gz = -200; gz <= 200; gz += 6) for (let gx = -200; gx <= 200; gx += 6) { const x = Math.floor(s0.x + gx), z0 = Math.floor(s0.z + gz); if (z0 - 20 < 8 && z0 + 140 > ROAD_S0 - 6) continue; /* the way of the car must not cross the home street (40 cells wide since gw 32) */ let n = 0; for (let k = -12; k < 52; k += 2) n += Math.min(2, plants(x - 4, z0 + k)) + Math.min(2, plants(x + 4, z0 + k)); if (n > bn && flat(x, z0)) { bn = n; S = [x, z0]; } }
  out.strip = S.concat(bn);
  // the original columns along the way, before anything drives there
  const X0 = S[0] + .5, Z0 = S[1] - 16, XA = S[0] - 10, XB = S[0] + 12, ZA = Z0, ZB = Z0 + 136, inBox = r => r.x >= XA && r.x < XB && r.z >= ZA && r.z < ZB, orig = new Map();
  for (let z = ZA; z < ZB; z++) for (let x = XA; x < XB; x++) { const y = ground(x, z); if (y) orig.set(x + ',' + z, [y, col(x, z, y)]); }
  // the player's car
  const c = G.Town.build('car', X0, Z0, 0, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = ground(Math.floor(X0), Math.floor(Z0)); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: X0 + 3, y: c.y, z: Z0, vy: 0, yaw: 0, ground: true }); G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end();
  G.Drive.tank = 1, W.joy = [0, -.6]; step(200); G.Drive.tank = 1, W.joy = [0, 0]; step(90); c.v = 0; step(30); flush();   // (stopped for good: a car still creeping on marks new cells at every later world time)
  out.drove = Math.hypot(c.x - X0, c.z - Z0);
  const R = [...Gr.cells.values()].filter(r => r.ap && inBox(r) && orig.has(r.x + ',' + r.z));
  const ruts = R.filter(r => !r.c && r.ids.length >= 2), body = R.filter(r => r.c === 1 && r.ids.length >= 2);
  out.ruts = ruts.length; out.body = body.length;
  const plantsUp = r => { let n = 0; for (let i = 0; i < r.ids.length; i++) if (L.get(r.x, r.gy + 1 + i, r.z) === r.ids[i]) n++; else break; return n; };
  const above = r => { let n = 0; for (let i = 0; i < r.ids.length; i++) if (L.get(r.x, r.gy + 1 + i, r.z)) n++; return n; };
  if (!ruts.length) { out.dbg = [c.x, c.y, c.z, Gr.cells.size, [...Gr.cells.values()].slice(0, 5).map(r => [r.x, r.y, r.z, r.c, r.ap, r.ids && r.ids.length])]; return out; }
  out.rutFlat = ruts.every(r => above(r) === 0); out.rutTrod = ruts.every(r => L.get(r.x, r.gy, r.z) === Gr.trod(L, r.g));
  out.bodyOne = body.every(r => plantsUp(r) === 1 && above(r) === 1); out.bodyGround = body.every(r => L.get(r.x, r.gy, r.z) === r.g);
  // the same column made again by the generator: the record draws itself into it
  const r0 = ruts[0], ck = r0.ck, cx = Math.floor(r0.x / 16), cz = Math.floor(r0.z / 16);
  const cobj = L.cols.get(ck); L.cols.delete(ck); L.lastCol = null; const again = L.col(cx, cz);
  out.regenFlat = above(r0) === 0 && L.get(r0.x, r0.gy, r0.z) === Gr.trod(L, r0.g); again.mesh = cobj.mesh; again.ready = cobj.ready;
  // a reload: the Ent rows of the kind, into a fresh store, give the same records
  const rows = G.Ent.kinds.grass.save(), keep = new Map([...Gr.cells].map(([k, r]) => [k, [r.t, r.c]]));
  const cks = new Set([...Gr.cells.values()].map(r => r.ck)); Gr.cells = new Map(); Gr.byCol = new Map();
  for (const k of cks) { const o = L.cols.get(k); if (!o || o.mod) continue; L.cols.delete(k); L.lastCol = null; const n = L.col(o.cx, o.cz); n.mesh = o.mesh; n.ready = o.ready; }   // the land as a reload makes it
  G.Ent.kinds.grass.load(rows); out.afterLoad = Gr.cells.size; flush();
  out.dbgReload = [rows.length, keep.size, Gr.cells.size, ruts.filter(r => !Gr.cells.has(r.k)).length, [...keep].filter(([k, v]) => { const r = Gr.cells.get(k); return r && !(Math.abs(r.t - v[0]) < 1e-3 && r.c === v[1]); }).slice(0, 3).map(([k, v]) => [v, Gr.cells.get(k).t, Gr.cells.get(k).c])];
  out.reload = rows.length > 0 && [...keep].every(([k, v]) => { const r = Gr.cells.get(k); return !r ? true : Math.abs(r.t - v[0]) < 1e-3 && r.c === v[1]; }) && ruts.every(r => Gr.cells.has(r.k));
  // regrowth: one step of the world clock, one more plant cell in every rut; then all the steps: the land as the generator made it
  const T0 = G.Life.T, rts = [...Gr.cells.values()].filter(r => r.ap && !r.c && r.ids.length >= 2 && orig.has(r.x + ',' + r.z));
  G.Life.T = Math.max(...rts.map(r => r.t)) + GR.grow * 1.001; flush();
  out.grow1 = rts.length > 0 && rts.every(r => plantsUp(r) === 1 && above(r) === 1);
  G.Life.T = T0 + GR.grow * (GR.up + 3); flush();
  let same = 0, diff = 0; for (const [k, [y, s]] of orig) { const [x, z] = k.split(',').map(Number); if (col(x, z, y) === s) same++; else diff++; }
  out.dbgDiff = []; for (const [k, [y, s]] of orig) { const [x, z] = k.split(',').map(Number); if (col(x, z, y) !== s && out.dbgDiff.length < 4) out.dbgDiff.push([k, y, s, col(x, z, y), L.pal[92], L.pal[46]]); } out.diff = diff;
  out.restored = diff === 0 && same > 100; out.left = [...Gr.cells.values()].filter(inBox).length;
  // another player's cells: the same rut at the same world time
  const q = ruts[3]; Gr.netIn(G.Life.T, [q.x, q.y, q.z, 0]); flush();
  out.net = above(q) === 0 && L.get(q.x, q.gy, q.z) === Gr.trod(L, q.g);
  G.Life.T += GR.grow * (GR.up + 3); flush();
  // traffic: a car the player does not drive, moved by whatever moves it, flattens the grass the same way
  G.Drive.exit(true); G.Drive.end();
  const t = G.Town.build('car_van', X0, Z0, 0, { solo: 1, seed: 9 }); if (G.Town.cars.indexOf(t) < 0) G.Town.cars.push(t); t.y = ground(Math.floor(X0), Math.floor(Z0)); t.mode = 'park'; t.v = 0; G.Town.place(t, 0);
  const n0 = Gr.cells.size; step(1); for (let i = 0; i < 120; i++) { t.z += .3; t.v = 18; G.Town.place(t, 1 / 60); step(1); } flush();
  out.traffic = [...Gr.cells.values()].filter(r => r.ap && !r.c && r.ids.length && r.z > Z0 + 5 && r.z < t.z).length; out.trafficNew = Gr.cells.size - n0;
  // walking in the grass: the legs go to the shader
  Object.assign(p, { x: S[0] - 1.5, z: S[1] + 14, y: ground(S[0] - 2, S[1] + 14), vy: 0, fly: false, yaw: 0 }); G.Drive.tank = 1, W.joy = [0, -1]; for (let i = 0; i < 40; i++) { const e = W.cam.eye; e[0] = p.x; e[1] = p.y + 8; e[2] = p.z; step(1); } G.Drive.tank = 1, W.joy = [0, 0];   // (the camera follows the player only when a frame is drawn)
  out.through = Math.abs(p.y - ground(Math.floor(p.x), Math.floor(p.z))) < .6; out.walked = Math.hypot(p.x - S[0] + 1.5, p.z - S[1] - 14);
  out.dbgPart = [p.x, p.y, p.z, ...Gr.part.slice(0, 8), W.ride ? 1 : 0, p.fly ? 1 : 0, G.Sit.on ? 1 : 0];
  out.part = [0, 1, 2, 3, 4, 5, 6, 7].some(i => Math.abs(Gr.part[i * 4] - p.x) < .01 && Math.abs(Gr.part[i * 4 + 2] - p.z) < .01 && Gr.part[i * 4 + 3] > 2);
  return out;
});
// what is drawn follows the cells: the land round the player is meshed and read into blades (23_blade.js); then a strip is trodden, and once it is
// meshed again the blades of every column are those of its cells now
res.blades = await page.evaluate(async () => {
  const L = G.Walk.w, p = G.Walk.p, Gr = G.Grass, B = G.dbg.Blade, wait = ms => new Promise(r => setTimeout(r, ms));
  const load = async () => { for (let i = 0; i < 600; i++) { L.update(p.x, p.y, p.z, 100, L.fx, L.fz); if (L._idle && !L.dirty.size && !(G.MeshW.n > 0)) break; await wait(5); } };
  await load(); const seen = [...L.cols.values()].filter(q => q.mesh && Math.hypot(q.cx * 16 + 8 - p.x, q.cz * 16 + 8 - p.z) < 60), of = r => r.p + '|' + r.t, was = seen.map(q => of(B.scan(L, q)));
  for (let z = -20; z < 20; z++) for (let x = 6; x < 26; x++) Gr.mark(p.x + x, L.T.at(Math.floor(p.x + x), Math.floor(p.z + z)), p.z + z, G.Life.T, 0, 0);
  Gr.fT = 1; Gr.gT = 1; G.Walk.update(1 / 60); await load(); let bad = 0, trod = 0;
  seen.forEach((q, i) => { const a = q.tf; q.tf = null; const b = B.scan(L, q); if (of(b) !== was[i]) trod++; if (a && of(a) !== of(b)) bad++; });
  return [seen.length, trod, bad];
});
console.log(JSON.stringify(res));
await browser.close();
const fail = [];
if (!(res.drove > 60)) fail.push('the car did not drive through the strip');
if (!(res.ruts > 20)) fail.push('too few ruts in tall grass: ' + res.ruts);
if (!(res.body > 10)) fail.push('too few cells under the body: ' + res.body);
for (const k of ['rutFlat', 'rutTrod', 'bodyOne', 'bodyGround', 'regenFlat', 'reload', 'grow1', 'restored', 'net', 'part', 'through']) if (!res[k]) fail.push(k);
if (!(res.blades[1] > 1) || res.blades[2]) fail.push('blades drawn of cells that are gone (columns, trodden, stale): ' + res.blades);
if (res.left) fail.push('records left after full regrowth: ' + res.left);
if (!(res.traffic > 10)) fail.push('traffic left no ruts: ' + res.traffic);
if (fail.length) { console.log('FAIL: ' + fail.join('; ')); process.exit(1); }
console.log('OK');
