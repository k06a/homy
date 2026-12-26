// Nobody of the road traffic vanishes before the eyes (74_town.js: Town.roadIn, seen), in headless Chrome:   node tools/roadin.test.mjs
// Anton, 2026-12-02, as a guest: a motorcyclist took him somewhere, stopped, and was gone once he sat down; every inhabitant may go
// anywhere and act deterministically. The vehicles of the roads between towns (rdn) are made where a lane comes into
// sight and used to be dropped at the end of their road, at the edge of the town it leads to: the one he rode stood still there while
// he sat in it and was gone with its rider the moment he got off.
//   1. a ride to the end of a road into a planned town: the vehicle never leaves the world, drives on along the streets to a stall left to
//      strangers and parks there; its people get out (afoot); after the player gets off it is still there;
//   2. standing at the edge of a town where roads end, for a minute of traffic: no vehicle within sight leaves the world, and none stands
//      at the end of its road while its route goes on counting (a car frozen in place "at speed").
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate(P => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(+(process.env.SEED || 20261129)); G.Game.play(); }, TOWN).catch(() => page.evaluate(P => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(20261129); G.Game.play(); }, TOWN));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000);
const fails = [];
// a road lane that ends at a street of a planned town with a car park or two (where a visitor can find a stall), the nearest such ends to home first;
// the first whose last stretch is open (a road that runs into rock is another story: tools/geo.test.mjs and the tunnels)
const roads = await page.evaluate(() => {
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 400) continue; const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones || Q.parking.reduce((a, l) => a + l.stalls.length, 0) < 12) continue;   // (a town with room for visitors: a grown village of 7 buildings has 2 stalls, build 454)
    { const net = G.Urban.net(Q), hx = P.x[e] - P.x[e - 8], hz = P.z[e] - P.z[e - 8], hl = Math.hypot(hx, hz) || 1; if (!net || !G.Urban.gate(Q, net, P.x[e], P.z[e], hx / hl, hz / hl)) continue; }   // (and a street where the road ends: since build 454 many roads end 130 to 540 cells short of the streets of their town)
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, dir, town: s.name, ln: G.RD_CLS[r.cls].ln ? 1 : 0 });
  }
  L.sort((a, b) => b.ln - a.ln || a.d - b.d);   // (a road with lanes first: a dirt track has a car every five minutes at its busiest hour, Town.rdPeak, and since SIZE_GW the nearest road into a town is often a track from a village)
  window.RL = L.slice(0, 6); return RL.map(o => o.town);
});
if (!roads.length) { console.log('FAIL: no road ends at a planned town'); process.exit(1); }
const go = (s, up) => page.evaluate((s, up) => { const W = G.Walk, p = W.p, P = RP; p.fly = true; p.x = P.x[s] + 8; p.z = P.z[s] + 8; p.y = G.Town.hAt(P.x[s], P.z[s], P) + up; W.night = false; return 1; }, s, up);
let road = null;
for (let i = 0; i < roads.length && !road; i++) {
  const n = await page.evaluate(i => { window.RP = G.Town.rdPath(RL[i].r, RL[i].dir, 0); return RP.n; }, i);
  await go(n - 160, 25); await sleep(8000);
  const open = await page.evaluate(() => { const P = RP, w = G.Walk.w, T = G.Town; for (let i = P.n - 200; i < P.n - 20; i += 2) { const y = Math.round(T.hAt(P.x[i], P.z[i], P)), X = Math.floor(P.x[i]), Z = Math.floor(P.z[i]); for (let k = 2; k < 6; k++) if (w.solid(X, y + k, Z)) return false; } return true; });
  console.log('road into', roads[i], 'of', n, 'cells', open ? '' : '(runs into rock: next)'); if (open) road = { town: roads[i], n };
}
if (!road) { console.log('FAIL: every road into a planned town runs into rock'); process.exit(1); }

