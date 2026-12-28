// The front door of a village house looks onto the street: the whole world generator (Terr + Settle + Vill + every town grammar) in a Node vm.
// For every house of every village (the ground storey with a door) the test looks straight out of the middle of each of its four sides and
// finds the nearest street, lane, square or footpath within 60° of straight ahead; the door must be on the side that sees one first (10 cells of slack). And a house with a
// porch has its door under the porch. Before gw 37 a fifth of the village houses failed: A.doors took the open piers of a porch for a wall
// and moved the door to the back, and a house faced the side with the most taken cells around it, not the street of its slot (GW=36 shows it).
// A side whose straight way out ends at a fence or a wall does not count: the door does not open onto the fence of its own yard (GATE in archDoors).
//   node tools/front.test.mjs            — 12 seeds (the seeds of corridor.test.mjs); GW=n another generator version, SEEDS=a,b,c others
//   node tools/front.test.mjs list       — the same, every house with its door away from the street printed
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, fakeLand } from './doors.test.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cmd = process.argv[2] || 'test';
const X = load(), SM = X.SM, GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
const MAX = +(process.env.MAX || (GW >= 37 ? .005 : 1));   // the share of houses that may fail (a house squeezed between two lanes may look onto both)
const STREET = new Set([SM.ROAD, SM.LINE, SM.PATH, SM.PLAZA, SM.WALK]), SLACK = 10, FAR = 50;
const seeds = (process.env.SEEDS || '20261139,20261140,7,123456,99,20261133,4242,31337,555,8080,2718,161803').split(',').map(Number), SITES = [['town'], ['river'], ['forest'], ['lake']];
let houses = 0, bad = 0, porch = 0, pbad = 0, vills = 0; const t0 = performance.now();
for (const [n, seed] of seeds.entries()) {
  const T = new X.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
  for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
    const s = X.Settle.cell(T, gx, gz).s; if (!s || s.kind) continue; vills++;
    const P = X.Settle.plan(L, s), S = P.S, m = P.m;
    const fence = (x, z) => P.boxes.some(q => q[1] <= 1 && q[4] >= q[1] + 1 && x >= q[0] && x <= q[3] && z >= q[2] && z <= q[5]);
    // how far the nearest street is from the middle of each side of v, looking out of that side within 60° of straight ahead (a street that
    // runs slanting past the corner counts for both sides it is in front of), FAR + 1: none
    const look = v => {
      const mx = (v.x0 + v.x1) / 2, mz = (v.z0 + v.z1) / 2, F = [[mx, v.z0 - .5, 0, -1], [v.x1 + .5, mz, 1, 0], [mx, v.z1 + .5, 0, 1], [v.x0 - .5, mz, -1, 0]], ds = [FAR + 1, FAR + 1, FAR + 1, FAR + 1];
      for (let z = v.z0 - FAR; z <= v.z1 + FAR; z++) for (let x = v.x0 - FAR; x <= v.x1 + FAR; x++) {
        const lx = x - P.ox, lz = z - P.oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S || !STREET.has(m[lz * S + lx])) continue;
        for (let d = 0; d < 4; d++) { const [fx, fz, nx, nz] = F[d], dx = x - fx, dz = z - fz, l = Math.hypot(dx, dz), a = dx * nx + dz * nz; if (a > 0 && a >= .5 * l && l < ds[d]) ds[d] = l; }
      }
      for (let d = 0; d < 4; d++) { const [fx, fz, nx, nz] = F[d];
        for (let k = 1; k <= FAR; k++) { const x = Math.floor(fx + nx * k), z = Math.floor(fz + nz * k), lx = x - P.ox, lz = z - P.oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S || STREET.has(m[lz * S + lx])) break; if (fence(x, z)) { ds[d] = FAR + 1; break; } } }
      return ds.map(Math.round);
    };
    for (const b of P.bld) {
      if (b.out) continue;   // a building of a garden (a shed, a bath house: 37_estate.js) opens into its garden: gardens.test.mjs
      const v = b.vols.find(w => !w.lo && w.y0 <= 3 && w.door >= 0 && !(w.F && w.F.pr)); if (!v) continue;
      const ds = look(v), near = Math.min(...ds); if (near > FAR) continue;
      houses++;
      if (ds[v.door] > near + SLACK) { bad++; if (cmd === 'list') console.log(`  seed ${seed} ${s.name}: house at ${v.x0},${v.z0}..${v.x1},${v.z1} door to side ${v.door}, the street ${ds.map(d => d > FAR ? '-' : d).join(' / ')} cells ahead of sides 0..3${b.src ? ' ' + b.src : ''}`); }
      const pv = b.vols.find(w => w.F && w.F.pr && !w.y0 && w.door >= 0);
      if (pv) { porch++; if (pv.door !== v.door) { pbad++; if (cmd === 'list') console.log(`  seed ${seed} ${s.name}: house at ${v.x0},${v.z0} has its porch on side ${pv.door}, its door on side ${v.door}`); } }
    }
  }
}
const fail = bad > MAX * houses || (GW >= 37 && pbad > 0);
console.log(`${fail ? 'FAILED' : 'ok'}: gw ${GW}, ${vills} villages, ${houses} houses, ${bad} with the door away from the street (${(bad / houses * 100).toFixed(2)} %, at most ${(MAX * 100).toFixed(2)} %), ${pbad} of ${porch} porches without the door`, Math.round((performance.now() - t0) / 1000) + ' s');
process.exit(fail ? 1 : 0);
