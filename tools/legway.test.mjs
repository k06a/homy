// The way of a leg through a town is one a car can drive (Town.legOf, 74_town_spawn.js):   node tools/legway.test.mjs   (a Node vm, a second)
// A leg is laid from the lane points of a street plan: a corner at every crossing, and where the road comes in at the gate a step aside of
// a few cells. Smoothed over eleven cells such a corner has a radius of four to ten, a car turns in 18.6: each car went round at a walk and
// the road behind it stood (seed 4242 at -2825,4755). Held here, on streets of the plan and on walls beside them:
//   1. a corner, a step aside, two corners in a row, on asphalt with room for it: no bend tighter than a car turns; control: before there were;
//   2. a corner of a street of two lanes, to the right and to the left: wider than it was, and the body over the kerb no more than before;
//   3. a wall on the inner side: the body does not touch it, and where there is no room the way stays as it was;
//      and even: over chords of two cells the driver felt every other piece of the circle as a bend he has no lock for, and walked round all of it;
//      and as wide as this one turns: a pickup needs a circle half as wide again as a car;
//   4. the last `keep` points stay where they were (the way into a stall), the ends too, and the path is even: a point a cell.
//   5. a crossing whose streets are set off: the two bends are taken as one;
//   6. the work of it has a ceiling: places asked, not milliseconds.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = f => fs.readFileSync(new URL('../src/game/' + f + '.js', import.meta.url), 'utf8'), S = src('74_town_spawn'), U = src('37_urban');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j); };
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
` + src('73_kin') + `
const Urban = { obst: P => P.ob, ${cut(U, '  blocked(P, X, Z, n, hw) {', '  // the same for a straight piece')} };
const Walk = { w: { T: {} } }, Settle = { way: (P, v, x, z) => P.on(x, z) }, Navi = { drives: () => false };
const TOWN_VL = 100, Town = { ${cut(S, '  pathOf(', '  pathAt(')} ${cut(S, '  legOf(', '  rdS0(')} };
Kin.rmin = c => c.r || 18.6;
globalThis.K = { Town, Urban, Kin, KIN_TURN, Navi };`, ctx);
const { Town, Urban } = ctx.K, CAR = 18.6, car = { wid: 9.6, len: 23 }, bad = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad.push(m); };
// the plan: asphalt all over (on: where it is) but for the boxes given, [x0, z0, x1, z1]
const plan = (B = [], on = () => true) => { const P = { ox: -300, oz: -300, S: 900, ob: new Uint8Array(810000), on }; for (const [a, b, c, d] of B) for (let x = a; x <= c; x++) for (let z = b; z <= d; z++) P.ob[(z + 300) * 900 + x + 300] = 1; return P; };
const leg = (V, P, keep = 0) => Town.legOf(V.slice(), { P }, car, keep), raw = V => Town.pathOf(V.slice());
// the tightest bend of a path, its heading taken over six cells
const tight = W => { let m = 1e9; for (let i = 8; i < W.n - 8; i++) { const a = Math.atan2(W.x[i] - W.x[i - 6], W.z[i] - W.z[i - 6]), b = Math.atan2(W.x[i + 6] - W.x[i], W.z[i + 6] - W.z[i]), d = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); m = Math.min(m, 6 / Math.max(d, 1e-3)); } return m; };
const LANES = { 'a corner': [0, 0, 0, 120, 120, 120], 'a step aside at the gate': [0, 0, 0, 120, 5, 121, 5, 260], 'two corners': [0, 0, 0, 100, 70, 100, 70, 220], 'a slant': [0, 0, 0, 100, 60, 150, 60, 300] };
// what the driver feels for a bend with (Pilot.lock): the turn of the pieces of the way over three cells; tighter than his lock anywhere, he walks round
const feels = W => { let m = 1e9; const yaw = i => Math.atan2(W.x[i + 1] - W.x[i], W.z[i + 1] - W.z[i]); for (let i = 4; i < W.n - 10; i++) { const d = yaw(i + 3) - yaw(i); m = Math.min(m, 3 / Math.max(1e-4, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))))); } return m; }, LOCK = 19.8;
let sharp = 0; for (const [what, V] of Object.entries(LANES)) { const a = raw(V), b = leg(V, plan()); console.log(`     ${what}: radius ${tight(a).toFixed(1)} → ${tight(b).toFixed(1)}`);
  ok(tight(b) > CAR * .95, `${what}: a car can turn so`); if (tight(a) < CAR * .8) sharp++; let g = 0; for (let i = 1; i < b.n; i++) g = Math.max(g, Math.hypot(b.x[i] - b.x[i - 1], b.z[i] - b.z[i - 1])); ok(g < 1.6, `${what}: a point a cell (${g.toFixed(2)})`);
  ok(Math.hypot(b.x[0] - a.x[0], b.z[0] - a.z[0]) < .01 && Math.hypot(b.x[b.n - 1] - a.x[a.n - 1], b.z[b.n - 1] - a.z[a.n - 1]) < 1, `${what}: the ends stay`); }
ok(sharp >= 2, `control: ${sharp} of them a car could not`);
// two streets that cross, 24 cells wide each, lanes 6 from the middle: the street along z at x 0, the one along x at z 120
{ const on = (x, z) => Math.abs(x) <= 12 || Math.abs(z - 120) <= 12, over = (W, h) => { let n = 0; for (let i = 1; i < W.n; i++) { const dx = W.x[i] - W.x[i - 1], dz = W.z[i] - W.z[i - 1], l = Math.hypot(dx, dz) || 1; for (const e of [-h, h]) if (!on(W.x[i] - dz / l * e, W.z[i] + dx / l * e)) n++; } return n; };
  for (const [what, V] of [['to the right', [-6, 0, -6, 114, -200, 114]], ['to the left', [-6, 0, -6, 126, 200, 126]]]) { const P = plan([], on), a = raw(V), b = leg(V, P), h = car.wid / 2 - .5; console.log(`     two lanes, ${what}: radius ${tight(a).toFixed(1)} → ${tight(b).toFixed(1)}, over the kerb ${over(a, h)} → ${over(b, h)}`);
    ok(tight(b) > tight(a) * 1.5, `${what}: wider than it was`); ok(over(b, h) <= over(a, h) + 4, `${what}: not over the kerb`); ok(feels(b) > LOCK, `${what}: even, the driver feels no bend tighter than ${feels(b).toFixed(1)}`); } }
// each has the circle of its own wheels: a pickup, that turns in 26, on the same corner
{ const P = plan([], (x, z) => Math.abs(x) <= 20 || Math.abs(z - 120) <= 20), q = { ...car, r: 26 }, V = [-9, 0, -9, 111, -200, 111], b = Town.legOf(V.slice(), { P }, q, 0); ok(feels(b) > 27.75, `a pickup turns in 26 cells, its way in ${feels(b).toFixed(1)}`); ok(feels(leg(V, P)) < 25, 'control: the way of a car is tighter'); }
{ const V = LANES['a corner'], w = car.wid / 2 - .5; for (const d of [6, 8, 11]) { const P = plan([[d, 20, 90, 120 - d]]), a = raw(V), b = leg(V, P); ok(Urban.blocked(P, b.x, b.z, b.n, w) <= Urban.blocked(P, a.x, a.z, a.n, w), `a house ${d} cells inside the corner: ${Urban.blocked(P, b.x, b.z, b.n, w)} points of the way touch it (radius ${tight(b).toFixed(1)})`); } }
{ const V = LANES['a corner'].concat([160, 120, 160, 100]), a = raw(V), b = leg(V, plan(), 40); let far = 0; for (let i = 1; i <= 35; i++) far = Math.max(far, Math.min(...Array.from({ length: 45 }, (_, j) => Math.hypot(b.x[b.n - i] - a.x[a.n - 1 - j], b.z[b.n - i] - a.z[a.n - 1 - j])))); ok(far < .6, `the way into a stall stays (${far.toFixed(2)} cells off)`); }
// a street set off sideways at a crossing (seed 4242 at -2378,1090): the lane goes to the right and at once to the left, over a crossing as wide as a square. Each
// bend was a job of its own, the swing for the first left no room for the second, and every car went over the empty crossing at 4 cells a second, twelve
// seconds each, with the queues of two streets behind it. The two are one manoeuvre (Kin.bow)
{ const u = 60, on = (x, z) => z <= 12 && x >= -48 + (z + u) * .433 && x <= -18 + (z + u) * .44 || z >= -12 - (x - 9) / 2.33 && z <= 12 - (x - 29) / 2.33 && x > -42 || z >= 8 && (x >= -60 + (u - z) * .41 && x <= -29 + (u - z) * .46 || x >= 3 - (u - z) * .42 && x <= 34 - (u - z) * .42) || Math.abs(z) > u;
  const up = [-49.4, 83.5, -45.3, 75.4, -41.3, 67.4, -37.3, 59.4, -33.3, 51.4, -30.9, 46, -29.4, 42.8, -28.2, 39.9, -27.1, 37.2, -26.2, 34.7, -25.4, 32.5, -25.1, 31.3, -24.1, 29.2, -22.7, 27.3, -20.7, 25.6, -18.1, 23.9, -15.1, 22.4, -4.5, 17.9, -2.4, 17, 0.4, 15.4, 2.3, 13.4, 3.2, 11.1, 3.2, 8.3, 2.3, 5.2, -6.2, -14.7, -15.7, -36.7, -25.8, -60.3, -37.1, -86.7, -60, -140];
  const down = [-73, -134, -50, -81.2, -38.7, -54.8, -28.6, -31.2, -19.1, -9.2, -16.3, -2.6, -15.4, 0.5, -15.4, 3.2, -16.3, 5.5, -18.2, 7.5, -21.1, 9, -27.2, 11.5, -30.3, 13, -33, 14.9, -35.1, 17.2, -36.8, 19.8, -38.1, 22.8, -38.6, 24.5, -39.7, 27.7, -40.8, 30.9, -42.1, 34.1, -43.4, 37.3, -44.9, 40.6, -46.8, 44.9, -50.5, 52.8, -80, 119], P = plan([], on), bow = ctx.K.Kin.bow;
  ctx.K.setoff = { V: up, P };
  const over = (W, h) => { let n = 0; for (let i = 1; i < W.n; i++) { const dx = W.x[i] - W.x[i - 1], dz = W.z[i] - W.z[i - 1], l = Math.hypot(dx, dz) || 1; for (const e of [-h, h]) if (!on(W.x[i] - dz / l * e, W.z[i] + dx / l * e)) n++; } return n; };
  // the lane of the other direction is not taken: the two ways come no nearer to one another than they did
  { const near = k => { ctx.K.Kin.bow = k ? bow : () => null; let m = 1e9; for (const r of [9.6, 19, 24]) for (const q of [9.6, 19, 24]) { const [A, B] = [[up, r], [down, q]].map(([V, r]) => Town.legOf(V.slice(), { P, raw: 3, r0: null }, { len: 23, wid: 11, r }, 0));
      for (let i = 0; i < A.n; i++) if (Math.abs(A.z[i]) < 45) for (let j = 0; j < B.n; j++) m = Math.min(m, Math.hypot(A.x[i] - B.x[j], A.z[i] - B.z[j])); } return m; }, a = near(0), b = near(1); ok(b > a - .5, `a crossing set off: the two directions ${a.toFixed(1)} → ${b.toFixed(1)} cells apart`); }
  for (const [what, V] of [['right and left', up], ['left and right', down]]) { let was = 0; for (const [r, wid] of [[9.6, 9], [12.7, 9], [19, 11], [24, 12]]) { const c = { len: 23, wid, r }, go = () => Town.legOf(V.slice(), { P, raw: 3, r0: null }, c, 0); ctx.K.Kin.bow = () => null; const o = go(); ctx.K.Kin.bow = bow; const b = go(), a = raw(V), h = wid / 2 - .5;
      let far = 0; for (let i = 0; i < b.n; i += 3) { let m = 1e9; for (let k = 0; k < a.n; k++) m = Math.min(m, Math.hypot(a.x[k] - b.x[i], a.z[k] - b.z[i])); far = Math.max(far, m); } const walks = W => ctx.K.Kin.tight(W, r * 1.05); if (walks(o)) was++;
      ok(!walks(b) && far < 9 && over(b, h) <= over(a, h) + 4, `a crossing set off, ${what}, a circle of ${r}: walked for ${walks(o)} → ${walks(b)} cells, ${far.toFixed(1)} cells off its lane, over the kerb ${over(a, h)} → ${over(b, h)}`); }
    if (V === up) ok(was, `control: without it ${was} of four went round it at a walk`); } }
// the work: how many times a leg of three corners asks what stands at a place (with ease first, that spreads no square corner, 4000 times)
{ const on = (x, z) => [0, 150, 300].some(a => Math.abs(x - a) <= 12) || [120, 270].some(a => Math.abs(z - a) <= 12), P = plan([], on), V = [-6, 0, -6, 114, 144, 114, 144, 264, 294, 264], f = Urban.across; let n = 0; Urban.across = function (...a) { n++; return f.apply(this, a); };
  for (const r of [18.6, 26]) { n = 0; const b = Town.legOf(V.slice(), { P }, { ...car, r }, 0); ok(n < 500, `a leg of three corners, for a circle of ${r}: ${n} places asked`); ok(tight(b) > CAR * .95, `and every corner of it can be driven (${tight(b).toFixed(1)})`); } Urban.across = f; }
// two bends too near for a swing each: the leg is laid once more with a bow, and what the first lay found is not looked for again
{ const P = ctx.K.setoff, f = ctx.K.Kin.swing, seen = new Set(); let twice = 0, n = 0; ctx.K.Kin.swing = function (at, dir, a, b, a0, L, R, ...z) { const k = [a, b, a0, L, R] + ''; n++; if (seen.has(k)) twice++; seen.add(k); return f.call(this, at, dir, a, b, a0, L, R, ...z); };
  Town.legOf(P.V.slice(), { P: P.P, raw: 3, r0: null }, { len: 23, wid: 12, r: 24 }, 0); ctx.K.Kin.swing = f; ok(n > 1 && !twice, `two lays of a leg: ${n} swings looked for, ${twice} of them a second time`); }
// a way that may not be is not laid twice, and a second lay that may not be does not take the place of the first
{ const { P, V } = ctx.K.setoff, q = { len: 23, wid: 12, r: 24 }, f = Town.pathOf, go = fit => { let n = 0; Town.pathOf = function (...a) { n++; return f.apply(this, a); }; const W = Town.legOf(V.slice(), { P, raw: 3, r0: null }, q, 0, fit); Town.pathOf = f; return [W, n]; };
  let k = 0; const no = go(() => false), all = go(), one = go(() => !k++), [A] = [go(() => true)]; ok(no[0] === null && no[1] === 1, `a way that may not be: laid ${no[1]} time, ${all[1]} times one that may`);
  ok(one[0] && ctx.K.Kin.tight(one[0], 25.2) > ctx.K.Kin.tight(all[0], 25.2) && A[0].n === all[0].n, 'the second lay may not be: the first one stays'); }
// what the net of roads says of a place (it asks the land there, 50 us a time) is asked once for a town, not once for every car
{ const on = (x, z) => [0, 150, 300].some(a => Math.abs(x - a) <= 12) || [120, 270].some(a => Math.abs(z - a) <= 12), P = plan([], on), V = [-6, 0, -6, 114, 144, 114, 144, 264, 294, 264], N = ctx.K.Navi, f = N.drives, n = [0, 0]; let i = 0; N.drives = () => { n[i]++; return false; };
  const W = [0, 1].map(k => { i = k; return Town.legOf(V.slice(), { P }, { ...car, r: 26 }, 0); }); N.drives = f;
  ok(n[0] > 0 && !n[1], `the net of roads asked at ${n[0]} places for the first car at these corners, at ${n[1]} for the next one`); ok(W[0].n === W[1].n && W[0].x.every((x, i) => x === W[1].x[i]), 'and both go the same way'); }
console.log(bad.length ? bad.length + ' FAILED' : 'ok'); process.exit(bad.length ? 1 : 0);
