// Work vehicles that change the land (src/game/79_till.js), in headless Chrome:
//   node tools/till.test.mjs            (or PART=field | dump | snow)
// @parts PART=field,dump,snow
//  field (a meadow with fields of tall plants, seed 3): the tractor with a plough leaves ridges and grooves of turned earth where it went with the plough down and none
//    where it went with it up; the plants there are gone. The tractor with a mower cuts the tall grass to the stubble. Both come back with the
//    world clock only, step by step, to exactly what the generator made; a reload (the Ent rows), another player (Net 'gt') and a column made
//    again by the generator give the same picture;
//  dump: the dump truck loads earth from a pit behind it (one undo step), tips it out as a heap of the same number of cells that keeps the
//    angle of repose (no step over one cell between neighbouring columns of the heap), the heap undoes as one step;
//  snow (a snowy land): the roads lie under a cell of snow (the generator, GENV.gw 50) and are clear in an older world; the snowplough with
//    its blade down clears its lane to the road surface and leaves a bank on its right; the snow comes back and the bank melts by the clock.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PARTS = (process.env.PART || 'field,dump,snow').split(',');
const fail = [];

async function world(biome, seed, fn) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
  const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
  await page.evaluate((biome, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 1, site: [], town: 0, biome, fence: 0, trees: 0, pets: 0 }); G.UIStart.setSeed(seed); }, biome, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
  await page.evaluate(() => {   // helpers shared by the parts
    const W = G.Walk, L = W.w, M = G.MAT;
    window.T_ = {
      L, W,
      ground(x, z) { for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && !L.plant[id] && L.transp[id] !== 2) return y + 1; } return 0; },
      col(x, z, y0) { const a = []; for (let y = y0 - 3; y < y0 + 6; y++) a.push(L.get(x, y, z)); return a.join(','); },
      step(n) { for (let i = 0; i < n; i++) W.update(1 / 60); },
      flush() { G.Grass.fT = 1; G.Grass.gT = 1; W.update(1 / 60); },
      // a vehicle of the player at (x, z) facing +z, the player at the wheel, driven by the pedals (Drive.tank: the stick of the parts is throttle
      // and wheel, not a direction to drive to)
      drive(id, x, z, yaw = 0) {
        // (the player's own vehicle, Drive.own: nobody sits in it. One of the traffic, Town.build, comes with its driver, and with a rider beside him the wheel is not given up)
        const c = G.Drive.own(id, null, x, T_.ground(Math.floor(x), Math.floor(z)), z, yaw, 0); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c);
        c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
        Object.assign(W.p, { x: x + 3, y: c.y, z, vy: 0, yaw, ground: true }); G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); G.Drive.tank = 1; return c;   // (tank: the stick is the pedals here, as the parts drive by its numbers)
      },
      out() { if (W.ride) { G.Drive.exit(true); G.Drive.end(); } G.Drive.tank = 0; },
      // a flat run along +z from (x, z0): no step over a cell for len cells, w cells to each side
      flat(x, z0, len, w) { let q = null, g0 = null; for (let k = -10; k < len; k += 2) { const g = T_.ground(x, z0 + k); if (!g || q != null && Math.abs(g - q) > 1 || g0 != null && Math.abs(g - g0) > 3) return false; q = g; if (g0 == null) g0 = g; for (let d = -w; d <= w; d += 2) if (Math.abs(T_.ground(x + d, z0 + k) - g) > 1) return false; } return true; },
      tall(x, z) { const y0 = T_.ground(x, z); let n = 0; for (let y = y0; y < y0 + 6; y++) { const id = L.get(x, y, z); if (L.plant[id]) n++; else break; } return n; },
    };
  });
  try { return await fn(page); } finally { await browser.close(); }
}

