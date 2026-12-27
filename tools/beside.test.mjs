// Whoever stands at the nose of a vehicle (Occ.beside, 71_occ.js) as a unit test in a Node vm: node tools/beside.test.mjs.
// Rule of docs/ARCHITECTURE.md "A driver sees the people and the vehicles, whoever called it": a car is a box, not a disc.
//  - three places of the world 20261139 where a taxi stood for good before somebody it would have passed clear of (a cart, a crate, a person
//    beside the road), took it for a wall and planned its way round nothing;
//  - whoever stands clear beside the strip the body covers, near or far, on either side, slows nobody, whatever the length of the vehicle;
//  - whoever is in the strip is stopped for, and named; close beside the strip: passed slowly, never stood for;
//  - the strip bends with the way, and starts at the nose;
//  - whoever comes across is waited for, whoever is behind the nose is not.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = fs.readFileSync(new URL('../src/game/71_occ.js', import.meta.url), 'utf8'), ctx = vm.createContext({ console, performance });
vm.runInContext(VM_FAST + `const clamp = (v, a, b) => v < a ? a : v > b ? b : v, Town = { cars: [], isSolidProp: o => !!o.prop }, Nav = { bodies: [] }, Walk = {}, Kin = {};
` + src + '\n;globalThis.T = { Occ, Town, Nav };', ctx);
const { Occ, Town, Nav } = ctx.T; let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 30) console.log('FAIL', m); } };
const KIND = { car: [23.5, 11.5], bus: [59, 14.5], tractor: [20, 11], bike: [9, 3] };
const car = (k, x, z, yaw, v = 0) => ({ kind: k, x, z, y: 0, yaw, v, len: KIND[k][0], wid: KIND[k][1], units: [{}] });
const look = (c, vt, ...who) => { Town.cars = [c]; Nav.bodies = who.map(([x, z, r = 1.1, vx = 0, vz = 0, box]) => { const o = { x, z, y: 0, vx, vz, ...box }; return { o, x, z, y: 0, r, fix: !vx && !vz }; }); const u = Occ.beside(c, vt); return [u, Occ.bw && Nav.bodies.findIndex(b => b.o === Occ.bw)]; };
// ---- where the taxi stood ----
for (const [what, x, z, yaw, vt, q] of [['a cart', -322, 1999, 2.91, 57.6, [-331, 1989, 2.5]], ['a crate', -2161, 1037, .91, 124.3, [-2150, 1035, 1]], ['a person', -330, 2029, 2.86, 68.7, [-321, 2028]]]) {
  const [u, who] = look(car('car', x, z, yaw), vt, q); ok(u === vt && who === null, `${what} beside the road holds the taxi: ${u.toFixed(1)} of ${vt}`); }
// ---- clear, in the strip, close: for every kind, heading, side and distance ----
for (const k in KIND) for (const yaw of [0, .7, 2.9, -1.4]) for (const sd of [-1, 1]) for (const e of [.5, 3, 10, 25]) {
  const [L, W] = KIND[k], c = car(k, 100, -40, yaw, 10), at = (a, q) => [100 + Math.sin(yaw) * a + Math.cos(yaw) * q, -40 + Math.cos(yaw) * a - Math.sin(yaw) * q], tag = `${k} ${yaw} ${sd} ${e}`;
  ok(look(c, 30, at(L / 2 + e, sd * (W / 2 + 2.3)))[0] === 30, 'clear beside the strip: ' + tag);
  const [u, who] = look(c, 30, at(L / 2 + e, sd * W * .4)); ok(who === 0 && u <= Math.max(0, e - 1) / .8 + .01, `in the strip: ${tag} ${u}`); if (e < 1) ok(u === 0, 'at the bumper: ' + tag);
  const [p] = look(c, 30, at(L / 2 + e, sd * (W / 2 + 1.5))); ok(p >= 3 && (e > 3 || p < 30), `close beside the strip, passed slowly: ${tag} ${p}`);
  ok(look(c, 30, at(L / 2 - e, sd * (W / 2 + .5)))[1] === null, 'behind the nose: ' + tag); }
// ---- the way bends: the strip bends with it, and starts at the nose all the same ----
{ const c = car('car', 0, 0, 0, 5), bend = sg => ({ L: 400, at: t => { const a = t / 60; return [sg * 60 * (1 - Math.cos(a)), 60 * Math.sin(a), sg * a]; } }), on = (W, q) => { Town.cars = [c]; Nav.bodies = [{ o: { x: q[0], z: q[1], y: 0 }, x: q[0], z: q[1], y: 0, r: 1.1, fix: true }]; Occ.beside(c, 60, W, 0); return !!Occ.bw; };
  const at = [13, 36], no = [-13, 36], nose = [5, 13]; ok(on(bend(1), at) && !on(bend(-1), at), 'on the side it bends to'); ok(!on(bend(1), no) && on(bend(-1), no), 'on the other side'); ok(!on(null, at) && !on(null, no), 'beside a straight one');
  ok(on(bend(1), nose) && on(bend(-1), nose), 'at the nose, whatever way it bends'); }
// ---- a long thing lying along the road is as wide as it is, not as long; lying across, it is in the way ----
for (const yaw of [0, .9, -2]) { const c = car('car', 0, 0, yaw, 10), at = [Math.sin(yaw) * 20 + Math.cos(yaw) * 9.5, Math.cos(yaw) * 20 - Math.sin(yaw) * 9.5], cart = a => [...at, 5.6, 0, 0, { yaw: yaw + a, len: 11, wid: 5 }];
  ok(look(c, 30, cart(0))[1] === null, 'a cart along the kerb'); ok(look(c, 30, cart(Math.PI))[1] === null, 'and turned about'); ok(look(c, 30, cart(Math.PI / 2))[1] === 0, 'a cart across'); }
// ---- a thing at the kerb that stands in the strip by a hand's breadth is passed at a walk, one well in it is stopped for; a person in it is waited for ----
for (const [q, prop, lo, hi] of [[5.75 + 5.1 - .1, 1, 3, 25], [5.75 + 5.1 - .9, 1, 3, 25], [5.75 + 5.1 - 2.5, 1, 0, 1], [5.75 + 5.1 - .1, 0, 0, 1]]) { const [u, who] = look(car('car', 0, 0, 0, 2), 30, [q, 15, 5.1, 0, 0, { prop, yaw: 0, len: 6, wid: 10.2 }]); ok(who === 0 && u >= lo && u <= hi, `a ${prop ? 'thing' : 'body'} ${(10.85 - q).toFixed(1)} in the strip: ${u.toFixed(1)}`); }
// ---- on the move ----
ok(look(car('car', 0, 0, 0, 10), 20, [-11, 18, 1.1, 14, 0])[1] === 0, 'one that comes across into the strip is waited for'); ok(look(car('car', 0, 0, 0, 10), 20, [-11, 18, 1.1, -14, 0])[1] === null, 'one that walks away is not');
ok(look(car('car', 0, 0, 0, 10), 20, [3, 40], [2, 16])[1] === 1, 'the one it slows down for the most is named');
{ const c = car('car', 0, 0, 0, 10), o = car('bus', 0, 60, 0); Town.cars = [c, o]; Nav.bodies = []; ok(Occ.beside(c, 20) === 20 && !Occ.bw, 'the vehicles are the look of Pilot.cars'); }
console.log(bad ? `beside: ${bad} of ${n} FAILED` : `ok: beside, ${n} checks`); process.exit(bad ? 1 : 0);
