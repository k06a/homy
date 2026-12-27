// The escape course: how well the drivers of the game get out of tight spots (multi-point turns), algorithm against algorithm.
//   node tools/escape.mjs table          every scenario × every algorithm: a table, and tmp/escape.json (ALGOS=old,new SC=narrow,deadend)
//   node tools/escape.mjs test           the driver of the game (algo new) through every scenario; fails if it does not get out or scrapes (CI)
//   node tools/escape.mjs meet           two cars meeting on a dirt track (keep to the middle, move over, a passing place; Town.pass)
//   node tools/escape.mjs gif [out.gif]  a top view of the runs of the driver of the game (SC=…, ALGO=…)
//   node tools/escape.mjs eval 'JS' …    a look inside
// The scenarios and the algorithms are described in tools/escape.lib.mjs. On a flat floor high above the house, deterministic: the same steps
// of 1/60 s, the same cars and walls (POOL=n runs n pages side by side).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { undrawn } from './undrawn.mjs';
import { TOWN } from './shots/lib.mjs';
import { lib } from './escape.lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODE = process.argv[2] || 'table', sleep = ms => new Promise(r => setTimeout(r, ms));
const BASE = 'deadend,narrow,boxed,boxed6,wallnose,bollard,taxiend,busend,monster,crowd,bridge,offroad,stairs,stairs_car_van,stairs_car_bus,stairs_car_taxi,stairs_car_xl,step,step_car_van,step_car_bus,step_car_taxi,step_car_xl';
const SIZES = ['car_mini', 'car_van', 'car_xl', 'car_bus', 'car_monster'].flatMap(k => ['narrow_' + k, 'deadend_' + k]).join(',');
const CLUTTER = Array.from({ length: 10 }, (_, i) => 'clutter' + (i + 1)).join(',');
export const SCEN = (process.env.SC || [BASE, SIZES, CLUTTER].join(',')).split(',');
const ALGOS = (process.env.ALGOS || 'old,a347,shuffle,rs,new').split(',');

async function open() {
  return puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=320,240'] });
}
async function page(browser) {
  const ctx = await browser.createBrowserContext(), pg = await ctx.newPage(); await undrawn(pg); await pg.setViewport({ width: 320, height: 240 });
  pg.on('pageerror', e => console.log('[pageerror]', e.message));
  if (process.env.LOG) pg.on('console', m => console.log('[page]', m.text()));
  await pg.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html'))); await pg.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(2000);
  await pg.evaluate((P) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, TOWN);
  await pg.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(2000);
  await pg.evaluate(() => G.Game.play()); await pg.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(3000);
  await pg.evaluate(() => { G.Walk.update = () => {}; G.Town.update = () => {}; window.requestAnimationFrame = () => 0; return 1; });   // nothing else moves or draws: only the runs step the world
  await pg.evaluate(lib);
  if (process.env.NOEDGE) await pg.evaluate(() => { G.Pilot.edge = () => false; });   // NOEDGE=1: the drivers without the sense of the edge and the water (a look at what it costs)
  return pg;
}
const row = r => `${r.name.padEnd(22)} ${r.algo.padEnd(8)} ${r.out ? 'OUT ' : 'stuck'} t ${String(r.t).padStart(5)} s  touch ${String(r.touch).padStart(2)}  hits ${r.hits}  broke ${String(r.broke).padStart(3)}  plans ${r.plans} moves ${String(r.moves).padStart(2)}  cpu ${String(r.cpu).padStart(5)} ms  ${r.how}${r.off != null ? '  off road ' + r.off + ' s' : ''}${r.wl != null ? '  walls seen ' + r.wl + (r.wlw ? ' (first: ' + r.wlw + ')' : '') + '  slowest ' + r.vmin.toFixed(1) : ''}${r.why ? '  ' + r.why : ''}  (${r.wall} ms)`;
// the jobs over POOL pages, each page taking the next job when it is free
async function runAll(jobs, rec) {
  const n = Math.max(1, Math.min(+(process.env.POOL || 1), jobs.length)), b = await open(), out = []; let k = 0;
  await Promise.all(Array.from({ length: n }, async () => { const pg = await page(b); while (k < jobs.length) { const j = jobs[k++]; const r = await pg.evaluate((n, a, rec) => ESC.run(n, a, { rec }), j[0], j[1], rec); console.log(row(r)); out.push(r); } }));
  await b.close(); return out;
}
// the summary: per algorithm, how many got out, the median time, scrapes
function summary(R) {
  const by = {}; for (const r of R) (by[r.algo] = by[r.algo] || []).push(r);
  const lines = []; for (const a of ALGOS) { const L = by[a] || []; if (!L.length) continue; const ok = L.filter(r => r.out), ts = ok.map(r => r.t).sort((p, q) => p - q), med = ts.length ? ts[ts.length >> 1] : 0, mean = ts.length ? ts.reduce((p, q) => p + q, 0) / ts.length : 0;
    lines.push(`${a.padEnd(8)} out ${ok.length}/${L.length} (${Math.round(ok.length / L.length * 100)}%)  time median ${med.toFixed(1)} s mean ${mean.toFixed(1)} s  scrapes ${L.reduce((p, r) => p + r.touch, 0)} in ${L.filter(r => r.touch).length} runs  people ${L.reduce((p, r) => p + r.hits, 0)}  blocks broken ${L.reduce((p, r) => p + r.broke, 0)}  cpu median ${(L.map(r => r.cpu).sort((p, q) => p - q)[L.length >> 1])} ms max ${Math.max(...L.map(r => r.cpu))} ms`); }
  return lines.join('\n');
}

