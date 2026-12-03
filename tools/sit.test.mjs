// Sitting on any ledge by its voxel shape (Sit.find / Sit.ledge, src/game/78_sit.js), in headless Chrome: node tools/sit.test.mjs
//   HTML=/path/to/index.html node tools/sit.test.mjs   — the same checks against another build (e.g. the one before, to compare)
//   SEEDS=20261129,4242 N=60 node tools/sit.test.mjs
// 1. Shapes built of blocks high in the air, each with what must happen: a bench, a low wall, a hummock of grass, a mossy stump, a
//    1 m ledge, the edge of a flat roof (the legs dangle), a step of a sloped roof, a tussock, a crate of the catalog without seats
//    must offer a seat; a flat floor, a wall under a low ceiling, a staircase seen while walking up it must not. Every seat is then
//    sat on and stood up from: the eyes and the hips stay out of the blocks, and the player stands up in a free place.
// 2. Real places of generated worlds (a town with its roofs and kerbs, a forest with its stumps, logs and boulders): every top with
//    room for a seated body above it and a side with room for the knees and air under them, sampled per kind of top, the player
//    standing beside it on the lower side and looking at it (or on a roof looking out over its edge) must be offered a seat there.
// 3. No nagging: on random spots of the open land, walking with the look ahead, the button shows up only where there is a ledge.
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.SEEDS || '20261129,4242').split(',').map(Number), N = +(process.env.N || 40);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });

// the page side
const PAGE = () => {
  const W = G.Walk, w = W.w, S = G.Sit, B = w.B, MAT = G.MAT, EYE = 8;
  const stand = (x, y, z, yaw, pitch) => { S.end(); const p = W.p; p.fly = false; p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.pitch = pitch; p.vy = 0; W.eyeY = y + EYE; W.ride = null; return p; };
  // sit down on v, then stand up: [problem or '']
  const roundTrip = v => {
    const p = W.p; S.sit(v); for (let i = 0; i < 30; i++) S.tick(1 / 20, p);
    if (S.on !== v || S.k < .99) return 'did not sit down';
    const eye = p.y + EYE, O = S.pose(v, {});
    if (w.solid(Math.floor(p.x), Math.floor(eye), Math.floor(p.z))) return 'eyes inside a block';
    if (w.solid(Math.floor(O.x), Math.floor(O.y + .3), Math.floor(O.z))) return 'hips inside a block';
    S.stand(); for (let i = 0; i < 30; i++) S.tick(1 / 20, p);
    if (S.on) return 'did not stand up';
    if (W.hitTest(p.x, p.y, p.z)) return 'stood up inside a block';
    return '';
  };
  const fill = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(x, y, z, id); };
  window.T = {
    y0: Math.min(370, Math.floor(w.meta.spawn.y) + 50),
    // ---- 1. shapes ----
    shapes() {
      const s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), F = Math.min(340, Math.floor(s.y) + 60), out = [];
      fill(X - 40, F - 8, Z - 40, X + 40, F + 30, Z + 40, 0); fill(X - 40, F - 1, Z - 40, X + 40, F - 1, Z + 40, B.stone);   // a clear sky with a floor in it
      const pitchTo = (x, y, z, fx, fz) => -Math.atan2(F + EYE - y, Math.hypot(x - fx, z - fz));
      // each case: build, stand, look; want: the seat it must find ([X, Y, Z] of the cell sat on, a 'v' seat), or null
      const cases = [];
      const C = (name, ox, oz, build, st, want, legs) => cases.push({ name, ox, oz, build, st, want, legs });
      // a bench: a plank on two legs, at knee height; offered while just standing near it and looking ahead
      C('bench of blocks, looking ahead', -30, -30, (x, z) => { fill(x, F, z, x, F, z, B.plank); fill(x + 3, F, z, x + 3, F, z, B.plank); fill(x, F + 1, z, x + 3, F + 1, z, B.plank); }, (x, z) => [x + 1.5, F, z + 2.4, Math.PI, 0], (x, z) => [[x + 1, x + 2], F + 1, z]);
      C('low wall, looked at', -20, -30, (x, z) => fill(x, F, z, x + 4, F + 1, z, B.wall), (x, z) => [x + 2.5, F, z + 2.4, Math.PI, pitchTo(x + 2.5, F + 2, z + .5, x + 2.5, z + 2.4)], (x, z) => [[x + 1, x + 3], F + 1, z]);
      C('low wall, looked away', -10, -30, (x, z) => fill(x, F, z, x + 4, F + 1, z, B.wall), (x, z) => [x + 2.5, F, z + 2.4, Math.PI, .4], null);
      C('hummock of grass', 0, -30, (x, z) => { fill(x, F, z, x + 2, F, z + 2, B.grass); fill(x + 1, F + 1, z + 1, x + 1, F + 1, z + 1, B.grass); }, (x, z) => [x + 1.5, F, z + 4.2, Math.PI, pitchTo(x + 1.5, F + 2, z + 1.5, x + 1.5, z + 4.2)], (x, z) => [[x, x + 2], [F, F + 1], [z, z + 2]]);
      C('kerb, one cell', 10, -30, (x, z) => fill(x, F, z, x + 6, F, z, B.curb), (x, z) => [x + 3.5, F, z + 2, Math.PI, pitchTo(x + 3.5, F + 1, z + .5, x + 3.5, z + 2)], (x, z) => [[x + 2, x + 4], F, z]);
      C('mossy stump', 20, -30, (x, z) => { fill(x, F, z, x + 1, F + 2, z + 1, B.bark); fill(x, F + 3, z, x + 1, F + 3, z + 1, B.fgrass); }, (x, z) => [x + 1, F, z + 3.6, Math.PI, pitchTo(x + 1, F + 4, z + 1, x + 1, z + 3.6)], (x, z) => [[x, x + 1], F + 3, [z, z + 1]]);
      C('tussock of grass blades', 30, -30, (x, z) => fill(x, F, z, x + 1, F + 2, z + 1, B.tuft), (x, z) => [x + 1, F, z + 3.6, Math.PI, pitchTo(x + 1, F + 3, z + 1, x + 1, z + 3.6)], (x, z) => [[x, x + 1], F + 2, [z, z + 1]]);
      C('ledge 1 m high', -30, -10, (x, z) => fill(x, F, z, x + 4, F + 4, z + 1, B.stone), (x, z) => [x + 2.5, F, z + 3.6, Math.PI, pitchTo(x + 2.5, F + 5, z + 1.5, x + 2.5, z + 3.6)], (x, z) => [[x + 1, x + 3], F + 4, [z, z + 1]]);
      C('edge of a flat roof, looking out', -20, -10, (x, z) => fill(x, F, z, x + 6, F + 9, z + 6, B.roof), (x, z) => [x + 3.5, F + 10, z + 6.2, 0, -.2], (x, z) => [[x + 2, x + 4], F + 9, z + 6], 4);
      C('step of a sloped roof, looked at', 0, -10, (x, z) => { for (let k = 0; k < 6; k++) fill(x, F, z + k, x + 6, F + 7 - k, z + k, B.roof); }, (x, z) => [x + 3.5, F + 6, z + 1.5, 0, -1.25], (x, z) => [[x + 2, x + 4], [F + 4, F + 6], [z + 1, z + 3]]);
      C('a wall under a low ceiling', 20, -10, (x, z) => { fill(x, F, z, x + 4, F + 1, z, B.wall); fill(x - 1, F + 5, z - 1, x + 5, F + 5, z + 4, B.wall); }, (x, z) => [x + 2.5, F, z + 2.4, Math.PI, pitchTo(x + 2.5, F + 2, z + .5, x + 2.5, z + 2.4)], null);
      C('flat floor, looking down', -30, 10, () => {}, (x, z) => [x + .5, F, z + .5, 0, -1.2], null);
      C('staircase, walking up it', -10, 10, (x, z) => { for (let k = 0; k < 10; k++) fill(x - 3, F, z + k, x + 3, F + k, z + k, B.stone); }, (x, z) => [x + .5, F, z - 1.5, 0, -.15], null);
      const res = [];
      for (const c of cases) {
        const x = X + c.ox, z = Z + c.oz; c.build(x, z); const [px, py, pz, yaw, pitch] = c.st(x, z), p = stand(px, py, pz, yaw, pitch), v = S.find(p), want = c.want && c.want(x, z);
        const inR = (a, q) => Array.isArray(q) ? a >= q[0] && a <= q[1] : a === q;
        let bad = '';
        if (!want) { if (v) bad = `offers a seat at ${v.k === 'v' ? [v.X, v.Y, v.Z].join(',') : v.k}`; }
        else if (!v) bad = 'no seat';
        else if (v.k !== 'v' || !inR(v.X, want[0]) || !inR(v.Y, want[1]) || !inR(v.Z, want[2])) bad = `seat in the wrong place ${v.k === 'v' ? [v.X - x, v.Y - F, v.Z - z].join(',') : v.k}`;
        else if (c.legs && v.legs !== c.legs) bad = `legs ${v.legs}, want ${c.legs}`;
        else bad = roundTrip(v);
        res.push([c.name, bad]);
      }
      // a crate of the catalog without seats of its own: its cells are the seat
      const it = Object.values(G.Lib.byId).find(it => it && !it.meta.sit && !it.meta.walk && it.model && it.model.size[1] >= 6 && it.model.size[1] <= 16 && it.model.size[0] >= 8 && it.model.size[2] >= 8 && /box|crate|chest|trunk|table/.test(it.id));
      if (it) {
        const x = X + 10, z = Z + 10, inst = G.dbg.makeInst(it, x, F, z, 0); w.addInst(inst);
        const sz = it.model.size, cx = x + sz[0] / 8, top = F + Math.ceil(sz[1] / 4), p = stand(cx, F, z + sz[2] / 4 + 2, Math.PI, pitchTo(cx, top, z + sz[2] / 8, cx, z + sz[2] / 4 + 2)), v = S.find(p);
        res.push([`${it.id} of the catalog, looked at`, !v ? 'no seat' : v.k !== 'v' || !v.o ? 'not its cells: ' + v.k : roundTrip(v)]);
      } else res.push(['a crate of the catalog', 'no such item found']);
      return res;
    },
    // ---- 2. real places ----
    // the top of a column at or under y0: [Y of the top solid cell, its block] or null
    top(X, Z, y0) { for (let Y = y0; Y > 0; Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] !== 2) return [Y, id]; if (id) return null; } return null; },
    kind(id) { const m = w.pm[id]; return m === MAT.roof ? 'roof' : m === MAT.wood ? 'wood (stumps, logs, decks)' : m === MAT.stone || m === MAT.marble ? 'stone (rocks, boulders)' : m === MAT.grass || m === MAT.dirt || m === MAT.sand ? 'terrain (grass, dirt, sand)' : m === MAT.leaves ? 'plants (tussocks, hedges)' : m === MAT.concrete || m === MAT.tile ? 'kerbs and paving' : 'built (other)'; },
    places(cx, cz, R, n) {
      const free = (X, Y, Z, k) => { for (let j = 0; j < k; j++) if (w.solid(X, Y + j, Z)) return false; return true; }, by = {};
      const s0 = w.meta.spawn;
      for (let i = 0; i < 40000; i++) {
        const X = Math.floor(cx + (Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * R), Z = Math.floor(cz + (Math.abs(Math.sin(i * 78.233) * 12543.123) % 1) * R);
        if (!G.Town.loaded(X, Z)) continue;
        const t = this.top(X, Z, this.y0); if (!t) continue; const [Y, id] = t;
        if (!free(X, Y + 1, Z, 5)) continue;   // room for a seated body
        const k = this.kind(id); if ((by[k] || []).length >= n) continue;
        // a side with room for the knees and air under them, and a place to stand there (lower side) or on the top itself (an edge)
        for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          if (!free(X + dx, Y - 0, Z + dz, 3)) continue;
          let d = 1; while (d < 12 && !w.solid(X + dx, Y - d, Z + dz)) d++;
          const yaw = Math.atan2(-dx, -dz);
          if (d <= 5) {   // a ledge 1 to 5 cells above the ground beside it: stand on that ground, 1.5 cells off, and look at its top
            const gy = Y - d + 1, sx = X + .5 + dx * 1.6, sz = Z + .5 + dz * 1.6;
            if (W.hitTest(sx, gy, sz)) continue;
            const eye = gy + EYE, pitch = -Math.atan2(eye - (Y + 1), 1.6);
            (by[k] = by[k] || []).push({ X, Y, Z, x: sx, y: gy, z: sz, yaw, pitch, how: 'beside, looking at it' }); break;
          }
          if (d >= 12 || w.solid(X + dx, Y - d, Z + dz)) {   // an edge with a real drop: stand on the top one cell back, look out
            const sx = X + .5 - dx * .9, sz = Z + .5 - dz * .9; if (W.hitTest(sx, Y + 1, sz)) continue;
            (by[k] = by[k] || []).push({ X, Y, Z, x: sx, y: Y + 1, z: sz, yaw: yaw + Math.PI, pitch: -.25, how: 'on it, looking out' }); break;
          }
        }
      }
      return by;
    },
    real(cx, cz, R, n) {
      const by = this.places(cx, cz, R, n), out = {};
      for (const k in by) {
        const r = out[k] = { n: by[k].length, ok: 0, fails: [] };
        for (const q of by[k]) {
          const p = stand(q.x, q.y, q.z, q.yaw, q.pitch), v = S.find(p);
          const ok = v && v.k === 'v' && Math.abs(v.X - q.X) + Math.abs(v.Z - q.Z) <= 2 && Math.abs(v.Y - q.Y) <= 1;
          if (ok) { const e = roundTrip(v); if (e) r.fails.push(`${q.X},${q.Y},${q.Z} ${q.how}: ${e}`); else r.ok++; }
          else { const l = S.ledge(w, q.X, q.Y, q.Z, p, 1), id = w.get(q.X, q.Y, q.Z); r.fails.push(`${q.X},${q.Y},${q.Z} ${q.how}: ${v ? 'seat elsewhere ' + (v.k === 'v' ? [v.X - q.X, v.Y - q.Y, v.Z - q.Z] + (v.o ? ' item' : '') : v.k) : 'no seat'} (mat ${w.pm[id]}, occ ${w.occAt(q.X, q.Y, q.Z)}, ledge ${l ? 'drop ' + l.drop + ' at ' + [l.x - p.x, l.z - p.z].map(a => a.toFixed(1)) : 'none'}, taken ${l && S.taken(l.x, l.y, l.z)}, F ${Math.round(p.y)})`); }
        }
      }
      return out;
    },
    // ---- 3. no nagging: open land, the look ahead (a little down, as one walks) ----
    nag(cx, cz, R, n) {
      let spots = 0, offered = 0, voxel = 0;
      for (let i = 0; i < 20000 && spots < n; i++) {
        const X = Math.floor(cx + (Math.abs(Math.sin(i * 3.17) * 9182.1) % 1) * R), Z = Math.floor(cz + (Math.abs(Math.sin(i * 5.31) * 7741.7) % 1) * R);
        if (!G.Town.loaded(X, Z)) continue; const t = this.top(X, Z, this.y0); if (!t) continue; const m = w.pm[t[1]]; if (m !== MAT.grass && m !== MAT.dirt && m !== MAT.sand) continue;
        if (W.hitTest(X + .5, t[0] + 1, Z + .5)) continue;
        spots++; const p = stand(X + .5, t[0] + 1, Z + .5, i * 2.4, -.12), v = S.find(p); if (v) { offered++; if (v.k === 'v') voxel++; }
      }
      return { spots, offered, voxel };
    },
  };
  return 1;
};

