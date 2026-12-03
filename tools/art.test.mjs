// The things of the world, the backpack and the chests (src/game/79_art.js), in headless Chrome: node tools/art.test.mjs
//   HTML=/path/to/index.html node tools/art.test.mjs   — against another build
//  1. every artifact model is drawn from its line (size as declared, voxels in it); the table has 104 things, each with its mechanic
//  2. the nests around the player follow the seed: the same things in the same places after a reset; a new seed lays out other things
//  3. a tap takes a thing into the backpack; the nest stays empty after a rescan; a thing put down lies where it was put
//  4. a chest: its contents follow from its key; a thing put in and taken out changes it; taking the chest takes all inside
//  5. the store: what was taken, put down, changed and dug comes back after a reload (Ent pack → reset → load)
//  6. the mechanics: a water pistol pours bits with its own numbers and runs dry; bubbles fly, drift and pop; a spade digs earth and not
//     stone; a spyglass narrows the view; a telescope is set up on its legs and looked through; the optic pass draws without a GL error
//  7. treasure: a cache dug up brings a chest with coins and maybe the next map; the map of a chest leads to a cache that exists
//  8. the network rows: taken / put down / chest / dug applied on another device give the same world
//  9. townsfolk: the toys of their occupations are things of the world (bubbles, water pistols, binoculars, telescopes, spades)
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261202);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('page error:', e.message); });
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page');
await sleep(4000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); localStorage.removeItem('hsh.bag'); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w', 'the world');
await page.evaluate(async () => { const W = G.Walk, w = W.w, s = w.meta.spawn, t = performance.now(); do { w.update(s.x, s.y, s.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 60000); return 1; });   // yields: the workers' columns come back between updates
await page.evaluate(() => { for (let i = 0; i < 120; i++) G.Walk.update(1 / 60); });

let fails = 0; const ok = (c, what, v) => { console.log((c ? '✓ ' : '✗ ') + what + (v !== undefined ? '  ' + JSON.stringify(v) : '')); if (!c) fails++; };
const R = await page.evaluate(() => {
  const A = G.Art, W = G.Walk, w = W.w, out = {};
  A.init(); out.n = A.items.length; out.bad = [];
  for (const it of A.items) { try { const m = it.model, s = it.meta.size; if (!m || m.size[0] !== s[0] || m.size[1] !== s[1] || m.size[2] !== s[2]) out.bad.push(it.id); } catch (e) { out.bad.push(it.id + ': ' + e.message); } }
  out.mechs = [...new Set(A.items.map(i => i.def.meta.art.m))].sort();
  out.places = Object.fromEntries(Object.entries(A.by).map(([k, B]) => [k, B.l.length]));
  // 2. the nests
  const snap = () => [...A.units.values()].map(u => u.k + '=' + u.s + '@' + u.x.toFixed(1) + ',' + u.z.toFixed(1)).sort();
  A.scan(); const a = snap(); A.reset(w); A.scan(); const b = snap();
  out.nests = a.length; out.same = a.join() === b.join(); out.kinds = [...new Set([...A.units.values()].map(u => u.k[0]))].sort().join('');
  out.sample = a.slice(0, 6);
  return out;
});
ok(R.n === 104, 'the table: 104 things', R.n); ok(!R.bad.length, 'every model is drawn at its declared size', R.bad.slice(0, 5));
ok(R.mechs.join() === 'bub,chest,dig,keep,look,map,spray', 'mechanics', R.mechs); console.log('  places', JSON.stringify(R.places));
ok(R.nests > 0 && R.same, 'nests around the spawn follow the seed', { n: R.nests, kinds: R.kinds }); console.log('  ', R.sample.join('  '));

// 3–8 on a floor of stone and earth high in the sky above the house
const M = await page.evaluate(() => {
  const A = G.Art, UI = G.ArtUI, W = G.Walk, w = W.w, B = w.B, J = G.Jet, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.min(330, Math.floor(s.y) + 60), out = {};
  const fill = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(x, y, z, id); };
  fill(X - 30, Y - 6, Z - 30, X + 30, Y + 14, Z + 30, 0); fill(X - 30, Y - 3, Z - 30, X + 30, Y - 1, Z + 30, B.stone); fill(X - 30, Y - 3, Z, X + 30, Y - 1, Z + 30, w.bid(G.MAT.dirt, '#7a5a3a'));
  const stand = (x, z, yaw, pitch) => { const p = W.p; p.fly = false; p.x = x; p.y = Y; p.z = z; p.vy = 0; p.yaw = yaw || 0; p.pitch = pitch || 0; W.eyeY = Y + 8; return p; };
  const run = n => { for (let i = 0; i < n; i++) W.update(1 / 60); };
  const bag0 = A.bag.length; A.bag.length = 0;
  // 3. take, rescan, put down
  stand(X + .5, Z - 10.5, 0); const u = A.spawn('t-test', 'spy_brass', X + .5, Y, Z - 7, 0, 'h'); A.no.set('t-test', A.it('spy_brass'));
  W.setMode('look');
  const eye = [X + .5, Y + 3, Z - 10.5], dv = [u.x - eye[0], u.y + .3 - eye[1], u.z - eye[2]], dl = Math.hypot(...dv), ray = A.pickRay(eye, dv.map(v => v / dl), 30);
  out.ray = !!(ray && ray.art === u);
  G.Build.tap(ray); out.took = A.has('spy_brass') === 1 && !A.units.has('t-test') && A.gone.has('t-test');
  A.scan(); out.stays = !A.units.has('t-test');
  stand(X + .5, Z - 10.5, 0); const d = A.put('spy_brass'); out.put = !!d && A.has('spy_brass') === 0 && A.drops.has(d.k) && Math.abs(d.z - (Z - 7.5)) < 1;
  if (d) A.take(d, true); out.back = A.has('spy_brass') === 1; if (!out.back) A.add('spy_brass');
  // 4. a chest
  const ck = 't-chest', c0 = A.inside(ck), c1 = A.inside(ck); out.chest = { c0, same: c0.join() === c1.join() };
  const cu = A.spawn(ck, 'chest', X + 3.5, Y, Z - 6, 0, 'g'); UI.open(cu); UI.act('art-in', { dataset: { s: 'spy_brass' } }); const c2 = A.inside(ck);
  out.chestIn = c2.length === c0.length + 1 && c2.includes('spy_brass') && !A.has('spy_brass');
  UI.act('art-out', { dataset: { s: c2[0], i: '0' } }); out.chestOut = A.inside(ck).length === c0.length && A.has(c2[0]) >= 1;
  UI.close();
  // 5. the store survives a reload
  const pk = G.Ent.pack(w), before = { gone: [...A.gone].sort().join(), drops: [...A.drops.keys()].sort().join(), box: JSON.stringify([...A.box]) };
  A.reset(w); G.Ent.load(pk, w);
  out.store = before.gone === [...A.gone].sort().join() && before.drops === [...A.drops.keys()].sort().join() && before.box === JSON.stringify([...A.box]);
  out.storeN = G.Ent.size(pk).art;
  // 6. mechanics
  A.add('sq_small'); stand(X + .5, Z - 4.5, 0, 0); A.hold('sq_small'); out.mode = G.Build.mode;
  const f = W.focus(); out.green = f.a + '/' + f.hold;
  J.list.length = 0; for (let i = 0; i < 30; i++) { A.use(null); run(1); } const bits = J.list.filter(p => p.J).length; out.spray = bits;
  for (let i = 0; i < 300; i++) A.use(null); out.dry = A.tank.sq_small <= 0;
  A.add('bub_jar'); A.hold('bub_jar'); J.list.length = 0; for (let i = 0; i < 10; i++) { A.use(null); run(2); }
  const nb = J.list.filter(p => p.k === 3).length; const y0 = J.list.filter(p => p.k === 3).reduce((a, p) => a + p.y, 0) / Math.max(1, nb); run(60);
  const nb2 = J.list.filter(p => p.k === 3).length, y1 = J.list.filter(p => p.k === 3).reduce((a, p) => a + p.y, 0) / Math.max(1, nb2); run(600); const nb3 = J.list.filter(p => p.k === 3).length;
  out.bub = { nb, nb2, nb3, rise: +(y1 - y0).toFixed(2) };
  // a spade digs earth, not stone
  A.add('spade'); A.hold('spade'); const ex = X + .5, ez = Z + 4;
  const dirt = { x: Math.floor(ex), y: Y - 1, z: Math.floor(ez) }, st = { x: Math.floor(ex), y: Y - 1, z: Z - 4 };
  A.use(Object.assign({}, dirt)); out.dug = !w.get(dirt.x, dirt.y, dirt.z) && !w.get(dirt.x, dirt.y - 1, dirt.z);
  A.lastUse = 0; A.use(Object.assign({}, st)); out.stone = !!w.get(st.x, st.y, st.z);
  // a spyglass narrows the view; looking away from it ends it
  A.add('spy_pirate'); A.hold('spy_pirate'); A.lastUse = 0; A.use(null); out.zoom = A.zoom; run(2); const fov = W.cam.fov; out.view = !!A.view; out.opt = G.Optic.on;
  const gl = G.gl || null; out.glErr = 0;
  A.lastUse = 0; A.use(null); out.unzoom = A.zoom === 1 && !A.view;
  // a kaleidoscope and night vision: the optic pass is on
  A.add('kal_classic'); A.hold('kal_classic'); A.lastUse = 0; A.use(null); out.kal = G.Optic.on && A.view && A.view.A.f === 'k'; A.unlook();
  // a telescope is set up on its legs and looked through; walking away ends it
  A.add('tele_tri'); A.hold('tele_tri'); A.lastUse = 0; A.use(null); out.tele = { view: !!A.view, stand: !!(A.view && A.view.u), zoom: A.zoom, hand: G.Build.mode };
  stand(X + .5, Z - 14.5, 0); run(2); out.teleOff = !A.view;
  A.free(); out.free = G.Build.mode === 'look';
  // 7. treasure
  let c = null; for (let gx = 0; gx < 40 && !c; gx++) c = A.cache(gx, 3); out.cache = !!c;
  if (c) { const n0 = A.drops.size; A.dugAt(c.x + .5, Y, c.z + .5, { find: 1 }); const dd = [...A.drops.values()].pop(); out.hoard = A.drops.size === n0 + 1 && dd.s === 'chest' && dd.c.filter(x => x === 'coin').length >= 2 && A.dug.has(c.k); out.hoardC = dd.c; A.lose(dd.k); }
  const mk = A.mapFor('x1'), q = mk.split(',').map(Number); out.map = !!A.cache(q[0], q[1]);
  // 8. the network rows give the same world
  const e1 = A.netIn(['t', 'gx_y']), e2 = A.netIn(['d', 'dn_1', 'chest', X + 2, Y, Z + 2, 1, 'coin,spade']), e3 = A.netIn(['b', 'dn_1', 'coin']), e4 = A.netIn(['q', '5,5']), e5 = A.netIn(['zz', 'a']);
  out.net = !!e1 && A.gone.has('gx_y') && !!e2 && A.drops.get('dn_1').c.join() === 'coin' && A.dug.has('5,5') && !e5;
  A.lose('dn_1');
  // 9. the toys of townsfolk
  out.toys = ['bubbles', 'squirt', 'birds', 'stars', 'dig'].map(k => G.Lib.byId[(G.MIND_TOY || {})[k] ? G.MIND_TOY[k].id : ''] ? 1 : 0);
  A.bag.length = 0; return out;
});
console.log(JSON.stringify(M));
ok(M.ray && M.took && M.stays, 'a tap takes a thing into the backpack, its nest stays empty', [M.ray, M.took, M.stays]);
ok(M.put && M.back, 'a thing put down lies in front of the player and can be taken again', [M.put, M.back]);
ok(M.chest.same && M.chest.c0.length >= 2 && M.chestIn && M.chestOut, 'a chest: contents from its key, put in, take out', M.chest.c0);
ok(M.store, 'the store brings it all back after a reload', M.storeN);
ok(M.mode === 'art' && M.green === 'art-use/act', 'a thing in the hand: the green button uses it, held', M.green);
ok(M.spray > 20 && M.dry, 'a water pistol pours its own bits and runs dry', M.spray);
ok(M.bub.nb >= 10 && M.bub.rise > 0 && M.bub.nb3 < M.bub.nb2, 'bubbles fly up, drift and pop', M.bub);
ok(M.dug && M.stone, 'a spade digs earth two deep, not stone', [M.dug, M.stone]);
ok(M.zoom === 6 && M.view && M.opt && M.unzoom, 'a spyglass narrows the view ×6 and puts its frame round it', M.zoom);
ok(M.kal, 'a kaleidoscope folds the picture');
ok(M.tele.view && M.tele.stand && M.tele.zoom === 40 && M.teleOff, 'a telescope is set up on its legs, ×40, walking away ends it', M.tele);
ok(M.cache && M.hoard, 'a cache dug up brings a chest with coins', M.hoardC); ok(M.map, 'a map leads to a cache that exists');
ok(M.net, 'the network rows apply and odd ones are refused');
ok(M.toys.every(Boolean), 'the toys of townsfolk are things of the world', M.toys);
// a few frames with the optic pass on (a kaleidoscope, night vision) and at night through a telescope: no GL errors, no page errors
const O = await page.evaluate(async () => {
  const A = G.Art, W = G.Walk, gl = document.querySelector('canvas').getContext('webgl2'), out = [];
  for (const id of ['kal_bead', 'bino_night', 'thermal', 'gfly', 'tele_refl']) { A.add(id); A.hold(id); A.lastUse = 0; A.use(null); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); out.push(id + ':' + gl.getError()); A.unlook(); A.free(); }
  return out;
});
ok(O.every(s => s.endsWith(':0')), 'the optic pass draws without GL errors', O);
// through a spyglass the camera still turns with the player (a narrower view, not a frozen one)
const F = await page.evaluate(async () => {
  const A = G.Art, W = G.Walk, p = W.p, c = W.cam, fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), out = [];
  A.add('spy_brass'); A.hold('spy_brass'); A.lastUse = 0; A.use(null);
  for (const [yaw, pitch] of [[.7, .4], [-2, -.3]]) { p.yaw = yaw; p.pitch = pitch; await fr(); const f = W.cam.f; out.push(Math.hypot(f[0] - Math.cos(pitch) * Math.sin(yaw), f[2] - Math.cos(pitch) * Math.cos(yaw)) < .05 && Math.abs(f[1] - Math.sin(pitch)) < .05); }
  out.push(W.cam.fov < .2); A.unlook(); A.free(); return out;
});
ok(F.every(Boolean), 'looking through a spyglass, the view turns with the head', F);

