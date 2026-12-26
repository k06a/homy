// Census of the animals of the streets: how many live round a watcher and how many of them stand on a carriageway, in headless Chrome:
//   node tools/roadlife.test.mjs   (env SEEDS: worlds; SEC: seconds of world time watched at each place; PLACE: only the places whose
//                                   name holds this text; V: what those on a carriageway were doing; GAME: the folder of another
//                                   build to look at, e.g. a checkout of main: its numbers are printed and nothing fails)
// Several worlds; in each the watcher stands on the home street and then in the middle of the nearest settlement, in the daytime, and the
// world runs by itself. Once a second every animal that goes on legs within 100 cells is counted: the ambient ones (Fauna.spawn), the
// residents of lairs, the dogs of the neighbours (Life.dogs) and the dogs the townsfolk walk (Folk.dogs). A carriageway is told by the
// records of the generator (the mask of the plan of a settlement, the roads and tracks of the network, the surface of the home street), never by a
// call of the code under test.
//  1. an animal is on a carriageway only to cross it (a walk across, a flight, the sprint of a hunt): the share of the looks that find
//     one on a carriageway stays under ROAD_SHARE over all the places and under ROAD_PLACE at each (a place has few animals: one chase
//     is a large part of its looks), and nobody stays on one longer than ROAD_STAY seconds in a row (a dog on the leash is where its owner walks: counted and printed with the
//     people on foot, not judged here);
//     and they do cross: over all the places the share stays over ROAD_SEEN (a driver who waits for a dog to cross is a sight to keep);
//  2. no kind crowds a street: at most KIND_MAX ambient animals of one kind and AMBIENT_MAX ambient walkers at once within the radius;
//  3. the world is not emptied: animals are seen at all.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.GAME || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OTHER = !!process.env.GAME;
const WORLDS = [[20261129, { site: ['town'] }], [538604872, { site: ['river', 'forest'] }], [90210, { site: ['lake', 'mount'] }]];
const pick = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : null, SEC = +(process.env.SEC || 60);
const ROAD_SHARE = .12, ROAD_SEEN = .005, ROAD_PLACE = 1 / 3, ROAD_STAY = 20, KIND_MAX = 2, AMBIENT_MAX = 6;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HOUSE = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, trees: 2, fence: 1, furnish: 1, roof: 'any', style: 'any', biome: 'any', town: 1, pets: 1, life: ['pet', 'wild', 'people'] };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const bad = []; let seen = 0, all = 0, allOn = 0;
for (const [seed, P] of WORLDS.filter(w => !pick || pick.includes(w[0]))) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
  page.on('pageerror', e => { bad.push(`${seed}: page error ${e.message}`); });
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...HOUSE, ...P }, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(3000);
  // the places: the sidewalk of the home street, and the middle of the nearest settlement (looked for on a grid round the home)
  const places = await page.evaluate(() => {
    const W = G.Walk, T = W.w.T, p = W.p, out = [['home street at noon', p.x, -3, 12]]; let b = null;
    if (G.Settle.on) for (let r = 400; r <= 6000; r += 400) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a / 16 * 6.2832) * r, z = p.z + Math.sin(a / 16 * 6.2832) * r, s = G.Settle.at(T, x, z); if (s && s.kind != null && (!b || s.kind > b.kind || s.kind === b.kind && Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z))) b = s; }
    if (b) for (const h of [7.5, 12]) out.push([`settlement (kind ${b.kind}, R ${Math.round(b.R)}) at ${h} h`, b.x, b.z, h]);
    return out;
  });
  for (const [name, x, z, hour] of places.filter(q => !process.env.PLACE || q[0].includes(process.env.PLACE))) {
    const S = await page.evaluate(async (x, z, SEC, hour) => {
      const W = G.Walk, w = W.w, T = w.T, p = W.p, SM = { ROAD: 1, LINE: 4, PATH: 5 };
      // a carriageway by the records of the generator
      const drive = (x, z) => {
        const s = G.Settle.on && G.Settle.at(T, x, z), P = s && s.plan;
        if (P && P.m) { const i = Math.round(x - P.ox), j = Math.round(z - P.oz); if (i >= 0 && j >= 0 && i < P.S && j < P.S) { const m = P.m[j * P.S + i]; if (m === SM.ROAD || m === SM.LINE || s.kind === 0 && m === SM.PATH) return true; } }
        const q = T.q; T.q = 0; T.at(x, z); T.q = q; if (T.rd && T.rd !== 5 || T.lk) return true;   // a road or a track of the network, the link road
        const v = T.road(Math.floor(x), Math.floor(z)); return v === 1 || v === 4;   // the asphalt of the home street
      };
      p.fly = true; p.x = x; p.z = z; p.y = Math.max(T.at(Math.floor(x), Math.floor(z)), T.wl) + 12; p.vy = 0;
      const put = () => { p.x = x; p.z = z; p.vy = 0; };
      for (let t = performance.now(); !w._idle && performance.now() - t < 90000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 0)); }
      const S = { st: {}, ppl: 0, pon: 0, all: 0, n: 0, on: 0, by: {}, maxKind: {}, maxAmb: 0, stay: 0, who: '', ex: [] }, run = new Map();
      const one = (c, src, id) => {
        if (Math.hypot(c.x - x, c.z - z) > 100) return 0; const k = src + ' ' + id, b = S.by[k] || (S.by[k] = [0, 0]), on = drive(c.x, c.z) && c.y - Math.max(T.at(c.x, c.z), T.wl) < 3; b[0]++; S.all++;   // (on the way, not on a balcony over it)
        if (c.leash) { if (on) b[1]++; return 1; }   // (on the leash it is where its owner walks: counted, and judged with the people)
        S.n++; if (on) { const e = id + ' ' + (c.em || 'plain') + (c.go ? ' going' : ' still') + (c.goHome ? ' home' : ''); S.st[e] = (S.st[e] || 0) + 1; }
        if (on) { b[1]++; S.on++; const t = (run.get(c) || 0) + 1; run.set(c, t); if (t > S.stay) { S.stay = t; S.who = `${k} at ${Math.round(c.x)}, ${Math.round(c.z)}`; } } else run.delete(c);
        return 1;
      };
      { let bd = 0, be = 99; for (let d = 0; d < 4000; d += 2) { const e = Math.abs(G.Life.hourOf(d) - hour); if (e < be) { be = e; bd = d; } } W.dayT = bd; }   // the hour of the place
      for (let s = 0; s < SEC * 20; s++) {
        W.update(1 / 20); put();
        if (s % 20 === 19) {
          const amb = {}; let na = 0;
          for (const c of G.Fauna.list) { if (c.mv !== 'walk' && c.mv !== 'hop' || c.in || c.aq || c.lg || c.frozen || c.it.meta.animal === undefined) continue;
            const src = c.own ? 'own' : c.hd ? 'herd' : c.home ? 'lair' : 'ambient'; if (one(c, src, c.it.id) && src === 'ambient') { amb[c.it.id] = (amb[c.it.id] || 0) + 1; na++; } }
          for (const d of G.Life.dogs) if (!d.hide) one(d, 'neighbour', d.leash ? 'dog on the leash' : 'dog');
          for (const d of G.Folk.dogs) one(d, 'townsfolk', 'dog on the leash');
          for (const c of G.Folk.list) if (c.ag && !c.hide && !c.on && !c.seat && c.inst && !c.inst.legs && Math.hypot(c.x - x, c.z - z) <= 100) { S.ppl++; if (drive(c.x, c.z)) S.pon++; }   // (the people on foot, for the record: a dog on the leash is where its owner is)
          for (const k in amb) S.maxKind[k] = Math.max(S.maxKind[k] || 0, amb[k]); S.maxAmb = Math.max(S.maxAmb, na);
        }
        if (s % 100 === 99) await new Promise(r => setTimeout(r, 0));
      }
      S.h = G.Life.h; S.folk = G.Folk.list.length; S.kinds = Object.entries(G.Fauna.kinds || {}).map(([k, l]) => k + ': ' + l.map(i => i.id).join(' ')).join(' | '); return S;
    }, x, z, SEC, hour).catch(e => ({ err: e.message }));
    if (S.err) { bad.push(`${seed}: ${S.err}`); continue; }
    seen += S.all;
    const rows = Object.entries(S.by).sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, on]]) => `${k} ${(n / SEC).toFixed(1)}${on ? ` (${Math.round(on / n * 100)}% on a carriageway)` : ''}`);
    console.log(`  ${seed} ${name}: on average ${(S.all / SEC).toFixed(1)} animals on legs within 100 cells, the free ones ${S.n ? Math.round(S.on / S.n * 100) : 0}% of the time on a carriageway, the longest stay ${S.stay} s${S.who ? ' (' + S.who + ')' : ''}; ambient at once: ${S.maxAmb} (${Object.entries(S.maxKind).map(([k, n]) => k + ' ' + n).join(', ') || 'none'})\n      ${rows.join('; ') || 'nobody'}`);
    console.log(`      people on foot ${(S.ppl / SEC).toFixed(1)}, ${S.ppl ? Math.round(S.pon / S.ppl * 100) : 0}% of the time on a carriageway`);
    if (process.env.V) console.log(`      on a carriageway, by what they were doing: ${JSON.stringify(S.st)}`);
    if (process.env.V) console.log(`      hour ${S.h.toFixed(2)}, townsfolk drawn ${S.folk}; kinds ${S.kinds}`);
    all += S.n; allOn += S.on;
    if (OTHER) continue;
    if (S.n && S.on / S.n > ROAD_PLACE) bad.push(`${seed} ${name}: animals are on a carriageway ${Math.round(S.on / S.n * 100)}% of the time (the bound of one place: ${ROAD_PLACE * 100}%, they only cross)`);
    if (S.stay > ROAD_STAY) bad.push(`${seed} ${name}: ${S.who} stayed on a carriageway ${S.stay} s in a row (the bound: ${ROAD_STAY} s)`);
    for (const k in S.maxKind) if (S.maxKind[k] > KIND_MAX) bad.push(`${seed} ${name}: ${S.maxKind[k]} ambient ${k} at once (at most ${KIND_MAX} of a kind)`);
    if (S.maxAmb > AMBIENT_MAX) bad.push(`${seed} ${name}: ${S.maxAmb} ambient animals on legs at once (at most ${AMBIENT_MAX})`);
  }
  await ctx.close();
}
await browser.close();
if (!OTHER && all && allOn / all > ROAD_SHARE) bad.push(`over all the places animals are on a carriageway ${(allOn / all * 100).toFixed(1)}% of the time (the bound: ${ROAD_SHARE * 100}%, they only cross)`);
if (!OTHER && all && allOn / all < ROAD_SEEN) bad.push(`over all the places animals are on a carriageway ${(allOn / all * 100).toFixed(2)}% of the time: nobody crosses a road any more (at least ${ROAD_SEEN * 100}%: a driver who waits for a dog to cross is a sight to keep)`);
if (!OTHER && !seen) bad.push('no animal was seen in these worlds: the law empties the world, or the test looks at nothing');
console.log(bad.length ? 'FAILED:\n  ' + bad.join('\n  ') : (OTHER ? 'the other build' : 'ok: the animals of the streets are few and keep off the carriageways') + `: on a carriageway ${all ? (allOn / all * 100).toFixed(1) : 0}% of ${all} looks at a free animal`);
process.exit(bad.length ? 1 : 0);
