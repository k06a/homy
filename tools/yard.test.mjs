// Nothing of a yard stands on a way of the lot: node tools/yard.test.mjs
// The lot keeps ways over its ground: the path from the gate to the front door, the driveway of the garage, the ground before the
// garden door and before the door of every outbuilding, the way through the back gate. Whatever is set down in the yard, by the plan
// (benches, lanterns, the things of a terrace) or scattered over the lawn (a swing, a sandbox, a dog house), and the kennel of the
// dog of a new home (Fauna.starter) stand off them: one rule, yardWay / yardFree of src/game/45_furnish.js over meta.ways of
// src/game/40_house.js.
// The built game in headless Chrome, nobody enters a world: for every seed the lot of the start screen is made and furnished as
// Game.enter does it, and looked at with rules of the test's own (the ways are found from the blocks and the doors, not from
// meta.ways, so another build can be judged: GAME=<another checkout> prints its numbers and fails on nothing):
//   1. no cell of a thing of the yard lies on a way;
//   2. the record covers the ways the test finds (meta.ways holds every such cell);
//   3. the kennel: every place of the front yard that the rule of the yard calls free for it is off the ways, and most lots have
//      such a place by the porch.
//   SEEDS=1,2,3 another list of seeds (one more seed is drawn by every run, printed to be run again)
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.GAME || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OTHER = !!process.env.GAME;
const drawn = 1 + Math.floor(Math.random() * 1e9);
const SEEDS = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : [20261129, 538604872, 90210, 7, 42, 1234, 5150, 777777, 31337, 2718281, 16180339, 99, drawn];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(), bad = []; await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => { bad.push(`page error ${e.message}`); });
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(2000);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(1000);
const tot = { lots: 0, things: 0, on: 0, miss: 0, den: 0, denOn: 0, noDen: 0 };
for (let n = 0; n < SEEDS.length; n++) {
  const seed = SEEDS[n], opt = { type: 'any', extras: n % 4 === 3 ? ['furnish'] : ['garage', 'furnish'], yard: n % 3 === 2 ? ['flowers'] : ['terrace', 'flowers'], water: [['pool', 'pond'], ['pond'], ['pool'], []][n % 4],
    outs: n % 5 === 4 ? [] : ['shed', 'hut', 'bath', 'green', 'gazebo', 'glass'].filter((k, i) => (seed >> i & 1) || n % 2 === 0), lot: 2 + n % 5, area: 1 + n % 4, garden: 2, site: ['forest'], biome: 'any' };
  const r = await page.evaluate((seed, opt) => {
    Object.assign(G.P, opt); const b = G.UIStart.make(seed, seed % 1000003 + 1), w = b.world, m = w.meta, GY = m.spawn.y, pl = m.plan; G.dbg.furnishWorld(w, b.PP);
    const px = Math.floor(m.spawn.x), key = (x, z) => z * w.sx + x, way = new Map(), put = (x0, z0, x1, z1, who) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x >= 0 && z >= 0 && x < w.sx && z < w.sz && !way.has(key(x, z))) way.set(key(x, z), who); };
    // the ways, by the test's own reading of the lot: the path to the front door, the paving of the driveway (its concrete, by the
    // palette), the ground before each door that opens to the yard, the way through the back gate
    put(px - 3, 0, px + 3, m.oz - 1, 'the path to the front door');
    for (let z = 0; z < m.oz; z++) for (let x = 0; x < w.sx; x++) { const id = w.get(x, GY - 1, z), c = id && w.pal[id]; if (c && c[0] === G.MAT.concrete && c[1] === '#b3b1aa') put(x, z, x, z, 'the driveway'); }
    if (pl.gdoor) put(m.ox + pl.gdoor.x, m.oz + pl.D + 1, m.ox + pl.gdoor.x + pl.gdoor.w - 1, m.oz + pl.D + 3, 'the ground before the garden door');
    for (const d of m.doors || []) for (const o of m.outs || []) if (d[2] === GY + 1 && d[3] === o.z0 && d[1] >= o.x0 && d[1] <= o.x1) { const it = G.Lib.get(d[0]); put(d[1], o.z0 - 4, d[1] + (it ? it.model.cw : 5) - 1, o.z0 - 1, 'the ground before the door of the ' + o.k); }
    if (m.back != null) put(m.back - 2, w.sz - 8, m.back + 2, w.sz - 1, 'the way through the back gate');
    const out = { things: 0, on: [], miss: [], ways: way.size, rec: (m.ways || []).length, den: 0, denOn: 0, law: !!G.dbg.yardFree };
    for (const i of w.insts) {
      if (!i || i.inside || /^(door|gate)/.test(i.it.id) || i.y < GY - 1 || i.y > GY + 1) continue; out.things++;
      let who = null; G.dbg.maskCells(i.it, i.r, (a, b, c) => { who = who || way.get(key(i.x + a, i.z + c)); }, i.h);
      if (who) out.on.push(i.it.id + ' at ' + [i.x, i.z] + ' on ' + who);
    }
    if (m.ways) for (const [k, who] of way) { const x = k % w.sx, z = (k - x) / w.sx; if (!m.ways.some(a => x >= a[0] && x <= a[2] && z >= a[1] && z <= a[3])) { out.miss.push(who + ' at ' + [x, z]); if (out.miss.length > 3) break; } }
    // the kennel by the porch (Fauna.starter draws it from this rectangle); in another build, by the rule it had: cells free of blocks and things
    const kn = G.Lib.byId.dog_house, cw = kn ? kn.model.cw : 5, cd = kn ? kn.model.cd : 5;
    if (kn) for (let z = 4; z <= 17; z++) for (let x = px - 12; x <= px + 16; x++) {
      if (!(G.dbg.yardFree ? G.dbg.yardFree(w, m, GY, x, z, cw, cd) : w.get(x, GY - 1, z) && w.canPlace(kn, x, GY, z, 2, 0))) continue; out.den++;
      let on = 0; for (let c = 0; c < cd && !on; c++) for (let a = 0; a < cw && !on; a++) if (way.has(key(x + a, z + c))) on = 1; out.denOn += on;
    }
    w.free(); return out;
  }, seed, opt);
  tot.lots++; tot.things += r.things; tot.on += r.on.length; tot.miss += r.miss.length; tot.den += r.den; tot.denOn += r.denOn; if (!r.den) tot.noDen++;
  if (process.env.V) console.log(`  ${seed}: ${r.things} things of the yard, ${r.on.length} on a way; ${r.ways} cells of ways, ${r.rec} in the record; the kennel has ${r.den} places, ${r.denOn} of them on a way`);
  if (OTHER) { for (const q of r.on) console.log(`  ${seed}: ${q}`); continue; }
  if (!r.law) bad.push(`${seed}: the game has no rule of the yard (yardFree)`);
  if (!r.rec) bad.push(`${seed}: the lot keeps no record of its ways (meta.ways)`);
  for (const q of r.on) bad.push(`${seed}: ${q}`);
  for (const q of r.miss) bad.push(`${seed}: the record of the ways does not hold ${q}`);
  if (r.denOn) bad.push(`${seed}: ${r.denOn} of the ${r.den} places the rule of the yard gives the kennel lie on a way`);
}
await browser.close();
if (!OTHER && tot.noDen * 2 > tot.lots) bad.push(`the kennel has no place by the porch in ${tot.noDen} of ${tot.lots} lots: the rule leaves the dog without it`);
if (!OTHER && tot.things < tot.lots * 5) bad.push(`only ${tot.things} things in ${tot.lots} yards: the rule empties the yard, or the test looks at nothing`);
const sum = `${tot.lots} lots (the seed drawn: ${drawn}), ${tot.things} things of the yard, ${tot.on} on a way; the kennel has ${tot.den} places by the porch, ${tot.denOn} of them on a way, ${tot.noDen} lots with none`;
console.log(bad.length ? 'FAILED:\n  ' + bad.slice(0, 40).join('\n  ') + '\n' + sum : (OTHER ? 'the other build: ' : 'ok: nothing of a yard stands on a way of its lot: ') + sum);
process.exit(bad.length ? 1 : 0);
