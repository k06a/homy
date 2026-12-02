// The cone course: a driving school for the one driver of the game (Pilot, 73_pilot.js; manoeuvres by Plan, 73_plan.js).
//   node tools/cones.mjs test              the driver of the game (PILOT_CTL) through every exercise; fails over the thresholds (CI)
//   node tools/cones.mjs race              the race: several drivers (one rule, other weights) bred by an evolution strategy, a leaderboard
//   node tools/cones.mjs gif [out.gif]     a top view of the run of the driver of the game, every exercise in a row
// On a flat floor high above the house (nothing else there), deterministic: the same steps of 1/60 s, the same car, the same cones. A cone is a
// two-block post (a car may knock it down: Crash.crush). The exercises, laid out from the size of the car (length L, width Wd, turning radius r):
//   slalom    — weave through five cones at 20 cells/s (the wheel at speed);
//   lane      — a lane change at 30 cells/s between cone corridors (a quick S);
//   uturn     — round a cone island at 12 cells/s, as tight as the car turns;
//   threept   — turn round in a lane 1.5 car lengths wide (a narrow street) (forward and back);
//   parallel  — park between two cars outlined by cones, along a kerb of cones;
//   garage    — back into a box of cones from the lane passing it;
//   deadend   — out of a blind alley it drove into;
//   boxed     — out of a kerb space with a car a third of a length away in front and behind;
//   blocked   — the road ahead is shut by a row of cones: wait, then find a way round over the open side and back onto the road;
//   crossing  — a sheep crosses the road as the car comes, then a dog stops on the road for a while: let them go, pass only behind;
//   cow       — a cow stands on the road and does not move: wait, then go round it.
// slalom, lane, uturn and blocked follow a given way (Pilot.go: Pilot.drive, and a manoeuvre round what blocks it), the rest find their
// own (Pilot.plan → Pilot.man). Measured: hits (cones touched or
// knocked down), dev (the largest distance of the middle of the car from its way), off (seconds more than 2 cells off it), t (seconds),
// err (how far from the goal at the end), done. Score = 1000·not done + 100·hits + 10·off + 2·dev + t + 10·err (less is better).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODE = process.argv[2] || 'test', sleep = ms => new Promise(r => setTimeout(r, ms));

import { lib } from './cones.lib.mjs';

export const EXERCISES = (process.env.EX || 'slalom,lane,uturn,threept,parallel,garage,deadend,boxed,blocked,crossing,cow').split(',');

// ---- the browser ----
async function open() {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=320,240'] });
  return browser;
}
async function page(browser) {
  const ctx = await browser.createBrowserContext(), pg = await ctx.newPage(); await pg.setViewport({ width: 320, height: 240 });
  pg.on('pageerror', e => console.log('[pageerror]', e.message));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(2000);
  await pg.evaluate((P) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, TOWN);
  await pg.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(2000);
  await pg.evaluate(() => G.Game.play()); await pg.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(3000);
  await pg.waitForFunction(() => { const s = G.Walk.w.meta.spawn; return [[90, 170], [-90, -170], [90, -170], [-90, 170], [0, 170], [0, -170]].every(q => G.Town.loaded(s.x + q[0], s.z + q[1])); }, { timeout: 180000, polling: 500 }).catch(() => console.log('(land not loaded)'));
  await pg.evaluate(() => { G.Walk.update = () => {}; G.Town.update = () => {}; window.requestAnimationFrame = () => 0; return 1; });   // nothing else moves or draws: only the exercises step the world
  await pg.evaluate(lib);
  return pg;
}
const evalAll = (pg, ctl, drv, rec) => pg.evaluate((names, ctl, drv, rec) => names.map(n => CONES.run(n, ctl, drv, rec)), EXERCISES, ctl, drv, rec);
const total = R => +R.reduce((a, r) => a + r.score, 0).toFixed(1);
const row = r => `${r.name.padEnd(9)} ${r.done ? 'done' : 'FAIL'}  hits ${r.hits}  dev ${r.dev.toFixed(1).padStart(4)}  off ${r.off.toFixed(1).padStart(4)} s  t ${r.t.toFixed(1).padStart(5)} s  err ${r.err.toFixed(1).padStart(4)}  (${r.wall} ms)${r.moves ? `  moves ${r.moves} (${r.n} nodes, ${r.ms} ms)` : ''}  score ${r.score.toFixed(1)}`;

