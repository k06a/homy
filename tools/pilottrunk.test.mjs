// A driver sees a thing one block thick, and passes it when its body has the room (Pilot.into, Pilot.past, 73_pilot.js; Town.ahead,
// 74_town_ahead.js), as a unit test in a Node vm, without a page or a world: node tools/pilottrunk.test.mjs.
// Rule of docs/ARCHITECTURE.md "A driver keeps its body off a wall, not only its middle on the line".
//  - the roll ahead (Pilot.reach) meets a trunk of one block wherever it stands before the body: none slips between two steps of the roll;
//  - a way that runs half a block too near a trunk at the edge of a square: the car goes past it without a touch and without a halt, with the
//    look along the way (Town.ahead) on; control: the wheel held to the line alone touches it;
//  - a trunk at any place beside that way: none stops the driver that the line alone passes, and by far fewer in all;
//  - a wall right across the way is a wall still: the look along the way stops the car before it;
//  - a wall beside a straight way that leaves room, and nothing at all: the look costs no roll.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const read = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8');
const ctx = vm.createContext({ console, performance });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v, now = () => 0, PLAN_INF = 1, DRIVE_STEP = 3, CRASH_S = [], ckey = () => 0;
const Town = { cars: [], place() {}, shoo() {}, heldBy() {} }, Occ = { beside: (c, v) => v }, Vcls = { get: c => c.vc }, Nav = { bodies: [] }, Walk = { w: { solid: () => false, get: () => 1, pm: [0, 0], cols: { has: () => true } }, p: null }, Ground = { cell: () => 70, road: () => 70 };
const Drive = { wheels: () => 4 }, Navi = { at: (l, s) => { const q = l.at(Math.min(l.L, Math.max(0, s))); return { x: q[0], z: q[1], yaw: q[2] }; } };
` + read('73_kin.js') + read('73_pilot.js') + read('74_town_ahead.js') + '\n;globalThis.T = { Pilot, Kin, Walk, Drive, Town };', ctx);
const { Pilot, Kin, Walk, Drive, Town } = ctx.T;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
Object.assign(Pilot, { near: () => true, life: () => 1e9, cars: () => 1e9, edge: () => false, navi: l => l });
const line = P => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { L: S[S.length - 1], at(s) { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const a = P[i - 1], b = P[i], t = (s - S[i - 1]) / (S[i] - S[i - 1]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } }; };
const cells = (...C) => (X, Y, Z) => Y >= 70 && C.some(c => c[0] === X && c[1] === Z);
let rolls = 0; const reach = Pilot.reach; Pilot.reach = function (...a) { rolls++; return reach.apply(this, a); };
const car = (x, z, yaw, v) => ({ x, z, y: 70, yaw, v, len: 22, wid: 11.5, wa: 0, phy: {}, vc: { sa: .6, acc: 14, brk: 30, top: 135 }, it: { model: { kin: { wb: 12.75, af: 6.25, ar: -6.5, st: true } } } });
// along W at up to the pace v, no faster than the look along the way allows: whether the body touched something, for how long it stood, how far it got
const ride = (W, solid, v, cut = true) => {
  Walk.w.solid = solid; const a = W.at(0), c = car(a[0], a[1], a[2], v), r = { hit: false, stood: 0, t: 0, s: 0 }; rolls = 0;
  Drive.phys = (c, thr, st, dt) => { c.v = Math.max(0, c.v + (thr > 0 ? thr * c.vc.acc : thr * c.vc.brk) * dt); const w = Kin.drive(c, st, dt), x = c.x, z = c.z, y = c.yaw; c.yaw += w * dt; c.x += Math.sin(c.yaw + c.kb) * c.v * dt; c.z += Math.cos(c.yaw + c.kb) * c.v * dt;
    if (Pilot.into(c, c.x, c.z, c.yaw, 70, 0)) { r.hit = true; c.x = x; c.z = z; c.yaw = y; c.v = 0; } };
  let s = 0; for (; r.t < 40 && s < W.L - 12 && !r.hit; r.t += 1 / 30) { if (!cut) c.cut = 0; const tv = Math.min(v, cut ? Town.ahead(c, W, s, { brk: 21, gap: 5 }) : 1e9); s = Pilot.drive(c, W, s, tv, 1 / 30, {}) ?? s; if (c.v < 1) r.stood += 1 / 30; }
  r.s = s; r.through = s >= W.L - 12; return r;
};
// ---- a trunk anywhere before the body ----
{ const W = line([[0, 0], [0, 200]]); let miss = 0, all = 0; const who = [];
  for (let f = 0; f < 2; f += .25) for (let X = -6; X <= 5; X++) for (const Z of [30, 31]) { if (X + .5 < -5.5 || X + .5 > 5.5) continue; all++; Walk.w.solid = cells([X, Z]); const c = car(0, 10 + f, 0, 12); c.cut = 0; if (Pilot.reach(c, W, 10 + f, 1, null, 12, 60, 0) > 1e8) { miss++; who.push(f + '/' + X + ',' + Z); } }
  for (let y = .1; y < 1.5; y += .14) for (let f = 0; f < 2; f += .5) for (let o = -5; o <= 5; o += 1.25) { all++; const sy = Math.sin(y), cy = Math.cos(y), V = line([[0, 0], [sy * 200, cy * 200]]), X = Math.floor(sy * 40 + cy * o), Z = Math.floor(cy * 40 - sy * o); Walk.w.solid = cells([X, Z]); const c = car(sy * (10 + f), cy * (10 + f), y, 12); if (Pilot.reach(c, V, 10 + f, 1, null, 12, 60, 0) > 1e8) { miss++; who.push(y.toFixed(2) + ':' + f + '/' + o); } }
  ok(!miss, `${miss} of ${all} trunks before the car slip between the steps of the roll (${who.slice(0, 6).join(' ')})`); }
// ---- the square: the way of the world 4242 at (15334, -18462), a trunk at (15346, -18457); its corner at (15300, -18460) ----
const SQUARE = line([[3.2,-72.6],[3.7,-68.6],[4.2,-64.6],[4.7,-60.7],[5.1,-56.7],[5.6,-52.7],[6.1,-48.8],[6.6,-44.8],[7.1,-40.8],[7.6,-36.8],[8.1,-32.9],[8.6,-28.9],[9.6,-25.1],[11.3,-21.4],[12.7,-17.7],[14.6,-14.2],[17.2,-11.1],[20.2,-8.5],[23.5,-6.2],[27.1,-4.5],[31,-3.6],[35,-3.3],[39,-3.1],[43,-2.8],[46.9,-2.2],
  [50.7,-0.9],[54.1,1.1],[57.2,3.6],[59.7,6.8],[61.5,10.3],[62.6,14.1],[63.2,18.1],[63.6,22.1],[64.1,26],[64.6,30],[65.1,34],[65.6,38],[66,41.9],[66.4,45.9],[66.7,49.9],[67.1,53.9],[67.4,57.9],[67.8,61.8]]), TRUNK = cells([46, 3]);
for (const v of [5, 8, 10, 12, 14]) { const r = ride(SQUARE, TRUNK, v), q = ride(SQUARE, () => false, v); ok(r.through && !r.hit, `the trunk at the square at ${v} cells/s: ${r.hit ? 'touched' : 'held'} at ${r.s.toFixed(0)}`); ok(r.stood < .5 && r.t < q.t * 1.25, `the trunk at the square at ${v} cells/s: ${r.t.toFixed(1)} s with it, ${q.t.toFixed(1)} s without, stood ${r.stood.toFixed(1)} s`); }
ok(ride(SQUARE, TRUNK, 12, false).hit, 'control: with the wheel held to the line alone the trunk is not touched');
// a trunk at any place beside that way, from half a block nearer than half a car to 9 cells off: caught by none that the line alone passes
{ let all = 0, alone = 0, past = 0, held = 0, worse = 0; const who = [];
  for (let s = 40; s < 125; s += 4) for (const o of [-9, -7, -5.75, 5.75, 7, 9]) { const a = SQUARE.at(s), T = cells([Math.floor(a[0] + Math.cos(a[2]) * o), Math.floor(a[1] - Math.sin(a[2]) * o)]); all++;
    const A = !ride(SQUARE, T, 12, false).through, r = ride(SQUARE, T, 12), B = r.hit; alone += A; past += B; held += !r.through && !B; if (!r.through) { who.push(s + '/' + o + (B ? '' : ' held')); worse += !A; } }
  console.log(`trunks beside the square: ${all}, caught with the line alone ${alone}, steering past ${past}, held before ${held} (${who.join(', ')})`);
  ok(!worse, `${worse} trunks stop only a driver who steers past them`); ok((past + held) * 3 <= alone, `${past + held} of ${alone} still stop it`); }
// ---- a wall across, a wall beside, nothing ----
{ const W = line([[0, 0], [0, 200]]), across = (X, Y, Z) => Y >= 70 && Z === 90, beside = (X, Y, Z) => Y >= 70 && X >= 8, a = ride(W, across, 12), b = ride(W, beside, 12), f = Math.ceil(b.t * 30 / 4) + 1;
  ok(!a.hit && !a.through && a.s > 60 && a.s < 80, `a wall across the way: ${a.hit ? 'touched' : 'stopped'} at ${a.s.toFixed(0)} of 90`);
  ok(b.through && !b.stood && rolls <= f, `a wall beside the way with room: ${rolls} rolls in ${f} looks`); }
console.log(bad ? `FAIL (${bad} of ${n})` : `ok: pilottrunk, ${n} checks`); process.exit(bad ? 1 : 0);