if (PARTS.includes('field')) {
  const res = await world('meadow', 4, page => page.evaluate(() => {   // (world 4: its flat meadow has tall grass, 82 of the 210 the strip is rated by; world 3 had 29 left at world version 136)
    const { L, W, ground, col, step, flush, drive, out: leave, flat, tall } = T_, Gr = G.Grass, Ti = G.Till, K = G.TILL_K, TL = G.TILL, out = {};
    if (G.Farm.cars.size) G.Farm.drop(); G.Farm.update = () => {};   // the farming year (79_farm.js) holds still: its fields would change with the jumps of the clock below
    const s0 = L.meta.spawn; let S = null, bn = -1;
    for (let gz = -180; gz <= 180; gz += 8) for (let gx = -180; gx <= 180; gx += 8) {
      const x = Math.floor(s0.x + gx), z0 = Math.floor(s0.z + gz); if (z0 - 10 < 8 && z0 + 120 > -46) continue;   // not across the home street
      const onF = (px, pz) => { const Z = Math.floor(pz / 112), X = Math.floor((px + G.Field.sh(L.T, Z)) / 64); const k = G.Farm.field(X, Z); return !!k && k !== 4 && k !== 6; };   // (4, 6: meadows of hay)
      if (onF(x, z0) || onF(x, z0 + 110)) continue;   // a meadow, not a field of crops (since GENV gw 70 a field is clear of rocks and trees: flat enough to be picked)
      if (L.T.unders(x - 5, z0 - 14, x + 5, z0 + 60, []).length) continue;   // no bush in the way: a tractor breaks it, and a broken bush stays broken when the column is made again (the banks have bushes since gw 153)
      let n = 0; for (let k = 0; k < 40; k += 3) for (let d = -8; d <= 8; d += 4) n += Math.min(3, tall(x + d, z0 + k)); if (n > bn && flat(x, z0, 110, 9)) { bn = n; S = [x, z0]; }
    }
    if (!S) return { err: 'no flat meadow' };
    out.strip = S.concat(bn);
    const XA = S[0] - 14, XB = S[0] + 14, ZA = S[1] - 12, ZB = S[1] + 110, orig = new Map(), inBox = r => r.x >= XA && r.x < XB && r.z >= ZA && r.z < ZB;
    for (let z = ZA; z < ZB; z++) for (let x = XA; x < XB; x++) { const y = ground(x, z); if (y) orig.set(x + ',' + z, [y, col(x, z, y)]); }
    const diffs = () => { let d = 0; for (const [k, [y, s]] of orig) { const [x, z] = k.split(',').map(Number); if (col(x, z, y) !== s) d++; } return d; };
    // the generator alone: the columns made a second time before anything has driven there are the same, cell for cell
    const again = ks => { for (const k of ks) { const o = L.cols.get(k); if (!o || o.mod) continue; L.cols.delete(k); L.lastCol = null; if (o.fT != null) G.Farm.T = o.fT; const n = L.col(o.cx, o.cz); n.mesh = o.mesh; n.ready = o.ready; } };
    again([...L.cols].filter(([, o]) => o.cx * 16 < XB && o.cx * 16 + 16 > XA && o.cz * 16 < ZB && o.cz * 16 + 16 > ZA).map(e => e[0])); out.same = diffs() === 0;
    // the plough: up for the first stretch, then down
    const c = drive('tractor_plow', S[0] + .5, S[1] - 8); const z0 = c.z;
    W.joy = [0, -.7]; step(70); out.upRecs = [...Gr.cells.values()].filter(r => r.tk && inBox(r)).length;
    Ti.toggle(); out.on = c.tl.on; step(150); Ti.toggle(); W.joy = [0, 0]; step(120); flush(); flush();   // the plough up again and the tractor at rest before the clock jumps
    out.drove = Math.round(c.z - z0); out.tu = +c.inst.tu.toFixed(2);
    const P = [...Gr.cells.values()].filter(r => r.ap && r.tk === K.plow && inBox(r)), I = Ti.pal(L);
    out.plow = P.length; out.grooves = P.filter(r => r.v).length; if (!out.grooves) { leave(); return out; }
    out.ridge = P.filter(r => !r.v).every(r => L.get(r.x, r.gy, r.z) === I.ridge && !L.get(r.x, r.gy + 1, r.z));
    out.groove = P.filter(r => r.v).every(r => !L.get(r.x, r.gy, r.z) && L.get(r.x, r.gy - 1, r.z) === I.groove);
    // another player sends the same cells: the same record, kind and all
    const q = P.find(r => r.v); const was = [q.t, q.tk, q.v]; Gr.drop(q); Ti.unshow(L, L.cols.get(q.ck), q); Gr.netIn(was[0], [q.x, q.y, q.z, K.plow | G.TILL_V]); flush();
    const q2 = Gr.cells.get(q.k); out.net = !!q2 && q2.tk === K.plow && q2.v === 1 && !L.get(q.x, q.gy, q.z);
    // a reload: the Ent rows into a fresh store over the land as the generator makes it
    const rows = G.Ent.kinds.grass.save(), cks = new Set([...Gr.cells.values()].map(r => r.ck)), n0 = P.length;
    Gr.cells = new Map(); Gr.byCol = new Map();
    again(cks);
    out.regen = diffs() === 0;   // a column the generator makes again (before the rows come back): untouched
    G.Ent.kinds.grass.load(rows); flush();
    const P2 = [...Gr.cells.values()].filter(r => r.ap && r.tk === K.plow && inBox(r)); out.reload = P2.length === n0 && P2.every(r => r.v ? !L.get(r.x, r.gy, r.z) : L.get(r.x, r.gy, r.z) === I.ridge);
    // the clock: still furrows just before TILL.plow, level after it with no plants, then every plant back
    const T0 = Math.max(...P2.map(r => r.t)), T1 = Math.min(...P2.map(r => r.t)); G.Life.T = T1 + TL.plow - .01; flush(); out.still = P2.filter(r => Gr.cells.has(r.k)).every(r => r.v ? !L.get(r.x, r.gy, r.z) : L.get(r.x, r.gy, r.z) === I.ridge);
    G.Life.T = T0 + TL.plow + .01; flush(); out.level = P2.every(r => L.get(r.x, r.gy, r.z) === r.was[r.was.indexOf(r.gy) + 1]);
    G.Life.T = T0 + TL.plow + TL.mow * (G.GRASS.up + 2); flush(); flush();
    out.plowLeft = [...Gr.cells.values()].filter(r => r.tk && inBox(r)).length; out.plowDiff = diffs();
    leave(); G.Town.cars.splice(G.Town.cars.indexOf(c), 1);
    // the mower through the tall grass: stubble, then back a cell per TILL.mow
    const m = drive('tractor_mower', S[0] + .5, S[1] - 8); Ti.toggle(); step(90); W.joy = [0, -.6]; step(240); Ti.toggle(); W.joy = [0, 0]; step(120); flush(); flush();
    const Mw = [...Gr.cells.values()].filter(r => r.ap && r.tk === K.mow && inBox(r)); out.mow = Mw.length; if (!Mw.length) { leave(); return out; }
    const up = r => { let n = 0; for (let y = r.gy + 1; y < r.gy + 8; y++) if (L.plant[L.get(r.x, y, r.z)]) n++; else break; return n; };
    out.stub = Mw.every(r => up(r) === TL.stub); out.tallMown = Mw.filter(r => r.was.length / 2 >= 3).length;
    const M0 = Math.max(...Mw.map(r => r.t)); G.Life.T = M0 + TL.mow * 1.001; flush(); out.mowGrow = Mw.filter(r => r.was.length / 2 >= 3).every(r => up(r) === TL.stub + 1);
    G.Life.T = M0 + TL.mow * (G.GRASS.up + 2); flush(); flush(); out.mowLeft = [...Gr.cells.values()].filter(r => r.tk && inBox(r)).length; out.mowDiff = diffs();
    leave(); return out;
  }));
  console.log('field', JSON.stringify(res));
  if (res.err) fail.push('field: ' + res.err);
  else {
    if (res.upRecs) fail.push('the plough worked while up: ' + res.upRecs);
    if (!(res.drove > 30)) fail.push('the tractor did not drive: ' + res.drove);
    if (!(res.plow > 60 && res.grooves > 20)) fail.push('too few furrows: ' + res.plow + '/' + res.grooves);
    for (const k of ['same', 'ridge', 'groove', 'net', 'regen', 'reload', 'still', 'level', 'stub', 'mowGrow']) if (!res[k]) fail.push('field ' + k);
    if (res.plowLeft || res.plowDiff) fail.push('the field is not back as generated: ' + res.plowLeft + ' records, ' + res.plowDiff + ' columns');
    if (!(res.mow > 25 && res.tallMown > 10)) fail.push('too little mown: ' + res.mow + '/' + res.tallMown);
    if (res.mowLeft || res.mowDiff) fail.push('the meadow did not grow back: ' + res.mowLeft + ' records, ' + res.mowDiff + ' columns');
  }
}

