// A blast throws water like every other material: node tools/boomwater.test.mjs
// Anton (2026-12-02) asked that water fly apart in a blast like everything else in the world. Water used to be the one material a blast
// left where it was (a ball torn out of the shore stood as a wall of water for a moment, and a charge under water moved nothing). A
// charge of power 5 (reach 12) on the beach right by the sea:
// 1. the water inside the ball is torn out with the rest: when the blocks take off the ball is dry (the sea has not run back yet), the
//    command holds water cells removed and water cells that land, and water flies with the rubble (the same pieces, the same flight);
// 2. the water rules do the rest (77_flood.js): the sea runs back into the crater up to its level and never above it, what was thrown
//    is spray and is water again only where the land holds it: when all is still no water cell is left over air or with an open side;
// 3. one undo gives the world back cell for cell, redo brings the crater and its water again;
// 4. a block that comes down into a cell of water takes it (the blocks the builders put on every device by itself).
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
const N = +(process.env.POW || 5);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${+(process.env.SEED || 3)}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  const shore = await ev(`(() => {
    const W = G.Walk, w = W.w, p = W.p, water = id => !!id && w.pm[id] === G.MAT.water; window.water = water;
    G.Law.harm = () => false; G.Grass.on = 0; G.Grass.reset(w); G.Fix.on = 0;   // (the police, the trails in the grass and the repair crews are not the blast's: what the crews put back is nobody's and no part of a redo)
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.ytop = (x, z) => { for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
    // water cells in the ball of radius r, in the box of half side r (count, highest), and those of the box with air under them
    window.inBall = (x0, y0, z0, r) => { let n = 0; for (let y = Math.max(1, y0 - r); y <= y0 + r; y++) for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) if ((x - x0) ** 2 + (y - y0) ** 2 + (z - z0) ** 2 <= r * r && water(w.get(x, y, z))) n++; return n; };
    window.wet = (x0, z0, r) => { let n = 0, hi = -1, hang = 0; for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = 1; y < 300; y++) { const id = w.get(x, y, z); if (water(id)) { n++; if (y > hi) hi = y; if (!w.get(x, y - 1, z)) hang++; } } return [n, hi, hang]; };
    // water above level L in the box that has an open side or no block under it (a plant is no block): a film, a sheet, a cube on the ground
    window.film = (x0, z0, r, L) => { const shut = (x, y, z) => { const id = w.get(x, y, z); return !!id && !w.plant[id]; }; let n = 0; for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = L + 1; y < 300; y++) if (water(w.get(x, y, z)) && !(shut(x, y - 1, z) && shut(x + 1, y, z) && shut(x - 1, y, z) && shut(x, y, z + 1) && shut(x, y, z - 1))) n++; return n; };
    window.sum = (x0, z0, r) => { let s = 0; for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = 0; y < 300; y++) { const id = w.get(x, y, z); if (id) s = (s + id * ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791))) | 0; } return s; };
    // the moment the blocks take off (the ball is cleared, nothing has run back), and every piece that lands as water
    window.DRY = null; window.LW = 0; window.FW = 0;
    { const f = G.Boom.flingG; G.Boom.flingG = function* (cells, cx, cy, cz, R) { if (DRY == null) DRY = inBall(Math.floor(cx), Math.floor(cy), Math.floor(cz), Math.floor(R * .8)); yield* f.apply(this, arguments); for (const q of G.Crash.list) if (water(q.id)) FW++; }; }
    { const l = G.Crash.lay; G.Crash.lay = function (W, x, y, z, id) { if (water(id)) LW++; return l.apply(this, arguments); }; }   // (seen in the air or not: Crash.land, Boom.land)
    // a land cell by the sea: its top is ground at most two cells above the water three cells away, and the sea there is deep enough to tear
    const px = Math.floor(p.x), pz = Math.floor(p.z);
    for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) {
      const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2 && inBall(x, t[0], z, ${Math.floor((N <= 8 ? 2 + 2 * N : 24) * .8)}) > 60) return [x, t[0], z, u[0]]; }
    }
    return null; })()`);
  assert(shore, 'a beach by the sea');
  const [x, y, z] = shore, R = await ev(`G.BOOM.R(${N})`), r8 = Math.floor(R * .8), B = 3 * R + 8;
  if (process.env.DEBUG) await ev(`(() => { const F = G.Flood, o = F.open, w = G.Walk.w; window.OP = []; F.open = function (W, x, y, z, L, f, id, c, wx, wz) { if (L > ${shore[3]} + 1 && OP.length < 12) OP.push([x, y, z, L, wx, wz, w.get(wx, y, wz), w.get(wx, y - 1, wz), w.get(wx, y + 1, wz), (new Error().stack || '').split('\\n').slice(2, 6).map(l => l.trim().slice(0, 60)).join(' < ')]); return o.apply(this, arguments); }; return 1; })()`);
  const b0 = await ev(`inBall(${x}, ${y}, ${z}, ${r8})`), w0 = await ev(`wet(${x}, ${z}, ${B})`), s0 = await ev(`sum(${x}, ${z}, ${B})`), h0 = await ev('G.Hist.at');
  const wl = Math.max(shore[3], w0[1]);   // the level of the sea: its highest cell in the box
  const f0 = await ev(`film(${x}, ${z}, ${B}, ${wl})`);
  console.log(`a charge of power ${N} (reach ${R}) on the beach at ${x},${y},${z}, the sea at ${wl}: ${b0} water cells within ${r8} of it, ${w0[0]} in the box, ${w0[2]} of them over air`);
  await ev(`(() => { const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(${N}); G.Boom.last = 0; G.Build.tap({ x: ${x}, y: ${y}, z: ${z}, nx: 0, ny: 1, nz: 0, id: w.get(${x}, ${y}, ${z}) }); W.setMode('walk'); return G.Boom.list.length })()`);
  await ev('run(10.2)'); for (let k = 0; k < 400 && (await ev('G.Hist.at')) === h0; k++) await ev('run(.1)');
  // 1. the water goes with the rest
  const c = await ev(`(() => { const c = G.Hist.list[G.Hist.at - 1], R = c.rec; let out = 0, back = 0; for (let i = 0; i < R.length; i++) { if (water(R.was(i)) && !R.to(i)) out++; if (water(R.to(i))) back++; } return [G.Hist.at, c.e, out, back, DRY, FW]; })()`);
  console.log(`the command: ${c[2]} water cells torn out, ${c[3]} to land as water, ${c[5]} of them seen flying; water left within ${r8} when the blocks took off: ${c[4]} of ${b0}`);
  assert.equal(c[0], h0 + 1, 'one step of the history'); assert.equal(c[1], '🧨');
  assert.ok(c[2] >= b0 * .9, `the water of the ball is torn out with the rest (${c[2]} of at least ${b0})`);
  assert.ok(c[4] <= b0 * .05, `the ball is dry when the blocks take off (${c[4]} water cells of ${b0} still there)`);
  pass(`the water inside the ball goes with the rest: ${c[2]} cells torn out, ${c[4]} left of the ${b0} near the charge`);
  assert.ok(c[3] > 0 && c[5] > 0, `water flies with the rubble (${c[3]} to land, ${c[5]} in the air)`);
  pass(`water flies like the rubble: ${c[3]} cells are to land as water, ${c[5]} pieces of water in the air`);
  // 2. the water rules: the sea runs back, what was thrown comes down as water, nothing is left over air
  await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(4)');
  for (let k = 0; k < 120 && await ev('(run(1), G.Flood.busy() || G.Crash.list.some(q => q.cmd) || G.Boom.q.length)'); k++) await sleep(50);
  await ev('G.Crash.settle(); run(2)'); await until('(run(1), !G.Flood.busy())', 'the water stops');
  const w1 = await ev(`wet(${x}, ${z}, ${B})`), lw = await ev('LW'), cw = await ev('(() => { const c = G.Hist.list[G.Hist.at - 1]; return c.wet ? c.wet.length : 0 })()');
  const pit = await ev(`(() => { const w = G.Walk.w; let n = 0, hi = -1; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) for (let y = 1; y < 300; y++) if (water(w.get(${x} + dx, y, ${z} + dz))) { n++; if (y > hi) hi = y; } return [n, hi]; })()`);
  console.log(`when all is still: ${w1[0]} water cells in the box (${w0[0]} before), ${w1[2]} over air, ${lw} thrown cells came down as water, ${cw} cells of water moved by the command; at the charge the water stands up to ${pit[1]} (the sea: ${wl})`);
  if (process.env.DEBUG) console.log('pours above the sea:', JSON.stringify(await ev('OP'), null, 0));
  if (process.env.DEBUG) console.log(JSON.stringify(await ev(`(() => { const w = G.Walk.w, o = [], c = G.Hist.list[G.Hist.at - 1], R = c.rec, L = new Set(); for (let i = 0; i < R.length; i++) if (water(R.to(i))) L.add(R.x(i) + ',' + R.y(i) + ',' + R.z(i)); for (let dz = -${B}; dz <= ${B}; dz++) for (let dx = -${B}; dx <= ${B}; dx++) for (let y = ${wl} + 1; y < 300; y++) { const X = ${x} + dx, Z = ${z} + dz; if (water(w.get(X, y, Z))) o.push([dx, y, dz, w.get(X, y - 1, Z) ? (water(w.get(X, y - 1, Z)) ? 'on water' : 'on ' + w.pal[w.get(X, y - 1, Z)][0]) : 'on air', L.has(X + ',' + y + ',' + Z) ? 'landed here' : '']); } return [o.length, o.slice(0, 40), G.Flood.ps.length, G.Flood.dr.length, G.Flood.rq.length, G.Flood.hq.length]; })()`)));
  assert.ok(pit[0] > 0 && pit[1] <= wl, `the sea ran back into the crater, never above its level (${pit})`);
  pass(`the sea ran back into the crater up to ${pit[1]} (the sea is at ${wl})`);
  assert.equal(w1[2], w0[2], `no water is left over air (${w1[2]} cells, ${w0[2]} before)`);
  // thrown water is spray: it is water again only where the land holds it (Flood.holds), never a sheet on the beach or a cube on the sea
  const f1 = await ev(`film(${x}, ${z}, ${B}, ${wl})`);
  assert.equal(f1, f0, `no thrown water lies above the sea with an open side (${f1} cells, ${f0} before the blast)`);
  pass(`${lw} thrown cells came down as water, each where the land holds it: none is left over air, none with an open side`);
  // 3. undo and redo
  const s1 = await ev(`sum(${x}, ${z}, ${B})`);
  await ev(`(() => { const w = G.Walk.w; window.snap = () => { const m = new Map(); for (let Z = ${z - B}; Z <= ${z + B}; Z++) for (let X = ${x - B}; X <= ${x + B}; X++) for (let y = 1; y < 300; y++) { const id = w.get(X, y, Z); if (id) m.set(X + ',' + y + ',' + Z, id); } return m; };
    window.diff = (a, b) => { const o = [], P = id => id ? JSON.stringify(w.pal[id]) : 'air'; let n = 0; for (const [k, v] of a) if (b.get(k) !== v) { n++; if (o.length < 16) o.push(k + ' ' + P(v) + ' > ' + P(b.get(k))); } for (const [k, v] of b) if (!a.has(k)) { n++; if (o.length < 16) o.push(k + ' air > ' + P(v)); } return [n, o]; }; window.S1 = snap(); return 1; })()`);
  await ev('G.Build.undoLast(); 1'); await ev('run(1)');
  assert.deepEqual(await ev(`wet(${x}, ${z}, ${B})`), w0, 'undo takes the water back'); assert.equal(await ev(`sum(${x}, ${z}, ${B})`), s0, 'one undo gives the world back');
  pass('one undo gives the world back, the water included');
  await ev('G.Build.redo(); 1'); await ev('run(1)');
  { const d = await ev('diff(S1, snap())'); if (d[0]) console.log(`after the redo ${d[0]} cells differ:`, d[1]);
    if (d[0] && process.env.DEBUG) console.log(JSON.stringify(await ev(`(() => { const w = G.Walk.w, c = G.Hist.list[G.Hist.at - 1], R = c.rec, o = []; for (const s of ${JSON.stringify(d[1])}) { const [X, Y, Z] = s.split(' ')[0].split(',').map(Number), rows = []; for (let i = 0; i < R.length; i++) if (R.x(i) === X && R.y(i) === Y && R.z(i) === Z) rows.push([i, R.was(i), R.to(i)]); const we = []; if (c.wet) for (const e of c.wet.cs) if (e.cx === X >> 4 && e.cy === Y >> 4 && e.cz === Z >> 4) { const i = (Y & 15) << 8 | (Z & 15) << 4 | (X & 15); if (e.bits[i >> 5] & (1 << (i & 31))) we.push([e.a, e.b]); } o.push([X, Y, Z, 'rec', rows, 'wet', we, 'now', w.get(X, Y, Z), 'S1', S1.get(X + ',' + Y + ',' + Z)]); } return o; })()`))); }
  assert.equal(await ev(`sum(${x}, ${z}, ${B})`), s1, 'redo brings the crater and its water again');
  pass('redo brings the crater and its water again');
  // 4. a block that comes down into water takes its cell (Crash.land), whichever came there first. The builders put their blocks on
  //    every device by itself and the water runs at its own pace on each: left out where the sea had already come back, the block was
  //    there on one device and not on the other (tools/floodnet.test.mjs found 35 cells of sand apart at the foot of a crater)
  const det = await ev(`(() => { const w = G.Walk.w, C = G.Crash, px = ${x}, pz = ${z};
    for (let r = 2; r < 60; r++) for (let a = 0; a < 48; a++) { const X = px + Math.round(Math.cos(a / 48 * 6.283) * r), Z = pz + Math.round(Math.sin(a / 48 * 6.283) * r), t = ytop(X, Z); if (!water(t[1]) || !water(w.get(X, t[0] - 1, Z))) continue;
      let b = t[0]; while (b > 1 && water(w.get(X, b, Z))) b--; const id = w.get(X, b, Z), Y = t[0] - 1; if (!id) continue;   // the bed under that water: a solid block
      C.list.push({ x0: X, y0: Y + 8, z0: Z, x1: X, y1: Y, z1: Z, t: 0, T: .3, h: 1, id, cmd: { on: true, det: 1 }, s: 1 });
      run(1); return [w.get(X, Y, Z) === id, water(w.get(X, Y + 1, Z)), id, X, Y, Z]; }
    return null; })()`);
  assert.ok(det, 'water to drop a block into'); assert.ok(det[2] && !await ev(`water(${det[2]})`), 'a solid block to drop');
  assert.ok(det[0], `a block that came down into a cell of water took the cell (${det.slice(3)})`); assert.ok(det[1], 'and the water over it stayed');
  pass('a block that comes down into water takes its cell');
  assert.deepEqual(errs, [], 'no errors');
  console.log(`✅ ${ok} checks passed`);
} finally { await browser.close(); }
