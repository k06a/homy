// A car that was pushed off its way comes back to it at the end of the way too (Drive.pilotRoute of 78_drive_board.js, Town.handOver of
// 74_town_spawn.js):   node tools/backway.test.mjs
// The next way was asked for only by a car on its way (Town.stepRoute). One that was pushed near the end of its leg drove beside it to the last
// cell and stood there for good, its aim under its own wheels, and 33 cars of a village behind it (seed 4242, Montada, -4158,2973).
//   1. next    near the end of a leg, beside it or past it, it goes over to the next one and is on its way again;
//   2. out     so it does to the road out, and at the gate where a road hands it to the streets (the next way begins before the end of the road);
//   3. last    with no way on it comes back to the end of the way it has (there it asks for the next one, as any);
//   4. middle  far from the end nothing is changed: it comes back to the same way;
//   5. astray  one that has left its way (the beginning of it asked for a bend the car cannot turn) is one that comes back to it after a second; one that
//      follows it, a bend cut, or goes round something beside it is not;
//   6. touch   one that another car touches at a walk drives on as long as it is on its way; pushed off it, or turned across it, it comes back to it;
//   control: asked at the very end only (as Town.stepRoute does) it never gets to the next leg.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8'), B = src('78_drive_board.js'), D = src('78_drive.js'), S = src('74_town_spawn.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j); };
const ctx = vm.createContext({ console }); vm.runInContext(VM_FAST + `const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), _wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), RM_ON = 34, ${/STRAY = \{[^}]*\}/.exec(src('74_town.js'))[0]};
  const Pilot = { unbox: () => null, still: () => 0, near: () => true, safe: (c, t, s) => [t, s], goal() {}, arr: P => P };
  const Town = { ${cut(S, '  rdGoOn(', '\n')}\n${cut(S, '  handOver(', '\n  roam(')} };
  const Drive = { farOn: () => false, ${cut(B, '  pilotRoute(', '\n  // ---- tamed')} };
  const Dent = { meet() {} }, Vcls = { get: () => ({ m: 1500 }) }, Veh = { dragon: () => 0 }, Net = { touch() {} }, Life = { dogs: [] }, Fauna = { list: [] }, Folk = { list: [] };
  Town.ppl = []; Town.place = c => { Object.assign(c.units[0], { x: c.x, z: c.z, yaw: c.yaw }); }; Drive.buried = () => false; Drive.rects = (a, x, z, yaw, b) => Math.hypot(b.x - x, b.z - z) < 20;
  Object.assign(Drive, { ${cut(D, '  shove(', '\n  input(')} });
  globalThis.X = { Town, Drive };`, ctx);
