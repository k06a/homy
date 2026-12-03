// The traffic of the roads between towns is the same on every device (74_town.js: Town.rdTraffic, rdQ, rdFind; 81_net.js: rdHot, trIn),
// in headless Chrome:   node tools/rdstream.test.mjs
// Anton, 2026-12-02, as a guest: a motorcyclist gave him a ride and vanished. His rule: every inhabitant runs its own deterministic
// algorithm; while a player acts on it, it follows that player's input, and only that goes over the net; after they part it carries on
// deterministically with nothing to sync. The cars of the roads used to be drawn from the
// random stream of each device, so the owner of the world and the guest never had the same ones, and the one the guest rode was nowhere on
// the owner's screen. Now the stream of a lane is a function of the world clock:
//   1. a device that has been driving the world for a while and one that has just arrived have the same cars on the lanes around them
//      (the same seeds and kinds), and what a device makes does not depend on its own random numbers;
//   2. once a lane is in reach, its cars come in at the edge of the circle, never in sight;
//   3. a car of the stream is not sent while nobody touches it; one a player rides or has just pushed is; the row of another player
//      brings a missing one back where that player has it, on its lane or in the town at the end of its road; a car another player rides
//      is not made here meanwhile;
//   5. a lane carries the cars a real road of its kind carries at that hour (rdPeak, rdShare): the morning peak and the night;
//   4. whoever gives up their seat to the player and gets out has a place to wait (Drive.aside), even with no ground beside the vehicle.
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
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000);
const fails = [];

// a road into a planned town (as in roadin.test.mjs); the player stands by it, some way before its end
const town = await page.evaluate(() => {
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    if (r.cls < 2) continue;   // a track carries a car in five minutes (rdPeak): no stream to tell by (since SIZE_GW the road between two small towns may be one)
    const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 400) continue; const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones) continue;
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, dir, town: s.name });
  }
  L.sort((a, b) => a.d - b.d); if (!L.length) return null; const o = L[0], P = window.RP = T.rdPath(o.r, o.dir, 0); window.RQ = T.rdQ(P, o.r, o.dir, 0);
  const s = Math.max(0, P.n - 700); p.fly = true; p.x = P.x[s] + 12; p.z = P.z[s] + 12; p.y = T.hAt(P.x[s], P.z[s], P) + 30; W.night = false; return o.town + ' ' + P.n;
});
if (!town) { console.log('FAIL: no road ends at a planned town'); process.exit(1); }
console.log('road into', town); await sleep(6000);

// the lanes in reach forget what they made: a device that has just come here
const LIB = `window.fresh = () => { const T = G.Town, W = G.Walk, p = W.p, rr = G.Sim.r(900);
  T.cars = T.cars.filter(c => c.rj == null || W.ride && W.ride.car === c);
  for (const r of G.Roads.list(W.w.T, p.x - rr, p.z - rr, p.x + rr, p.z + rr, 1)) for (const P of r.tp || []) if (P) { P.made = null; P.on = -9; } };
window.cars = () => G.Town.cars.filter(c => c.rj != null).map(c => ({ seed: c.seed, kind: c.kind, j: c.rj, x: c.x, z: c.z, s: c.route ? c.route.s : -1, n: c.route ? c.route.path.n : 0, vis: !!(c.route && c.route.visit), lane: c.route && c.route.path === c.rk, rk: c.rk }));
window.hold = () => { const W = G.Walk, p = W.p, x = p.x, y = p.y, z = p.z; return () => { p.x = x; p.y = y; p.z = z; p.vy = 0; }; }; 1`;
await page.evaluate(LIB);

