// Caravans and campers on the ball hitch (src/game/78_hitch.js) and the camp they make (src/game/79_camp.js), in headless Chrome:
//   node tools/camp.test.mjs            HTML=/path/to/index.html — another build;  ONLY=hitch,camp — some of the cases
// On a floor of stone high in the sky, the player at the wheel of a car:
//  hitch    a caravan stands in the garden as furniture, its coupling head at the car's rear: the 🔗 button hitches it; it becomes a unit
//           of the car (no furniture left), the car pulls its mass; driving off it follows straight, in a bend it swings inside and
//           straightens out; the button unhitches it and it stands as furniture again where it was left
//  angle    a trailer standing at an angle to the car keeps its heading when hitched (no jump) and swings in behind as the car moves off
//  camp     a tap on the parked caravan makes camp: the door opens, the camp set and the fire pit stand on its door side, a chair takes
//           the player; with water near it is a camp by the water; another tap packs it all up; hitching a camped caravan packs it first
//  camper   the teardrop camper does the same (its hatch is the door)
//  street   cars of the street now and then tow a caravan or a camper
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

const PAGE = () => {
  const W = G.Walk, w = W.w, B = w.B, T = G.Town, D = G.Drive, H = G.Hitch, C = G.Camp, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.min(320, Math.floor(s.y) + 70);
  const fill = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(x, y, z, id); };
  const water = w.bid(G.MAT.water, '#3a7ab8');
  const sky = () => { fill(X - 90, Y - 8, Z - 130, X + 90, Y + 16, Z + 330, 0); fill(X - 90, Y - 9, Z - 130, X + 90, Y - 1, Z + 330, B.stone); };
  const run = (n, jx, jy) => { W.joy = [jx || 0, jy || 0]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; };
  const clear = () => { if (W.ride) { D.exit(true); D.end(); } for (const i of w.insts.slice()) if (i && /^(car|caravan|camper|camp_set|fire_pit)/.test(i.id)) w.removeInst(i); H.reset(); T.cars.length = 0; T.carT = 1e9; T.routeT = 1e9; W.night = false; };
  // the player's car at (x, z) facing +z (yaw 0); a trailer as furniture whose coupling head is `gap` cells behind the car's rear, turned by n eighths
  const car = (x, z) => { const p = W.p; p.fly = false; const c = D.own('car', null, x, Y, z, 0, 0); c.y = Y; T.place(c, 0); Object.assign(p, { x: x + 4, y: Y, z, vy: 0, yaw: 0, pitch: -.1 }); D.enter({ u: c, n: 0, now: 1 }); D.end(); return c; };
  const trailer = (id, a, gap, n) => {
    const it = G.Lib.byId[id], r = (n || 0) >> 1, h = (n || 0) & 1, d = G.dbg.instDims ? G.dbg.instDims(it, r, h) : null, L = it.model.size[2] / 4, yaw = -(n || 0) * Math.PI / 4;
    const hx = a.x, hz = a.z - a.len / 2 - .2 - (gap || 0), cx = hx - Math.sin(yaw) * (L / 2 - .4), cz = hz - Math.cos(yaw) * (L / 2 - .4);
    const i = G.dbg.makeInst(it, 0, Y, 0, r, null, 0, h); const dd = i.d; const q = G.dbg.makeInst(it, Math.round(cx - dd[0] / 2), Y, Math.round(cz - dd[2] / 2), r, null, 0, h); w.addInst(q); return q;
  };
  const hitch = () => { H.ofT = 0; H.ui(1); const o = H.offer(), btn = !!document.querySelector('#acts [data-act=hitch]'), lab = o && G.loc(H.label(o)); H.act(); return { offer: o && o.k, btn, lab }; };
  const tr = a => a.units.find(u => u.hk);
  const ang = (u, a) => Math.abs(((u.yaw - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  D.tank = 1;   // the joystick numbers below are pedals and a wheel (build 407 made the stick at the wheel a direction to steer to)
  window.T = {
    hitch() {
      sky(); clear(); const a = car(X + .5, Z + .5), i = trailer('caravan', a, .5), m0 = G.Vcls.get(a).m, n0 = w.insts.filter(q => q && q.id === 'caravan').length;
      const o = hitch(), u = tr(a); if (!u) return { ...o, fail: 'not hitched' };
      const m1 = G.Vcls.get(a).m, left = w.insts.filter(q => q && q.id === 'caravan').length, z0 = a.z;
      run(150, 0, -1); const run1 = a.z - z0, P = [a.x + Math.sin(a.yaw) * H.spot(a), a.z + Math.cos(a.yaw) * H.spot(a)], Q = [u.x + Math.sin(u.yaw) * u.hk.hb, u.z + Math.cos(u.yaw) * u.hk.hb], gap = Math.hypot(P[0] - Q[0], P[1] - Q[1]);
      let maxAng = 0; for (let k = 0; k < 90; k++) { run(1, .45, -.5); maxAng = Math.max(maxAng, ang(u, a)); }
      const sa = []; for (let k = 0; k < 2; k++) { run(100, 0, -.35); sa.push(+ang(u, a).toFixed(3) + '@' + a.v.toFixed(1)); } const straight = ang(u, a);
      run(50, 0, .6); run(120); const sp = Math.abs(a.v);
      const o2 = hitch(), back = w.insts.filter(q => q && q.id === 'caravan').length, free = a.units.length === 1;
      return { ...o, n0, left, m0, m1: +m1.toFixed(2), run1: +run1.toFixed(1), gap: +gap.toFixed(2), maxAng: +maxAng.toFixed(2), straight: +straight.toFixed(3), sp: +sp.toFixed(2), drop: o2.offer, back, free, sa };
    },
    angle() {
      sky(); clear(); const a = car(X + .5, Z + .5), i = trailer('camper', a, .3, 1); const yaw0 = C.yaw(i), o = hitch(), u = tr(a); if (!u) return { ...o, fail: 'not hitched' };
      const keep = Math.abs(((u.yaw - yaw0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI); run(240, 0, -1); return { ...o, keep: +keep.toFixed(3), after: +ang(u, a).toFixed(3) };
    },
    camp(id) {
      sky(); clear(); fill(X - 90, Y - 3, Z + 40, X + 90, Y - 1, Z + 70, water);   // a lake
      const a = car(X + .5, Z + .5); D.exit(true); D.end(); for (const q of w.insts.slice()) if (q && q.id === 'car') w.removeInst(q);
      const it = G.Lib.byId[id], i = G.dbg.makeInst(it, X - 4, Y, Z + 10, 0, null, 0, 0); w.addInst(i);
      G.Use.tap(i); run(80); const set = C.found(i), door = i.use, wet = C.wet(i);
      const S = set.find(q => q.id === 'camp_set'), F = set.find(q => q.id === 'fire_pit'), side = S ? Math.sign((S.x + S.d[0] / 2) - (i.x + i.d[0] / 2)) : 0;
      // a chair takes the player
      const p = W.p; if (S) Object.assign(p, { x: S.x + S.d[0] / 2 - 1, y: Y, z: S.z + S.d[2] / 2, vy: 0, fly: false }); const v = G.Sit.find(p), sat = !!(v && v.inst === S);
      G.Use.tap(i); run(80); const gone = C.found(i).length === 0 && !w.insts.some(q => q && (q.id === 'camp_set' || q.id === 'fire_pit')), shut = i.use;
      // camped again, then hitched: the camp is packed first
      G.Use.tap(i); run(60); const again = C.found(i).length;
      return { set: set.length, door: +door.toFixed(2), wet, side, fire: !!F, sat, gone, shut: +shut.toFixed(2), again };
    },
    packHitch() {
      sky(); clear(); const a = car(X + .5, Z + .5), i = trailer('caravan', a, .5); D.exit(true); D.end();
      const c = w.insts.find(q => q && q.id === 'car'); G.Use.tap(i); run(60); const n = C.found(i).length;
      // back into the car and hitch
      const u = D.adopt(c); D.enter({ u, n: 0, now: 1 }); D.end(); const o = hitch(), left = w.insts.filter(q => q && (q.id === 'camp_set' || q.id === 'fire_pit')).length;
      return { n, offer: o.offer, units: u.units.length, left };
    },
    street() {
      sky(); clear(); let n = 0, cv = 0, ok = 0;
      for (let sd = 1; sd <= 600; sd++) { const c = T.build('car', X + .5, Z + .5, 0, { seed: sd * 7919 }); n++; const u = c.units.find(q => q.hk); if (!u) continue; cv++;
        const P = [c.x + Math.sin(c.yaw) * H.spot(c), c.z + Math.cos(c.yaw) * H.spot(c)], Q = [u.x + Math.sin(u.yaw) * u.hk.hb, u.z + Math.cos(u.yaw) * u.hk.hb]; if (Math.hypot(P[0] - Q[0], P[1] - Q[1]) < .3 && /caravan|camper/.test(u.id)) ok++; }
      return { n, cv, ok };
    },
  };
  return 1;
};
await page.evaluate(PAGE);
const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const want = k => !ONLY || ONLY.includes(k);
if (want('hitch')) {
  const r = await page.evaluate(() => T.hitch()); console.log('hitch', JSON.stringify(r));
  ok(r.offer === 'ball' && r.btn, 'a caravan behind: the button offers to hitch it (' + r.lab + ')');
  ok(r.n0 === 1 && r.left === 0, 'hitched it is a unit of the car, no furniture left');
  ok(r.m1 > r.m0 + 1, 'the car pulls its mass (' + r.m0 + ' t → ' + r.m1 + ' t)');
  ok(r.run1 > 10 && r.gap < .3, 'it follows on the ball (' + r.run1 + ' cells, gap ' + r.gap + ')');
  ok(r.maxAng > .08 && r.straight < .1, 'in a bend it swings (' + r.maxAng + ') and straightens out (' + r.straight + ')');
  ok(r.drop === 'drop' && r.back === 1 && r.free, 'unhitched it stands as furniture again');
}
if (want('angle')) { const r = await page.evaluate(() => T.angle()); console.log('angle', JSON.stringify(r)); ok(r.offer === 'ball' && r.keep < .05 && r.after < .1, 'a camper at 45° keeps its heading when hitched (' + r.keep + ') and swings in behind (' + r.after + ')'); }
for (const id of ['caravan', 'camper']) if (want(id === 'caravan' ? 'camp' : 'camper')) {
  const r = await page.evaluate(id => T.camp(id), id); console.log(id, JSON.stringify(r));
  ok(r.set === 2 && r.fire && r.door > .9 && r.wet, id + ': a tap makes camp by the water: the door opens, the awning set and the fire pit stand by it');
  ok(r.side !== 0, id + ': the camp stands on the door side');
  ok(r.sat, id + ': a camping chair takes the player');
  ok(r.gone && r.shut < .1, id + ': another tap packs it up');
}
if (want('pack')) { const r = await page.evaluate(() => T.packHitch()); console.log('pack', JSON.stringify(r)); ok(r.n === 2 && r.offer === 'ball' && r.units === 2 && r.left === 0, 'hitching a camped caravan packs the camp first'); }
if (want('street')) { const r = await page.evaluate(() => T.street()); console.log('street', JSON.stringify(r)); ok(r.cv > r.n * .02 && r.cv < r.n * .09 && r.ok === r.cv, 'cars of the street tow a caravan or a camper now and then (' + r.cv + ' of ' + r.n + '), on the ball'); }
await browser.close();
console.log(fails.length ? '✗ ' + fails.length + ' failed' : '✓ all passed'); process.exit(fails.length ? 1 : 0);
