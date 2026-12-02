// The drivers of the game never roll into the water or over an edge (Pilot.edge, Drive.brink): a world with a ferry, where the home street
// ends on the quay in a turning place (Terr.rdc.term), the last stop of the bus line. Buses and cars are put on the line some way before the
// turning place and driven through it by the one physics (the player stands at the quay, so everything there is driven, not placed); not
// one of them may have a wheel in the water or any part of the body over the quay edge, or stray from the path of the line (since GENV.gw 75 the
// loop is as wide as the bus turns, Terr.rdc.L), and each must come out of the turning place on its way back. NOEDGE=1: the drivers without
// the sense of the edge (Pilot.edge), to see the test catch them.
//   node tools/quay.test.mjs            (SEED=3 KINDS=car_bus,car_bus,car,car_van)
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 3), NOEDGE = !!process.env.NOEDGE, KINDS = (process.env.KINDS || 'car_bus,car_bus,car,car_van').split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, site: ['island'], biome: 'meadow', ferry: 1 }, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
const info = await page.evaluate(noEdge => {
  const w = G.Walk.w, T = w.T, rc = T.rdc, N = G.Town.net(); if (!rc || !rc.term || !N || !N.bus) return { err: 'no ferry quay in this world' };
  G.Law.harm = () => false; if (noEdge) G.Pilot.edge = () => false;   // NOEDGE=1: the drivers without the sense of the edge (does the test catch them?)
  // the player hovers over the turning place: the land is made there and the cars in it are driven by the physics
  const p = G.Walk.p; if (!p.fly) G.Walk.act('fly'); Object.assign(p, { x: rc.x, z: rc.z, y: G.Town.ground(rc.x, rc.z, 90) + 40 || 120, vy: 0 });
  for (let i = 0; i < 120; i++) { G.Walk.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
  // the longest vehicle of the line must be able to keep to the loop: its smallest turning radius, with a margin, within the loop of the generator
  const b = G.Town.build('car_bus', 0, 0, 0, { solo: 1, seed: 1 }), rmin = b && G.Kin.rmin(b);
  return { rc: [rc.x, rc.z, rc.R, rc.L], fer: T.fer && [T.fer.xm, T.fer.e], n: N.bus.n, loop: N.bus.loop, gw: T.gw, rmin: rmin && +rmin.toFixed(1) };
}, NOEDGE);
if (info.err) { console.log('FAIL', info.err); await browser.close(); process.exit(1); }
console.log('quay', JSON.stringify(info));
// the land of the whole turning place loaded (the generator runs in workers, between the frames of the page): before it is, every car there
// is placed on its way, not driven, and the test would look at the placing instead of the driver
await page.waitForFunction(() => { const P = G.Town.net().bus; for (let i = P.loop - 450; i < Math.min(P.n, P.loop + 40); i += 5) if (!G.Town.loaded(P.x[i], P.z[i])) return false; return true; }, { timeout: 120000, polling: 500 });
let bad = 0;
if (info.rc[3] && !(info.rmin + 3 <= info.rc[3])) { bad++; console.log(`FAIL the loop of the turning place (${info.rc[3]}) is tighter than the bus turns (${info.rmin}) and a margin of 3`); }
for (const kind of KINDS) {
  // the car comes into the turning place from the street (P.loop: where the line comes back to its start, after the loop) and must leave it again
  const r = await page.evaluate(kind => {
    const w = G.Walk.w, T = w.T, rc = T.rdc, P = G.Town.net().bus, p = G.Walk.p, D = G.Drive;
    // the quay and the sense of the edge are tested here, not the traffic (tools/traffic.test.mjs): the car drives the line alone, every
    // other vehicle is taken off it now and while it drives (a town car standing at the start, or met in the loop, made the runs differ)
    const alone = () => { for (let i = G.Town.cars.length - 1; i >= 0; i--) if (G.Town.cars[i] !== c && G.Town.cars[i].kind !== 'ferry' && G.Town.cars[i].mode !== 'ferry') G.Town.cars.splice(i, 1); };
    let s0 = P.loop; while (s0 > 10 && Math.hypot(P.x[s0] - rc.x, P.z[s0] - rc.z) > rc.R) s0--; while (s0 > 10 && Math.hypot(P.x[s0] - rc.x, P.z[s0] - rc.z) < rc.R + 40) s0--;   // the whole turning place, from where the line comes near it
    s0 = Math.max(10, s0 - 40); const c = G.Town.addRoute(kind, P, s0, [], { solo: true, seed: 11 }); if (!c) return { err: 'no ' + kind };
    c.tq = 1; alone(); const F = T.fer; let inq = 0, onp = 0, wr = 0, ls = s0, dq = 1e9, dev = 0, wet = 0, edge = 0, wx = null, out = false, t = 0, mx = 0, back = 0;
    const end = Math.min(P.n - 2, P.loop + 40);   // past the start of the line again: out of the turning place
    for (let f = 0; f < 30 * 150; f++) {
      if (f % 15 === 0) alone(); G.Walk.update(1 / 30); w.update(p.x, p.y, p.z, 60); t += 1 / 30;
      if (G.Town.cars.indexOf(c) < 0) { out = true; break; }
      mx = Math.max(mx, Math.hypot(c.x - rc.x, c.z - rc.z) < rc.R + 30 ? 1 : 0); if (Math.hypot(c.x - rc.x, c.z - rc.z) < rc.R) { inq++; if (c.phy) onp++; } if (c.mode === 'back') back++;
      for (const u of c.units) { const s = Math.sin(u.yaw), cs = Math.cos(u.yaw), hl = u.len / 2, hw = u.wid / 2;
        for (const [a, b] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]) { const qx = u.x + s * a + cs * b; dq = Math.min(dq, (qx - F.xm) * F.e);
          if (D.wet(qx, u.y + 1, u.z + cs * a - s * b)) { wet++; if (!wx) wx = [Math.round(u.x), Math.round(u.z), +t.toFixed(1)]; } } }
      if (D.brink(c, c.x, c.z, c.yaw)) edge++;
      if (c.route) { const i = Math.round(c.route.s); if (i >= 0 && i < P.n) { let b = 1e9; for (let j = Math.max(0, i - 12); j < Math.min(P.n, i + 12); j++) b = Math.min(b, Math.hypot(P.x[j] - c.x, P.z[j] - c.z)); dev = Math.max(dev, b); } }
      // out: past the start of the line again (at P.loop + 2 the route of a closed line starts its next round from 0)
      if (c.route) { if (c.route.s < ls - 200) wr = 1; ls = c.route.s; }
      if (c.mode === 'route' && c.route && (wr ? c.route.s > end - P.loop : c.route.s > end && c.route.s < P.n - 2) && f > 30) { out = true; break; }
    }
    return { kind, phy: inq ? onp / inq : 0, dq: +dq.toFixed(1), dev: +dev.toFixed(1), wet, edge, wx, out, t: +t.toFixed(1), quay: mx, back, at: [Math.round(c.x), Math.round(c.z)], mode: c.mode, dbw: c.wq ? 'waits for ' + (c.wq === G.Walk.p ? 'the player' : c.wq.sp != null ? 'an animal' : 'somebody') + ' ' + Math.round(Math.hypot(c.wq.x - c.x, c.wq.z - c.z)) + ' away' : '', v: c.v, s: c.route && Math.round(c.route.s) };
  }, kind);
  const f = [r.err, !r.err && r.phy < .9 && 'driven by the physics only ' + Math.round(r.phy * 100) + '% of its time in the turning place (the test would see the placing, not the driver)', r.wet && 'in the water ' + r.wet + ' frames, first at ' + JSON.stringify(r.wx), r.edge > 15 && 'over an edge ' + r.edge + ' frames', r.dq < 0 && 'the body over the quay edge by ' + -r.dq, r.dev > 8 && 'could not keep to its path (off by ' + r.dev + ')', !r.out && 'did not come out of the turning place (' + r.mode + ' at ' + r.at + ', s ' + r.s + ', v ' + (r.v || 0).toFixed(1) + (r.dbw ? ', ' + r.dbw : '') + ')', !r.quay && 'never came to the quay'].filter(Boolean);
  if (f.length) bad++;
  console.log(`${f.length ? 'FAIL' : 'ok  '} ${kind.padEnd(10)} ${r.t} s, manoeuvre frames ${r.back}, nearest to the quay edge ${r.dq}, off the path up to ${r.dev} ${f.join(', ')}`);
}
await browser.close();
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