// the thresholds of the driver of the game (CI)
const LIMIT = { hits: 0, dev: { slalom: 3, lane: 3, uturn: 3, threept: 3, parallel: 2.5, garage: 2.5, deadend: 3, boxed: 2.5, blocked: 99, crossing: 3, cow: 99 }, err: 3 };

if (MODE === 'test') {
  const b = await open(), pg = await page(b), R = await evalAll(pg, null, null, false); let bad = 0;
  for (const r of R) { if (r.why && process.env.WHY) console.log('   ' + r.why.slice(0, 12).join('\n   ')); const why = [!r.done && 'not done', r.hits > LIMIT.hits && r.hits + ' cones', r.dev > LIMIT.dev[r.name] && 'dev ' + r.dev, r.err > LIMIT.err && 'err ' + r.err].filter(Boolean); console.log(row(r) + (why.length ? '   FAIL: ' + why.join(', ') : '')); if (why.length) bad++; }
  console.log('total score', total(R)); console.log(bad ? 'FAIL' : 'ok'); await b.close(); process.exit(bad ? 1 : 0);
}

if (MODE === 'gif') {
  const out = process.argv[3] || path.join(ROOT, 'tmp', 'cones.gif'), b = await open(), pg = await page(b), R = await evalAll(pg, null, null, true); await b.close();
  for (const r of R) console.log(row(r));
  gif(R, out); console.log('gif:', out);
}

if (MODE === 'race') {
  // the drivers: one rule (Pilot.steer), the weights of its three terms bred from four starts. A (1+λ) evolution strategy with the 1/5 rule,
  // a fixed seed: the same race every time
  const GENS = +(process.env.GENS || 10), LAMBDA = +(process.env.LAMBDA || 5);
  const START = {
    pursuit: { pp: 1, ff: 0, st: 0 },
    feedforward: { pp: 1, ff: .8, st: 0 },
    stanley: { pp: 0, ff: 0, st: 1, k: 2, ks: 2, hr: 1 },
    blend: { pp: .6, ff: .4, st: .4, k: 1.5, ks: 3, hr: .6 },
  };
  const SPACE = { pp: [0, 1.5], a: [0, 10], b: [0, 1], lo: [1, 12], w: [0, 1.5], ff: [0, 1.5], fj: [2, 16], fo: [0, 8], st: [0, 1.5], k: [.1, 6], ks: [.2, 8], hr: [0, 2] };
  let seed = 20261201; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const b = await open(), names = Object.keys(START), pages = await Promise.all(names.slice(0, +(process.env.PAR || 2)).map(() => page(b)));
  const base = await pages[0].evaluate(() => G.Pilot.ctl0);
  const board = {};
  const race = async (name, pg) => {
    let best = Object.assign({}, base, START[name]); for (const k in SPACE) if (!(k in START[name]) && ['pp', 'ff', 'st'].includes(k)) best[k] = 0;
    let bR = await evalAll(pg, best), bs = total(bR), sig = .25; const hist = [bs];
    for (let g = 0; g < GENS; g++) {
      let won = 0;
      for (let l = 0; l < LAMBDA; l++) {
        const kid = Object.assign({}, best); for (const k in SPACE) { if (['pp', 'ff', 'st'].includes(k) && !best[k] && START[name][k] === 0) continue; const [lo, hi] = SPACE[k]; kid[k] = Math.min(hi, Math.max(lo, kid[k] + gauss() * sig * (hi - lo))); }
        const R = await evalAll(pg, kid), s = total(R); if (s < bs) { best = kid; bs = s; bR = R; won++; }
      }
      sig *= won / LAMBDA > .2 ? 1.22 : .82; hist.push(bs); console.log(`${name.padEnd(12)} gen ${g + 1}: ${bs}  σ ${sig.toFixed(3)}`);
    }
    board[name] = { score: bs, ctl: best, R: bR, hist };
  };
  const queue = [...names]; await Promise.all(pages.map(async pg => { while (queue.length) { const n = queue.shift(); await race(n, pg); } }));
  await b.close();
  const order = names.sort((a, c) => board[a].score - board[c].score);
  console.log('\nleaderboard'); order.forEach((n, i) => { const B = board[n]; console.log(`${i + 1}. ${n.padEnd(12)} ${B.score}   hits ${B.R.reduce((a, r) => a + r.hits, 0)}  done ${B.R.filter(r => r.done).length}/${B.R.length}  (start ${B.hist[0]})`); });
  for (const r of board[order[0]].R) console.log('   ' + row(r));
  const W = board[order[0]].ctl, keep = Object.fromEntries(Object.entries(W).map(([k, v]) => [k, +(+v).toFixed(3)]));
  console.log('\nwinner', order[0], JSON.stringify(keep));
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'tmp', 'race.json'), JSON.stringify({ order, board: Object.fromEntries(order.map(n => [n, { score: board[n].score, hist: board[n].hist, ctl: board[n].ctl, R: board[n].R }])) }, null, 1));
}

