// Every key of a constant table that the code reads exists, and every lamp of a vehicle can be drawn: node tools/config.test.mjs
// (no browser: the game in a Node vm, tools/gen/load.mjs)
// Anton's v392 log (2026-12-02): "undefined is not an object (evaluating 't.c')" in Lamps.emit every frame a car reversed at night. The
// reversing lamps' table `rev: {…}` of LAMP had slipped into the end of the comment on the line above (build 378), so LAMP.rev was undefined
// and the one branch that reads it threw. Nothing read it in the tests, so:
// 1. every `NAME.key` read in src/game of a constant table NAME on window.G (all-caps name, data only, no functions) names a key the table
//    has (keys assigned in the code count as defined; ALLOW lists the ones that are switches meant to be absent);
// 2. Lamps.emit draws every combination of lamp bits (head, tail, brake, reverse, turn signals, beacons, the light inside) of a real
//    vehicle, by night and by day, without a throw;
// 3. a camera that has not looked yet answers boxVisible (a guest's first frames).
import { game } from './gen/lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './gen/load.mjs';

const W = await game(), G = W.G;
let bad = 0; const fail = m => { bad++; if (bad <= 30) console.log('✗ ' + m); };
const ALLOW = new Set(['TAXI.land']);   // (a test switch: absent = on, see 79_taxi.js)

// ---- 1. keys of the constant tables ----
const dir = path.join(ROOT, 'src/game'), src = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
let tables = 0, reads = 0;
for (const [n, o] of Object.entries(G)) {
  if (!/^[A-Z][A-Z0-9_]{2,}$/.test(n) || !o || typeof o !== 'object' || Array.isArray(o) || ArrayBuffer.isView(o) || o instanceof Map || o instanceof Set) continue;
  if (Object.values(o).some(v => typeof v === 'function')) continue;   // a module, not a table
  tables++;
  const re = new RegExp('(?<![\\w.$])' + n + '\\.([A-Za-z_$][\\w$]*)\\b', 'g'), set = new RegExp('(?<![\\w.$])' + n + '\\.([A-Za-z_$][\\w$]*)\\s*=(?!=)', 'g');
  const assigned = new Set(); for (const [, s] of src) for (const m of s.matchAll(set)) assigned.add(m[1]);
  for (const [f, s] of src) for (const m of s.matchAll(re)) {
    reads++; const k = m[1];
    if (k in o || assigned.has(k) || ALLOW.has(n + '.' + k)) continue;
    const line = s.slice(0, m.index).split('\n').length; fail(`${f}:${line} reads ${n}.${k}, which ${n} does not have`);
  }
}
console.log(`1. ${tables} constant tables, ${reads} reads of their keys`);

// ---- 2. every lamp of a vehicle ----
{
  const N = G.Net; N.role = 'host'; N.addPlayer({ id: 3, n: 'p3', v: [['car', null, 0, 0, 0, 0, 0]] });
  const pl = N.players.get(3), U = N.units(pl), c = U && U[0];
  if (!c) fail('no vehicle to light');
  else {
    c.x = 10; c.y = 64; c.z = 10; c.yaw = .3; c.units = U; const cam = { eye: [0, 70, 0] }, keep = G.Town.cars; G.Town.cars = [c];
    let n = 0;
    for (const dark of [true, false]) for (const rf of [0, 1]) for (let b = 0; b < 128; b++) {
      G.Lamps.dark = dark; c.rf = rf; c.lt = b & 63; c.dm = b & 64 ? 1 : 0; n++;
      try { G.Lamps.emit(cam); } catch (e) { fail(`Lamps.emit, lamp bits ${b}${dark ? ' at night' : ''}${rf ? ' under a roof' : ''}: ${e.message}`); }
    }
    G.Town.cars = keep; N.players.clear(); N.role = null;
    console.log(`2. Lamps.emit: ${n} lamp states of a car`);
  }
}
// ---- 3. a camera answers before its first look ----
// (Anton's guest device, v392: "undefined is not an object (evaluating 'i[r]')" in Camera.boxVisible ← Circus.tick ← Fest.tick: right after
// joining, the circus asked Walk.cam what it sees before the camera had ever been updated, and its planes were made only by update)
{
  const C = new G.Camera(); let r;
  try { r = C.boxVisible(-1, -1, -1, 1, 1, 1); } catch (e) { fail('a new camera: boxVisible threw ' + e.message); }
  if (r !== true) fail('a new camera that has not looked yet must see everything (got ' + r + ')');
  try { C.update(1.5); if (C.boxVisible(-1, -1, 5, 1, 1, 7) !== true || C.boxVisible(-1, -1, -7, 1, 1, -5) !== false) fail('after update the camera sees ahead and not behind'); } catch (e) { fail('Camera.update threw ' + e.message); }
  console.log('3. a new camera answers boxVisible before and after its first update');
}
console.log(bad ? `✗ ${bad} failures` : '✓ config ok');
process.exit(bad ? 1 : 0);
