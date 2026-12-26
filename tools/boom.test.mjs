// Dynamite end to end (src/game/79_boom.js) in the built game: node tools/boom.test.mjs
// 1. charges of every power at a house wall and on open ground go off without an error; the blast and what gravity brings down after it
//    (77_fall.js, through Crash.note / flush) are one command of the history, and one undo step gives back exactly the world before it;
// 2. an error inside a blast never stops the game loop; 3. a charge restored from a save with its fuse almost out waits a few seconds;
// 4. cars: a near blast sets a car on fire, a passer-by calls the fire brigade, it comes and repairs it; a close strong blast wrecks a car into
//    cubes at once (nothing burns); furniture inside the house breaks into cubes; undo brings back cars and furniture;
// 5. nothing hangs over a hole: the ground under people and animals is found at the bottom of a pit (Ground.at, Drop.stand,
//    Nav.foot) and they climb back out; a table over a crater comes down into it, a parked car too (a small one on flat ground, its wheels
//    within the mouth of the crater: Boom.pass), and one undo step puts them back.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); return G.Boom.list.length - k; };
    window.sum = (x, y, z, r) => { let s = 0, n = 0; for (let Y = y - r; Y <= y + r + 40; Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) { const id = w.get(X, Y, Z); if (id) { n++; s = (s + id * ((X * 73856093) ^ (Y * 19349663) ^ (Z * 83492791))) | 0; } } return n + ':' + s; };
    window.snapR = (x, y, z, r) => { const m = new Map(); for (let Y = y - r; Y <= y + r + 40; Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) { const id = w.get(X, Y, Z); if (id) m.set(X + ',' + Y + ',' + Z, id); } return m; };
    window.diff = (a, b) => { const o = []; for (const [k, v] of a) if (b.get(k) !== v) o.push(k + ' ' + v + '>' + b.get(k) + ' ' + JSON.stringify(w.pal[v]) + ' > ' + JSON.stringify(w.pal[b.get(k)])); for (const [k, v] of b) if (!a.has(k)) o.push(k + ' new ' + v + ' ' + JSON.stringify(w.pal[v])); return o.slice(0, 20); };
    window.wall = (x, z) => { const y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
    // feet and tyres trample trails into the grass (79_grass.js), and the first edit of a chunk lifts its trails: that part of the world
    // is not the blast's, so no trails are made here and the ones already trodden are forgotten (their cells stay as they are)
    G.Grass.on = 0; G.Grass.reset(w);
    G.Law.harm = () => false;   // the police (79_law.js) would take the player away from the blasts this test watches
    G.Grass.on = 0; G.Grass.heal();   // the neighbours' steps print the lawn for a minute (79_grass.js): marks on top of the world, not changes of it; this test counts blocks
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 40, y: 120, z: -40, vy: 0 }); return 1; })()`);
  // 1. every power, at the wall of the neighbours' house and on the lawn by the fence
  const WZ = await ev('wall(78, 23)');
  for (const [x, z, n] of [[8, 8, 8], [78, WZ - 1, 8], [8, 8, 3], [78, WZ - 1, 1], [78, WZ - 1, 5]]) {
    const y = await ev(`gy(${x}, ${z})`), R = 2 + 2 * n, before = await ev(`sum(${x}, ${y}, ${z}, ${R + 45})`), h0 = await ev('G.Hist.at');
    await ev(`window.S0 = snapR(${x}, ${y}, ${z}, ${R + 45}); 1`);
    assert.equal(await ev(`put(${x}, ${y}, ${z}, ${n})`), 1, 'a charge is set');
    await ev('run(10.4)'); for (let k = 0; k < 240 && await ev('G.Boom.jobs.length'); k++) await ev('run(.25)');   // (the job of the blast takes BOOM.ms of real time a frame: a busy machine needs more frames)
    await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('run(3)'); await ev('G.Crash.settle(); 1');
    const c = await ev(`(() => { const c = G.Hist.list[G.Hist.at - 1]; return [G.Hist.at, c.e, c.rec.rows().filter(r => !r[4]).length, c.rec.length] })()`);
    assert.equal(c[0], h0 + 1, 'one step of the history'); assert.equal(c[1], '🧨');
    assert(c[2] > 0, `power ${n}: blocks were blown out`);
    const kept = await ev(`(() => { const c = G.Hist.list[G.Hist.at - 1]; let out = 0, back = 0; for (const r of c.rec.rows()) { if (r[3] && !r[4]) out++; if (!r[3] && r[4]) back++; } return [out, back]; })()`); assert(kept[1] >= kept[0] * .9, `power ${n}: the blocks land around (${kept})`);
    const after = await ev(`sum(${x}, ${y}, ${z}, ${R + 45})`); assert.notEqual(after, before);
    await ev('G.Build.undoLast(); 1'); const lost = await ev(`diff(S0, snapR(${x}, ${y}, ${z}, ${R + 45}))`); if (lost.length) console.log(lost); assert.equal(await ev(`sum(${x}, ${y}, ${z}, ${R + 45})`), before, `power ${n} at ${x},${z}: one undo gives the world back`);
    console.log(`power ${n} at ${x},${z}: ${c[2]} blocks out, ${c[3]} changes, undone`);
  }
  assert.deepEqual(errs, [], 'no errors');
  // 2. an error inside a blast is caught: the game goes on
  await ev(`(() => { window.N0 = G.Crash.noteG; G.Crash.noteG = function* () { throw new Error('test') }; return put(8, gy(8, 8), 8, 2) })()`);
  await ev('run(11)'); await ev(`(() => { G.Crash.noteG = N0; return 1 })()`);
  assert.equal(await ev('G.Boom.list.length'), 0); assert.equal(await ev('run(1)'), 1, 'the loop runs on');
  assert(errs.length === 1 && /test/.test(errs[0]), 'the error is only logged: ' + errs); errs.length = 0;
  // 3. a saved charge with its fuse almost out
  await ev(`(() => { G.Ent.kinds.boom.load([{ x: 8, y: gy(8, 8), z: 8, n: 4, t: .01 }, { x: 'bad' }]); return 1 })()`);
  { const t = await ev('G.Boom.list.map(d => d.t)'); assert(t.length === 1 && t[0] > 2.5, 'restored with 3 s on the fuse, the bad row dropped: ' + t); }
  await ev('run(3.5)'); await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('G.Build.undoLast(); 1');
  // 4. cars and furniture
  await ev(`(() => { const W = G.Walk;
    window.car = (x, z, yaw, kind = 'car', seed = 7) => { const c = G.Town.build(kind, x, z, yaw, { solo: 1, seed }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = gy(x, z); Object.assign(c, { edge: false, mode: 'park', dir: 1, v: 0, empty: true, still: 1 }); G.Town.place(c, 0); return c; };   // parked and nobody in it, as Town.still parks one
    Object.assign(W.p, { x: -16, y: gy(8, 22) + 16, z: 56, vy: 0 }); window.C1 = car(8.5, 22.5, Math.PI / 2); window.C2 = car(-40.5, 22.5, Math.PI / 2); return 1; })()`);
  {
    const h0 = await ev('G.Hist.at');
    await ev('put(8, gy(8, 16), 16, 2)'); await ev('put(-40, gy(-40, 19), 19, 6)'); await ev('run(10.5)');
    const a = await ev('[C1.dmg, !!C1.burn, C2.dmg, !!C2.burn, G.Town.cars.includes(C2)]');
    assert(a[0] >= .2 && a[0] < .6 && a[1], 'the near car burns: ' + a); assert(a[2] >= .6 && !a[3] && !a[4], 'the close car is wrecked at once and gone: ' + a);
    for (let i = 0; i < 40; i++) { await ev('run(1)'); await sleep(150); if (await ev('C1.dmg === 0')) break; } const b = await ev('[C1.dmg, !!C1.burn, G.Town.cars.includes(C1)]');
    assert(b[0] === 0 && !b[1] && b[2], 'the fire brigade came and repaired it: ' + b);
    await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('G.Crash.settle(); 1');
    assert.equal(await ev('G.Hist.at'), h0 + 2, 'two blasts, two steps');
    await ev('G.Build.undoLast(); G.Build.undoLast(); 1'); await ev('run(1)');
    const c = await ev('[C2.dmg, G.Town.cars.includes(C2), G.Hist.at]'); assert(c[0] === 0 && c[1] && c[2] === h0, 'undo gives the wrecked car back: ' + c);
  }
  {
    await until('G.Walk.w.insts.filter(Boolean).length > 20', 'the things of the home');   // (they come later than the world does)
    // on the biggest thing within 40 cells of where the player starts (the start itself is a bare floor in some plans)
    const s = await ev(`(() => { const s = G.Walk.w.meta.spawn, V = i => i.d[0] * i.d[1] * i.d[2], L = G.Walk.w.insts.filter(i => i && Math.hypot(i.x - s.x, i.z - s.z) < 40 && Math.abs(i.y - s.y) < 6).sort((a, b) => V(b) - V(a)), i = L[0]; return [i.x + (i.d[0] >> 1), i.y, i.z + (i.d[2] >> 1)] })()`), all = `G.Walk.w.insts.filter(Boolean).map(i => [i.it.id, i.x, i.y, i.z, (i.it.cut || []).join('.')].join()).sort().join(' ')`, n0 = await ev(all);   // (a thing that lost some of its cubes goes on as the rest of it: it is another thing, not one less)
    const h2 = await ev('G.Hist.at');
    await ev(`G.Boom.add(${s}, 3, .2, true); 1`); await ev('run(10.5)'); await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('G.Crash.settle(); 1');
    const n1 = await ev(all), whole = new Set(n1.split(' ')), broke = n0.split(' ').filter(i => !whole.has(i)); assert(broke.length > 0, 'furniture breaks'); console.log('furniture broken or cut: ' + broke.length);
    // (a vehicle that breaks something meanwhile, the works truck of scene 4 on its way home, is a step of its own after the blast)
    await ev(`(() => { while (G.Hist.at > ${h2}) G.Build.undoLast(); return 1; })()`); assert.equal(await ev(all), n0, 'undo gives the furniture back');
    console.log(`cars burn, get repaired, get wrecked; things broken ${broke.length}; all undone`);
  }
  // 5. nothing hangs over a hole
  {
    const r = await ev(`(() => {
      const w = G.Walk.w, x = 8, z = 8, y = gy(x, z), keep = [];
      for (let Y = y - 8; Y < y; Y++) for (let Z = z - 3; Z <= z + 3; Z++) for (let X = x - 3; X <= x + 3; X++) { keep.push([X, Y, Z, w.get(X, Y, Z)]); w.set(X, Y, Z, 0); }
      const g = G.Ground.at(x + .5, z + .5, y), o = {}, a = G.Drop.stand(o, x + .5, z + .5, y, -1);
      let b = y; for (let i = 0; i < 120; i++) b = G.Drop.stand(o, x + 4.5, z + .5, y, 1 / 60);   // walking on, out of the pit
      const c = { y, no: { up: 1, dn: 3, hh: 1 } }, f = G.Nav.foot(c, x + .5, z + .5);
      const col = w.cols.get(G.ckey(x >> 4, z >> 4)), why = [G.Town.loaded(x + .5, z + .5), !!col && col.ready, col && col.todo, !!col && !!col.z, w.modC.has(G.ckey(x >> 4, z >> 4))];
      for (const [X, Y, Z, id] of keep) w.set(X, Y, Z, id);
      return [y, g, a, b, f, c.ldg, why]; })()`);
    assert(r[1] === r[0] - 8 && r[2] === r[1], 'the bottom of the pit is found: ' + r); assert.equal(r[3], r[0], 'and the way out climbs back: ' + r);
    assert(r[4] === r[1] && r[5] > 1, 'an animal goes down too and may scramble up ledges (Nav.foot, c.ldg): ' + r);
    // the car of the crater: a small one (13 cells long: its wheels stand well within the mouth of a crater of power 6 eleven cells down,
    // about 17 cells across) on flat open ground away from the other cars and the table, found by looking, not at a place of the lot
    // (a car longer than the mouth, or one end on higher ground, rests on the rim: Boom.pass lets a parked car down onto the highest ground under its wheels)
    const t0 = await ev(`(() => { const w = G.Walk.w, t = w.insts.find(i => i && i.it.id === "garden_table"), b = G.Cmd.ibox(t); window.TT = t; window.TB = new Set(G.Cmd.cells(w, t).filter((v, k) => (k & 3) === 3));   // (the blocks its cubes are made of)
      const tx = (b[0] + b[3]) >> 1, tz = (b[2] + b[5]) >> 1, gh = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 1 && !w.solid(x, y - 1, z)) y--; return y; }, open = (x, z, y) => { for (let k = -10; k <= 10; k++) for (let i = -10; i <= 10; i++) { const X = x + i, Z = z + k, id = w.get(X, y - 1, Z); if (gh(X, Z) !== y || !id || w.transp[id] === 2) return false; for (let Y = y; Y < y + 14; Y++) if (w.solid(X, Y, Z)) return false; } return true; };
      let at = null; for (let r = 0; r < 120 && !at; r += 3) for (let a = 0; a < 24 && !at; a++) { const x = Math.round(8 + r * Math.cos(a * Math.PI / 12)), z = Math.round(40 + r * Math.sin(a * Math.PI / 12)); if (z > -50 && z < 0 || Math.hypot(x - tx, z - tz) < 40 || [C1, C2].some(c => Math.hypot(c.x - x, c.z - z) < 30)) continue; if (open(x, z, gh(x, z))) at = [x, z, gh(x, z)]; }
      if (!at) return 'no flat open ground for the car'; window.CC = car(at[0] + .5, at[1] + .5, Math.PI / 2, 'car_mini', 2); CC.y = at[2]; G.Town.place(CC, 0); window.CY = CC.y;
      window.H0 = G.Hist.at; G.Boom.add(tx, t.y - 10, tz, 4, .2, true); G.Boom.add(at[0], Math.round(CC.y) - 11, at[1], 6, .25, true); Object.assign(G.Walk.p, { x: 20, y: t.y + 20, z: 60 }); return t.y })()`);
    assert(typeof t0 === 'number', t0);
    const cy = []; for (let i = 0; i < 12; i++) { await ev('run(1)'); await sleep(300); cy.push(await ev('Math.round(CC.y * 100) / 100')); }
    await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('run(5)');
    const t1 = await ev(`(() => { const w = G.Walk.w, t = w.insts.find(i => i && i.it.id === "garden_table"); let low = 0, hang = 0; for (const c of G.Hist.list.slice(H0, G.Hist.at)) if (c.e === '🧨') { const R = c.rec; for (let i = 0; i < R.length; i++) if (TB.has(R.to(i)) && w.get(R.x(i), R.y(i), R.z(i)) === R.to(i)) { if (R.y(i) < TT.y) low++; if (G.Crash.loose(w, R.x(i), R.y(i), R.z(i))) hang++; } }
      return [t ? t.y : null, low, CC.y, G.Town.cars.includes(CC), CY, CC.mode, !!CC.burn, CC.dmg, CC.vy, G.Ground.at(CC.x, CC.z, CC.y), G.Ground.at(CC.x, CC.z, CY), (() => { const fx = Math.sin(CC.yaw), fz = Math.cos(CC.yaw), hl = CC.len * .35; return [G.Ground.at(CC.x + fx * hl, CC.z + fz * hl, CC.y + 1), G.Ground.at(CC.x - fx * hl, CC.z - fz * hl, CC.y + 1), G.Drive.buried(CC, CC.x, CC.z, CC.yaw), [-1, 0, 1].map(k => G.Ground.drop(CC.x + fx * hl * k, CC.z + fz * hl * k, CC.y + 1, 72))]; })(), hang] })()`);
    assert.equal(t1[t1.length - 1], 0, 'none of the cubes of the table hangs in the air');
    // a thing is matter (tools/thing.test.mjs): the table lost its footing and came down as the ground beside it did, as cubes that lie in
    // the crater. It used to go down whole
    assert(t1[0] === null && t1[1] > 0, 'the table came down into the crater as cubes: it stood at ' + t0 + ' -> ' + t1);
    assert(!t1[3] || t1[2] < t1[4] - 3, 'the car went down into its crater (or was blown apart): ' + JSON.stringify(t1) + ' y ' + cy);
    // one step of the history for each blast; a wall that a driver of the town has rammed since (a tow truck that came for the wreck
    // and backed into a fence, one run in four) is a step of its own, not a part of a blast: every step since the blasts is taken back
    const hs = await ev(`(() => { const o = G.Hist.list.slice(H0, G.Hist.at).map(c => c.e); while (G.Hist.at > H0) G.Build.undoLast(); run(.2); return o; })()`);
    assert.equal(hs.filter(e => e === '🧨').length, 2, 'one step of the history for each blast: ' + hs.join(' '));
    const t2 = await ev(`(() => { const t = G.Walk.w.insts.find(i => i && i.it.id === "garden_table"); return [t.y, t === TT, CC.y - CY] })()`);
    assert(t2[0] === t0 && t2[1] && Math.abs(t2[2]) < .01, 'the undo of the steps since the blasts puts the table and the car back: ' + t2 + ' (the table was at ' + t0 + '; the steps: ' + hs.join(' ') + ')');
    console.log(`a pit: bottom ${r[1]} under ${r[0]}; the table ${t0} -> ${t1[0]}, the car ${t1[4]} -> ${t1[2]}; undone`);
  }
  assert.deepEqual(errs, [], 'no errors');
  console.log('ok');
} finally { await browser.close(); }
