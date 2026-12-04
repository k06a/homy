// The people of a settlement come in steps, not in one long frame (docs/ARCHITECTURE.md "A first build comes in steps"):
// node tools/warm.test.mjs
// The frame that first saw a town made its census (Folk.pop), the car net and the cars (Folk.carPop), the net of the walkers
// (Folk.nav) and the days of everybody who drives with the stalls of the day (Folk.pool) at once: a third of a second here, 881 ms in
// a report from a phone (build 566). Now these are steps (Folk.popG, Folk.poolG) and a frame makes a few ms of them (Folk.warm).
// No browser: Folk.update itself runs here, frame after frame, on hand-made towns (tools/city.mjs); nobody gets a body (the test
// has no models), everything before that is the game's.
//  1. No call of Folk.update on a town it has not seen is long: the longest costs less than STEP ms of the reference machine
//     (tools/cost.mjs: the processor time of the thread, which a kernel counts in ticks of 4 ms, by the gauge; the least of RUNS
//     fresh towns), the first searches of ways included (Folk.route: up to 100 ms each in a city, two a frame before).
//     Before: 48 to 151 in the towns of this sample, which have 14 to 22 drivers; a town of a world has ten times as many.
//  2. The people are there within FRAMES frames, and then every frame asks residents for their place (the build does not starve).
//  3. Built in steps = built at once: the same people with the same homes, jobs, friends, hobbies, cars and stalls, and the same day
//     for everybody (visits, hours, driven legs, stalls, who rides along).
//  4. The same when somebody asks in the middle of the steps (a card of a resident, a system that needs the census now, a car that
//     comes into town and needs the car net: Urban.net while Urban.netG is under way): the rest
//     is made at once, and it is the same census and the same day.
//  5. The stalls of tomorrow are made ahead in the evening and handed over at midnight: the day is the one made at once, and the
//     first frame of the new day makes no driver's day anew.
// V=1 prints the steps of every town with what they cost.
import assert from 'node:assert';
import { COST_REF, cpu, gauge } from './cost.mjs';
const GW = String((await import('./genv.mjs')).GW); process.env.GW = process.env.GW || GW;
const city = await import('./city.mjs');
const STEP = +(process.env.STEP || 40), FRAMES = +(process.env.FRAMES || 600), RUNS = +(process.env.RUNS || 3), V = +(process.env.V || 0), D = 3, AFTER = 150;   // (AFTER: frames watched once the people are whole: their first ways are searched then)
const Life = { T: D * 24 + 8.2, h: 8.2, person: () => null };
const MORE = () => ({ Walk: { p: { x: 0, z: 0 } }, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {}, body() {} }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true, loaded: () => false, it: () => null }, FarmFolk: { busy: () => null }, _turn: (a, b) => b, lifeOn: () => true });
const X = city.load(['71_sim', '73_navi', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_mind'], { Roads: { into: () => [], ok: () => false }, RD_CLS: [], ...MORE() }, 'X.Folk = Folk; X.Sim = Sim;'); X.Settle.tree = () => {};
const F = X.Folk; F.body = () => null; F.carBody = () => null;   // (no models here: nobody gets a body, no car a body)
const TOWNS = []; for (const style of Object.keys(X.ST_STYLES)) for (const kind of [0, 1, 2]) if (X.ST_STYLES[style].kinds[kind]) X.ST_LAYOUTS[kind].forEach((layout, i) => TOWNS.push({ style, kind, layout, seed: 5 + i * 7 + style.length, link: (i + kind) % 3 === 0 }));
const pick = (kind, n) => TOWNS.filter(t => t.kind === kind).filter((t, i, L) => i % Math.ceil(L.length / n) === 0).slice(0, n);
const name = o => `${o.style} ${['village', 'town', 'city'][o.kind]} ${o.layout}`;
const mk = o => { const L = city.fakeLand(X, o.link || null), s = city.town(X, L, o), P = X.Settle.plan(L, s); X.Settle.at = () => s; F.reset(); return { L, s, P, pl: { x: s.x, y: s.y, z: s.z } }; };
const fails = [], fail = s => { fails.push(s); console.log('FAIL ' + s); };

// what a census and a day are, as text: two builds are the same when their texts are
const pl = p => p ? Math.round(p.x * 4) + ':' + Math.round(p.z * 4) : '-', st = q => q ? (q.id != null ? 'q' + q.id : pl(q)) : '-', r4 = v => v == null ? '-' : Math.round(v * 1e4);
const census = P => P.folk.map(a => [a.i, a.name, a.age, a.role, a.hh.i, pl(a.hh.home), a.job.k, a.job.t, a.job.sh ? P.shops.indexOf(a.job.sh) : -1, r4(a.job.s), r4(a.job.e), a.job.n, a.job.q, a.job.off, a.job.gs, a.job.rk, st(a.job.st), a.fr.map(f => f.i).join('+'), a.hob.join('+'),
  a.car ? a.car.kind + '@' + st(a.car.st) + '#' + a.car.seed : '', a.hh.cars ? a.hh.cars.length : 0].join(',')).join('\n') + '\nown ' + (P.own ? P.own.map(a => a.i).join(' ') : 'none') + '\nrest ' + P.shops.map(sh => (sh.rest | 0) + '/' + (sh.crew ? sh.crew.map(c => c.length).join('+') : '')).join(' ');
const dayOf = (P, ag, d) => F.day(P, ag, d).V.map(v => [pl(v.p), r4(v.s), r4(v.dep), r4(v.t), v.job ? 'j' : '', v.car ? 'c' + st(v.car.a) + '>' + st(v.car.b) + (v.car.pool ? 'p' : '') : '', v.ride ? 'r' + v.ride.ag.i + '.' + v.ride.k + '.' + v.ride.seat : ''].join(',')).join(' | ');
const days = (P, d) => P.folk.map(a => a.i + ': ' + dayOf(P, a, d)).join('\n');
const same = (what, o, a, b) => { if (a === b) return true; const A = a.split('\n'), B = b.split('\n'), i = A.findIndex((l, k) => l !== B[k]); fail(`${name(o)}: ${what}: line ${i} of ${A.length} differs\n   at once: ${String(A[i]).slice(0, 300)}\n   in steps: ${String(B[i]).slice(0, 300)}`); return false; };
const steps = (T, d, each, ahead) => { let n = 0; while (!F.warm(T.P, T.s, d, 0, ahead)) { n++; if (each) each(n); if (n > 1e5) throw new Error('the steps never end'); } return n; };

// 1, 2. frame after frame
const frames = o => {
  const T = mk(o), calls = [], g0 = gauge(48); let asked = 0, done = -1; const st0 = F.state; F.state = function (...a) { asked++; return st0.apply(this, a); };
  const whole = P => !!(P.folk && P.nav && (!P.own || !P.own.length || P.pm && P.pm.get(D)));
  for (let f = 0; f < FRAMES; f++) { const t0 = cpu(); F.update(1 / 30, T.pl, T.L, true); const ms = cpu() - t0, W = T.P.wm; calls.push([ms, W && W.g ? W.at : 'people']); if (done < 0 && whole(T.P)) done = f; if (done >= 0 && f > done + AFTER) break; }
  F.state = st0; const g = (g0 + gauge(48)) / 2, ref = ms => ms / g * COST_REF, top = calls.slice().sort((a, b) => b[0] - a[0])[0];
  return { o, T, done, asked, n: calls.length, top: [ref(top[0]), top[1]], sum: ref(calls.slice(0, done + 1).reduce((a, c) => a + c[0], 0)), calls: calls.map(c => [ref(c[0]), c[1]]) };
};
const first = [];
for (const o of [...pick(2, 3), ...pick(1, 2), ...pick(0, 1)]) {
  let best = null; for (let k = 0; k < RUNS; k++) { const r = frames(o); if (!best || r.top[0] < best.top[0]) best = r; if (best.top[0] < STEP * .6) break; }
  const P = best.T.P; first.push(best);
  console.log(`${name(o).padEnd(34)} ${String(P.folk ? P.folk.length : 0).padStart(5)} people ${String(P.own ? P.own.length : 0).padStart(4)} drivers: whole after ${String(best.done + 1).padStart(3)} frames (${best.sum.toFixed(0)} ms of work), the longest frame ${best.top[0].toFixed(1)} ms (${best.top[1]})`);
  if (V) { const by = {}; for (const c of best.calls.slice(0, best.done + 1)) { const b = by[c[1]] || (by[c[1]] = [0, 0, 0]); b[0]++; b[1] += c[0]; b[2] = Math.max(b[2], c[0]); } console.log('   ' + Object.entries(by).map(([k, b]) => `${k} ${b[0]}× ${b[1].toFixed(0)} ms (≤ ${b[2].toFixed(1)})`).join(', ')); }
  if (best.done < 0) fail(`${name(o)}: the people are not whole after ${FRAMES} frames`);
  else if (!best.asked && P.folk.length) fail(`${name(o)}: no resident was asked for a place once the people were whole`);
  if (best.top[0] > STEP) fail(`${name(o)}: a call of Folk.update took ${best.top[0].toFixed(0)} ms of the reference machine (${best.top[1]}; at most ${STEP}): the first build of the people in a frame`);
}

// 3, 4, 5. the same people and the same days whichever way they are made
let cmp = 0, handed = 0;
for (const o of [...pick(2, 2), ...pick(1, 1), ...pick(0, 1)]) {
  const A = mk(o); F.pop(A.P, A.s); const c0 = census(A.P), d0 = days(A.P, D), d1 = days(A.P, D + 1);
  // in steps, a step a call
  const B = mk(o), nb = steps(B, D); same('the census made in steps', o, c0, census(B.P)); same('the days made in steps', o, d0, days(B.P, D));
  // somebody asks in the middle: the census at a third of its steps, a driver's day (the one in the middle of the list) at two thirds of all
  const asker = () => { const M = {}, f = (k, on, g) => { if (M[k] === 0) return; if (!on) { if (M[k]) M[k] = 0; return; } M[k] = (M[k] || 0) + 1; if (M[k] === 3) { g(); M[k] = 0; f.mid++; } }; f.mid = 0; return f; };   // (at the third step of each part)
  const C = mk(o), once = asker(), stalls = (P, on) => on('stalls', P.own && P.own.length && P.nav && !(P.pm && P.pm.get(D)), () => { F.day(P, P.own[P.own.length >> 1], D); F.day(P, P.own[0], D + 5); });
  steps(C, D, () => { const P = C.P; once('census', !P.folk, () => F.pop(P, C.s)); once('ways', P.folk && !P.nav, () => F.nav(P)); stalls(P, once); });
  // (a town makes its ways within the census, before the cars, Folk.popG: there the ways are asked for in the middle of their build,
  // and the census in the middle of giving out the cars, a walk a step)
  const town = !!C.P.own, C2 = town ? mk(o) : null, once2 = asker(); let mid = once.mid;
  if (town) { steps(C2, D, () => { const P = C2.P; once2('ways', P.ng && !P.nav, () => F.nav(P)); once2('cars', !P.folk && P.nav, () => F.pop(P, C2.s)); }); mid += once2.mid;
    same('the census with the ways asked for in the middle', o, c0, census(C2.P)); same('the days with the ways asked for in the middle', o, d0, days(C2.P, D)); }
  if (mid < (town ? C.P.own.length > 3 ? 4 : 2 : 2)) fail(`${name(o)}: the test asked in the middle of ${mid} parts only`);
  same('the census with somebody asking in the middle', o, c0, census(C.P)); same('the days with somebody asking in the middle', o, d0, days(C.P, D));
  // the car net is made within a frame or two here: its build is walked step by step and the net asked for after its first step
  if (C.P.own) { const Q = mk(o), g = F.warmG(Q.P, Q.s, D); let asked = 0; for (let r; !(r = g.next()).done;) if (Q.P.netg && !asked) { asked = 1; X.Urban.net(Q.P); if (!Q.P.net || Q.P.netg) fail(`${name(o)}: the car net asked for in the middle of its build is not whole`); }
    if (!asked) fail(`${name(o)}: the build of the car net has no step to ask in`); same('the census with the car net asked for in the middle', o, c0, census(Q.P)); same('the days with the car net asked for in the middle', o, d0, days(Q.P, D)); }
  // tomorrow made ahead while today goes on (every driver is asked for today in every frame, as the cars are), then midnight
  const E = mk(o); steps(E, D); days(E.P, D); const own = E.P.own || []; let ne = 0;
  if (own.length) { ne = steps(E, D + 1, () => { for (const ag of own) F.day(E.P, ag, D); }, 1); for (const ag of own) F.day(E.P, ag, D); }
  const cd0 = F.carDay; let made = 0; F.carDay = function (...a) { made++; return cd0.apply(this, a); };
  for (const ag of own) F.day(E.P, ag, D + 1); F.carDay = cd0;
  if (made) fail(`${name(o)}: the first frame of the new day made the days of ${made} of ${own.length} drivers anew (they were made ahead in ${ne} steps)`);
  same('tomorrow made ahead', o, d1, days(E.P, D + 1)); cmp++; handed += own.length;
  if (V) console.log(`   ${name(o)}: ${nb} steps, ${mid} asked in the middle, tomorrow ahead in ${ne} steps for ${own.length} drivers`);
}
if (!handed) fail('no driver in the sample: the stalls of a day were never made');
if (fails.length) { console.log(`\nwarm.test: ${fails.length} failed`); process.exit(1); }
console.log(`warm ok: ${first.length} settlements frame after frame, the longest frame ${Math.max(...first.map(r => r.top[0])).toFixed(1)} ms (at most ${STEP}), whole after ${Math.max(...first.map(r => r.done + 1))} frames at most; ${cmp} settlements made at once, in steps, with somebody asking in the middle and with tomorrow made ahead: the same people and days (${handed} drivers handed over at midnight)`);