if (PARTS.includes('dump')) {
  const res = await world('meadow', 7, page => page.evaluate(() => {
    const { L, W, ground, step, drive, out: leave, flat } = T_, Ti = G.Till, out = {};
    const s0 = L.meta.spawn; let S = null;
    for (let gz = 40; gz <= 200 && !S; gz += 8) for (let gx = -120; gx <= 120 && !S; gx += 8) { const x = Math.floor(s0.x + gx), z0 = Math.floor(s0.z + gz); if (z0 < 20) continue; if (flat(x, z0 - 30, 80, 10)) S = [x, z0]; }
    if (!S) return { err: 'no flat ground' };
    const c = drive('truck_dump', S[0] + .5, S[1]), h0 = G.Hist.at;
    Ti.toggle(); out.ld = c.tl.ld; out.loadStep = G.Hist.at === h0 + 1; const dug = G.Hist.list[G.Hist.at - 1]; out.dug = dug.rec.length;
    W.joy = [0, -.5]; let t = 0; while (c.z < S[1] + 26 && t++ < 900) step(1); W.joy = [0, 0]; t = 0; while (Math.abs(c.v) > .3 && t++ < 600) step(1); const zd = c.z;   // carry it away from the pit
    Ti.toggle(); out.on = c.tl.on; t = 0; while (c.tl.ld && t++ < 600) step(1); out.stood = out.ld - c.tl.ld;   // standing: the heap grows against the tailgate
    W.joy = [0, -.25]; t = 0; while (c.tl.ld && t++ < 900) step(1); W.joy = [0, 0]; step(200);                       // rolling on: the rest makes a ramp
    out.down = c.tl.on === 0 && c.tl.k < .05; out.at = Math.round(c.z - S[1]); out.zd = Math.round(zd - S[1]);
    W.joy = [0, -.6]; step(150); W.joy = [0, 0]; step(200); out.away = Math.round(c.z - S[1]);                           // away: the face it leaned on slumps
    const H = G.Hist.list[G.Hist.at - 1]; out.heapStep = G.Hist.at === h0 + 2;
    // the earth it left: every cell that is earth now and was not before, less the cells of earth that went
    const first = new Map(), last = new Map(); for (let i = 0; i < H.rec.length; i++) { const k = H.rec.x(i) + ',' + H.rec.y(i) + ',' + H.rec.z(i); if (!first.has(k)) first.set(k, H.rec.was(i)); last.set(k, H.rec.to(i)); }
    const E = c.tl.id || L.B.dirt; out.heap = 0; for (const [k, a] of first) out.heap += (last.get(k) === E && a !== E ? 1 : 0) - (a === E && last.get(k) !== E ? 1 : 0);
    // the heap: every column it added to, and its slope against its neighbours (one cell up per cell across at most)
    const cols = new Map(); for (const [k, a] of first) if (last.get(k) === E && a !== E) { const [x, y, z] = k.split(',').map(Number), q = x + ',' + z; cols.set(q, Math.max(cols.get(q) || 0, y)); }
    let steep = 0, top = 0; for (const k of cols.keys()) { const [x, z] = k.split(',').map(Number), g = ground(x, z); top = Math.max(top, g); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = ground(x + dx, z + dz); if (g - n > 1) { steep++; (out.sx = out.sx || []).push([x, z, dx, dz, g, n, L.get(x + dx, n - 1, z + dz), L.get(x, g - 1, z), !!(c.tl.hp && c.tl.hp.has(x + ',' + (g - 1) + ',' + z)), !!c.tl.hc]); } } }
    out.cols = cols.size; out.steep = steep; out.rise = top - ground(S[0], S[1] - 30);
    out.behind = [...cols.keys()].every(k => { const z = +k.split(',')[1]; return z < S[1] + out.at; });
    G.Hist.undo(L); out.undone = [...cols.keys()].every(k => { const [x, z] = k.split(',').map(Number); return ground(x, z) <= cols.get(k); });
    leave(); return out;
  }));
  console.log('dump', JSON.stringify(res));
  if (res.err) fail.push('dump: ' + res.err);
  else {
    if (!(res.ld > 200)) fail.push('the truck loaded too little: ' + res.ld);
    if (!res.loadStep || !res.heapStep) fail.push('loading and dumping are not one undo step each');
    if (res.heap !== res.ld) fail.push('earth lost or made on the way: ' + res.heap + ' of ' + res.ld);
    if (!(res.stood > 40)) fail.push('little poured standing: ' + res.stood);
    if (res.steep) fail.push('the heap is steeper than loose earth: ' + res.steep);
    if (!(res.rise >= 3)) fail.push('no heap: ' + res.rise);
    for (const k of ['down', 'behind', 'undone']) if (!res[k]) fail.push('dump ' + k);
  }
}