if (MODE === 'table') {
  const jobs = []; for (const s of SCEN) for (const a of ALGOS) jobs.push([s, a]);
  const R = await runAll(jobs, false);
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'tmp', 'escape.json'), JSON.stringify(R));
  console.log('\n' + summary(R));
}

// the meetings on a dirt track (E.meet): every scene, one line each; bad: not both through, a scrape, a bump or a broken block
async function meets() {
  const b = await open(), pg = await page(b), names = await pg.evaluate(() => Object.keys(ESC.meets)), out = [];
  for (const n of names) { const r = await pg.evaluate(n => ESC.meet(n), n); out.push(r);
    console.log(`${r.name.padEnd(10)} ${r.out ? 'OUT ' : 'stuck'} t ${String(r.t).padStart(5)} s  touch ${r.touch}  bump ${r.bump}  broke ${r.broke}  over ${r.lo}  backed ${r.back}  stood ${r.stop} s  (${r.wall} ms)`); }
  await b.close(); return out.filter(r => !r.out || r.touch || r.bump || r.broke).length;
}
if (MODE === 'meet') process.exit(await meets() ? 1 : 0);

if (MODE === 'test') {
  const R = await runAll(SCEN.map(s => [s, 'new']), false); let bad = 0;
  for (const r of R) if (!r.out || r.touch || r.broke || r.wl) { bad++; console.log('  FAIL', r.name, !r.out ? 'stuck' : '', r.touch ? r.touch + ' scrapes' : '', r.broke ? r.broke + ' broken' : '', r.wl ? 'took the steps for a wall ' + r.wl + ' times' : ''); }
  console.log(summary(R)); bad += await meets(); console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
}

if (MODE === 'gif') {
  const out = process.argv[3] || path.join(ROOT, 'tmp', 'escape.gif'), R = await runAll(SCEN.map(s => [s, process.env.ALGO || 'new']), true);
  gif(R, out); console.log('gif:', out);
}

if (MODE === 'eval') {
  const b = await open(), pg = await page(b);
  for (const js of process.argv.slice(3)) { try { console.log('=>', JSON.stringify(await pg.evaluate(js))); } catch (e) { console.log('[error]', e.message); } }
  await b.close();
}

