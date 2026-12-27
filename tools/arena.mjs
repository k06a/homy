// The driving arena: driver algorithms head to head on test stands, all on the one physics of the game (Drive.phys).
//   node tools/arena.mjs board            every driver × every stand: a table per stand and the leaderboard; tmp/arena.json
//   node tools/arena.mjs test             the driver of the game through every stand against tools/arena.limits.json (CI)
//   node tools/arena.mjs eval 'JS' …      a look inside
//   node tools/arena.mjs train            the school: the numbers of the driver of the game bred on the stands (see below); tmp/train.json
//   VR=3                                   a variant of the stands (other radii, places, paces, timing; 0: as written)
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
import { GENES, KEYS, cma, toX, toG } from './arena.genes.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODE = process.argv[2] || 'board', sleep = ms => new Promise(r => setTimeout(r, ms));
export const STANDS = (process.env.ST || 'hairpins,street,esses,slope,humps,obstacle,house,walkers,leader,cross,oncoming').split(',');
const ARENA_MOVING = ['walkers', 'leader', 'cross', 'oncoming'];
const DRIVERS = (process.env.DR || 'bare,pilot,profile,stanley,mpc').split(','), KIND = process.env.KIND || 'car';

async function page() {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=320,240'] });
  const pg = await (await browser.createBrowserContext()).newPage(); await pg.setViewport({ width: 320, height: 240 });
  pg.on('pageerror', e => console.log('[pageerror]', e.message));
  await pg.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html'))); await pg.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(2000);
  await pg.evaluate((P) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, TOWN);
  await pg.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(2000);
  await pg.evaluate(() => G.Game.play()); await pg.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(3000);
  // the land under the stands (the ways of arena.lib.mjs; the streamer keeps no more than 12 columns round the start): over cells of land that is not there a stand's humps are not met as they are built, and the
  // same car jumps .37 s instead of .1 s. The streamer is asked for it by hand (the view of a small page ends before it).
  // And the ring of columns is held wide: it draws in to what the eye can tell in the picture (lodC, 96 at the start, 67 in this small one), and
  // where the land came later than that the corners of the stands (211 cells off) never came at all.
  const near = await pg.evaluate(async ms => {
    Object.defineProperty(G.Walk.w, 'lodC', { get: () => 120, set() {}, configurable: true });
    const w = G.Walk.w, s = w.meta.spawn, t = performance.now(), all = () => { for (let z = -168; z <= 168; z += 8) for (let x = -128; x <= 112; x += 8) if (!G.Town.loaded(s.x + x, s.z + z)) return false; return true; };
    let ok = false; while (!(ok = all()) && performance.now() - t < ms) { w.update(s.x, s.y, s.z, 280, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } return ok ? Math.round(performance.now() - t) : -1;
  }, process.env.GITHUB_ACTIONS ? 900000 : 240000);
  if (near < 0) { console.log('the land under the stands did not come in time'); await browser.close(); process.exit(1); } console.log('land in ' + near + ' ms');
  await pg.evaluate(() => { G.Walk.update = () => {}; G.Town.update = () => {}; window.requestAnimationFrame = () => 0; return 1; });   // nothing else moves or draws: only the stands step the world
  await pg.evaluate(lib);
  return [browser, pg];
}
const num = (v, n = 5, d = 1) => v.toFixed(d).padStart(n);
const row = r => `  ${r.driver.padEnd(9)} ${r.done ? 'done' : 'FAIL'}  t ${num(r.t)} s  hits ${String(r.hits).padStart(2)}  broke ${String(r.broke).padStart(2)}  brush ${String(r.brush).padStart(2)}${r.ran || r.bump || r.close ? `  RAN ${r.ran} BUMP ${r.bump} close ${r.close}` : ''}  dev ${num(r.dev, 4)}  off ${num(r.off, 4)} s  air ${num(r.air, 4, 2)} s  jolt ${num(r.jolt, 4)} (${num(r.gz, 4)} g)  top ${num(r.vmax, 4)}  think ${num(r.think, 6, 0)}k  score ${num(r.score, 7)}  (${r.wall} ms${r.plans ? `, ${r.plans} plans ${Math.round(r.plan)} ms` : ''})`;

if (MODE === 'board' || MODE === 'test') {
  const [b, pg] = await page(), drivers = MODE === 'test' ? ['bare', 'pilot'] : DRIVERS, R = [];
  for (const st of STANDS) { console.log(st); for (const dr of drivers) { const r = await pg.evaluate((st, dr, kind, vr) => { try { return ARENA.run(st, dr, { kind, vr }); } catch (e) { return { none: e.message }; } }, st, dr, KIND, +(process.env.VR || 0)); if (r.none) { console.log('  ' + dr.padEnd(9) + ' ' + r.none); continue; } R.push(r); console.log(row(r)); if (r.why && process.env.WHY) console.log('      ' + r.why.slice(0, 8).join(' | ')); } }
  await b.close();
  if (MODE === 'test') {
    // a ratchet: the driver of the game may not do worse on any stand than the numbers written down (a better driver lowers them)
    const LIM = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'arena.limits.json'), 'utf8')); let bad = 0;
    for (const r of R) { const l = (LIM[r.driver] || {})[r.stand]; if (!l) continue; const why = [l.done && !r.done && 'not done', r.ran > 0 && `people run over ${r.ran}`, r.bump > 0 && `vehicles run into ${r.bump}`, r.broke > (l.broke || 0) && `broke ${r.broke} > ${l.broke || 0}`, r.hits > l.hits && `hits ${r.hits} > ${l.hits}`, r.score > l.score && `score ${r.score} > ${l.score}`, l.think != null && r.think > l.think && `think ${r.think}k > ${l.think}k`].filter(Boolean); if (why.length) { bad++; console.log('FAIL ' + r.stand + ': ' + why.join(', ')); } }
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

