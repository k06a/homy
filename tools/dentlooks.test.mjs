// A vehicle with two looks (the beacons of the police car, the fire engine, the works truck swap c.instA / c.instB) wears its dents in
// both of them: node tools/dentlooks.test.mjs
// Anton, build 484: after a blast a police car came, Shadow.update threw "Cannot read properties of null (reading 'byteLength')" in
// Mesh.upload again and again, WebGL reported 0x501 and 0x502. Dent.bake gave the dented model to the look worn at that moment only; the
// other look kept the item before it, and the next bake freed that item's model (a model drawn only by itself keeps no copy of its
// vertices, ItemModel.own): the beacon swapped to the stale look and its freed model was uploaded from nothing.
// On a strip above the world, for the police car, the fire engine and the works truck:
// 1. after a dent both looks wear the unit's item, and again after a second dent (a new bake) and after the dents are beaten out;
// 2. no look ever points at a freed model, drawn in turns over the frames that follow (the view and the shadows): no error, no WebGL error;
// 3. a model drawn after it was freed is reported by its name (not as a null read in Mesh.upload) and uploads nothing.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { DLIB } from './dent.lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 1, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 480, height: 320, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js);
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(5000);
  await ev(DLIB); await ev('strip()');
  await ev(`(() => { const W = G.Walk, T = G.Town, D = G.Dent;
    // a vehicle with two looks, parked on the strip in front of the camera
    window.two = (kind, x) => { let c; if (kind === 'car_police') { c = G.Law.make(kind, x, 20, 0); c.y = Y0; c.mode = 'park'; c.v = 0; T.place(c, 0); T.cars.push(c); }
      else { c = park(kind, x, 20, 0, 5); const sl = c.inst.slots.map(q => q.slice()); sl[kind === 'car_fire' ? 9 : 11][0] = '#ffffff'; T.looks(c, sl); } return c; };
    window.freed = m => !m || (!m.buf && (!m._mesh || !m._mesh.bytes));
    window.looks = c => { const u = c.units[0]; return { two: !!u.instB, dented: !!u.it.dbase, a: u.instA && u.instA.it === u.it, b: u.instB && u.instB.it === u.it, fa: u.instA && freed(u.instA.it.model), fb: u.instB && freed(u.instB.it.model), n: (u.dn || []).length }; };
    window.dent = (c, k) => { const u = c.units[0]; D.blow(u, [u.x + (k ? 2 : -2), u.y + (u.ht || 6) * .45, u.z + (k ? -3 : 4)], [k ? -1 : 1, 0, 0], 4e5, 4, 2, null); D.q.delete(u); D.bake(u, false); return looks(c); };
    // n frames of the game's own loop, the look swapped before each (G.frame() by hand would start one more loop of frames each time)
    window.swap = (c, n) => new Promise(done => { const u = c.units[0]; let i = 0; const f = () => { if (i >= n) return done(1); u.inst = i++ % 2 ? u.instB : u.instA; requestAnimationFrame(f); }; f(); });
    window.frames = n => new Promise(done => { let i = 0; const f = () => i++ >= n ? done(1) : requestAnimationFrame(f); f(); });
    aim(0, Y0 + 14, -8, 0, Y0 + 2, 20); return 1; })()`);
  const gle = () => ev('(() => { const gl = G.Render.gl || document.querySelector("canvas").getContext("webgl2"); return gl.getError(); })()');
  for (const kind of ['car_police', 'car_fire', 'car_works']) {
    await ev('(G.Town.cars.length = 0, 1)');
    const made = await ev(`(() => { window.C = two('${kind}', 0); const u = C.units[0]; return { two: !!u.instB, can: G.Dent.can(u) }; })()`);
    assert.ok(made.two, kind + ' has two looks');
    assert.ok(made.can, kind + ' can be dented');
    await gle();
    const d1 = await ev('dent(C, 0)'); console.log(kind, 'one dent', JSON.stringify(d1));
    assert.ok(d1.dented && d1.n >= 1, kind + ': the dent made a model of its own');
    assert.ok(d1.a && d1.b, `${kind}: both looks wear the dented model (instA ${d1.a}, instB ${d1.b})`);
    await ev('swap(C, 6)'); console.log(kind, 'six frames drawn');
    const d2 = await ev('dent(C, 1)'); console.log(kind, 'two dents', JSON.stringify(d2));
    assert.ok(d2.a && d2.b, `${kind}: both looks wear the model of the second bake`);
    assert.ok(!d2.fa && !d2.fb, `${kind}: no look points at a freed model (instA freed ${d2.fa}, instB freed ${d2.fb})`);
    await ev('swap(C, 12)');
    const e = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); assert.deepEqual(e, [], kind + ': no error while both looks are drawn in turns');
    assert.equal(await gle(), 0, kind + ': no WebGL error');
    await ev('(() => { const u = C.units[0]; u.dn = []; G.Dent.bake(u, false); return 1; })()'); await ev('swap(C, 10)'); const off = await ev('looks(C)');
    assert.ok(!off.dented && off.a && off.b && !off.fa && !off.fb, kind + ': beaten out, both looks wear the clean model: ' + JSON.stringify(off));
    pass(kind + ': both looks wear the dents, none is drawn from a freed model');
  }
  // 3. a freed model drawn all the same says what it is and uploads nothing
  await ev(`(() => { const c = park('car', 8, 20, 0, 3), u = c.units[0], m = u.it.model; G.Guard.errs.clear(); m.own(); m.free(); return 1; })()`); await ev('frames(8)');
  const dead = await ev(`(() => { const E = [...G.Guard.errs.values()].map(e => e.sys + ': ' + e.msg + ' ×' + e.n); G.Town.cars.length = 0; G.Guard.errs.clear(); return { E }; })()`);
  console.log('a freed model drawn', JSON.stringify(dead));
  assert.ok(dead.E.length === 1 && /freed/.test(dead.E[0]) && /car/.test(dead.E[0]) && !/byteLength/.test(dead.E[0]), 'reported once, by name: ' + dead.E);
  assert.equal(await gle(), 0, 'no WebGL error from a freed model');
  pass('a model drawn after it was freed is reported by name and uploads nothing');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }
