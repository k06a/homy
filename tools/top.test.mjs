// Playing from above on the big map (🎮, src/game/73_minimap_big.js) in the built game: node tools/top.test.mjs [shots dir]
// 1. P opens the map in play mode; the mode is this device's only: the save of the world holds nothing of it and the code that
//    saves or shares the world never looks at it;
// 2. the controls are those of the screen: W goes up the screen (−z), D to the right (+x), and the body turns to where it goes;
// 3. the camera follows the player with a lead along the way and rises with the speed, + − only correct that height;
// 4. in a vehicle keys and stick alike point where to go: the steering turns to it (a car, backing up when the way is behind), the gaze does (a dragon, a plane);
//    while just looking at the map (👁) up is up too;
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
  await ev(`(() => { const W = G.Walk; window.run = (s, f) => { for (let i = 0; i < s * 30; i++) { if (f) f(); W.update(1 / 30); } return 1; }; window.pack = () => { const a = G.Save.pack(W.w); return JSON.stringify(a, (k, v) => ArrayBuffer.isView(v) ? Array.from(v).join() : v); }; return 1 })()`);
  // 1. the mode belongs to this device
  const s0 = await ev('pack()');
  await ev(`G.Walk.act('bmplay'); 1`);
  assert(await ev('G.BigMap.on && G.BigMap.play && G.BigMap.top()'), 'P opens the map in play mode');
  assert(await ev(`G.Walk.hud.classList.contains('bmplay') && document.querySelector('#bmap').classList.contains('play')`), 'the HUD knows it is play mode');
  { const s1 = await ev('pack()'), k = t => Object.keys(JSON.parse(t)).join(); assert.equal(k(s1), k(s0), 'the save has the same parts in play mode'); assert(!/bmplay|"play"/.test(s1), 'and nothing of the mode'); }
  // 2. screen-relative walking: put the player on open ground first (the street in front of the house)
  await ev(`(() => { const W = G.Walk, p = W.p, w = W.w; p.fly = true; p.y += 40; return 1 })()`);
  const walk = async (key, secs) => ev(`(() => { const W = G.Walk, p = W.p, x = p.x, z = p.z; W.keys = { ${key}: true }; run(${secs}); W.keys = {}; return [p.x - x, p.z - z, p.yaw] })()`);
  { const [dx, dz] = await walk('KeyW', 1); assert(dz < -10 && Math.abs(dx) < Math.abs(dz) * .2, 'W goes up the screen: ' + [dx, dz]); }
  { const [dx, dz, yaw] = await walk('KeyD', 1); assert(dx > 10 && Math.abs(dz) < Math.abs(dx) * .3, 'D goes right: ' + [dx, dz]); assert(Math.abs(Math.sin(yaw) - 1) < .05, 'the body faces the way it goes: ' + yaw); }
  { const [dx, dz] = await walk('KeyA', 1); assert(dx < -10 && Math.abs(dz) < Math.abs(dx) * .3, 'A goes left: ' + [dx, dz]); }
  { const r = await ev(`(() => { const W = G.Walk, p = W.p, x = p.x, z = p.z; W.joy[0] = .7; W.joy[1] = .7; run(1); W.joy[0] = W.joy[1] = 0; return [p.x - x, p.z - z] })()`); assert(r[0] > 8 && r[1] > 8 && Math.abs(r[0] - r[1]) < Math.max(r[0], r[1]) * .25, 'the stick down-right goes down-right: ' + r); }
  // the map just to look at (👁) is north up too: W still goes up the screen whatever the body faces
  { const r = await ev(`(() => { const W = G.Walk, B = G.BigMap, p = W.p; B.setPlay(false); p.fly = true; p.yaw = 2; const x = p.x, z = p.z; W.keys = { ArrowUp: true }; run(1); W.keys = {}; B.setPlay(true); return [p.x - x, p.z - z] })()`); assert(r[1] < -10 && Math.abs(r[0]) < Math.abs(r[1]) * .2, '👁: the up arrow goes up the screen: ' + r); }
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
  // 4. vehicles: the stick points the way
  const st = await ev(`(() => { const W = G.Walk, B = G.BigMap, p = W.p, out = {}; const car = { yaw: 0, kind: 'car', x: p.x, y: p.y, z: p.z, ht: 8 }; W.ride = car;
    W.joy[0] = 1; W.joy[1] = 0; out.right = B.steer(1, 0, 1 / 30); W.joy[0] = -1; out.left = B.steer(-1, 0, 1 / 30); W.joy[0] = 0; W.joy[1] = -1; out.up = B.steer(0, 1, 1 / 30);
    W.joy[1] = 0; out.keys = B.steer(1, 0, 1 / 30); out.back = B.steer(0, 1, 1 / 30); car.v = 10; out.brake = B.steer(0, 1, 1 / 30); car.v = -5; out.backUL = B.steer(-.7, .7, 1 / 30); car.v = 0;
    car.kind = 'dragon'; W.joy[0] = 0; W.joy[1] = 1; out.dr = B.steer(0, -1, 1 / 30); out.yaw = p.yaw; W.joy[1] = 0; out.dk = B.steer(1, 0, 1 / 30); out.yawD = p.yaw; car.yaw = 1; B.steer(0, 0, 1 / 30); out.yawK = p.yaw;
    W.ride = null; W.joy[0] = W.joy[1] = 0; return out })()`);
  console.log('steer', JSON.stringify(st));
  assert(st.right[0] < -.9 && st.right[1] > .5, 'stick right: the car turns right (to +x)'); assert(st.left[0] > .9, 'stick left: it turns left');
  assert.deepEqual(st.up, [0, -1], 'up while facing down the screen and standing: it backs up the screen');
  assert(st.keys[0] < -.9 && st.keys[1] > .5, 'keys are those of the screen too: D turns it to the right whatever it faces');
  assert.deepEqual(st.back, [0, -1], 'the way behind: back up'); assert.deepEqual(st.brake, [0, -1], 'moving forward with the way behind: brake first');
  assert(st.backUL[1] < -.9 && st.backUL[0] > .5, 'backing up, the tail turns to the way: ' + st.backUL);
  assert(st.dr[0] === 0 && st.dr[1] === 1 && Math.abs(Math.cos(st.yaw) - 1) < 1e-6, 'a dragon flies where the stick points (down the screen: +z)'); assert(st.dk[1] === 1 && Math.abs(Math.sin(st.yawD) - 1) < 1e-6, 'D: a dragon flies to the right of the screen'); assert(Math.abs(st.yawK - 1) < 1e-6, 'no input: it looks along its own way');
  // a real drive: the nearest car of the street, the stick pushed 45° off its way
  const drv = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p; p.fly = false; const c = G.Town.cars.filter(c => c.kind === 'car' && c.mode !== 'cop' && c.units.length === 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return null; p.x = c.x; p.z = c.z; p.y = c.y; G.Drive.enter({ u: c, n: 0, now: 1 }); const v = W.ride; if (!v) return null; run(1.5);
    const y0 = v.yaw; W.joy[0] = Math.sin(y0 + .8); W.joy[1] = Math.cos(y0 + .8); run(3); W.joy[0] = W.joy[1] = 0; const a = Math.atan2(Math.sin(y0 + .8 - v.yaw), Math.cos(y0 + .8 - v.yaw)); const out = { y0, y1: v.yaw, a, v: (v.car || v).v }; G.Drive.exit && G.Drive.exit(); return out })()`);
  console.log('drive', JSON.stringify(drv));
  assert(drv && (Math.abs(drv.a) < .7 || Math.abs(drv.v) < 1), 'the car turned towards the stick (or was boxed in): ' + JSON.stringify(drv));
  // 5. frames in play mode
  await ev(`(() => { const W = G.Walk; if (W.ride && G.Drive.exit) G.Drive.exit(); W.p.fly = false; return 1 })()`);
  await sleep(20000);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'top-walk.png') }); }
  await ev(`G.Walk.act('bmplay'); 1`); assert(await ev('G.BigMap.on && !G.BigMap.play'), 'P again: back to looking at the map');
  const bad = errs.filter(e => !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(e));
  assert.deepEqual(bad, [], 'no errors');
  console.log('top.test: ok');
} finally { await browser.close(); }
