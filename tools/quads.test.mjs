// The faces of near bricks live on the card, not in memory beside it (Land.buildGroup, QMesh.join): node tools/quads.test.mjs
// 1. once the land has settled no brick keeps its records in memory, and the card holds for every brick exactly the records
//    its mesher makes;
// 2. an edit meshes one brick: its group is put together on the card from the old records of the others and the fresh ones
//    (a join; the other bricks are not meshed again), and every brick of the group still reads from the card as its mesher makes it;
// 3. the same when the edit is taken back; the card's count of bytes stays 16 a face (nothing leaks).
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: [], biome: 'meadow', town: 1, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  await undrawn(page); page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${+(process.env.SEED || 20261129)}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await until('G.Walk.w.groups.size > 120 && !G.Walk.w.dirty.size && !G.Walk.w.gdirty.size', 'the land around the player meshed');
  await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, Q = G.dbg.QMesh.prototype, j = Q.join, m = w.meshChunk;
    window.cnt = { join: 0, mesh: [] }; Q.join = function (...a) { cnt.join++; return j.apply(this, a); }; w.meshChunk = function (c, cy, ...a) { cnt.mesh.push([c.cx >> 1, c.cz >> 1, cy]); return m.call(this, c, cy, ...a); };
    G.MeshW.on = false;   // the bricks are meshed here, in the frames this test runs
    window.run = n => { for (let i = 0; i < n; i++) { W.update(1 / 60); w.update(p.x, p.y, p.z, 4, 0, 1); } return 1; };
    window.eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    window.hash = a => { let s = 0; for (let i = 0; i < a.length; i++) s = (s * 31 + a[i]) | 0; return s; };
    // the bricks of the given columns: how many differ on the card from what the mesher makes (the fresh records are taken before the group is built again)
    window.check = cols => { let n = 0, bad = 0; for (const c of cols) { if (!c.mesh || !c.ready) continue; for (let cy = 0; cy < 24; cy++) { const A = w.quads(c, cy); m.call(w, c, cy); const B = c.mesh[cy]; n++; if (!!A !== !!B || A && (!eq(A.vo, B.vo) || !eq(A.vt, B.vt))) bad++; } } return [n, bad]; };
    window.group = (x, z) => { const gx = x >> 5, gz = z >> 5, r = []; for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) { const c = w.cols.get(G.ckey(gx * 2 + i, gz * 2 + k)); if (c) r.push(c); } return r; };
    window.gq = (x, z) => { const g = w.groups.get(G.ckey(x >> 5, z >> 5)); return g ? g.mesh.nq + g.mesh.nt : 0; };
    window.card = () => { let b = 0, q = 0, mem = 0, recs = 0; for (const g of w.groups.values()) { b += g.mesh.bytes; q += g.mesh.nq + g.mesh.nt; } for (const c of w.cols.values()) if (c.mesh) for (const r of c.mesh) if (r) { recs++; if (r.vo) mem += r.vo.length + r.vt.length; } return { b, q, mem, recs, groups: w.groups.size }; };
    window.requestAnimationFrame = () => 0; return 1; })()`);
  // a world still coming meshes bricks of its own: count from the moment nothing has been meshed for 3 s
  await until('run(2) && (window.calm = !G.Walk.w.dirty.size && !G.Walk.w.gdirty.size && !cnt.mesh.length ? (window.calm | 0) + 1 : 0, cnt.mesh = [], calm > 6)', 'the land at rest');
  // 1. nothing in memory, the card holds what the mesher makes
  const c0 = await ev('card()'); console.log('settled', JSON.stringify(c0));
  assert(c0.recs > 300 && c0.groups > 50, 'enough bricks with faces'); assert.equal(c0.mem, 0, 'no brick keeps its records in memory once its group is built'); assert.equal(c0.b, c0.q * 16, 'the card holds 16 bytes a face');
  const all = await ev('(() => { const p = G.Walk.p, r = check([...G.Walk.w.cols.values()].filter(c => Math.abs(c.cx * 16 + 8 - p.x) < 72 && Math.abs(c.cz * 16 + 8 - p.z) < 72)); run(3); return r; })()');
  console.log('bricks read from the card', all[0], 'different from the mesher', all[1]); assert(all[0] > 500, 'enough bricks compared'); assert.equal(all[1], 0, 'the card holds what the mesher makes');
  await until('run(2) && !G.Walk.w.dirty.size && !G.Walk.w.gdirty.size', 'built again');
  // 2. an edit: one brick meshed, the group joined on the card
  const ed = await ev(`(() => { const w = G.Walk.w, p = G.Walk.p; let x = Math.floor(p.x) + 21, z = Math.floor(p.z) + 21; x = (x >> 5 << 5) + 8; z = (z >> 5 << 5) + 8;   // well inside a group and inside a brick: no neighbour is touched
    let y = 380; while (y > 0 && !w.get(x, y, z)) y--; y = (y >> 4 << 4) + 24; window.E = [x, y, z];
    window.q0 = gq(x, z);
    cnt.join = 0; cnt.mesh = []; w.set(x, y, z, w.B.stone); run(12); const a = { q0, q1: gq(x, z), join: cnt.join, mesh: cnt.mesh.filter(q => q[0] === x >> 5 && q[1] === z >> 5).length, card: card(), id: w.get(x, y, z) }; a.chk = check(group(x, z)); run(12); return a; })()`);
  console.log('after an edit', JSON.stringify(ed));
  assert(ed.id > 0, 'the block is there'); assert(ed.mesh >= 1 && ed.mesh <= 4, 'only the bricks the edit touches are meshed (its own and those its shade falls on: ' + ed.mesh + '), not the group'); assert(ed.join >= 1, 'its group put together on the card'); assert.equal(ed.card.mem, 0, 'and nothing kept in memory after');
  assert(ed.q1 >= ed.q0 + 6 && ed.card.b === ed.card.q * 16, 'the faces of the new block are on the card'); assert(ed.chk[0] >= 24 && ed.chk[1] === 0, 'every brick of the joined group reads from the card as the mesher makes it');
  // 3. taken back
  const un = await ev(`(() => { const w = G.Walk.w; cnt.join = 0; w.set(E[0], E[1], E[2], 0); run(90); const c = card(); return { join: cnt.join, id: w.get(E[0], E[1], E[2]), card: c, chk: check(group(E[0], E[2])) }; })()`);
  console.log('taken back', JSON.stringify(un)); assert(un.id === 0 && un.join >= 1, 'the block is gone and its group joined again'); assert.equal(un.chk[1], 0, 'the card holds what the mesher makes');
  assert.equal(un.card.mem, 0, 'nothing in memory'); assert.equal(un.card.b, un.card.q * 16, 'the card counts 16 bytes a face still (nothing leaks)');
  assert.deepEqual(errs, [], 'no errors');
  console.log('quads: ok');
} finally { await browser.close(); }
