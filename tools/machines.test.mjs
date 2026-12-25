// The machines of the farming year are vehicles with a driver (src/game/79_farm.js), in headless Chrome: node tools/machines.test.mjs
//   HTML=/path/to/index.html node tools/machines.test.mjs   — against another build;  OPS=0,1 — which machines (0 combine, 1 plough, 2 seeder, 3 mower)
// For each machine, at a moment its field is being worked near the start of the world:
//  (the land around its way loads first with the clock held and no machine made, as the player would find it on arrival)
//  1. it is a vehicle of the street (Town.cars) with a resident at the wheel, of its kind, with the key of its job
//  2. 50 s near the player: it drives with the shared physics of vehicles (Pilot, Drive), keeps up with the clock of its field (a lag of a few
//     cells at most on average, never far behind), never stands still long while it should be working, and is never inside the blocks
//  3. the combine's header follows the field (Drive.lift: lifted over a hump, never through the soil)
//  4. the player takes the wheel: the farmer moves over to the other seat and rides along (the cab of the combine has one too: nobody is put out of a vehicle, tools/cede.test.mjs), the machine is the player's; let go, the farmer takes the wheel again and drives on
//     along its way
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 5), OPS = (process.env.OPS || '0,1').split(',').map(Number), SECS = +(process.env.SECS || 50);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const check = (what, ok, info) => { console.log((ok ? '✓ ' : '✗ ') + what + (ok ? '' : ' ' + JSON.stringify(info))); if (!ok) fail++; };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 }); page.on('pageerror', e => console.log('page error:', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page'); await sleep(3000);
await page.evaluate(seed => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 1, site: ['lake'], town: 0, biome: 'meadow', fence: 0, trees: 2, pets: 0 }); G.UIStart.setSeed(seed); }, SEED);
await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library'); await sleep(3000);
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000);

for (const op of OPS) {
  const name = ['combine', 'plough', 'seeder', 'mower'][op];
  // a block near the start whose machine is at work in the first part of a plot by day; the player hovers beside it, out of its way
  // (what a plot is is known once the workers told the land around it: Farm.field answers undefined till then, so the search is
  // asked again while it met plots not known yet; asked once, three seconds into the world, it found every plot unknown)
  let at = null; for (let tries = 0; tries < 90 && (!at || at.wait); tries++) { if (tries) await sleep(2000); at = await page.evaluate(op => {
    const W = G.Walk, F = G.Farm, s = W.w.meta.spawn, ok = op === 3 ? k => k === 4 || k === 6 : k => k && k !== 4 && k !== 6;
    window.hourAt = T => { const L = G.Life, h = T % 24; L.T = T; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; };
    let m = null, T = 0, und = 0;
    for (let r = 0; r < 30 && !m; r++) for (let gz = -r; gz <= r && !m; gz++) for (let gx = -r; gx <= r && !m; gx++) {
      if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
      const Z = Math.floor(s.z / 112) + gz, X = Math.floor((s.x + G.Field.sh(W.w.T, Z)) / 64) + gx, k = F.field(X, Z); if (k === undefined && r < 12) und++; if (!k || !ok(k)) continue;
      for (let d = 60; d < 60 + G.FARM.L && !m; d += .002) { const h = d * 24 % 24; if (h < 9 || h > 17) continue; const q = F.machine(X, Z, op, d * 24); if (q && q.on && q.z > q.o.z0 + 20 && q.z < q.o.z0 + 40 && q.x < q.o.x0 + 30) { m = q; T = d * 24; } }
    }
    if (!m) return und ? { wait: und } : null;
    hourAt(T); const p = W.p; p.fly = true; p.x = m.x - 20; p.z = m.z + 30; p.y = W.w.T.at(p.x, p.z) + 25; window.FT = T; window.FM = m; { const b = G.Field.block(W.w.T, m.o.gx, m.o.gz, {}); window.FB = [b.bx, b.bz]; };   // (the machine of this block of fields: with several kinds tried in one page there are others of its kind about, far off on land that is not loaded)
    return { x: m.x, z: m.z, T };
  }, op); }
  if (at && at.wait) at = null;
  check(`${name}: a field at work near the start`, !!at, at); if (!at) continue;
  // the land around its way loads (the clock held)
  const land = await page.evaluate(async op => { const t0 = performance.now(); let ok = false, fr = 0; G.FARM.see0 = G.FARM.see; G.FARM.see = 0; const P = G.Farm.plan(FB[0], FB[1], op); for (let i = 0; performance.now() - t0 < 180000; i++) { fr = i; hourAt(FT); G.Walk.update(1 / 30); if (i % 10 === 0) await new Promise(r => setTimeout(r, 30)); let all = i > 200;   /* (the land comes from workers in its own time, whatever else the machine runs: the wait is for the land, bounded by the clock on the wall and not by a count of frames, which a busy machine spends in a few seconds) */ for (let k = -2; k <= 12 && all; k++) { const a = P.W.at(FM.s + k * 10); if (!G.Town.loaded(a[0], a[1])) all = false; } if (all) { ok = true; break; } }
    const p = G.Walk.p, land = { ok, frames: fr, s: Math.round((performance.now() - t0) / 1000), p: [Math.round(p.x), Math.round(p.y), Math.round(p.z)], fly: !!p.fly, ride: !!G.Walk.ride, m: [Math.round(FM.x), Math.round(FM.z)], here: G.Town.loaded(p.x, p.z), way: Array.from({ length: 15 }, (_, i) => { const a = P.W.at(FM.s + (i - 2) * 10); return (G.Town.loaded(a[0], a[1]) ? '+' : '-') + Math.round(Math.hypot(a[0] - p.x, a[1] - p.z)); }).join(' '), r: Math.round(G.Sim.r(100)), view: Math.round(G.Quality.view()), cols: G.Walk.w.cols ? G.Walk.w.cols.size : 0, land: (w => ({ noGen: !!w.noGen, hi: !!w.hi, q: w.queue.length, gpend: w.gpend.size, gwait: w.gwait.size, gneed: w.gneed.size, dirty: w.dirty.size, want: w.want.length || w.want.size, idle: !!w._idle, pool: [G.LodPool.ok, !!w.pid], col: Array.from({ length: 15 }, (_, i) => { const a = P.W.at(FM.s + (i - 2) * 10), c = w.cols.get(G.ckey(Math.floor(a[0]) >> 4, Math.floor(a[1]) >> 4)); return !c ? 'x' : c.ready ? 'r' : 't' + c.todo + (c.mesh ? 'm' : ''); }).join(' ') }))(G.Walk.w) };
    G.FARM.see = G.FARM.see0; for (let i = 0; i < 900 && ![...G.Farm.cars.values()].some(c => c.fp.op === op && c.fp.bx === FB[0] && c.fp.bz === FB[1]); i++) { hourAt(FT); G.Walk.update(1 / 30); if (i % 10 === 9) await new Promise(r => setTimeout(r, 30)); } for (let i = 0; i < 60; i++) { hourAt(FT); G.Walk.update(1 / 30); } return land; }, op);   // (and once it is known who drives it: the farmers of the village come from a worker, 79_farm_folk.js)
  //   // (the machine is made on loaded land: none while it loads, so it never plans round land that is not there yet)
  check(`${name}: the land round its way is loaded`, land.ok, land);
  const car = await page.evaluate(op => {
    const c = [...G.Farm.cars.values()].find(c => c.fp.op === op && c.fp.bx === FB[0] && c.fp.bz === FB[1]);
    if (!c) { const F = G.Farm, p = G.Walk.p, P = F.plan(FB[0], FB[1], op), q = P && F.sOf(P, F.T), a = q && P.W.at(q.s);   // (why there is none: what Farm.machines looks at)
      return { none: 1, plan: !!P, at: q ? [Math.round(q.s), q.n, q.on] : null, d: a && Math.round(Math.hypot(a[0] - p.x, a[1] - p.z)), see: G.FARM.see, loaded: a && G.Town.loaded(a[0], a[1]), who: G.FarmFolk.ready(FB[0], FB[1]) === undefined ? 'not known' : !!G.FarmFolk.ready(FB[0], FB[1]), cars: [...F.cars.keys()], T: +F.T.toFixed(2), FT: +FT.toFixed(2), fm: [Math.round(FM.s), FM.n] }; }
    const d = c.units[0].occ[0];
    return { kind: c.kind, mode: c.mode, fk: c.fk, inTown: G.Town.cars.includes(c), driver: !!(d && typeof d === 'object' && d.inst), crew: c.crew.length };
  }, op);
  check(`${name}: a vehicle of the street with a resident at the wheel`, car && !car.none && car.inTown && car.mode === 'farm' && car.driver && /^farm:/.test(car.fk) && car.kind === ['combine', 'tractor_plow', 'tractor', 'tractor_mower'][op], car);
  if (!car || car.none) continue;
  const run = await page.evaluate(async (op, SECS) => {
    const W = G.Walk, F = G.Farm, D = G.Drive, p = W.p, px = p.x, py = p.y, pz = p.z; let n = 0, phy = 0, nl = 0, lagS = 0, lagM = 0, still = 0, stillM = 0, bur = 0, hd = 0, moved = 0, lx = null, lz = null;
    for (let i = 0; i < SECS * 30; i++) {
      p.x = px; p.y = py; p.z = pz; p.vy = 0; W.update(1 / 30); if (i % 60 === 0) await new Promise(r => setTimeout(r, 10));
      const c = [...F.cars.values()].find(c => c.fp.op === op && c.fp.bx === FB[0] && c.fp.bz === FB[1]); if (!c) continue; n++;
      const q = F.sOf(c.fp, F.T), lag = q && c.fg ? q.s - c.fg.s : 0; lagS += Math.abs(lag); lagM = Math.max(lagM, lag);
      { const a = c.len / 2 + 6 + Math.abs(c.v) * .6; if (G.Town.loaded(c.x, c.z) && G.Town.loaded(c.x + Math.sin(c.yaw) * a, c.z + Math.cos(c.yaw) * a)) { nl++; if (c.phy) phy++; } }   // (where the land under it and ahead is loaded: the exact voxels are only so far round the player, and a slow machine loads them late)
      if (q && q.v > .5 && Math.abs(c.v) < .2) { still++; stillM = Math.max(stillM, still); } else still = 0;
      if (i % 15 === 0 && D.buried(c, c.x, c.z, c.yaw, 1)) bur++;
      if (lx != null) moved += Math.hypot(c.x - lx, c.z - lz); lx = c.x; lz = c.z; hd = Math.max(hd, c.inst.hd || 0);
    }
    return { n, loaded: +(nl / Math.max(1, n)).toFixed(2), phy: +(phy / Math.max(1, nl)).toFixed(2), lag: +(lagS / Math.max(1, n)).toFixed(2), lagMax: +lagM.toFixed(1), still: +(stillM / 30).toFixed(1), bur, hd: +hd.toFixed(4), moved: Math.round(moved) };
  }, op, SECS);
  check(`${name}: ${SECS} s driven by the shared physics, keeping up with its field`, run.n > SECS * 25 && run.loaded > .5 && run.phy > .9 && run.lag < 4 && run.lagMax < 20 && run.still < 6 && run.moved > SECS * 1.2, run);
  check(`${name}: never inside the blocks`, !run.bur, run);
  if (op === 0) check(`${name}: the header stays down or lifts over a hump, no further than its lift`, run.hd >= 0 && run.hd <= Math.atan(5 / (20 - .3 - 4)) + 1e-3, run);
  // the player takes the wheel and lets go
  const swap = await page.evaluate(async op => {
    const W = G.Walk, F = G.Farm, D = G.Drive, p = W.p, c = [...F.cars.values()].find(c => c.fp.op === op && c.fp.bx === FB[0] && c.fp.bz === FB[1]), o = c.units[0].occ[0];
    p.fly = false; p.x = c.x; p.z = c.z; p.y = c.y + 2;
    D.enter({ u: c.units[0], n: 0, now: 1 }); const u = c.units[0], r = { mine: W.ride && W.ride.car === c, mode: c.mode, out: u.occ.indexOf(o) > 0 && u.crew.includes(o) };
    for (let i = 0; i < 60; i++) W.update(1 / 30);
    // then back up in the air beside it, as before (a player standing at the door is in its way, and the farmer waits)
    D.leave(W.ride, W.seat); p.fly = true; p.x = c.x - 20; p.z = c.z + 30; p.y = c.y + 25; r.back = c.mode; r.again = c.units[0].occ[0] === o; let lx = c.x, lz = c.z, mv = 0;
    for (let i = 0; i < 300; i++) { W.update(1 / 30); mv += Math.hypot(c.x - lx, c.z - lz); lx = c.x; lz = c.z; if (i % 60 === 0) await new Promise(r => setTimeout(r, 10)); }
    r.on = +mv.toFixed(1); r.mode2 = c.mode; return r;
  }, op);
  check(`${name}: the player takes the wheel, the farmer moves over to the other seat and rides along`, swap.mine && swap.mode === 'you' && swap.out, swap);
  check(`${name}: let go, the farmer takes the wheel again and drives on`, swap.back === 'farm' && swap.again && swap.on > 3 && swap.mode2 === 'farm', swap);
  await page.evaluate(() => { for (const c of [...G.Farm.cars.values()]) { const i = G.Town.cars.indexOf(c); if (i >= 0) G.Town.cars.splice(i, 1); } G.Farm.cars.clear(); });
}
await browser.close();
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
