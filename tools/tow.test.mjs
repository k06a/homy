// The tow truck and the hitch (src/game/78_hitch.js), in headless Chrome: node tools/tow.test.mjs
//   HTML=/path/to/index.html node tools/tow.test.mjs   — against another build;  ONLY=lift,ditch  — some of the cases
// On a floor of stone high in the sky (nothing else in the way), the player at the wheel of a tow truck from the catalog:
//  lift   a car standing behind: the 🪝 button offers the cable; the winch pulls the car to the wheel-lift and lifts its front wheels;
//         driving off, the car follows with its rear wheels on the ground and its nose up; the truck pulls slower with it (mass);
//         in a bend it swings inside and straightens out; the button sets it down again, standing on the ground as a car of the street
//  back   a car facing away: its rear end is hooked and lifted, it rides backwards
//  ditch  a car down in a ditch three cells deep is dragged up its side and out
//  water  a car on the bottom of a pond comes out along the bottom and up the bank
//  wall   a car behind a wall it cannot climb: the cable goes taut and holds the truck back
//  fence  a tow truck backing up on its own, alone and with a car on its lift, stops at a fence behind it and breaks nothing
//  heavy  a bus is too heavy for the wheel-lift: refused
//  net    the rows of the network: the car on the hitch travels as a unit of the truck, its own row says "a player has it"
//  save   a reload: the truck stands where it was with the car on its wheel-lift
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129), ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); page.on('pageerror', e => console.log('page error:', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page');
await sleep(4000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, pets: 0 }, SEED);
await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w', 'the world');
await page.evaluate(async () => { const W = G.Walk, w = W.w, s = w.meta.spawn, t = performance.now(); do { w.update(s.x, s.y, s.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 60000); return 1; });   // yields: the workers' columns come back between updates

// the page side: a stone floor in the sky; the truck at (X, Z) facing +z, things put behind it
const PAGE = () => {
  const W = G.Walk, w = W.w, B = w.B, T = G.Town, D = G.Drive, H = G.Hitch, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.min(320, Math.floor(s.y) + 70);
  const fill = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(x, y, z, id); };
  const water = w.bid(G.MAT.water, '#3a7ab8');
  const sky = () => { fill(X - 90, Y - 8, Z - 130, X + 90, Y + 16, Z + 170, 0); fill(X - 90, Y - 9, Z - 130, X + 90, Y - 1, Z + 170, B.stone); };
  const run = (n, jx, jy) => { G.Drive.tank = 1, W.joy = [jx || 0, jy || 0]; for (let i = 0; i < n; i++) W.update(1 / 60); G.Drive.tank = 1, W.joy = [0, 0]; };
  // (the trucks of the cases before were parked as furniture: away with them)
  const clear = () => { if (W.ride) { D.exit(true); D.end(); } for (const i of w.insts.slice()) if (i && i.id === 'car_tow') w.removeInst(i); H.reset(); T.cars.length = 0; T.carT = 1e9; T.routeT = 1e9; W.night = false; };
  const truck = (x, z, yaw) => {
    const p = W.p; p.fly = false; const c = D.own('car_tow', null, x, Y, z, yaw || 0, 0); c.y = Y; T.place(c, 0);
    Object.assign(p, { x: x + 4, y: Y, z, vy: 0, yaw: yaw || 0, pitch: -.1 }); D.enter({ u: c, n: 0, now: 1 }); D.end(); return c;
  };
  const car = (kind, x, y, z, yaw, seed) => { const c = T.build(kind, x, z, yaw, { solo: 1, seed: seed || 777 }); T.cars.push(c); c.y = y; c.mode = 'park'; c.v = 0; c.empty = true; T.place(c, 0); return c; };
  // the cable on, then the winch until the car is up (or the time is out)
  const winch = (a, max) => { H.ofT = 0; H.ui(1); const o = H.offer(), lab = o && G.loc(H.label(o)), btn = !!document.querySelector('#acts [data-act=hitch]'); H.act(); let n = 0; for (; n < (max || 1800) && !a.units.some(u => u.hk); n++) run(1); return { offer: o && o.k, lab, btn, frames: n, up: a.units.length > 1 }; };
  const lifted = a => a.units.find(u => u.hk);
  // the cable is in but the car is still down: drive forward slowly until it is up on the level and on the lift
  const pull = (a, max) => { const z0 = a.z; let n = 0; for (; n < (max || 1500) && !a.units.some(u => u.hk); n++) run(1, 0, -.45); return { pulled: n, drove: +(a.z - z0).toFixed(1) }; };
  window.T = {
    lift() {
      sky(); clear(); const a = truck(X + .5, Z - 60.5, 0), b = car('car', X + .5, Y, Z - 100, 0, 4242), m0 = G.Vcls.get(a).m;
      const r = winch(a); const u = lifted(a); if (!u) return { r, fail: 'not lifted', bz: b.z - Z, by: b.y - Y, ropes: H.ropes.length, mode: b.mode };
      run(120);
      const dy = u.hk.dy, tilt = u.tilt, m1 = G.Vcls.get(a).m;
      // a cradle point and the lifted axle of the car: together
      const C = H.cradle(a), g = G.Kin.geo(u), ax = [u.x + Math.sin(u.yaw) * g.af, u.z + Math.cos(u.yaw) * g.af], gap0 = Math.hypot(C[0] - ax[0], C[1] - ax[1]);
      const z0 = a.z; run(150, 0, -1); const v = a.v, run1 = a.z - z0;
      // a bend: the car swings inside, then straightens out
      let maxAng = 0; for (let i = 0; i < 90; i++) { run(1, .8, -.6); maxAng = Math.max(maxAng, Math.abs(((u.yaw - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)); }
      run(150, 0, -.7); const ang = Math.abs(((u.yaw - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const C2 = H.cradle(a), ax2 = [u.x + Math.sin(u.yaw) * g.af, u.z + Math.cos(u.yaw) * g.af], gap = Math.hypot(C2[0] - ax2[0], C2[1] - ax2[1]);
      run(50, 0, .6); run(120);
      H.ofT = 0; H.ui(1); const o = H.offer(); H.act(); run(30);
      const back = T.cars.indexOf(b) >= 0 && !b.hk && b.units.length === 1 && a.units.length === 1;
      return { ...r, dy: +dy.toFixed(2), tilt: +tilt.toFixed(3), m0, m1, gap0: +gap0.toFixed(2), gap: +gap.toFixed(2), v: +v.toFixed(1), run1: +run1.toFixed(1), maxAng: +maxAng.toFixed(2), ang: +ang.toFixed(3), drop: o && o.k, back, onGround: +(b.y - Y).toFixed(2), ax: +a.x.toFixed(0) - X, az: +a.z.toFixed(0) - Z };
    },
    back() {
      sky(); clear(); const a = truck(X + .5, Z + .5, 0), b = car('car', X + .5, Y, Z - 44, Math.PI, 4343);
      const r = winch(a), u = lifted(a); if (!u) return { r, fail: 'not lifted' };
      run(200, 0, -1); return { ...r, rv: u.hk.rv, facing: +Math.cos(u.yaw).toFixed(2), behind: +(a.z - u.z).toFixed(1), tilt: +u.tilt.toFixed(3) };
    },
    ditch() {
      sky(); clear(); fill(X - 6, Y - 3, Z - 47, X + 6, Y - 1, Z - 22, 0);   // a ditch 3 deep behind the truck, longer than the car
      const b = car('car', X + .5, Y - 3, Z - 34.5, 0, 4444); run(30); const y0 = b.y - Y;
      const a = truck(X + .5, Z + .5, 0), r = winch(a, 900), p = pull(a), u = lifted(a);
      return { ...r, ...p, y0, out: !!u, by: u ? +(u.hk.y - Y).toFixed(2) : +(b.y - Y).toFixed(2), bz: +(b.z - Z).toFixed(1) };
    },
    water() {
      sky(); clear(); fill(X - 8, Y - 4, Z - 56, X + 8, Y - 1, Z - 20, 0); fill(X - 8, Y - 4, Z - 56, X + 8, Y - 2, Z - 20, water);   // a pond 3 deep, longer than the car on every side
      for (let z = Z - 20; z > Z - 26; z--) fill(X - 8, Y - 4, z, X + 8, Y - 4 + Math.floor((z - (Z - 26)) / 2), z, B.stone);   // a sloping bank
      const b = car('car', X + .5, Y + 2, Z - 39, 0, 4545); b.mode = 'park'; run(240); const y0 = +(b.y - Y).toFixed(2), wet = D.wet(b.x, b.y + .5, b.z);
      const a = truck(X + .5, Z - 4.5, 0), r = winch(a, 1200), p = pull(a, 2400), u = lifted(a);
      return { ...r, ...p, y0, wet, out: !!u, bz: +((u || b).z - Z).toFixed(1) };
    },
    wall() {
      sky(); clear(); fill(X - 10, Y, Z - 30, X + 10, Y + 7, Z - 30, B.stone);   // a wall between: 8 high, never climbed
      const b = car('car', X + .5, Y, Z - 46, 0, 4646), a = truck(X + .5, Z + .5, 0); H.ofT = 0; H.ui(1); const o = H.offer(); H.act(); run(240);
      const stuck = !lifted(a), z0 = a.z; run(240, 0, -1); const moved = a.z - z0, len = H.ropes[0] && H.ropes[0].len, C = H.cradle(a), Hk = H.hook(b, 1);
      return { offer: o && o.k, stuck, moved: +moved.toFixed(2), taut: +(Math.hypot(C[0] - Hk[0], C[1] - Hk[1]) - (len || 0)).toFixed(2), bz: +(b.z - Z).toFixed(1), hm: a.hm };
    },
    street() {   // tow trucks of the street traffic: about half carry a car on the lift, which rides along with them
      sky(); clear(); let n = 0, up = 0, ok = 0;
      for (let sd = 1; sd <= 40; sd++) { const c = T.build('car_tow', X + .5, Z + .5, 0, { seed: sd * 7919 }); n++; const u = c.units.find(q => q.hk); if (!u) continue; up++;
        T.cars.push(c); c.y = Y; c.mode = 'park'; T.place(c, 0); run(2); const g = G.Kin.geo(u), C = H.cradle(c), ax = u.hk.rv ? g.ar : g.af, P = [u.x + Math.sin(u.yaw) * ax, u.z + Math.cos(u.yaw) * ax];
        if (Math.hypot(P[0] - C[0], P[1] - C[1]) < .6 && u.y > Y - .5 && T.cars.indexOf(u) < 0) ok++; T.cars.length = 0; }
      return { n, up, ok };
    },
    fence() {   // the driver of a truck backs up as one that is stuck does (Pilot.safe, Drive.pilot) towards a fence 5 high behind it: alone, and with a car on its lift
      const out = []; G.Crash.sync = 1;
      for (const lift of [0, 1]) {
        sky(); clear(); const a = T.build('car_tow', X + .5, Z + .5, 0, { solo: 1, seed: 7 }); a.y = Y; a.mode = 'drill'; a.v = 0; a.kt = null; T.place(a, 0); a.y = Y; T.cars.push(a);
        if (lift) { const b = car('car', X + .5, Y, Z - 60, 0, 4950); H.join(a, b, 'lift', false, 1); T.place(a, 0); }
        const tail = () => Math.min(...a.units.map(u => u.z - u.len / 2)), zf = Math.floor(tail() - 7), cells = []; for (let x = X - 30; x <= X + 30; x++) for (let y = Y; y < Y + 5; y++) { w.set(x, y, zf, B.stone); cells.push([x, y, zf]); }
        const free = G.Occ.free(a, a.x, a.z, a.yaw), h0 = G.Hist.at; let vmax = 0, braked = 0;
        for (let f = 0; f < 60 * 8; f++) { const [thr, st] = G.Pilot.safe(a, -.8, 0); if (thr > -.8) braked++; D.phys(a, thr, st, 1 / 60); a.jy = 0; T.place(a, 1 / 60); vmax = Math.max(vmax, -a.v); }
        out.push({ units: a.units.length, free, gap: +(tail() - zf - 1).toFixed(2), vmax: +vmax.toFixed(1), braked, broke: cells.filter(q => !w.solid(q[0], q[1], q[2])).length, steps: G.Hist.at - h0 });
        while (G.Hist.at > h0) G.Build.undoLast();
      }
      return out;
    },
    heavy() {
      sky(); clear(); const a = truck(X + .5, Z + .5, 0), b = car('car_bus', X + .5, Y, Z - 48, 0, 4747); H.ofT = 0; H.ui(1); const o = H.offer(); const n = H.ropes.length; H.act(); run(60);
      return { offer: o && o.k, roped: H.ropes.length > n, lifted: !!lifted(a) };
    },
    net() {
      sky(); clear(); const a = truck(X + .5, Z + .5, 0), b = car('car', X + .5, Y, Z - 42, 0, 4848), r0 = winch(a); run(30); Object.assign(r0, { bz: b.z - Z, mode: b.mode, ropes: H.ropes.length, cars: T.cars.map(c => c.id), by: b.y - Y, ay: a.y - Y, len: H.ropes[0] && H.ropes[0].len, C: H.cradle(a)[1] - Z, Hk: H.hook(b, 1)[1] - Z, stuck: H.ropes[0] && H.ropes[0].stuck });
      const rn = G.Net.rideNow(), pose = G.Net.pose(), row = G.Net.trRow(b, 1), u = lifted(a);
      return { w: r0, units: rn && rn.length, kind: rn && rn[1] && rn[1][0], tilt: rn && rn[1] && rn[1][6], poseUnits: pose[8], row: row[11], seed: row[0] === (b.seed >>> 0) };
    },
    save() { sky(); clear(); const a = truck(X + .5, Z + .5, 0), b = car('car', X + .5, Y, Z - 42, 0, 4949); winch(a); run(60); G.Save.now(); return { seed: b.seed >>> 0, x: +a.x.toFixed(1), z: +a.z.toFixed(1) }; },
    saved() { const a = W.ride && W.ride.car, u = a && a.units.find(q => q.hk); return { ride: a && a.id, lifted: !!u, seed: u && u.seed >>> 0, k: u && u.hk.k, x: a && +a.x.toFixed(1), z: a && +a.z.toFixed(1) }; },
  };
  return 1;
};
await page.evaluate(PAGE);
const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const want = k => !ONLY || ONLY.includes(k);
if (want('lift')) {
  const r = await page.evaluate(() => T.lift()); console.log('lift', JSON.stringify(r));
  ok(r.offer === 'hook' && r.btn, 'a car behind: the button offers the cable (' + r.lab + ')');
  ok(r.up, 'the winch pulls it up to the wheel-lift (' + r.frames + ' frames)');
  ok(r.dy > 1.5 && r.tilt < -.05, 'its front is lifted, nose up (dy ' + r.dy + ', tilt ' + r.tilt + ')');
  ok(r.m1 > r.m0 + 1, 'the truck pulls its mass too (' + r.m0 + ' t → ' + r.m1 + ' t)');
  ok(r.gap0 < .6 && r.gap < .8, 'the lifted axle stays on the cradle (' + r.gap0 + ', after a bend ' + r.gap + ')');
  ok(r.run1 > 10, 'it drives off with it (' + r.run1 + ' cells, ' + r.v + ' cells/s)');
  ok(r.maxAng > .08 && r.ang < .1, 'in a bend it swings (' + r.maxAng + ' rad) and straightens out behind (' + r.ang + ')');
  ok(r.drop === 'drop' && r.back && Math.abs(r.onGround) < .3, 'set down: a car of the street again, on the ground (' + r.onGround + ')');
}
if (want('back')) { const r = await page.evaluate(() => T.back()); console.log('back', JSON.stringify(r)); ok(r.up && r.rv && r.facing < -.9 && r.behind > 5 && r.tilt > .05, 'a car facing away is lifted by its rear and rides backwards behind the truck'); }
if (want('ditch')) { const r = await page.evaluate(() => T.ditch()); console.log('ditch', JSON.stringify(r)); ok(r.y0 < -2.5 && r.out && Math.abs(r.by) < .8, 'a car in a ditch 3 deep: winched up to the truck, pulled out onto the level by driving on, lifted (' + r.frames + ' + ' + r.pulled + ' frames, ' + r.drove + ' cells)'); }
if (want('water')) { const r = await page.evaluate(() => T.water()); console.log('water', JSON.stringify(r)); ok(r.wet && r.out, 'a car on the bottom of a pond comes out along the bottom and up the bank (' + r.frames + ' + ' + r.pulled + ' frames, ' + r.drove + ' cells)'); }
if (want('wall')) { const r = await page.evaluate(() => T.wall()); console.log('wall', JSON.stringify(r)); ok(r.offer === 'hook' && r.stuck && r.moved < 1.5 && r.taut < .3, 'a car behind a high wall stays; the taut cable holds the truck (moved ' + r.moved + ')'); }
if (want('street')) { const r = await page.evaluate(() => T.street()); console.log('street', JSON.stringify(r)); ok(r.up > r.n * .3 && r.up < r.n * .8 && r.ok === r.up, 'tow trucks of the street: ' + r.up + ' of ' + r.n + ' carry a car on the lift, its axle on the cradle'); }
if (want('fence')) { const r = await page.evaluate(() => T.fence()); console.log('fence', JSON.stringify(r));
  ok(r[0].free && r[0].braked && !r[0].broke && !r[0].steps && r[0].gap > -.2 && r[0].gap < 4, 'a tow truck backing up stops at a fence (' + r[0].gap + ' cells short)');
  ok(r[1].units === 2 && r[1].free, 'with a car on its lift it is free where it stands: the lifted end of the car is no drop');
  ok(r[1].braked && !r[1].broke && !r[1].steps && r[1].gap > -.2 && r[1].gap < 4, 'and its driver feels the car behind: it stops at the fence too (' + r[1].gap + ' cells short, ' + r[1].broke + ' blocks broken)'); }
if (want('heavy')) { const r = await page.evaluate(() => T.heavy()); console.log('heavy', JSON.stringify(r)); ok(r.offer === 'hook' && !r.roped && !r.lifted, 'a bus is too heavy for the wheel-lift'); }
if (want('net')) { const r = await page.evaluate(() => T.net()); console.log('net', JSON.stringify(r)); ok(r.units === 2 && r.poseUnits === 2 && r.tilt && r.row === 1 && r.seed, 'the car on the hitch is a unit of the truck in the pose, with its tilt; its own row says a player has it'); }
if (want('save')) {
  const a = await page.evaluate(() => T.save()); await sleep(2500);
  await page.reload(); await until('!!(window.G && G.UIStart)', 'the page again'); await sleep(4000);
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /resume|continue|продолж/i.test(b.textContent)); if (b) b.click(); else G.Game.play(); });
  await until('!!(G.Walk.w && G.Walk.ride)', 'back in the truck'); await sleep(3000);
  const r = await page.evaluate(() => { for (let i = 0; i < 30; i++) G.Walk.update(1 / 60); return (() => { const W = G.Walk, a = W.ride && W.ride.car, u = a && a.units.find(q => q.hk); return { ride: a && a.id, lifted: !!u, seed: u && u.seed >>> 0, k: u && u.hk.k, x: a && +a.x.toFixed(1), z: a && +a.z.toFixed(1) }; })(); });
  console.log('save', JSON.stringify(a), JSON.stringify(r)); ok(r.ride === 'car_tow' && r.lifted && r.seed === a.seed && r.k === 'lift' && Math.abs(r.x - a.x) < 1 && Math.abs(r.z - a.z) < 1, 'after a reload the truck has the same car on its wheel-lift');
}
await browser.close();
console.log(fails.length ? '✗ ' + fails.length + ' failed' : '✓ all passed'); process.exit(fails.length ? 1 : 0);
