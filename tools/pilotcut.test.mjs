// A driver steers past a wall beside its way (Pilot.wall, c.cut, 73_pilot.js) as a unit test in a Node vm, without a page or a world:
// node tools/pilotcut.test.mjs. Rule of docs/ARCHITECTURE.md "A driver keeps its body off a wall, not only its middle on the line".
// The driver (Pilot.drive) works the bicycle of the game (Kin.drive) along a way over flat ground with a few posts; a body that comes to
// stand in one has touched it, and stops there.
//  - the bend of a town where every taxi caught the lamp post on the outer side: past it, untouched, whatever the pace it comes with;
//    control: with the wheel held to the line alone it is caught there;
//  - a post at any place beside that bend: caught by no more of them than with the line alone, and by far fewer in all;
//  - a street with nothing beside it: the driver stays on its line, the aim of its wheel is not moved, and one look a time is all it takes.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const read = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8');
const ctx = vm.createContext({ console, performance });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v, now = () => 0, PLAN_INF = 1, DRIVE_STEP = 3;
const Town = { cars: [], place() {}, shoo() {}, heldBy() {} }, Occ = { beside: (c, v) => v }, Vcls = { get: c => c.vc }, Nav = { bodies: [] }, Walk = { w: { solid: () => false }, p: { x: 0, z: 0 } }, Ground = { cell: () => 70 };
const Drive = { wheels: () => 4 };
` + read('73_kin.js') + read('73_pilot.js') + '\n;globalThis.T = { Pilot, Kin, Walk, Drive };', ctx);
const { Pilot, Kin, Walk, Drive } = ctx.T;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
Object.assign(Pilot, { near: () => true, life: () => 1e9, cars: () => 1e9, edge: () => false });
// a way through points a cell or two apart
const line = P => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { L: S[S.length - 1], at(s) { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const a = P[i - 1], b = P[i], t = (s - S[i - 1]) / (S[i] - S[i - 1]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } }; };
const post = (x, z) => (X, Y, Z) => Y >= 70 && Math.abs(X + .5 - x) < 1.5 && Math.abs(Z + .5 - z) < 1.5;
let looks = 0; const reach = Pilot.reach; Pilot.reach = function (...a) { looks++; return reach.apply(this, a); };
// a ride along W from s0 on at the pace v: how far it gets, whether the body came to stand in a wall, how far the middle was off the line
const ride = (W, solid, v, s0 = 0, cut = true) => {
  Walk.w.solid = solid; const a = W.at(s0), c = { x: a[0], z: a[1], y: 70, yaw: a[2], v, len: 22, wid: 11.5, wa: 0, vc: { sa: .6, acc: 14, brk: 30, top: 135 }, it: { model: { kin: { wb: 12.75, af: 6.25, ar: -6.5, st: true } } } }, r = { hit: false, off: 0, cut: 0, t: 0 };
  c.ps = s0; Drive.phys = (c, thr, st, dt) => { c.v = Math.max(0, c.v + (thr > 0 ? thr * c.vc.acc : thr * c.vc.brk) * dt); const w = Kin.drive(c, st, dt), x = c.x, z = c.z, y = c.yaw; c.yaw += w * dt; c.x += Math.sin(c.yaw + c.kb) * c.v * dt; c.z += Math.cos(c.yaw + c.kb) * c.v * dt; if (Pilot.into(c, c.x, c.z, c.yaw, 70, 0)) { r.hit = true; c.x = x; c.z = z; c.yaw = y; c.v = 0; } };
  let s = s0; for (; r.t < 60 && s < W.L - 12 && !r.hit; r.t += 1 / 30) { if (!cut) c.cut = 0; if (process.env.TR && cut && !((r.t * 30 + .5 | 0) % 8)) console.log(r.t.toFixed(1), c.x.toFixed(1), c.z.toFixed(1), c.yaw.toFixed(2), c.v.toFixed(1), s.toFixed(0), c.cut, (c.wf || 0).toFixed(0), c.wa.toFixed(2)); const u = Pilot.drive(c, W, s, v, 1 / 30, {}); s = u; const q = W.at(s); r.off = Math.max(r.off, Math.abs((c.x - q[0]) * Math.cos(q[2]) - (c.z - q[1]) * Math.sin(q[2]))); if (c.cut) r.cut = c.cut; }
  r.s = s; r.through = s >= W.L - 12; return r;
};
// the bend at (2386, 830) of the world 20261139, its corner at the origin of these numbers (2370, 800); the lamp post stands at (20.5, 41.5)
const POST = (X, Y, Z) => Y >= 70 && X >= 19 && (Z === 40 && X < 21 || (Z === 41 || Z === 42) && X < 22), BEND = line([[-12.7,-18],[-11.7,-16.3],[-10.7,-14.6],[-9.7,-12.8],[-8.7,-11.1],[-7.8,-9.4],[-6.8,-7.6],[-5.8,-5.9],[-4.8,-4.1],[-3.8,-2.4],[-2.8,-0.7],[-1.8,1.1],[-0.9,2.9],[-0,4.6],[0.9,6.4],[1.8,8.2],[2.7,10],[3.6,11.8],[4.5,13.6],[5.4,15.4],[6.3,17.1],[7.2,18.9],[8.1,20.7],[9.1,22.5],[10.4,24],[11.7,25.5],[13.1,26.9],[14.7,28.1],[16.4,29.2],[18.2,30.1],[20,30.9],[21.8,31.8],[23.5,32.8],[25.2,33.8],[26.9,34.9],[28.6,36],[30.2,37.1],[31.9,38.3],[33.5,39.4],[35.2,40.5],[36.8,41.6],[38.5,42.8],[40.1,44],[41.6,45.2],[43,46.6],[44.3,48.2],[45.5,49.8],[46.6,51.5],[47.5,53.2],[48.3,55.1],[48.9,57],[49.4,58.9],[49.7,60.9],[49.9,62.9],[50,64.9],[49.9,66.9],[49.8,68.9],[49.8,70.9],[49.7,72.9],[49.6,74.9],[49.5,76.9],[49.4,78.9],[49.3,80.9],[49.2,82.9],[49.1,84.9],[49,86.9],[49,88.9],[49,90.9],[49,92.9],[49,94.9]]);
for (const v of [5, 8, 12]) for (const s0 of [0, 10, 20]) {
  const r = ride(BEND, POST, v, s0); ok(r.through, `the bend with the lamp post at ${v} cells/s from ${s0}: caught at ${r.s.toFixed(0)}`); ok(r.off < 5, `it leaves its line by ${r.off.toFixed(1)} cells`);
}
{ const r = ride(BEND, () => false, 12); ok(r.through && !r.cut, 'nothing beside the way: the aim of the wheel is moved'); looks = 0; const q = ride(BEND, () => false, 12); ok(looks <= q.t * 30 / 4 + 2, 'nothing beside the way: more than one look every fourth frame, ' + looks + ' in ' + (q.t * 30).toFixed(0)); }
{ const r = ride(BEND, POST, 12, 0, false); ok(r.hit, 'control: with the wheel held to the line alone the post is not caught'); }
// a post anywhere beside the bend, from just clear of a car on a straight line (7 cells) to 10 cells off
{ let line = 0, cut = 0, worse = 0, all = 0; const who = [];
  for (let s = 26; s < 110; s += 3) for (const o of [-10, -9, -8, 8, 9, 10]) { const a = BEND.at(s), p = post(a[0] + Math.cos(a[2]) * o, a[1] - Math.sin(a[2]) * o); all++;
    const A = !ride(BEND, p, 12, 0, false).through, B = !ride(BEND, p, 12).through; line += A; cut += B; if (B) who.push(s + '/' + o); if (B && !A) worse++; }
  console.log(`posts beside the bend: ${all}, caught with the line alone ${line}, steering past ${cut} (${who.join(' ')})`);
  ok(!worse, `${worse} posts are caught only when it steers past them`); ok(cut * 3 <= line, `${cut} of ${line} are still caught`); }
console.log(bad ? `FAIL (${bad} of ${n})` : `ok: pilotcut, ${n} checks`); process.exit(bad ? 1 : 0);
