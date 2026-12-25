// What stands in a yard leaves the way from the gate to the door: node tools/yardway.test.mjs      (no build, no browser)
// A house one reaches from its street needs a door that opens, and the ground before it free: the leaves of a yard gate, a fence, a
// board or the stairs of a house on stilts are walls to the feet like any other. Two kinds of building shut themselves in by their own
// parts: the open leaves of the gate of a kampong yard stood against the foot of the stairs, and the fence of a farm ran through its
// barn with a board before the door. Rule: docs/ARCHITECTURE.md "Doors face their street" (GATE_BACK_GW, FARM_GATE_GW). The bot of the
// critic (tools/critics/homes.mjs) walks every building of the settlements round the places where it was seen.
// GW=143 node tools/yardway.test.mjs shows the worlds before the rule (the test fails there).
import assert from 'node:assert';
import { game } from './gen/load.mjs';
import { world, Critic } from './critics/lib.mjs';
import { run } from './critics/homes.mjs';
const W = await game(), gw = process.env.GW && +process.env.GW;
let n = 0; const bad = [];
for (const [seed, x, z, what] of [[987654321, -2872, -2669, 'houses on stilts in fenced yards'], [987654321, 654, -356, 'a farm in a town']]) {
  const K = world(W, seed, gw ? { spec: { gw } } : {}), C = new Critic('homes');
  run(K, C, { gx: Math.floor(x / K.ST), gz: Math.floor(z / K.ST), r: 0, home: false });
  n += C.units.buildings || 0; for (const f of C.worst('home.shut', 20)) bad.push(`${what}, seed ${seed} at ${f.x},${f.z}: ${f.msg}`);
}
assert.ok(n > 40, `the settlements of the places are there: ${n} buildings`);
assert.deepEqual(bad, [], 'every building is entered from the street');
console.log(`yardway: ok, ${n} buildings entered from their streets`);