let fail = 0;
for (const [wi, seed] of SEEDS.entries()) {
  const browser = await launch(), page = await browser.newPage(); page.on('pageerror', e => console.log('page error:', e.message));
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page');
  await sleep(4000);
  const forest = process.env.FOREST ? +process.env.FOREST : wi % 2, P = forest ? { ...TOWN, site: ['forest'], biome: 'any', town: 0 } : { ...TOWN, site: ['town'] };
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, P, seed);
  await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w', 'the world');
  await page.evaluate(async () => { const W = G.Walk, w = W.w, s = w.meta.spawn, t = performance.now(); do { w.update(s.x, s.y, s.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 60000); return 1; });   // yields: the workers' columns come back between updates
  await page.evaluate(PAGE);
  console.log(`\n== seed ${seed} (${forest ? 'forest' : 'town'})`);
  // real places first (the shapes clear a box of sky above the house)
  const s = await page.evaluate(() => G.Walk.w.meta.spawn);
  const real = await page.evaluate((x, z, n) => T.real(x - 60, z - 60, 120, n), s.x, s.z, N);
  let tot = 0, ok = 0;
  for (const k in real) {
    const r = real[k]; tot += r.n; ok += r.ok;
    console.log(`${r.ok === r.n ? '✓' : '✗'} ${k}: ${r.ok}/${r.n}`); for (const f of r.fails.slice(0, 4)) console.log('    ' + f);
  }
  console.log(`  real places: ${ok}/${tot} (${(ok / Math.max(1, tot) * 100).toFixed(1)}%)`);
  if (ok < tot * .97) { fail++; console.log('✗ fewer than 97% of the real places offer a seat'); }
  const nag = await page.evaluate((x, z) => T.nag(x - 60, z - 60, 120, 200), s.x, s.z);
  console.log(`  open land, walking: a seat offered on ${nag.offered} of ${nag.spots} spots (${nag.voxel} of blocks)`);
  if (nag.voxel > nag.spots * .1) { fail++; console.log('✗ the button nags on open land'); }
  if (wi === 0) {
    const sh = await page.evaluate(() => T.shapes());
    for (const [name, bad] of sh) { console.log(`${bad ? '✗' : '✓'} ${name}${bad ? ': ' + bad : ''}`); if (bad) fail++; }
  }
  await browser.close();
}
console.log(fail ? `\n✗ ${fail} failed` : '\n✓ all passed');
process.exit(fail ? 1 : 0);