// the ground and the town: with every ground nest full the land is strewn; in the nearest town the benches, the stops and the playgrounds hold things
const T = await page.evaluate(() => {
  const A = G.Art, W = G.Walk, w = W.w, p = W.p, out = {};
  const g0 = G.ART.P.g; G.ART.P.g = 1; A.units.clear(); A.no.clear(); A.scan(); out.ground = [...A.units.values()].filter(u => u.k[0] === 'g').length; G.ART.P.g = g0; A.units.clear(); A.no.clear();
  const S = G.Settle.over(w.T, -3000, -3000, 3000, 3000, []).filter(s => s.kind).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (!S) return out; const P = G.Settle.plan(w, S), q = P.seats[0] || P.stops[0]; out.town = [S.x, S.z, P.seats.length, P.stops.length, (P.play || []).length];
  p.fly = true; p.x = q.x; p.z = q.z; p.y = P.y + 8; const t = performance.now(); for (; performance.now() - t < 15000;) { w.update(p.x, p.y, p.z, 120, w.fx, w.fz); if (w._idle) break; }
  out.loaded = G.Town.loaded(q.x, q.z);
  A.scan(); const ks = {}; for (const [k, v] of A.no) { const c = k[0]; ks[c] = ks[c] || [0, 0]; ks[c][0]++; if (v) ks[c][1]++; } out.nests = ks;
  out.units = [...A.units.values()].map(u => u.k[0] + ':' + u.s).slice(0, 12);
  return out;
});
ok(T.ground > 5, 'ground nests lay things on the land', T.ground); console.log('  town', JSON.stringify(T.town), 'loaded', T.loaded);
ok(T.nests && T.nests.b && T.nests.b[1] > 0, 'benches of the town hold things', T.nests); console.log('  ', T.units.join(' '));
console.log('errors so far', errs.length);
await browser.close(); process.exit(fails || errs.length ? 1 : 0);
