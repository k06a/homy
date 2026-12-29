// How fast a driver takes a bend a little tighter than his wheels turn (Pilot.lock, KIN_LAG, 73_pilot.js), in a Node vm:
//   node tools/bendpace.test.mjs   Rule of docs/ARCHITECTURE.md "The streets of a town are ways too".
// The driver (Pilot.drive) works the bicycle of the game (Kin.drive) along a way over flat ground.
//  1. a bend of 20 cells for wheels that turn in 21, as a crossing of a town has them: not at a walk, and it stays by its line as it did at a walk;
//     control: with no lag allowed it takes far longer;
//  2. over all radii and all turns: no car runs wider for the pace than KIN_LAG allows, a cell and a half more than at a walk;
//  3. a bend far too tight is walked round as before.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const read = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8');
let bad = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// the driver with the lag allowed that the game has, or another one
const world = lag => {
const ctx = vm.createContext({ console, performance });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v, now = () => 0, PLAN_INF = 1, DRIVE_STEP = 3;
const Town = { cars: [], place() {}, shoo() {}, heldBy() {} }, Occ = { beside: (c, v) => v }, Vcls = { get: c => c.vc }, Nav = { bodies: [] }, Walk = { w: { solid: () => false }, p: { x: 0, z: 0 } }, Ground = { cell: () => 70 };
const Drive = { wheels: () => 4 };
` + read('73_kin.js').replace(/KIN_LAG = [\d.]+/, m => lag == null ? m : 'KIN_LAG = ' + lag) + read('73_pilot.js') + '\n;globalThis.T = { Pilot, Kin, Walk, Drive };', ctx);
const { Pilot, Kin, Walk, Drive } = ctx.T;
Object.assign(Pilot, { near: () => true, life: () => 1e9, cars: () => 1e9, edge: () => false });
// a way through points a cell or two apart
const line = P => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { L: S[S.length - 1], at(s) { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const a = P[i - 1], b = P[i], t = (s - S[i - 1]) / (S[i] - S[i - 1]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } }; };
// a ride along W from s0 on at the pace v: how far it gets, whether the body came to stand in a wall, how far the middle was off the line
const ride = (W, solid, v, s0 = 0, cut = true) => {
  Walk.w.solid = solid; const a = W.at(s0), c = { x: a[0], z: a[1], y: 70, yaw: a[2], v, len: 22, wid: 11.5, wa: 0, vc: { sa: .6, acc: 14, brk: 30, top: 135 }, it: { model: { kin: { wb: 12.75, af: 6.25, ar: -6.5, st: true } } } }, r = { hit: false, off: 0, cut: 0, t: 0 };
  c.ps = s0; Drive.phys = (c, thr, st, dt) => { c.v = Math.max(0, c.v + (thr > 0 ? thr * c.vc.acc : thr * c.vc.brk) * dt); const w = Kin.drive(c, st, dt), x = c.x, z = c.z, y = c.yaw; c.yaw += w * dt; c.x += Math.sin(c.yaw + c.kb) * c.v * dt; c.z += Math.cos(c.yaw + c.kb) * c.v * dt; if (Pilot.into(c, c.x, c.z, c.yaw, 70, 0)) { r.hit = true; c.x = x; c.z = z; c.yaw = y; c.v = 0; } };
  let s = s0; for (; r.t < 60 && s < W.L - 12 && !r.hit; r.t += 1 / 30) { if (!cut) c.cut = 0; if (process.env.TR && cut && !((r.t * 30 + .5 | 0) % 8)) console.log(r.t.toFixed(1), c.x.toFixed(1), c.z.toFixed(1), c.yaw.toFixed(2), c.v.toFixed(1), s.toFixed(0), c.cut, (c.wf || 0).toFixed(0), c.wa.toFixed(2)); const u = Pilot.drive(c, W, s, Math.min(v, Pilot.lock(c, W, s)), 1 / 30, {}); s = u; const q = W.at(s); r.off = Math.max(r.off, Math.abs((c.x - q[0]) * Math.cos(q[2]) - (c.z - q[1]) * Math.sin(q[2]))); if (c.cut) r.cut = c.cut; }
  r.s = s; r.through = s >= W.L - 12; return r;
};
const lock = (W, s) => Pilot.lock({ v: 4, len: 22, wid: 11.5, vc: { sa: .6, acc: 14, brk: 30, top: 135 }, it: { model: { kin: { wb: 12.75, af: 6.25, ar: -6.5, st: true } } } }, W, s);
const big = (W, s) => Pilot.lock({ v: 4, len: 44, wid: 12.5, vc: { sa: .6, acc: 14, brk: 30, top: 135 }, it: { model: { kin: { wb: 24, af: 12, ar: -12, st: true } } } }, W, s);
return { ride, line, lock, big }; };
const G = world(), W0 = world(0), none = () => false;
// straight on for 70 cells, a bend of the radius r through th radians, 70 cells straight
const bend = (r, th) => { const P = []; for (let z = -70; z < 0; z++) P.push([0, z]); const m = Math.max(2, Math.round(r * th)); let x = 0, z = 0; for (let i = 0; i <= m; i++) { const a = th * i / m; x = r * (1 - Math.cos(a)); z = r * Math.sin(a); P.push([x, z]); } for (let i = 1; i <= 70; i++) P.push([x + Math.sin(th) * i, z + Math.cos(th) * i]); return P; };
const go = (r, th, v = 24) => { const P = bend(r, th), a = G.ride(G.line(P), none, v), b = W0.ride(W0.line(P), none, v); return { a, b, dt: b.t - a.t, wide: a.off - b.off }; };
// the wheels of this car: 12.75 between the axles, .6 radians, a twentieth kept: it follows a bend of 19.9 cells
for (const [r, th] of [[19, .8], [18.5, 1], [17, .8], [15, .5], [12, .25]]) { const q = go(r, th); ok(q.a.through && q.dt > .8 && q.wide < 1, `a bend of ${r} cells through ${th}: ${q.b.t.toFixed(1)} → ${q.a.t.toFixed(1)} s, off its line ${q.b.off.toFixed(1)} → ${q.a.off.toFixed(1)}`); }
let worst = -9, at = '', most = 0, k = 0; for (let r = 7; r <= 24; r += 1) for (let th = .2; th <= 2.4; th += .2) { const q = go(r, th); k++; if (!q.a.through) most = 99; if (q.wide > worst) { worst = q.wide; at = `${r} through ${th.toFixed(1)}`; } }
ok(!most && worst < 1.5, `${k} bends: nowhere more than ${worst.toFixed(1)} cells wider than at a walk (${at})`);
// (asked in the middle of the bend, standing in it with 20 cells of it ahead)
{ const at = r => { const P = bend(r, 40 / r); return G.lock(G.line(P), 80); }; ok(at(9) < 8 && at(13) < 9, `far too tight a bend is walked round: ${at(9).toFixed(1)} and ${at(13).toFixed(1)} cells/s for 9 and 13 cells`); ok(at(19) >= 11.9 && at(30) > 12, `one a little too tight at the pace of the wheels hard over: ${at(19).toFixed(1)}; one they can follow faster: ${at(30).toFixed(1)}`); }
// a long one, 24 between the axles, whose wheels turn further: in a bend it could take at a pace it cuts across the lane beside its own, and walks
{ const W = G.line(bend(28, .8)), v = G.lock(W, 78), q = G.big(W, 78); ok(v > 12 && q < 9, `a bend of 28 cells: a car ${v.toFixed(1)}, a bus ${q.toFixed(1)}`); }
console.log(bad ? bad + ' FAILED' : 'ok: bendpace, ' + n + ' checks'); process.exit(bad ? 1 : 0);
