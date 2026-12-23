// The rings of one family of makers keep their order on every screen: node tools/rings.test.mjs
// Whatever makes bodies around the player asks Sim.visR(size, k) for its circles: within one it is seen, within the next it is made,
// beyond a third it is dropped. Each is the horizon of sight of a body of that size (Vis.far), bounded by k simulation radii. The
// bound was the only thing that told the circles of a family apart, and it is reached only on a large screen: on every other one the
// three were one circle. A car of a road's stream, made between "seen" and "made", was never made (tools/rdfar.test.mjs, part 2), and
// a car made at a circle was dropped at the same circle.
// Rule (docs/ARCHITECTURE.md, "One law of sight"): a greater k is a greater circle on every screen, SIM_RING cells a unit of k.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { game } from './gen/load.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = await game(), Sim = W.G.Sim, Vis = W.G.Vis, RDFAR = W.G.RDFAR;
assert.ok(Sim && typeof Sim.visR === 'function' && Vis && RDFAR, 'the game gives Sim.visR, Vis and RDFAR to the test');
const k0 = Vis.k; let n = 0;
// the screens: a test window 300 pixels high (Vis.k 167), a phone, a laptop, a large screen
for (const k of [167, 420, 800, 1500, 4000]) {
  Vis.k = k;
  for (const s of [4, 8, 10, 22, 40]) {
    let last = 0;
    for (const q of [1.2, 1.9, 2.5, 3, 3.6, 8.2, 30, 32, 36, 37, 40, 41, 42, 43, 44, 48, 56]) {
      const r = Sim.visR(s, q); n++;
      assert.ok(r > last, `Vis.k ${k}, size ${s}: the circle of k ${q} (${r.toFixed(0)}) is not beyond the one before (${last.toFixed(0)})`);
      assert.ok(r <= Sim.R * q + 1e-6, `Vis.k ${k}, size ${s}, k ${q}: ${r.toFixed(0)} is beyond ${q} simulation radii`);
      assert.ok(r >= Math.min(Vis.far(s), Sim.R * q) - 1e-6, `Vis.k ${k}, size ${s}, k ${q}: ${r.toFixed(0)} is short of the horizon`);
      last = r;
    }
  }
  // the stream of a road: made between "seen" and the circle of the living, in a rim at least as wide as the band where the far look
  // of the car is still shown (RDFAR.hys); and dropped beyond where it is made
  const see = Sim.visR(10, 32), R = Sim.visR(10, 44), drop = Sim.visR(10, 48);
  assert.ok(R - see >= RDFAR.hys, `Vis.k ${k}: a car of the stream is made in a rim ${(R - see).toFixed(0)} cells wide, its far look is shown for ${RDFAR.hys}`);
  assert.ok(drop > R, `Vis.k ${k}: a car of a route is dropped at ${drop.toFixed(0)}, where it is made (${R.toFixed(0)})`);
}
Vis.k = k0;
// and the makers of the stream ask the law for those very circles
const src = fs.readFileSync(path.join(ROOT, 'src/game/74_town_spawn.js'), 'utf8'), far = fs.readFileSync(path.join(ROOT, 'src/game/74_town_far.js'), 'utf8'), town = fs.readFileSync(path.join(ROOT, 'src/game/74_town.js'), 'utf8');
assert.ok(/R = E \? E\.r : Sim\.visR\(10, 44\), see = Sim\.visR\(10, 32\)/.test(src), 'Town.rdTraffic makes between Sim.visR(10, 32) and Sim.visR(10, 44)');
assert.ok(/Rin = E \? E\.r : Sim\.visR\(10, 44\)/.test(far), 'RdFar hides its look inside Sim.visR(10, 44)');
assert.ok(/Sim\.visR\(10, c\.mode === 'route' \? 48/.test(town), 'a car of a route is dropped beyond Sim.visR(10, 48)');
console.log('rings: ok, ' + n + ' circles in order on five screens; the stream of a road has its rim');
