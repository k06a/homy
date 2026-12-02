// Can a car drive over every bridge and through every interchange? In the built game (index.html), on exact voxels: node tools/drive.test.mjs
// A probe as wide as the asphalt drives every span (with its approaches), every road through a junction and every ramp, along lines
// one to three cells apart across the whole width of the road, cell by cell. At each cell it stands on the highest solid block it can
// reach from where it was: a step up or down of more than one block, a hole, or anything solid in the clearance over the road (a bus,
// 17 cells: a pier, a wall of a cutting, a lamp, a tree, a truss portal, the deck of another road) is a fault. The slope over 16 cells
// may not pass the climb of a car. Env: SEEDS (comma list), R (cells round the house, default 6000), V=1 (every fault), PAGE.
// A ratchet holds the faults that were there when the test came in (build 346, red from birth): tools/drive.known.json gives the
// most runs with faults there may be ("runs with faults") and the kinds of fault seen ("faults": step up, wall, hole...). More runs
// with faults, or a kind of fault not in the list, fails. The ceiling only goes down: UPDATE=1 lowers it to this run's count (and drops
// kinds no longer seen), it never raises it or adds a kind. Per structure counts ("by kind", for reading) are not held (Anton's choice,
// 2026-12-02): any change of an old world moves bridges between kinds while the whole gets no worse. Only the default run (no SEEDS,
// R or ALL) is held to the file; any other run fails on every fault as before. NOKNOWN=1 fails on every fault.
import fs from 'node:fs';
import './chrome.mjs';   // Chrome as shipped in cloud containers
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.SEEDS || '20261129,7,5150,4242,123456,99').split(',').map(Number), RAD = +(process.env.R || 6000);
const SITES = [['town'], ['river', 'mount'], ['town', 'river'], ['lake', 'forest']];
const P0 = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', biome: 'meadow', town: 2, pets: 0 };
// the probe, run in the page
const PROBE = (RAD, V, ALL) => {
  const { Roads, Span, Xing, RD_CLS, BRT_NAME, XG_NAME } = G, w = G.Walk.w, T = w.T, N = T._rn || Roads.init(T);
  const HC = 17, CLIMB = .26;   // a bus is 16 cells high (3.2 m, build/scale.mjs) and a little air over it; a car climbs a slope of 1 in 4
  const roads = Roads.list(T, -RAD, -RAD, RAD, RAD, 1).filter(r => r.cls !== 5), jobs = [];
  if (ALL) for (const r of roads) jobs.push({ r, f0: 0, f1: r.n - 1, what: 'road cls ' + r.cls });
  for (const r of roads) for (const sp of r.sp || []) jobs.push({ r, f0: sp.i0 - 3, f1: sp.i1 + 3, what: BRT_NAME[sp.ty] + (r.fo && r.fo[(sp.i0 + sp.i1) >> 1] ? ' over a road' : '') });
  for (const { j } of Xing.find(T, 0, 0, RAD)) {
    const nm = XG_NAME[j.ty];
    jobs.push({ r: j.A, f0: j.iA - 10, f1: j.iA + 10, what: nm + (j.up === 0 ? ' (upper road)' : j.up === 1 ? ' (lower road)' : '') });
    jobs.push({ r: j.B, f0: j.iB - 10, f1: j.iB + 10, what: nm + (j.up === 1 ? ' (upper road)' : j.up === 0 ? ' (lower road)' : '') });
    for (const r of Xing.ramps(T, N, j)) if (!r.rnd) jobs.push({ r, f0: 0, f1: r.n - 1, what: nm + ' ramp' });
  }
  const isl = []; for (const { j } of Xing.find(T, 0, 0, RAD + 600)) for (const s of j.isl) isl.push(s);
  // a shaped block (10_shape.js, a ramp of a road) is ground as high as its top: whole when its top is at least half the cell
  const shp = w.shp && w.nshp ? w.shp : null, half = id => { const c = shp[id], o = c * 4, S = G.SHC; return S[o] + S[o + 1] + S[o + 2] + S[o + 3] >= 8; };
  const sol = (x, y, z) => { if (w.solid(x, y, z)) return true; if (!shp) return false; const id = w.get(x, y, z); return !!(id && shp[id] && half(id)); }, clear = (x, y, z) => { for (let k = 0; k < HC; k++) if (sol(x, y + k, z)) return k; return -1; };
  const stand = (x, z, y) => sol(x, y - 1, z) && clear(x, y, z) < 0;
  const out = [], cnt = {}, kinds = {}; let cells = 0;
  for (const J of jobs) {
    const r = J.r, n = r.n, f0 = Math.max(0, J.f0), f1 = Math.min(n - 1.001, J.f1); if (f1 <= f0) continue;
    const C = RD_CLS[r.cls], W = C.w, m0 = C.md ? C.md + 1.5 : 0, lines = m0 ? [] : [0]; for (let l = m0 || 1.5; l < W - 1; l += 3) lines.push(l, -l); if (W > 2.5) lines.push(W - 1.5, 1.5 - W);   // (not along the median of a divided road)
    kinds[J.what] = (kinds[J.what] || 0) + 1; let bad = 0; const fl = [];
    // the length of the run in cells: points are RD_STEP apart along the line
    const len = Math.round((f1 - f0) * 16);
    for (const l of lines) {
      let cur = null, ux = 0, uz = 0, hist = [];
      for (let u = 0; u <= len; u++) {
        const f = f0 + u / 16, [px, pz] = Xing.pt(r, f), [tx, tz] = Xing.tan(r, f), x = Math.floor(px - tz * l), z = Math.floor(pz + tx * l);
        if (x === ux && z === uz && u) continue; ux = x; uz = z; cells++;
        if (isl.some(s => (x - s.x) ** 2 + (z - s.z) ** 2 < (s.ri + 2) ** 2)) { cur = null; continue; }   // the island of a roundabout: driven round, not over
        const hy = Xing.hy(r, f);
        if (cur === null) { for (let y = Math.round(hy) + 3; y >= Math.round(hy) - 5; y--) if (stand(x, z, y)) { cur = y; break; } if (cur === null) continue; hist = [cur]; continue; }
        let nx = null; for (const y of [cur, cur + 1, cur - 1]) if (stand(x, z, y)) { nx = y; break; }
        if (nx !== null) { cur = nx; hist.push(cur); if (hist.length > 16) hist.shift(); if (hist.length === 16 && Math.abs(hist[15] - hist[0]) / 15 > CLIMB + .07) { fl.push({ k: 'steep', x, z, y: cur, l, d: hist[15] - hist[0] }); hist = [cur]; } continue; }
        // a fault: what is there
        let up = null, dn = null; for (let y = cur + 2; y <= cur + 8; y++) if (stand(x, z, y)) { up = y; break; } for (let y = cur - 2; y >= cur - 30; y--) if (stand(x, z, y)) { dn = y; break; }
        const c = clear(x, cur, z), b = c >= 0 ? w.get(x, cur + c, z) : 0, pm = w.pal[b], id = pm ? (Object.keys(G.MAT).find(k => G.MAT[k] === pm[0]) || pm[0]) + pm[1] : b;
        const k = c >= 2 ? 'low clearance' : c >= 0 && up !== null ? 'step up ' + (up - cur) : c >= 0 ? 'wall' : dn !== null ? (cur - dn > 8 ? 'hole' : 'step down ' + (cur - dn)) : 'no ground';
        fl.push({ k, x, z, y: cur, l, c, id, hy: +hy.toFixed(1) });
        const ny = [up, dn].filter(v => v !== null).sort((a, b) => Math.abs(a - hy) - Math.abs(b - hy))[0];   // go on from the level nearest the road's profile
        cur = ny === undefined ? null : ny; hist = cur === null ? [] : [cur];
      }
    }
    if (fl.length) {
      const by = {}; for (const e of fl) (by[e.k.replace(/ \d+$/, '')] = by[e.k.replace(/ \d+$/, '')] || []).push(e);
      for (const k in by) { const key = J.what + ': ' + k; cnt[key] = (cnt[key] || 0) + 1; const e = by[k][0]; if (V || cnt[key] <= 3) out.push(`${J.what} on road ${r.key || '(ramp)'} cls ${r.cls}: ${by[k].length}× ${e.k} at ${e.x},${e.y},${e.z} (line ${e.l}${e.c != null ? ', block ' + e.id + ' at +' + e.c : ''}, profile ${e.hy})`); }
    }
  }
  // the columns made for the probe go (they are made again when needed)
  w.lastCol = null; for (const [k, c] of w.cols) if (!c.mesh && !c.mod && Math.hypot((c.cx * 16) - (G.Walk.p.x || 0), (c.cz * 16) - (G.Walk.p.z || 0)) > 300) w.cols.delete(k);
  return { jobs: jobs.length, kinds, cells, cnt, out };
};
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
let faults = 0; const all = {}, kinds = {};
try {
  for (let si = 0; si < SEEDS.length; si++) {
    const seed = SEEDS[si], site = SITES[si % SITES.length], t0 = performance.now();
    const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
    await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
    const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
    await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
    await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify({ ...P0, site })}); G.UIStart.setSeed(${seed}); G.Game.play(); 1`);
    await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(3000);
    await page.evaluate('window.requestAnimationFrame = () => 0; 1');   // no more frames: only the probe runs
    const gw = await page.evaluate('G.Walk.w.T.gw');
    const res = await page.evaluate(`(${PROBE})(${RAD}, ${process.env.V ? 1 : 0}, ${process.env.ALL ? 1 : 0})`);
    let n = 0; for (const k in res.cnt) { all[k] = (all[k] || 0) + res.cnt[k]; n += res.cnt[k]; } for (const k in res.kinds) kinds[k] = (kinds[k] || 0) + res.kinds[k]; faults += n;
    console.log(`seed ${seed} ${site.join('+')} gw ${gw}: ${res.jobs} runs, ${res.cells} cells, ${n} with faults (${Math.round((performance.now() - t0) / 1000)} s)`);
    for (const o of res.out) console.log('  ' + o);
    if (errs.length) { console.log('  page errors:', errs.slice(0, 3).join(' | ')); faults++; }
    await ctx.close();
  }
} finally { await browser.close(); }
console.log('driven:', Object.entries(kinds).sort().map(([k, v]) => k + ' ' + v).join(', '));
if (faults) { console.log('FAULTS:'); for (const [k, v] of Object.entries(all).sort((a, b) => b[1] - a[1])) console.log(`  ${v}× ${k}`); }
// the ratchet (see the header)
const KNOWN_F = path.join(ROOT, 'tools/drive.known.json'), held = !process.env.SEEDS && !process.env.R && !process.env.ALL && !process.env.NOKNOWN;
const known = fs.existsSync(KNOWN_F) ? JSON.parse(fs.readFileSync(KNOWN_F, 'utf8')) : { 'runs with faults': 0, faults: [] };
const runs = Object.values(all).reduce((a, b) => a + b, 0), cap = known['runs with faults'], fk = k => k.replace(/^.*: /, '');
const seen = [...new Set(Object.keys(all).map(fk))].sort(), fresh = seen.filter(k => !known.faults.includes(k)), errs = faults - runs;   // page errors are never known
if (held) {
  if (fresh.length) console.log('NEW KINDS OF FAULT (not in tools/drive.known.json):\n  ' + Object.entries(all).filter(([k]) => fresh.includes(fk(k))).map(([k, v]) => `${v}× ${k}`).join('\n  '));
  if (runs > cap) console.log(`MORE RUNS WITH FAULTS THAN KNOWN: ${runs} > ${cap}`);
  const gone = known.faults.filter(k => !seen.includes(k));
  if (runs < cap || gone.length) {
    console.log(`fewer than known: ${runs} of at most ${cap} runs with faults${gone.length ? '; not seen any more: ' + gone.join(', ') : ''} (${process.env.UPDATE ? 'ceiling lowered' : 'lower it: UPDATE=1 node tools/drive.test.mjs'})`);
    if (process.env.UPDATE && !fresh.length && !errs) {
      const by = {}; for (const k of Object.keys(all).sort()) by[k] = all[k];
      fs.writeFileSync(KNOWN_F, JSON.stringify({ 'runs with faults': runs, faults: known.faults.filter(k => seen.includes(k)), 'by kind': by }, null, 1) + '\n');
    }
  }
  const bad = fresh.length + (runs > cap) + errs;
  console.log(bad ? `FAILED: ${runs > cap ? `${runs} runs with faults (at most ${cap}); ` : ''}${fresh.length ? fresh.join(', ') + ' never seen before; ' : ''}${errs ? 'page errors' : ''}`
    : `ok: ${runs} runs with faults, at most ${cap} (tools/drive.known.json; the goal is none)`);
  process.exit(bad ? 1 : 0);
}
console.log(faults ? `FAILED: ${faults} runs with faults` : 'ok: every bridge, junction and ramp can be driven');
process.exit(faults ? 1 : 0);
