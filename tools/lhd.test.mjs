// The driver of everything on wheels sits on the left, behind the wheel: node tools/lhd.test.mjs
// The world drives on the right (docs/ARCHITECTURE.md, "One side of the road"), so every vehicle is left-hand drive. A model's +x is its
// left side (the nose is at high z). Measured for every wheeled vehicle of TOWN_VEH (src/game/74_town.js) and a sample of the looks of
// every class of the car generator (CAR, build/items/71_cars.mjs), against the model as the build draws it. No browser is needed.
//   1. the driver's place (seat 0) is on the left of anybody who sits beside it (or in the middle when nobody does);
//   2. a steering wheel (a part that turns with the steering about the line of travel) is right in front of that place; handlebars (they
//      turn about the upright) are on the middle line of the rider;
//   3. the driver's door (door 0) is on the left side, the door next to it (1) on the right, and so on for the rows behind;
//   4. the taxi goes round a standing thing through the other lane (the left) before it tries the kerb side.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Model, itemDef } from '../build/dsl.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { BUS, PLANE } = await import('../build/items/96_town.mjs'), { CAR, TOW } = await import('../build/items/71_cars.mjs');
const src = fs.readFileSync(path.join(ROOT, 'src/game/74_town.js'), 'utf8'), a = src.indexOf('const TOWN_VEH'), b = src.indexOf('const TOWN_EMO');
const { TRACTOR_TOOL, TRUCK } = await import('../build/items/96_work.mjs');
const VEH = new Function('CAR', 'BUS', 'PLANE', 'TOW', 'TRACTOR_TOOL', 'TRUCK', src.slice(a, b) + '; return TOWN_VEH;')(CAR, BUS, PLANE, TOW, TRACTOR_TOOL, TRUCK);
let bad = 0, seen = 0, wheels = 0; const say = t => { bad++; console.log('✗ ' + t); };
const ALL = Object.entries(VEH).filter(([id, v]) => v.wr && v.seats && v.seats.length && !/^(train|plane|boat)/.test(id)).map(([id, v]) => [id, v]);
for (const c in CAR.body) for (let n = 0; n < 24; n++) { const mk = CAR.make(CAR.look(c, n)); ALL.push([c + '~' + n, mk.veh, { meta: { size: mk.size, slots: mk.slots }, fn: mk.draw }]); }
for (const [id, v, look] of ALL) {
  const def = look || itemDef(id); assert(def, 'no model: ' + id); seen++;
  const m = new Model(id, def.meta); def.fn(m); const W = def.meta.size[0], drv = v.seats[0];
  // 1. nobody sits to the left of the driver in the driver's row
  for (let i = 1; i < v.seats.length; i++) { const s = v.seats[i]; if (Math.abs(s[1] - drv[1]) < 8 && s[0] > drv[0] + .5) say(`${id}: seat ${i} (x ${s[0]}) is on the left of the driver (x ${drv[0]})`); }
  if (drv[0] < 0) say(`${id}: the driver sits on the right (x ${drv[0]})`);
  // 2. the wheel in front of the driver
  let has = 0;
  for (const p of m.parts) { const A = p.anim; if (!A || A.steer == null || !A.p) continue; wheels++; has = 1; const x = A.p[0] - W / 2;
    if (Math.abs(x - drv[0]) > 2.5) say(`${id}: the ${A.axis === 'y' ? 'handlebars are' : 'steering wheel is'} ${x} from the middle, the driver ${drv[0]}`); }
  if (!has && process.env.WHY) console.log(`  (${id}: nothing turns with the steering)`);
  // 3. the doors by their numbers: even ones (the driver's side) on the left, odd ones on the right
  for (const p of m.parts) { const A = p.anim; if (!A || A.d == null || !A.p) continue; const left = A.p[0] > W / 2; if (left !== !(A.d & 1)) say(`${id}: door ${A.d} hinges on the ${left ? 'left' : 'right'} side`); }
}
// 4. the taxi goes round a thing through the other lane first: of the shifts it tries (TAXI_OFF, cells to the left), the left one of each size comes before the right one
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/79_taxi.js'), 'utf8'), m = /const TAXI_OFF = (\[[^\]]+\])/.exec(t); assert(m, 'TAXI_OFF'); const O = JSON.parse(m[1]);
  for (const o of O) if (o < 0 && O.indexOf(-o) > O.indexOf(o)) say(`the taxi tries the kerb side (${o}) before the other lane (${-o})`); if (!(O[0] > 0)) say('the first shift of the taxi is not to the left'); }
console.log(`${seen} vehicles, ${wheels} steering wheels and handlebars`);
if (wheels < seen * .8) say(`only ${wheels} of ${seen} vehicles have a wheel or handlebars that turn`);
if (bad) { console.log(`FAIL: ${bad}`); process.exit(1); }
console.log('OK: every driver sits on the left behind the wheel');
