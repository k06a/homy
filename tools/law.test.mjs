// The police (src/game/79_law.js) in the built game: node tools/law.test.mjs
// 1. the player's own house and lot are theirs: the pickaxe all over the lot and full-power dynamite at its corners and fences call nobody;
// 2. a pickaxe hole in the neighbours' house calls nobody either, their wall broken by the player's car does, a tree, a pole or a fence knocked
// down by the car does not (Anton: only a house wall broken by a car or a blast, or a tree set on fire); 3. the patrol cars set out from the police station and drive the roads (never appear next to the
// player); 4. an officer has to hold on to the player for two seconds before the arrest; 5. a player who drives off is followed by the cars
// and caught once they stop; 6. a swimmer gets a police boat that comes over the water from far away and takes them; 7. a player on a dragon
// gets a helicopter that keeps close behind them; 8. dynamite at the neighbours' only brings the police when somebody saw the charge being set
// or saw the player alone near the blast; 9. so does a car blown up (not the player's own); 10. caught by the SWAT team, the player is flown
// to the station in their helicopter. 4b: a reload brings back the arrest, the cell with the time left, the ride home and the parole.
// 11. the car that takes the arrested player: its officers walk to the doors of their seats and get in by them (Drive.board), the car
// stands meanwhile and sets off when they are in.
// 12. a patrol car wedged in a corner (an edge ahead, a bank behind) works out a manoeuvre forward and back and drives on (Law.wriggle).
// @parts LAW=a,b,c,d,e,f
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await undrawn(page); await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => {
    const W = G.Walk, w = W.w, T = w.T, L = G.Law;
    window.run = (s, cond) => { for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return L.st; };
    window.NEED = (c, len) => len / (.4 * G.Vcls.get(c).top);   // the seconds a way of len cells needs: at two fifths of the top speed of the car's class (parts 3 and 5)
    window.gy = (x, z) => { let y = Math.floor(T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, z, n) => { const y = gy(x, z) - 1; W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); W.setMode('look'); return G.Boom.list.length; };
    window.dig = (x, z, h) => { const g = Math.floor(T.at(x, z)), c = []; for (let y = g + 1; y < g + (h || 5); y++) if (w.get(x, y, z)) c.push([x, y, z, 0]); if (!c.length) return 0; W.setMode('del'); G.Build.setBlocks(c); W.setMode('look'); return c.length; };
    window.called = () => L.st || (L.alarm ? 1 : 0);
    return 1; })()`);
  await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w, K = G.Ent.kinds.law; window.R4 = {}; window.reload = () => { const rows = JSON.parse(JSON.stringify(K.save(w))); if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w); K.load(rows, K.v, w); return rows[0] && rows[0].s; }; return 1 })()`);
  const R = k => ev(`(() => { const W = G.Walk, L = G.Law; return { st: L.st, t: Math.round(L.t), ride: !!(W.ride && L.car && W.ride.car === L.car), k: L.car && L.car.lg && L.car.lg.k } })()`);
  // a ride is driven the whole way (no black moment): run it in short steps with real time between them, for the land to load on the way
  const drive = async (st, what) => { const t = Date.now(); while (await ev(`run(3, () => G.Law.st === ${st})`) !== st) { if (Date.now() - t > 1200000) throw new Error('timed out: the ride ' + what + ' ' + await ev(`(() => { const L = G.Law, c = L.car, p = G.Walk.p, l = c && c.lg; return JSON.stringify({ st: L.st, p: [p.x, p.z].map(Math.round), c: c && { x: Math.round(c.x), z: Math.round(c.z), v: +c.v.toFixed(1), phy: c.phy, k: l && l.k, s: l && l.l && Math.round(l.s), L: l && l.l && Math.round(l.l.L), done: l && l.done, bk: c.bk, stN: c.stN, blkT: c.blkT, hid: c.hid }, gate: L.gate().map(Math.round) }) })()`)); await sleep(250); } };
  const on = k => !process.env.LAW || process.env.LAW.split(',').includes(k);   // @parts: a = 1–4b as far as the cell, b = 5–7, c = 8–10, d = 11, e = the rest of 4b: from the cell home, f = 12 (each its own job)
  if (on('a')) {
  // 1. the own lot
  {
    const n = await ev('(() => { const T = G.Walk.w.T; let n = 0; for (let x = 0; x < T.lx; x += 5) for (let z = 0; z < T.lz; z += 5) n += dig(x, z) ? 1 : 0; return n })()');
    assert(n > 20, 'something was dug on the own lot: ' + n);
    assert.equal(await ev('run(10)'), 0, 'the pickaxe on the own lot calls nobody'); assert.equal(await ev('called()'), 0);
    const T = await ev('[G.Walk.w.T.lx, G.Walk.w.T.lz]');
    for (const [x, z] of [[T[0] >> 1, 30], [2, 6], [T[0] - 3, 6], [2, T[1] >> 1], [T[0] - 3, T[1] >> 1], [T[0] >> 1, 1], [2, T[1] - 3], [T[0] - 3, T[1] - 3]]) {
      await ev(`(() => { G.Law.reset(G.Walk.w); return put(${x}, ${z}, 8) })()`); const st = await ev('run(16)');
      assert.equal(st + await ev('called()'), 0, `full-power dynamite at ${x},${z} on the own lot calls nobody`);
      await ev('G.Build.undoLast(); 1');
    }
    console.log(`own lot: ${n} pickaxe holes and 8 blasts, no police`);
  }
  }
  let b;
  if (on('a')) {
  // 2. the neighbours' house
  {
    // a wall of the house itself (from z 32 on; posts of a porch in front of it are not walls)
    b = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Law, ok = (x, y, z) => { const id = w.get(x, y, z); return id && !L.nat.includes(w.pm[id]) && w.transp[id] !== 2 && L.born(x, y, z, id); };
      for (let x = -30; x > -170; x--) for (let z = 31; z < 60; z++) { const g = Math.floor(T.at(x, z)); let wall = true; for (let y = g + 1; y < g + 4 && wall; y++) if (!ok(x, y, z)) wall = false; if (wall) return [x, z]; } return null })()`);
    assert(b, 'a neighbours\' house');
    // Anton: a pickaxe calls nobody; a wall broken by the player's car (Crash → harm 'crash') does
    await ev(`(() => { G.Law.reset(G.Walk.w); window.H0 = G.Hist.at; return dig(${b[0]}, ${b[1]}) })()`);
    assert.equal(await ev('run(12)') + await ev('called()'), 0, 'a pickaxe hole in the neighbours\' house calls nobody');
    await ev('(() => { while (G.Hist.at > H0) G.Build.undoLast(); return 1 })()');
    // a tree, a pole, a fence, a lamp knocked down by the car: built by the world, but not a house, so nobody's business
    const np = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Law, out = []; L.reset(w);
      const ok = (x, y, z) => { const id = w.get(x, y, z); return id && !L.nat.includes(w.pm[id]) && w.transp[id] !== 2 && L.born(x, y, z, id); };
      for (let x = -10; x > -400 && out.length < 6; x -= 1) for (let z = 1; z < 120 && out.length < 6; z += 1) { if (L.house(x, z)) continue; const g = Math.floor(T.at(x, z)), c = [];
        for (let y = g + 1; y < g + 4; y++) if (ok(x, y, z)) c.push(x, y, z, w.get(x, y, z)); if (c.length < 8) continue; out.push([x, z, w.pm[c[3]], L.harm(c, 4, 'crash')]); x -= 6; }
      return out })()`);
    assert(np.length, 'something built that is not a house: ' + JSON.stringify(np));
    assert(np.every(o => !o[3]), 'a car knocking down what is not a house calls nobody: ' + JSON.stringify(np));
    assert.equal(await ev('run(10)') + await ev('called()'), 0, 'no police for knocking down trees and poles');
    // a town: its buildings are houses, its trees and lamps are not
    const tw = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Law, p = G.Walk.p; let s = null; for (let r = 0; r < 4000 && !s; r += 200) for (let a = 0; a < 6.28 && !s; a += .3) { const q = G.Settle.at(T, p.x + r * Math.cos(a), p.z + r * Math.sin(a)); if (q && q.R > 60 && G.Settle.plan(w, q).bld.length > 5) s = q; }
      if (!s) return null; const P = G.Settle.plan(w, s), bl = P.bld, tr = P.trees.filter(t => Math.hypot(t.x - s.x, t.z - s.z) < s.R - 4);
      return { b: bl.length, bh: bl.filter(b => { const v = b.vols[0]; return L.house(v.x0, (v.z0 + v.z1) >> 1) && L.house((v.x0 + v.x1) >> 1, v.z1); }).length, t: tr.length, th: tr.filter(t => L.house(t.x, t.z)).length } })()`);
    assert(tw && tw.b > 5 && tw.bh === tw.b, 'every wall of a town building is a house: ' + JSON.stringify(tw));
    assert(!tw.t || tw.th <= tw.t * .1, 'town trees are not houses: ' + JSON.stringify(tw));
    const cr = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Law, x = ${b[0]}, z = ${b[1]}, g = Math.floor(T.at(x, z)), c = []; L.reset(w);
      for (let y = g + 1; y < g + 4; y++) c.push(x, y, z, w.get(x, y, z)); return [L.house(x, z), L.harm(c, 4, 'crash')] })()`);
    assert.deepEqual(cr, [true, true], 'the wall is a house and a car through it is an offence');
    assert.equal(await ev('run(12, () => G.Law.st)'), 1, 'a car through the neighbours\' house brings the police');
    console.log(`neighbours' house at ${b}: a pickaxe calls nobody, a car through the wall calls the police; ${np.length} trees/poles/fences knocked down: nobody; town ${JSON.stringify(tw)}`);
  }
  // 3. the cars come from the station along the roads
  {
    // the station is where the world has it (in this one 2450 cells away, 8400 by road), so the time the car has is the time its way
    // needs: NEED of a way is its length at two fifths of the top speed of the car's class (a car that keeps to the bends of a road
    // makes about two thirds of its top; one that is stuck makes nothing). 90 s for the call and the search of the way before that.
    const r = await ev(`(() => { const L = G.Law, p = G.Walk.p, S = L.sta; let first = null, far = 0, t = 0, t0 = -1, cap = 90, len = 0;
      for (; t < cap && !(L.cars[0] && L.cars[0].lg && L.cars[0].lg.done); t += 1 / 30) { G.Walk.update(1 / 30); const c = L.cars[0]; if (c && !c.hid && !first) first = [c.x, c.z];
        if (c && c.lg && c.lg.l) { far = Math.max(far, c.lg.l.pts.length); if (t0 < 0) t0 = t; len = Math.max(len, c.lg.l.L); cap = t0 + NEED(c, len) + 10; } }
      const c = L.cars[0]; return { S: S && [S.x, S.z], first, t: Math.round(t - t0), cap: Math.round(cap - t0), len: Math.round(len), d0: first && Math.hypot(first[0] - p.x, first[1] - p.z), dS: first && S && Math.hypot(first[0] - S.x, first[1] - S.z), road: far, done: c && c.lg && c.lg.done, at: c && [c.x, c.y, c.z].map(Math.round), v: c && +c.v.toFixed(1), s: c && c.lg && Math.round(c.lg.s), L: c && c.lg && c.lg.l && Math.round(c.lg.l.L), hid: c && c.hid, hit: c && c.hit, in: c && G.Town.cars.indexOf(c) >= 0, ld: c && G.Town.loaded(c.x, c.z), me: [p.x, p.y, p.z].map(Math.round) } })()`);
    assert(r.S && r.first, 'a station and a car: ' + JSON.stringify(r));
    assert(r.dS < 60, 'the car sets out from the station: ' + JSON.stringify(r)); assert(r.d0 > 300, 'not next to the player');
    assert(r.road > 4, 'its way follows the roads'); assert(r.done, 'it arrives in the time its way needs: ' + JSON.stringify(r));
    console.log(`the car set out ${Math.round(r.d0)} cells away at the station and came along ${r.road} points of road: ${r.len} cells in ${r.t} s (its way had ${r.cap} s)`);
  }
  // 4. two seconds to arrest
  {
    const r = await ev(`(() => { const L = G.Law, p = G.Walk.p; run(30, () => L.cops.length && !L.cops[0].brd);   /* out of the car by the door first (Drive.board) */ const o = L.cops[0]; if (!o) return null;
      const hold = () => { o.x = p.x + 1; o.z = p.z; o.y = p.y; o.cl = null; }; const a = []; for (let i = 0; i < 45; i++) { hold(); G.Walk.update(1 / 30); } a.push(L.st);
      for (let i = 0; i < 25 && L.st === 1; i++) { hold(); G.Walk.update(1 / 30); } a.push(L.st); return a })()`);
    assert(r, 'officers out'); assert.equal(r[0], 1, 'not yet after 1.5 s'); assert.equal(r[1], 2, 'arrested after 2 s');
    console.log('arrest after two seconds');
  }
  // 4b. a reload keeps it all: handcuffed → on the back seat to the station, the cell with the time that was left, the ride home, the parole
  // (the restore waits for the town around the player and the station: real seconds while the land loads, hence `until`)
  {
    const st0 = await ev('G.Law.st'); assert.equal(st0, 2, 'handcuffed before the reload');
    await ev('reload()'); await until('!G.Law.pend', 'the restore of the arrest'); const r2 = await R();
    assert(r2.st === 3 && r2.ride && r2.k === 'go', 'handcuffed: after a reload on the back seat to the station ' + JSON.stringify(r2));
    await drive(4, 'to the cell'); assert.equal(await ev('G.Law.st'), 4, 'in the cell');
    console.log('reload: handcuffed, on the back seat to the station, into the cell');
  }
  }
  if (on('e')) {
  {
    // a save of an older build (Ent 'law' v1: no station in it) brings back the ride too, not a parole
    await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w, K = G.Ent.kinds.law; L.reset(w); K.load([{ s: 3 }], 1, w); return 1 })()`); await until('!G.Law.pend', 'the restore of an old save'); const r1 = await R();
    assert(r1.st === 3 && r1.ride && r1.k === 'go', 'an old save: on the way to the station ' + JSON.stringify(r1));
    // the player's own story: it is no part of the world sent to a guest, and comes back by itself when the surroundings are rebuilt
    const mine = await ev(`(() => { const E = G.Ent, w = G.Walk.w, m = E.mine(E.pack(w)); return { own: Object.keys(m), law: m.law && m.law.r[0] && m.law.r[0].s, now: E.mineNow().law.r[0].s } })()`);
    assert(mine.own.includes('law') && mine.law === 3 && mine.now === 3, 'the police are the player\'s own: ' + JSON.stringify(mine));
    // (the way to the station is driven in part a: here the car is set down near its end)
    for (let i = 0; i < 200 && !await ev('!!(G.Law.car && G.Law.car.lg && G.Law.car.lg.l)'); i++) { await ev('run(.1)'); await sleep(100); }   // (its way is looked for in steps)
    await ev(`(() => { const L = G.Law, c = L.car, g = c.lg, p = G.Walk.p, s = Math.max(g.s, g.l.L - 300), a = G.Navi.at(g.l, s), y = G.Ground.road(a.x, a.z); p.x += a.x - c.x; p.z += a.z - c.z; p.y += y - c.y; c.x = a.x; c.z = a.z; c.y = y; c.yaw = a.yaw; g.s = c.ps = s; c.v = 0; return 1 })()`);
    await drive(4, 'to the cell'); await sleep(3000); await ev('run(3)'); const t0 = await ev('G.Law.t');
    assert.equal(await ev('G.Law.st'), 4, 'in the cell');
    await ev('reload()'); await until('!G.Law.pend', 'the restore of the cell'); const r4 = await R(), inCell = await ev('(() => { const C = G.Law.cell(), p = G.Walk.p; return C ? Math.hypot(p.x - C.x, p.z - C.z) / C.r : -1 })()');   // (the share of the way from the middle of the cell to its bars)
    assert(r4.st === 4 && Math.abs(r4.t - t0) <= 3 && inCell >= 0 && inCell < 1.05, 'the cell after a reload, the same time left ' + JSON.stringify({ r4, t0, inCell }));
    await ev('G.Law.t = .5; run(10, () => G.Law.st === 5)'); assert.equal(await ev('G.Law.st'), 5, 'out of the cell into the car');
    await ev('reload()'); await until('!G.Law.pend', 'the restore of the ride home'); const r5 = await R();
    assert(r5.st === 5 && r5.ride && r5.k === 'home', 'the ride home after a reload ' + JSON.stringify(r5));
    await drive(6, 'home'); assert.equal(await ev('G.Law.st'), 6, 'home on parole');
    await ev('G.Law.t = 123; reload()'); await until('!G.Law.pend', 'the restore of the parole'); const r6 = await R();
    assert(r6.st === 6 && Math.abs(r6.t - 123) <= 1, 'the parole after a reload ' + JSON.stringify(r6));
    console.log('reload: the cell (' + Math.round(t0) + ' s left), the ride home and the parole all come back as they were; an old save too');
  }
  }
  if (on('b')) {
  // 5. the chase by car: the officers get back in, the car follows the player at the wheel, they are caught once they stop
  {
    const r = await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w);
      const [gx, gz] = L.gate(), c = G.Drive.own('car_sport', null, gx, G.Ground.road(gx, gz), gz, Math.PI / 2, 0); G.Town.place(c, 0); G.Drive.enter({ u: c, n: 0, now: 1 }); L.wanted(); L.next = 1;
      let chase = 0, best = 1e9; const wet = () => { const R = W.ride && W.ride.car || c; for (let d = 0; d <= 60; d += 10) { const x = R.x + Math.sin(R.yaw) * d, z = R.z + Math.cos(R.yaw) * d; if (w.T.at(x, z) < w.T.wl + .5) return true; } return false; };   // (it brakes before the water: a chase by car, not by boat)
      for (let i = 0; i < 120 * 30 && !(chase && i > 30 * 30); i++) { const R = W.ride && W.ride.car || c; G.Drive.tank = 1, W.joy = [0, !wet() ? -1 : R.v > .5 ? 1 : 0]; W.update(1 / 30); for (const q of L.cars) if (q.lg && q.lg.k === 'chase') chase = 1; }
      G.Drive.tank = 1, W.joy = [0, 0]; window.HC = c; window.HB = best; window.HG = [gx, gz]; window.HF = chase; window.HN = 0; return { chase } })()`);
    // stopped: the cars come up in short steps with real time between them (the land where the player drove to loads meanwhile). A car
    // still far away on its way from the station keeps that way while it ends near enough to the player (Law.pursue: within three tenths
    // of what is left of it) and takes a way after them when it does not: so "a car follows them" is seen any time until they are caught,
    // and the time the cars have is 120 s and what the longest of their ways needs (NEED, as in part 3)
    for (let k = 0; k * 2 < 120 + await ev('HN') && await ev('G.Law.st') === 1; k++) { await ev(`(() => { const L = G.Law; for (let i = 0; i < 60 && L.st === 1; i++) { G.Walk.update(1 / 30);
      for (const q of L.cars) { if (!q.hid) HB = Math.min(HB, Math.hypot(q.x - HC.x, q.z - HC.z)); if (q.lg && q.lg.k === 'chase') HF = 1; if (q.lg && q.lg.l && !q.boat) HN = Math.max(HN, NEED(q, q.lg.l.L)); } } return 1 })()`); await sleep(250); }
    Object.assign(r, await ev(`(() => { const L = G.Law; return { chase: HF, need: Math.round(HN), m: L.m, st: L.st, best: Math.round(HB), far: Math.round(Math.hypot(HC.x - HG[0], HC.z - HG[1])) } })()`));
    assert(r.far > 300, 'the player drove off: ' + JSON.stringify(r)); assert(r.chase, 'a car follows them'); assert.equal(r.st, 2, 'caught after they stop: ' + JSON.stringify(r));
    console.log(`drove ${r.far} cells away: followed and caught (a car came within ${r.best})`);
  }
  // 6. a police boat after a swimmer
  {
    const r = await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w, T = w.T, p = W.p; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w);
      let at = null; for (let r = 20; r < 900 && !at; r += 10) for (let a = 0; a < 64; a++) { const x = Math.round(40 + Math.sin(a / 64 * 6.283) * r), z = Math.round(-40 + Math.cos(a / 64 * 6.283) * r); if (T.wl - T.at(x, z) > 6) { at = [x, z]; break; } }
      if (!at) return null; p.x = at[0] + .5; p.z = at[1] + .5; T.at(p.x, p.z); p.y = T.wl - 2; p.vy = 0; run(1); L.wanted(); L.next = 1; let d0 = 0, b = null;
      for (let i = 0; i < 60 * 30 && L.st === 1; i++) { W.update(1 / 30); const c = L.cars.find(c => c.boat); if (c && !b) { b = c; d0 = Math.hypot(c.x - p.x, c.z - p.z); } }
      return { at, where: L.m, boat: !!b, d0: Math.round(d0), cars: L.cars.filter(c => !c.boat).length, st: L.st } })()`);
    assert(r, 'deep water near home'); assert.equal(r.where, 'water', 'swimming: ' + JSON.stringify(r)); assert(r.boat && r.d0 > 100, 'a boat comes from far away: ' + JSON.stringify(r));
    assert(r.st >= 2, 'it takes the swimmer: ' + JSON.stringify(r));
    console.log(`swimming at ${r.at}: a police boat set out ${r.d0} cells away and took them`);
    await ev('run(4); 1');
  }
  // 7. a helicopter after a dragon rider
  {
    const r = await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w, p = W.p; L.reset(w); p.fly = false; p.x = 60; p.z = -3; p.y = gy(60, -3) + 1; run(1);
      const b = G.Fauna.make(G.Lib.byId.dragon, p.x + 2, p.y + 12, p.z + 9, 2.4), u = G.Drive.mount(b); G.Drive.enter({ u, n: 0, now: 1 }); run(1);
      W.keys = { KeyW: true }; p.pitch = .5; run(4); L.wanted(); L.next = 1; let d = 1e9; const tr = [];   // (tr: where the first helicopter was every 5 s, for a failure)
      for (let i = 0; i < 40 * 30; i++) { W.keys = { KeyW: true }; p.yaw += .006; p.pitch = p.y - G.Ground.road(p.x, p.z) < 70 ? .15 : -.05; W.update(1 / 30); if (i > 30 * 30) for (const h of L.air) d = Math.min(d, Math.hypot(h.x - p.x, h.z - p.z)); const h = L.air[0]; if (h && i % 150 === 0) tr.push([Math.round(h.x - p.x), Math.round(h.y - p.y), Math.round(h.z - p.z), Math.round(h.v), +(h.blk || 0).toFixed(1)]); }
      W.keys = {}; return { m: L.m, n: L.air.length, d: Math.round(d), cars: L.cars.length, tr } })()`);
    assert.equal(r.m, 'air', 'flying: ' + JSON.stringify(r)); assert(r.n >= 1 && r.d < 150, 'a helicopter keeps close: ' + JSON.stringify(r)); assert.equal(r.cars, 0, 'no cars after a dragon');
    console.log(`on a dragon: ${r.n} helicopter(s), the nearest within ${r.d} cells`);
  }
  }
  if (on('c')) {
    if (!b) { b = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Law, ok = (x, y, z) => { const id = w.get(x, y, z); return id && !L.nat.includes(w.pm[id]) && w.transp[id] !== 2 && L.born(x, y, z, id); };
      for (let x = -30; x > -170; x--) for (let z = 31; z < 60; z++) { const g = Math.floor(T.at(x, z)); let wall = true; for (let y = g + 1; y < g + 4 && wall; y++) if (!ok(x, y, z)) wall = false; if (wall) return [x, z]; } return null })()`); assert(b, 'a neighbours\' house'); }
  // 8. dynamite: who saw what (the people around are stubbed: L.folks)
  {
    const r = await ev(`(() => { const W = G.Walk, w = W.w, L = G.Law, p = W.p, f0 = L.folks, out = {}; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } W.keys = {};
      const b = ${JSON.stringify(b)}, one = (k, wit0, wit1, far, other) => { L.reset(w); G.Evt.reset(); let wit = wit0, oth = []; L.folks = (x, z, r) => [...wit, ...oth].filter(c => Math.hypot(c.x - x, c.z - z) < r);
        const h0 = G.Hist.at; p.fly = false; p.x = b[0] + 12.5; p.z = b[1] + .5; p.y = gy(b[0] + 12, b[1]); run(.5); let y = gy(b[0], b[1]) - 1; while (w.get(b[0], y + 1, b[1]) && y < gy(b[0], b[1]) + 40) y++; G.Boom.last = -1e9; G.Boom.setPow(3); G.Boom.put({ x: b[0], y, z: b[1], nx: 0, ny: 1, nz: 0, id: w.get(b[0], y, b[1]) }); out[k + 'Set'] = G.Boom.list.length; wit = wit1; if (other) oth = [{ x: b[0] + 5, z: b[1] + 5, name: 'Other' }]; if (far) p.x += 200; run(14); out[k] = called(); while (G.Hist.at > h0) G.Build.undoLast(); };
      const P = () => [{ x: b[0] + 72, z: b[1], name: 'Witness' }];
      one('nobody', [], [], 0, 0); one('setSeen', P(), [], 1, 0); one('aloneSeen', [], P(), 0, 0); one('notAlone', [], P(), 0, 1); one('farUnseen', [], P(), 1, 0);
      L.folks = f0; L.reset(w); return out })()`);
    assert.equal(r.nobody, 0, 'nobody around: no police ' + JSON.stringify(r)); assert(r.setSeen, 'seen setting the charge: police ' + JSON.stringify(r));
    assert(r.aloneSeen, 'seen alone near the blast: police ' + JSON.stringify(r)); assert.equal(r.notAlone, 0, 'somebody else near the blast: no police ' + JSON.stringify(r));
    assert.equal(r.farUnseen, 0, 'far from the blast and nobody saw the charge: no police ' + JSON.stringify(r));
    console.log('dynamite: police only when the charge was seen being set or the player was seen alone near the blast');
  }
  // 9. a car blown up (Anton: destroying a car is a crime when somebody sees it): a witness by the player setting the charge phones; nobody
  // around: nothing; the player's own car is theirs to blow up
  {
    const r = await ev(`(() => { const W = G.Walk, w = W.w, L = G.Law, p = W.p, f0 = L.folks, out = {}; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } W.keys = {};
      const [gx, gz] = L.gate(), x = gx - 60.5, z = gz + .5, y = G.Ground.road(x, z);
      const one = (k, wit0, mine) => { L.reset(w); G.Evt.reset(); let wit = wit0; L.folks = (a, b, r) => wit.filter(c => Math.hypot(c.x - a, c.z - b) < r);
        const TC = G.Town.cars, away = TC.filter(o => Math.hypot(o.x - x, o.z - z) < 80); for (const o of away) TC.splice(TC.indexOf(o), 1);   // passing traffic stays out of it
        const h0 = G.Hist.at, c = mine ? G.Drive.own('car', null, x, y, z, Math.PI / 2, 0) : G.Town.build('car', x, z, Math.PI / 2, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = y; c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
        p.fly = false; p.x = x + 14; p.z = z; p.y = gy(x + 14, z); run(.5); const bx = Math.floor(x) + 3, by = gy(bx, Math.floor(z)) - 1;
        G.Boom.last = -1e9; G.Boom.setPow(6); G.Boom.put({ x: bx, y: by, z: Math.floor(z), nx: 0, ny: 1, nz: 0, id: w.get(bx, by, Math.floor(z)) }); wit = []; p.x += 200; run(30, () => called());   // the fuse, the blast, the call (the phone may take a while)
        out[k] = called(); out[k + 'Dmg'] = +(c.dmg || 0).toFixed(2); while (G.Hist.at > h0) G.Build.undoLast(); const i = TC.indexOf(c); if (i >= 0) TC.splice(i, 1); TC.push(...away.filter(o => TC.indexOf(o) < 0)); };
      const P = () => [{ x: x + 20, z, name: 'Witness' }];
      const car0 = L.wreck; out.log = []; L.wreck = function (c, D, a, b) { const r = car0.call(this, c, D, a, b); out.log.push([!!c.own, !!(D && D.seen), r, L.st, !!L.alarm]); return r; };   // (what the blasts told the police, for a failure)
      one('seen', P(), 0); one('nobody', [], 0); one('mine', P(), 1); L.wreck = car0;
      L.folks = f0; L.reset(w); return out })()`);
    assert(r.seenDmg >= .6 && r.nobodyDmg >= .6 && r.mineDmg >= .6, 'the cars are destroyed ' + JSON.stringify(r));
    assert(r.seen, 'a car blown up in front of a witness: police ' + JSON.stringify(r)); assert.equal(r.nobody, 0, 'nobody saw: no police ' + JSON.stringify(r));
    assert.equal(r.mine, 0, 'the player\'s own car: no police ' + JSON.stringify(r));
    console.log('a car blown up: police when somebody saw it, never for the player\'s own car ' + JSON.stringify(r));
  }
  // 10. caught by the SWAT team (Anton): their helicopter takes the player up the rope, flies them to the station and lands there; no car,
  // no jump. (The helicopter is put in its orbit over the player and one of its team next to them: the arrest itself is case 4)
  {
    await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w, p = W.p; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w); W.keys = {};
      const [gx, gz] = L.gate(); p.fly = false; p.x = gx + 6; p.z = gz; p.y = G.Ground.road(p.x, p.z) + 1; run(1); L.wanted(); L.sta = L.station(p.x, p.z); L.next = 1e9;
      const H = L.copter('orbit'); L.H = H; H.x = p.x + 40; H.z = p.z; H.y = G.Ground.road(p.x, p.z) + 115; H.a = 0; L.swat(H, 0); const o = H.sw.pop(); o.x = p.x + 1; o.z = p.z; o.y = G.Ground.road(o.x, o.z); L.cops.push(o);
      window.M10 = { up: 0, inH: 0, cars: 0, land: null, sta: L.sta && [L.sta.x, L.sta.z], g0: [p.x, p.z] }; const l0 = window.L0 = L.landed; L.landed = function (h) { M10.land = [h.x, h.z, h.y - G.Ground.road(h.x, h.z), G.Walk.p.x, G.Walk.p.z]; return l0.call(this, h); };
      L.arrest(o); return 1 })()`);
    const t0 = Date.now();
    while (await ev(`(() => { const L = G.Law, p = G.Walk.p; for (let i = 0, n = L.H && L.H.k === 'land' && !L.H.pad ? 9 : 90; i < n; i++) { G.Walk.update(1 / 30); M10.up = Math.max(M10.up, p.y - G.Ground.road(p.x, p.z)); M10.inH = M10.inH || L.inH; if (L.car && !M10.land) M10.cars++; if (L.st === 4) break; } return L.st })()`) !== 4) {
      if (Date.now() - t0 > 900000) throw new Error('timed out: the helicopter ride ' + JSON.stringify(await ev('M10')) + ' st ' + await ev('G.Law.st') + ' H ' + await ev('G.Law.H && [G.Law.H.k, Math.round(G.Law.H.x), Math.round(G.Law.H.z), Math.round(G.Law.H.y)]'));
      await sleep(await ev('!!(G.Law.H && G.Law.H.k === "land" && !G.Law.H.pad)') ? 300 : 200);   // (looking for a place to land it waits for the land round the station, 20 s of the game: those are given here at the pace of a real game, for the workers know no other)
    }
    const r = await ev('(() => { const L = G.Law, C = L.cell(); M10.cell = C && +C.r.toFixed(1); L.landed = L0; return M10 })()');
    assert(r.cell >= 5.5, 'the holding cell is the big one (Anton: four times the floor; the old one let the player walk 3.2 cells): ' + JSON.stringify(r));
    assert(r.inH && r.up > 40, 'up the rope and on board, high over the ground: ' + JSON.stringify(r)); assert.equal(r.cars, 0, 'no patrol car on the way: ' + JSON.stringify(r));
    assert(r.land && r.sta && Math.hypot(r.land[0] - r.sta[0], r.land[1] - r.sta[1]) < 215 && r.land[2] < .5, 'it lands on open ground, the nearest to the station (Law.pad: in a dense city there is none within 48 cells, and it came down on the roof): ' + JSON.stringify(r));
    assert(Math.hypot(r.land[3] - r.land[0], r.land[4] - r.land[1]) < 8, 'with the player on board: ' + JSON.stringify(r));
    console.log('caught by the SWAT team: up the rope, flown ' + Math.round(Math.hypot(r.sta[0] - r.g0[0], r.sta[1] - r.g0[1])) + ' cells to the station, landed ' + Math.round(Math.hypot(r.land[0] - r.sta[0], r.land[1] - r.sta[1])) + ' cells from its door, the cell (walk ' + r.cell + ' cells around its middle)');
  }
  }
  if (on('f')) {
  // 12. wedged at the end of a road, its nose over the edge: found by the ride to the station, where it stood for good at the first of these poses
  {
    await ev(`(() => { const L = G.Law, w = G.Walk.w; L.reset(w); G.Ent.kinds.law.load([{ s: 3 }], 1, w); return 1 })()`); await until('!G.Law.pend', 'the ride');
    for (let i = 0; i < 200 && !await ev('!!(G.Law.car && G.Law.car.lg && G.Law.car.lg.l)'); i++) { await ev('run(.1)'); await sleep(100); }
    const res = [];
    for (const [x, z, yaw] of [[2338.4, -351.5, 3.9], [2340.4, -349.6, 3.9], [2344.2, -339.3, 2.4]]) {
      await ev(`(() => { const L = G.Law, c = L.car, p = G.Walk.p, y = G.Ground.road(${x}, ${z}); p.x += ${x} - c.x; p.z += ${z} - c.z; p.y += y - c.y; c.x = ${x}; c.z = ${z}; c.y = y; c.yaw = ${yaw}; c.v = 0; c.phy = 0; c.stN = 0; G.Kin.sync(c, false); const e = c.lg.l.pts[c.lg.l.pts.length - 1]; L.road(c, 'go', e[0], e[1], c.lg.V); return 1 })()`);
      // (its way is looked for while the game runs on: until then it stands. In steps with real time between them, for the land and the way)
      let r; for (let t = 0; t < 90; t++) { r = await ev(`(() => { const L = G.Law, c = L.car; for (let i = 0; i < 30; i++) { G.Town.cars = G.Town.cars.filter(q => Math.hypot(q.x - c.x, q.z - c.z) > 150 || q === c); G.Walk.update(1 / 30); } return { way: !!c.lg.l, d: Math.round(Math.hypot(c.x - ${x}, c.z - ${z})), n: c.stN | 0 } })()`); if (r.d >= 90) { r.t = t; break; } r.t = t; await sleep(60); }
      res.push(r);
    }
    console.log('a patrol car wedged at the end of a road: away after ' + res.map(r => r.t + ' s').join(', '));
    assert(res.every(r => r.d >= 90), 'it gets out and drives on: ' + JSON.stringify(res));
  }
  }
  if (on('d')) {
  // 11. the ride of the arrested: nobody is put into a seat. A patrol car is made on the street by the gate with its two officers, they get
  // out, one of them arrests the player (the arrest itself is case 4), the car comes up to them. From the moment the player is told to get
  // in: the officers of the car are outside and walk to their doors, each gets in through the opening of the door of the seat and that door
  // opens, the car stands until both are in, then it leaves with them and the player
  {
    const r = await ev(`(() => { const W = G.Walk, L = G.Law, w = W.w, p = W.p, out = {}; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w); W.keys = {};
      const [gx, gz] = L.gate(); p.fly = false; p.x = gx + 6; p.z = gz; p.y = G.Ground.road(p.x, p.z) + 1; run(1); L.wanted(); L.sta = L.station(p.x, p.z); L.next = 1e9;
      const c = L.make('car_police', p.x + 16, p.z, -Math.PI / 2); if (!c) return null; G.Spawn.way(c, 'must'); L.cars.push(c); const u = c.units[0];
      L.out(c); run(6, () => L.cops.length === 2 && !L.cops.some(o => o.brd)); const o = L.cops[0]; if (!o || L.cops.length !== 2) return { out: L.cops.length };
      o.x = p.x + 1; o.z = p.z; o.y = p.y; L.arrest(o); out.st = run(90, () => L.st === 3);
      out.at = { crew: u.crew.filter(q => q.cop).length, outside: L.cops.filter(q => q.cop === c).length, k: c.lg && c.lg.k };
      let t = 0, far = 0; out.door = [0, 0]; out.by = 0; out.moved = 0; const x0 = c.x, z0 = c.z, was = new Set();
      for (; t < 45 * 30; t++) {
        W.update(1 / 30); const O = L.cops.filter(q => q.cop === c); if (!O.length) break;
        for (const q of O) if (q.brd && !was.has(q)) { was.add(q); const e = G.Drive.doorP(u, q.brd.seat); far = Math.max(far, Math.hypot(q.brd.at[0] - e[0], q.brd.at[2] - e[1])); out.by++; }
        const d = u.inst.dr || []; out.door[0] = Math.max(out.door[0], d[0] || 0); out.door[1] = Math.max(out.door[1], d[1] || 0); out.moved = Math.max(out.moved, Math.hypot(c.x - x0, c.z - z0));
      }
      out.wait = +(t / 30).toFixed(1); out.far = +far.toFixed(2); run(3);
      out.after = { crew: u.crew.filter(q => q.cop).length, seats: u.crew.filter(q => q.cop).map(q => q.seat).sort().join(), k: c.lg && c.lg.k, v: +c.v.toFixed(1), ride: !!(W.ride && W.ride.car === c), st: L.st };
      return out; })()`);
    assert(r && r.st === 3, 'two officers out of a car, the arrest, the car comes up: ' + JSON.stringify(r));
    assert(r.at.crew === 0 && r.at.outside === 2 && r.at.k !== 'go' && r.at.k !== 'home', 'when the player is told to get in, the officers of the car are still outside and the car has not set off (nobody is put into a seat): ' + JSON.stringify(r));
    assert(r.by === 2 && r.far < 2.5, 'each officer gets in from beside the door of their seat (Drive.board from within reach of its opening): ' + JSON.stringify(r));
    assert(r.door[0] > .95 && r.door[1] > .95, 'the doors of both front seats open for them: ' + JSON.stringify(r));
    assert(r.moved < .5, 'the car stands until its crew is in: ' + JSON.stringify(r)); assert(r.wait < 31, 'and does not wait for ever: ' + JSON.stringify(r));
    assert(r.after.crew === 2 && r.after.seats === '0,1' && r.after.ride && r.after.st === 3 && (r.after.k === 'go' || r.after.k === 'home') && r.after.v > 1, 'then it leaves with both officers in the front seats and the player on board: ' + JSON.stringify(r));
    console.log(`the ride of the arrested: the officers got in by their doors (from ${r.far} cells of the opening, doors open ${r.door.map(x => x.toFixed(2))}), the car stood ${r.wait} s and left with them`);
  }
  }
  assert.deepEqual(errs, [], 'no errors');
  console.log('ok');
} finally { await browser.close(); }
