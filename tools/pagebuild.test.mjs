// Nothing is built on the main thread: node tools/pagebuild.test.mjs   (UPDATE=1 writes the list anew, ADD=1 adds what this run saw)
// The page draws and asks; the generator, the plans, the models and the meshes belong to the workers. Until the last of them has moved,
// the makers the page still runs are a debt written down by name (tools/pagebuild.known.json), and the debt only shrinks:
// 1. the watch is on from the first second of the page (Perf.hook: the makers are found by their names, Perf.built charges each with
//    its own time), a world is begun with workers, the player drives and flies (the scenarios of ?perf);
// 2. a module whose makers built SEEN ms or more on the page and that is not in the list fails the test: a new build has come to the
//    main thread. The list names modules, not members: which member of a module is charged (Vill.make or the Vill.grow it calls)
//    depends on where a millisecond falls, and two runs of one build named different members;
//    A pause of the machine inside a short call looks the same for once (Drive.body, which places a point, was charged with 18 ms, and
//    Field.block, which numbers a plot, with 8 in the next run). A build comes again and a pause does not: the modules that are not
//    in the list are looked for in a second run on a new page, and only one that both runs saw fails;
// 3. a module of the list that the run did not see is named (not a failure: a world may not hold its kind), so that the list is cut
//    when its work has gone to a worker (UPDATE=1 after three runs that did not see it).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), KNOWN = path.join(ROOT, 'tools/pagebuild.known.json');
const SEEN = 8, SEC = +(process.env.SEC || 20);   // ms: less than this in a whole run may be a pause of the machine inside a short call
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
const html = process.env.PAGE || path.join(ROOT, 'index.html');
const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }); r.end(fs.readFileSync(html)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); srv.unref();
const errs = [];
// one run on a page of its own: what the page made, by member (all) and by module (mods), and the stack of the first long call (st)
async function look() {
  const box = await browser.createBrowserContext(), page = await box.newPage();   // (a storage of its own: a second page of one browser finds the world of the first and has no start screen)
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
  // the page is served isolated, as the site serves it: shared memory, the kernels on threads of their own (a file:// page keeps them on
  // the main thread and makes a frame every two seconds)
  await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('!!(window.G && G.UIStart && G.UIStart.demo)', 'the start screen');
  const n = await ev('G.Perf.hook(), G.Perf.mdN');
  assert.ok(n > 100, `the watch is on before the world: ${n} makers`);
  const rs = await page.evaluate(sec => G.Perf.run(['drive', 'flight'], { sec }), SEC);
  assert.ok(await ev('G.LodPool.ok && !!G.Walk.w.pid'), 'the game runs with workers');
  assert.ok(rs.length === 2 && rs.every(r => !r.skip && r.frames > 5), 'the player drove and flew: ' + JSON.stringify(rs.map(r => [r.name, r.frames, r.skip])));
  pass(`a world with workers, a drive and a flight of ${SEC} s each (${rs.map(r => r.frames + ' frames').join(', ')})`);
  const all = await ev('G.Perf.madeList(G.Perf.md)'), st = Object.fromEntries(await ev('[...G.Perf.md].map(e => [e[0], e[1].st[0] || ""])'));
  const mods = new Map(); for (const e of all) { const m = e[0].split('.')[0], o = mods.get(m) || mods.set(m, { ms: 0, top: e[0] }).get(m); o.ms += e[2] + e[3]; }
  await box.close();
  return { all, st, mods, seenM: [...mods].filter(e => e[1].ms >= SEEN).map(e => e[0]) };
}
try {
  const { all, st, mods, seenM } = await look();
  const seen = all.filter(e => e[2] + e[3] >= SEEN), sum = seen.reduce((a, e) => a + e[2] + e[3], 0), inF = seen.reduce((a, e) => a + e[2], 0);
  for (const e of seen) console.log(`   ${String(Math.round(e[2])).padStart(6)} ms in frames ${String(Math.round(e[3])).padStart(6)} beside  longest ${String(e[4]).padStart(7)}  ×${String(e[1]).padEnd(5)} ${e[0]}`);
  let K = fs.existsSync(KNOWN) ? JSON.parse(fs.readFileSync(KNOWN, 'utf8')) : { modules: [] };
  if (process.env.UPDATE || process.env.ADD) {
    K = { 'what this is': 'the makers the page still runs although workers live (tools/pagebuild.test.mjs): a debt, the list only shrinks', modules: [...new Set([...(process.env.ADD ? K.modules : []), ...seenM])].sort() };
    fs.writeFileSync(KNOWN, JSON.stringify(K, null, 1) + '\n'); console.log(`   the list is written: ${K.modules.length} modules`);
  }
  const known = new Set(K.modules), once = seenM.filter(m => !known.has(m)), again = once.length ? (await look()).seenM : [], fresh = once.filter(m => again.includes(m)), gone = K.modules.filter(k => !seenM.includes(k));
  for (const m of once) if (!fresh.includes(m)) console.log(`   ${mods.get(m).top} ${Math.round(mods.get(m).ms)} ms in the first run and nothing in the second: a pause, not a build`);
  assert.ok(!fresh.length, 'a build has come to the main thread that was not there: ' + fresh.map(m => `${mods.get(m).top} ${Math.round(mods.get(m).ms)} ms (${st[mods.get(m).top]})`).join(' | '));
  pass(`no module builds on the page that the list does not name (${seenM.length} of the ${K.modules.length} listed were seen: ${Math.round(sum)} ms on the main thread, ${Math.round(inF)} of them inside frames)`);
  if (gone.length) console.log(`   listed and not seen in this run (cut them when their work has gone to a worker): ${gone.join(', ')}`);
  assert.deepEqual(errs, [], 'no page errors');
  pass('no page errors');
} finally { await browser.close(); }
