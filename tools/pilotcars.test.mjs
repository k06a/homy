// How a driver sees the other vehicles (Pilot.cars, 73_pilot.js) as a unit test in a Node vm, without a page or a world:
// node tools/pilotcars.test.mjs. Rule of docs/ARCHITECTURE.md "A driver sees the people and the vehicles, whoever called it".
//  - nobody near, one beside the way, one coming the other way in the next lane: free;
//  - a leader, driven on by what the driver sees: never run into, whatever its pace and the gap, when it brakes as hard as it can;
//  - one coming the other way in my lane: a speed that stops short;
//  - two whose ways cross, both driven on by what they see, over a sweep of kinds, paces and distances: they never touch, and both are
//    through in a minute (never the two waiting for each other for good);
//  - one from the left that is in the place already, or too fast to stop short of it, is waited for all the same;
//  - an animal that holds the driver up is sent off the road by every caller of Pilot.drive (a patrol car, a taxi, a helper); the traffic of
//    the streets does it itself (Town.shoo), and nobody who is not going anywhere does;
//  - an animal that sits where a manoeuvre has to go is sent off when no way is found (Pilot.shooOff), one far off, one already on its way
//    and a person are not, and a way that is found sends off nobody;
//  - a manoeuvre that gets no further, against a rail or for somebody who stands there for good, is given up;
//    and so is one whose car has slid off the way of the move, though it rolls;
//  - a driver that lets another vehicle go first is not stuck (Pilot.waits), unless that one does not get on for good;
//  - a vehicle that pushes at a corner and shakes there stands, whatever its speed says (Pilot.still);
//  - one that comes behind me along the same way is never waited for, however sharply the way turns ahead of me: it follows;
//  - one the physics does not take this step goes on along its way all the same (Pilot.roll), whoever drives it;
//  - one that is through before I can get there, and one that only comes after my tail has left: free (a gap is taken).
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = fs.readFileSync(new URL('../src/game/73_pilot.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ console, performance });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v, now = () => 0, PLAN_INF = 1;
const Town = { cars: [] }, Occ = { linked: (a, b) => a === b }, Vcls = { get: c => c.vc }, Kin = { geo: c => ({ wb: c.len * .6, ar: -c.len * .3, af: c.len * .3 }) }, Nav = { bodies: [] }, Walk = { w: null }, Drive = { phys() {} }, Fauna = {}, Plan = { askew: () => 9 }, Horn = { toot() {} }, Veh = { drawn: () => false };
` + src + '\n;globalThis.T = { Pilot, Town, Occ, Drive, Fauna, Plan, Nav, TOWN_TR, PACE: PILOT_PACE };', ctx);
const { Pilot, Town, PACE } = ctx.T, H = Math.PI / 2;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 30) console.log('FAIL', m); } };
const KIND = { car: [23.5, 11.5, 26, 21, 44], bus: [59, 14.5, 9, 14, 30], tractor: [20, 11, 12, 16, 20] };   // length, width, acc, brk, top
const way = (x, z, yaw, L = 400) => ({ L, at(s) { return [x + Math.sin(yaw) * s, z + Math.cos(yaw) * s, yaw]; } });
const car = (W, s, v, k = 'car') => { const K = KIND[k], a = W.at(s); return { x: a[0], z: a[1], y: 0, yaw: a[2], v, len: K[0], wid: K[1], vc: { acc: K[2], brk: K[3], top: K[4] }, lw: W, ls: s, phy: 1, W }; };
const look = (c, others) => { Town.cars = [c, ...others]; return Pilot.cars(c, c.W, c.ls); };
const N = way(0, 0, 0);   // my way: north along x = 0
// ---- nobody, beside, the next lane ----
{ const me = car(N, 100, 30); ok(look(me, []) > 1e8, 'nobody near');
  ok(look(me, [car(way(20, 0, 0), 130, 0)]) > 1e8, 'one standing beside the way');
  ok(look(me, [car(way(22, 400, Math.PI), 200, 30)]) > 1e8, 'one coming the other way in the next lane');
  // one parked at the kerb with its side a little in my lane is passed close, as a driver of the street does (the corridor of Town.ahead:
  // AHEAD.lat of the two half widths): a stricter driver stood behind it for ever, for nobody above it saw anything to go round
  ok(look(me, [car(way(10.5, 0, 0), 150, 0)]) > 1e8, 'one parked at the kerb, brushing room');
  ok(look(me, [car(way(8, 0, 0), 150, 0)]) < 30, 'one standing well into my lane');
  ok(look(me, [car(way(10.5, 0, 0), 150, 4)]) < 1e8, 'one rolling that close beside is not passed'); }
// ---- up a hill: one that stands on my way is on my level however high the way has climbed there; one on a bridge over it is not ----
{ const G0 = .17, P = { n: 401, rd: {}, x: new Float32Array(401), z: Float32Array.from({ length: 401 }, (_, i) => i) }; Town.hAt = (x, z) => z * G0; const W = Object.assign(P, { L: 400, at: N.at }), me = car(W, 100, 44); me.y = 17; me.route = { path: P, s: 100 };
  const up = car(way(0, 0, 0), 160, 0); up.y = 160 * G0; ok(look(me, [up]) < 44, 'one standing 60 cells up a climb is seen'); const br = car(way(0, 0, 0), 160, 0); br.y = 160 * G0 + 17; ok(look(me, [br]) > 1e8, 'one on a bridge over the climb is not in the way');
  const lo = car(way(0, 0, 0), 160, 0); lo.y = 17 - 12; ok(look(me, [lo]) > 1e8, 'nor one on the road under it');
  // and it costs next to nothing: every driver asks it of everybody near, in every frame. It walked the way sample by sample for each of them,
  // and asked the ground for its height every time: a town on a hill took four times as long a frame
  let asked = 0, read = 0; Town.hAt = (x, z) => { asked++; return z * G0; }; const Q = { ...P, z: new Proxy(P.z, { get: (o, k) => { if (k !== 'length') read++; return o[k]; } }) }; delete Q.pw; const you = { ...me, route: { path: Q, s: 100 } };
  let on = 0; for (let f = 0; f < 60; f++) for (let i = 0; i < 40; i++) { const z = 60 + i * 5; if (Pilot.level(you, { x: 3, z, y: z * G0 }, 6)) on++; }
  ok(on === 2400, 'everybody up and down the climb is on my level: ' + on + ' of 2400'); ok(asked < 100, 'the height of the way is asked once a place, not once a look: ' + asked); ok(read < 2400 * 100, 'a look walks the way in strides: ' + (read / 2400).toFixed(0) + ' samples a look'); }
// ---- who may tell the driver not to look at the vehicles: the two callers that keep a schedule of their own, nobody else ----
{ const dir = new URL("../src/game/", import.meta.url), own = [];
  for (const f of fs.readdirSync(dir)) fs.readFileSync(new URL(f, dir), "utf8").split("\n").forEach(l => { if (/^\s*\/\//.test(l)) return; for (const m of l.matchAll(/(\w+) = \{[^{}]*\bcars: false[^{}]*\}/g)) own.push(f + " " + m[1]); });
  ok(own.sort().join(", ") === "73_pilot.js TOWN_TR, 79_taxi.js TAXI_OWN", "only the street traffic and the taxi judge the vehicles themselves: " + own.join(", ")); }
// ---- an animal in the way: sent off by whoever drives; found by a patrol car that stood before one for good ----
{ const beast = { x: 0, z: 120, no: {} }, P0 = { near: Pilot.near, life: Pilot.life, wall: Pilot.wall, edge: Pilot.edge, cars: Pilot.cars }, O = ctx.T.Occ; let sent = 0;
  Object.assign(Pilot, { near: () => true, wall: () => 1e9, edge: () => false, cars: () => 1e9 }); Object.assign(Town, { place() {}, heldBy: c => c.wq || c.yw, shoo(c, dt, p, a) { if (a === beast) sent++; } });
  const run = (o, vt, sense, v = 0) => { const c = car(N, 100, v); sent = 0; O.beside = (c, vt) => (O.bw = sense === "body" ? beast : null) ? 0 : vt; Pilot.life = q => { q.wq = sense === 'way' ? beast : null; q.lk1 = 1; return q.wq ? 0 : 1e9; };
    if (sense === 'way' && !vt) Pilot.life(c); for (let i = 0; i < 10; i++) { if (sense === 'way' && !vt) c.lk1 = 1; Pilot.drive(c, N, c.ls, vt, .1, o); } return sent; };
  for (const [what, o] of [['a patrol car', { thr: 1 }], ['a taxi', { thr: .7 }], ['a taxi that judges the vehicles itself', { thr: .7, cars: false }], ['a helper', undefined]]) {
    ok(run(o, 20, 'body') === 10, what + ': an animal beside the body is not sent off'); ok(run(o, 20, 'way') === 10, what + ': an animal on the way is not sent off');
    ok(run(o, 20, '') === 0, what + ': nobody there, somebody sent off'); ok(run(o, 20, 'way', 9) === 0, what + ': sent off while it still rolls'); }
  ok(run({ thr: .7 }, 0, 'way') === 10, 'a caller that looked for animals itself and stopped for one'); ok(run({ thr: 1 }, 0, 'body') === 0, 'one that is not going anywhere sends nobody off');
  ok(run(ctx.T.TOWN_TR, 20, 'body') === 0, 'the traffic sends them off itself, once'); Object.assign(Pilot, P0); O.avoid = undefined; }
// ---- a manoeuvre that gets no further is given up (M.no): found by a van that turned round at the end of a road, touched a rail the plan had
// not seen and pushed for five minutes, with nine cars in line behind it waiting for their turn ----
{ const P0 = { near: Pilot.near, life: Pilot.life, cars: Pilot.cars, pedals: Pilot.pedals, track: Pilot.track }, D = ctx.T.Drive; let held = 0, who = 0;
  Object.assign(Pilot, { near: () => true, life: () => who ? 0 : 1e9, cars: () => 1e9, pedals: (c, vt) => vt, track: () => 0 }); Town.place = () => {};
  D.phys = (c, vt, st, dt) => { c.v = vt; if (!held) { c.x += Math.sin(c.yaw) * vt * dt; c.z += Math.cos(c.yaw) * vt * dt; } };
  const turn = (sec, at) => { const c = car(N, 0, 0), M = { moves: [{ dir: 1, R: way(0, -c.len * .3, 0, 30) }, { dir: -1, R: way(0, -c.len * .3, 0, 30) }], i: 0, v: 8 }; held = who = 0;
    for (let t = 0; t < sec; t += 1 / 30) { at(t); if (Pilot.man(c, M, 1 / 30)) return [t, !!M.no, c.mno ? c.mno.d : 0]; } return [null, !!M.no]; };
  const free = turn(60, () => {}); ok(free[0] != null && !free[1], 'a manoeuvre with nothing in its way is driven to its end: ' + free);
  const rail = turn(60, t => { held = t > 2; }); ok(rail[1] && rail[0] < 6, 'held by something it pushes against, it is given up within seconds: ' + rail);
  ok(rail[2] === 1, 'and the driver knows which way it was held: ' + rail[2]);
  { const ph = D.phys; let far = 0, k = 0; D.phys = (c, vt, st, dt) => { c.v = vt; if (c.z < 8) c.z += vt * dt; else { c.x += vt * dt; c.z += (k++ & 8 ? .1 : -.1); far = Math.max(far, Math.abs(c.x)); } }; const slid = turn(60, () => {}); D.phys = ph;
    ok(slid[1] && far < 9, 'slid off along a wall, still rolling: given up where it left the way, not driven on (' + far.toFixed(1) + ' cells off): ' + slid); }   // (a pickup went 164 cells along a rail so)
  const man = turn(60, t => { who = t > 1 && t < 7; }); ok(man[0] != null && !man[1], 'somebody walks across: waited for, and driven to its end: ' + man);
  const post = turn(60, t => { who = t > 1; }); ok(post[1] && post[0] < 20, 'somebody stands on it for good: given up: ' + post); ok(!post[2], 'nobody was run into there: that way is free once they have gone');
  Object.assign(Pilot, P0); D.phys = () => {}; delete Town.place; }
// two cars driven on by what they see (the brakes and the pull of their class, a thirtieth of a second a step): [touched, both through, least gap]
const drive = (A, B, T, vmA, vmB, step) => {
  let touched = false, gap = 1e9; const dt = 1 / 30, mv = (c, vm, o) => { const u = Math.min(vm, look(c, [o])), K = c.vc; c.v = u < c.v ? Math.max(u, c.v - K.brk * dt) : Math.min(u, c.v + K.acc * dt); c.ls += c.v * dt; const a = c.W.at(c.ls); c.x = a[0]; c.z = a[1]; c.yaw = a[2]; };
  for (let t = 0; t < T; t += dt) { if (step) step(t); mv(A, vmA, B); mv(B, vmB, A);
    const sa = Math.sin(A.yaw), ca = Math.cos(A.yaw), dx = B.x - A.x, dz = B.z - A.z, al = Math.abs(dx * sa + dz * ca), lt = Math.abs(dx * ca - dz * sa), par = Math.abs(Math.sin(A.yaw - B.yaw)) < .1;
    const ga = al - A.len / 2 - (par ? B.len : B.wid) / 2, gl = lt - A.wid / 2 - (par ? B.wid : B.len) / 2, g = Math.max(ga, gl); gap = Math.min(gap, g); if (g < 0) touched = true; }
  return [touched, gap];
};
// ---- a leader: seen within the look, never run into, whatever it does (it brakes as hard as it can after three seconds) ----
for (const k of ['car', 'bus', 'tractor']) for (const vl of [0, 6, 14, 30]) for (const gap of [8, 20, 50, 120]) for (const v of [10, 30]) {
  const me = car(N, 100, Math.min(v, KIND[k][4]), k), ld = car(N, 100 + me.len / 2 + gap + KIND.car[0] / 2, vl); let vm = vl;
  if (gap < (me.v * me.v - vl * vl) / (2 * me.vc.brk * PACE.cf) + me.v + PACE.cg + 2) continue;   // (set down too fast and too near to stop short at all)
  if (gap <= 30) ok(look(me, [ld]) < 1e8, `a leader ${gap} ahead at ${vl} is not seen (${k} at ${v})`);
  const [hit, g] = drive(me, ld, 14, KIND[k][4], 0, t => { if (t > 3) vm = 0; ld.v = Math.max(vm, ld.v - ld.vc.brk / 30); ld.ls += ld.v / 30; const a = N.at(ld.ls); ld.x = a[0]; ld.z = a[1]; });
  ok(!hit, `ran into a leader: ${k} at ${v}, the leader ${gap} ahead at ${vl} (least gap ${g.toFixed(1)})`);
}
// ---- in my lane: standing, coming at me ----
{ const me = car(N, 100, 20), u = look(me, [car(way(0, 400, Math.PI), 240, 20)]); ok(u < 1e8, 'one coming the other way in my lane is not seen'); }
// ---- two whose ways cross at (0, 200), one from the left or the right, over a sweep of kinds, paces and distances: nobody touches, and
// both are through in a minute (no two waiting for each other for good) ----
let met = 0;
for (const k of ['car', 'bus']) for (const ko of ['car', 'bus', 'tractor']) for (const v of [8, 16, 28]) for (const vo of [8, 16, 28]) for (const d of [60, 90, 130]) for (const dq of [60, 90, 130]) for (const right of [0, 1]) {
  const vA = Math.min(v, KIND[k][4]), vB = Math.min(vo, KIND[ko][4]), me = car(N, 200 - d, vA, k), oth = car(right ? way(200, 200, -H) : way(-200, 200, H), 200 - dq, vB, ko);
  const room = (c, D) => D - c.len / 2 - 24 >= c.v * c.v / (2 * c.vc.brk * PACE.cf) + c.v; if (!room(me, d) || !room(oth, dq)) continue;   // (set down too fast and too near to stop short at all: nobody's rule)
  const [hit, g] = drive(me, oth, 60, vA, vB); met++;
  ok(!hit, `met at the crossing: ${k} ${v} from ${d}, ${ko} ${vo} from ${dq}, from the ${right ? 'right' : 'left'} (least gap ${g.toFixed(1)})`);
  ok(me.ls > 200 + me.len && oth.ls > 200 + oth.len, `not through in a minute: ${k} ${v} from ${d} (at ${(me.ls - 200).toFixed(0)}), ${ko} ${vo} from ${dq} (at ${(oth.ls - 200).toFixed(0)}), from the ${right ? 'right' : 'left'}`);
}
// ---- from the left, but in the place already; from the left, too fast to stop ----
{ const me = car(N, 150, 20), inPlace = car(way(-200, 200, H), 200, 4, 'bus'); ok(look(me, [inPlace]) < 1e8, 'one from the left that is in the place already is not waited for');
  const fast = car(way(-200, 200, H), 180, 40); ok(look(car(N, 172, 12), [fast]) < 1e8, 'one from the left too fast to stop is not waited for'); }
// ---- a sharp bend: whoever comes behind me along the same way follows me, whatever way the bend turns; it is not one that crosses ----
{ const corner = (sd, R = 10, A = 1.6, S = 200, L = 700) => ({ L, at(s) { if (s <= S) return [0, s, 0]; const u = Math.min(A, (s - S) / R), o = Math.max(0, s - S - A * R); return [sd * R * (1 - Math.cos(u)) + Math.sin(sd * u) * o, S + R * Math.sin(u) + Math.cos(u) * o, sd * u]; } });
  for (const sd of [1, -1]) for (const s0 of [180, 188, 196, 204]) for (const back of [40, 90, 150]) for (const vq of [10, 25, 44]) for (const v of [0, 8]) {
    const W = corner(sd), me = car(W, s0, v), q = car(W, s0 - back, vq), how = `${v} at ${s0 - 200} of a bend to the ${sd > 0 ? 'left' : 'right'}, the other ${back} behind at ${vq}`;
    ok(look(me, [q]) > 1e8, 'waits for one behind it: ' + how); }
  for (const sd of [1, -1]) { const W = corner(sd), me = car(W, 150, 12), q = car(W, 80, 30); let least = 1e9; const [hit] = drive(me, q, 40, 12, 44, () => { if (me.ls < 330) least = Math.min(least, me.v); });
    ok(!hit && me.ls > 400 && least > 5, `round the bend to the ${sd > 0 ? 'left' : 'right'} with one behind: slowest ${least.toFixed(1)}, at ${me.ls.toFixed(0)}${hit ? ', touched' : ''}`); }
  // and one that does cross from the right, or stands round the corner, is still seen there
  const W = corner(1), me = car(W, 188, 0); ok(look(me, [car(way(-200, 212, H), 160, 20), car(way(200, 212, -H), 160, 20)]) < 1e8, 'nobody is let go at the bend any more'); ok(look(car(W, 170, 20), [car(W, 214, 0)]) < 1e8, 'one that stands round the corner is not seen'); }
// ---- gaps: through before I can be there; coming only after I have left ----
{ ok(look(car(N, 60, 6), [car(way(200, 200, -H), 185, 30)]) > 1e8, 'one that is through long before me is waited for');
  ok(look(car(N, 170, 30), [car(way(200, 200, -H), 20, 6)]) > 1e8, 'one that comes long after me is waited for'); }
// ---- standing is told by the place, not by the speed (Pilot.still) ----
{ const me = car(N, 100, 5), z0 = me.z; let t = 0; for (let i = 0; i < 300; i++) { me.z = z0 + .3 * Math.sin(i); me.v = 5 + Math.sin(i); t = Pilot.still(me, 1 / 30, 1); }
  ok(t > 9.9, 'pushing at a corner, shaking by a third of a cell: it stands (' + t + ' of 10 s)');
  for (let i = 0; i < 30; i++) t = Pilot.still(me, 1 / 30, 0); ok(t < 10.1, 'not asked to go: the time does not count');
  let top = 0; for (let i = 0; i < 300; i++) { me.z += .1; top = Math.max(top, i > 20 ? Pilot.still(me, 1 / 30, 1) : 0); } ok(top < .7, 'at a walk it makes its way: ' + top); }
// ---- one that lets another go first is held by nothing (Pilot.waits) ----
{ const me = car(N, 100, 0), W = way(-60, 140, H), q = car(W, 0, 6); let t = 0; me.cwt = q; const go = (s, v) => { for (let i = 0; i < s * 30; i++) { q.x += v / 30; t = Pilot.still(me, 1 / 30, 1); } return t; };
  ok(go(12, 6) < .1, 'a queue goes by for 12 s: it waits, it is not stuck: ' + t); ok(go(2, 0) < .1, 'the one it lets go stops for 2 s: it waits on: ' + t);
  ok(go(6, 0) > 3, 'it does not go any more: a thing in the way: ' + t); const t0 = t; ok(go(1, 6) - t0 < .1, 'it goes on: waited for again');
  for (let i = 0; i < 300; i++) { q.x += .5 * Math.sin(i); t = Pilot.still(me, 1 / 30, 1); } ok(t > t0 + 1.5, 'it shakes on the spot: a thing in the way: ' + t);
  // standing ones that come in and out of sight, now one, now another: one count for them all (a caravan at the kerb held the taxi for 30 s)
  { const a = car(N, 100, 0), Q = [car(W, 0, 0), car(W, 20, 0)]; let t = 0; for (let i = 0; i < 240; i++) { a.cwt = i % 10 ? Q[(i / 40 | 0) % 2] : null; t = Pilot.still(a, 1 / 30, 1); } ok(t > 4.5, 'two that stand, in and out of sight for 8 s: things in the way: ' + t);
    t = 0; a.stl = 0; a.wt1 = null; for (let i = 0; i < 240; i++) { a.cwt = Q[(i / 40 | 0) % 2]; a.cwt.x += .2; t = Pilot.still(a, 1 / 30, 1); } ok(t < .1, 'two that go by in turn for 8 s: it waits: ' + t); }
  // a manoeuvre waits for one that drives through it, not for one that shakes on the spot at 8 cells a second
  { const a = car(way(0, 0, 0), 0, 0), R = way(0, 0, 0), M = { v: 4, i: 0, moves: [{ dir: 1, R, W: R }] }, c0 = Pilot.cars, l0 = Pilot.life, n0 = Pilot.near, d0 = Pilot.drive, s0 = Pilot.speed, q = car(W, 0, 8); let asked = 0;
    Pilot.cars = c => { c.cwt = q; return 0; }; Pilot.life = () => 1e9; Pilot.near = () => false; Pilot.drive = (c, w, s, vt) => { asked = vt; return s; };
    for (let i = 0; i < 60; i++) { q.x += .25; Pilot.man(a, M, 1 / 30); } ok(asked === 0, 'one drives through the manoeuvre: it waits');
    for (let i = 0; i < 150; i++) { q.x += i % 2 ? .3 : -.3; Pilot.man(a, M, 1 / 30); } ok(asked > 1, 'one shakes on the spot: the manoeuvre goes on (' + asked + ')');
    Object.assign(Pilot, { cars: c0, life: l0, near: n0, drive: d0, speed: s0 }); }
  me.cwt = null; me.stl = 0; for (let i = 0; i < 60; i++) t = Pilot.still(me, 1 / 30, 1); ok(t > 1.9, 'nobody to wait for: held by something: ' + t); }
// ---- a vehicle the physics does not take this step (just put somewhere, too far, no land ahead) still goes on along its way (Pilot.roll) ----
{ const P0 = { near: Pilot.near, speed: Pilot.speed }, W = way(0, 0, 0), run = v => { const c = car(W, 100, v); c.x = 2; c.phy = 0; Pilot.near = () => false; Pilot.speed = (c, vt) => { c.v = vt; }; let s = c.ls; for (let i = 0; i < 60; i++) s = Pilot.roll(c, W, s, 12, 1 / 30); Object.assign(Pilot, P0); return [c, s]; };
  const [c, s] = run(0); ok(Math.abs(s - 124) < .01 && Math.abs(c.z - 124) < .1, 'two seconds at 12 cells/s: 24 cells on, not ' + (c.z - 100).toFixed(1)); ok(Math.abs(c.x) < .2, 'and back on its way: ' + c.x.toFixed(2) + ' cells beside it');
  // nobody throws away the answer of Pilot.drive: null means that the caller has to move the vehicle, or it stands there with the speed it had
  const dir = new URL('../src/game/', import.meta.url), bare = []; for (const f of fs.readdirSync(dir)) fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((l, i) => { if (!/^\s*\/\//.test(l) && /(^|[;{}])\s*Pilot\.drive\(/.test(l)) bare.push(f + ':' + (i + 1)); });
  ok(!bare.length, 'the answer of Pilot.drive is thrown away (use Pilot.roll): ' + bare.join(', ')); }
// an animal in the room of a manoeuvre: a cat sat behind a pickup at the end of a track, no way to turn was found, and the driver looked again
// every few seconds for two minutes without ever sending it off
{ const { Fauna, Nav, Plan } = ctx.T, c = car(way(0, 0, 0), 0, 0), sent = [], cat = { x: 0, y: 0, z: -15, no: {} }, cow = { x: 6, y: 0, z: 20, no: {} }, far = { x: 0, y: 0, z: 90, no: {} }, up = { x: 3, y: 30, z: 5, no: {} }, runs = { x: 4, y: 0, z: -12, no: {}, go: true, run: 1.8 }, man = { x: 5, y: 0, z: -10 };
  Fauna.shoo = a => { sent.push(a); a.go = true; a.run = 1.8; }; Nav.bodies = [cat, cow, far, up, runs, man].map(o => ({ o }));
  Object.assign(Plan, { last: { n: 0 }, box: () => ({ x0: -40, z0: -40, nx: 80, nz: 80 }), back: () => null, shuffle: () => null, moves: () => [], gen: function* () { return null; } });
  ok(Pilot.plan(c, 0, 0, Math.PI, {}) === null, 'no way is found'); ok(sent.length === 2 && sent.includes(cat) && sent.includes(cow), `no way: ${sent.length} animals sent off, not the two in the room`);
  Pilot.plan(c, 0, 0, Math.PI, {}); ok(sent.length === 2, 'one that is on its way already is sent off again');
  cat.go = false; const mk = Pilot.mk; Pilot.mk = () => ({}); Plan.gen = function* () { return { P: [], g: 0 }; }; ok(!!Pilot.plan(c, 0, 0, Math.PI, {}) && sent.length === 2, 'a way is found, and an animal is sent off all the same'); Pilot.mk = mk; Nav.bodies = []; }
console.log(bad ? `FAIL (${bad} of ${n})` : `ok: pilotcars, ${n} checks, ${met} crossings`); process.exit(bad ? 1 : 0);
