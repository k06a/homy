// @parts SEEDS=20261129,538604872,90210
// Where animals appear in the real game (Spawn.life, src/game/71_spawn.js), in headless Chrome:
//   node tools/spawn.life.test.mjs   (env SEEDS: worlds; SEC: seconds of world time watched at each place; GAME: the folder of another
//                                     build to look at, e.g. a checkout of main: its numbers are printed and nothing fails)
// Several worlds; in each the watcher flies to the house and to four places 260 cells round it, the land loads and the world runs by
// itself. Every animal is looked at in the very call that makes it (Fauna.make), before it takes a step:
//  1. one that walks stands on a floor: a hard cell under its feet (not the leaves of a crown), no water over the first cell, the cells
//     of its body free of blocks and of leaves (a low bush), no vehicle there;
//  2. one that swims is in water;
//  3. animals do appear (the law does not empty the world).
//  4. the pets of a new home are there at the start, each in its medium.
// A resident of a lair that was put aside when the watcher left comes back to the place it was left at: counted, not looked at.
// What a track carries (fish of a school, legends, the life of the night) is made with no place and put by its track: not looked at.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.GAME || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OTHER = !!process.env.GAME;
const WORLDS = [[20261129, { site: ['forest'] }], [538604872, { site: ['river', 'forest'] }], [90210, { site: ['lake', 'mount'] }]];
const pick = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : null, SEC = +(process.env.SEC || 15);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HOUSE = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, trees: 2, fence: 1, furnish: 1, roof: 'any', style: 'any', biome: 'any', town: 1, pets: 1, life: ['pet', 'wild', 'people'] };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const bad = [], tot = { walk: 0, swim: 0, fly: 0, back: 0, bsoft: 0, soft: 0, wet: 0, wall: 0, bush: 0, car: 0, air: 0, dry: 0 };
for (const [seed, P] of WORLDS.filter(w => !pick || pick.includes(w[0]))) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({ width: 400, height: 300 });
  if (!OTHER) await undrawn(page);   // (animals are looked at in the call that makes them, not in the picture)
  page.on('pageerror', e => { bad.push(`${seed}: page error ${e.message}`); });
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...HOUSE, ...P }, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  // the pets of a new home (Fauna.starter puts them through Fauna.adopt), each looked at in the call that makes it: in its medium (a
  // duck on its pond, the others on a floor of the home)
  await page.evaluate(() => { const F = G.Fauna, adopt = window._adopt = F.adopt, P = window._pets = [];
    F.adopt = function (it, x, y, z) { const c = adopt.apply(this, arguments), w = G.Walk.w, X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(y + .01), id = w.get(X, Math.floor(y), Z), mv = it.meta.animal.move;
      P.push({ id: it.id, at: [X, Y, Z].join(', '), ok: mv === 'fly' || (mv === 'swim' ? !!id && w.transp[id] === 2 : G.Ground.hard(w, X, Y - 1, Z, 1) && !G.Ground.hard(w, X, Y, Z, 1)) }); return c; }; });
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready() && !G.Walk.starterQ', { timeout: 120000, polling: 500 }).catch(() => {}); await sleep(3000);   // (the pets come once the land of the lot is there: Walk.starterQ)
  const pets = await page.evaluate(() => window._pets);
  console.log(`  ${seed}: the pets of the new home: ${pets.map(q => q.id + (q.ok ? '' : ' (out of its medium at ' + q.at + ')')).join(', ') || 'none'}`);
  if (!OTHER) { if (!pets.length) bad.push(`${seed}: a new home with pets has none`); for (const q of pets) if (!q.ok) bad.push(`${seed}: the pet ${q.id} of the new home is out of its medium at ${q.at}`); }
  // and once the home is made none of them is inside a thing of it (a kennel set down after the dog)
  const stuck = await page.evaluate(() => { const w = G.Walk.w; return G.Fauna.list.filter(c => c.own && c.it.meta.animal.move !== 'swim' && w.solid(Math.floor(c.x), Math.floor(c.y + .01), Math.floor(c.z))).map(c => c.it.id + ' at ' + [c.x, c.y, c.z].map(Math.floor).join(', ')); });
  if (!OTHER) for (const q of stuck) bad.push(`${seed}: the pet ${q} of the new home is inside a thing of the home`);
  // the dog has its kennel, and no kennel stands on a way of the lot (the path to the door, the driveway: meta.ways, tools/yard.test.mjs)
  const den = await page.evaluate(() => { const w = G.Walk.w, ways = w.lot.meta.ways || [], dog = G.Fauna.list.find(c => c.own && c.it.id === 'pet_dog'), on = [];
    for (const i of w.insts) if (i && i.it.id === 'dog_house') G.dbg.maskCells(i.it, i.r, (a, b, c) => { if (!on.length && ways.some(q => i.x + a >= q[0] && i.x + a <= q[2] && i.z + c >= q[1] && i.z + c <= q[3])) on.push([i.x, i.z].join(', ')); }, i.h);
    return { dog: !!dog, den: !!(dog && dog.den), on, ways: ways.length }; });
  console.log(`  ${seed}: the kennel of the dog: ${den.den ? 'there' : 'none'}${den.on.length ? ', on a way at ' + den.on : ''}`);
  if (!OTHER) { if (den.dog && !den.den) bad.push(`${seed}: the dog of the new home has no kennel (the rule of the yard found it no place)`); if (!den.ways) bad.push(`${seed}: the lot keeps no record of its ways`); for (const q of den.on) bad.push(`${seed}: a kennel stands on a way of the lot at ${q}`); }
  // every animal, in the call that makes it
  await page.evaluate(() => {
    G.Fauna.adopt = window._adopt;   // (the wrap of the start is taken off: what the player sets later is their own place)
    const F = G.Fauna, make = F.make, S = window._life = { walk: 0, swim: 0, fly: 0, back: 0, bsoft: 0, soft: 0, wet: 0, wall: 0, bush: 0, car: 0, air: 0, dry: 0, ex: [] };
    F.make = function (it, x, y, z, yaw, slots, own) {
      const c = make.apply(this, arguments); if (own || !y) return c;   // (one the player set, or one of a track: made nowhere, put by its track)
      // (a resident that was put aside when the watcher left comes back to the place it was left at, as a saved one does: not looked at)
      for (const h of F.homes.values()) if (h.st.some(s => s && s[0] === x && s[1] === y && s[2] === z)) { S.back++; if (c.mv !== 'fly' && c.mv !== 'swim' && !G.Ground.hard(G.Walk.w, Math.floor(x), Math.floor(y + .01) - 1, Math.floor(z), 1)) S.bsoft++; return c; }
      const w = G.Walk.w, X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(y + .01), wet = (a, b, d) => { const id = w.get(a, b, d); return !!id && w.transp[id] === 2; }, ex = k => { if (S.ex.length < 12) S.ex.push(`${k}: ${it.id} at ${X}, ${Y}, ${Z}, made by ${(new Error().stack.split('\n').slice(2, 5).map(l => (l.match(/at (?:Object\.)?([\w.$]+)/) || [])[1]).filter(Boolean).join(' < '))}`); };
      if (c.mv === 'fly') { S.fly++; return c; }
      if (c.mv === 'swim') { S.swim++; if (!wet(X, Math.floor(y), Z)) { S.dry++; ex('a swimmer out of the water'); } return c; }
      S.walk++;
      if (!w.solid(X, Y - 1, Z)) { S.air++; ex('no floor under it'); }
      else if (!G.Ground.hard(w, X, Y - 1, Z, 1)) { S.soft++; ex('on the leaves of a crown'); }
      if (wet(X, Y + 1, Z)) { S.wet++; ex('in water over the first cell'); }
      const [hh, r] = G.Occ.size(c); if (G.Occ.foot(x, y, z, hh, r)) { S.wall++; ex('its body in blocks'); }
      if (G.Ground.hit(w, X, Z, Y, Y + hh, 0) >= 0 && !G.Ground.hard(w, X, Y, Z, 1)) { S.bush++; ex('its body in the leaves of a bush'); }
      if (G.Occ.onCar(x, y, z, hh)) { S.car++; ex('in a vehicle'); }
      return c;
    };
  });
  const home = await page.evaluate(() => [G.Walk.p.x, G.Walk.p.z]);
  for (const [dx, dz] of [[0, 0], [260, 0], [0, 260], [-260, 0], [0, -260]]) {
    const err = await page.evaluate(async (x, z, SEC) => {
      const W = G.Walk, w = W.w, p = W.p; p.fly = true; p.x = x; p.z = z; p.y = Math.max(w.T.at(Math.floor(x), Math.floor(z)), w.T.wl) + 30; p.vy = 0;
      const put = () => { p.x = x; p.z = z; p.vy = 0; };
      for (let t = performance.now(); !w._idle && performance.now() - t < 60000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 0)); }
      for (let s = 0; s < SEC * 20; s++) { W.update(1 / 20); put(); if (s % 100 === 99) await new Promise(r => setTimeout(r, 0)); }
      return null;
    }, home[0] + dx, home[1] + dz, SEC).catch(e => e.message);
    if (err) bad.push(`${seed}: ${err}`);
  }
  const S = await page.evaluate(() => window._life);
  console.log(`  ${seed} ${JSON.stringify(P.site)}: ${S.walk} that walk, ${S.swim} that swim, ${S.fly} that fly appeared (${S.back} more came back to where they were left, ${S.bsoft} of them to leaves or to a floor that is gone); on a crown ${S.soft}, no floor ${S.air}, in water ${S.wet}, in blocks ${S.wall}, in a bush ${S.bush}, in a vehicle ${S.car}; swimmers out of the water ${S.dry}` + (S.ex.length ? '\n      ' + S.ex.join('\n      ') : ''));
  for (const k in tot) tot[k] += S[k];
  if (!OTHER) for (const [k, what] of [['soft', 'on the leaves of a crown'], ['air', 'with no floor under them'], ['wet', 'in water over the first cell'], ['wall', 'with their body in blocks'], ['bush', 'with their body in the leaves of a bush'], ['car', 'in a vehicle'], ['dry', 'swimmers out of the water']])
    if (S[k]) bad.push(`${seed}: ${S[k]} animals appeared ${what}`);
  await ctx.close();
}
await browser.close();
if (!OTHER && tot.walk < 3 * WORLDS.filter(w => !pick || pick.includes(w[0])).length) bad.push(`only ${tot.walk} animals that walk appeared in these worlds: the law empties the world, or the test looks at nothing`);
const sum = `${tot.walk} that walk, ${tot.swim} that swim, ${tot.fly} that fly; on a crown ${tot.soft}, no floor ${tot.air}, in water ${tot.wet}, in blocks ${tot.wall}, in a bush ${tot.bush}, in a vehicle ${tot.car}, swimmers out of the water ${tot.dry}`;
console.log(bad.length ? 'FAILED:\n  ' + bad.join('\n  ') + '\n' + sum : (OTHER ? 'the other build: ' : 'ok: every animal appears in its medium, on a floor that is free for it: ') + sum);
process.exit(bad.length ? 1 : 0);