// ---- the school ----
// What is bred: the genes of tools/arena.genes.mjs (the pace and the caution PILOT_PACE, the wheel PILOT_CTL), one set for every driver of
// every kind of vehicle. How: the separable CMA evolution strategy from the numbers the game has now. A generation: LAMBDA sets, each
// driven (Pilot.go) through every stand by the kinds of this generation on variants of the stands drawn for it (the same for the whole
// generation, so the sets are compared on the same ground: common random numbers), the fitness the sum of the scores. The variants change
// every generation: a set that only fits one radius or one timing does not last. In the end the mean of the search is examined against
// the numbers of the game on variants no generation saw, by every kind, and passes only if its total is lower and it is no worse in
// anything that is a harm (people run over, vehicles run into, kerbs hit, stands not finished). Deterministic: SEED.
//   GENS=20 LAMBDA=12 PAR=3 KINDS=car,tractor,car_van,car_fire LONG=car_bus SEED=1 node tools/arena.mjs train
if (MODE === 'train') {
  const GENS = +(process.env.GENS || 20), LAMBDA = +(process.env.LAMBDA || 12), PAR = +(process.env.PAR || 3), KINDS = (process.env.KINDS || 'car,tractor,car_van,car_fire').split(','), LONG = (process.env.LONG || 'car_bus').split(',').filter(Boolean), EXAM = +(process.env.EXAM || 4);
  let seed = (+(process.env.SEED || 1) * 2654435761) >>> 0; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pages = []; for (let i = 0; i < PAR; i++) pages.push(await page());
  const base = await pages[0][1].evaluate(() => ({ pace: Object.assign({}, G.Pilot.pace), ctl: Object.assign({}, G.Pilot.ctl) }));
  const full = g => ({ pace: Object.assign({}, base.pace, g.pace), ctl: Object.assign({}, base.ctl, g.ctl) });
  // sets × jobs over the pages: every set meets every job
  const evalAll = async (sets, jobs, drv) => { const out = new Array(sets.length), q = sets.map((_, i) => i); await Promise.all(pages.map(async ([, pg]) => { while (q.length) { const i = q.shift(); out[i] = await pg.evaluate((g, jobs, drv) => ARENA.fit(g, jobs, drv), sets[i], jobs, drv || 'pilot'); } })); return out; };
  const sum = R => { const T = { score: 0, fail: 0, hits: 0, ran: 0, bump: 0, t: 0, n: 0 }; for (const r of R) if (r) { T.score += r[0]; T.fail += 1 - r[1]; T.hits += r[2]; T.ran += r[3]; T.bump += r[4]; T.t += r[5]; T.n++; } return T; };
  const line = (n, T) => `${n.padEnd(8)} score ${num(T.score, 9)}  not done ${String(T.fail).padStart(2)}  kerbs ${String(T.hits).padStart(3)}  people ${String(T.ran).padStart(2)}  vehicles ${String(T.bump).padStart(2)}  time ${num(T.t, 7)} s  (${T.n} runs)`;
  // START=tmp/train.json: go on from where a training stopped (its mean, its steps); with GENS=0 only the examination of that mean
  const from = process.env.START ? JSON.parse(fs.readFileSync(process.env.START, 'utf8')) : null;
  const S = cma(KEYS.length, from && from.x || toX(base), from && from.sigma || +(process.env.SIGMA || .12), LAMBDA, rnd), hist = [], t0 = Date.now(); if (from && from.C) S.C = from.C;
  for (let g = 0; g < GENS; g++) {
    const g0 = g + (from && from.hist ? from.hist.length : 0), kinds = [KINDS[g0 % KINDS.length], KINDS[(g0 * 2 + 1) % KINDS.length]].filter((k, i, a) => a.indexOf(k) === i), vrs = [g0 * 2 + 1, g0 * 2 + 2], jobs = [];
    for (const st of STANDS) for (const k of kinds) for (const vr of vrs) jobs.push([st, k, vr]);
    const X = S.ask(), sets = [...X.map(x => full(toG(x))), full(toG(S.mean)), base], R = await evalAll(sets, jobs), F = R.map(r => sum(r).score);
    S.tell(X, F.slice(0, LAMBDA)); const best = Math.min(...F.slice(0, LAMBDA));
    hist.push({ gen: g + 1, kinds, best, mean: F[LAMBDA], base: F[LAMBDA + 1], sigma: S.sigma });
    console.log(`gen ${String(g + 1).padStart(2)}  ${kinds.join('+').padEnd(18)} best ${num(best, 8)}  mean ${num(F[LAMBDA], 8)}  the game ${num(F[LAMBDA + 1], 8)}  σ ${S.sigma.toFixed(3)}  ${((Date.now() - t0) / 60000).toFixed(1)} min`);
    fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'tmp', 'train.json'), JSON.stringify({ hist, mean: toG(S.mean), x: S.mean, sigma: S.sigma, C: S.C }, null, 1));
  }
  // the examination: variants nobody trained on (1001 …), every kind, and the stands as written (0)
  // (LONG: the longest kinds, a bus: only the stands with others on the move; on the tight stands laid out for it a bus spends a minute
  // of the machine a run in the manoeuvre planner, which no number bred here changes)
  const jobs = []; for (const st of STANDS) for (const k of [...KINDS, ...(ARENA_MOVING.includes(st) ? LONG : [])]) for (const vr of [0, ...Array.from({ length: EXAM }, (_, i) => 1001 + i)]) jobs.push([st, k, vr]);
  const won = full(toG(S.mean)), [Rb, Rw] = await evalAll([base, won], jobs), [Bb, Bw] = await evalAll([base, won], jobs.filter(j => ARENA_MOVING.includes(j[0])), 'bare'), Tb = sum(Rb), Tw = sum(Rw), Ub = sum(Bb), Uw = sum(Bw);
  console.log('\nthe examination (variants never trained on, ' + KINDS.join(', ') + ')'); console.log(line('the game', Tb)); console.log(line('trained', Tw)); console.log('Pilot.drive alone, the stands with others on the move'); console.log(line('the game', Ub)); console.log(line('trained', Uw));
  for (const st of STANDS) { const f = R => sum(R.filter((_, i) => jobs[i][0] === st)); console.log('  ' + st.padEnd(9) + ' the game ' + num(f(Rb).score, 8) + '   trained ' + num(f(Rw).score, 8)); }
  const pass = Tw.score < Tb.score && Tw.ran <= Tb.ran && Tw.bump <= Tb.bump && Tw.hits <= Tb.hits && Tw.fail <= Tb.fail && Uw.ran <= Ub.ran && Uw.bump <= Ub.bump;
  console.log(pass ? '\nPASSED: ' + (100 - Tw.score / Tb.score * 100).toFixed(1) + '% better' : '\nNOT PASSED: the numbers of the game stay');
  console.log('PILOT_PACE', JSON.stringify(won.pace).replace(/"/g, '')); console.log('PILOT_CTL', JSON.stringify(won.ctl).replace(/"/g, ''));
  fs.writeFileSync(path.join(ROOT, 'tmp', 'train.json'), JSON.stringify({ pass, hist, won, base, x: S.mean, sigma: S.sigma, C: S.C, exam: { game: Tb, trained: Tw, bareGame: Ub, bareTrained: Uw } }, null, 1));
  for (const [b] of pages) await b.close();
}