// a top view of each run: walls grey, posts orange, parked cars blue, the car red (its nose darker), the track (white forward, yellow back),
// people brown, the goal green; a bar on top: green, red while the car scrapes something
export function gif(R, out, opt = {}) {
  const Wpx = opt.w || 540, Hpx = opt.h || 480, dir = opt.dir || path.join(ROOT, 'tmp', 'escape-frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  for (const r of R) {
    const rec = r.rec; if (!rec) continue;
    const xs = rec.fr.map(f => f[0]).concat([rec.goal[0], rec.start[0]]), zs = rec.fr.map(f => f[1]).concat([rec.goal[1], rec.start[1]]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, sc = Math.min(Wpx / (Math.max(...xs) - Math.min(...xs) + rec.len * 2.2), (Hpx - 30) / (Math.max(...zs) - Math.min(...zs) + rec.len * 2.2), 4);
    const px = x => Wpx / 2 + (x - cx) * sc, pz = z => (Hpx + 20) / 2 - (z - cz) * sc;
    const base = new Uint8Array(Wpx * Hpx * 3); for (let i = 0; i < Wpx * Hpx; i++) { base[i * 3] = 60; base[i * 3 + 1] = 64; base[i * 3 + 2] = 70; }
    const put = (img, x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= Wpx || y >= Hpx) return; const i = (y * Wpx + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; };
    const rect = (img, x, z, yaw, hl, hw, f) => { const s = Math.sin(yaw), c = Math.cos(yaw), X0 = px(x), Y0 = pz(z), rr = (hl + hw) * sc + 2;
      for (let y = Y0 - rr; y <= Y0 + rr; y++) for (let xx = X0 - rr; xx <= X0 + rr; xx++) { const wx = (xx - X0) / sc, wz = -(y - Y0) / sc, al = wx * s + wz * c, lt = wx * c - wz * s; if (Math.abs(al) <= hl && Math.abs(lt) <= hw) put(img, xx, y, f(al)); } };
    const cell = new Map(); for (const q of rec.cells) { const k = q[0] + ',' + q[2]; cell.set(k, Math.max(cell.get(k) || 0, q[1] + 1)); }
    for (const [k, h] of cell) { const [x, z] = k.split(',').map(Number); const col = h >= 5 ? [200, 192, 175] : h >= 3 ? [255, 130, 30] : [140, 140, 136]; for (let a = 0; a < sc + 1; a++) for (let b = 0; b < sc + 1; b++) put(base, px(x) + a, pz(z + 1) + b, col); }
    for (const q of rec.parked) rect(base, q[0], q[1], q[2], q[3] / 2, q[4] / 2, () => [70, 120, 210]);
    { const g = rec.goal; rect(base, g[0], g[1], g[2], rec.len / 2, rec.wid / 2, al => al > rec.len * .3 ? [60, 200, 90] : [40, 120, 60]); }
    const step = Math.max(1, Math.round(rec.fr.length / (opt.frames || 70)));
    const last = rec.fr.length - 1;
    for (let f = 0; f <= last; f += step) {
      const img = base.slice();
      for (let k = 1; k <= f; k++) { const a = rec.fr[k - 1], b = rec.fr[k], back = (b[0] - a[0]) * Math.sin(a[2]) + (b[1] - a[1]) * Math.cos(a[2]) < 0; put(img, px(b[0]), pz(b[1]), back ? [250, 215, 60] : [235, 235, 225]); }
      const fr = rec.fr[f]; rect(img, fr[0], fr[1], fr[2], rec.len / 2, rec.wid / 2, al => al > rec.len * .3 ? [150, 20, 20] : [215, 45, 40]);
      for (const a of fr[5] || []) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) put(img, px(a[0]) + dx, pz(a[1]) + dy, [150, 90, 40]);
      for (let x = 0; x < Wpx * f / last; x++) for (let y = 0; y < 6; y++) put(img, x, y, fr[4] ? [230, 40, 40] : [80, 220, 90]);
      fs.writeFileSync(path.join(dir, String(n++).padStart(5, '0') + '.ppm'), Buffer.concat([Buffer.from(`P6 ${Wpx} ${Hpx} 255\n`), Buffer.from(img)]));
      if (f + step > last && f !== last) f = last - step;   // the last frame always shows
    }
  }
  if (out.endsWith('.gif')) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(opt.fps || 15), '-i', path.join(dir, '%05d.ppm'), '-vf', 'split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse', out]);
  return n;
}
