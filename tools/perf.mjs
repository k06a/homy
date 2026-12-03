// The scripted performance scenarios of the game (PERF_SCEN in src/game/98_perf.js) in headless Chrome, one build or two by turns.
//   node tools/perf.mjs [html]                         one build (default index.html): the report of each scenario
//   node tools/perf.mjs base.html head.html            A/B: the two builds run by turns on this machine, REP turns each, then compared;
//                                                      a scenario with a suspicion gets more turns until TURNS settle it (perf.lib.mjs)
// Env: SCEN (comma list, default all), REP (turns per build, 2), TURNS (turns of each build a verdict needs, 8), SEC (seconds per scenario, the scenario's own by default), SEED,
//   NODRAW (default 1: the draws are counted but not drawn; software WebGL would take seconds per frame and hide the CPU side),
//   SCEN=gpu NODRAW=0 (what the drawing of each system costs, Perf.gpu: only by name, and the frames must really be drawn; GPU_REP turns,
//   12 by default; here the card is software, so the shares are a hint and the numbers of a real device come from ?perf=gpu on it),
//   PROF=1 (a CPU profile of the main thread and the workers per scenario: the top functions go into the report), OUT (tmp/perf),
//   A / B (names of the two builds in the table), JSON=1 (print the folded result as JSON at the end),
//   CORES (the cores the page is told it has: LodPool makes cores/2 - 1 workers), PRE (JS run in the page before the scenarios: an experiment, a stub, a probe), POST (JS whose value is printed after them).
// Writes OUT/runs.json (every report), OUT/summary.md (the table), OUT/result.json (folded + comparison). Exit 3 when head is slower.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fold, ab, markdown, overBudget, again, TURNS as TURNS0 } from './perf.lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmls = process.argv.slice(2).filter(a => !a.startsWith('-')); if (!htmls.length) htmls.push(path.join(ROOT, 'index.html'));
const REP = +(process.env.REP || 2), OUT = process.env.OUT || path.join(ROOT, 'tmp/perf'), NODRAW = process.env.NODRAW !== '0', SCEN = (process.env.SCEN || '').split(',').filter(Boolean);
const SEC = +(process.env.SEC || 0), SEED = +(process.env.SEED || 0), PROF = !!process.env.PROF, TURNS = +(process.env.TURNS || TURNS0);
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const topOf = prof => { if (!prof) return []; const by = new Map(), self = new Map(); for (const n of prof.nodes) by.set(n.id, n); const dt = prof.timeDeltas;
  for (let i = 0; i < prof.samples.length; i++) { const cf = by.get(prof.samples[i]).callFrame, k = `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[i + 1] ?? 0) / 1000); }
  return [...self].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [k, +v.toFixed(1)]); };

async function once(html, label, scen = SCEN) {
  // (a start that only ran out of time is tried again: tools/perf.lib.mjs again)
  const browser = await again(() => puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, timeout: 90000,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=960,600'] }));
  try {
    const page = await browser.newPage(); await page.setViewport({ width: 960, height: 600 });
    page.on('pageerror', e => console.log(`[${label}] pageerror`, (e.stack || e.message).slice(0, 400)));
    page.on('console', m => { const t = m.text(); if (t.startsWith('[perf]')) console.log(`[${label}] ${t.slice(7)}`); });
    await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
    if (process.env.CORES) await page.evaluateOnNewDocument(c => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => c }), +process.env.CORES);   // more workers than this machine would get (LodPool.init)
    await page.goto('file://' + path.resolve(html));
    for (let i = 0; i < 240 && !await page.evaluate('!!(window.G && G.UIStart && G.UIStart.demo)').catch(() => false); i++) await sleep(500);
    if (!await page.evaluate('!!(G.Perf && G.Perf.run)')) { console.log(`[${label}] this build has no Perf (src/game/98_perf.js)`); return null; }
    if (NODRAW) await page.evaluate(() => {   // count the draws as the game does (Stats), draw nothing
      const g = document.querySelector('canvas').getContext('webgl2'), S = G.Stats;
      g.drawElements = (m, n) => { S.draws++; S.tris += n / 3; }; g.drawArrays = (m, f, n) => { S.draws++; S.tris += n / 3; };
      g.drawElementsInstanced = (m, n, t, o, k) => { S.draws++; S.tris += n / 3 * k; }; g.drawArraysInstanced = (m, f, n, k) => { S.draws++; S.tris += (n - 2) * k; };
    });
    let cdp = null, wks = [];
    if (PROF) {
      cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      await page.exposeFunction('__perfMark', async (k, name) => {
        if (k === 'b') { await cdp.send('Profiler.start'); for (const w of page.workers()) { try { await w.client.send('Profiler.enable'); await w.client.send('Profiler.start'); wks.push(w.client); } catch (e) {} } }
        else { const m = (await cdp.send('Profiler.stop')).profile, ws = []; for (const c of wks) ws.push(await c.send('Profiler.stop').then(r => r.profile).catch(() => null)); wks = [];
          const all = new Map(); for (const p of ws) for (const [f, v] of topOf(p)) all.set(f, (all.get(f) || 0) + v);
          return JSON.stringify({ main: topOf(m), workers: [...all].sort((a, b) => b[1] - a[1]).slice(0, 15) }); }
      });
      await page.evaluate(() => { const P = G.Perf, b = P.begin, e = P.end; P.begin = function (n) { if (n !== 'live') window.__perfMark('b', n); return b.call(this, n); };
        window.__profs = {}; P.end = function () { const r = e.call(this); if (r && r.name !== 'live') window.__profs[r.name] = window.__perfMark('e', r.name); return r; }; });
    }
    if (process.env.PRE) await page.evaluate(process.env.PRE);
    const t0 = Date.now();
    let res = await page.evaluate((names, o) => G.Perf.run(names, o), scen, { sec: SEC || undefined, seed: SEED || undefined, gpu: process.env.GPU_REP ? { rep: +process.env.GPU_REP, settle: 3 } : undefined });
    if (PROF) { const pr = await page.evaluate(async () => { const o = {}; for (const k in window.__profs) o[k] = await window.__profs[k]; return o; }); for (const r of res) if (pr[r.name]) r.prof = JSON.parse(pr[r.name]); }
    // a bench (SCEN=gpu: what the drawing of each system costs, Perf.gpu) has its own report: printed and kept beside the others
    for (const r of res) if (r.bench) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `${r.name}.${label.replace(/\W+/g, '')}.json`), JSON.stringify(r, null, 1));
      for (const [vn, v] of Object.entries(r.views || {})) console.log(`[${label}] ${r.name} · ${vn}: ${v.w}×${v.h}, whole frame ${v.full} ms ± ${v.noise} (${v.timer ? 'GPU timer' : 'wall'}), ${v.draws} draws, ${v.tris} triangles\n` + v.rows.map(x => `    ${x.part.padEnd(38)} ${String(x.ms).padStart(7)} ms` + (x.draws != null ? `  ${x.draws} draws, ${x.tris} triangles` : '')).join('\n')); }
    const env = await page.evaluate(() => ({ build: 0, workers: G.LodPool.ws ? G.LodPool.ws.length : 0, cores: navigator.hardwareConcurrency, q: G.Quality.cur() }));
    env.build = (res.find(r => r.build) || {}).build || 0;
    if (process.env.POST) console.log(`[${label}] POST`, JSON.stringify(await page.evaluate(process.env.POST)));
    console.log(`[${label}] ${res.length} scenarios in ${((Date.now() - t0) / 1000).toFixed(0)} s (build ${env.build}, ${env.workers} workers, ${env.cores} cores)`);
    return { label, html, env, res };
  } finally { await browser.close(); }
}

const labels = htmls.length > 1 ? [process.env.A || 'base', process.env.B || 'head'] : [process.env.B || 'build'];
const all = []; let F, cmp = null, more = {}, turns = REP;
if (htmls.length > 1) {
  let rep = 0;
  const turn = async scen => {   // one turn of each build; by turns: neither build always goes first
    const order = [0, 1], out = [[], []]; if (rep & 1) order.reverse(); rep++;
    for (const i of order) { const r = await once(htmls[i], `${labels[i]} #${rep}`, scen || SCEN); if (r) { out[i] = r.res; all.push(r); } }
    if (scen) console.log(`(turn ${rep} of ${scen.join(', ')}: a suspicion to settle)`);
    return out;
  };
  ({ F, cmp, more, turns } = await ab(turn, { rep: REP, turns: TURNS }));
  if (!all.some(r => r.label.startsWith(labels[0]))) cmp = null;   // (the base has no Perf: nothing to compare with)
} else {
  const runs = [];
  for (let rep = 0; rep < REP; rep++) { const r = await once(htmls[0], `${labels[0]} #${rep + 1}`); if (r) { runs.push(r.res); all.push(r); } }
  F = [fold(runs)];
}
fs.writeFileSync(path.join(OUT, 'runs.json'), JSON.stringify(all, null, 1));
const B = F[F.length - 1];
const md = (cmp ? '' : `Build ${all[0] ? all[0].env.build : '?'}: ${REP} run(s)\n`) + markdown(B, cmp, { a: labels[0], b: labels[labels.length - 1], more, turns: TURNS }) +
  (overBudget(B).length ? '\n\nOver budget (ms/frame, budget): ' + overBudget(B).slice(0, 8).map(o => `${o[0]} ${o[1]} ${o[2].toFixed(2)} > ${o[3]}`).join(' · ') : '');
fs.writeFileSync(path.join(OUT, 'summary.md'), md + '\n');
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ folded: F, cmp, labels, turns, more, env: all.map(r => ({ label: r.label, ...r.env })) }, null, 1));
console.log('\n' + md);
if (process.env.JSON) console.log(JSON.stringify(B));
process.exit(cmp && cmp.verdict === 'worse' ? 3 : 0);
