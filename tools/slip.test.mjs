// The boat trailer and its motorboat (src/game/79_slip.js, build/items/71_boat.mjs), in headless Chrome:
//   node tools/slip.test.mjs            HTML=/path/to/index.html — another build;  ONLY=launch,take — some of the cases
// A world with a lake by the house. A level bank is found (a straight run of dry ground down to the water along a grid axis, open water
// beyond); the player's big car stands on it facing away from the water with the boat trailer behind it as furniture.
//  ramp     the slipway of the nearest rental (35_rent.js, gw SLIP_GW): a concrete ramp of shaped blocks, its top falling smoothly
//           (no rise, no step over half a cell) into the water; the car backs the trailer down it until the 🚤 button launches the boat
//  launch   the 🔗 button hitches the trailer (its boat still on it); backed on down to the water, the 🚤 button launches the boat: it floats astern
//           (a vehicle of the water), the trailer is empty and weighs less; the car alone has no 🚤 button far from the water
//  boat     at the wheel of the boat: it backs out and comes forward under its motor, it stays on the water (stops at the bank)
//  take     brought bow first to the stern of the trailer, the ⚓ button takes it up: no boat on the water, the trailer full again, the
//           player ashore beside it, not in a vehicle
//  keep     the trailer without its boat unhitched is furniture without its boat (a tap launches from there too), hitched again it is still
//           without; the boat on the water is saved (the 'slip' kind) and comes back after a load
//  street   big cars of the street now and then tow a boat trailer
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261141), ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); page.on('pageerror', e => console.log('page error:', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page');
await sleep(4000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, site: ['lake'], town: 0, pets: 0 }, SEED);
await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w', 'the world');
await page.evaluate(async () => { const W = G.Walk, w = W.w, s = w.meta.spawn, t = performance.now(); do { w.update(s.x, s.y, s.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 60000); return 1; });   // (the columns come from the workers: the loop must yield)

const PAGE = () => {
  const W = G.Walk, w = W.w, T = G.Town, D = G.Drive, H = G.Hitch, S = G.Slip, s = w.meta.spawn, TL = G.Lib.byId.trailer_boat.model.size[2] / 4;
  D.tank = 1;   // the joystick numbers below are pedals and a wheel, not a direction to steer to
  const run = (n, jx, jy) => { W.joy = [jx || 0, jy || 0]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; };
  const ready = (x, z) => { for (let a = -48; a <= 48; a += 16) for (let b = -48; b <= 48; b += 16) if (!G.Fauna.loaded(x + a, z + b)) return false; return true; };
  const load = (x, y, z) => { const t = performance.now(); for (; !ready(x, z) && performance.now() - t < 90000;) w.update(x, y, z, 200, w.fx, w.fz); return ready(x, z); };
  const top = (x, z) => { let y = Math.ceil(w.T.at(x, z)) + 4; for (; y > 1 && !w.get(x, y, z); y--); return y; };   // the ground, not the leaves of a tree over it
  const wet = (x, z) => w.T.at(x, z) < w.T.wl - 1.2 && !w.T.sea;   // the lake (Boat.wet also wants the ground loaded)
  // a bank: dry ground along -dir for 80 cells (gentle, a step at most), water from the shore on along +dir, wide open
  const home = (x, z) => x > -60 && x < w.T.lx + 60 && z > G.dbg.ROAD.side0 - 60 && z < w.T.lz + 60;
  const bank = () => {
    for (let r = 20; r < 600; r += 6) for (let a = 0; a < 48; a++) {
      const X = Math.round(s.x + Math.cos(a / 48 * 6.283) * r), Z = Math.round(s.z + Math.sin(a / 48 * 6.283) * r);
      if (!wet(X, Z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let sh = 0; for (let k = 1; k < 14; k++) if (!wet(X - dx * k, Z - dz * k) && w.T.at(X - dx * k, Z - dz * k) >= w.T.wl) { sh = k; break; }
        if (!sh) continue; const x0 = X - dx * sh, z0 = Z - dz * sh, h0 = w.T.at(x0, z0); let ok = true;
        let hp = h0; for (let k = 0; k < 80 && ok; k++) { const hc = w.T.at(x0 - dx * k, z0 - dz * k); if (!(hc >= w.T.wl - .5) || Math.abs(hc - hp) > .6 || hc - h0 > 5) ok = false; hp = hc;
          for (const v of [-6, 6]) { const h = w.T.at(x0 - dx * k + dz * v, z0 - dz * k + dx * v); if (!(h >= w.T.wl - 1.5) || Math.abs(h - hc) > 1.5 || w.T.rd) ok = false; } }
        for (let k = 1; k < 50 && ok; k++) for (const v of [-6, 0, 6]) if (k > sh + 2 && !wet(x0 + dx * k + dz * v, z0 + dz * k + dx * v)) ok = false;
        for (let k = -2; k < 90 && ok; k += 4) if (home(x0 - dx * k, z0 - dz * k)) ok = false;   // not on the lot of the house (built up)
        if (ok) return [x0, z0, dx, dz];
      }
    }
    return null;
  };
  let B = null;
  const clear = () => {
    if (W.ride) { D.exit(true); D.end(); } H.reset(); T.carT = 1e9; T.routeT = 1e9; W.night = false; if (W.p.fly) W.act('fly');
    for (const c of T.cars.slice()) if (c.own || c.slip) T.cars.splice(T.cars.indexOf(c), 1); S.boats = [];
    for (const i of w.insts.slice()) if (i && /^(car_xl|trailer_boat)$/.test(i.id)) w.removeInst(i);
    // the way down to the water kept clear of plants, rocks and trees
    const [x0, z0, dx, dz] = B; for (let k = -2; k < 90; k++) for (let v = -7; v <= 7; v++) { const x = x0 - dx * k + dz * v, z = z0 - dz * k + dx * v, g = top(x, z); if (w.T.at(x, z) < w.T.wl) continue; for (let y = Math.floor(w.T.at(x, z)) + 1; y <= g + 12; y++) if (w.get(x, y, z)) w.set(x, y, z, 0); }
  };
  // the player's big car `back` cells up the bank from the shore, facing away from the water, the boat trailer behind it as furniture
  const setup = (back, keep) => {
    if (keep) { if (W.ride) { D.exit(true); D.end(); } H.reset(); for (const c of T.cars.slice()) if (c.own || c.slip) T.cars.splice(T.cars.indexOf(c), 1); S.boats = []; for (const i of w.insts.slice()) if (i && /^(car_xl|trailer_boat)$/.test(i.id)) w.removeInst(i); } else clear();
    const [x0, z0, dx, dz] = B, yaw = Math.atan2(-dx, -dz), p = W.p;
    const at = k => { const x = x0 - dx * k + .5, z = z0 - dz * k + .5; return [x, G.Ground.at(x, z, top(Math.floor(x), Math.floor(z)) + 3), z]; };
    const it = G.Lib.byId.car_xl, cl = it.model.size[2] / 4, kc = back + TL + 1 + cl / 2, C = at(kc);
    const a = D.own('car_xl', null, C[0], C[1], C[2], yaw, 0); a.y = C[1]; T.place(a, 0); Object.assign(p, { x: C[0] + 4, y: C[1], z: C[2], vy: 0, yaw, pitch: -.1 }); D.enter({ u: a, n: 0, now: 1 }); D.end(); if (keep) { a.y += 2; run(60); }   // on a slope it settles onto its wheels
    const n = ((Math.round(-yaw / (Math.PI / 4)) % 8) + 8) % 8, r = n >> 1, h = n & 1, ti = G.Lib.byId.trailer_boat, Q = at(back + TL / 2 + .3), q0 = G.dbg.makeInst(ti, 0, 0, 0, r, null, 0, h), d = q0.d;
    const i = G.dbg.makeInst(ti, Math.round(Q[0] - d[0] / 2), Math.round(at(back + TL - 1)[1]), Math.round(Q[2] - d[2] / 2), r, null, 0, h); w.addInst(i); run(5); return [a, i];   // at the height of the ground under its coupling (a slope behind a slipway)
  };
  const hitch = () => { H.ofT = 0; H.ui(1); const o = H.offer(); H.act(); return o && o.k; };
  const slip = () => { S.ofT = 0; S.tick(0, W.p); const o = S.offer(); return o && o.k; };
  const tr = a => a.units.find(u => u.id === 'trailer_boat');
  const down = () => { let o = slip(); for (let k = 0; k < 600 && o !== 'launch'; k += 10) { run(10, 0, .4); o = slip(); } run(60); return slip(); };   // backed on down to the water
  window.T = {
    find() { B = bank(); return B; },
    launch() {
      const [a] = setup(30), k0 = slip(), hk = hitch(), t = tr(a); if (!t) { const i = w.insts.find(q => q && q.id === 'trailer_boat'), sp = H.spot(a); return { hk, fail: 'not hitched', a: [a.x, a.y, a.z, a.yaw, a.len], i: i && [i.x, i.y, i.z, i.r, i.h, i.d], P: [a.x + Math.sin(a.yaw) * sp, a.z + Math.cos(a.yaw) * sp], ride: !!W.ride, B }; }
      const m0 = G.Vcls.get(a).m, far = slip();
      setup(4); hitch(); window.F = { k0, hk, far, m0 }; return null;
    },
    near() { return ready(B[0], B[1]); },
    launch2() {
      const { k0, hk, far, m0 } = window.F, a2 = W.ride.car, t2 = tr(a2); const near = down(); S.act(); run(30);
      const b = T.cars.find(c => c.slip), m1 = G.Vcls.get(a2).m;
      return { k0, hk, far, near, boat: !!b, wl: b ? +(b.y - w.T.wl).toFixed(2) : null, wet: b ? !!G.Boat.wet(b.x, b.z) : false, on: t2 ? t2.inst.on : null, kept: S.boats.length, m0, m1, astern: b ? +Math.hypot(b.x - t2.x, b.z - t2.z).toFixed(1) : null };
    },
    boat() {
      const b = T.cars.find(c => c.slip); if (!b) return { fail: 'no boat' }; D.exit(true); D.end(); D.enter({ u: b, n: 0, now: 1 }); D.end();
      const P0 = [b.x, b.z]; run(150, 0, 1); const out = Math.hypot(b.x - P0[0], b.z - P0[1]);
      let wetAll = true; const P1 = [b.x, b.z]; for (let i = 0; i < 400; i++) { run(1, 0, -1); if (!G.Boat.wet(b.x, b.z)) wetAll = false; }
      return { out: +out.toFixed(1), back: +Math.hypot(b.x - P1[0], b.z - P1[1]).toFixed(1), wetAll, riding: W.ride && W.ride.car === b, offer: slip() };
    },
    take() {
      const b = T.cars.find(c => c.slip); if (!b) return { fail: 'no boat' };
      const t = T.cars.map(c => tr(c)).find(Boolean), P = S.pose(t), R = S.rear(P), off = slip();
      const o = slip(); if (o === 'take') S.act();
      const p = W.p; return { off, o, boats: T.cars.filter(c => c.slip).length, kept: S.boats.length, on: t.inst.on, riding: !!W.ride, ashore: Math.hypot(p.x - P[0], p.z - P[1]) < P[3], dry: !wet(Math.floor(p.x), Math.floor(p.z)), bowGap: +Math.hypot(b.x + Math.sin(b.yaw) * b.len / 2 - R[0], b.z + Math.cos(b.yaw) * b.len / 2 - R[1]).toFixed(1) };
    },
    keep() {
      const [a] = setup(4); hitch(); down(); S.act(); run(20);
      const o = hitch(), fi = w.insts.find(q => q && q.id === 'trailer_boat'), fon = fi ? fi.on : null;
      const o2 = hitch(), t = tr(W.ride.car), on2 = t ? t.inst.on : null;
      const rows = G.Ent.kinds.slip.save(), b = T.cars.find(c => c.slip); if (b) T.cars.splice(T.cars.indexOf(b), 1);
      G.Ent.kinds.slip.load(G.Ent.rows(G.Ent.cols(rows, G.Ent.kinds.slip.q))); run(5); const back = T.cars.filter(c => c.slip).length;
      const hrow = t && G.Hitch.row(t, 1);
      return { drop: o, fon, again: o2, on2, rows: rows.length, back, hrowOn: hrow ? hrow.on : null };
    },
    // the generated slipway of a rental (35_rent.js): the nearest one to the house
    ramp1() {
      const L = w.T.rents(s.x - 4000, s.z - 4000, s.x + 4000, s.z + 4000, []).filter(r => r.sl).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)), r = L[0]; if (!r) return null;
      const px = -r.dz, pz = r.dx; B = [r.x + px * r.sl, r.z + pz * r.sl, r.dx, r.dz]; window.R = r;
      Object.assign(W.p, { x: B[0] - B[2] * 30 + .5, z: B[1] - B[3] * 30 + .5, y: w.T.at(B[0] - B[2] * 30, B[1] - B[3] * 30) + 20, vy: 0, fly: true }); return [r.x, r.z, r.sl, r.b];
    },
    ramp2() {
      const r = window.R, [x0, z0, dx, dz] = B, px = -dz, pz = dx, wl = w.T.wl, conc = [0, 0];
      // the walkable top of a column (the shaped top of a ramp block counts), water not counted
      const surf = (x, z) => { for (let y = wl + 40; y > 1; y--) { const id = w.get(x, y, z); if (!id || w.pal[id][0] === G.MAT.water) continue; const c = w.shp && w.shp[id]; const cc = w.pal[id][0] === G.MAT.concrete; if (cc) conc[0]++; conc[1]++; return [c ? y + G.Shape.h(c, .5, .5) : y + 1, cc]; } return [0, false]; };
      const prof = []; let mono = true, step = 0;
      for (const e of [-4, 0, 4]) { let prev = null; for (let u = -24; u <= 12; u++) { const [h, cc] = surf(x0 + dx * u + px * e, z0 + dz * u + pz * e); prof.push(+h.toFixed(2) + (cc ? '' : '~')); if (prev != null && cc) { if (h > prev + .05) mono = false; step = Math.max(step, prev - h); } prev = cc ? h : null; } }
      // the car and the trailer up the slipway, facing inland; backed down it, the trailer goes into the water and the 🚤 button launches
      const [a, ti] = setup(10, 1), hk = hitch(), t = tr(a); if (!t) return { prof, fail: 'not hitched', hk };
      const y0 = t.y, u0 = (t.x - x0) * dx + (t.z - z0) * dz, o = down(); if (o === 'launch') S.act(); run(30); const b = T.cars.find(c => c.slip);
      return { prof, mono, step: +step.toFixed(2), conc: +(conc[0] / conc[1]).toFixed(2), hk, drop: +(y0 - t.y).toFixed(1), went: +((t.x - x0) * dx + (t.z - z0) * dz - u0).toFixed(1), o, boat: !!b, wet: b ? !!G.Boat.wet(b.x, b.z) : false };
    },
    street() {
      let n = 0, bt = 0, ok = 0;
      for (let sd = 1; sd <= 800; sd++) { const c = T.build(sd & 1 ? 'car_xl' : 'car_pickup', B[0] + .5, B[1] + .5, 0, { seed: sd * 7919 }); n++; const u = c.units.find(q => q.id === 'trailer_boat'); if (!u) continue; bt++; if (u.hk && u.hk.k === 'ball' && !u.inst.on) ok++; }
      return { n, bt, ok };
    },
  };
  return 1;
};
await page.evaluate(PAGE);
const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const want = k => !ONLY || ONLY.includes(k);
if (want('ramp')) {
  const q = await page.evaluate(() => T.ramp1()); console.log('ramp at', JSON.stringify(q));
  if (!q) ok(false, 'a rental with a slipway near the house');
  else {
    for (let i = 0; i < 240 && !(await page.evaluate(() => T.near())); i++) { await page.evaluate(() => { const p = G.Walk.p; G.Walk.w.update(p.x, p.y, p.z, 200, G.Walk.w.fx, G.Walk.w.fz); }); await sleep(500); }
    // the kayaks of the rental lie at their own places, so the water before the slipway is open (measured with its paddle a kayak had no room there)
    for (let i = 0; i < 60 && await page.evaluate(() => G.Rent.live.size < 4); i++) { await page.evaluate(() => { G.Rent.t = 0; G.Rent.no = null; G.Rent.update(.1, G.Walk.p); }); await sleep(500); }
    const off = await page.evaluate(() => { const r = window.R; return [0, 1, 2, 3].map(k => { const c = G.Rent.live.get(G.Rent.id(r.key, k)), s = G.Rent.slot(r, k); return c ? +Math.hypot(c.x - s[0], c.z - s[1]).toFixed(1) : null; }); });
    ok(off.every(d => d != null && d < 1), 'the four kayaks beside the slipway lie at their own places (cells off: ' + JSON.stringify(off) + ')');
    const r = await page.evaluate(() => T.ramp2()); console.log('ramp', JSON.stringify(r));
    ok(r.mono && r.step <= .5 && r.conc > .5, 'the slipway of a rental is a smooth concrete ramp down into the water (steps ' + r.step + ', concrete ' + r.conc + ')');
    ok(r.hk === 'ball' && r.o === 'launch' && r.went > 4 && r.boat && r.wet, 'backed down it, the trailer goes into the water (' + r.went + ' cells down the ramp, ' + r.drop + ' lower) and the boat floats off');
  }
}
if (process.env.PROBE) { console.log(JSON.stringify(await page.evaluate(() => { const w = G.Walk.w, s = w.meta.spawn; return { gw: w.T.gw, wl: w.T.wl, rents: w.T.rents(s.x - 3000, s.z - 3000, s.x + 3000, s.z + 3000, []).map(r => [r.x, r.z, r.d, r.b, r.sl, Math.round(Math.hypot(r.x - s.x, r.z - s.z))]) }; }))); await browser.close(); process.exit(0); }
const bk = await page.evaluate(() => T.find()); console.log('bank', JSON.stringify(bk));
if (!bk) { console.log('✗ no bank found'); await browser.close(); process.exit(1); }
if (want('launch') || want('boat') || want('take')) {
  let r = await page.evaluate(() => T.launch());
  if (!r) { for (let i = 0; i < 240 && !(await page.evaluate(() => T.near())); i++) await sleep(500); r = await page.evaluate(() => T.launch2()); }
  console.log('launch', JSON.stringify(r));
  ok(r.hk === 'ball' && !r.k0, 'the boat trailer goes on the ball hitch (no 🚤 before it is hitched)');
  ok(!r.far, 'far up the bank there is no 🚤 button');
  ok(r.near === 'launch' && r.boat && r.wet && Math.abs(r.wl) < 1, 'backed to the water the 🚤 button launches the boat: it floats astern (' + r.astern + ' cells off)');
  ok(r.on === 1 && r.kept === 1, 'the trailer is empty, the boat is kept');
  ok(r.m1 < r.m0, 'the car pulls less without the boat (' + r.m0 + ' t → ' + r.m1 + ' t)');
}
if (want('boat') || want('take')) {
  const r = await page.evaluate(() => T.boat()); console.log('boat', JSON.stringify(r));
  ok(r.riding && r.out > 4 && r.back > 4, 'at the wheel of the boat: it backs out (' + r.out + ') and comes forward (' + r.back + ')');
  ok(r.wetAll, 'it stays on the water');
  ok(r.offer === 'take', 'at the stern of its trailer the ⚓ button offers to take it up');
}
if (want('take')) {
  const r = await page.evaluate(() => T.take()); console.log('take', JSON.stringify(r));
  ok(r.o === 'take' && r.boats === 0 && r.kept === 0 && r.on === 0, 'the ⚓ button takes it up: no boat on the water, the trailer full');
  ok(!r.riding && r.ashore && r.dry, 'the player steps ashore beside the trailer');
}
if (want('keep')) {
  const r = await page.evaluate(() => T.keep()); console.log('keep', JSON.stringify(r));
  ok(r.drop === 'drop' && r.fon === 1, 'unhitched, the trailer stands as furniture without its boat');
  ok(r.again === 'ball' && r.on2 === 1 && r.hrowOn === 1, 'hitched again it is still without it, and so in the save row');
  ok(r.rows === 1 && r.back === 1, 'the boat on the water is saved and comes back after a load');
}
if (want('street')) { const r = await page.evaluate(() => T.street()); console.log('street', JSON.stringify(r)); ok(r.bt > r.n * .003 && r.bt < r.n * .04 && r.ok === r.bt, 'big cars of the street now and then tow a boat trailer (' + r.bt + ' of ' + r.n + ')'); }
await browser.close();
console.log(fails.length ? '✗ ' + fails.length + ' failed' : '✓ all passed'); process.exit(fails.length ? 1 : 0);
