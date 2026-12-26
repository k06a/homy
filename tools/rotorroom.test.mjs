// Where a helicopter may set down (Rotor.room, 78_rotor.js) in a Node vm, without a page: node tools/rotorroom.test.mjs. Rule of
// docs/ARCHITECTURE.md "A landing place is measured with the machine that lands".
//  - open ground: room; a thing under the skids, a crown that only the rotor meets, a mast at the tail: none;
//  - what is lower than the part of the body over it, or out of reach, does not matter;
//  - wherever there is room, the machine comes down to the ground at every heading (Rotor.step: the physics itself), and a place that was
//    judged by its skids alone lets the rotor sit on the crown.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const src = fs.readFileSync(new URL('../src/game/78_rotor.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const B = [], Walk = { w: { solid: (x, y, z) => y < 0 || B.some(b => x >= b[0] && x < b[1] && y >= b[2] && y < b[3] && z >= b[4] && z < b[5]) } }, Town = { loaded: () => true }, Ground = { land: () => 0, road: () => 0, hit: (w, x, z, y0, y1) => { for (let y = y0; y < y1; y++) if (w.solid(x, y, z)) return y; return -1; } };
` + src + ';globalThis.T = { Rotor, ROTOR, B };', ctx);
const { Rotor, B } = ctx.T; let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 20) console.log('FAIL', m); } };
const H = () => ({ x: 0, y: 25, z: 0, yaw: 0, rad: 24, ht: 15 }), room = (...b) => { B.length = 0; B.push(...b); return Rotor.room(H(), 0, 0, 0, 30); };
// the machine let down over the middle, turned to yaw: the height at which it stops
const down = yaw => { const h = Rotor.init(Object.assign(H(), { yaw })); h.yaw = yaw; for (let i = 0; i < 900 && !(h.gnd && i > 30); i++) { h.in.col = h.vy < -8 ? 1 : .55; Rotor.step(h, 1 / 30); } return h.y; };
const lowest = () => { let m = 0; for (let k = 0; k < 24; k++) m = Math.max(m, down(k / 24 * Math.PI * 2)); return m; };
ok(room(), 'open ground'); ok(lowest() < 1, 'down on open ground');
ok(!room([-2, 2, 0, 3, 5, 8]), 'a box under the skids');
const crown = [[-6, 6, 8, 16, 15, 26]]; ok(!room(...crown), 'a crown beside the place, under the rotor');
{ const y = lowest(); ok(y > 1, 'the rotor does sit on that crown: ' + y); }
ok(!room([0, 1, 0, 40, -24, -23]), 'a mast at the tail'); ok(!room([20, 23, 26, 30, 0, 3]), 'a wire on the way down');
ok(room([-3, 3, 0, 4, 21, 27]), 'a hedge under the tail and the rotor'); ok(room([-20, 20, 0, 60, 32, 40]), 'a tower out of reach');
// a sweep of things around the place: where there is room, every heading comes down
let s = 7, free = 0; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 60; i++) {
  const b = []; for (let k = 0; k < 3; k++) { const a = R() * 6.28, r = 14 + R() * 40, x = Math.round(Math.sin(a) * r), z = Math.round(Math.cos(a) * r), y = Math.round(R() * 14), w = 3 + Math.round(R() * 5); b.push([x - w, x + w, y, y + 3 + Math.round(R() * 14), z - w, z + w]); }
  if (room(...b)) { free++; const y = lowest(); ok(y < 1, 'room, but it stops at ' + y.toFixed(1) + ' ' + JSON.stringify(b)); }
}
ok(free >= 8, 'places with room in the sweep: ' + free);
console.log(`rotorroom: ${n - bad} of ${n} right, ${free} of 60 places with room`); if (bad) process.exit(1);
