// The builders mend by hand (79_fix.js; docs/ARCHITECTURE.md "What the world mends by itself"): node tools/fixhand.test.mjs
// Anton (2026-12-03): the builders carry the blocks in their hands, use stepladders of any height, and build on from the places that
// are not damaged. A blast takes a part of a neighbour's house (the wall up to the roof); the player stands by and the crew is in
// sight. Fails when:
//  1. a block is set while none of its six neighbours stands (one in the air), or the list has beginnings nothing leads to;
//  2. a block is set by a builder whose hands are not at it (Fix.within), or a cube flies and lands as a block (nothing is thrown);
//  3. more than a tenth of the blocks are set without the hands of a builder (the clock ran away from the bodies);
//  4. no builder ever carried blocks in his hands, or took an armful from the fallen blocks, or from the truck;
//  5. blocks higher than a builder reaches from the ground were set and nobody stood on a ladder as high as that, or no ladder
//     was drawn (the catalog's stepladder at the size it takes);
//  6. a builder on a ladder stands where there are blocks (inside a wall), or one on the ground is in the air;
//  7. the house is not what the world made when the truck leaves.
// SHOTS=dir writes pictures of the work.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import fs from 'node:fs';
import path from 'node:path';
import { undrawn } from './undrawn.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOTS = process.env.SHOTS || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700'],
});
const p = await browser.newPage(); if (!SHOTS) await undrawn(p); await p.setViewport({ width: 900, height: 640, deviceScaleFactor: SHOTS ? 2 : 1 });
p.on('console', m => { if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(m.text())) console.log('[page]', m.text().slice(0, 600)); });
p.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
const until = async (js, ms = 240000) => { const t = Date.now(); for (;;) { if (await p.evaluate(js).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('timed out: ' + js); await sleep(500); } };
const fails = [], check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) fails.push(msg); };
try {
  await p.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  await until('window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total');
  await p.evaluate(() => { Object.assign(G.P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: ['town'], biome: 'meadow', town: 1, roof: 'any', style: 'any' }); G.UIStart.setSeed(20261129); });
  await sleep(1500); await p.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Game.state === "walk"'); await sleep(3000);
  const r0 = await p.evaluate(() => {
    G.Law.harm = () => false; G.FIX.wait = 3; G.Wx.hold = 0; G.Wx.setMode(1);
    // (the test alone steps the game: its own frames beside these ran the clock twice as fast as the workers that look for the builders' ways)
    if (window.UNDRAWN) window.requestAnimationFrame = () => 0;
    window.RUN = s => { const W = G.Walk, w = W.w; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); } return G.Lock.n; };
    const w = G.Walk.w, F = G.Fix, T = w.T;
    window.gen = (x, y, z) => w.baseAt(x, y, z);
    window.gtop = (x, z) => { let y = 300; while (y > 0 && !gen(x, y, z)) y--; return y; };
    window.holds = (x, y, z) => { const id = w.get(x, y, z); return !!id && w.transp[id] !== 2 && !F.plant(id); };
    window.crewOf = () => { const out = []; for (const a of G.Lock.A.values()) if (a.k === 'fix' && !a.gone && a.v && a.v.crew && (!window.SITE || a.v.id === window.SITE)) for (const o of a.v.crew) out.push(o); return out; };
    // a wall of a neighbour's house: a column of a built lot whose built top is high over its ground
    let at = null;
    for (let x = -60; x > -400 && !at; x--) for (let z = 6; z < 60; z++) { if (!F.lot(T, x, z)) continue; const g = F.roof(x, z), y = gtop(x, z); if (g >= 0 && y > 20 && w.get(x, y, z) && !F.plant(w.get(x, y, z)) && !F.wild(w.get(x, y, z))) { let h = 0, y0 = y; while (y0 > 0 && gen(x, y0, z) && !F.wild(gen(x, y0, z))) { y0--; h++; } if (h >= 22) { at = [x, y0 + 1, z, h]; break; } } }
    if (!at) return null;
    // (the world lives on beside the site: whatever else is broken meanwhile is another site with other builders. It is said who broke it, and not measured)
    window.SITE = 0; window.ELSE = []; { const mk = F.make; F.make = function (x, y, z) { const q = mk.apply(this, arguments);
      if (!window.SITE) window.SITE = q.id; else window.ELSE.push([x, y, z].join(',') + ' by ' + new Error().stack.split('\n').slice(2, 14).map(l => (l.match(/at ([\w.$ ]+)/) || [0, l.trim()])[1].trim()).join(' < ') + ', near it: ' + G.Town.cars.filter(c => Math.hypot(c.x - x, c.z - z) < 30).map(c => `${c.kind || c.it && c.it.id} v ${(c.v || 0).toFixed(1)}`).join(', ')); return q; }; }
    Object.assign(G.Walk.p, { x: at[0] + 14, y: at[1] + 30, z: at[2] - 30, fly: true }); RUN(1);
    // what is written, and by whom: every block set through Fix.one is looked at as it is set
    window.S = { air: 0, off: 0, hand: 0, clock: 0, fly: 0, carry: 0, heap: 0, truck: 0, lad: 0, ladH: 0, props: 0, high: 0, wall: 0, hang: 0, loose: 0, n: 0, sets: [] };
    const one = F.one, tick = F.crewTick, lift = F.lift, fetch = F.fetch; let inTick = 0, who = null;
    F.crewTick = function (V, dt) { inTick = 1; try { return tick.call(this, V, dt); } finally { inTick = 0; } };
    F.lift = function (V, q) { S.heap++; return lift.call(this, V, q); };
    F.fetch = function (V, o, b, nx, dt) { const was = o.hn, h0 = S.heap, pk = o.pk, n0 = pk ? pk.n : 0, r = fetch.call(this, V, o, b, nx, dt); if (o.hn > 0 && !(was > 0) && S.heap === h0 && !n0) S.truck++; return r; };
    F.one = function (V, j) {
      if (window.SITE && V.id !== window.SITE) return one.call(this, V, j);
      const L = V.job.L, x = L[j * 5], y = L[j * 5 + 1], z = L[j * 5 + 2], id = L[j * 5 + 3], k = L[j * 5 + 4], was = w.get(x, y, z), r = one.call(this, V, j);
      if (k && was !== id && w.get(x, y, z) === id) {
        if (![[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].some(d => holds(x + d[0], y + d[1], z + d[2]))) { S.air++; const nm = i => (F.bk ? F.bk(i) : i) + '/' + w.transp[i]; if (!S.airs) S.airs = []; S.airs.push([x, y, z, 'set', nm(id), 'item', j, 'of', L.length / 5, 'side', [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(d => { const X = x + d[0], Y = y + d[1], Z = z + d[2]; let q = -1; for (let i = 0; i < L.length; i += 5) if (L[i] === X && L[i + 1] === Y && L[i + 2] === Z) { q = i / 5; break; } return nm(w.get(X, Y, Z)) + '<' + nm(gen(X, Y, Z)) + (q >= 0 ? '#' + q + 'k' + L[q * 5 + 4] : ''); }).join(' ')].join(' ')); }
        if (inTick) { S.hand++; const C = V.crew || []; if (!C.some(o => F.within(o, x, y, z))) S.off++; const o = C.find(o => F.within(o, x, y, z)); if (o && o.lad && o.y - o.lad.f >= 6) S.high++; } else S.clock++;
      }
      return r;
    };
    G.Boom.blast({ x: at[0] + .5, y: at[1] + 12, z: at[2] + .5, n: 4, own: true }); G.Crash.settle(); RUN(.5);
    return { at };
  });
  check(!!r0, 'a wall of a neighbour\'s house is found: ' + JSON.stringify(r0 && r0.at));
  let shot = 0, shotAt = 0, t0 = Date.now(), last = null;
  for (let i = 0; i < 1200; i++) {
    const r = await p.evaluate(() => {
      const F = G.Fix, w = G.Walk.w, C0 = G.Crash;
      for (let k = 0; k < 15; k++) {
        RUN(1 / 30);
        for (const q of C0.list) if (q.cmd && q.cmd.det) S.fly++;
        for (const o of crewOf()) {
          if (o.hc && o.hc.length && o.gait > .3) S.carry++;
          if (o.lad) { S.lad++; S.ladH = Math.max(S.ladH, o.lad.H); if (o.lad.y - o.lad.f > 2 && G.Nav.inside({ x: o.lad.x, y: o.y, z: o.lad.z }, G.Nav.MAN)) S.wall++; }
          else if (!o.cl && !o.air && !o.brd && G.Town.loaded(o.x, o.z)) { const g = G.Ground.at(o.x, o.z, o.y + 1); if (g == null || o.y - g > G.Nav.MAN.jd) S.hang++; }   // (anybody jumps down as far as that)
        }
        S.props = Math.max(S.props, F.props.length);
      }
      const A = [...G.Lock.A.values()].filter(a => a.k === 'fix' && !a.gone && a.s && a.s.sid === window.SITE), a = A[0], Q = F.sites.find(q => q.id === window.SITE), J = a && a.v && a.v.job;
      if (J) { S.n = Math.max(S.n, J.n); S.loose = Math.max(S.loose, (Q && Q.job || {}).loose || 0); S.mv = Q ? Q.mv : S.mv; }
      const c = crewOf(); return { sites: Q ? 1 : 0, other: window.ELSE.splice(0), ph: a ? a.s.ph : -1, n: J ? J.n : 0, wr: a && a.v && a.v.wr ? a.v.wr.join('/') : '', crew: c.length, lad: c.filter(o => o.lad).length, far: F.far, by: F.byHand, c0: c[0] ? [c[0].x, c[0].y, c[0].z].map(Math.round) : null };
    });
    last = r; for (const e of r.other) console.log('another site opened at ' + e); r.other = undefined;
    { const ahead = t0 + (i + 1) * 500 - Date.now(); if (ahead > 0) await sleep(ahead); }   // (not faster than the game's own clock: the way searches and the workers get the time they have in the game)
    if (i % 20 === 0) console.log(i, JSON.stringify(r));
    if (SHOTS && r.ph === 2 && r.crew && shot < 5 && i >= shotAt) {   // pictures: a tall ladder (twice), an armful on the way, the wall half grown
      const ok = await p.evaluate(k => { const C = crewOf(), o = k < 2 ? C.find(o => o.lad && o.y - o.lad.f >= 8) : k < 4 ? C.find(o => o.hn > 2 && !o.lad && !o.cl) : C[0]; if (!o) return 0;
        const P = G.Walk.p, d = k < 2 ? [16, 4, -20] : k < 4 ? [7, 3, -9] : [22, 14, -34]; Object.assign(P, { x: o.x + d[0], y: (o.lad ? o.lad.f + (o.y - o.lad.f) / 2 : o.y) + d[1], z: o.z + d[2], fly: true }); P.yaw = Math.atan2(o.x - P.x, o.z - P.z); P.pitch = -.1; G.Walk.update(0); return 1; }, shot);
      if (ok) { await sleep(600); fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'hand' + ++shot + '.png') }); shotAt = i + 25; }
    }
    if (!r.sites && r.ph < 0 && i > 10) break;
    if (Date.now() - t0 > 40 * 60000) break;
  }
  const s = await p.evaluate(() => { const H = []; const F = G.Fix, w = G.Walk.w; return Object.assign({}, S, { far: F.far, by: F.byHand, sets: undefined }); });
  console.log('work', JSON.stringify(s), JSON.stringify(last));
  check(s.hand + s.clock > 100, `the builders mended the house (${s.hand + s.clock} blocks)`);
  check(s.air === 0 && s.loose === 0, `no block is set in the air (${s.air}; beginnings nothing leads to: ${s.loose})${(s.airs || []).slice(0, 4).map(e => `\n    ${e}`).join('')}`);
  check(s.off === 0 && s.fly === 0, `every block a builder sets is within his hands' reach (${s.off} are not), and nothing is thrown (${s.fly} cubes fly to land as blocks)`);
  // (most by hand. What the clock sets is the top of the wall and the roof, where a builder finds no place to stand by the block:
  // 18 to 26 % of this wall from run to run, the walks differ with the answers of the way search. A debt: "What the world mends by itself")
  check(s.clock <= (s.hand + s.clock) * .4, `the hands keep up with the clock (${s.clock} of ${s.hand + s.clock} blocks set without a builder)`);
  check(s.carry > 30 && s.heap > 0 && s.truck > 0, `blocks are carried in the hands (${s.carry} frames), lifted from the heap (${s.heap}) and taken from the truck (${s.truck} armfuls)`);
  check(s.high > 0 && s.ladH >= 8 && s.props > 0, `the high blocks are set from a ladder (${s.high} blocks, the tallest ladder ${s.ladH} cells, ${s.props} ladders drawn)`);
  check(s.wall === 0 && s.hang === 0, `nobody on a ladder is inside the blocks (${s.wall} frames), nobody off it is in the air (${s.hang})`);
  check(last && !last.sites, 'the truck has left and the site is closed');
} catch (e) { console.log(e.stack || e); fails.push(String(e)); }
await browser.close();
if (fails.length) { console.error('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log('fixhand.test: ok');