// ----- 1. one stream for every device -----
const one = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, back = hold(), e = G.Sim.eye(W.p);
  // a device that drives the world on for 40 s
  fresh(); T.rdTraffic(e); const a = cars();
  const t0 = G.Wx.clock(), stood = new Map(); let early = [], seen = new Set(a.map(c => c.seed)), R = G.Sim.r(300);
  for (let f = 0; f < 30 * 40; f++) {
    W.update(1 / 30); back(); for (const c of T.cars) if (c.rj != null && c.v < 2) stood.set(c.seed, (stood.get(c.seed) || 0) + 1 / 30);
    if (f > 60) for (const c of T.cars) if (c.rj != null && !seen.has(c.seed)) { seen.add(c.seed); const d = Math.hypot(c.x - W.p.x, c.z - W.p.z); if (d < R) early.push(`${c.kind} ${d.toFixed(0)} cells away at frame ${f}`); }
  }
  // where the stream reckons each of its cars now (a car held up behind another, at a bridge, by the player, is behind that place: the
  // device coming in cannot know that and puts it at its place in the stream, if that is still on the lane; one that never stood is at it)
  const t = G.Wx.clock(), dt = t - t0, at = c => { const Q = c.rk.q; return T.rdAt(c.rk, T.rdCar(Q, c.j), t - c.j * Q.D); };
  // (only the places inside the circle the cars are made in: a car that is on its way out lives on for a while beyond it, to the circle
  // it is taken away at, and a device coming in does not make it there: beyond the circle a car is its far look, rdfar.test.mjs)
  const eye = G.Sim.eye(W.p), Rm = G.Sim.E ? G.Sim.E.r : G.Sim.r(440), far = c => { const i = Math.max(0, Math.min(c.n - 1, c.at | 0)); return Math.hypot(c.rk.x[i] - eye.x, c.rk.z[i] - eye.z); };
  const A = cars().filter(c => c.lane).map(c => Object.assign(c, { at: at(c) })).map(c => Object.assign(c, { far: far(c) })), Ain = A.filter(c => c.at < c.n - 80 && Math.abs(c.at - c.s) < 150 && c.far <= Rm - 4);
  // …and a device that comes in at that moment: twice, with different numbers drawn from its own random stream in between
  fresh(); T.rdTraffic(G.Sim.eye(W.p)); const B = cars(), bs = new Map(B.map(c => [c.seed, c]));
  fresh(); for (let i = 0, n = 1 + (Date.now() % 97); i < n; i++) T.R(); T.rdTraffic(G.Sim.eye(W.p)); const B2 = cars();
  const key = L => L.map(c => c.seed + c.kind + Math.round(c.s)).sort().join(), same = key(B) === key(B2);
  const both = Ain.filter(c => bs.has(c.seed)), kinds = both.filter(c => bs.get(c.seed).kind === c.kind).length;
  return { B: B.length, same, dt: +dt.toFixed(1), A: A.length, Ain: Ain.length, both: both.length, kinds, early,
    held: A.filter(c => c.at - c.s >= 150 && c.at < c.n - 150 && !(stood.get(c.seed) > 3)).map(c => [c.kind, Math.round(c.s), Math.round(c.at)]), stood: A.filter(c => stood.get(c.seed) > 3).length, miss: Ain.filter(c => !bs.has(c.seed)).map(c => [c.kind, Math.round(c.s), Math.round(c.at), c.n, Math.round(c.far)]), out: A.filter(c => c.far > Rm - 4).map(c => [c.kind, Math.round(c.at), Math.round(c.far)]), Rm: Math.round(Rm),
    gaps: both.map(c => Math.round(Math.abs(bs.get(c.seed).s - c.s))).sort((x, y) => x - y), off: A.map(c => Math.round(c.at - c.s)).sort((x, y) => x - y) };
});
console.log('1. stream:', JSON.stringify({ ...one, early: one.early.length }));
if (!one.same) fails.push('1: the cars a device makes depend on its own random numbers');
if (one.B < 3) fails.push(`1: too few cars on the lanes around to tell (${one.B})`);
if (one.dt < 30) fails.push(`1: the world clock moved ${one.dt} s in 40 s of frames`);
if (one.Ain < 3) fails.push(`1: too few cars at their places in the stream after 40 s (${one.Ain} of ${one.A})`);
else if (one.both < one.Ain) fails.push(`1: a device coming in has ${one.both} of the ${one.Ain} cars of the device that was there`);
if (one.held.length > 1) fails.push(`1: ${one.held.length} of ${one.A} cars that never stood are far behind their places in the stream (the pace it reckons is not the pace they drive)`);
if (one.kinds !== one.both) fails.push(`1: ${one.both - one.kinds} cars of the same seed are of another kind`);

// ----- 2. never in sight -----
for (const l of one.early.slice(0, 6)) fails.push('2: a car of the stream appeared in sight: ' + l);

