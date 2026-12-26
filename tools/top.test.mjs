// Playing from above on the big map (🎮, src/game/73_minimap_big.js) in the built game: node tools/top.test.mjs [shots dir]
// 1. P opens the map in play mode; the mode is this device's only: the save of the world holds nothing of it and the code that
//    saves or shares the world never looks at it;
// 2. the controls are those of the body (tank-like): W goes forward where the body faces, S back, A D (← →) turn it, and the drawn body turns with them; the stick on foot runs where it is pushed on the screen;
// 3. the camera follows the player with a lead along the way and rises with the speed, + − only correct that height;
// 4. at the wheel the controls are those of the driver's seat: ↑ forward where the car faces, ↓ brake and back, ← → the wheel; a dragon
//    or a plane keeps the rider's gaze along its own way, so the input alone steers it; a move while just looking at the map (👁) switches to 🎮;
// 5. frames in play mode draw without errors (the screen door of FS_MAIN and the outlines of FS_POST compile and run).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOTS = process.argv[2];
// static: nothing that saves or sends the world mentions the map's mode
for (const f of ['75_save.js', '81_net.js', '82_voice.js', '83_pals.js', '71_ent.js']) {
  const s = fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8'); assert(!/BigMap|bmplay|\.top\(\)/.test(s), f + ' must not depend on the map mode');
}
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 900, height: 600, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); localStorage.removeItem('hsh.bmplay'); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => { const W = G.Walk; window.run = (s, f) => { for (let i = 0; i < s * 30; i++) { if (f) f(); W.update(1 / 30); W.meTick(1 / 30); } return 1; }; window.pack = () => { const a = G.Save.pack(W.w); return JSON.stringify(a, (k, v) => ArrayBuffer.isView(v) ? Array.from(v).join() : v); }; return 1 })()`);
  // 1. the mode belongs to this device
  const s0 = await ev('pack()');
  await ev(`G.Walk.act('bmplay'); 1`);
  assert(await ev('G.BigMap.on && G.BigMap.play && G.BigMap.top()'), 'P opens the map in play mode');
  assert(await ev(`G.Walk.hud.classList.contains('bmplay') && document.querySelector('#bmap').classList.contains('play')`), 'the HUD knows it is play mode');
  { const s1 = await ev('pack()'), k = t => Object.keys(JSON.parse(t)).join(); assert.equal(k(s1), k(s0), 'the save has the same parts in play mode'); const m = s1.match(/.{0,80}(bmplay|"play").{0,80}/); assert(!m || s0.includes(m[0]), 'and nothing of the mode: ' + (m && m[0])); }
  // 2. body-relative walking: the player flies in free air above everything within reach of these walks (the trees and the roofs
  // around the house are where the generator puts them: 40 cells up was once enough, then a tree crown stood in the way)
  await ev(`(() => { const W = G.Walk, p = W.p, w = W.w; p.fly = true; let t = Math.floor(p.y); for (let x = -64; x <= 64; x++) for (let z = -64; z <= 64; z++) for (let y = t + 160; y > t; y--) if (w.solid(Math.floor(p.x) + x, y, Math.floor(p.z) + z)) { t = y; break; } p.y = t + 4; return 1 })()`);
  const walk = async (keys, secs, yaw) => ev(`(() => { const W = G.Walk, p = W.p; ${yaw != null ? `p.yaw = ${yaw};` : ''} const x = p.x, z = p.z, y0 = p.yaw; W.keys = ${JSON.stringify(keys)}; run(${secs}); W.keys = {}; const dx = p.x - x, dz = p.z - z;
    return { fwd: dx * Math.sin(y0) + dz * Math.cos(y0), side: dx * Math.cos(y0) - dz * Math.sin(y0), turn: Math.atan2(Math.sin(p.yaw - y0), Math.cos(p.yaw - y0)) } })()`);
  { const r = await walk({ KeyW: true }, 1, 2); assert(r.fwd > 10 && Math.abs(r.side) < r.fwd * .2 && Math.abs(r.turn) < .01, 'W goes forward where the body faces (here down-right on the screen): ' + JSON.stringify(r)); }
  { const r = await walk({ KeyS: true }, 1, 2); assert(r.fwd < -5 && Math.abs(r.turn) < .01, 'S goes back: ' + JSON.stringify(r)); }
  await ev('run(1)');   // (a flying body glides on for a moment after the walk back)
  { const r = await walk({ KeyD: true }, .3, 2); assert(r.turn < -.6 && Math.hypot(r.fwd, r.side) < 2, 'D turns the body to its right where it stands: ' + JSON.stringify(r)); }
  // the side arrows turn the body the player sees: it faces the player's own turn where it stands, and walking back it keeps facing ahead
  { const r = await ev(`(() => { const W = G.Walk, p = W.p, d = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); p.yaw = 2; run(.3); const me = W.me, out = {};
      W.keys = { ArrowDown: true }; run(.6); W.keys = {}; out.back = d(me.yaw - 2); run(.5); const y0 = me.yaw;
      W.keys = { ArrowRight: true }; run(.4); W.keys = {}; run(.1); out.right = [p.yaw - 2, d(me.yaw - p.yaw), me.yaw - y0];
      W.keys = { ArrowLeft: true }; run(.6); W.keys = {}; run(.1); out.left = [p.yaw - out.right[0] - 2, d(me.yaw - p.yaw)]; return out })()`);
    console.log('body', JSON.stringify(r));
    assert(r.right[0] < -.8 && r.right[1] < .05 && r.right[2] < -.8, '→ turns the body to its right where it stands (it faces the turn): ' + JSON.stringify(r));
    assert(r.left[0] > 1.2 && r.left[1] < .05, '← turns it back to its left: ' + JSON.stringify(r));
    assert(r.back < .05, '↓ walks backwards, the body keeps facing ahead: ' + JSON.stringify(r)); }
  // close in a body seen from straight above does not show where it faces: a small arrow sits just ahead of it and turns with it
  { const r = await ev(`(() => { const B = G.BigMap, W = G.Walk, p = W.p, e = document.querySelector('#bmap .bmp'), z = B.z; B.z = 1; B.lsig = ''; B.over(W.w, p); const o = [e.classList.contains('hidden'), e.classList.contains('near'), /translateY\\(-/.test(e.style.transform)];
      const r0 = e.getBoundingClientRect(), a = B.at(p.x, p.z); o.push(Math.hypot(r0.x + r0.width / 2 - a[0] - B.el.getBoundingClientRect().x, r0.y + r0.height / 2 - a[1] - B.el.getBoundingClientRect().y)); B.z = z; B.lsig = ''; return o })()`);
    console.log('mark', JSON.stringify(r)); assert(!r[0] && r[1] && r[2] && r[3] > 10, 'close in: a small arrow ahead of the body: ' + JSON.stringify(r)); }
  { const r = await walk({ KeyA: true, KeyW: true }, .5, 2); assert(r.turn > 1 && r.fwd > 2, 'A with W: forward, turning left: ' + JSON.stringify(r)); }
  { const r = await ev(`(() => { const W = G.Walk, p = W.p; p.yaw = 2; const x = p.x, z = p.z; W.joy[0] = .7; W.joy[1] = .7; run(1); W.joy[0] = W.joy[1] = 0; return [p.x - x, p.z - z, p.yaw] })()`); assert(r[0] > 8 && r[1] > 8 && Math.abs(r[0] - r[1]) < Math.max(r[0], r[1]) * .25, 'the stick on foot: dragged down-right, it runs down-right on the screen: ' + r); assert(Math.abs(r[2] - Math.PI / 4) < .1, 'facing that way: ' + r[2]); }
  // the map just to look at (👁) does not walk: the first move switches it to play from above
  { const r = await ev(`(() => { const W = G.Walk, B = G.BigMap, p = W.p; B.setPlay(false); p.fly = true; p.yaw = Math.PI; const x = p.x, z = p.z; W.keys = { ArrowUp: true }; run(1); W.keys = {}; return [p.x - x, p.z - z, B.play] })()`); assert(r[2] === true, '👁: a move switches the map to 🎮'); assert(r[1] < -10 && Math.abs(r[0]) < Math.abs(r[1]) * .2, 'and goes where the body faces (yaw π: up the screen): ' + r); }
  // 3. the camera: a lead along the way and a height from the speed
  const cam = await ev(`(() => { const B = G.BigMap, p = G.Walk.p, q = { x: p.x, z: p.z }, out = {}; B.lp = null; B.sp = 0; B.vel[0] = B.vel[1] = 0; B.ld[0] = B.ld[1] = 0; B.pz = 1;
    for (let i = 0; i < 90; i++) B.cam(q, 1 / 30); out.still = B.zt;
    for (let i = 0; i < 120; i++) { q.x += 17 / 30; B.cam(q, 1 / 30); } out.walk = B.zt; out.lw = B.cx - q.x;
    for (let i = 0; i < 150; i++) { q.x += 60 / 30; B.cam(q, 1 / 30); } out.car = B.zt; out.lc = B.cx - q.x; out.lz = B.cz - q.z;
    for (let i = 0; i < 150; i++) { q.z -= 300 / 30; B.cam(q, 1 / 30); } out.plane = B.zt; out.pz = B.cz - q.z;
    for (let i = 0; i < 30; i++) B.cam(q, 1 / 30); out.stop1 = B.zt;
    B.zoom(B.zt * 2); out.pzK = B.pz; for (let i = 0; i < 300; i++) B.cam(q, 1 / 30); out.stop = B.zt; B.pz = 1; return out })()`);
  console.log('camera', JSON.stringify(cam));
  assert(cam.walk > cam.still * .99 && cam.car > cam.walk * 1.8 && cam.plane > cam.car * 2.5, 'the camera rises with the speed');
  assert(cam.lc > 10 && Math.abs(cam.lz) < 2, 'the lead is ahead along the way (a car to +x)'); assert(cam.pz < -40, 'the lead of a plane flying up the screen');
  assert(cam.stop1 > cam.car, 'a stop does not zoom in at once'); assert(Math.abs(cam.pzK - 2) < .01 && cam.stop < cam.plane, 'the player corrects the height, the speed settles it');
  // 3b. the two modes: a finger in the thumb's corner is the joystick; a drag of the map elsewhere or a zoom far out leaves play for the
  //     map (🗺), which stays where it was put; 🎮 Play brings the camera back down to the player; 🔍 lists the places around
  const md = await ev(`(() => { const B = G.BigMap, W = G.Walk, p = W.p, box = document.querySelector('#bmap .bmc'), out = {};
    const pe = (t, id, x, y, k) => box.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, pointerType: k || 'touch', bubbles: true }));
    B.setPlay(true); pe('pointerdown', 3, 200, 500); out.stick = !!B.jy; pe('pointermove', 3, 240, 520); out.joy = W.joy[0] > .3; pe('pointerup', 3, 240, 520); out.play1 = B.play; out.joy0 = W.joy[0] === 0;
    pe('pointerdown', 4, 700, 150); out.stick2 = !!B.jy; pe('pointermove', 4, 690, 160); pe('pointermove', 4, 650, 200); out.play2 = B.play; out.follow = B.follow; out.cx = B.cx - p.x; pe('pointerup', 4, 650, 200);
    B.setPlay(true); pe('pointerdown', 5, 200, 500, 'mouse'); out.stickM = !!B.jy; pe('pointermove', 5, 230, 500, 'mouse'); out.playM = B.play; pe('pointerup', 5, 230, 500, 'mouse');
    B.setPlay(true); B.zoom(B.zt * 1.5); out.play3 = B.play; B.zoom(B.zt * 3); out.play4 = B.play;
    document.querySelector('#bmap [data-bm=game]').click(); out.play5 = B.play; out.land = B.land;
    B.setPlay(false); document.querySelector('#bmap [data-bm=find]').click(); out.fOn = B.fOn; for (let i = 0; i < 400 && B.fi < B.fc.length; i++) B.findTick(); out.n = B.fl.length; out.towns = B.fst.length; out.first = B.fl[0].n; out.rows = document.querySelectorAll('#bmap .bmsl .btn').length;
    const t = B.fst[0]; if (t) { B.goTo(t); window.GT = t; } return out })()`);
  // (the map glides to a place of the list in under a second of real time, BigMap.panTo, in steps of its own frames)
  for (let i = 0; i < 80 && !md.goto; i++) { await new Promise(r => setTimeout(r, 250)); md.goto = await ev(`(() => { const B = G.BigMap; return window.GT && B.cx === GT.x && B.cz === GT.z ? [true, B.follow, B.fOn] : null; })()`); }
  console.log('modes', JSON.stringify(md));
  assert(md.stick && md.joy && md.play1 && md.joy0, 'a finger in the corner of the thumb is the joystick and stays in play');
  assert(!md.stick2 && md.play2 === false && md.follow === false && Math.abs(md.cx) > 1, 'a finger dragging the map elsewhere: the map, moved by the finger');
  assert(!md.stickM && md.playM === false, 'the mouse drags the map: the map');
  assert(md.play3 && md.play4 === false, 'a little out stays play, far out is the map');
  assert(md.play5 && md.land, '🎮 Play: back to play, the camera glides down');
  assert(md.fOn && /Home/.test(md.first) && md.rows === md.n && md.towns > 0, '🔍 lists home and the towns around: ' + JSON.stringify(md));
  assert(md.goto && md.goto[0] && !md.goto[1] && !md.goto[2], 'a place of the list: the map goes there');
  // the destination off the screen: an arrow on its edge
  await ev(`(() => { const W = G.Walk, B = G.BigMap, p = W.p; B.setPlay(true); const i = G.Navi.add(W.w, p.x + 4000, p.z + 500); G.Navi.pick(W.w, i); B.lsig = ''; return 1 })()`);
  // the camera glides down from the place of the list to the player first (frame by frame: a software renderer takes a while)
  await until('!G.BigMap.land', 'the camera back over the player'); await ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
  { const r = await ev(`(() => { const e = document.querySelector('#bmap .bme'), b = e.getBoundingClientRect(); const o = [e.classList.contains('hidden'), b.x | 0, b.y | 0, e.lastChild.textContent]; G.Navi.del(G.Walk.w, G.Walk.w.mark); return o })()`);
    console.log('edge', JSON.stringify(r)); assert(!r[0] && r[1] > 700 && r[2] > 250 && r[2] < 450 && /m/.test(r[3]), 'the arrow to the destination sits on the right edge: ' + r); }
  // 4. vehicles: the driver's seat, whatever the car faces on the screen
  const st = await ev(`(() => { const W = G.Walk, B = G.BigMap, p = W.p, out = {}; const car = { yaw: 2, kind: 'car', x: p.x, y: p.y, z: p.z, ht: 8 }; W.ride = car;
    out.up = B.steer(0, 1, 1 / 30); out.right = B.steer(1, 0, 1 / 30); out.back = B.steer(0, -1, 1 / 30); car.v = 10; out.brake = B.steer(0, -1, 1 / 30); car.v = 0;
    car.kind = 'dragon'; car.yaw = 1; p.yaw = 3; out.dr = B.steer(-1, 1, 1 / 30); out.yaw = p.yaw; B.steer(0, 0, 1 / 30); out.yawK = p.yaw;
    W.ride = null; return out })()`);
  console.log('steer', JSON.stringify(st));
  assert.deepEqual(st.up, [0, 1], '↑: gas, whatever the car faces'); assert.deepEqual(st.right, [1, 0], '→: the wheel to the right');
  assert.deepEqual(st.back, [0, -1], '↓: back'); assert.deepEqual(st.brake, [0, -1], '↓ while moving: brake');
  assert.deepEqual(st.dr, [-1, 1], 'a dragon: the input steers it'); assert(Math.abs(st.yaw - 1) < 1e-6 && Math.abs(st.yawK - 1) < 1e-6, 'the gaze stays along its own way, so it does not turn by itself');
  // a real drive with the arrow keys: ↑ drives along the nose, ↑← turns the car left (its yaw grows), ↓ stops it and backs up.
  // The player's own car on a free place near the house with dry land ahead and to its left as far as this drive can take it. (It was the
  // nearest car of the street, wherever it stood: by the river the blind drive ended in the water, and since the lake ice of build 463 a
  // vehicle whose seats go under puts the player out at once, Drive.drown: no ↓ to answer then. Which car was nearest hung on the clock.)
  const drv = await ev(`(() => { const W = G.Walk, p = W.p; p.fly = false; const T = W.w.T, D = G.Drive;
    const dry = (x, z, yaw) => { for (let r = 0; r <= 150; r += 6) for (let a = -.3; a <= 1.3; a += .1) if (T.at(x + Math.sin(yaw + a) * r, z + Math.cos(yaw + a) * r) < T.wl + 1) return false; return true; };
    const c = (() => { for (let r = 10; r < 200; r += 4) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = G.Ground.at(x, z, Math.ceil(T.at(x, z)) + 2); if (y == null) continue;
      for (let h = 0; h < 8; h++) { const yaw = h / 8 * 2 * Math.PI; if (!dry(x, z, yaw)) continue; const c = D.own('car', null, x, y, z, yaw, 0); if (!c) continue;
        if (G.Occ.free(c, x, z, yaw) && [8, 16, 24, 32].every(d => G.Occ.free(c, x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, yaw))) { c.y = y; G.Town.place(c, 0); return c; } G.Town.cars.splice(G.Town.cars.indexOf(c), 1); } } return null; })();
    if (!c) return null; p.x = c.x; p.z = c.z; p.y = c.y; G.Drive.enter({ u: c, n: 0, now: 1 }); const v = W.ride; if (!v) return null; const car = v.car || v; run(1.5);
    const out = {}; let x = car.x, z = car.z, y0 = car.yaw; W.keys = { ArrowUp: true }; run(1.5); const dx = car.x - x, dz = car.z - z; out.fwd = dx * Math.sin(y0) + dz * Math.cos(y0); out.side = Math.abs(dx * Math.cos(y0) - dz * Math.sin(y0));
    y0 = car.yaw; W.keys = { ArrowUp: true, ArrowLeft: true }; run(1); out.left = Math.atan2(Math.sin(car.yaw - y0), Math.cos(car.yaw - y0)); out.vL = car.v;
    W.keys = { ArrowDown: true }; run(4); out.vB = car.v; W.keys = {}; G.Drive.exit && G.Drive.exit(); return out })()`);
  console.log('drive', JSON.stringify(drv));
  assert(drv && (drv.fwd > 3 && drv.side < drv.fwd * .4 || Math.abs(drv.vL) < 1), '↑ drives along the nose (or the car was boxed in): ' + JSON.stringify(drv));
  assert(Math.abs(drv.vL) < 1 || drv.left > .1, '↑← turns it to its left: ' + JSON.stringify(drv)); assert(drv.vB < 0, '↓ brakes and backs up: ' + JSON.stringify(drv));
  // 5. frames in play mode
  await ev(`(() => { const W = G.Walk; if (W.ride && G.Drive.exit) G.Drive.exit(); W.p.fly = false; return 1 })()`);
  await sleep(20000);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'top-walk.png') }); }
  await ev(`G.Walk.act('bmplay'); 1`); assert(await ev('G.BigMap.on && !G.BigMap.play'), 'P again: back to looking at the map');
  const bad = errs.filter(e => !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(e));
  assert.deepEqual(bad, [], 'no errors');
  console.log('top.test: ok');
} finally { await browser.close(); }
