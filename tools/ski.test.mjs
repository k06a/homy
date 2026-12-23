// The chairlifts of snowy slopes without a browser (src/game/35_ski.js, 77_lift.js): node tools/ski.test.mjs
// Over snowy mountain worlds:
//  1) there are lifts, each a straight line 150…330 cells long climbing 18%…48% on average, the same on a second run of the generator;
//  2) the room of the chairs: all along both lines of the cable (a chair hangs LIFT.hang under it and is 6 cells wide) nothing of the
//     drawn land (ground, rock, trees, a station) is in the space a chair sweeps, the towers and the cable aside;
//  3) the piste beside the line on both sides never rises on the way down and has room over it;
//  4) the stations: level platforms at both ends; the skis lie on the packed snow of the top platform with free room over them.
import { game, land, vox } from './gen/lib.mjs';
const W = await game(), fails = [], bad = (...m) => { fails.push(m.join(' ')); console.log('✗', ...m); };
const { LIFT, Lift } = W, seeds = (process.env.SEEDS || '20261129,777777,4242,31337,8080,1234567,99,2026').split(',').map(Number);
let n = 0;
for (const seed of seeds) {
  const spec = { seed, type: 'north', site: ['mount'], biome: 'snow' }, h = land(W, spec), L = h.L, T = L.T;
  const R = 4000, A = T.lifts(-R, -R, R, R, []), B = new W.Land(seed | 0, h.lot, null, L.opt).T.lifts(-R, -R, R, R, []);
  if (JSON.stringify(A.map(r => [r.x, r.z, r.x2, r.z2, r.S])) !== JSON.stringify(B.map(r => [r.x, r.z, r.x2, r.z2, r.S]))) bad(seed, 'the lifts differ on a second run');
  for (const r of A) {
    n++; const name = `${seed} lift at ${r.x},${r.z}`, gr = (r.y1 - r.y0) / r.D;
    if (!(r.D >= 150 && r.D <= 331)) bad(name, 'length', r.D);
    if (!(gr > .1 && gr < .55)) bad(name, 'grade', gr.toFixed(2));
    // the room of the chairs: both lines, a chair 6 cells wide on the outer side of its line (v 0…6 up, -6…0 down), from its bottom to the cable
    vox(L, Math.floor(r.x), 0, Math.floor(r.z)); const I = L._ski, own = new Set([I.steel, I.dark, I.cable]); let hit = 0, first = null, lo = 1e9;
    for (let u = 0; u <= r.D; u += 1) for (const sd of [1, -1]) for (let v = 0; v <= 6; v += 1) {
      const vv = sd * v, x = Math.floor(r.x + r.dx * u - r.dz * vv), z = Math.floor(r.z + r.dz * u + r.dx * vv), c = W.liftCable(r, u), y0 = Math.ceil(c - LIFT.hang), y1 = Math.floor(c) - 1;
      for (let y = y0; y <= y1; y++) { const id = vox(L, x, y, z); if (id && !own.has(id)) { hit++; if (!first) first = [u, vv, y - y0]; } }
      if (u > LIFT.cut && u < r.D - LIFT.cut) { let g = y0; while (g > 0 && (!vox(L, x, g - 1, z) || own.has(vox(L, x, g - 1, z)))) g--; lo = Math.min(lo, y0 - g); }
    }
    if (hit) bad(name, 'a chair runs into', hit, 'blocks, the first at u', first[0], 'v', first[1], first[2], 'cells over its bottom');
    // the piste on both sides: never rising on the way down from the top apron to the bottom station, and room over it to ski (6 cells;
    // a crown higher up, over the head of a skier, is no matter)
    let dev = 0; for (const sd of [1, -1]) { let up = 0, low = 0, prev = null, at = null;
      /* (to the apron of the top station and onto it, u up to D - 8, short of what stands by the platform: up to world version 136 the piste could stand over the apron, and the skis lay in a pit) */
      for (let u = LIFT.out + 1; u <= r.D - 8; u++) { const x = Math.floor(r.x + r.dx * u - r.dz * 12 * sd), z = Math.floor(r.z + r.dz * u + r.dx * 12 * sd); let y = r.P[sd < 0 ? 0 : 1][u] + 7; while (y > 0 && !vox(L, x, y - 1, z)) y--;
        dev = Math.max(dev, Math.abs(r.P[sd < 0 ? 0 : 1][u] - Math.floor(T.at(x, z)))); if (prev != null && y < prev) { up++; if (!at) at = u; } prev = y; for (let k = 0; k < 6; k++) if (vox(L, x, y + k, z)) { low++; break; } }
      if (up) bad(name, 'the piste on side', sd, 'falls the wrong way', up, 'times, the first at u', at); if (low) bad(name, 'the piste on side', sd, 'has no room over it at', low, 'cells'); }
    // (the generator bounds the mean across the piste by LIFT.dev, here one cell of it is sampled: a few cells more of cross slope)
    if (dev > LIFT.dev + 4) bad(name, 'the piste leaves the land by', dev, 'cells (cut or fill)');
    // the stations and the skis
    for (const [u0, py] of [[0, r.y0], [r.D, r.y1]]) { const x = Math.floor(r.x + r.dx * u0), z = Math.floor(r.z + r.dz * u0); if (vox(L, x, py, z) !== L.B.plank && vox(L, x, py, z) !== L.B.snow) bad(name, 'no platform at u', u0); }
    for (let k = 0; k < 5; k++) { const [x, z] = Lift.rack(r, k); for (let y = r.y1 + 1; y <= r.y1 + 3; y++) if (vox(L, Math.floor(x), y, Math.floor(z))) bad(name, 'the skis', k, 'lie in a block'); if (vox(L, Math.floor(x), r.y1, Math.floor(z)) !== L.B.snow) bad(name, 'the skis', k, 'lie off the snow of the platform'); }
    console.log(`  ${name}: ${r.D.toFixed ? Math.round(r.D) : r.D} cells, ${Math.round(r.y1 - r.y0)} up (${(gr * 100).toFixed(0)}%), ${r.S.length - 2} towers up to ${Math.max(...r.S.slice(1, -1).map(s => s[1] - T.at(r.x + r.dx * s[0], r.z + r.dz * s[0]))).toFixed(0)} cells, the lowest chair ${lo} cells over the ground, the piste within ${dev} cells of the land`);
  }
}
if (n < 4) bad('only', n, 'lifts over', seeds.length, 'snowy worlds');
console.log(fails.length ? `✗ ${fails.length} failures over ${n} lifts` : `✓ ${n} lifts: they climb, the chairs have room, the stations stand`);
process.exit(fails.length ? 1 : 0);