// ----- 5. as many cars as a real road of that kind carries at that hour -----
// Anton, 2026-12-02: there were more roads than cars. The cars that pass the player on the lane into the town in a minute at 8:00
// (the morning peak) and at 3:00, against the flow that lane is meant to carry then (Town.rdPeak × rdShare)
const flow = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, P = RP, back = hold(), out = {};
  let i0 = 0, bd = 1e9; for (let i = 0; i < P.n; i++) { const d = Math.hypot(P.x[i] - W.p.x, P.z[i] - W.p.z); if (d < bd) { bd = d; i0 = i; } }
  for (const h of [8, 3]) {
    // (00_util.js: DAY_S 1080 for 7:00 … 21:00, NIGHT_S 360 for the night)
    W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; for (let f = 0; f < 3; f++) W.update(1 / 30); const h0 = G.Life.h;
    fresh(); T.rdTraffic(G.Sim.eye(W.p)); const last = new Map(); let n = 0;
    for (let f = 0; f < 30 * 60; f++) { W.update(1 / 30); back(); for (const c of T.cars) if (c.rj != null && c.route && c.route.path === P) { const s0 = last.get(c); if (s0 != null && s0 < i0 && c.route.s >= i0) n++; last.set(c, c.route.s); } }
    out[h] = { n, want: +(T.rdPeak(P.rd.cls, 0) * (T.rdShare(h0) + T.rdShare(G.Life.h)) / 2 / 60).toFixed(1), h: +h0.toFixed(2) + '…' + G.Life.h.toFixed(2) };   // (a minute of play is most of an hour of the world: the mean of its share)
  }
  out.cls = P.rd.cls; return out;
});
console.log('5. flow:', JSON.stringify(flow));
{ const d = flow[8], n = flow[3];
  if (d.n < Math.max(2, d.want * .45)) fails.push(`5: ${d.n} cars passed in a minute at 8:00, a road of class ${flow.cls} carries about ${d.want}`);
  if (d.n > d.want * 1.6 + 2) fails.push(`5: ${d.n} cars passed in a minute at 8:00, more than the ${d.want} a road of class ${flow.cls} carries`);
  if (n.n > n.want * 2 + 1 || n.n >= d.n) fails.push(`5: ${n.n} cars passed in a minute at 3:00 (about ${n.want} expected; ${d.n} at 8:00)`); }

