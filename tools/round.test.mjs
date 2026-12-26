// Round what stands in the lane, through the other lane: node tools/round.test.mjs
// The world drives on the right (docs/ARCHITECTURE.md, "One side of the road"). A driver leaves its side for one thing only: something
// stands in its lane for good (a wall built across it, a parked car). Then it looks whether the other lane is free for the whole move,
// pulls out, drives by and comes back (Town.round, src/game/74_town_round.js). In a real game, headless, on the home street:
//   wall    a wall across one lane: the cars of that lane go round it through the other lane and come back to their own; the wall stays
//           whole (nobody rams what can be driven round), nobody touches it, no two bodies overlap, and the other lane keeps flowing;
//   parked  the same with a parked car in the lane;
//   route   a car on a route (the way buses, trips and the traffic of the roads drive: stepRoute) goes round the parked car too;
//   gap     the decision alone: with somebody coming in the other lane there is no move, with the lane empty there is one, to the left;
//   full    a wall right across the road leaves no way round: no move (the angry driver of tools/vcls.test.mjs still rams it).
// WHY=1 prints the track of every car that went by. ONLY=wall,gap runs some of the scenes.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, on = k => !ONLY || ONLY.includes(k);
// RT.wall(z0, z1): a wall across the street between two z at X0. RT.park(dir): a parked car in a lane at X0. RT.clear(): the street as it was.
// RT.run(sec, dir): the street lives for sec seconds; what the cars of lane dir did at X0.
const LIB = `window.RT = { blocks: [], cars: [],
  init() { const W = G.Walk, p = W.p, sp = W.w.meta.spawn; G.Crash.sync = 1; G.Fp.on = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } this.RD = G.dbg.ROAD; this.X0 = Math.round(sp.x) + 60; this.Y = Math.floor(sp.y);
    if (!p.fly) W.act('fly'); Object.assign(p, { x: this.X0, y: this.Y + 30, z: this.RD.c, vy: 0 }); return [this.X0, this.Y, this.RD.ln[1], this.RD.ln[-1]]; },
  wall(z0, z1) { const w = G.Walk.w, sp = w.meta.spawn, blk = w.get(Math.floor(sp.x), Math.floor(sp.y) - 1, Math.floor(sp.z)) || 1; for (let z = Math.ceil(z0); z <= z1; z++) for (let Y = this.Y; Y < this.Y + 6; Y++) for (let x = this.X0; x < this.X0 + 2; x++) { w.set(x, Y, z, blk); this.blocks.push([x, Y, z]); } return this.blocks.length; },
  park(dir, kind) { const T = G.Town, c = T.build(kind || 'car', this.X0, this.RD.ln[dir], dir * Math.PI / 2, { solo: 1, seed: 7 }); if (T.cars.indexOf(c) < 0) T.cars.push(c); c.y = this.Y; c.mode = 'park'; c.dir = dir; c.v = 0; c.empty = true; T.place(c, 0); this.cars.push(c); return c; },
  clear() { const w = G.Walk.w, T = G.Town; for (const q of this.blocks) w.set(q[0], q[1], q[2], 0); this.blocks = []; T.cars.splice(0); this.cars = []; return 1; },
  whole() { const w = G.Walk.w; return this.blocks.filter(q => !w.get(q[0], q[1], q[2])).length; },
  lane(dir, x, kind, seed) { const T = G.Town, c = T.build(kind || 'car', x, this.RD.ln[dir], dir * Math.PI / 2, { solo: 1, seed: seed || 11 }); if (T.cars.indexOf(c) < 0) T.cars.push(c); c.y = this.Y; c.mode = 'lane'; c.dir = dir; c.v = 0; T.place(c, 0); return c; },
  run(sec, dir, stopAt) { const T = G.Town, D = G.Drive, p = G.Walk.p, X0 = this.X0, lz = this.RD.ln[dir], mid = this.RD.c, seen = new Map(), R = { by: 0, other: 0, left: 0, back: 0, ram: 0, hit: 0, lap: 0, t: [], tr: [] };
    /* the traffic of the scene: a car a lane every 9 s, 200 cells before the place, when the lane is free there (the traffic that comes by itself appears past the reach of the eye, Sim.visR, which on this screen is longer than the street, and waits for its models from the workers, which never answer inside one script) */
    let next = 0, n = 0;
    for (let t = 0; t < sec; t += 1 / 30) { T.update(1 / 30, p);
      if (t >= next) { next = t + 9; for (const d of [1, -1]) { const x = X0 - d * 200; if (!T.cars.some(k => k.mode === 'lane' && k.dir === d && Math.abs(k.x - x) < 70)) this.lane(d, x, ['car', 'car_mini', 'car_van', 'car_pickup'][n % 4], 300 + n++).v = 12; } }
      for (const c of T.cars) { if (this.cars.includes(c) || Math.abs(c.x - X0) > 130 || Math.abs(c.z - mid) > 60 || c.edge) continue; /* (the cars of this street, not of a road beyond the houses) */ if (c.ram) R.ram++;
        let m = seen.get(c); if (!m) seen.set(c, m = { x: c.x, d: Math.sign(Math.cos(c.yaw - Math.PI / 2)) || 1, z: [], zmin: 1e9, zmax: -1e9 });
        const d = m.d, own = d === dir; if (Math.abs(c.x - X0) < 4) { m.zmin = Math.min(m.zmin, c.z); m.zmax = Math.max(m.zmax, c.z); }
        if ((m.x - X0 - 12 * d) * d < 0 && (c.x - X0 - 12 * d) * d >= 0) { if (own) { R.by++; R.t.push(+t.toFixed(0)); if (dir > 0 ? m.zmin < mid : m.zmax > mid) R.left++; R.tr.push([c.kind, +m.zmin.toFixed(1), +m.zmax.toFixed(1)]); } else R.other++; }
        if (own && (m.x - X0 - 125 * d) * d < 0 && (c.x - X0 - 125 * d) * d >= 0 && Math.abs(c.z - lz) < 1.5 && c.loS == null) R.back++;
        m.x = c.x;
        if (Math.abs(c.x - X0) < 40 && c.phy && G.Occ.solid(c, c.x, c.z, c.yaw, { soft: 1, slack: 2.6 })) R.hit++;
        for (const k of T.cars) if (k !== c && Math.abs(k.x - c.x) < 30 && Math.abs(k.z - c.z) < 30) for (const u of c.units) for (const v of k.units) if (D.rects(u, u.x, u.z, u.yaw, v)) { R.lap++; if (!R.who) R.who = [+t.toFixed(1), c.kind, c.mode, c.x | 0, c.z | 0, +c.v.toFixed(1), !!c.avo, k.kind, k.mode, k.x | 0, k.z | 0, +k.v.toFixed(1), !!k.avo].join(' '); }
      }
      if (stopAt && R.by >= stopAt && R.back >= stopAt) { R.sec = +t.toFixed(0); break; }
    }
    R.broke = this.whole(); R.n = seen.size; return R; },
  /* the decision alone: a car of lane 1 stands 9 cells behind what is in its lane; is there a move, and to which side */
  plan(wall) { const T = G.Town, c = this.lane(1, this.X0 - 9 - 3, 'car', 21), B = G.Pilot.ray(this.RD.ln[1], 1), k = this.cars[0]; c.x = this.X0 - (wall ? 0 : k.len / 2) - 9 - c.len / 2 - c.head; T.place(c, 0);
    const g = wall ? { d: 9, wall: 1 } : { d: 9, k }, q = B.at(c.x); c.loA = 0; const G0 = T.avPlan(c, B, c.x, g); T.cars.splice(T.cars.indexOf(c), 1); return G0 ? +G0.o.toFixed(1) : null; },
}; 1`.replace(/\n/g, ' ');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); page.on('pageerror', e => console.log('[pageerror]', e.message));
const until = async (js, what) => { for (let i = 0; i < 900; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timeout: ' + what); };
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')), { timeout: 0 });
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261139));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000); await page.evaluate(LIB);
const ev = js => page.evaluate(js);
let bad = 0; const want = (ok, what) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) bad++; };
const [X0, Y, l1, l0] = await ev('RT.init()'); await until(`G.Town.loaded(${X0} - 120, ${l1}) && G.Town.loaded(${X0} + 120, ${l1})`, 'the land along the street'); console.log(`the street at x ${X0}, y ${Y}; lanes z ${l1} (+x) and ${l0} (-x)`);
const show = (name, R) => { console.log(`${name}: ${R.by} went by (${R.left} through the other lane, ${R.back} back in their lane), the other lane ${R.other}; at ${R.t.join(', ')} s; rams ${R.ram}, wall blocks lost ${R.broke}, frames in a wall ${R.hit}, frames two bodies overlap ${R.lap}`); if (R.who) console.log('  the first overlap: ' + R.who); if (process.env.WHY) console.log('  ' + JSON.stringify(R.tr)); };
const mid = (l1 + l0) / 2;
if (on('wall')) {
  await ev(`RT.clear(); RT.wall(${mid + 1}, ${l1 + 12})`);
  const R = await ev('RT.run(300, 1, 4)'); show('wall', R);
  want(R.by >= 3, 'a wall across one lane: the cars of that lane get past it'); want(R.left === R.by, 'every one of them through the other lane');
  want(R.back >= R.by - 1 && R.back >= 2, 'and back in their own lane after it'); want(!R.ram && !R.broke, 'nobody rams a wall that can be driven round');
  want(!R.hit && !R.lap, 'nobody touches the wall or another car'); want(R.other >= 2, 'the other lane keeps flowing');
}
if (on('parked')) {
  await ev('RT.clear(); RT.park(1); 1');
  const R = await ev('RT.run(300, 1, 4)'); show('parked', R);
  want(R.by >= 3 && R.left === R.by, 'a parked car in the lane: the cars go round it through the other lane'); want(R.back >= R.by - 1 && R.back >= 2, 'and come back to their lane');
  want(!R.ram && !R.hit && !R.lap, 'nobody touches it'); want(R.other >= 2, 'the other lane keeps flowing');
  await ev('RT.clear(); RT.park(-1); 1');
  const Q = await ev('RT.run(300, -1, 3)'); show('parked, the other way', Q);
  want(Q.by >= 2 && Q.left === Q.by && !Q.lap, 'the same in the other lane: to the left of the driver there as well');
}
if (on('route')) {
  await ev(`RT.clear(); RT.park(1); G.Town.force = 'car'; window.RC = (() => { const T = G.Town, P = T.pathOf([RT.X0 - 170, ${l1}, RT.X0 + 260, ${l1}], []); const c = T.addRoute('car', P, 12, [], { solo: true, seed: 0x5eed }); return c; })(); G.Town.force = null; !!RC`);
  const R = await ev(`(() => { const T = G.Town, D = G.Drive, p = G.Walk.p, k = RT.cars[0]; let zmin = 1e9, lap = 0, t = 0, by = null, back = null; T.spawnOff = 1;
    for (; t < 200 && back == null; t += 1 / 30) { const n0 = T.cars.length; T.update(1 / 30, p); for (let i = T.cars.length - 1; i >= 0; i--) { const c = T.cars[i]; if (c !== RC && c !== k) T.cars.splice(i, 1); }
      if (T.cars.indexOf(RC) < 0) break; if (Math.abs(RC.x - RT.X0) < 4) zmin = Math.min(zmin, RC.z); for (const u of RC.units) for (const v of k.units) if (D.rects(u, u.x, u.z, u.yaw, v)) lap++;
      if (by == null && RC.x > RT.X0 + 12) by = t; if (by != null && RC.x > RT.X0 + 90 && Math.abs(RC.z - ${l1}) < 1.5 && RC.loS == null) back = t; }
    return { by, back, zmin, lap, ram: RC.ram || 0, x: RC.x, z: RC.z, v: RC.v, mode: RC.mode }; })()`);
  console.log('route: ' + JSON.stringify(R));
  want(R.by != null && R.zmin < mid, 'a car on a route goes round the parked car through the other lane'); want(R.back != null, 'and comes back to its lane'); want(!R.lap && !R.ram, 'without touching it');
}
if (on('gap')) {
  await ev('RT.clear(); RT.park(1); 1');
  const free = await ev('RT.plan()'); want(free != null && free < 0, `the other lane empty: a move to the left (${free})`);
  const come = await ev(`(() => { const c = RT.lane(-1, RT.X0 + 70, 'car', 33); c.v = 22; const r = RT.plan(); G.Town.cars.splice(G.Town.cars.indexOf(c), 1); return r; })()`); want(come == null, `somebody coming in the other lane, 70 cells off at speed: no move yet (${come})`);
  const far = await ev(`(() => { const c = RT.lane(-1, RT.X0 + 420, 'car', 33); c.v = 22; const r = RT.plan(); G.Town.cars.splice(G.Town.cars.indexOf(c), 1); return r; })()`); want(far != null && far < 0, `the same car far enough off: the move is on (${far})`);
  const rear = await ev(`(() => { const c = RT.lane(-1, RT.X0 - 130, 'car', 33); c.v = 22; const r = RT.plan(); G.Town.cars.splice(G.Town.cars.indexOf(c), 1); return r; })()`); want(rear != null && rear < 0, `one that has already gone by is no reason to wait (${rear})`);
}
if (on('full')) {
  await ev(`RT.clear(); const RD = RT.RD; RT.wall(RD.z0 - 8, RD.z1 + 8)`);
  const r = await ev('RT.plan(1)'); want(r == null, `a wall right across the road and its sidewalks: no way round (${r})`);
  await ev(`RT.clear(); RT.wall(${mid + 1}, ${l1 + 12})`);
  const h = await ev('RT.plan(1)'); want(h != null && h < 0, `a wall across one lane only: round it to the left (${h})`);
}
const errs = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); want(!errs.length, 'no errors in the game' + (errs.length ? ': ' + errs.join('; ') : ''));
await ev('RT.clear()'); await browser.close();
if (bad) { console.log(`FAIL: ${bad}`); process.exit(1); }
console.log('OK: drivers go round what stands in their lane through the other lane, and only when it is free');