// ---- a top view of the runs: frames drawn here (no canvas in node) as PPM, joined by ffmpeg ----
function gif(R, out) {
  const S = 3, Wpx = 540, Hpx = 480, dir = path.join(ROOT, 'tmp', 'cones-frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  for (const r of R) {
    const rec = r.rec; if (!rec) continue;
    const xs = rec.cones.map(q => q[0]).concat(rec.fr.map(f => f[0])), zs = rec.cones.map(q => q[1]).concat(rec.fr.map(f => f[1]));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, sc = Math.min(Wpx / (Math.max(...xs) - Math.min(...xs) + rec.len * 2), (Hpx - 40) / (Math.max(...zs) - Math.min(...zs) + rec.len * 2), S);
    const px = x => Wpx / 2 + (x - cx) * sc, pz = z => (Hpx + 30) / 2 - (z - cz) * sc;
    const step = Math.max(1, Math.round(rec.fr.length / 90));
    for (let f = 0; f < rec.fr.length; f += step) {
      const img = new Uint8Array(Wpx * Hpx * 3); img.fill(0); for (let i = 0; i < Wpx * Hpx; i++) { img[i * 3] = 120; img[i * 3 + 1] = 125; img[i * 3 + 2] = 132; }
      const put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= Wpx || y >= Hpx) return; const i = (y * Wpx + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; };
      const dot = (x, y, rad, c) => { for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (a * a + b * b <= rad * rad) put(x + a, y + b, c); };
      // the way (or the moves: forward white, back yellow)
      const ways = Array.isArray(rec.way[0]) ? [{ dir: 1, p: rec.way }] : rec.way;
      for (const m of ways) for (const q of m.p) dot(px(q[0]), pz(q[1]), 0, m.dir > 0 ? [235, 235, 225] : [250, 215, 60]);
      // the track so far
      for (let k = 0; k <= f; k += 2) dot(px(rec.fr[k][0]), pz(rec.fr[k][1]), 0, [60, 200, 255]);
      const fr = rec.fr[f], hits = fr[4];
      // the car: a rotated rectangle, the front darker; its front wheels
      const s = Math.sin(fr[2]), c = Math.cos(fr[2]), hl = rec.len / 2, hw = rec.wid / 2;
      const X0 = px(fr[0]), Y0 = pz(fr[1]), rr = (hl + hw) * sc + 2;
      for (let y = Y0 - rr; y <= Y0 + rr; y++) for (let x = X0 - rr; x <= X0 + rr; x++) {
        const wx = (x - X0) / sc, wz = -(y - Y0) / sc, al = wx * s + wz * c, lt = wx * c - wz * s;
        if (Math.abs(al) <= hl && Math.abs(lt) <= hw) put(x, y, al > hl * .55 ? [150, 20, 20] : [215, 45, 40]);
      }
      // the animals (brown)
      for (const a of fr[5] || []) dot(px(a[0]), pz(a[1]), Math.max(2, Math.round(sc * 1.4)), [120, 70, 30]);
      // cones (orange; red once hit)
      for (const q of rec.cones) dot(px(q[0] + .5), pz(q[1] + .5), Math.max(1, Math.round(sc * .6)), [255, 130, 30]);
      // a bar on the top: which exercise, how far through
      for (let x = 0; x < Wpx * f / rec.fr.length; x++) for (let y = 0; y < 6; y++) put(x, y, hits ? [230, 40, 40] : [80, 220, 90]);
      fs.writeFileSync(path.join(dir, String(n++).padStart(5, '0') + '.ppm'), Buffer.concat([Buffer.from(`P6 ${Wpx} ${Hpx} 255\n`), Buffer.from(img)]));
    }
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '20', '-i', path.join(dir, '%05d.ppm'), '-vf', 'split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse', out]);
}

if (MODE === 'eval') {   // a look inside (debugging): node tools/cones.mjs eval 'JS' …
  const b = await open(), pg = await page(b);
  for (const js of process.argv.slice(3)) { try { console.log('=>', JSON.stringify(await pg.evaluate(js))); } catch (e) { console.log('[error]', e.message); } }
  await b.close();
}
