// Hands on the controls: node tools/grip.test.mjs
// Every vehicle and every mount that somebody steers says where the hands of its driver go (a grip set, src/game/63_grip.js), and
// those points are within the reach of the arms of every person who can sit in that seat: a teenager, a grown-up, a tall one, and a kid
// on what kids ride (PPL.build in build/items/96_town.mjs). The arm of a person is one part from the shoulder; the game turns it to its
// grip and stretches it a little; a body too small slides forward on its seat, at most 1.5 cells (Grip.hold). So: a grip is at least 0.6
// arm lengths from the shoulder (not inside the body), at most 1.3 after the slide (1.45 for a kid), and a grown-up hardly slides (2 voxels at most: the
// controls of the model are where a grown-up has them). The airliner has two pilots, each with a yoke. Mounts also say where the reins end (the bit, the halter);
// a hay cart takes the reins of the horse that pulls it. No browser is needed: the models are drawn here the way the build draws them.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Model, itemDef } from '../build/dsl.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { PPL, BUS, PLANE } = await import('../build/items/96_town.mjs'), { CAR } = await import('../build/items/71_cars.mjs');
const src = fs.readFileSync(path.join(ROOT, 'src/game/74_town.js'), 'utf8'), a = src.indexOf('const TOWN_VEH'), b = src.indexOf('const TOWN_EMO');
const { TOW } = await import('../build/items/71_cars.mjs'), { TRACTOR_TOOL, TRUCK } = await import('../build/items/96_work.mjs');
const VEH = new Function('CAR', 'BUS', 'PLANE', 'TOW', 'TRACTOR_TOOL', 'TRUCK', src.slice(a, b) + '; return TOWN_VEH;')(CAR, BUS, PLANE, TOW, TRACTOR_TOOL, TRUCK);
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/77_plane.js'), 'utf8'), { AIRC } = await import('../build/items/96_town_air.mjs'); new Function('TOWN_VEH', 'AIRC', t.slice(t.indexOf('const planeVeh'), t.indexOf('// (end of the places)')))(VEH, AIRC); }   // the other aircraft
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/79_train.js'), 'utf8'); new Function('TOWN_VEH', 'TOWN_EMO', t.slice(t.indexOf('TOWN_VEH.train_loco'), t.indexOf('const TRAIN_LOOK')))(VEH, {}); }
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/77_ferry.js'), 'utf8'), l = t.split('\n').find(s => s.startsWith('TOWN_VEH.rowboat')); new Function('TOWN_VEH', 'TOWN_EMO', l)(VEH, {}); }
// who drives what (seats beyond 0 that steer too): everything the player can drive (DRIVE_TOP in src/game/78_drive.js), the services, the airliner, the train, the boats
const DRIVEN = { car: [0], combine: [0], tractor_plow: [0], tractor_mower: [0], truck_dump: [0], truck_plow: [0], car_mini: [0], car_van: [0], car_pickup: [0], car_fire: [0], car_bus: [0], tractor: [0], horse: [0], unicorn: [0], camel: [0], cart_hay: [0], bicycle: [0], dragon: [0], motorcycle: [0], quad: [0], golf_cart: [0], kick_scooter: [0], escooter: [0], scooter: [0], plane: [0, 1], plane_prop: [0, 1], plane_sea: [0, 1], train_loco: [0], boat_police: [0], rowboat: [0] };
for (const id in CAR.cat) DRIVEN[id] = [0];
const REINS = ['horse', 'unicorn', 'camel', 'dragon'];
const KIDS = ['bicycle', 'kick_scooter', 'escooter', 'horse', 'unicorn', 'camel', 'quad', 'cart_hay'];   // what the kids of the traffic ride (Town.build)
const REACH = 1.3, SLIDE = 6, KID_REACH = 1.45;   // GRIP_REACH, GRIP_SLIDE × 4 voxels (src/game/63_grip.js); a kid's arms stretch a little more (up to 1.6)
// the grip sets of a model drawn here: from its moving parts (anim.grip, carried by the part's own turn, at rest here) and its body (meta.grip)
const sets = (m, meta) => { const out = []; for (const p of m.parts) if (p.anim && p.anim.grip) out.push(p.anim.grip); for (const s of meta.grip || []) out.push(s); return out; };
let bad = 0; const say = t => { bad++; console.log('✗ ' + t); };
const ALL = Object.keys(DRIVEN).map(id => [id, VEH[id], null]);
for (const c in CAR.body) for (let n = 0; n < 24; n++) { const mk = CAR.make(CAR.look(c, n)); ALL.push([c + '~' + n, mk.veh, { meta: { size: mk.size, slots: mk.slots }, fn: mk.draw }]); }
let worst = 0, worstAt = '';
for (const [id, v, look] of ALL) {
  assert(v && v.seats, 'no seats: ' + id); const def = look || itemDef(id); assert(def, 'no model: ' + id);
  const m = new Model(id, def.meta); def.fn(m); const [W] = def.meta.size, S = sets(m, def.meta);
  for (const n of DRIVEN[id.split('~')[0]] || [0]) {
    // all the points of the seat together, the right hand takes the one furthest to −x, the left one the furthest to +x (Grip.at)
    const all = S.filter(s => (s.n || 0) === n && s.g).flatMap(s => s.g).sort((p, q) => p[0] - q[0]);
    if (all.length < 2) { say(`${id}: seat ${n} has ${all.length} points to hold (wants one for each hand)`); continue; }
    const g = [all[0], all[all.length - 1]];
    const st = v.seats[n];
    for (const [k, B] of PPL.build.entries()) {
      if (!k && !KIDS.includes(id.split('~')[0])) continue;   // a kid drives only these (the player may be a kid anywhere: the arms then stretch further)
      const kid = B.leg < 8, size2 = B.hd + 3, bz = 1 + Math.floor((B.hd - 5) / 2), y0 = v.st != null ? v.st : v.hip - B.leg + (kid ? 2 : 0), Lr = B.body - 2;
      const sh = side => [W / 2 + st[0] + (side ? 5 : -5), y0 + B.leg + B.body - 1, st[1] + bz + 2.5 - size2 / 2];   // 0: the right shoulder (−x), 1: the left one
      // the slide forward that brings both hands within REACH (Grip.hold), at most SLIDE
      let t = 0; for (const side of [0, 1]) { const S = sh(side), w = [g[side][0] - S[0], g[side][1] - S[1], g[side][2] - S[2]], R = REACH * Lr, l2 = w[0] ** 2 + w[1] ** 2 + w[2] ** 2, pp = l2 - w[2] ** 2; if (l2 > R * R) t = Math.max(t, pp < R * R ? w[2] - Math.sqrt(R * R - pp) : w[2]); }
      t = Math.min(t, SLIDE);
      for (const side of [0, 1]) {
        const S = sh(side), p = g[side], r0 = Math.hypot(p[0] - S[0], p[1] - S[1], p[2] - S[2]) / Lr, r = Math.hypot(p[0] - S[0], p[1] - S[1], p[2] - S[2] - t) / Lr, who = ['kid', 'teen', 'adult', 'tall'][k];
        if (r0 < .6) say(`${id}: seat ${n}, ${who}: the ${side ? 'left' : 'right'} hand is only ${r0.toFixed(2)} arm lengths from the shoulder (the controls are in the body)`);
        if (r > (k ? REACH : KID_REACH) + .05) say(`${id}: seat ${n}, ${who}: the ${side ? 'left' : 'right'} hand is ${r0.toFixed(2)} arm lengths from the shoulder, ${r.toFixed(2)} after sliding ${t.toFixed(1)} voxels forward (≤ ${REACH})`);
        if (k >= 2 && t > 2) say(`${id}: seat ${n}, ${who}: a grown-up has to slide ${t.toFixed(1)} voxels to reach (the controls are too far)`);
        if (k === 2 && r0 > worst) { worst = r0; worstAt = id; }
      }
    }
  }
  const base = id.split('~')[0];
  if (REINS.includes(base) && !S.some(s => s.r && s.r.length === 2)) say(`${id}: a mount without the ends of its reins`);
  if (!look) console.log(`${id}: ${S.length} grip set${S.length > 1 ? 's' : ''}${S.some(s => s.r) ? ' + reins' : ''}`);
}
console.log(`the farthest reach of a grown-up before sliding: ${worst.toFixed(2)} arm lengths (${worstAt})`);
assert(!bad, bad + ' grips are wrong');
console.log('✓ every driver of every vehicle and mount has the controls within the reach of both hands');
