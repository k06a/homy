// The driving arena: driver algorithms head to head on test stands, all on the one physics of the game (Drive.phys).
//   node tools/arena.mjs board            every driver × every stand: a table per stand and the leaderboard; tmp/arena.json
//   node tools/arena.mjs test             the driver of the game through every stand against tools/arena.limits.json (CI)
//   node tools/arena.mjs eval 'JS' …      a look inside
//   ST=hairpins,street DR=pilot,mpc KIND=car WHY=1   which stands, which drivers, which vehicle, where the hits were
// The stands and the drivers are in tools/arena.lib.mjs: add a driver there (ARENA.drivers.<name>) and it is in the next board.
// Turning round and parking in tight places have courses of their own: tools/escape.mjs (planners head to head), tools/cones.mjs.
// Deterministic: the same steps of 1/60 s, the same car, the same stands; a run twice gives the same numbers.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
import { lib } from './arena.lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODE = process.argv[2] || 'board', sleep = ms => new Promise(r => setTimeout(r, ms));
export const STANDS = (process.env.ST || 'hairpins,street,esses,slope,humps,obstacle,house').split(',');
const DRIVERS = (process.env.DR || 'bare,pilot,profile,stanley,mpc').split(','), KIND = process.env.KIND || 'car';

async function page() {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=320,240'] });
  const pg = await (await browser.createBrowserContext()).newPage(); await pg.setViewport({ width: 320, height: 240 });
  pg.on('pageerror', e => console.log('[pageerror]', e.message));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(2000);
  await pg.evaluate((P) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, TOWN);
  await pg.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(2000);
  await pg.evaluate(() => G.Game.play()); await pg.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(3000);
  await pg.waitForFunction(() => { const s = G.Walk.w.meta.spawn; return [[90, 170], [-90, -170], [90, -170], [-90, 170], [0, 170], [0, -170]].every(q => G.Town.loaded(s.x + q[0], s.z + q[1])); }, { timeout: 60000, polling: 500 }).catch(() => console.log('(land not loaded)'));
  await pg.evaluate(() => { G.Walk.update = () => {}; G.Town.update = () => {}; window.requestAnimationFrame = () => 0; return 1; });   // nothing else moves or draws: only the stands step the world
  await pg.evaluate(lib);
  return [browser, pg];
}
const num = (v, n = 5, d = 1) => v.toFixed(d).padStart(n);
const row = r => `  ${r.driver.padEnd(9)} ${r.done ? 'done' : 'FAIL'}  t ${num(r.t)} s  hits ${String(r.hits).padStart(2)}  broke ${String(r.broke).padStart(2)}  brush ${String(r.brush).padStart(2)}  dev ${num(r.dev, 4)}  off ${num(r.off, 4)} s  air ${num(r.air, 4, 2)} s  jolt ${num(r.jolt, 4)} (${num(r.gz, 4)} g)  top ${num(r.vmax, 4)}  think ${num(r.think, 6, 0)}k  score ${num(r.score, 7)}  (${r.wall} ms${r.plans ? `, ${r.plans} plans ${Math.round(r.plan)} ms` : ''})`;

if (MODE === 'board' || MODE === 'test') {
  const [b, pg] = await page(), drivers = MODE === 'test' ? ['bare', 'pilot'] : DRIVERS, R = [];
  for (const st of STANDS) { console.log(st); for (const dr of drivers) { const r = await pg.evaluate((st, dr, kind) => ARENA.run(st, dr, { kind }), st, dr, KIND); R.push(r); console.log(row(r)); if (r.why && process.env.WHY) console.log('      ' + r.why.slice(0, 8).join(' | ')); } }
  await b.close();
  if (MODE === 'test') {
    // a ratchet: the driver of the game may not do worse on any stand than the numbers written down (a better driver lowers them)
    const LIM = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'arena.limits.json'), 'utf8')); let bad = 0;
    for (const r of R) { const l = (LIM[r.driver] || {})[r.stand]; if (!l) continue; const why = [l.done && !r.done && 'not done', r.broke > (l.broke || 0) && `broke ${r.broke} > ${l.broke || 0}`, r.hits > l.hits && `hits ${r.hits} > ${l.hits}`, r.score > l.score && `score ${r.score} > ${l.score}`, l.think != null && r.think > l.think && `think ${r.think}k > ${l.think}k`].filter(Boolean); if (why.length) { bad++; console.log('FAIL ' + r.stand + ': ' + why.join(', ')); } }
    console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
  }
  const tot = Object.fromEntries(drivers.map(d => [d, { score: 0, done: 0, hits: 0, wins: 0, t: 0 }]));
  for (const st of STANDS) { const rs = R.filter(r => r.stand === st), best = Math.min(...rs.map(r => r.score)); for (const r of rs) { const T = tot[r.driver]; T.score += r.score; T.done += r.done; T.hits += r.hits; T.t += r.t; if (r.score === best) T.wins++; } }
  const order = drivers.slice().sort((a, c) => tot[a].score - tot[c].score);
  console.log('\nleaderboard (' + KIND + ')'); order.forEach((d, i) => { const T = tot[d]; console.log(`${i + 1}. ${d.padEnd(9)} score ${num(T.score, 8)}  done ${T.done}/${STANDS.length}  hits ${String(T.hits).padStart(2)}  time ${num(T.t, 6)} s  stands won ${T.wins}`); });
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'tmp', 'arena.json'), JSON.stringify({ kind: KIND, order, tot, R }, null, 1));
}
if (MODE === 'eval') {
  const [b, pg] = await page();
  for (const js of process.argv.slice(3)) { try { console.log('=>', JSON.stringify(await pg.evaluate(js))); } catch (e) { console.log('[error]', e.message); } }
  await b.close();
}
