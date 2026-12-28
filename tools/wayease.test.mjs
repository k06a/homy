// No bend of a way tighter than a car can turn (Kin.ease, 73_kin.js) as a unit test in a Node vm: node tools/wayease.test.mjs
// Rule of docs/ARCHITECTURE.md "A way is a line a vehicle can drive". A way of the navigator is drawn anew (Kin.unjog), its corners rounded
// (Kin.round) and its last tight bends spread (Kin.ease).
//  - three joints of real ways, with bends of 3 to 4 cells after the rounding: what a car cannot turn there falls to less than a fifth in all;
//    control: without the last step the bends are there;
//  - the way stays within KIN_JOG cells of where the rounding left it, begins and ends where it did, goes only forward;
//  - a way without a tight bend is given back as it is, and one with a tight bend is changed only near it;
//  - the smallest bend a car can drive is reached wherever there is room: a step aside of four cells becomes a drivable slant;
//  - a long way costs in proportion to its tight bends, not to its length squared.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
` + fs.readFileSync(new URL('../src/game/73_kin.js', import.meta.url), 'utf8') + '\n;globalThis.K = { Kin, KIN_R, KIN_JOG, KIN_TURN, Math };', ctx);
const { Kin, KIN_R, KIN_JOG, KIN_TURN } = ctx.K, CAR = 18.6;   // the smallest radius of a car (Kin.rmin of the taxi)
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const steps = (P, h) => { const Q = []; let c = 0; for (let i = 1; i < P.length; i++) { const l = len(P[i - 1], P[i]); while (c < l) { const f = c / l; Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]); c += h; } c -= l; } return Q; };
// how much of the turning of a way is beyond a circle of radius r (radians in all), the heading taken over a third of a car's length
const beyond = (P, r) => { const Q = steps(P, 1), H = []; let m = 0; for (let i = 0; i + 4 < Q.length; i++) H.push(Math.atan2(Q[i + 4][0] - Q[i][0], Q[i + 4][1] - Q[i][1])); for (let i = 0; i + 4 < H.length; i++) m += Math.max(0, Math.abs(wrap(H[i + 4] - H[i])) / 4 - 1 / r); return m; };
const far = (Q, P) => { let m = 0; for (const q of Q) { let d = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], x = b[0] - a[0], z = b[1] - a[1], L = x * x + z * z, f = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * z) / L)) : 0; d = Math.min(d, Math.hypot(a[0] + x * f - q[0], a[1] + z * f - q[1])); } m = Math.max(m, d); } return m; };
const before = P => Kin.round(Kin.unjog(P, KIN_R), KIN_R), same = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);
const JOINTS = {
  "a street that meets a road beside its lane": [[11,-70.1],[10.7,-68.4],[10.4,-66.7],[10,-65.1],[9.5,-63.4],[9,-61.8],[8.7,-60.6],[8.1,-58.9],[7.6,-57],[7.1,-55],[6.8,-53.2],[6.4,-51.3],[6.2,-49.4],[5.3,-42.7],[3.7,-30.8],[2.1,-18.9],[1.3,-12.6],[1.1,-10.9],[0.8,-9.2],[0.4,-7.5],[0.1,-6.1],[-0.3,-4.7],[-0.7,-3.5],[1,-2],[0.7,-0.9],[0.2,-0.1],[0.1,0.2],[-1,1],[-2.1,1.5],[-3.2,1.7],[-6.1,0.3],[-7.2,0.5],[-8.3,0.5],[-8.7,0.5],[-9.4,0.3],[-10.5,-0.2],[-11.5,-1.1],[-15.8,-4.7],[-21,-9],[-22.5,-10.2],[-24,-11.3],[-25.5,-12.4],[-27.3,-13.6],[-28.9,-14.6],[-30.5,-15.5],[-31.5,-16.1],[-33,-17],[-34.5,-17.9],[-35.7,-18.7],[-37.1,-19.7],[-38.5,-20.7],[-39.8,-21.8],[-44.7,-25.9],[-54,-33.5],[-63.2,-41.1]],
  "a ring whose lane steps aside": [[-43.5,55.2],[-33.2,55.2],[-29.3,53.7],[-28.7,53.6],[-28.1,53.6],[-27.5,53.5],[-26.9,53.5],[-27.7,51.9],[-27.2,51.9],[-26.7,51.8],[-26.3,51.5],[-26,51.2],[-24.7,49.6],[-24.5,49.1],[-19.6,37.4],[-19.3,36.1],[-19.1,34.7],[-19,33.4],[-18.9,32.1],[-18.8,30.4],[-18.8,29.1],[-20.8,28.1],[-20.9,26.9],[-20.9,25.9],[-20.8,24.6],[-20.6,23.4],[-20.4,22.3],[-20.2,21.2],[-19.2,17],[-18.8,15.3],[-18.2,13.8],[-17.5,12.2],[-16.8,11],[-16,9.8],[-15,8.6],[-12.9,9.2],[-11.9,8.2],[-10.8,7.2],[-9.9,6.4],[-8.5,5.4],[-7.1,4.5],[-5.7,3.8],[-3.1,0.1],[-2.3,-0.5],[-1.3,-0.7],[-0.4,-0.6],[0.2,0.5],[0.7,1.7],[-0.2,4.2],[0.8,5.7],[2.6,7.4],[6.1,9.2],[8,9.8],[10.3,10],[12.7,9.8],[19.3,8.4],[20.5,8.2],[21.1,8.1],[22.5,8.2],[23.9,8.4],[24.3,8.7],[24.9,9],[29.1,11],[35.3,12.3],[36.8,13.2],[38.4,13.9],[40.3,14.5],[42.3,15],[44,15.3],[45.8,15.5],[55.8,17],[56.9,17],[57.9,16.8],[58.7,16.4],[59.5,15.8],[61.5,14.1],[62,13.1],[65.3,7.1],[69.3,-0.9],[73.3,-8.9]],
  "a corner in a dozen short pieces": [[59.2,38.3],[59,37],[59,35.4],[59.2,33.8],[61.9,11.6],[62,9.6],[61.5,6.7],[60.9,5.5],[60,4.5],[56.3,0],[54.1,-1],[45.9,-3.6],[34.4,-6.8],[27.1,-6.7],[25.2,-7.2],[23.4,-7.5],[21.5,-7.7],[19.1,-7.8],[17,-7.7],[14.7,-7.4],[11.3,-10.9],[7.7,-9.6],[5.7,-8.7],[3.3,-6.8],[1.4,-4.5],[0.5,-2.8],[-0.8,0.4],[2.5,3.8],[2.1,5.5],[1.7,7],[1.3,8.2],[0.7,9.6],[0,10.9],[-1,12.7],[-5.5,17.2],[-5.9,18.1],[-6,18.4],[-6,18.9],[-5.8,19.3],[-5.5,20.1],[-5,20.5],[-6.6,20.7],[-6.1,21.1],[-5.7,21.5],[-5.4,22],[-5.2,22.5],[-5.1,24.5],[-5.1,25.4],[-6,27.7],[-6.3,29.3],[-6.5,31.2],[-6.7,33.3],[-6.9,35.3],[-7,37.2],[-7,39.1],[-7,46],[-7,58],[2,70]]
};
let T0 = 0, T1 = 0;
for (const [what, P] of Object.entries(JOINTS)) {
  const a = before(P), b = Kin.ease(a, KIN_TURN), t0 = beyond(a, CAR), t1 = beyond(b, CAR);
  T0 += t0; T1 += t1;
  if (process.env.SHOW) console.log(what, t0.toFixed(2), '→', t1.toFixed(2), 'moved', far(b, a).toFixed(2));
  ok(t0 > .5, `control, ${what}: nothing too tight before (${t0.toFixed(2)})`); ok(t1 < t0 * .65, `${what}: ${t1.toFixed(2)} rad a car cannot turn, ${t0.toFixed(2)} before`);
  ok(far(b, a) < KIN_JOG + .1, `${what}: the way goes ${far(b, a).toFixed(1)} cells off`); ok(b[0] === a[0] && b[b.length - 1] === a[a.length - 1], `${what}: the ends moved`);
  ok(b.every((p, i) => p.every(Number.isFinite)), `${what}: a point that is no number`);
}
ok(T1 < T0 / 5, `the joints keep ${T1.toFixed(2)} of ${T0.toFixed(2)} rad`);
// a step aside of a lane in the middle of a long street: a slant a car drives, the street before and after it as it was
{ const P = [[0, 0], [0, 100], [0, 200], [0, 300], [4, 301], [4, 400], [4, 500]], a = Kin.round(P, KIN_R), b = Kin.ease(a, KIN_TURN);
  ok(beyond(a, CAR) > .5, 'control: the step aside is no bend'); ok(beyond(b, CAR) < .05, `a step aside keeps ${beyond(b, CAR).toFixed(2)} rad too tight`); ok(b[1] === a[1] && b[2] === a[2] && b.includes(a[a.length - 2]), 'the street far from the step is drawn anew'); }
// where the way may not run it does not: a wall by the step aside. No point goes into it, and the rest of the turn is still spread
{ const P = [[0, 0], [0, 100], [0, 200], [0, 300], [4, 301], [4, 400], [4, 500]], a = Kin.round(P, KIN_R), ok1 = (x, z) => !(x > .5 && x < 3.5 && z < 300), b = Kin.ease(a, KIN_TURN, KIN_JOG, ok1), c = Kin.ease(a, KIN_TURN), into = Q => steps(Q, 1).filter(q => !ok1(q[0], q[1])).length;
  ok(into(c) > into(a) + 3, 'control: the way keeps out of the wall by itself'); ok(into(b) <= into(a) + 1, `${into(b)} cells of the way are in a wall, ${into(a)} were`); ok(beyond(b, CAR) < beyond(a, CAR), 'a wall on one side, and nothing is spread'); }
// what needs nothing is not touched
for (const P of [[[0, 0], [0, 100], [100, 100]], [[0, 0], [10, 90], [40, 160], [90, 200]], [[0, 0], [0, 50]], [[0, 0], [1, 1], [2, 2]], [[5, 5], [5, 5], [5, 60], [5, 60]]]) { const a = Kin.round(P, KIN_R), b = Kin.ease(a, KIN_TURN); ok(same(a, b), 'a way without a tight bend is changed: ' + JSON.stringify(P)); }
// the cost: twenty times the way with twenty times the joints takes no more than some forty times as long
{ const J = Object.values(JOINTS)[1], w = J[J.length - 1][0] - J[0][0], h = J[J.length - 1][1] - J[0][1], long = k => { const o = []; for (let i = 0; i < k; i++) for (const p of J) o.push([p[0] + i * w, p[1] + i * h]); return before(o); };
  let c = 0; const at = ctx.K.Math.atan2; ctx.K.Math.atan2 = (a, b) => { c++; return at(a, b); }; const cost = P => { c = 0; Kin.ease(P, KIN_TURN); return c; }; const a = cost(long(1)), b = cost(long(20)); ctx.K.Math.atan2 = at; ok(a > 100 && b < a * 40, `twenty joints cost ${b} looks, one ${a}`); }
if (bad) { console.log(bad + ' of ' + n + ' failed'); process.exit(1); } console.log(`ok: wayease, ${n} checks`);