const { Town, Drive } = ctx.X; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const line = (x0, z0, yaw, n, turn = 0) => { const x = [], z = []; for (let i = 0, a = yaw; i < n; i++) { x.push(x0); z.push(z0); x0 += Math.sin(a); z0 += Math.cos(a); if (i > 30 && i < 60) a += turn / 30; } return { x, z, n }; };
// (a car on a flat ground: 8 cells/s, a circle of 18)
const run = (c, T = 25) => { let t = 0; for (; t < T && c.mode === 'back'; t += 1 / 30) { const [thr, st] = Drive.pilotRoute(c, 1 / 30); if (c.mode !== 'back') break; const v = thr > 0 ? Math.min(8, c.v + .5) : thr < 0 ? Math.max(-4, c.v - .5) : c.v * .9; c.v = v; c.yaw -= st * v / 18 / 30; c.x += Math.sin(c.yaw) * v / 30; c.z += Math.cos(c.yaw) * v / 30; } return t; };
const mk = (P, at, lat, dy, more) => { const i = Math.min(P.n - 2, at), y = Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]), o = at - i; return { mode: 'back', v: 0, x: P.x[i] + Math.cos(y) * lat + Math.sin(y) * o, z: P.z[i] - Math.sin(y) * lat + Math.cos(y) * o, yaw: y + dy, stuck: 0, rev: 0, route: { path: P, s: at - 30, i: 0, stops: [], at: 0, ...more } }; };
// (on the next way, or back on the old one in good time before its end, where Town.stepRoute hands it over)
const there = (c, P, N) => c.mode === 'route' && (c.route.path === N || c.route.path === P && c.route.s < P.n - 15);
const legs = (turn, f) => { const w = { n: 0, bad: 0, t: 0 }; for (const at of [170, 185, 192, 199, 206]) for (const lat of [-9, -3, 0, 4, 9]) for (const dy of [-.5, 0, .4]) { const P = line(0, 0, .3, 200), e = P.n - 1, N = line(P.x[e], P.z[e], .3, 300, turn), c = mk(P, at, lat, dy, f(N)), t = run(c); w.n++; w.t = Math.max(w.t, t); if (!there(c, P, N)) w.bad++; } w.t = +w.t.toFixed(1); return w; };
for (const turn of [0, 1.2, -1.2]) { const w = legs(turn, N => ({ rm: 0, tried: 1, next: { path: N, s: 0, rm: 1, stops: [], i: 0, at: 0 } })); ok(!w.bad, `next: over to the next leg, which bends by ${turn} ` + JSON.stringify(w)); }
{ const w = legs(0, N => ({ rm: 100007, out: N, os: 34 })); ok(!w.bad, 'out: over to the road out ' + JSON.stringify(w)); }
{ const w = { n: 0, bad: 0 }; for (const lat of [-9, 0, 9]) for (const at of [150, 160, 170]) { const P = line(0, 0, .3, 200), N = line(P.x[166], P.z[166], .3, 300, .8), c = mk(P, at, lat, 0, { next: { path: N, s: 0, rm: 0, stops: [], i: 0, at: 0 } }); run(c); w.n++; if (!there(c, P, N)) w.bad++; } ok(!w.bad, 'out: over to the streets at the gate ' + JSON.stringify(w)); }
{ const w = { n: 0, bad: 0 }; for (const at of [185, 196, 199, 204]) for (const lat of [-3, 0, 3]) { const P = line(0, 0, .3, 200), c = mk(P, at, lat, .1, { rm: 0 }); run(c); w.n++; if (c.mode !== 'route' || c.route.path !== P) w.bad++; } ok(!w.bad, 'last: back to the end of the only way ' + JSON.stringify(w)); }
{ const w = { n: 0, bad: 0 }; for (const lat of [-9, 9]) for (const dy of [-1, 1]) { const P = line(0, 0, .3, 200), c = mk(P, 60, lat, dy, { rm: 0, next: { path: line(0, 0, 0, 90), s: 0 } }); run(c); w.n++; if (c.mode !== 'route' || c.route.path !== P) w.bad++; } ok(!w.bad, 'middle: back to the way it was on ' + JSON.stringify(w)); }
{ const P = line(0, 0, .3, 200), ask = (lat, lo, T) => { const c = { ...mk(P, 90, lat, 0, { rm: 0 }), mode: 'route', loA: -lat, lo }; c.route.s = 90; let t = 0; for (; t < T && c.mode === 'route'; t += 1 / 30) Town.astray(c, 1 / 30); return c.mode === 'back' ? +t.toFixed(1) : 0; }, a = ask(30, 0, 5), b = ask(6, 0, 5), d = ask(20, 18, 5);
  const push = (v, m) => { const c = { ...mk(P, 90, 10, 0, { rm: 0 }), mode: 'route', v }; c.route.s = 90; let t = 0; for (; t < 5 && c.mode === 'route'; t += 1 / 30) { c.x += v * m / 30; Town.astray(c, 1 / 30); } return c.mode === 'back' ? +t.toFixed(1) : 0; };
  ok(push(.9, 0) > .9 && !push(0, 0) && !push(.9, 1), `push: wheels turn and it does not move: ${push(.9, 0)} s, it stands: ${push(0, 0) || 'never'}, it crawls: ${push(.9, 1) || 'never'}`);
  const c = { ...mk(P, 90, 30, 1.6, { rm: 0 }), mode: 'back' }; c.route.s = 20; const t = run(c); ok(a > .9 && a < 1.2 && !b && !d && c.mode === 'route', `astray: after ${a} s, beside the way ${b || 'never'}, round something ${d || 'never'}; on its way again after ${t.toFixed(1)} s`); }
{ // a queue: the car behind rolls into the one before it, at a walk, then one drives into its side and pushes it off the way
  const P = line(0, 0, 0, 300), car = (at, lat, yaw, mode = 'route') => { const c = { mode, x: lat, z: at, y: 0, yaw, v: 0, lo: 0, route: { path: P, s: at, rm: 0 }, units: [] }; c.units = [{ x: c.x, z: c.z, yaw, len: 23, wid: 12 }]; return c; };
  const push = (k, c, T) => { Town.cars = [c, k]; const v = c.v; let t = 0; for (; t < T; t += 1 / 30) { c.v = v; c.x += Math.sin(c.yaw) * c.v / 30; c.z += Math.cos(c.yaw) * c.v / 30; Town.place(c); Drive.shove(c, 1 / 30, c.v, 1); k.route.s = k.z; if (k.mode !== 'route') return t; } return -1; };
  const by = (x, z, yaw, v) => { const c = car(z, x, yaw, 'back'); c.v = v; return c; }, a = push(car(100, .5, .05), by(0, 82, 0, 2), .4), b = push(car(100, 0, 0), by(-19, 100, Math.PI / 2, 6), 6), e = push({ ...car(100, 6, 0), lo: -6 }, by(6, 82, 0, 2), .4);
  ok(a < 0 && b > .1 && e < 0, `touch: rolled into from behind ${a < 0 ? 'on its way' : 'off its way'}, pushed aside off it after ${b.toFixed(1)} s, beside the line on purpose ${e < 0 ? 'on' : 'off'} its way`);
  // a bend: the body of a long car stands across the line at its middle and is on its way all the same; and in a queue, with no room ahead, one that stands 3 beside the line is on its way at once
  const B = line(0, 0, 0, 100, 1.8), bent = { mode: 'route', len: 26, lo: 0, x: 0, z: 0, yaw: 0, route: { path: B, s: 52 } }, ax = i => [B.x[i], B.z[i]], [f, r] = [ax(60), ax(44)]; bent.x = (f[0] + r[0]) / 2; bent.z = (f[1] + r[1]) / 2; bent.yaw = Math.atan2(f[0] - r[0], f[1] - r[1]);
  const q = { ...mk(line(0, 0, 0, 200), 90, 2.8, .1, { rm: 0 }), len: 23 }, q2 = { ...mk(line(0, 0, 0, 200), 90, 8, .1, { rm: 0 }), len: 23 }; Drive.pilotRoute(q, 1 / 30); Drive.pilotRoute(q2, 1 / 30);
  ok(Town.onWay(bent) && q.mode === 'route' && q2.mode === 'back', `queue: on its way in a bend ${Town.onWay(bent)}, 3 beside the line ${q.mode}, 8 beside it ${q2.mode}`);
  const x = car(100, 0, .8); Town.cars = [by(0, 82, 0, 2), x]; Drive.shove(Town.cars[0], 1 / 30, 2, 1); ok(x.mode === 'back', 'touch: one that stands across its way looks for it anew'); }
{ const h = Town.handOver; Town.handOver = function (c, s) { return h.call(this, c, s); }; const w = legs(0, N => ({ rm: 0, tried: 1, next: { path: N, s: 0, rm: 1, stops: [], i: 0, at: 0 } })); Town.handOver = h; ok(w.bad > w.n / 2, 'control: asked at the very end only ' + JSON.stringify(w)); }
console.log(fails ? fails + ' FAILED' : 'ok'); process.exit(fails ? 1 : 0);
