// What was edited is seen edited from afar, at every far level and after every kind of edit: node tools/faredit.test.mjs
// Anton (2026-12-02, a phone budget) saw the old garden and its trees drawn over a power-14 crater from some 200 cells away. Far tiles
// come from the seed; where columns were edited the real blocks are laid over the generated heights (Land.modLay). Two things were wrong:
// the generated trees, houses and other boxes of the place were still drawn over the edited ground, and a tile that was on its way from
// a worker (or kept from an earlier visit) when the edit came was taken as it was, the edit never in it.
// As a phone (its user agent, no deviceMemory), a town garden with a house and trees:
// 1. after a blast, in every edited column the far tile of every level draws nothing above the real blocks there (faces and the field
//    of the ray-traced horizon alike);
// 2. the same after other kinds of edit: a tree taken away cell by cell, a tower built (which has to be seen from afar);
// 3. a tile of generated land only that arrives for a place with edits (a worker's answer, a kept tile) is not taken: the tile shown is
//    the one built from the real blocks; a tile of the plan that has turned local since the plan was made is built here;
// 4. from 200 cells away every far tile that holds an edited column is the tile the real blocks give now, or its rebuild has waited
//    no longer than the rule allows (MODQ.max and the queue of one rebuild a frame);
// 5. a place that keeps changing (an edit every 200 ms, as rubble still landing, water running or crews at work make them) is
//    built again from afar while it changes: the rebuild of a far tile does not wait for the world to go quiet.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const POW = +(process.env.POW || 9);   // the largest charge (50 cells across)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  await undrawn(page); page.on('pageerror', e => errs.push(e.message));
  await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1');
  await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined }));
  await page.setViewport({ width: 440, height: 796, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  assert.ok(await ev('G.Mem.budget') <= 300, 'the page is a phone');
  await ev(`(() => {
    const W = G.Walk, w = W.w, LODT = 32, LODN = w.lods.length, ck = G.ckey;
    G.Law.harm = () => false; G.Grass.on = 0; G.Grass.reset(w);
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    // the real blocks of a column, packed away or not (read, never thawed), and its top solid cell at (x, z); -1: not in memory
    const CH = new Map(), TOP = new Map(); window.fresh = () => { CH.clear(); TOP.clear(); return 1; };
    const chOf = (cx, cz) => { const k = ck(cx, cz); let ch = CH.get(k); if (ch === undefined) { const c = w.cols.get(k); ch = !c ? null : c.z ? Array.from(c.z, v => v >= 0 ? v : G.Cold.peek(-v)) : c.ch; CH.set(k, ch); } return ch; };
    window.rtop = (x, z) => { const k = x * 65536 + z; let t = TOP.get(k); if (t !== undefined) return t; const ch = chOf(x >> 4, z >> 4); if (!ch) t = 1e9; else { t = 0; for (let y = 383; y > 0; y--) { const a = ch[y >> 4], id = typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; if (id) { t = y; break; } } } TOP.set(k, t); return t; };
    window.tileOf = (k, x, z) => { const size = LODT * (2 << k); return [Math.floor(x / size), Math.floor(z / size)]; };
    const data = (k, tx, tz, fld) => { const st = 2 << k; return w.lodData(tx, tz, LODT * st, st, Math.max(1, st >> 1), fld); };
    window.data = data;
    // the faces (ground, trees, boxes; not the water) of a far tile as [x0, x1, y0, y1, z0, z1] in cells of the world
    window.faces = d => { const i16 = new Int16Array(d.buf), u8 = new Uint8Array(d.buf), o = []; for (let q = 0; q < d.nq; q++) { const s = q * 8, x = i16[s] + d.x0, y = i16[s + 1], z = i16[s + 2] + d.z0, a = i16[s + 3], b = i16[s + 4], dir = u8[s * 2 + 13];
      o.push(dir === 2 || dir === 3 ? [x, x + b, y, y + 1, z, z + a] : dir < 2 ? [x, x + 1, y, y + a, z, z + b] : [x, x + a, y, y + b, z, z + 1]); } return o; };
    // the highest real block in [x0, x1) × [z0, z1); of a big place, at the points a far level samples (the middles of its cubes) and on a grid of 4 cells
    const rmax = (x0, x1, z0, z1, st) => { let m = -1; const h = st >> 1; if ((x1 - x0) * (z1 - z0) <= 16384) { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const t = rtop(x, z); if (t > m) m = t; } return m; }   // a small place: every column of it (a crown cube of a far level stands where a share of its cells is real, not only its middle)
      for (let z = z0; z < z1; z++) { const lz = ((z - h) % st + st) % st === 0, gz = (z & 3) === 0 || z === z0 || z === z1 - 1; if (!lz && !gz) continue; for (let x = x0; x < x1; x++) { if (!(lz && ((x - h) % st + st) % st === 0) && !(gz && ((x & 3) === 0 || x === x0 || x === x1 - 1))) continue; const t = rtop(x, z); if (t > m) m = t; } } return m; };
    // what a far tile draws over the edited columns it holds and the real blocks do not have: faces wholly above the highest real
    // block of the column part they stand over (a cube of the level around it counted in), [count, a few of them]
    window.ghosts = (k, tx, tz) => { const C = w.modC, st = 2 << k, size = LODT * st, X0 = tx * size, Z0 = tz * size, tol = 3 + Math.max(1, st >> 1), ed = []; if (!C) return [0, [], 0];
      for (const key of C) { const c = w.cols.get(key); if (!c || !c.mod) continue; const x = c.cx * 16, z = c.cz * 16; if (x + 16 > X0 && x < X0 + size && z + 16 > Z0 && z < Z0 + size) ed.push([x, z]); }
      if (!ed.length) return [0, [], 0]; let n = 0; const o = [];
      for (const f of faces(data(k, tx, tz, 0))) for (const [cx, cz] of ed) {
        const x0 = Math.max(f[0], cx), x1 = Math.min(f[1], cx + 16), z0 = Math.max(f[4], cz), z1 = Math.min(f[5], cz + 16); if (x0 >= x1 || z0 >= z1) continue;
        const m = rmax(x0 - st, x1 + st, z0 - st, z1 + st, st); if (f[2] > m + tol) { n++; if (o.length < 6) o.push(f.join(',') + ' over a real top of ' + m); }
      }
      // the field of the ray-traced horizon: the top of every cube column of the tile
      const fld = w.rayK(k); if (fld) { const d = data(k, tx, tz, fld), F = new Uint32Array(d.buf), nn = size / st; for (let q = 0; q < nn * nn; q++) { const x = X0 + (q % nn) * st, z = Z0 + Math.floor(q / nn) * st; if (!C.has(ck((x + (st >> 1)) >> 4, (z + (st >> 1)) >> 4))) continue; const t = F[q] & 511, m = rmax(x - st, x + 2 * st, z - st, z + 2 * st, st); if (t < 511 && t > m + 1 + tol) { n++; if (o.length < 6) o.push('ray field ' + x + ',' + z + ' top ' + t + ' over a real top of ' + m); } } }
      return [n, o, ed.length]; };
    window.allGhosts = (x, z) => { fresh(); const o = []; let n = 0; for (let k = 0; k < LODN; k++) { const [tx, tz] = tileOf(k, x, z), g = ghosts(k, tx, tz); n += g[0]; o.push(g[0]); if (g[0]) o.push(g[1]); } return [n, o]; };
    // the tile a worker would give for the place: generated land only
    window.stale = (k, tx, tz) => { const C = w.modC, T = w.modT; w.modC = null; w.modT = null; try { return data(k, tx, tz, w.rayK(k)); } finally { w.modC = C; w.modT = T; } };
    window.sig = d => d.f ? 'ray' : d.no + '/' + d.nt;
    // for a failure: the real blocks in and around a face (materials by count), and how the columns under it are kept
    window.real = f => { const [x0, x1, y0, y1, z0, z1] = f.split(' ')[0].split(',').map(Number), o = {}, cols = new Set(); for (let z = z0 - 4; z < z1 + 4; z++) for (let x = x0 - 4; x < x1 + 4; x++) { cols.add((x >> 4) + ',' + (z >> 4)); for (let y = y0 - 4; y < y1 + 4; y++) { const id = w.get(x, y, z); if (id) { const k = (x >= x0 && x < x1 && z >= z0 && z < z1 && y >= y0 && y < y1 ? 'in ' : 'by ') + w.pm[id]; o[k] = (o[k] || 0) + 1; } } }
      return [o, [...cols].map(k => { const [cx, cz] = k.split(',').map(Number), c = w.cols.get(ck(cx, cz)); return k + (c ? ' mod ' + (c.mod | 0) + (c.z ? ' packed' : '') + (w.modC.has(ck(cx, cz)) ? ' in modC' : '') : ' none'); })]; };
    window.LODN = LODN; return 1; })()`);

  // 1. a blast in the garden, by the house and its trees
  const at = await ev('(() => { const x = 8, z = 8; return [x, gy(x, z), z]; })()'), R = await ev(`G.BOOM.R(${POW})`);
  assert.deepEqual((await ev(`allGhosts(${at[0]}, ${at[2]})`))[0], 0, 'nothing edited yet: nothing to see');
  const h0 = await ev('G.Hist.at');
  await ev(`(() => { const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(${POW}); G.Boom.last = 0; G.Build.tap({ x: ${at[0]}, y: ${at[1] - 1}, z: ${at[2]}, nx: 0, ny: 1, nz: 0, id: w.get(${at[0]}, ${at[1] - 1}, ${at[2]}) }); W.setMode('walk'); return G.Boom.list.length })()`);
  await ev('run(10.2)'); for (let k = 0; k < 600 && ((await ev('G.Hist.at')) === h0 || await ev('G.Boom.jobs.length')); k++) await ev('run(.25)');
  await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(3); G.Crash.settle(); run(1)');
  const dug = await ev(`(() => { fresh(); return [rtop(${at[0]}, ${at[2]}), G.Walk.w.modC ? G.Walk.w.modC.size : 0]; })()`);
  console.log(`a charge of power ${POW} (reach ${R}) at ${at}: the crater floor is at ${dug[0]}, ${dug[1]} columns edited`);
  assert.ok(dug[0] < at[1] - 4 && dug[1] > 8, 'a crater');
  const g1 = await ev(`allGhosts(${at[0]}, ${at[2]})`);
  assert.equal(g1[0], 0, `after a blast no far level draws anything above the real blocks of an edited column: ${JSON.stringify(g1[1])}`);
  pass(`a crater of power ${POW}: none of the ${await ev('LODN')} far levels draws a tree, a house or a box over the edited columns`);

  // 2. other kinds of edit, away from the crater: a tree taken away cell by cell, a tower built
  const tree = await ev(`(() => { const w = G.Walk.w, T = w.T; fresh();
    for (let r = ${3 * R + 24}; r < 400; r += 8) for (let a = 0; a < 32; a++) { const x = ${at[0]} + Math.round(Math.cos(a / 32 * 6.283) * r), z = ${at[2]} + Math.round(Math.sin(a / 32 * 6.283) * r);
      if (!w.cols.get(G.ckey(x >> 4, z >> 4)) || w.modC.has(G.ckey(x >> 4, z >> 4))) continue; const g = Math.floor(T.at(x, z)), t = rtop(x, z); if (t - g < 14 || w.pm[w.get(x, t, z)] !== G.MAT.leaves) continue;
      // every cell of wood and leaves within 12 cells of it, above the ground
      const cells = []; for (let Z = z - 12; Z <= z + 12; Z++) for (let X = x - 12; X <= x + 12; X++) for (let y = g; y <= t + 12; y++) { const id = w.get(X, y, Z), m = id && w.pm[id]; if (m === G.MAT.leaves || m === G.MAT.wood) cells.push(X, y, Z, id); }
      w.clear(new Int32Array(cells)); fresh(); return [x, z, cells.length / 4, t - g]; }
    return null; })()`);
  assert.ok(tree, 'a tree to take away');
  const g2 = await ev(`allGhosts(${tree[0]}, ${tree[1]})`);
  if (g2[0]) console.log('the tree at', tree, 'ghosts', JSON.stringify(g2[1]), JSON.stringify(await ev(`(${JSON.stringify(g2[1])}).filter(Array.isArray).flat().slice(0, 4).map(real)`)));
  assert.equal(g2[0], 0, `a tree taken away is gone from every far level: ${JSON.stringify(g2[1])}`);
  pass(`a tree ${tree[3]} cells high taken away cell by cell (${tree[2]} cells): gone from every far level`);
  const tower = await ev(`(() => { const w = G.Walk.w, x = ${tree[0]}, z = ${tree[1]}, y0 = gy(x, z), id = w.get(x, y0 - 1, z); for (let y = y0; y < y0 + 40; y++) for (let dz = 0; dz < 8; dz++) for (let dx = 0; dx < 8; dx++) w.set(x + dx, y, z + dz, id); fresh();   // (8 cells wide: a sample point of each of the three nearest levels falls in it)
    const o = []; for (let k = 0; k < 3; k++) { const [tx, tz] = tileOf(k, x, z); let m = -1; for (const f of faces(data(k, tx, tz, 0))) if (f[0] < x + 8 && f[1] > x && f[4] < z + 8 && f[5] > z && f[3] - 1 > m) m = f[3] - 1; o.push(m); } return [y0 + 39, o]; })()`);
  for (const m of tower[1]) assert.ok(m >= tower[0] - 4, `a tower built is seen from afar (its top ${tower[0]}, the far levels show ${tower[1]})`);
  assert.equal((await ev(`allGhosts(${tree[0]}, ${tree[1]})`))[0], 0);
  pass(`a tower built to ${tower[0]} stands in the nearest far levels at ${tower[1]}`);

  // 3. a tile of generated land only never replaces the picture of a place with edits
  // (the far tiles over the crater themselves are waited for, with the frames of the land given here: a page without a window draws a
  // few frames only, and beside other tests on a busy machine there was no tile yet at this point and nothing to test with)
  for (let i = 0; i < 240; i++) {
    if (await ev(`(() => { const w = G.Walk.w, p = G.Walk.p; w.update(p.x, p.y, p.z, 100, w.fx, w.fz); w.lodFeed(); for (let i = 0; i < 4; i++) w.lodPump(8, performance.now());
      for (let k = 0; k < LODN; k++) { const [tx, tz] = tileOf(k, ${at[0]}, ${at[2]}); if (!w.rayK(k) && w.lods[k].has(G.ckey(tx, tz))) return true; } return false; })()`)) break;
    await sleep(250);
  }
  const late = await ev(`(() => { const w = G.Walk.w, o = [];
    for (let k = 0; k < LODN; k++) { const [tx, tz] = tileOf(k, ${at[0]}, ${at[2]}), key = G.ckey(tx, tz), m = w.lods[k], old = m.get(key); if (!old || w.rayK(k)) continue;
      const s = stale(k, tx, tz), f = data(k, tx, tz, 0); if (sig(s) === sig(f)) continue;
      if (old.mesh) old.mesh.free(); m.delete(key); w.lready.push({ k, tx, tz, d: s, j: -1 });   // as a worker's answer that was on its way
      for (let i = 0; i < 40 && !m.has(key); i++) w.lodPump(8, performance.now());
      const got = m.get(key); o.push([k, got ? got.no + '/' + got.nt : 'none', sig(f), sig(s)]); }
    return o; })()`);
  assert.ok(late.length > 0, 'far tiles over the crater to test with');
  for (const [k, got, want, old] of late) assert.equal(got, want, `level ${k}: the tile shown is the one of the real blocks (${want}), not the generated one that arrived late (${old})`);
  pass(`a generated tile arriving late for an edited place is not taken (levels ${late.map(l => l[0]).join(', ')})`);
  const plan = await ev(`(() => { const w = G.Walk.w, o = [];
    for (let k = 0; k < LODN; k++) { const [tx, tz] = tileOf(k, ${at[0]}, ${at[2]}), key = G.ckey(tx, tz), m = w.lods[k], old = m.get(key); if (!old || w.rayK(k)) continue;
      const s = stale(k, tx, tz), f = data(k, tx, tz, 0); if (sig(s) === sig(f)) continue;
      if (old.mesh) old.mesh.free(); m.delete(key); w.ltodo.push([k, tx, tz]); o.push([k, tx, tz, sig(f), sig(s)]); }   // as a plan made before the edit
    return o; })()`);
  for (let i = 0; i < 120; i++) { await ev('(() => { const w = G.Walk.w; w.lodFeed(); for (let i = 0; i < 4; i++) w.lodPump(8, performance.now()); return 1; })()'); if (await ev(`${JSON.stringify(plan)}.every(p => G.Walk.w.lods[p[0]].has(G.ckey(p[1], p[2])))`)) break; await sleep(250); }
  for (const [k, tx, tz, want, old] of plan) { const got = await ev(`(() => { const t = G.Walk.w.lods[${k}].get(G.ckey(${tx}, ${tz})); return t ? t.no + '/' + t.nt : 'none'; })()`); assert.equal(got, want, `level ${k}: a tile of an old plan that holds edits now is built from the real blocks (${want}), not asked from a worker (${old})`); }
  pass(`a tile of a plan made before the edit is built here from the real blocks (levels ${plan.map(l => l[0]).join(', ')})`);

  // 4. from 200 cells away
  await ev(`(() => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: ${at[0]} + 200, y: ${at[1]} + 30, z: ${at[2]} + 40, vy: 0, yaw: -Math.PI / 2, pitch: -.15 }); return run(1); })()`);
  // (frames are few in a headless page: the frames of the far view are given here, 30 for half a second of the world, as a phone draws them)
  await ev(`window.frames = n => { const w = G.Walk.w; for (let i = 0; i < n; i++) w.modPump(); return 1; }`);
  for (let i = 0; i < 80; i++) { await ev('run(.5); frames(30)'); await sleep(250); if (await ev('(() => { const w = G.Walk.w; return !!w._idle && !w.lready.length && !(w.modQ && w.modQ.size); })()')) break; }
  await sleep(1800); await ev('run(2); frames(120)');
  const far = await ev(`(() => { const w = G.Walk.w, bad = [], Q = w.modQ, t = performance.now(); let n = 0, wait = 0; fresh();
    for (let k = 0; k < LODN; k++) for (const [key, t0] of w.lods[k]) { const st = 2 << k, size = 32 * st, tx = Math.round(t0.x0 / size), tz = Math.round(t0.z0 / size); if (t0.x0 == null || !w.modT || !w.modT[k].has(G.ckey(tx, tz))) continue; n++;
      const g = ghosts(k, tx, tz); if (g[0]) bad.push([k, tx, tz, 'ghosts', g[1]]);
      if (!w.rayK(k)) { const f = data(k, tx, tz, 0); if (t0.no + '/' + t0.nt === sig(f)) continue; const q = Q && Q.get(k + G.ckey(tx, tz) * 8);   // an older picture: only while its rebuild waits its turn, one a frame
        if (q && t - q[3] < G.MODQ.max + 500) wait++; else bad.push([k, tx, tz, 'shown ' + t0.no + '/' + t0.nt, 'the real blocks give ' + sig(f), q ? 'waiting for ' + Math.round(t - q[3]) + ' ms' : 'no rebuild waiting']); } }
    return [n, bad, Math.round(Math.hypot(G.Walk.p.x - ${at[0]}, G.Walk.p.z - ${at[2]})), wait]; })()`);
  assert.ok(far[0] > 0, 'far tiles over the edits are shown from there');
  assert.deepEqual(far[1], [], `from ${far[2]} cells away every far tile over an edit is the tile of the real blocks, or is waiting its turn within the rule`);
  pass(`from ${far[2]} cells away: ${far[0]} far tiles hold edited columns, each is the tile the real blocks give (${far[3]} of them waiting their turn, none longer than the rule allows), none draws the old garden`);

  // 5. a place that keeps changing: an edit every 200 ms for 9 s in the crater; its far tile of the nearest level is built again meanwhile
  const [k5, tx5, tz5] = [0, ...(await ev(`tileOf(0, ${at[0]}, ${at[2]})`))];
  await ev(`(() => { const w = G.Walk.w; window.T5 = w.lods[${k5}].get(G.ckey(${tx5}, ${tz5})); window.N5 = 0; window.Y5 = gy(${at[0]}, ${at[2]}); window.ID5 = w.get(${at[0]}, Y5 - 1, ${at[2]}); return 1; })()`);
  assert.ok(await ev('!!T5'), 'the far tile of the crater is shown');
  for (let i = 0; i < 45; i++) { await ev(`(() => { const w = G.Walk.w; if (${i} & 1) w.clear(new Int32Array([${at[0]}, Y5, ${at[2]}, ID5])); else w.set(${at[0]}, Y5, ${at[2]}, ID5); run(.1); frames(8); const t = w.lods[${k5}].get(G.ckey(${tx5}, ${tz5})); if (t && t !== T5) { T5 = t; N5++; } return 1; })()`); await sleep(200); }
  const n5 = await ev('N5'), q5 = await ev(`(() => { const w = G.Walk.w, Q = w.modQ, q = Q && Q.get(${k5} + G.ckey(${tx5}, ${tz5}) * 8), t = performance.now(); return JSON.stringify([Q ? Q.size : 0, q ? [Math.round(t - q[3]), Math.round(t - q[4])] : null, !!w.lods[${k5}].get(G.ckey(${tx5}, ${tz5})), w.modT[${k5}].has(G.ckey(${tx5}, ${tz5}))]); })()`);
  assert.ok(n5 >= 1, `a far tile over a place that changes every 200 ms for 9 s is built again meanwhile (${n5} times; rebuilds waiting, this one's first and last edit ago, shown, holds edits: ${q5})`);
  pass(`a place edited every 200 ms for 9 s: its far tile was built again ${n5} time(s) meanwhile, not only when the world went quiet`);
  assert.deepEqual(errs, [], 'no errors');
  console.log(`✅ ${ok} checks passed`);
} finally { await browser.close(); }
