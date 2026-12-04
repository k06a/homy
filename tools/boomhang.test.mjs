// After a blast nothing hangs in the air within twice its reach: node tools/boomhang.test.mjs
// Build 466: everything within the reach of a blast and twice as far out falls under gravity. Build 461 left ~17 000 cubes of a power-14 crater's rim touching the rock at an edge or a corner
// only (a hash per cell made the edge of the ball a sponge, the gravity kernel let edges and corners hold, earth was an anchor and the
// kernel looked only 40 cells round the ball), and rubble landed on roofs the collapse then took away. Checks, for charges of power 6
// and the largest one (BOOM.top) on the lawn and the largest one at a house wall:
// 1. no block (any material but water) within twice the reach that a chain of blocks sharing faces joined to the ground before the blast
//    is left without one after it (the ground: the floor of the world and the sides of the box; whatever hung on nothing before, a leaf a
//    tree touches at a corner, counts as it stood); things put into the world count as blocks;
// 2. one undo step gives back the world before the blast, cell for cell, within twice the reach;
// 3. the same blast on the same world gives the same command (every device agrees: only the blast goes over the network).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    window.wall = (x, z) => { const y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
    window.put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); return G.Boom.list.length - k; };
    // the box of half-size r round (x, y, z): 0 air, 3 water, 1 a block (or a thing) no chain of faces joins to the ground, 2 one joined to it;
    // fix: the box before, whose blocks that hung on nothing count as ground where they still are
    window.HANG = (x, y, z, r, fix) => {
      const x0 = x - r, z0 = z - r, y0 = Math.max(0, y - r), y1 = Math.min(383, y + r + 60), nx = 2 * r + 1, nz = 2 * r + 1, ny = y1 - y0 + 1;
      const S = new Uint8Array(nx * ny * nz), ids = new Uint16Array(nx * ny * nz), Q = new Int32Array(S.length); let qn = 0, i = 0;
      for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z < z0 + nz; Z++) for (let X = x0; X < x0 + nx; X++, i++) { const id = w.get(X, Y, Z); ids[i] = id; S[i] = id && w.transp[id] !== 2 || w.occAt(X, Y, Z) ? 1 : id ? 3 : 0; }
      for (i = 0; i < S.length; i++) if (S[i] === 1) { const X = i % nx, Z = Math.floor(i / nx) % nz, Y = Math.floor(i / (nx * nz)); if (!Y || !X || !Z || X === nx - 1 || Z === nz - 1 || fix && fix.S[i] === 1 && fix.ids[i] === ids[i]) { S[i] = 2; Q[qn++] = i; } }
      const F = [1, -1, nx, -nx, nx * nz, -nx * nz];
      for (let h = 0; h < qn; h++) { const i = Q[h], X = i % nx, Z = Math.floor(i / nx) % nz; for (let k = 0; k < 6; k++) { if (k === 0 && X === nx - 1 || k === 1 && !X || k === 2 && Z === nz - 1 || k === 3 && !Z) continue; const j = i + F[k]; if (j >= 0 && j < S.length && S[j] === 1) { S[j] = 2; Q[qn++] = j; } } }
      return { S, ids, x0, y0, z0, nx, nz };
    };
    window.sum = (x, y, z, r) => { let s = 0, n = 0; for (let Y = Math.max(0, y - r); Y <= Math.min(383, y + r + 60); Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) { const id = w.get(X, Y, Z); if (id) { n++; s = (s + id * ((X * 73856093) ^ (Y * 19349663) ^ (Z * 83492791))) | 0; } } return n + ':' + s; };
    // for the message of a failed undo: the steps of the history, and for the first cells that differ every row any command holds of them
    window.why = list => { const H = G.Hist, o = { at: H.at, steps: H.list.map((c, i) => c.e + (c.rec ? ' ' + c.rec.length : '') + (c === BC ? ' (the blast)' : '') + (c.on === false ? ' off' : '')), fix: G.Fix && [G.Fix.on, (G.Fix.jobs || G.Fix.list || []).length], rows: {} };
      for (const l of list.slice(0, 4)) { const [X, Y, Z] = l.split(' ')[0].split(',').map(Number), r = o.rows[l.split(' ')[0]] = [];
        H.list.forEach((c, ci) => { const R = c.rec; if (!R || !R.x) return; for (let i = 0; i < R.length; i++) if (R.x(i) === X && R.y(i) === Y && R.z(i) === Z) r.push('step ' + ci + ' row ' + i + ' of ' + R.length + ': ' + R.was(i) + '>' + R.to(i)); }); r.push('now ' + w.get(X, Y, Z) + ', in S0 ' + S0.get(X + ',' + Y + ',' + Z)); }
      return JSON.stringify(o, null, 1); };
    // the cells that differ between two pictures of the box (for the message of a failed undo)
    window.snap = (x, y, z, r) => { const m = new Map(); for (let Y = Math.max(0, y - r); Y <= Math.min(383, y + r + 60); Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) { const id = w.get(X, Y, Z); if (id) m.set(X + ',' + Y + ',' + Z, id); } return m; };
    window.diff = (a, b) => { const o = [], P = id => id ? JSON.stringify(w.pal[id]) : 'air'; let n = 0; for (const [k, v] of a) if (b.get(k) !== v) { n++; if (o.length < 12) o.push(k + ' ' + P(v) + ' > ' + P(b.get(k))); } for (const [k, v] of b) if (!a.has(k)) { n++; if (o.length < 12) o.push(k + ' air > ' + P(v)); } return [n, o]; };
    // feet and tyres trample trails into the grass (79_grass.js), and the first edit of a chunk lifts its trails: that part of the world
    // is not the blast's, so no trails are made here and the ones already trodden are forgotten (their cells stay as they are)
    G.Grass.on = 0; G.Grass.reset(w);
    G.Law.harm = () => false;   // the police (79_law.js) would take the player away from the blasts this test watches
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 40, y: 120, z: -40, vy: 0 }); return 1; })()`);
  // one blast: put, let it go off and everything come down; → [hanging blocks, examples, command fingerprint]
  const blast = async (x, y, z, n, R) => {
    await ev(`window.H0 = HANG(${x}, ${y}, ${z}, ${2 * R}); 1`);
    assert.equal(await ev(`put(${x}, ${y}, ${z}, ${n})`), 1, 'a charge is set');
    await ev('run(10.4)'); for (let k = 0; k < 240 && await ev('G.Boom.jobs.length'); k++) await ev('run(.25)');   // (the job of the blast takes BOOM.ms of real time a frame: a busy machine needs more frames)
    await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('run(6)');
    for (let k = 0; k < 60 && await ev('(run(.5), (G.Crash.wait ? G.Crash.wait.size : 0) + G.Crash.jobs.size + G.Boom.aft.length)'); k++) await sleep(300);
    await ev('G.Crash.settle(); 1');
    return ev(`(() => { const w = G.Walk.w, a = H0, b = HANG(${x}, ${y}, ${z}, ${2 * R}, a), ex = [], M = {}; let n = 0;
      for (let i = 0; i < b.S.length; i++) if (b.S[i] === 1 && a.S[i] === 2) { n++; const X = i % b.nx + b.x0, Z = Math.floor(i / b.nx) % b.nz + b.z0, Y = Math.floor(i / (b.nx * b.nz)) + b.y0, id = b.ids[i], m = id ? w.pal[id][0] : 'thing'; M[m] = (M[m] || 0) + 1; if (ex.length < 6) ex.push([X, Y, Z, m]); }
      const c = G.Hist.list.slice(0, G.Hist.at).reverse().find(c => c.e === '🧨'); if (!c) throw new Error('the blast is not a step of the history: ' + JSON.stringify({ at: G.Hist.at, cells: G.Hist.cells, steps: G.Hist.list.map(c => c.e + ' ' + c.cells), jobs: G.Boom.jobs.length, charges: G.Boom.list.length }));
      const R = c.rec; window.BC = c; window.RA0 = window.RA1; window.RA1 = []; for (let i = 0; i < R.length; i++) RA1.push(R.x(i) + ',' + R.y(i) + ',' + R.z(i) + ' ' + R.was(i) + '>' + R.to(i)); window.RW0 = window.RW1; window.RW1 = new Set(); for (let i = 0; i < R.length; i++) RW1.add(R.x(i) + ',' + R.y(i) + ',' + R.z(i) + ' ' + R.was(i) + '>' + R.to(i)); let h = R.length; for (let i = 0; i < R.length; i++) h = (Math.imul(h, 31) + (R.x(i) * 73856093 ^ R.y(i) * 19349663 ^ R.z(i) * 83492791 ^ R.was(i) << 8 ^ R.to(i))) | 0;
      return [n, M, ex, c.e, R.length, h]; })()`);
  };
  // TRACE=<row>,<row>: who wrote these rows of a large command (for a command that differs between two blasts)
  if (process.env.TRACE) await ev(`(() => { const T = new Set(${JSON.stringify(process.env.TRACE.split(',').map(Number))}), P = G.Recs.prototype, push = P.push; window.BM = []; P.push = function (x, y, z, a, b) { const i = push.call(this, x, y, z, a, b); if (T.has(i) && this.n > 1000) BM.push(i + ': ' + [x, y, z, a, b] + ' ' + new Error().stack.split('\\n').slice(2, 9).map(l => l.trim().replace(/^at /, '').replace(/ \\(.*/, '')).join(' < ')); return i; }; return 1; })()`);
  const WZ = await ev('wall(78, 23)');
  const TOP = await ev('G.BOOM.top');   // the largest charge (50 cells across since 2026-12-03; the cases were powers 10, 6, 10 and 14 before)
  for (const [x, z, n, first] of (process.env.ONLY ? [[8, 8, TOP, 1]] : [[8, 8, TOP, 1], [8, 8, 6], [78, WZ - 1, TOP], [8, 8, TOP]].filter((c, i) => !process.env.CASE || process.env.CASE.includes(i)))) {
    const y = await ev(`gy(${x}, ${z})`), R = await ev(`G.BOOM.R(${n})`), before = await ev(`sum(${x}, ${y}, ${z}, ${2 * R})`), t0 = Date.now();
    // (the same world: the street lives on between the two blasts, the inhabitants run from the first one and stand elsewhere at the
    // second, other cars are parked at the kerb; a piece never lands inside a body, 71_occ.js, and the bits of a wrecked car are thrown
    // with the rest. So for the blast that is repeated there are no cars at the moment it goes off and nobody stands in the way)
    const twice = !!first; if (twice) await ev('window.OB = G.Occ.body; G.Occ.body = () => null; window.BG = G.Boom.blastsG; window.TC = []; G.Boom.blastsG = function* (D) { TC.push(...G.Town.cars.splice(0)); yield* BG.call(this, D); }; 1');
    await ev(`window.S0 = snap(${x}, ${y}, ${z}, ${2 * R}); 1`);
    const [k, M, ex, , len, h] = await blast(x, y, z, n, R);
    console.log(`power ${n} (reach ${R}) at ${x},${y},${z}: ${len} changes in the command, ${k} blocks left hanging ${JSON.stringify(M)} ${JSON.stringify(ex)} (${Date.now() - t0} ms)`);
        if (!process.env.ONLY) assert.equal(k, 0, `power ${n}: nothing hangs within twice the reach`);
    pass(`power ${n} at ${x},${z}: nothing hangs within ${2 * R} cells`);
    await ev('while (G.Hist.at > G.Hist.list.indexOf(BC)) G.Build.undoLast(); 1');   // (a driver may have rammed the rim of the crater since: that goes first)
    { const d = await ev(`diff(S0, snap(${x}, ${y}, ${z}, ${2 * R}))`); if (d[0]) console.log(`after the undo ${d[0]} cells differ:`, d[1], await ev(`why(${JSON.stringify(d[1])})`)); }
    assert.equal(await ev(`sum(${x}, ${y}, ${z}, ${2 * R})`), before, `power ${n}: one undo gives the world back`);
    pass(`power ${n}: one undo gives back the world within twice the reach`);
    if (twice) {   // again on the same world (the first blast of the test: nothing else has broken anything yet): the same command
      await ev('run(1)'); const [, , , , len2, h2] = await blast(x, y, z, n, R);
      if (h2 !== h) console.log('first difference', JSON.stringify(await ev(`(() => { let i = 0; while (i < RA0.length && RA0[i] === RA1[i]) i++; let e = RA0.length; while (e > i && RA0[e - 1] === RA1[e - 1]) e--; const pal = k => { const id = +k.split('>')[1]; return (G.Walk.w.pal[id] || [])[0]; }; return { at: i, end: e, of: [RA0.length, RA1.length], firstLanding: RA0.findIndex(r => / 0>/.test(r)), a: RA0.slice(i - 1, i + 4), b: RA1.slice(i - 1, i + 4), aIsAtB: RA1.indexOf(RA0[i]), bIsAtA: RA0.indexOf(RA1[i]), what: [pal(RA0[i]), pal(RA1[i])], marks: window.BM || null }; })()`)));
      if (h2 !== h) console.log('differs:', await ev(`(() => { const o = []; for (const k of RW0) if (!RW1.has(k)) o.push('-' + k); for (const k of RW1) if (!RW0.has(k)) o.push('+' + k); return [RW0.size, RW1.size, o.length].concat(o.sort().filter((k, i) => i % Math.ceil(o.length / 60) === 0)).map(k => typeof k === "number" ? k : k + ' ' + JSON.stringify(G.Walk.w.pal[+k.split(/[ >]/)[1]] || 0) + JSON.stringify(G.Walk.w.pal[+k.split('>')[1]] || 0)); })()`));
      assert.deepEqual([len2, h2], [len, h], 'the same blast, the same command'); pass(`power ${n}: the same blast twice gives the same ${len} changes`);
      await ev('G.Occ.body = OB; G.Boom.blastsG = BG; G.Town.cars.push(...TC); 1');
      await ev('while (G.Hist.at > G.Hist.list.indexOf(BC)) G.Build.undoLast(); 1');
    }
    await ev('run(1)');
  }
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }
