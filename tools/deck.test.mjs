// Bridge decks without steps (src/game/35_span.js Span.ramp, since SPD_GW), headless: node tools/deck.test.mjs
// In a world of seed 20261129 every bridge within 2500 cells of the home whose road rises along it is walked along three lines (the middle
// and both lanes), cell by cell, with the ground a wheel stands on (Ground.at) where the deck is over the land. Before SPD_GW a deck was
// whole cells: a step of a cell every few cells wherever the road rises (1553 steps of more than half a cell on build 466). Now the deck
// is a ramp of shaped blocks: the steps left are where the land itself comes up to a low deck, never along the climb (the cell of snow
// on a road of the snow land met a bare deck with a step until DKSNOW_GW: 27 steps; the deck lies under the same snow now). And the tracks (class 1) on the land, all along: the grass between
// the ruts was land, not road (Land.gen): it kept whole cells, and in winter it had no road snow while the ruts had a cell of it, so the
// middle of a track climbed in stairs (4269 steps on build 466 before; since SPD_GW it is a ramp under the same snow: about 100).
// Env: PAGE (another build), SEED, R.
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seed = +(process.env.SEED || 20261129), RAD = +(process.env.R || 2500), MAXSTEPS = 30;
const P0 = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', biome: 'meadow', town: 2, pets: 0, site: ['town'] };
const PROBE = RAD => {
  const { Roads, Xing, RD_CLS, BRT_NAME } = G, w = G.Walk.w, T = w.T; T._rn || Roads.init(T);
  const roads = Roads.list(T, -RAD, -RAD, RAD, RAD, 1).filter(r => r.cls !== 5 && !r.rail), out = []; let n = 0, steps = 0, shaped = 0, cells = 0, spans = 0;
  for (const r of roads) for (const sp of r.sp || []) {
    const rise = Math.abs(Xing.hy(r, sp.i1) - Xing.hy(r, sp.i0)); if (rise < 1) continue;
    const W = RD_CLS[r.cls].w; let st = 0, mx = 0, at = null; spans++;
    for (const l of [0, W * .45, -W * .45]) {
      let prev = null, ux = 1e9, uz = 1e9;
      for (let f = Math.max(0, sp.i0 - 1); f <= Math.min(r.n - 1.001, sp.i1 + 1); f += 1 / 64) {
        const [px, pz] = Xing.pt(r, f), [tx, tz] = Xing.tan(r, f), x = px - tz * l, z = pz + tx * l, hy = Xing.hy(r, f);
        if (Math.floor(x) === ux && Math.floor(z) === uz) continue; ux = Math.floor(x); uz = Math.floor(z);
        const g = G.Ground.at(x, z, hy + 2); if (g == null || Math.abs(g - hy) > 2 || g < T.at(x, z) + 1.5) { prev = null; continue; }   // only the deck, over the land
        cells++; const id = w.get(ux, Math.floor(g), uz); if (id && w.shp && w.shp[id]) shaped++;
        if (prev != null) { const d = Math.abs(g - prev); n++; if (d > .5) st++; if (d > mx) { mx = d; at = [ux, +g.toFixed(2), uz]; } }
        prev = g;
      }
    }
    steps += st; out.push(`${BRT_NAME[sp.ty]} on road ${r.key || '?'}, rise ${rise.toFixed(1)}: ${st} steps, the biggest ${mx.toFixed(2)} at ${JSON.stringify(at)}`);
  }
  // the tracks (class 1) on the land, their whole length: along the middle (the grass between the ruts) and both ruts
  const trk = { n: 0, steps: 0, at: [] };
  for (const r of roads) if (r.cls === 1) for (const l of [0, -1.5, 1.5]) {
    let prev = null, ux = 1e9, uz = 1e9;
    for (let f = 0; f <= r.n - 1.001; f += 1 / 64) {
      const [px, pz] = Xing.pt(r, f), [tx, tz] = Xing.tan(r, f), x = px - tz * l, z = pz + tx * l, hy = Xing.hy(r, f);
      if (Math.floor(x) === ux && Math.floor(z) === uz) continue; ux = Math.floor(x); uz = Math.floor(z);
      if (Math.hypot(x, z) > RAD || (r.spi && r.spi[Math.floor(f)] >= 0)) { prev = null; continue; }   // (not on a bridge: that is above)
      const g = G.Ground.at(x, z, hy + 2); if (g == null || Math.abs(g - hy) > 1.5) { prev = null; continue; }
      if (prev != null) { const d = Math.abs(g - prev); trk.n++; if (d > .5) { trk.steps++; if (trk.at.length < 8) trk.at.push([ux, +prev.toFixed(2), +g.toFixed(2), uz, l]); } }
      prev = g;
    }
  }
  return { gw: T.gw, spd: G.SPD_GW || 1e9, spans, n, steps, share: +(shaped / Math.max(1, cells)).toFixed(2), out, trk };
};
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
let R;
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P0)}); G.UIStart.setSeed(${seed}); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(2000);
  await page.evaluate('window.requestAnimationFrame = () => 0; 1');   // no more frames: only the probe runs
  R = await page.evaluate(`(${PROBE})(${RAD})`);
  if (errs.length) R.errs = errs.slice(0, 3);
} finally { await browser.close(); }
for (const o of R.out) console.log('  ' + o);
console.log(`gw ${R.gw}: ${R.spans} rising bridges, ${R.n} steps between cells of their decks, ${R.steps} of more than half a cell; ${Math.round(R.share * 100)}% of the deck cells shaped`);
console.log(`tracks on the land: ${R.trk.n} steps between cells, ${R.trk.steps} of more than half a cell ${JSON.stringify(R.trk.at)}`);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
ok(!R.errs, 'page errors: ' + (R.errs || []).join(' | '));
ok(R.gw >= R.spd, 'a world with ramps on its decks: gw ' + R.gw);
ok(R.spans >= 10 && R.n > 5000, `bridges found: ${R.spans}, ${R.n} cells`);
ok(R.steps <= MAXSTEPS, `at most ${MAXSTEPS} steps along the decks: ${R.steps}`);
ok(R.share > .5, 'the decks are shaped: ' + R.share);
ok(R.trk.n > 5000 && R.trk.steps <= 200, `at most 200 steps along the tracks on the land: ${R.trk.steps} of ${R.trk.n}`);
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('deck: ok');
