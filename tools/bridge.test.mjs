// Gravity for the whole world (src/game/78_bear.js): node tools/bridge.test.mjs
// A real viaduct of world 20261129. The pickaxe takes a slice out of a pier: the deck the pier carried comes down, as one step of the
// history with the cut, and one undo brings back the pier and the bridge, cell for cell. A block put into the air stands, and a block
// taken from beside it takes nothing along (gravity acts on the loss of support, never on its absence). A tap on the deck asks a
// picture of a few thousand cells, the cut pier one that reaches the next piers; no frame waits for either.
import './chrome.mjs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
let [BX, BY, BZ] = (process.env.AT || '0,0,0').split(',').map(Number); const KIND = process.env.KIND || 'viaduct', SEED = +(process.env.SEED || 20261129), POW = +(process.env.POW || 3), DIG = !!process.env.DIG;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(); page.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(5000);
  { const L = await ev(`(() => { const w = G.Walk.w, p = G.Walk.p; return G.Span.find(w.T, p.x, p.z, ${+(process.env.R || 4000)}).map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.z), b.name, b.sp.i1 - b.sp.i0, Math.round(Math.hypot(b.x - p.x, b.z - p.z))]).sort((a, b) => a[5] - b[5]); })()`);
    console.log('bridges near home [x, y, z, kind, points, far]', JSON.stringify(L.slice(0, 14)));
    // the nearest long one of the kind (16 points or more): a short span between two hills is held by its banks, whatever pier is cut
    if (!process.env.AT) { const b = L.find(b => b[3] === KIND && b[4] >= 16) || L.find(b => b[3] === KIND) || L[0]; if (!b) throw new Error('no bridge'); [BX, BY, BZ] = b; console.log('going to', JSON.stringify(b)); } }
  await ev(`(() => { const W = G.Walk, w = W.w, p = W.p; window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    // (no traffic: a vehicle of the road drives on to the cut bridge, falls and breaks more of the pier, and then the cells are not those of the cut)
    G.Law.harm = () => false; G.Fix.on = 0; { const T = G.Town; T.carT = T.routeT = T.rdN = T.lotT = 1e9; T.cars.length = 0; } if (!p.fly) W.act('fly'); Object.assign(p, { x: ${BX} + .5, y: ${BY} + 30, z: ${BZ} + .5, vy: 0 }); return 1; })()`);
  for (let k = 0; k < 40; k++) { const r = await ev(`(async () => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 1500); let n = 0; for (let cz = (${BZ} - 70) >> 4; cz <= (${BZ} + 70) >> 4; cz++) for (let cx = (${BX} - 70) >> 4; cx <= (${BX} + 70) >> 4; cx++) if (!w.cols.has(G.ckey ? G.ckey(cx, cz) : cx + ',' + cz)) n++; return [w._idle, n, w.cols.size]; })()`); if (k % 5 === 0) console.log('land', r); if (r[1] === 0 && k > 3) break; await sleep(700); }
  // the piers of the span from its own geometry (Span.cell): at arc a = P/2 + k P from its start
  const piers = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Span.find(T, ${BX}, ${BZ}, 40), b = L.sort((a, b) => Math.hypot(a.x - ${BX}, a.z - ${BZ}) - Math.hypot(b.x - ${BX}, b.z - ${BZ}))[0], r = b.r, sp = b.sp;
    const ST = Math.hypot(r.px[1] - r.px[0], r.pz[1] - r.pz[0]), Pp = sp.P || (r.cls === 1 || r.cls === 5 ? 16 : r.cls >= 3 ? 64 : 48), out = [];
    for (let a = Pp / 2 + (sp.P ? 0 : 1); a < sp.L - 6; a += Pp) { if (a <= 6) continue; const f = sp.i0 - .5 + a / ST, i = Math.max(0, Math.min(r.n - 2, Math.floor(f))), t = f - i, x = Math.round(r.px[i] + (r.px[i + 1] - r.px[i]) * t), z = Math.round(r.pz[i] + (r.pz[i + 1] - r.pz[i]) * t), y = Math.floor(r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t);
      let g = y - 6; while (g > 2 && w.get(x, g, z) && w.transp[w.get(x, g, z)] !== 2) g--; let n = 0; for (let Y = y - 6; Y > Math.max(2, y - 200); Y--) { const id = w.get(x, Y, z); if (!id || w.transp[id] === 2) break; n++; }
      out.push([x, z, y, n, String((w.pal[w.get(x, y - 8, z)] || [])[0]), Math.floor(T.at(x, z))]); }
    return { kind: b.name, L: sp.L, P: Pp, cls: r.cls, w: r.w, out }; })()`);
  console.log('span', JSON.stringify(piers));
  const pick = piers.out.filter(q => q[3] > 8).sort((a, b) => Math.hypot(a[0] - BX, a[1] - BZ) - Math.hypot(b[0] - BX, b[1] - BZ))[+(process.env.NTH || 0)]; if (!pick) throw new Error('no pier found');
  await ev(`(() => { const p = G.Walk.p; Object.assign(p, { x: ${pick[0]} + 40.5, y: ${pick[2]} + 14, z: ${pick[1]} + 40.5, vy: 0, yaw: Math.atan2(-40, -40) + Math.PI, pitch: -.5 }); return 1; })()`);
  for (let k = 0; k < 12; k++) { await ev(`(async () => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 1500); return 1; })()`); await sleep(700); }
  const [px, pz, pt] = pick, pg = pt - 6 - pick[3], py = pt - 6 - Math.min(20, pick[3] >> 1);
  const count = `(() => { const w = G.Walk.w; let deck = 0, all = 0; for (let Z = ${pz} - 45; Z <= ${pz} + 45; Z++) for (let X = ${px} - 45; X <= ${px} + 45; X++) for (let Y = ${pt} - 10; Y <= ${pt} + 6; Y++) { const id = w.get(X, Y, Z); if (id && w.transp[id] !== 2) { all++; if (Y >= ${pt} - 3) deck++; } } return [deck, all]; })()`;
  let ok = 0; const check = (c, what) => { assert(c, what); ok++; console.log('✓', what); }, errs = []; page.on('pageerror', e => errs.push(e.message));
  const rest = async () => { await ev('run(.5)'); for (let k = 0; k < 80; k++) { await ev('run(.5)'); await sleep(200); if (!(await ev('(G.Bear.busy() ? 1 : 0) + G.Crash.wait.size + G.Crash.jobs.size + (G.Crash.bat ? 1 : 0) + G.Crash.list.length + G.Crash.parts.length'))) break; } await ev('run(1)'); };
  // the air of part 1: beside the pier and above the deck, at the first height where nothing lies within two cells of the blocks (by a
  // short viaduct between hills pier + 12, deck + 9 is a hillside, and a block that leans on a hillside is held by it)
  const air = await ev(`(() => { const w = G.Walk.w, x = ${px} + 12, z = ${pz} + 12; for (let y = ${pt} + 9; y < ${pt} + 80; y++) { let free = true; for (let Y = y - 2; Y <= y + 3 && free; Y++) for (let Z = z - 2; Z <= z + 2 && free; Z++) for (let X = x - 2; X <= x + 4; X++) if (w.get(X, Y, Z)) { free = false; break; } if (free) return [x, y, z]; } return null; })()`); if (!air) throw new Error("no air beside the pier");
  // every block of the place, as one number (the world before and after must be the same world)
  const sum = `(() => { const w = G.Walk.w; let h = 2166136261, n = 0; for (let Y = ${pg} - 4; Y <= ${Math.max(pt + 14, air[1] + 2)}; Y++) for (let Z = ${pz} - 60; Z <= ${pz} + 60; Z++) for (let X = ${px} - 60; X <= ${px} + 60; X++) { const id = w.get(X, Y, Z); if (id && w.transp[id] !== 2) { n++; h = Math.imul(h ^ (id + X * 31 + Y * 131 + Z * 977), 16777619) >>> 0; } } return [h, n]; })()`;
  const pick1 = (cells, mode) => ev(`(() => { const B = G.Build, m = B.mode; B.mode = '${mode}'; const n = B.setBlocks(${JSON.stringify(cells)}); B.mode = m; return n; })()`);
  // the pace of the frame while gravity works: every look of Bear.update that took a picture. The measure is the look nine of ten stay
  // under, with a bound on the worst: one look is a few steps of BEAR.ms and the pause of a garbage collection falls into some look or
  // other (probed: the slow steps read three bricks in 0.0 ms and took 5), so the longest look alone says what the machine did
  await ev(`(() => { const B = G.Bear, u = B.update; window.BU = 0; window.BUL = []; B.update = function (dt) { const on = !!(this.run && !this.run.sent) || this.q.length > 0, t = performance.now(); u.call(this, dt); const d = performance.now() - t; if (on && d > .05) BUL.push(d); BU = Math.max(BU, d); }; return 1; })()`);
  await rest(); const asks0 = await ev('G.Bear.asks'); await ev('run(10)'); await rest();
  const idle = await ev('G.Bear.asks') - asks0; console.log('questions asked in 10 s of a world left alone:', idle);
  const S0 = await ev(sum), before = await ev(count), steps0 = await ev('G.Hist.list.length'); console.log('pier at', px, py, pz, 'ground', pg, 'deck top', pt, 'blocks [deck, girder and deck]', before, 'sum', S0);

  // 1. blocks in the air
  const stone = await ev(`(() => { const w = G.Walk.w; for (let id = 1; id < w.pal.length; id++) if (w.pm[id] === G.MAT.stone) return id; return 1; })()`), [ax, ay, az] = air; console.log("air at", ax, ay, az, "deck +", ay - pt);
  await pick1([[ax, ay, az, stone], [ax + 1, ay, az, stone], [ax + 2, ay, az, stone], [ax + 1, ay + 1, az, stone]], 'add'); await rest();
  check(await ev(`[0, 1, 2].every(d => G.Walk.w.get(${ax} + d, ${ay}, ${az}) === ${stone}) && G.Walk.w.get(${ax} + 1, ${ay} + 1, ${az}) === ${stone}`), 'blocks put into the air stand in the air');
  await pick1([[ax + 1, ay, az, 0]], 'del'); await rest();
  check(await ev(`G.Walk.w.get(${ax}, ${ay}, ${az}) === ${stone} && G.Walk.w.get(${ax} + 2, ${ay}, ${az}) === ${stone} && G.Walk.w.get(${ax} + 1, ${ay} + 1, ${az}) === ${stone} && G.Hist.list[G.Hist.at - 1].cells === 1`), 'a block taken out of them takes nothing along (the one on top of it stays too)');
  await ev('G.Hist.undo(G.Walk.w); G.Hist.undo(G.Walk.w); 1'); await rest();
  check(JSON.stringify(await ev(sum)) === JSON.stringify(S0), 'both steps undone: the world as it was');

  // 2. a tap on the deck: nothing comes down, and the question is a small one
  const tap = await ev(`(() => { const w = G.Walk.w; let y = ${pt} + 6; while (y > ${pt} - 6 && !(w.get(${px}, y, ${pz}) && w.transp[w.get(${px}, y, ${pz})] !== 2)) y--; return y; })()`), a1 = await ev('G.Bear.asks');
  await pick1([[px, tap, pz, 0]], 'del'); await rest();
  const L1 = await ev('JSON.stringify(G.Bear.last)'), n1 = await ev('G.Hist.list[G.Hist.at - 1].cells'); console.log('a tap on the deck: picture', L1, 'pictures taken', await ev('G.Bear.asks') - a1);
  check(n1 === 1, 'a cell taken from the deck brings nothing down'); check(JSON.parse(L1).cells < 60000, 'and its picture is small: ' + JSON.parse(L1).cells + ' cells');
  await ev('G.Hist.undo(G.Walk.w); 1'); await rest();

  // 3. the pier cut through by the pickaxe
  const C = await ev(`(() => { const w = G.Walk.w, C = []; for (let Y = ${py} - 2; Y <= ${py} + 2; Y++) for (let Z = ${pz} - 8; Z <= ${pz} + 8; Z++) for (let X = ${px} - 8; X <= ${px} + 8; X++) { const id = w.get(X, Y, Z); if (id && w.transp[id] !== 2) C.push([X, Y, Z, 0]); } return C; })()`);
  await ev('BU = 0; BUL.length = 0'); const a2 = await ev('G.Bear.asks'); await pick1(C, 'del'); await rest();
  const after = await ev(count), last = await ev('(() => { const c = G.Hist.list[G.Hist.at - 1]; return [c.e, c.cells, c.out, G.Hist.list.length]; })()'), L2 = JSON.parse(await ev('JSON.stringify(G.Bear.last)')), bu = await ev('BU'), [looks, p90] = await ev('(() => { const a = BUL.slice().sort((x, y) => x - y); return [a.length, a[Math.floor(a.length * .9)] || 0]; })()');
  console.log('the pickaxe took', C.length, 'cells of the pier: deck', before[0], '→', after[0], 'step', JSON.stringify(last), 'last picture', JSON.stringify(L2), 'pictures', await ev('G.Bear.asks') - a2, 'looks of Bear.update', looks, 'nine of ten under', p90.toFixed(1), 'ms, the longest', bu.toFixed(1), 'ms');
  check(before[0] - after[0] > 2500, 'the deck the pier carried comes down: ' + (before[0] - after[0]) + ' blocks of deck');
  check(last[0] === '⛏️' && last[3] === steps0 + 1 && last[2] > C.length + 2500, 'as one step of the history with the cut (' + last[2] + ' blocks taken away)');
  check(L2.r >= 48 && !L2.lean, 'the picture grew until its answer leaned on no edge (reach ' + L2.r + ', ' + L2.cells + ' cells)');
  check(looks >= 10 && p90 < 8 && bu < 50, 'no frame waited for gravity: the pictures were taken over ' + looks + ' looks, nine of ten under ' + p90.toFixed(1) + ' ms, the longest ' + bu.toFixed(1) + ' ms');
  check(await ev(`(() => { const w = G.Walk.w, C = G.Crash, c = G.Hist.list[G.Hist.at - 1], R = c.rec; let n = 0; for (let i = 0; i < R.length; i++) { const id = R.to(i); if (id && w.transp[id] !== 2 && w.get(R.x(i), R.y(i), R.z(i)) === id && C.loose(w, R.x(i), R.y(i), R.z(i))) n++; } return n; })()`) === 0, 'what came down lies on something');
  if (process.env.SHOT) { for (let k = 0; k < 6; k++) { await ev(`(async () => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 1500); return 1; })()`); await sleep(700); } await page.screenshot({ path: path.join(ROOT, 'tmp', 'bridge_cut.png') }); }
  // 4. one undo brings back the pier and the bridge; a redo takes them again, and nothing is asked twice
  const S1 = await ev(sum); await ev('G.Hist.undo(G.Walk.w); 1'); await rest();
  check(JSON.stringify(await ev(sum)) === JSON.stringify(S0), 'one undo brings back the pier and the bridge, cell for cell');
  await ev('G.Hist.redo(G.Walk.w); 1'); await rest();
  check(JSON.stringify(await ev(sum)) === JSON.stringify(S1), 'a redo takes them away again, the same cells'); check(await ev('G.Hist.list.length') === steps0 + 1, 'and makes no new step');
  check(idle === 0, 'a world left alone asks gravity nothing');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }
