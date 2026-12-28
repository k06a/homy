// Traffic divides at a place by what its roads carry (74_town_spawn.js: Town.rdBy, rdPeak; asked by Town.leave and Town.tee):   node tools/rdshare.test.mjs
// Every road out of a place was as good as another, so one car in two of a highway drove from a village on into a dirt track of one lane, a
// hundred times what such a track carries, and the row before the track stood back through the village (seed 4242, Montada, the track at -4085,3100).
//   1. share    of many drivers each road gets the part it carries of all that the roads carry, as near as chance allows (4 sigma);
//   2. next     and so do the roads that are left when the first one is not to be had (it is full, no way leads to it);
//   3. same     one driver gives one order, whatever order the roads are listed in (every device has the same answer);
//   4. equal    roads of one class share alike;
//   control: with the drivers' numbers alone (as it was) the track gets as many as the highway.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8'), S = src('74_town_spawn.js'), H = src('31_terrain.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j); };
const ctx = vm.createContext({ console }); vm.runInContext(VM_FAST + cut(H, 'function hash2(', '\n}') + '\n}\nglobalThis.X = { hash2, Town: { ' + cut(S, '  rdBy(', '\n') + '\n' + cut(S, '  rdPeak(', '\n') + ' } };', ctx);
const { Town, hash2 } = ctx.X; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const N = 20000, road = (cls, k) => ({ k: 100000 + k * 7919, r: { cls } }), w = q => Town.rdPeak(q.r.cls, 0), seed = i => Math.imul(i + 1, 2654435761) >>> 0;
const share = (X, salt, pick) => { const n = new Map(X.map(q => [q, 0])); for (let i = 0; i < N; i++) { const q = pick(seed(i), salt, X.slice()); n.set(q, n.get(q) + 1); } return X.map(q => n.get(q) / N); };
const off = (got, X) => { const W = X.reduce((s, q) => s + w(q), 0); return Math.max(...X.map((q, i) => { const p = w(q) / W; return Math.abs(got[i] - p) / Math.sqrt(p * (1 - p) / N); })); }, pc = L => L.map(v => (v * 100).toFixed(1) + ' %').join(', ');
for (const cl of [[1, 3], [1, 2, 3], [3, 4, 2, 1]]) { const X = cl.map(road), a = share(X, 3311, (s, t, L) => Town.rdBy(s, t, L)[0]); ok(off(a, X) < 4, `share: roads of class ${cl.join(', ')} get ${pc(a)} (${off(a, X).toFixed(1)} sigma off)`); }
{ const X = [3, 1, 2, 4].map(road), Y = X.slice(1), a = share(Y, 3313, (s, t) => Town.rdBy(s, t, X.slice()).filter(q => q !== X[0])[0]); ok(off(a, Y) < 4, `next: without the first one the others get ${pc(a)} (${off(a, Y).toFixed(1)} sigma off)`); }
{ const X = [2, 3, 1, 3, 4].map(road); let bad = 0; for (let i = 0; i < 2000; i++) { const a = Town.rdBy(seed(i), 3311, X.slice()).map(q => q.k).join(), b = Town.rdBy(seed(i), 3311, X.slice().reverse()).map(q => q.k).join(); if (a !== b) bad++; } ok(!bad, `same: ${bad} of 2000 drivers change their mind with the order of the list`); }
{ const X = [3, 3, 3].map(road), a = share(X, 3311, (s, t, L) => Town.rdBy(s, t, L)[0]); ok(Math.max(...a) - Math.min(...a) < .02, `equal: three highways get ${pc(a)}`); }
{ const X = [1, 3].map(road), a = share(X, 3311, (s, t, L) => L.sort((p, q) => hash2(s, p.k, t) - hash2(s, q.k, t))[0]); ok(a[0] > .4, `control: by the numbers alone the track gets ${pc(a.slice(0, 1))}`); }
for (const [f, m] of [['74_town_spawn.js', 'leave('], ['74_town_tee.js', 'tee(c, code']]) { const s = src(f); ok(/this\.rdBy\(c\.seed, \d+, X\)/.test(s.slice(s.indexOf('\n  ' + m)).slice(0, 1200)), `asked: Town.${m.split('(')[0]} takes its road by it`); }
// 5. flow: the lanes of a road that ends at a village bring no more than its street lets through, together, in the same proportion; 6. wide: and
// no vehicle of the widest circle, while every other road has them
{ const c2 = vm.createContext({ console }); vm.runInContext(VM_FAST + cut(H, 'function hash2(', '\n}') + `\n}
  const RD_CLS = { 1: { ln: 1 }, 3: { ln: 2 } }, RD_VILLAGE = 450, RD_WIDE = .5, CARS_N = { car: 96, car_xl: 40 }, VCLS = { sedan: { top: 50 }, limo: { top: 48, sa: .5 }, suv: { top: 50 } }, Vcls = { name: u => u.id === 'car_xl' ? ['suv', 'suv', 'suv', 'limo'][u.it.vn % 4] : 'sedan' };
  const Settle = { at: () => this.end };\nglobalThis.Y = { hash2, Town: { w: { T: 0 }, ` + ['rdPeak', 'rdSeed'].map(f => cut(S, '  ' + f + '(', '\n')).join('\n') + cut(S, '  rdFlow(', '  rdQ(') + cut(S, '  rdCar(', '  rdAt(') + ' } };', c2);
  const T = c2.Y.Town, P = () => ({ n: 1, x: [0], z: [0] }), hw = { cls: 3 }, q = (end, r, l, p = P()) => { c2.end = end; return T.rdFlow(p, r, l); }, V = { kind: 0 }, C = { kind: 2 }, a = q(V, hw, 0), b = q(V, hw, 1);
  ok(Math.abs(a + b - 450) < 1e-6 && Math.abs(a / b - 1.5) < 1e-9 && q(C, hw, 0) === 900 && q(null, hw, 1) === 600 && q(V, { cls: 1 }, 0) === 12, `flow: a highway brings ${a} + ${b} an hour to a village, ${q(C, hw, 0)} + ${q(C, hw, 1)} to a town`);
  const cars = vil => Array.from({ length: 4000 }, (_, j) => T.rdCar({ sd: 77, ks: ['car', 'car_xl'], vil }, j)), n = L => L.filter(k => k.kind === 'car_xl').length, p = P(); q(V, hw, 0, p);
  const limo = L => L.filter(k => k.kind === 'car_xl' && c2.Y.Town.rdSeed && ((Math.imul(k.seed, 2654435761) >>> 9) % 40) % 4 === 3).length, x = cars(p.vil), y = cars(0);
  ok(!limo(x) && limo(y) > 300 && n(x) > 1000, `wide: ${limo(x)} limousines among 4000 vehicles on the road to a village, ${limo(y)} on another one, ${n(x)} long cars that turn like others stay`); }
console.log(fails ? fails + ' FAILED' : 'ok'); process.exit(fails ? 1 : 0);
