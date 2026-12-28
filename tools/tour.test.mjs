// One ride for everybody who watches (?drive, 79_tour.js), by the clock and without a server: node tools/tour.test.mjs   (PURE=1: without a browser)
// Fails when:
//  1. the clock of the programme (Film.clock) jumps, runs back, does not begin at FILM.hour, is not slow in the dark, or its day, its hours and Life.hourOf disagree;
//  2. a driver who keeps to the timetable (Tour.pace) hunts about it, does not catch up after a stop, or drives far from the usual pace of a ride;
//  3. the ride worked out at one go up to a moment (Cruise.wind) is another than the one driven there leg by leg (Cruise.add at other places of the line);
//  3b. the time gone (Cruise.gone) jumps when the driver draws the way anew from where the car stands (round something in the way, by another street): the viewer was seated anew;
//  3c. the viewer is seated in a bend (Tour.straight; the car joined at full speed met the wall of the corner), or far from the timetable for no reason (a straight road just behind passed over for one far ahead: a car that is early in a town cannot wait it off;
//      or a long straight road looked for among the streets of a town, where a car goes slowly and a short one will do: seated 28 s early);
//  3e. the hours of the world (Life.T) fall behind the programme in a page that was held up, and stay there: two viewers, two hours;
//  3d. the way behind the place of a viewer is cut off up to beyond it, so that they are seated early (one who came in the first minutes, by up to 40 s); an early car is
//  no slower than the timetable, and stays early;
//  4. two pages opened at different moments do not sit in the same car, at the same place of the same way, at the same hour and in the same weather;
//  5. a page that slept is not seated anew where the ride is now, or the next ride does not begin on time.
import { game } from './gen/lib.mjs';
let bad = 0; const fail = m => { bad++; if (bad <= 30) console.log('✗ ' + m); };
const W = await game(), { Tour, TOUR, Cruise, CRUISE, Film, FILM, Life, Navi } = W.G, DAY = 1440;
// ---- 1 ----
{
  const c0 = Film.clock(0); if (Math.abs(Life.hourOf(c0.d) - FILM.hour) > .01) fail(`the programme begins at ${Life.hourOf(c0.d).toFixed(2)} h`);
  let p = c0, slow = 0, all = 0; for (let t = 1; t < 9000; t++) {
    const q = Film.clock(t); let e = q.d - p.d; if (e < 0) e += DAY; if (!(e > 0) || e > FILM.tk[1] + .01) fail(`the clock goes ${e} in a second at ${t}`); if (!(q.T > p.T)) fail(`the hours run back at ${t}`);
    if (Math.abs(((q.T + 7) % 24) - Life.hourOf(q.d)) > .01 && Math.abs(Math.abs(((q.T + 7) % 24) - Life.hourOf(q.d)) - 24) > .01) fail(`at ${t}: ${((q.T + 7) % 24).toFixed(2)} h and ${Life.hourOf(q.d).toFixed(2)} h`);
    all++; if (Film.dark(Life.hourOf(q.d))) { slow++; if (q.k !== FILM.tk[0]) fail(`fast in the dark at ${t}`); } p = q;
  }
  if (slow / all < .6) fail(`dark for ${(slow / all * 100).toFixed(0)} % of the film`); for (let h = 0; h < 24; h += .25) if (Math.abs(Life.hourOf(Film.dayAt(h)) - h) > .001) fail(`dayAt(${h})`);
}
// ---- 2 ---- (a car whose mean speed is `m` at the pace 1 where the timetable has 30, and that stands for 15 s now and then)
for (const m of [28, 34, 40, 45]) {
  let late = 0, k = 1, worst = 0, end = 0, sw = 0, up = 0; for (let t = 0; t < 1800; t += .1) {
    k = Tour.pace(late); const stop = t % 300 < 15 && t > 60; late += (1 - (stop ? 0 : m * k / 30)) * .1; if (t > 200) worst = Math.max(worst, Math.abs(late)); if (t % 300 > 290) end = Math.max(end, Math.abs(late)); if (!stop) { const d = Math.sign(Tour.pace(late) - k); if (d && d !== up && up) sw++; if (d) up = d; }
  }
  if (Tour.off(worst)) fail(`mean ${m}: ${worst.toFixed(0)} s off the timetable`); if (sw > 14) fail(`mean ${m}: the pace hunts (${sw} turns)`);
}
if (CRUISE.top * Tour.pace(-1e5) > CRUISE.sec[0] * .85) fail(`an early car does ${(CRUISE.top * Tour.pace(-1e5)).toFixed(0)} cells a second on an open road, the timetable ${CRUISE.sec[0]}`);
for (const l of [-1e5, 0, 1e5]) if (Tour.pace(l) < .3 || Tour.pace(l) > 1.5) fail(`pace ${Tour.pace(l)}`);
if (!(Tour.at(0).t > 0) || Tour.at(TOUR.len + 10).n !== 1 || Tour.at(TOUR.len + 10).t !== Tour.at(10).t) fail('the timetable of the hours'); if (TOUR.week % TOUR.len) fail('the week ends amid a ride');
{ const on = Cruise.on; Cruise.on = 1; Cruise.c = {}; Cruise.lost = 0; Tour.n = Tour.at(Tour.now()).n; Tour.late = Tour.st = 0; if (Tour.over()) fail('seated anew for nothing'); Tour.st = TOUR.still + 1; if (!Tour.over()) fail('a car that stands for good keeps its viewer'); Tour.st = 0; Tour.late = TOUR.lost + 1; if (!Tour.over()) fail('far off the timetable, and not seated anew'); Tour.n = -1; Tour.late = 0; Cruise.c = null; Cruise.on = on; }
Tour.from(50); { const a = Tour.now(); if (Math.abs(a - 50) > 1) fail('a moment of one\'s own'); } Tour.t0 = null;
// ---- 3b ----
{
  const l = Navi.line([[0, 0], [0, 500], [300, 900], [300, 2000]]), far = 900, all = Cruise.secs(l, l.L); Cruise.far = far; const a = Cruise.gone({ l, s: 700 }), q = Navi.at(l, 700), n = Navi.line([[q.x, q.z], [q.x + 8, q.z + 12], ...l.pts.slice(q.i + 1)]), c = Cruise.gone({ l: n, s: 0 });
  if (Math.abs(a - (far - all + Cruise.secs(l, 700))) > .01 || Math.abs(a - c) > 1) fail(`the time gone jumps from ${a.toFixed(1)} to ${c.toFixed(1)} s when the way is drawn anew`); Cruise.far = 0;
  for (let s = 0; s <= l.L; s += 13) if (Math.abs(Cruise.reach(l, Cruise.secs(l, s)) - s) > .5) fail(`the place at the time of place ${s} is ${Cruise.reach(l, Cruise.secs(l, s)).toFixed(0)}`); if (!(all > l.L / CRUISE.sec[0] - .1 && all < l.L / CRUISE.sec[1] + .1)) fail(`${all} s for ${l.L} cells`);
}
// ---- 3c ----
{
  const l = Navi.line([[0, 0], [0, 300], [40, 330], [900, 330], [940, 300], [940, -900]]), yaw = s => Navi.at(l, s).yaw;
  for (let s = 0; s < l.L - 700; s += 7) { const q = Tour.straight(l, s), r = Tour.straight(l, Math.max(0, 2 * s - q)); if (q < 0 || Math.abs(q - s) > TOUR.look) fail(`at ${s}: seated at ${q}`); if (Math.abs(r - s) < Math.abs(q - s) - 20) fail(`at ${s}: seated at ${q}, and the road is straight nearer, at ${r}`); for (let d = -TOUR.clear[0]; d <= TOUR.clear[1]; d += 5) if (q + d > 0 && Math.abs(Math.sin(yaw(q + d) - yaw(q))) > .1) { fail(`at ${s}: seated in a bend, at ${q}`); break; } }
  if (Tour.straight(l, 1180) > 1180) fail(`just past a straight road the seat is far ahead of the timetable, at ${Tour.straight(l, 1180)}`);
  if (Tour.straight(l, 100) !== 100) fail('a straight road, and the seat is elsewhere');
  // (the streets of a town: a corner every 100 cells, then a long road. The way there goes at half the pace of a road, so 500 cells are half a minute)
  const P = [[0, 0]]; for (let i = 0; i < 14; i++) { const q = P[P.length - 1]; P.push(i & 1 ? [q[0], q[1] + 100] : [q[0] + 100, q[1]]); } const e = P[P.length - 1]; P.push([e[0], e[1] + 1500]);
  const m = Navi.line(P), n = Math.ceil(m.L / CRUISE.cell), T = m.ct = new Float64Array(n + 1); for (let i = 0; i < n; i++) T[i + 1] = T[i] + Math.min(CRUISE.cell, m.L - i * CRUISE.cell) / CRUISE.sec[i * CRUISE.cell < 1400 ? 1 : 0];
  for (let s = 0; s < 1300; s += 7) { const q = Tour.straight(m, s), dt = Cruise.secs(m, q) - Cruise.secs(m, s); if (Math.abs(dt) > 4) { fail(`in the streets of a town, at ${s}: seated ${dt.toFixed(0)} s from the timetable`); break; } if (q > 20 && Math.abs(Math.sin(Navi.at(m, q + 25).yaw - Navi.at(m, q).yaw)) > .1) { fail(`in the streets of a town, at ${s}: a corner within 25 cells ahead of the seat at ${q}`); break; } }
  if (Tour.speed && (Tour.speed(m, 700) !== CRUISE.sec[1] || Tour.speed(m, 2000) !== CRUISE.sec[0])) fail(`joined at ${Tour.speed(m, 700)} cells/s in a town and at ${Tour.speed(m, 2000)} on a road`);
}
// ---- 3e ----
{
  // (the hours since the first morning, Life.T, go by frames of their own: whatever they missed they must get back, as the time of day does)
  const { Walk } = W.G, was = [Walk.dayT, Walk.w, Life.T, Film.wn], now = Tour.now; Walk.w = Walk.w || { seed: 1 }; const wx = W.G.Wx.setMode; W.G.Wx.setMode = () => {};
  for (const t of [1000, 114060, 300500]) { let k = t; Tour.now = () => k; Film.sky(0, 1); Life.T -= .4; Walk.dayT = (Walk.dayT + DAY - 3) % DAY; for (let i = 0; i < 1800; i++) { k += 1 / 60; Film.sky(1 / 60); Walk.dayT = (Walk.dayT + Walk.tk / 60) % DAY; Life.T += Walk.tk / 60 * (Walk.dayT > 1080 ? 10 / 360 : 14 / 1080); }
    const e = Life.T - Film.clock(k).T; if (Math.abs(e) > .02) fail(`half a minute after a pause the hours are ${e.toFixed(2)} off the programme`); }
  [Walk.dayT, Walk.w, Life.T, Film.wn] = was; Tour.now = now; W.G.Wx.setMode = wx;
}
// ---- 3d ----
{
  // (a country of one straight road, a way of 4000 cells after the other)
  const fo = Cruise.follow, road = (a, b) => { const P = []; for (let z = a; z <= b; z += 20) P.push([0, z]); return Navi.line(P); }; let end = 6000; Cruise.follow = (r, cb) => { const m = road(end, end += 4000); cb({ l: r.l, m, s: { x: 0, z: end } }); };
  for (const now of [5, 60, 129, 180, 420]) { end = 6000; const l = road(0, 6000), t = Math.max(now + TOUR.spare, TOUR.least); let R = null; Cruise.wind({ l, t0: 0, m: l.L, w: l.L, dead: 0, been: [], legs: 1, sd: 1 }, t, r => { R = r; }, now);
    const s = Cruise.reach(R.l, now - R.t0), got = R.t0 + Cruise.secs(R.l, s); if (Math.abs(got - now) > .5) fail(`the way of a viewer who comes at ${now} s begins at ${R.t0.toFixed(0)} s: seated ${(got - now).toFixed(0)} s early`); if (R.t0 + Cruise.secs(R.l, R.l.L) < t + CRUISE.lead) fail(`the way of a viewer who comes at ${now} s is known for too short a time`); }
  Cruise.follow = fo;
}
console.log(bad ? '' : 'ok   the clock, the pace and the hours'); if (process.env.PURE) { console.log(bad ? `tour: ${bad} failures` : 'tour: all ok'); process.exit(bad ? 1 : 0); }

await import('./chrome.mjs'); const { undrawn } = await import('./undrawn.mjs'), path = (await import('node:path')).default, { default: puppeteer } = await import('puppeteer-core'), { ROOT } = await import('./gen/load.mjs');
const b = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files', '--window-size=640,360'] }), sleep = ms => new Promise(r => setTimeout(r, ms));
const url = 'file://' + (process.env.HTML || path.join(ROOT, 'index.html')) + '?drive', real = Date.now();
// a page of its own window (a tab behind another one is not drawn), whose clock says `at` seconds of the week now
async function open(at) {
  const cx = await b.createBrowserContext(), p = await cx.newPage(); await p.setViewport({ width: 480, height: 270 }); p.errs = []; await undrawn(p); p.on('pageerror', e => p.errs.push(e.message)); await p.evaluateOnNewDocument(o => { const n = Date.now.bind(Date); window.SHIFT = 0; Date.now = () => n() + o + window.SHIFT; }, at * 1000 - real);
  await p.goto(url); p.up = () => p.waitForFunction(() => window.G && G.Film.up && G.Cine.shot && G.Taxi.car, { timeout: 900000, polling: 200 }); await p.up(); p.t1 = (Date.now() - real) / 1000; return p;
}
const look = p => p.evaluate(() => { const c = G.Taxi.car, T = G.Tour; return { t: T.now(), x: c.x, z: c.z, kind: c.units[0].type || c.kind || '', sd: G.Cruise.sd, legs: G.Cruise.legs, n: T.n, late: T.late, s: T.gone + G.Cruise.gone(c.lg), h: G.Life.h, T: G.Life.T, wx: G.Wx.mode, v: c.v }; });
const N0 = 95, T0 = TOUR.len * N0 + +(process.env.AT || 500), A = await open(T0);   // (500: in the streets of a town. Not 700 yet: there the way goes round a corner near (16485, -16162) that holds every car up for some 15 s, so who has passed it is not where the others are)
// ---- 3 ----
{
  const r = await A.evaluate(async () => { const C = G.Cruise, S = 700, sd = 77, w = G.Walk.w, end = r => { const e = r.l.pts[r.l.pts.length - 1]; return [e[0], e[1], r.legs, r.sd]; }, at = await new Promise(f => { const P = C.places(3000, -9000); C.begin([P[3].x, P[3].z], sd, r => f(r && P[3])); }); if (!at) return null;
    const one = await new Promise(f => C.begin([at.x, at.z], sd, r => C.wind(r, S, f))), two = await new Promise(f => C.begin([at.x, at.z], sd, f));
    for (let i = 0; two.legs < one.legs && i < 30; i++) { const s1 = Math.max(0, two.l.L - 2500 + (i * 397) % 900), q = await new Promise(f => C.follow(two, f)); if (!q) break; C.add(two, q, s1); }
    return { one: end(one), two: end(two), a: one.t0 + C.secs(one.l, one.l.L), b: two.t0 + C.secs(two.l, two.l.L) }; });
  if (!r) console.log('     no way from the place of part 3'); else if (Math.hypot(r.one[0] - r.two[0], r.one[1] - r.two[1]) > .5 || Math.abs(r.a - r.b) > 4) fail(`worked out at one go and leg by leg: ${JSON.stringify(r)}`); else console.log(`ok   one way however it is worked out: ${r.one[2]} legs, ${r.a.toFixed(0)} and ${r.b.toFixed(0)} s`);
}
// ---- 4 ----
// (the hour of a page is drawn to the hour of the programme a little every frame, Film.sky: a page drawn in software, one frame in a second or two, is minutes of the day behind. And its driver is late, each page by its own seconds,
// so there the places are compared less what the lateness of the two explains: they are still on one way, and neither is lost)
const B = await open(T0), fps = await B.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 5000 ? r(n / (performance.now() - t) * 1000) : requestAnimationFrame(f); }; requestAnimationFrame(f); })), SLOW = fps < 30, HOUR = SLOW ? .4 : .05;
console.log(`     ${fps.toFixed(1)} frames a second`);
const same = async (what, gap) => {
  await Promise.all([A.up(), B.up()]);   // (a page that is being seated anew has no car: drawn in software it falls behind and is)
  const [a, c] = await Promise.all([look(A), look(B)]), d = Math.max(0, Math.hypot(a.x - c.x, a.z - c.z) - (Math.abs(a.t - c.t) + (SLOW ? Math.abs(a.late - c.late) : 0)) * 74); console.log(`     ${what}: ${d.toFixed(0)} cells apart (asked ${(a.t - c.t).toFixed(1)} s apart), late ${a.late.toFixed(0)} and ${c.late.toFixed(0)}, ${a.h.toFixed(2)} and ${c.h.toFixed(2)} h, weather ${a.wx} and ${c.wx}, legs ${a.legs} and ${c.legs}`);
  const dh = ((a.h - c.h) % 24 + 36) % 24 - 12;   // (the hours since the first morning go with the time of day, Film.sky: a page behind in the one is as far behind in the other; and midnight lies between two hours like any other minute)
  if (a.sd !== c.sd || a.n !== c.n || a.kind !== c.kind) fail(`${what}: not the same ride`); if (SLOW && Math.max(Math.abs(a.late), Math.abs(c.late)) > TOUR.lost * 1.5) fail(`${what}: lost, ${a.late.toFixed(0)} and ${c.late.toFixed(0)} s late`); if (d > gap) fail(`${what}: ${d.toFixed(0)} cells apart`); if (Math.abs(dh) > HOUR || Math.abs(a.T - c.T - dh) > .1) fail(`${what}: another hour (${dh.toFixed(2)} by the time of day, ${(a.T - c.T).toFixed(2)} since the first morning)`); if (a.wx !== c.wx) fail(`${what}: another weather`); return a;
};
console.log(`     the first page was in the ride after ${A.t1.toFixed(0)} s, the second opened then`); await sleep(5000); await same('just opened', 400); await sleep(+(process.env.SEC || 40) * 1000); await same('later', 300);
// ---- 5 ----
await B.evaluate(() => { window.SHIFT = 200000; }); await A.evaluate(() => { window.SHIFT = 200000; }); await sleep(4000); await Promise.all([A.up(), B.up()]); await sleep(3000); { const a = await same('after a sleep of three minutes', 400); if (Math.abs(a.late) > TOUR.lost) fail('not where the ride is now'); }
await B.evaluate(() => { window.SHIFT = 1200000; }); await A.evaluate(() => { window.SHIFT = 1200000; }); await sleep(4000); await Promise.all([A.up(), B.up()]); await sleep(3000); { const a = await same('in the next ride', 400); if (a.n <= N0 || a.n !== Tour.at(a.t).n) fail(`the next one is ride ${a.n}, by the clock ${Tour.at(a.t).n}`);   /* (by the clock: on a slow machine the minutes of the test itself reach into the ride after it) */ }
for (const p of [A, B]) if (p.errs.length) fail('page errors: ' + p.errs.slice(0, 2)); await b.close(); console.log(bad ? `tour: ${bad} failures` : 'tour: all ok'); process.exit(bad ? 1 : 0);
