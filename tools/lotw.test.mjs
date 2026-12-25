// The home lot is the same on every device: node tools/lotw.test.mjs
// Every block of the lot with the house and the outbuildings (src/game/40_house.js buildHouse) must stand in the land exactly as in the lot,
// whichever thread made its column (the page, or a worker: LodPool.gen in src/game/32_land_pool.js, Land.genOk), for the owner who grew the world
// and for a guest who builds it from the owner's save (Save.pack → Save.unpack → Walk.enter, as Net.welcome does). Furniture of the save is
// placed by rows, so a missing wall shows as furniture standing in the open garden (Anton, 2026-12-02: furniture in a garden with no house round it).
// The lot here is deeper than a slot of the street (SLOT = 176 cells): the back garden with the outbuildings lies past it.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// a big lot (1600 m²) with four outbuildings and furniture inside them
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, area: 2, extras: ['furnish'], lot: 6, water: [], outs: ['shed', 'bath', 'green', 'gazebo'], yard: [], trees: 1, fence: 1, roof: 'any', style: 'any', site: ['forest'], biome: 'meadow', town: 1, nb: 'none' };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.I18N.set('en'); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${process.env.SEED || 20261202}); G.Game.play(); 1`);
  await until('!!G.Walk.w && G.Walk.w.inf && !!G.Walk.hud', 'the world');
  const lot = await ev('(() => { const w = G.Walk.w, l = w.lot; return { sx: l.sx, sy: l.sy, sz: l.sz, outs: (l.meta.outs || []).map(o => [o.k, o.z0, o.z1]), workers: G.LodPool.ok, SLOT: G.dbg.SLOT } })()');
  console.log('lot', JSON.stringify(lot));
  assert(lot.sz > lot.SLOT, 'the lot is deeper than a slot of the street (the case under test)');
  assert(lot.outs.some(o => o[2] >= lot.SLOT), 'an outbuilding stands past the first slot');
  assert(lot.workers, 'the workers make columns');

  // stand in the back garden and let the land load (the frames are run here too: a software renderer draws one in seconds) every column of the back garden (the workers make the ones they may)
  const load = async who => {
    await ev(`(() => { const W = G.Walk, l = W.w.lot; if (!W.p.fly) W.act('fly'); Object.assign(W.p, { x: l.sx / 2, y: W.w.ly + 40, z: l.sz - 24, vy: 0 }); return 1 })()`);
    await until(`(() => { const w = G.Walk.w, l = w.lot, p = G.Walk.p, t = performance.now(); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 3000); for (let cz = Math.floor((G.dbg.SLOT - 32) / 16); cz * 16 < l.sz; cz++) for (let cx = 0; cx * 16 < l.sx; cx++) { const k = G.ckey(cx, cz); if (!w.cols.has(k) || w.gpend.has(k)) return false; } return true })()`, who + ': every column of the back garden', 200).catch(async e => { console.log(await ev(`(() => { const w = G.Walk.w, l = w.lot, m = []; for (let cz = 0; cz * 16 < l.sz; cz++) for (let cx = 0; cx * 16 < l.sx; cx++) { const k = G.ckey(cx, cz); if (!w.cols.has(k) || w.gpend.has(k)) m.push(cx + ',' + cz + (w.gpend.has(k) ? 'p' : '')); } return JSON.stringify([m.slice(0, 40), G.Walk.p.x | 0, G.Walk.p.z | 0, w._idle, w.queue.length]) })()`)); throw e; });
  };
  // every block of the lot in the columns made so far (the whole back garden) as it stands in the land, against the same column made on the
  // page right now (the land draws a little over the lot by design, such as the trunks of the lot's tall trees, the same on every device):
  // [cells of the lot, wrong cells, wrong cells per column and the first few as "x y z page land"]
  const check = () => ev(`(() => { const w = G.Walk.w, l = w.lot, ly = w.ly, bad = new Map(), ex = [], ref = new Map(); let n = 0, wrong = 0;
    G.Grass.heal();   // the player's own steps print the lawn for a minute (79_grass.js): marks on top of the lot, not a lot built wrong
    const page = (x, y, z) => { const k = G.ckey(x >> 4, z >> 4); let c = ref.get(k); if (!c) ref.set(k, c = w.gen(x >> 4, z >> 4).ch); const a = c[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; };
    for (let y = 0; y < l.sy; y++) for (let z = 0; z < l.sz; z++) for (let x = 0; x < l.sx; x++) {
      const id = l.blk[(y * l.sz + z) * l.sx + x]; if (!id || !w.cols.has(G.ckey(x >> 4, z >> 4))) continue; n++;
      const g = w.get(x, y + ly, z), p = page(x, y + ly, z), a = p ? w.pal[p].join() : '', b = g ? w.pal[g].join() : '';
      if (a !== b) { wrong++; const k = (x >> 4) + ',' + (z >> 4); bad.set(k, (bad.get(k) || 0) + 1); if (ex.length < 6) ex.push([x, y, z, a, b].join(' ')); } }
    return [n, wrong, [...bad].slice(0, 8).map(e => e.join(':')).join(' ') + ' | ' + ex.join(' / ')] })()`);

  // 1. the owner, who grew the world
  await load('owner'); const own = await check();
  console.log('owner: cells of the lot', own[0], 'wrong', own[1], own[2]);
  assert(own[0] > 1000, 'the lot has blocks'); assert.equal(own[1], 0, 'the owner sees the lot as it was built');

  // 2. a guest: the owner's save goes over the wire and the guest builds the world from it (the calls of Net.welcome)
  await ev(`(() => { const S = G.Save, W = G.Walk, d = S.dec(S.enc(S.pack(W.w))); W.exit(); G.UIStart.hide(); S.id = null; const w = S.unpack(d); W.enter(w, { player: d.lot.meta.spawn, insts: d.insts, fauna: d.fauna, ent: d.ent }); return 1 })()`);
  await until('G.Game.state === "walk" && !!G.Walk.w && G.Walk.w.inf', 'the guest world');
  await load('guest'); const gst = await check();
  console.log('guest: cells of the lot', gst[0], 'wrong', gst[1], gst[2]);
  assert.equal(gst[1], 0, 'the guest sees the lot of the owner');
  // the furniture of the outbuildings stands inside their walls: the cell under every piece of furniture in an outbuilding is its floor
  // (the things of a home come some seconds after its walls: wait for the first of them in an outbuilding)
  await until('(() => { const w = G.Walk.w, outs = w.lot.meta.outs || []; return w.insts.some(i => i && !i.tmp && outs.some(o => i.x >= o.x0 && i.x <= o.x1 && i.z >= o.z0 && i.z <= o.z1)); })()', 'the things of the outbuildings');
  const furn = await ev(`(() => { const w = G.Walk.w, outs = w.lot.meta.outs || []; let n = 0, open = 0;
    for (const i of w.insts) { if (!i || i.tmp) continue; const o = outs.find(o => i.x >= o.x0 && i.x <= o.x1 && i.z >= o.z0 && i.z <= o.z1); if (!o) continue; n++;
      let roof = false; for (let y = i.y + 8; y < i.y + 120 && !roof; y++) if (w.get(i.x, y, i.z)) roof = true; if (!roof) open++; }
    return [n, open] })()`);
  console.log('guest: furniture in outbuildings', furn[0], 'under the open sky', furn[1]);
  assert(furn[0] > 0, 'the outbuildings are furnished'); assert.equal(furn[1], 0, 'no furniture of an outbuilding stands under the open sky');
  assert.deepEqual(errs.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)), [], 'no errors');
  console.log('lotw: ok');
} finally { await browser.close(); }