if (PARTS.includes('snow')) {
  const res = await world('snow', 5, page => page.evaluate(() => {
    const { L, W, ground, step, flush, drive, out: leave } = T_, Gr = G.Grass, Ti = G.Till, K = G.TILL_K, TL = G.TILL, out = {}, B = L.B;
    // the home street runs along x; its asphalt under snow
    const zc = Math.round(G.dbg.ROAD.c), x0 = Math.floor(L.meta.spawn.x) - 60, sn = [];
    for (let x = x0; x < x0 + 120; x += 4) { const g = ground(x, zc - 6); sn.push(L.get(x, g - 1, zc - 6) === B.snow && [B.asph, B.line].includes(L.get(x, g - 2, zc - 6)) ? 1 : 0); }
    out.snowRoad = sn.reduce((a, b) => a + b, 0) / sn.length;
    out.gw = L.T.gw;
    // the plough along the right lane (heading +x the right side is +z: the model's −x)
    const zl = zc + 9, c = drive('truck_plow', x0 + .5, zl, Math.PI / 2); Ti.toggle(); step(80);
    W.joy = [0, -.6]; step(220); W.joy = [0, 0]; step(80); Ti.toggle(); step(90); flush(); flush();   // the blade up (TILL.lift s) before the clock jumps: a released stick coasts (build 408), and a blade still down would clear the snow come back
    out.drove = Math.round(c.x - x0);
    const C = [...Gr.cells.values()].filter(r => r.ap && r.tk === K.snow && !r.v), Bk = [...Gr.cells.values()].filter(r => r.ap && r.tk === K.snow && r.v);
    out.clear = C.length; out.banks = Bk.length;
    out.bare = C.every(r => !L.get(r.x, r.gy, r.z) && L.get(r.x, r.gy - 1, r.z));
    out.bankSide = Bk.length > 0 && Bk.every(r => r.z > c.z) ;
    out.bankUp = Bk.every(r => L.get(r.x, r.gy + 1, r.z) === B.snow);
    const T0 = Math.max(...C.concat(Bk).map(r => r.t));
    G.Life.T = T0 + TL.snow + .01; flush(); flush(); out.back = C.every(r => L.get(r.x, r.gy, r.z) === B.snow);
    G.Life.T = T0 + TL.melt * 40; flush(); flush(); out.melted = Bk.every(r => L.get(r.x, r.gy + 1, r.z) !== B.snow || r.was[1] === B.snow); out.left = [...Gr.cells.values()].filter(r => r.tk).length;
    leave(); return out;
  }));
  console.log('snow', JSON.stringify(res));
  if (!(res.snowRoad > .8)) fail.push('the home street of a snowy land is not under snow: ' + res.snowRoad);
  if (!(res.drove > 40)) fail.push('the snowplough did not drive: ' + res.drove);
  if (!(res.clear > 100)) fail.push('too little snow cleared: ' + res.clear);
  if (!(res.banks > 20)) fail.push('no banks: ' + res.banks);
  for (const k of ['bare', 'bankSide', 'bankUp', 'back', 'melted']) if (!res[k]) fail.push('snow ' + k);
  if (res.left) fail.push('snow records left: ' + res.left);
}
if (fail.length) { console.log('FAIL: ' + fail.join('; ')); process.exit(1); }
console.log('OK');