// ----- 1. a ride along to the end of the road -----
const ride = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, D = G.Drive, P = RP;
  const c = T.addRoute('car', P, P.n - 170, [], { solo: true, seed: 0x5eed }); if (!c) return { err: 'no car' };
  const rt = T.rdTraffic; T.rdTraffic = () => {}; T.cars = [c];   // (this ride is about a town with a stall left: the traffic of the road would take the last of them)
  c.rdn = 1; const u = c.units[0]; for (let j = 1; j < u.occ.length; j++) if (u.occ[j]) { const o = u.occ[j]; u.crew.splice(u.crew.indexOf(o), 1); u.occ[j] = null; }
  D.enter({ u, n: 1, now: 1 }); if (W.ride !== u) return { err: 'not seated' };
  let gone = -1, vis = -1, park = -1, frozen = 0;
  for (let f = 0; f < 30 * 150; f++) {
    W.update(1 / 30);
    if (!T.cars.includes(c)) { gone = f; break; }
    if (vis < 0 && c.route && c.route.visit) vis = f;
    if (c.route && c.route.s > c.route.path.n && c.v > 1) frozen++;
    if (c.route && c.route.visit && c.route.at && c.empty) { park = f; break; }
  }
  const q = c.route && c.route.visit, at = q ? Math.hypot(c.x - q.x - .5, c.z - q.z - .5) : -1, g = c.goal;
  const other = q ? T.cars.filter(k => k !== c && k.units.some(u => Math.hypot(u.x - q.x - .5, u.z - q.z - .5) < 6)).length : 0;   // (a car of the lot fill put into its stall: build 452)
  // its people on foot, a step at a time out to their goal: each stands on the ground of this town, whatever the home street is (and
  // where the world has none: `_net` null, the frame of a report of build 704 threw there every frame)
  // (the floor at the very level of the feet: Ground.at looks 3 cells up from the height it is given)
  const walk = { thrown: '', off: 0, worst: 0, n: 0 };
  if (g && c.route && c.route.at) {
    const R = c.route, w0 = R.wait, net = T._net, u0 = c.units[0];
    for (const N of [net, null]) {
      T._net = N; for (const o of u0.crew) if (o.l0 != null) { o.inst.legs = o.l0; o.inst.arms = o.a0; o.l0 = null; }
      for (let d = 0; d <= g.len + 2; d += .5) {
        R.wait = d / 6.5;
        try { T.afoot(c, u0, o => { if (!o.inst.hip || o.l0 == null) return; walk.n++; const gy = G.Ground.at(o.x, o.z, o.y - 2.99), e = gy == null ? 99 : Math.abs(gy - o.y); if (e > .01) { walk.off++; } if (e > walk.worst) walk.worst = e; }); }
        catch (e) { walk.thrown = (N ? 'with' : 'without') + ' a home street: ' + e.message; break; }
      }
    }
    T._net = net; R.wait = w0;
  }
  T.rdTraffic = rt;
  D.exit(true); let gone2 = -1; for (let k = 0; k < 90; k++) { W.update(1 / 30); if (gone2 < 0 && !T.cars.includes(c)) gone2 = k; }
  return { why: T.roadNo, gone, vis, park, frozen, at, other, kerb: !!(q && q.kerb), walk: g ? Math.round(g.len) : -1, door: !!(g && g.sh), gone2, onfoot: walk };
});
console.log('1. ride:', JSON.stringify(ride));
if (ride.err) fails.push('1: ' + ride.err);
else {
  if (ride.gone >= 0) fails.push(`1: the car left the world with the player in it at frame ${ride.gone}`);
  if (ride.vis < 0) fails.push('1: the car did not drive on into the town (' + ride.why + ')');
  if (ride.park < 0) fails.push('1: the car did not park in the town within 150 s');
  else if (ride.at > 2.5) fails.push(`1: parked ${ride.at.toFixed(1)} cells off its stall`);
  if (ride.other) fails.push(`1: ${ride.other} other cars in the stall it drove to`);
  if (ride.frozen) fails.push(`1: ${ride.frozen} frames standing at the end of the road "at speed"`);
  if (ride.walk < 0) fails.push('1: its people have nowhere to walk to');
  if (ride.onfoot.thrown) fails.push('1: its people on foot threw ' + ride.onfoot.thrown);
  else if (!ride.onfoot.n) fails.push('1: nobody of the car was seen on foot');
  else if (ride.onfoot.off) fails.push(`1: its people on foot were off the ground at ${ride.onfoot.off} of ${ride.onfoot.n} steps (worst ${ride.onfoot.worst.toFixed(1)} cells)`);
  if (ride.gone2 >= 0) fails.push(`1: the car left the world ${ride.gone2} frames after the player got off`);
}

// ----- 2. a minute of traffic at the end of the road -----
// (the world of this test runs in one script, so no worker can answer in it: a model is drawn where it is asked for)
await page.evaluate(() => { G.Bake.soft = make => make(); });
await go(road.n - 60, 30); await page.evaluate(() => { G.Walk.dayT = 1080 / 14; });   // (the morning peak, as rdfar.test.mjs: the busiest hour of the road)
await sleep(6000);
const watch = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, p = W.p, x = p.x, y = p.y, z = p.z, R = G.Sim.r(240); let last = new Map(), lost = [], seen = new Set(), frozen = 0, ends = 0;
  for (let f = 0; f < 30 * 60; f++) {
    W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0;
    const now = new Map(); for (const c of T.cars) { const d = Math.hypot(c.x - x, c.z - z); now.set(c, d); if (d < R) seen.add(c); if (c.rdn && c.route && c.route.s > c.route.path.n - 30 && !c.route.visit && c.route.rm == null) { ends++; if (c.v > 1) frozen++; } }
    for (const [c, d] of last) if (!now.has(c) && d < R) lost.push(`${c.kind}${c.rdn ? ' (road)' : ''} ${c.mode} ${d.toFixed(0)} cells away at frame ${f}`);
    last = now;
  }
  return { seen: seen.size, lost, frozen, ends, parked: T.cars.filter(c => c.route && c.route.visit && c.route.at).length };
});
console.log('2. watch:', JSON.stringify({ seen: watch.seen, lost: watch.lost.length, frozen: watch.frozen, ends: watch.ends, parked: watch.parked }));
for (const l of watch.lost.slice(0, 8)) fails.push('2: vanished in sight: ' + l);
if (watch.frozen) fails.push(`2: ${watch.frozen} car-frames frozen at the end of the road "at speed"`);
if (watch.seen < 3) fails.push(`2: too few cars seen to tell (${watch.seen})`);
await browser.close();
if (fails.length) { for (const f of fails) console.log('FAIL ' + f); process.exit(1); }
console.log('OK');
