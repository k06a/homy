// A way along the streets is one the car can drive (src/game/74_town_spawn.js: Town.rmSharp; docs/ARCHITECTURE.md, "A plan never ends on
// a way others pass along"): node tools/legturn.test.mjs
// A leg of a car that found no stall led at the gate of a town in by one lane and out by the next, 24 cells beside it. No car turns in
// that: it swung out of its way, met the next one that did the same, and the lane behind them stood for half a minute.
//  1. in by one lane and out by the one beside it: too sharp for a car, whatever the shape of the turn between them;
//  2. a turn at a crossing, left or right, is none; 3. a turn back as wide as the turning circle is none, and the same turn is too sharp
//  for a vehicle with a larger circle; 4. round the block and back along the same street is none: the streets are near, the way is long;
//  5. a turn on the spot is one for everybody.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + 'const RM_SWING = 4, Town = {}, Kin = { rmin: c => c.r };\n' + src('74_town_spawn.js') + '\nglobalThis.X = { Town };', ctx);
const { Town } = ctx.X, bad = [], ok = (c, s) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad.push(s); };
// a way through points, a sample a cell
const way = pts => { const x = [], z = []; let left = 0; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], l = Math.hypot(c - a, d - b); let s = left; for (; s < l; s++) { x.push(a + (c - a) * s / l); z.push(b + (d - b) * s / l); } left = s - l; } return { x, z, n: x.length }; };
const arc = (cx, cz, r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + r * Math.cos(t), cz + r * Math.sin(t)]; });
const back = r => way([[0, -100], ...arc(-r, 0, r, 0, Math.PI), [-2 * r, -100]]), car = { r: 20 }, bus = { r: 34 };
ok(Town.rmSharp(back(12), car), 'in by one lane and out by the next, 24 cells beside it, on an arc');
ok(Town.rmSharp(way([[-735, 1215], [-744, 1186], [-753, 1171], [-760, 1161], [-772, 1175], [-767, 1192], [-762, 1207]]), car), 'the same as a wedge (the gate it was found at)');
for (const s of [1, -1]) ok(!Town.rmSharp(way([[0, -100], [0, -8], [2.5 * s, -2.5], [8 * s, 0], [100 * s, 0]]), car), `a turn to the ${s > 0 ? 'left' : 'right'} at a crossing`);
ok(!Town.rmSharp(back(20), car), 'a turn back as wide as its turning circle'); ok(Town.rmSharp(back(20), bus), 'the same one for a vehicle with a larger circle');
ok(!Town.rmSharp(way([[0, 0], [0, 100], [60, 100], [60, 40], [-14, 40], [-14, 0]]), car), 'round the block');
ok(Town.rmSharp(way([[0, 0], [0, 60], [1, 0]]), { r: 2 }), 'a turn on the spot');
// a wide round of a block that comes back beside the way in: a long car drives it, it is far longer than the shortest turn back; the same
// two lanes with a round shorter than that are not for it
const long = { r: 54 };
const round = (w, u) => way([[0, -100], [0, 0], [(u - w) / 2, 80], ...arc(-w / 2, 80, u / 2, 0, Math.PI), [-w, 0], [-w, -100]]);
ok(!Town.rmSharp(round(90, 112), long), 'round a block and back by the lane beside, for a long car');
ok(Town.rmSharp(back(30), long), 'the same lanes joined by a turn half its circle');
if (bad.length) { console.log(`${bad.length} failed`); process.exit(1); } console.log('OK');
