// Memory of many blasts in one place: node tools/boom.mem.mjs [n=20] [power=8]
// The built game in headless Chrome as a phone (its user agent, no deviceMemory: the small budget, no worker). n charges go off
// one after another at the same spot by a house; after each one the page is collected and the big holders are counted.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const N = +(process.argv[2] || 20), POW = +(process.argv[3] || 8), MB = 1048576, SNAP = process.env.SNAP || '';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--js-flags=--expose-gc'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('error', e => console.log('PAGE CRASH', e.message)); page.on('close', () => console.log('PAGE CLOSED')); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (process.env.TRACE && m.text().startsWith('T ')) console.log(m.text()); });
  await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined }));
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const cdp = await page.createCDPSession();
  const ev = js => page.evaluate(js);
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    // time passing for the cold columns (32_cold.js): headless frames are rare, so the sweeps of a few seconds of play are run at once
    window.cool = () => { if (!w.cool) return 0; for (let i = 0; i < 40; i++) { w.tick += G.COLD.every * 20; w.cool(); } return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); return G.Boom.list.length - k; };
    window.wall = (x, z) => { const y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
    window.count = () => { const H = G.Hist; let rec = 0, typed = 0; for (const c of H.list) { if (c.rec) rec += c.rec.length; if (c.bytes) typed += c.bytes; }
      let cols = 0, mods = 0, chunks = 0, mesh = 0, packed = 0; for (const c of w.cols.values()) { cols++; if (c.mod) mods++; if (c.z) packed++; if (c.ch) for (const a of c.ch) if (typeof a !== 'number') chunks++; if (c.mesh) for (const m of c.mesh) if (m && m.vo) mesh += m.vo.length + m.vt.length; }
      const F = G.Fall, fs = F.s ? F.s.D.length * 3 : 0, fb = F.B ? F.B.reduce((s, b) => s + b.a.byteLength, 0) : 0;
      return { tick: w.tick || 0, hist: H.list.length, histCells: H.cells, rec, cols, mods, packed, coldMB: G.Cold ? G.Cold.bytes() / ${MB} : 0, chunks, chunkMB: chunks * 8192 / ${MB}, meshMB: mesh / ${MB}, worldMB: w.mem() / ${MB}, gpuMB: G.Mem.gpu / ${MB}, fallMB: (fs + fb) / ${MB},
        flying: G.Crash.list.length, parts: G.Crash.parts.length, q: G.Boom.q.length, rc: G.Crash.rc.size, ed: w.ed ? w.ed.length : 0, modQ: w.modQ ? w.modQ.size : 0 }; };
    if (G.COLD && ${+process.env.COLDAGE || 0}) G.COLD.age = ${+process.env.COLDAGE || 0};   // COLDAGE= frames before a column is packed (headless frames are slow)
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 40, y: 120, z: -40, vy: 0 }); return 1; })()`);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage'); return { js: u.usedSize / MB, ext: (u.backingStorageSize || 0) / MB, emb: (u.embedderHeapUsedSize || 0) / MB }; };
  if (process.env.TRACE) await ev(`(() => { const t0 = performance.now(); let k = 0;
    const wrap = (o, name, f) => { const g = o[f]; o[f] = function () { const t = performance.now(); if (++k % 2000 === 0) console.log('T calls', k, name + '.' + f); const r = g.apply(this, arguments); const d = performance.now() - t; if (d > 40) console.log('T', name + '.' + f, d.toFixed(0) + ' ms', ((t - t0) / 1000).toFixed(1)); return r; }; };
    for (const f of ['solve', 'dist']) wrap(G.Fall, 'Fall', f);
    for (const f of ['collapse', 'sink', 'topple', 'piece', 'snap', 'flush', 'update', 'draw', 'settle', 'note', 'put']) wrap(G.Crash, 'Crash', f);
    for (const f of ['blast', 'fling', 'update', 'hurt', 'land']) wrap(G.Boom, 'Boom', f);
    for (const f of ['update', 'remesh', 'modPump', 'buildLod', 'lodPlan', 'trim', 'gen']) if (G.Walk.w[f]) wrap(G.Walk.w, 'Land', f);
    for (const f of ['update']) { wrap(G.Flood, 'Flood', f); wrap(G.Town, 'Town', f); wrap(G.Fauna, 'Fauna', f); wrap(G.Law, 'Law', f); wrap(G.Evt, 'Evt', 'emit'); }
    return 1; })()`);
  const WZ = await ev('wall(78, 23)'), X = 78, Z = WZ - 1;
  const row = (i, h, c, ms) => console.log(String(i).padStart(2), 'js', h.js.toFixed(1), 'ext', h.ext.toFixed(1), '|', Object.entries(c).map(([k, v]) => k + ' ' + (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : v)).join(' '), ms != null ? '| ' + ms + ' ms' : '');
  row(0, await heap(), await ev('count()'));
  const out = [];
  for (let i = 1; i <= N; i++) {
    // the same place, a few steps apart: a crater by a house that grows with every charge (one spot alone soon reaches the floor of the world)
    const x = X + ((i - 1) % 5 - 2) * 6, z = Z - Math.floor((i - 1) / 5) * 6; if (process.env.TRACE) console.log('step gy', x, z); const y = await ev(`gy(${x}, ${z})`); if (process.env.TRACE) console.log('step put', y);
    if (await ev(`put(${x}, ${y}, ${z}, ${POW})`) !== 1) { console.log('no charge at', x, y, z); continue; }
    const t = Date.now(); const dog = setTimeout(async () => { try { cdp.once('Debugger.paused', e => { console.log('STUCK at', e.callFrames.slice(0, 12).map(f => f.functionName + ':' + f.location.lineNumber + ':' + f.location.columnNumber).join(' < ')); cdp.send('Debugger.resume'); }); await cdp.send('Debugger.pause'); } catch (e) { console.log('dog', e.message); } }, 90000);
    if (process.env.TRACE) console.log('step run'); await ev('run(10.4)'); clearTimeout(dog); if (process.env.TRACE) console.log('step wait'); await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(3)'); const ms = Date.now() - t;
    await ev('cool()'); const h = await heap(), c = await ev('count()'); row(i, h, c, ms); out.push({ i, ...h, ...c, ms });
  }
  fs.writeFileSync(process.env.OUT || '/tmp/boom-mem.json', JSON.stringify(out));
  if (SNAP) {
    // the biggest kinds of objects in a heap snapshot (self size), to name the holders
    let chunks = ''; cdp.on('HeapProfiler.addHeapSnapshotChunk', e => { chunks += e.chunk; });
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    const s = JSON.parse(chunks), m = s.snapshot.meta, F = m.node_fields.length, ti = m.node_fields.indexOf('type'), ni = m.node_fields.indexOf('name'), si = m.node_fields.indexOf('self_size'), types = m.node_types[0], agg = new Map();
    for (let i = 0; i < s.nodes.length; i += F) { const t = types[s.nodes[i + ti]], name = t === 'object' || t === 'native' ? s.strings[s.nodes[i + ni]] : '(' + t + ')', k = agg.get(name) || [0, 0]; k[0]++; k[1] += s.nodes[i + si]; agg.set(name, k); }
    console.log('heap snapshot, top self sizes:'); for (const [k, v] of [...agg].sort((a, b) => b[1][1] - a[1][1]).slice(0, 25)) console.log('  ', (v[1] / MB).toFixed(1).padStart(7), 'MB', String(v[0]).padStart(8), k.slice(0, 60));
  }
  if (errs.length) console.log('errors:', errs.slice(0, 5));
} finally { await browser.close(); }
