// The saved view gives back every part of a mesh: node tools/viewsnap.test.mjs
// A world is left with the meshes of its view kept (Land.packViewSnap) and entered again with them on the card before anything is
// made (Land.applyViewSnap). A far tile of open country is two things: the records of its boxes (crowns, rocks, houses) and its ground
// as one sloped grid (GridMesh, QMesh.gm). The view listed the parts of a mesh by hand and the grid, which came later, was not in the
// list: a world entered again showed the crowns of the far land as cubes hanging in the sky with no ground under them, and it stayed
// so for as long as one stood there, for a tile that is held is not asked for again.
// RULE (docs/ARCHITECTURE.md, "What is kept of a mesh is all of it"): who keeps a mesh asks the mesh for it (QMesh.pack: all that
// upload takes), a tile is made of it by the one function that makes every far tile (Land.lodTile).
//  1. a mesh made of what pack() gave holds the same bytes in every part it can have (records, sloped faces, grid);
//  2. a view kept, copied as the store copies it, and put back: every group and every far tile is what it was, part by part, the
//     tiles of open country among them;
//  3. the world left and entered again on a new page: no far tile of the view has lost a part.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { NODRAW } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['lake'], biome: 'forest', town: 1, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
// what the card holds of a mesh, part by part, as text; what the land holds of its view
const LIB = `window.hash = a => { let h = 2166136261; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return (h >>> 0).toString(36) + ':' + a.length; };
  window.parts = m => [m.nq, m.nt, m.ns, hash(m.read(0, m.bytes)), m.sm ? hash(m.sm.read(0, m.ns * 64)) : '-', m.gm ? hash(m.gm.read(0, m.gm.bytes)) : '-'].join(' ');
  window.viewOf = w => { const o = {}, box = g => [g.no, g.nt, g.x0, g.z0, g.x1, g.z1, g.y0, g.y1, Array.from(g.M)].join(' ');
    for (const [k, g] of w.groups) if (g && (g.no || g.nt)) o['group ' + k] = parts(g.mesh) + ' | ' + box(g);
    w.lods.forEach((m, k) => { for (const [key, l] of m) if (!l.f && (l.no || l.nt)) o['tile ' + k + ' ' + key] = parts(l.mesh) + ' | ' + box(l); }); return o; };
  window.grids = w => { let n = 0; for (const m of w.lods) for (const l of m.values()) if (l.mesh.gm) n++; return n; }; 1`;
const diff = (a, b) => Object.keys(a).filter(k => a[k] !== b[k]).map(k => `${k}\n      was ${a[k]}\n      is  ${b[k]}`);
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [], ev = js => page.evaluate(js);
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 500, deviceScaleFactor: 1 });
  const until = async (js, what) => { for (let i = 0; i < 480; i++) { if (await ev(js).catch(() => false)) return; await sleep(250); } throw new Error('timed out: ' + what); };
  const open = async () => { await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html'))); await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library'); await ev(LIB); };
  await open();
  // 1. a mesh by itself
  const one = await ev(`(() => { const rnd = (n, s) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = (s = s * 1103515245 + 12345 >>> 0) >>> 16; return a; }, out = [];
    for (const [nq, nt, ns, gr] of [[30, 10, 3, 1], [30, 0, 0, 1], [0, 0, 0, 1], [0, 5, 2, 0], [12, 0, 0, 0]]) {
      const a = new G.dbg.QMesh(), b = new G.dbg.QMesh(); a.upload({ buf: rnd((nq + nt) * 16, 1), nq, nt, ns, sbuf: ns ? rnd(ns * 64, 2) : null, gbuf: gr ? rnd(33 * 33 * 16, 3) : null });
      const was = parts(a); if (a.pack) b.upload(a.pack()); out.push([was, parts(b)]); a.free(); b.free(); } return out; })()`);
  for (const [a, b] of one) assert.equal(b, a, 'a mesh made of what was kept of another is the same in every part');
  console.log(`ok 1 a mesh kept and made again is the same in every part (${one.length} kinds)`);
  // 2. the view of a world
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261225); 1`); await sleep(1500);
  await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await ev(NODRAW);
  await until('grids(G.Walk.w) >= 40 && G.Walk.w.groups.size >= 8 && !G.Walk.w.gdirty.size', 'far tiles of open country');
  const v = await ev(`(() => { const w = G.Walk.w, a = viewOf(w), n = grids(w), s = structuredClone(w.packViewSnap());
    for (const g of w.groups.values()) g.mesh.free(); w.groups.clear(); for (const m of w.lods) for (const [k, l] of m) if (!l.f) { l.mesh.free(); m.delete(k); }
    const ok = w.applyViewSnap(s, w.px, w.py, w.pz); return { ok, n, a, b: viewOf(w), n2: grids(w) }; })()`);
  assert.ok(v.ok, 'the view is taken back'); const d = diff(v.a, v.b);
  assert.equal(d.length, 0, `${d.length} of ${Object.keys(v.a).length} meshes of the view came back without a part (grids of open country: ${v.n} kept, ${v.n2} back), first:\n    ${d[0]}`);
  console.log(`ok 2 a view kept and put back: ${Object.keys(v.a).length} meshes the same in every part, ${v.n} of them open country`);
  // 3. left and entered again: what stands there first is the view that was left
  const left = await ev(`(async () => { const w = G.Walk.w, D = G.Save.saveSnap; let snap = 0; G.Save.saveSnap = function (id, w) { snap = viewOf(w); return D.call(this, id, w); }; G.Save.now(); return snap; })()`);
  await sleep(2500);
  await open(); await until('!!G.Walk.w && !!G.Walk.hud', 'the world again');
  const G0 = Object.keys(left).filter(k => k.startsWith('tile') && !left[k].split(' | ')[0].endsWith(' -')).length; assert.ok(G0 >= 40, `open country in the view that was left (${G0} grids)`);
  const again = await ev('viewOf(G.Walk.w)'), T = Object.keys(left).filter(k => k.startsWith('tile') && again[k]);
  assert.ok(T.length >= 40, `the view that was left stands again (${T.length} tiles)`);
  // (a tile near the home may be made anew by now, whole: only a part that is gone is a hole)
  const gone = T.filter(k => left[k].split(' | ')[0].split(' ').some((p, i) => p !== '-' && again[k].split(' | ')[0].split(' ')[i] === '-'));
  assert.equal(gone.length, 0, `${gone.length} of ${T.length} far tiles of the entered world have lost a part`);
  console.log(`ok 3 the world left and entered again: ${T.length} far tiles (${G0} of open country), every part there`);
  assert.deepEqual(errs, [], 'no errors'); console.log('viewsnap: ok');
} finally { await browser.close(); }
