// The taxi keeps its pose of the frame (c.lq, 79_taxi.js) while the driver's look for people and animals (Pilot.life, 73_pilot.js) runs.
//   node tools/taxi.pose.test.mjs
// Build 348 crashed on a taxi ride (iPhone, a tropic jungle and a desert street): Pilot.life wrote who it waits for into c.lq, the very
// field where Taxi.drive0 keeps the pose it guards against houses with. With somebody near the way and the body touching blocks, the guard
// put the car back to a person object's [0], [1]: the car and the player riding in it went to NaN, and the land made around NaN threw in
// Cult.pick (null b[0]) every frame.
// Checked here, with a taxi in the near lane of the home street in front of the house and a person standing on the way 6 cells ahead of it:
//  1. Town.ahead (which calls Pilot.life) leaves c.lq alone and names who it waits for in c.wq;
//  1b. somebody walking along the road ahead is gone round as one standing is (blk 'wall'); somebody crossing is waited for ('life');
//  2. frames of Taxi.drive0 where every pose past the start is "in the blocks" (Occ.solid patched, the one test of a body in the blocks):
//     the car is held where it was, by the physics that drives it near the player as it holds any car, the position stays finite, the
//     car does not go through.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261139);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
let perr = 0; page.on('pageerror', e => { perr++; console.log('[pageerror]', e.message); });
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready() && G.Town.it("car_taxi")', { timeout: 0, polling: 500 }); await sleep(4000);
await page.waitForFunction(() => { const p = G.Walk.p; return G.Town.loaded(p.x, p.z) && G.Town.loaded(p.x + 40, p.z); }, { timeout: 120000, polling: 500 });
const r = await page.evaluate(() => {
  const { Walk, Town, Taxi, Navi, Nav, Law, RNG, Ground } = G, p = Walk.p, x0 = Math.round(p.x), z0 = Math.round(G.dbg.ROAD.ln[1]), out = { fin: true, hit: 0, maxdx: 0 };
  Taxi.drop();
  const c = Town.build('car_taxi', x0, z0, Math.PI / 2, { R: RNG(7), seed: 7, solo: true, col: '#f2c230' });
  Object.assign(c, { mode: 'taxi', ghost: true, v: 10, edge: false, dir: 1, empty: false, hid: 0 }); c.y = Ground.road(x0, z0); Town.place(c, 0); Town.cars.push(c);
  Taxi.car = c; Taxi.st = 3;
  const l = Navi.line([[x0 - 20, z0], [x0 + 300, z0]]), L = c.lg = { k: 'go', l, s: 20, V: 40, o: [x0 - 20, z0] };
  // somebody standing on the way just ahead of the bumper
  const who = { x: x0 + c.len / 2 + 6, y: c.y, z: z0, vx: 0, vz: 0, yaw: 0 }, B = Nav.bodies;
  const put = () => { if (B.indexOf(B.find(e => e.o === who)) < 0) B.push({ o: who, car: 0 }); };
  // 1. the look ahead does not touch the taxi's pose
  put(); c.lq = 'pose'; Town.ahead(c, l, L.s, { brk: 21, gap: 5 }); out.lq = c.lq; out.wq = !!c.wq && typeof c.wq === 'object';   // (the person put there, or a neighbour on the street even nearer)
  // 1b. one walking along the road ahead is gone round (blk 'wall'), one crossing it is waited for (blk 'life')
  who.vx = 1.3; put(); Town.ahead(c, l, L.s, { brk: 21, gap: 5 }); out.along = c.wq === who ? c.blk : 'other ' + c.blk;
  who.vx = 0; who.vz = 1.3; Town.ahead(c, l, L.s, { brk: 21, gap: 5 }); out.cross = c.wq === who ? c.blk : 'other ' + c.blk; who.vz = 0;
  // 2. the guard against houses with that person there: every pose past the start is in the blocks
  // (Occ.solid is the one test of a body in the blocks: the physics that drives the taxi near the player, the guard of its far branch and
  // Taxi.core all ask it)
  const X0 = c.x, Occ = G.Occ, solid = Occ.solid; Occ.solid = function (q, x) { return q === c ? x > X0 + .05 : solid.apply(this, arguments); };
  try {
    for (let i = 0; i < 30; i++) {
      put(); c.v = Math.max(c.v, 6); Taxi.drive0(c, 1 / 30);
      if (!(Number.isFinite(c.x) && Number.isFinite(c.z) && Number.isFinite(c.yaw))) { out.fin = false; out.at = [c.x, c.z, c.yaw, i]; break; }
      out.hit += c.hit ? 1 : 0; out.maxdx = Math.max(out.maxdx, c.x - X0);
    }
  } finally { Occ.solid = solid; const i = B.findIndex(e => e.o === who); if (i >= 0) B.splice(i, 1); Taxi.drop(); }
  return out;
});
const f = [r.lq !== 'pose' && 'Town.ahead overwrote c.lq with ' + JSON.stringify(r.lq), !r.wq && 'c.wq does not name anybody in the way',
  !r.fin && 'the taxi went to ' + JSON.stringify(r.at), r.fin && !r.hit && 'the guard never held the car', r.maxdx > .5 && 'the car went ' + r.maxdx.toFixed(2) + ' cells into the blocks', perr && perr + ' page errors',
  r.along !== 'wall' && !/^other/.test(r.along) && 'one walking along the way is followed (' + r.along + '), not gone round', r.cross !== 'life' && !/^other/.test(r.cross) && 'one crossing the way is not waited for (' + r.cross + ')'].filter(Boolean);
console.log(`${f.length ? 'FAIL' : 'ok  '} taxi pose kept         held ${r.hit} frames, moved ${r.maxdx.toFixed(2)}, walking along: ${r.along}, crossing: ${r.cross} ${f.join(', ')}`);
await browser.close(); process.exit(f.length ? 1 : 0);
