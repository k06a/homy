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
//   control: asked at the very end only (as Town.stepRoute does) it never gets to the next leg.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8'), B = src('78_drive_board.js'), S = src('74_town_spawn.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j); };
const ctx = vm.createContext({ console }); vm.runInContext(VM_FAST + `const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), _wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), RM_ON = 34, STRAY = { d: 14, t: 1 };
  const Pilot = { unbox: () => null, still: () => 0, near: () => true, safe: (c, t, s) => [t, s], goal() {}, arr: P => P };
  const Town = { ${cut(S, '  rdGoOn(', '\n')}\n${cut(S, '  handOver(', '\n  roam(')} };
  const Drive = { farOn: () => false, ${cut(B, '  pilotRoute(', '\n  // ---- tamed')} };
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
{ const h = Town.handOver; Town.handOver = function (c, s) { return h.call(this, c, s); }; const w = legs(0, N => ({ rm: 0, tried: 1, next: { path: N, s: 0, rm: 1, stops: [], i: 0, at: 0 } })); Town.handOver = h; ok(w.bad > w.n / 2, 'control: asked at the very end only ' + JSON.stringify(w)); }
console.log(fails ? fails + ' FAILED' : 'ok'); process.exit(fails ? 1 : 0);
