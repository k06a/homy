// A dog and a cat on the leash (src/game/79_leash.js), in headless Chrome: node tools/leash.test.mjs
//   HTML=/path/to/index.html node tools/leash.test.mjs   — against another build
// On a floor of stone high in the sky above the house (nothing else in the way):
//  1. next to the dog, looking at it, the green button offers the leash; a press takes it
//  2. walking 6 s the dog keeps up: never further from the hand than the leash (with a little give), near the player at the end
//  3. a dog that tugs towards something drags a player who stands still
//  4. a cat that digs in holds a walking player back, and is dragged along itself
//  5. a wall between the player and the dog: the dog walks round it by itself, the leash does not slip
//  6. 30 s of standing and walking: the dog sits, sniffs and trots, nothing throws
//  7. the leash rows of the network: the holder and the pose in the flags, read back on another animal
//  8. a reload: the same dog is on the leash again
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); page.on('pageerror', e => console.log('page error:', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page');
await sleep(4000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, pets: 1 }, SEED);
await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w', 'the world');
// the land of the whole test floor (see PAGE) made and ready before the teleports there: the columns come from the workers, whose answers
// arrive only between the calls (a loop inside one call never sees them, and an animal on a column not ready stands still)
await until(`(() => { const w = G.Walk.w, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z); w.update(s.x, s.y, s.z, 200, w.fx, w.fz);
  for (let x = X - 70; x <= X + 86; x += 16) for (let z = Z - 70; z <= Z + 106; z += 16) { const c = w.cols.get(G.ckey(Math.min(x, X + 70) >> 4, Math.min(z, Z + 90) >> 4)); if (!c || !c.ready) return false; }
  return true; })()`, 'the land around the spawn');
await until('G.Fauna.list.some(c => c.it.id === "pet_dog" && c.own)', 'the dog');

// the page side
const PAGE = () => {
  const W = G.Walk, w = W.w, B = w.B, F = G.Fauna, L = G.Leash, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.min(330, Math.floor(s.y) + 60);
  const fill = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(x, y, z, id); };
  fill(X - 70, Y - 6, Z - 70, X + 70, Y + 14, Z + 90, 0); fill(X - 70, Y - 1, Z - 70, X + 70, Y - 1, Z + 90, B.stone);   // a clear sky with a floor in it
  const run = (n, jx, jz) => { W.joy = [jx || 0, jz || 0]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; };
  const stand = (x, z, yaw) => { const p = W.p; p.fly = false; p.x = x; p.y = Y; p.z = z; p.vy = 0; p.yaw = yaw || 0; p.pitch = -.2; W.eyeY = Y + 8; return p; };
  const put = (c, x, z) => { Object.assign(c, { x, y: Y, z, tx: x, ty: Y, tz: z, go: false, wait: 3, nv: null }); };
  const gap = c => { if (!L.holder(c)) return -1; const H = L.hand(L.holder(c), [0, 0, 0]), C = L.collar(c, L.pet(c), [0, 0, 0]); return Math.hypot(H[0] - C[0], H[2] - C[2]); };
  window.T = {
    dog: () => F.list.find(c => c.it.id === 'pet_dog' && c.own),
    take() {
      const d = this.dog(); put(d, X + .5, Z + 4.5); stand(X + .5, Z + .5, 0); L.nearT = 0; L.tick(1 / 60, W.p);
      const lab = L.lab, f = W.focus().a; W.act('go');
      return { lab, f, held: L.c === d, row: L.netFl(d) };
    },
    walk() {
      const d = this.dog(), p = stand(X + .5, Z - 60, 0), z0 = p.z; put(d, X + 2.5, Z - 57); let mx = 0;
      for (let i = 0; i < 360; i++) { run(1, 0, -1); mx = Math.max(mx, gap(d)); }
      return { walked: p.z - z0, maxGap: mx, end: Math.hypot(d.x - p.x, d.z - p.z), held: L.c === d, why: L.why, dy: d.y - p.y };
    },
    tug() {
      const d = this.dog(), p = W.p, L0 = d.lw, x0 = p.x, z0 = p.z; run(30);
      L.set(L0, 'tug', 99); L0.tg = { x: p.x + 60, z: p.z, it: { meta: {} } };
      run(180); const moved = Math.hypot(p.x - x0, p.z - z0); L.set(L0, 'heel', 2); return { moved, dx: p.x - x0, held: L.c === d };
    },
    cat() {
      const it = G.Lib.byId.pet_cat, p = stand(X + .5, Z - 40, 0), c = F.adopt(it, X + .5, Y, Z - 37, 0);
      L.take(c, true); run(30);   // free walk first, for comparison
      const z0 = p.z; run(120, 0, -1); const free = p.z - z0;
      const c0 = [c.x, c.z]; L.set(c.lw, 'balk', 99); const z1 = p.z; run(120, 0, -1); const held = p.z - z1, dragged = Math.hypot(c.x - c0[0], c.z - c0[1]);
      const out = { free, held, dragged, still: L.c === c }; L.free(0, true); F.list.splice(F.list.indexOf(c), 1); return out;
    },
    wall() {
      const d = this.dog(); fill(X - 10, Y, Z + 30, X + 10, Y + 5, Z + 30, B.stone);
      stand(X + .5, Z + 26, Math.PI); put(d, X + .5, Z + 33); L.take(d, true); d.yaw = Math.PI;
      let slipped = false; for (let i = 0; i < 360; i++) { run(1, 0, i < 120 ? -.6 : 0); if (L.c !== d) { slipped = true; break; } }
      const C = L.collar(d, L.pet(d), [0, 0, 0]), H = L.hand(L.holder(d), [0, 0, 0]); const out = { slipped, dogZ: d.z - Z, wallZ: 30, gap: gap(d), sn: d.lw && d.lw.sn, snag: L.snag(H, C, d.y), m: d.lw && d.lw.m, go: d.go, tz: d.tz - Z, nv: !!d.nv, dx: d.x - X, H: H.map(v => +v.toFixed(1)), C: C.map(v => +v.toFixed(1)), Y, X, Z, dy: d.y }; fill(X - 10, Y, Z + 30, X + 10, Y + 5, Z + 30, 0); return out;
    },
    life() {
      const d = this.dog(), seen = {}; stand(X + .5, Z - 20, 0); put(d, X + 3.5, Z - 18);
      for (let i = 0; i < 30 * 60; i++) { const k = Math.floor(i / 300); run(1, 0, k % 2 ? -.8 : 0); seen[d.lw.m] = 1; }
      return Object.keys(seen).sort().join(',');
    },
    net() {
      const d = this.dog(), fl = L.netFl(d), c = F.make(G.Lib.byId.pet_dog, X + 20, Y, Z, 0, null, false);
      L.netIn(c, 3, fl | 128); const a = [c.lh, c.lw && c.lw.m]; L.netIn(c, -1, 0); const b = [c.lh, c.lw]; F.list.splice(F.list.indexOf(c), 1);
      return { fl, holder: Math.floor(fl / 1024) - 1, a, b };
    },
  };
};
await page.evaluate(PAGE);
let fail = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}`, JSON.stringify(info)); if (!ok) fail++; };
if (process.env.ONLY === 'wall') { await page.evaluate(() => { T.take(); return 1; }); console.log(JSON.stringify(await page.evaluate(() => T.wall()))); process.exit(0); }
const t = await page.evaluate(() => T.take());
check('the button offers the leash next to the dog, a press takes it', t.lab === 'take' && t.f === 'leash' && t.held, t);
const wk = await page.evaluate(() => T.walk());
check('walking 6 s the dog keeps up within the leash', wk.held && wk.walked > 60 && wk.maxGap < 9 + 3 && wk.end < 14, wk);
const tg = await page.evaluate(() => T.tug());
check('a dog that tugs drags the player who stands', tg.held && tg.moved > 3 && tg.dx > 2, tg);
const ct = await page.evaluate(() => T.cat());
check('a cat that digs in holds the player back and is dragged', ct.still && ct.held < ct.free * .8 && ct.held > 3 && ct.dragged > 3, ct);
const wl = await page.evaluate(() => T.wall());
check('a wall in between: the dog goes round, the leash holds', !wl.slipped && wl.dogZ < wl.wallZ, wl);
const lf = await page.evaluate(() => T.life());
check('on the walk the dog sits, sniffs and trots', /heel/.test(lf) && /(sit|sniff)/.test(lf), lf);
const nt = await page.evaluate(() => T.net());
check('the network flags carry the holder and the pose', nt.holder >= 0 && nt.a[0] === 3 && nt.a[1] === 'sit' && nt.b[0] == null && !nt.b[1], nt);
// a reload
const nid = await page.evaluate(() => { const c = G.Leash.c; G.Save.touch(); G.Save.now(); return c && c.nid; });
await sleep(3000);
await page.evaluate(() => location.reload());
await sleep(4000); await until('!!(window.G && G.Walk && G.Walk.w && G.Lib.done && G.Lib.loaded >= G.Lib.total)', 'the reload');
await until('!!G.Leash.c', 'the leash after the reload').catch(() => {});
const re = await page.evaluate(() => G.Leash.c && G.Leash.c.nid);
if (re !== nid) console.log(await page.evaluate(() => JSON.stringify({ want: G.Leash.want, st: G.Game.state, dogs: G.Fauna.list.filter(c => c.it.id === 'pet_dog').map(c => c.nid), pend: (G.Fauna.pending || []).length })));
check('after a reload the same dog is on the leash', re === nid, { before: nid, after: re });
await browser.close();
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