// ----- 3. over the net only what a player touches -----
const net = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, N = G.Net, P = RP, Q = RQ, out = {}, near = (c, a) => Math.hypot(c.x - a[2], c.z - a[4]);
  const role = N.role, pid = N.pid; N.role = 'guest'; N.pid = 5;
  try {
    // (the hour of the flow check before this one is 3:00, when a quiet road has no car in reach for minutes: back to the morning peak, and on until one is there)
    W.dayT = 1 / 14 * 1080; const back = hold(); for (let f = 0; f < 3; f++) W.update(1 / 30); fresh(); T.rdTraffic(G.Sim.eye(W.p));
    const lane = () => T.cars.filter(c => c.rj != null && c.route && c.route.path === c.rk);
    for (let f = 0; f < 30 * 90 && !lane().length; f++) { W.update(1 / 30); back(); }
    const L = lane(); out.cars = L.length; out.h = +G.Life.h.toFixed(2); if (!L.length) return out;
    const dp = k => Math.hypot(k.x - W.p.x, k.z - W.p.z), c = L.slice().sort((a, b) => dp(a) - dp(b))[0];   // (the nearest: one at the edge of the circle is gone from it a second later, and its row is too far to keep)
    out.untouched = L.filter(k => !N.trSkip(k)).length;                    // nobody touched them: nothing to send
    N.touch(c); out.touched = !N.trSkip(c); c.mineT = 0;                     // pushed: sent for a moment
    // the row of another player (number 2) about a car missing here: back on its lane where that player has it
    for (let f = 0; f < 60; f++) W.update(1 / 30);
    const a = N.trRow(c, 2), j = c.rj, ci = T.cars.indexOf(c); out.here = ci >= 0; if (ci < 0) return out; T.cars.splice(ci, 1); c.rk.made.delete(j);
    N.trIn([a], 2); const b = T.cars.find(k => k.seed === c.seed);
    out.back = b ? { rj: b.rj === j, lane: !!(b.route && b.route.path === c.rk), off: +near(b, a).toFixed(1) } : null;
    // that player rides it: the copy here goes and is not made again while they ride
    const r = N.trRow(b || c, 1); N.trIn([r], 2); for (let f = 0; f < 90; f++) { W.update(1 / 30); T.rdTraffic(G.Sim.eye(W.p)); }
    out.ridden = T.cars.filter(k => k.seed === c.seed).length;
    // a car of the stream that has come into the town at the end of its road: brought back in the town, on its way to a stall (or,
    // with no stall for it, on along the streets: Town.roam)
    const sv = W.p, s0 = P.n - 40; let v = null;
    for (let j = Math.floor((G.Wx.clock() * Q.v - s0) / Q.G); j > 0 && !v; j--) { if (T.cars.some(k => k.seed === T.rdSeed(Q, j))) continue; v = T.rdMake(P, Q, j, s0); }
    if (!v) return out;
    W.p.x = P.x[P.n - 1] + 10; W.p.z = P.z[P.n - 1] + 10;
    const n = T.roadIn(v) || T.roam(v, 0); out.why = T.roadNo; if (!n) return out; v.route = n; if (n.visit) n.visit.vc = v;
    for (let f = 0; f < 30 * 8; f++) W.update(1 / 30);
    const q = N.trRow(v, 2); out.rt = q[9]; out.want = n.visit ? -2 - (n.vi | 0) : -2e6 - v.route.rm; out.on = !n.visit; T.cars.splice(T.cars.indexOf(v), 1); if (n.visit && n.visit.vc === v) n.visit.vc = null;
    N.trIn([q], 2); const u = T.cars.find(k => k.seed === v.seed);
    out.visit = u ? { vis: !!(u.route && (out.on ? u.route.rm != null : u.route.visit)), off: +near(u, q).toFixed(1) } : null; out.why2 = T.roadNo;
    return out;
  } finally { N.role = role; N.pid = pid; }
});
console.log('3. net:', JSON.stringify(net));
if (!net.cars) fails.push('3: no car of the stream to try');
else {
  if (net.untouched) fails.push(`3: ${net.untouched} cars nobody touched would be sent`);
  if (!net.touched) fails.push('3: a pushed car of the stream is not sent');
  if (!net.here) fails.push('3: (the test) the car of the stream to try left the circle meanwhile');
  else if (!net.back) fails.push('3: the row of another player did not bring a missing car of the stream back');
  else { if (!net.back.rj || !net.back.lane) fails.push('3: brought back, but not as that car of its lane'); if (net.back.off > 3) fails.push(`3: brought back ${net.back.off} cells off`); }
  if (net.ridden) fails.push(`3: a car another player rides is here too (${net.ridden})`);
  if (net.rt === undefined) fails.push(`3: a car of the stream has no way into the town at the end of its road (Town.roadIn: ${net.why || 'no car to try'})`);
  else if (net.rt !== net.want) fails.push(`3: a car in the town ${net.on ? 'on its way along the streets' : 'on its way to a stall'} is sent with rt ${net.rt}, not ${net.want} (Town.rtOf; ${net.why || ''})`);
  else if (!net.visit) fails.push('3: the row of a car in the town did not bring it back');
  else { if (!net.visit.vis) fails.push('3: brought back, but not on its way into the town'); if (net.visit.off > (net.on ? 6 : 3)) fails.push(`3: brought back in the town ${net.visit.off} cells off`); }   // (on along the streets: this device takes the way up from where the car is, not from where its leg began, so the body sits on another line)
}
// ----- 4. a driver who gives the wheel up always stands somewhere (78_drive.js Drive.aside) -----
// the car of the road the player took the wheel of stood at the edge of a bridge: no ground beside it, and its driver waited nowhere
const cede = await page.evaluate(() => {
  const T = G.Town, D = G.Drive, P = RP, c = T.addRoute('moto', P, P.n - 400, [], { solo: true, seed: 0xc0de }); if (!c) return { err: 'no moto' };
  const u = c.units[0]; for (let j = 1; j < u.veh.seats.length; j++) if (!u.occ[j]) T.sit(u, j, 'a', 1, 0);
  const o = u.occ[0], g0 = T.ground, a0 = G.Ground.at; T.ground = () => null; G.Ground.at = () => null;   // (nothing to stand on beside it: over the water by a bridge. Ground.at is what Drive.aside asks)
  let ok; try { ok = D.cede(u, 0, false); } finally { T.ground = g0; G.Ground.at = a0; }
  const wp = o && o.wp, out = { ok, full: u.veh.seats.every((s, j) => j === 0 || u.occ[j]), wp: !!wp, dy: wp ? +Math.abs(wp[1] - u.y).toFixed(2) : -1, d: wp ? +Math.hypot(wp[0] - u.x, wp[2] - u.z).toFixed(1) : -1 };
  T.cars.splice(T.cars.indexOf(c), 1); return out;
});
console.log('4. cede:', JSON.stringify(cede));
if (cede.err) fails.push('4: ' + cede.err);
else if (!cede.full) fails.push('4: could not fill the seats of the motorcycle to try');
else { if (!cede.wp) fails.push('4: the driver who gave the wheel up has no place to wait (drawn nowhere)'); else if (cede.dy > 1 || cede.d > 12) fails.push(`4: the driver waits ${cede.d} cells away, ${cede.dy} up or down`); }
await browser.close();
if (fails.length) { for (const f of fails) console.log('FAIL ' + f); process.exit(1); }
console.log('OK');
