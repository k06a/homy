// Sound in the space of the world (src/game/15_sfx.js): node tools/sound.test.mjs
// The built game in headless Chrome. A rig of voxels is built high in the air, sounds are rendered offline through the game's own
// chain (Sfx.render: the same ears, rays, materials and room) and the result is measured:
// 1. direction and distance; a sound without a place is flat; turning the head turns the sound;
// 2. a wall between the ear and the source makes it quieter and duller, each material in its own way, a doorway lets it through;
// 3. a closed room answers with an echo: the bigger and the harder, the longer; cloth walls swallow it; the open air has none;
// 4. the live listener follows the camera every frame, a head under water hears everything dull; the rays are cheap.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAT = { stone: 5, wood: 2, glass: 8, fabric: 10, leaves: 14 };
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [], furnish: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (process.env.DEBUG) console.log(m.text().slice(0, 300)); });
  await page.setViewport({ width: 900, height: 600, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world');
  await sleep(3000);
  // the rig: the ear at E looks along +z, so its right hand is -x. Helpers live in the page
  await ev(() => {
    const W = G.Walk, w = W.w, S = G.Sfx, p = W.p; S.init();
    const E = window.E = [Math.floor(p.x) + 400.5, 300.5, Math.floor(p.z) + .5];
    window.box = (x0, y0, z0, x1, y1, z1, mat) => { const id = mat == null ? 0 : w.bid(mat, '#888888'); for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(Math.floor(E[0]) + x, Math.floor(E[1]) + y, Math.floor(E[2]) + z, id); };
    window.clear = () => box(-60, -30, -60, 60, 30, 60, null);
    // a hollow room around the ear: inner half sizes a (x, z) and h (y), walls one voxel thick
    window.room = (a, h, mat) => { box(-a - 1, -h - 1, -a - 1, a + 1, h + 1, a + 1, mat); box(-a, -h, -a, a, h, a, null); };
    // render what fn plays and measure it: rms of both ears, the share of the highs, the tail after the sound itself
    window.hear = async (fn, sec = 1.6, look = [0, 0, 1]) => {
      const b = await S.render(sec, at => { at(0, [...E, ...look]); fn(); }), l = b.getChannelData(0), r = b.getChannelData(1), n = l.length, sr = b.sampleRate;
      let sl = 0, sq = 0, hi = 0, tail = 0, pl = 0; const t0 = Math.floor(sr * .45);
      for (let i = 0; i < n; i++) { const m = (l[i] + r[i]) / 2; sl += l[i] * l[i]; sq += r[i] * r[i]; if (i < t0) { const d = m - pl; hi += d * d; } else tail += m * m; pl = m; }
      const e = sl + sq; return { l: Math.sqrt(sl / n), r: Math.sqrt(sq / n), rms: Math.sqrt(e / 2 / n), hi: e ? Math.sqrt(hi / (e / 2)) : 0, tail: Math.sqrt(tail / (n - t0)), rt: S.heard.rt, wet: S.heard.wet, open: S.heard.open, last: S.last && { ...S.last } };
    };
    window.hiss = at => () => S.from(at, 14, () => S.noise(.3, .3, 9000));
    window.rel = (x, y, z) => [E[0] + x, E[1] + y, E[2] + z];
    clear();
  });
  const H = (js, ...a) => ev(`hear(${js}${a.length ? ', ' + a.map(x => JSON.stringify(x)).join(', ') : ''})`), fx = (o, k = 4) => +o.toFixed(k), log = (t, o) => console.log(t, JSON.stringify(o, (k, v) => typeof v === 'number' ? fx(v) : v));

  // --- 1. direction, distance, flat sounds, the head ---
  const R = await H('hiss(rel(-25, 0, 0))'), Lf = await H('hiss(rel(25, 0, 0))'), far = await H('hiss(rel(-100, 0, 0))'), flat = await H(`() => G.Sfx.from(null, 14, () => G.Sfx.noise(.3, .3, 9000))`);
  log('right', R); log('left', Lf); log('far', far); log('flat', flat);
  assert.ok(R.r > R.l * 1.5, 'a sound on the right is louder in the right ear'); assert.ok(Lf.l > Lf.r * 1.5, 'a sound on the left is louder in the left ear');
  assert.ok(Math.abs(flat.l - flat.r) < flat.l * .01 && flat.rms > R.rms, 'a sound without a place is the same in both ears and not attenuated');
  assert.ok(far.rms < R.rms * .35 && far.rms > R.rms * .05, 'four times the distance is much quieter, yet heard');
  const none = await H('hiss(rel(-3000, 0, 0))'); assert.equal(none.rms, 0, 'a sound too far away is not played at all');
  const back = await H('hiss(rel(-25, 0, 0))', 1.6, [0, 0, -1]); log('head turned round', back); assert.ok(back.l > back.r * 1.5, 'with the head turned round the same sound is on the left');
  const up = await H('hiss(rel(-25, 0, 0))', 1.6, [0, .8, .6]); assert.ok(up.r > up.l * 1.3, 'looking up keeps the right on the right');
  // a real game sound with its two delayed notes goes through the same place
  const cat = await H(`() => G.Sfx.animal('pet_cat', rel(-20, 0, 0))`); log('cat', cat); assert.ok(cat.r > cat.l * 1.3 && cat.rms > 0, 'an animal voice has a place');

  // --- 2. walls and their materials ---
  const open = R, mats = {};
  for (const m of ['stone', 'wood', 'glass', 'fabric', 'leaves']) { await ev(m => { clear(); box(-14, -25, -25, -12, 25, 25, m); }, MAT[m]); mats[m] = await H('hiss(rel(-25, 0, 0))'); log('behind 3 voxels of ' + m, mats[m]); }
  assert.ok(mats.stone.rms < open.rms * .75, 'a stone wall makes the sound quieter'); assert.ok(mats.stone.hi < open.hi * .6, 'and duller');
  assert.ok(mats.stone.rms < mats.wood.rms && mats.wood.rms < mats.glass.rms && mats.glass.rms < mats.leaves.rms, 'stone blocks more than wood, wood more than glass, leaves hardly at all');
  assert.ok(mats.leaves.rms > open.rms * .9 && mats.leaves.hi > open.hi * .8, 'foliage lets a sound through almost untouched');
  assert.ok(mats.fabric.rms > mats.wood.rms && mats.fabric.hi < mats.glass.hi, 'cloth lets the loudness through and takes the highs');
  await ev(() => { clear(); box(-14, -25, -25, -12, 25, 25, 5); box(-14, -4, 1, -12, 6, 6, null); });
  const door = await H('hiss(rel(-25, 0, 0))'); log('stone wall with a doorway beside the line', door); assert.ok(door.rms > mats.stone.rms * 1.1 && door.rms < open.rms, 'a doorway next to the straight line lets a part of the sound round the corner');
  await ev(() => { clear(); box(-14, -25, -25, -5, 25, 25, 5); }); const thick = await H('hiss(rel(-25, 0, 0))'); assert.ok(thick.rms < mats.stone.rms * .8, 'a thicker wall blocks more');
  const again = await H('hiss(rel(-25, 0, 0))'); assert.deepEqual(again.last, thick.last, 'the same place gives the same numbers');

  // --- 3. the room ---
  await ev(() => clear()); const air = await H('hiss(rel(-8, 0, 0))'); log('open air', air); assert.ok(air.wet === 0 && air.tail < air.rms * .02, 'no echo in the open air');
  const rooms = {};
  for (const [n, a, h, m] of [['stone room', 10, 7, 'stone'], ['stone hall', 40, 20, 'stone'], ['wooden room', 10, 7, 'wood'], ['cloth room', 10, 7, 'fabric'], ['glass room', 10, 7, 'glass']]) {
    await ev((a, h, m) => { clear(); room(a, h, m); }, a, h, MAT[m]); rooms[n] = await H('hiss(rel(-8, 0, 0))', 3.5); log(n, rooms[n]);
  }
  const sr = rooms['stone room'], sh = rooms['stone hall'], wr = rooms['wooden room'], cr = rooms['cloth room'], gr = rooms['glass room'];
  assert.ok(sr.wet > .8 && sr.tail > air.tail * 20 && sr.tail > sr.rms * .03, 'a stone room answers with an echo');
  assert.ok(sh.rt > sr.rt * 1.5, 'a bigger hall rings longer'); assert.ok(wr.rt < sr.rt && wr.rt > cr.rt, 'wood rings shorter than stone and longer than cloth');
  assert.ok(cr.tail < sr.tail * .35, 'cloth walls swallow the echo'); assert.ok(gr.rt > wr.rt, 'glass rings like stone, not like wood');
  // an open top: a yard between walls is in between
  await ev(() => { clear(); room(10, 7, 5); box(-10, 7, -10, 10, 9, 10, null); }); const yard = await H('hiss(rel(-8, 0, 0))', 3.5); log('stone yard without a roof', yard); assert.ok(yard.wet < sr.wet && yard.tail < sr.tail, 'without a roof the echo is weaker');

  // --- 4. the live listener, water, cost ---
  await until('G.Sfx.ctx && G.Sfx.ctx.state === "running"', 'the audio context');
  const live = await ev(async () => {
    const W = G.Walk, p = W.p, S = G.Sfx, l = S.ctx.listener, fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), out = [];
    for (const yaw of [0, 1.2, -2]) { p.yaw = yaw; p.pitch = .3; await fr(); await fr(); out.push({ yaw, f: [l.forwardX.value, l.forwardY.value, l.forwardZ.value], cam: [...W.cam.f], pos: [l.positionX.value, l.positionY.value, l.positionZ.value], eye: [...W.cam.eye] }); }
    S.hear(W.cam, W.w, [1]); const wet = S.busW; S.hear(W.cam, W.w, null);
    const t0 = performance.now(); for (let i = 0; i < 2000; i++) S.occ(E[0] - 25 - i % 7, E[1], E[2] + i % 5); const occ = (performance.now() - t0) / 2000;
    const t1 = performance.now(); for (let i = 0; i < 200; i++) S.probe(1); const probe = (performance.now() - t1) / 200 / 24;
    return { out, wet, dry: S.busW, occ, probe };
  });
  for (const o of live.out) for (let i = 0; i < 3; i++) { assert.ok(Math.abs(o.f[i] - o.cam[i]) < 1e-3, 'the listener looks where the camera looks'); assert.ok(Math.abs(o.pos[i] - o.eye[i]) < 1e-2, 'the listener is where the camera is'); }
  assert.equal(live.wet, 1, 'a head under water switches the dull filter on'); assert.equal(live.dry, 0, 'and off again above it');
  console.log(`cost: ${(live.occ * 1000).toFixed(1)} µs per placed sound (three rays), ${(live.probe * 1000).toFixed(1)} µs per room ray (one a frame)`);
  assert.ok(live.occ < .5 && live.probe < .5, 'the rays are cheap');
  assert.deepEqual(errs, [], 'no page errors');
  console.log('✓ sound in space: direction, distance, materials, rooms, the live listener');
} finally { await browser.close(); }
