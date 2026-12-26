// A thing is never set down in a vehicle (Occ.carIn, 71_occ.js) in a Node vm, without a page: node tools/thingcar.test.mjs. Rule of
// docs/ARCHITECTURE.md "Nothing is inside anything".
//  - a box over, under or beside a car is free of it, one that meets its body is not, at any heading;
//  - the same answer as cell by cell (Occ.body), over a sweep of boxes and cars;
//  - whoever sets furniture down in a world that lives asks: the yard of a new world, the player's hand, a piece turned or changed, a camp.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const read = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, Town = { cars: [] }, Nav = { MAN: { hh: 7 } }, Fauna = { list: [] }, Life = {}, Walk = { p: null, w: null };
` + read('71_occ.js') + ';Occ.walkers = () => null; globalThis.X = { Occ, Town };', ctx);
const { Occ, Town } = ctx.X; let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 20) console.log('FAIL', m); } };
const car = (x, y, z, yaw, len = 22, wid = 11.5, ht = 6) => { const u = { x, y, z, yaw, len, wid, ht }; return { kind: 'car', units: [u] }; };
const on = (...c) => { Town.cars.length = 0; Town.cars.push(...c); };
on(car(52.5, 64, 14.5, Math.PI / 2));
ok(Occ.carIn(63, 64, 14, 5, 5, 6), 'the dog house at the bumper of a parked car');
ok(!Occ.carIn(65, 64, 14, 5, 5, 6), 'a cell and a half before it'); ok(!Occ.carIn(50, 71, 12, 5, 5, 6), 'over its roof'); ok(!Occ.carIn(50, 58, 12, 5, 5, 6), 'under it');
ok(!Occ.carIn(50, 64, 21, 5, 5, 6), 'at its side'); ok(Occ.carIn(50, 64, 19, 5, 5, 6), 'in its door');
let s = 7, hit = 0; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 1500; i++) {
  on(car(R() * 40, 60 + R() * 8, R() * 40, R() * 6.3, 8 + R() * 30, 5 + R() * 8, 3 + R() * 8));
  const d = [1 + Math.floor(R() * 14), 1 + Math.floor(R() * 8), 1 + Math.floor(R() * 14)], p = [Math.floor(R() * 40), 56 + Math.floor(R() * 14), Math.floor(R() * 40)];
  let cells = false; for (let a = 0; a < d[0]; a++) for (let b = 0; b < d[1]; b++) for (let c = 0; c < d[2]; c++) cells ||= !!Occ.body(p[0] + a, p[1] + b, p[2] + c);
  const box = !!Occ.carIn(...p, ...d); if (box) hit++; ok(box === cells, `box ${box}, cell by cell ${cells}: ${JSON.stringify([p, d, Town.cars[0].units[0]])}`);
}
ok(hit > 150 && hit < 1350, 'a sweep of both kinds: ' + hit);
for (const [f, k] of [['72_fauna.js', 1], ['70_walk_build.js', 2], ['79_camp.js', 1]]) ok((read(f).match(/canPlace\([^\n]*Occ\.carIn\(/g) || []).length >= k, f + ' sets furniture down without a look at the vehicles');
console.log(`thingcar: ${n - bad} of ${n} right, ${hit} of 1500 boxes meet the car`); if (bad) process.exit(1);
