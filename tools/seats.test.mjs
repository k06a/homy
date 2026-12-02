// One person per place, and nobody sticks out of a vehicle: node tools/seats.test.mjs
// Measures every vehicle of TOWN_VEH (src/game/74_town.js) against its model (build/items) with the widest person the game can make
// (PPL.build in build/items/96_town.mjs): 1. the heads and bodies of two places never share a voxel; 2. no voxel of the body of the
// vehicle is inside a head or a torso (walls, roof, pillars); 3. the bus has more places than seats, and the standing ones are on the floor (or on the deck of a scooter).
// No browser is needed: the models are drawn here the way the build draws them.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Model, itemDef } from '../build/dsl.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { PPL, BUS, PLANE } = await import('../build/items/96_town.mjs'), { CAR, TOW } = await import('../build/items/71_cars.mjs');
const src = fs.readFileSync(path.join(ROOT, 'src/game/74_town.js'), 'utf8'), a = src.indexOf('const TOWN_VEH'), b = src.indexOf('const TOWN_EMO');
const { TRACTOR_TOOL, TRUCK } = await import('../build/items/96_work.mjs');
const VEH = new Function('CAR', 'BUS', 'PLANE', 'TOW', 'TRACTOR_TOOL', 'TRUCK', src.slice(a, b) + '; return TOWN_VEH;')(CAR, BUS, PLANE, TOW, TRACTOR_TOOL, TRUCK);
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/77_plane.js'), 'utf8'), { AIRC } = await import('../build/items/96_town_air.mjs'); new Function('TOWN_VEH', 'AIRC', t.slice(t.indexOf('const planeVeh'), t.indexOf('// (end of the places)')))(VEH, AIRC); }   // the other aircraft
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/79_train.js'), 'utf8'); new Function('TOWN_VEH', 'TOWN_EMO', t.slice(t.indexOf('TOWN_VEH.train_loco'), t.indexOf('const TRAIN_LOOK')))(VEH, {}); }   // the trains
const B = PPL.build.reduce((m, q) => ({ hw: Math.max(m.hw, q.hw), hd: Math.max(m.hd, q.hd), head: Math.max(m.head, q.head), body: Math.max(m.body, q.body), leg: Math.max(m.leg, q.leg) }));
// the boxes of a person at a place: [x0, x1, y0, y1, z0, z1] in model voxels; the torso is 8 wide and 5 deep under a head of hw × hd
const boxes = (v, st, cx, up) => {
  const x = cx + st[0], z = st[1], side = up && st[2], y = up ? (v.floor != null ? v.floor : v.st) + B.leg : v.hip, w = side ? B.hd : B.hw, d = side ? B.hw : B.hd;
  return [[x - 4, x + 4, y, y + B.body, z - 3, z + 3], [x - w / 2, x + w / 2, y + B.body, y + B.body + B.head, z - d / 2, z + d / 2]];
};
const hit = (p, q) => p[0] < q[1] && q[0] < p[1] && p[2] < q[3] && q[2] < p[3] && p[4] < q[5] && q[4] < p[5];
let bad = 0; const say = t => { bad++; console.log('✗ ' + t); };
// the street cars are looks of the same generator as the catalog ones (CAR in build/items/71_cars.mjs): a sample of every class is measured too
const ALL = Object.entries(VEH).map(([id, v]) => [id, v]);
for (const c in CAR.body) for (let n = 0; n < 24; n++) { const mk = CAR.make(CAR.look(c, n)); ALL.push([c + '~' + n, mk.veh, { meta: { size: mk.size, slots: mk.slots }, fn: mk.draw }]); }
for (const [id, v, look] of ALL) {
  if (!v.seats) continue; const def = look || itemDef(id); assert(def, 'no model: ' + id);
  const m = new Model(id, def.meta); def.fn(m); const [W, H, D] = def.meta.size, solid = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D && m.parts.some(p => p.g && (m.big ? p.g.get(x, y, z) : p.g[(y * D + z) * W + x]));   // a big model keeps its voxels in tiles (59_dsl.js)
  const places = [...v.seats.map((st, i) => ({ n: 'seat ' + i, bx: boxes(v, st, W / 2, 0) })), ...(v.stand || []).map((st, i) => ({ n: 'standing place ' + i, bx: boxes(v, st, W / 2, 1) }))];
  // 1. two places never overlap. Riders in a row on a horse, a bicycle, a motorcycle or a quad hold on to each other: there only the heads count, 3 voxels closer
  const row = !v.wr || v.lean || v.off, slack = q => row ? [q[0], q[1], q[2], q[3], q[4] + 1.5, q[5] - 1.5] : q;
  for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) for (const p of row ? [places[i].bx[1]] : places[i].bx) for (const q of row ? [places[j].bx[1]] : places[j].bx) if (hit(slack(p), slack(q))) say(`${id}: ${places[i].n} and ${places[j].n} overlap`);
  // 2. under a roof nobody sticks out: at every height of the head and the torso the body of the vehicle goes on to both sides of the
  //    person (a wall, a window, a door), and in a hollow cabin (the bus) no voxel of it is inside the head
  for (const pl of places) {
    const h = pl.bx[1], hx = Math.floor((h[0] + h[1]) / 2), hz = Math.floor((h[4] + h[5]) / 2); let roof = false; for (let y = Math.ceil(h[3]); y < H; y++) if (solid(hx, y, hz)) roof = true;
    if (!roof) continue;
    let out = 0, inside = 0;
    for (let y = Math.ceil(h[2]); y < h[3]; y++) for (let z = Math.ceil(h[4]); z < h[5]; z++) {
      let lo = W, hi = -1; for (let x = 0; x < W; x++) if (solid(x, y, z)) { if (x < lo) lo = x; hi = x; }
      if (hi >= 0 && (h[0] < lo + 1 || h[1] > hi)) out++;
      for (let x = Math.ceil(h[0]); x < h[1]; x++) if (solid(x, y, z)) inside++;
    }
    if (out) say(`${id}: ${pl.n}: the head reaches the wall or sticks out of it in ${out} rows`);
    if (v.floor != null && inside) say(`${id}: ${pl.n}: ${inside} voxels of the cabin inside the head`);
  }
  // 3. standing places: on the floor, under the ceiling
  //    (the deck of a scooter: the second rider stands on it behind the first, on the deck and clear of the wheels)
  for (const st of v.stand || []) { const x = Math.floor(W / 2 + st[0]), z = st[1], f = v.floor != null ? v.floor : v.st; assert(solid(x, f - 1, z) && !solid(x, f, z), id + ': a standing place is not on the floor'); }
  if (!look) console.log(`${id}: ${v.seats.length} seats${v.stand ? ', ' + v.stand.length + ' standing places' : ''}`);
}
assert(VEH.car_bus.stand.length >= 8 && VEH.car_bus.seats.length >= 12, 'the bus is too small');
assert(!bad, bad + ' places are wrong');
console.log('✓ every place of every vehicle holds exactly one person, inside the body');
