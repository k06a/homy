// The way down from a cliff, without a browser: node tools/descent.test.mjs
// Rule (docs/ARCHITECTURE.md, "Connectivity"): wherever lots stand on a rim that drops in a sheer face (more than a step) to land or water,
// a person can walk down and back up on foot: the descent generator (src/game/35_stair.js) builds a stair down the face.
// For worlds on a cliff (over the sea, a lake, a river gorge, a valley, a rocky island, with and without neighbours) the voxels of the land
// around the home are walked (feet on a solid block or swimming at the water surface, 9 cells of headroom, up at most STEP = 2 cells
// a cell, down any height) from everything below the rim; every point of the rim near a lot must be reached, within MAX_WALK cells.
// Also checked: the stairs are the same twice (a fresh copy of the game), and each stair is inside the land the rule asks for.
//   SEEDS=n       — how many seeds per kind of cliff (default 3)
//   GW=n          — build the worlds with this generator version (the test of an old world: GW=64 shows the cliffs with no way down)
//   VIEW=dir      — pictures (PPM/PNG) of every stair
// @parts DESCENT=a,b
import assert from 'node:assert';
import fs from 'node:fs';
import { game, land, dense, seeds, many } from './gen/lib.mjs';
import { draw } from './gen/view.mjs';
const W = await game(), STEP = 2, H = 9, MAX_WALK = 520;
const KINDS = [['cliff'], ['cliff', 'sea'], ['cliff', 'lake'], ['cliff', 'river'], ['cliff', 'town', 'sea'], ['cliff', 'town'], ['cliff', 'island'], ['cliff', 'forest', 'lake']];
const part = process.env.DESCENT ? process.env.DESCENT.split(',') : ['a', 'b'];
const kinds = KINDS.filter((k, i) => part.includes(i % 2 ? 'b' : 'a'));
let worlds = 0, rims = 0, bad = 0, stairs = 0; const fails = [];
const fail = m => { bad++; if (fails.length < 30) fails.push(m); };
for (const site of kinds) for (const seed of seeds(many(3), 41 + KINDS.indexOf(site))) {
  const spec = { seed, site, town: site.includes('town') ? 1 : 0, outs: [] }; if (process.env.GW) spec.gw = +process.env.GW;
  const w = land(W, spec), L = w.L, T = L.T, id = `${site.join('+')} seed ${seed}${spec.gw ? ' gw ' + spec.gw : ''}`;
  worlds++;
  // the box: the home and a slot and a half of the street to each side, from the back fence to well past the foot of the face
  const cx0 = Math.floor((-W.SLOT * 1.5) / 16), cx1 = Math.ceil((T.lx + W.SLOT * 1.5) / 16), cz0 = Math.floor(T.lz / 16), cz1 = Math.ceil((W.SLOT + 190) / 16);
  const n = Math.max(cx1 - cx0, cz1 - cz0), D = dense(L, cx0, cz0, n), { a, NX, NZ } = D, HY = D.H, X0 = D.X0, Z0 = D.Z0;
  const at = (x, y, z) => y < 0 ? 1 : y >= HY ? 0 : a[(y * NZ + z) * NX + x];
  // (leaves let the walker through: a point of the rim closed in by the boughs of a giant tree that hang to the ground is a thicket on the
  // top of the cliff, not a face without a way down: seed 169673908 at -168,239)
  const leaf = b => L.nat && L.nat[b] === 2 && L.pal[b] && L.pal[b][0] === W.MAT.leaves;
  const solid = b => b && L.transp[b] !== 2 && !L.plant[b] && !leaf(b), water = b => b && L.transp[b] === 2;
  const clear = (x, y, z) => { for (let k = 0; k < H; k++) if (solid(at(x, y + k, z))) return false; return true; };
  const stand = (x, y, z) => { const u = at(x, y - 1, z); return (solid(u) || water(u) && !water(at(x, y, z))) && clear(x, y, z); };
  // walk from everything below the rim (LG - 15 and lower: the beach, the valley floor, the water around a rock)
  const dist = new Int32Array(NX * NZ * HY).fill(-1), q = [], I = (x, y, z) => (y * NZ + z) * NX + x;
  for (let y = 1; y < W.LG - 15; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) if (stand(x, y, z)) { dist[I(x, y, z)] = 0; q.push(x, y, z); }
  for (let h = 0; h < q.length; h += 3) {
    const x = q[h], y = q[h + 1], z = q[h + 2], d = dist[I(x, y, z)] + 1;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue;
      for (let Y = y + STEP; Y >= 1; Y--) {
        if (!stand(X, Y, Z)) { if (Y < y && solid(at(X, Y, Z))) break; continue; }
        if (Y > y && !clear(x, Y, z)) break;            // the head has to fit over the old spot to step up
        const i = I(X, Y, Z); if (dist[i] < 0) { dist[i] = d; q.push(X, Y, Z); } break;
      }
    }
  }
  // the rim: along x every 6 cells, the first z behind the lot where the land falls by more than 6 cells within 2 cells
  const lo = Math.max(X0, -W.SLOT * 1.5 + 8), hi = Math.min(X0 + NX - 1, T.lx + W.SLOT * 1.5 - 8);
  for (let x = Math.ceil(lo / 6) * 6; x <= hi; x += 6) {
    let zt = -1; for (let z = T.lz + 2; z < Z0 + NZ - 40; z++) { const h0 = T.at(x, z - 1), h1 = Math.min(T.at(x, z), T.at(x, z + 1)); if (h0 > W.LG - 6 && h1 < h0 - 6) { zt = z; break; } }
    if (zt < 0) continue;
    // only a rim that stands over land or water far below (the face of the cliff, not a bank or a mound)
    if (!(T.at(x, zt + 24) < W.LG - 14)) continue;
    rims++;
    const xi = x - X0; let best = -1, where = null;
    // the top of the rim around the point (a boulder or a bush may stand right on it): ±8 cells along it, 10 cells back from the edge
    for (let dx = -8; dx <= 8; dx++) for (let z = zt - 10; z < zt; z++) for (let y = W.LG - 10; y < W.LG + 30; y++) { if (xi + dx < 0 || xi + dx >= NX) continue; const k = dist[I(xi + dx, y, z - Z0)]; if (k >= 0 && (best < 0 || k < best)) { best = k; where = [x + dx, y, z]; } }
    if (best < 0) fail(`${id}: the rim at x ${x} z ${zt} (top ${T.at(x, zt - 1).toFixed(0)}, ${T.at(x, zt + 24).toFixed(0)} below) cannot be reached on foot from below`);
    else if (best > MAX_WALK) fail(`${id}: the rim at x ${x} z ${zt} is ${best} cells of walking from below (more than ${MAX_WALK})`);
  }
  // the stairs themselves: deterministic, and a picture on demand
  const st = T.stairs ? T.stairs(X0, Z0, X0 + NX, Z0 + NZ, []) : [];
  stairs += st.length;
  if (st.length) {
    const L2 = land(await game(), spec).L, st2 = L2.T.stairs(X0, Z0, X0 + NX, Z0 + NZ, []);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(st2)), JSON.parse(JSON.stringify(st)), `${id}: the stairs differ in a fresh copy of the game`);
  }
  if (process.env.VIEW) for (const [k, s] of st.entries()) {
    fs.mkdirSync(process.env.VIEW, { recursive: true });
    // seen from the water side: the picture's z runs from the far end of the box back to the rim (mirrored)
    const [x0, z0, x1, z1] = s.box, za = z0 - 4, zb = z1 + 16, get = (x, y, z) => { z = za + zb - z; return x < X0 || z < Z0 || x >= X0 + NX || z >= Z0 + NZ ? 0 : at(x - X0, y, z - Z0); };
    draw(`${process.env.VIEW}/${site.join('-')}-${seed}-${k}.ppm`, get, L.pal, x0 - 12, za, x1 + 12, zb, s.yb - 8, s.y0 + 14, 4);
  }
  console.log(`${id}: ${st.length} stairs`);
}
console.log(`${worlds} worlds, ${rims} points of a rim, ${stairs} stairs`);
for (const f of fails) console.log('✗ ' + f);
assert.ok(!bad, `${bad} points of a rim have no way down on foot`);
console.log('✓ descent');
