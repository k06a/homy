// The endless caves (src/game/31_terrkarst_deep.js), without a browser: node tools/deep.test.mjs
// Rules (docs/ARCHITECTURE.md, "The caves have no end"):
//  1. a cell is a pure function of the seed and its place: a fresh copy of the game asked in another order makes the same passages;
//  2. no end: both cells of a border know the same gates, and the cells with rock in them are one network, for as far as the test looks;
//  3. surprises: halls next to each other, also across a border or a corner, are of different kinds, and every kind is met;
//  4. in the voxels: a person walks (9 cells of headroom, steps of at most 2, wading) from a gate of the cell to every other gate, to every
//     hall, up to the open air at every mouth, to the end of every old cave it is tied to and to the foot of the pit;
//  5. the deep is dry under the level of the sea, its water lies in basins: no water has air under or beside it (a fall runs down a wall);
//  6. inside the world, away from the home;
//  7. a way out opens on nobody's ground: not on a field, in a pen or on the way of its flock, under a road, a trail or a giant tree.
//     Under a slab of tilted rock (31_terrcrag.js) there is a room: the passages keep below its floor and none cuts the plate
//   SEEDS=n — how many cells are walked (default 2)   ONLY=seed,gx,gz — this cell alone   VIEW=dir — the plan of a walked cell (PPM)   WHY=1 — where a walk ends
import assert from 'node:assert';
import fs from 'node:fs';
import { game, land, many } from './gen/lib.mjs';
const W = await game(), W2 = await game(), G = 832, STEP = 2, H = 9, N = 3, ONLY = process.env.ONLY && process.env.ONLY.split(',').map(Number);
const spec = seed => ({ seed, site: ['town'], biome: 'meadow', town: 1, outs: [] }), fails = [], fail = m => { if (fails.length < 30) fails.push(m); };
const kinds = new Set(), pick = []; let cells = 0, halls = 0, gates = 0, single = 0, open = 0, outs = 0;
if (!ONLY) { let under = 0; const T = land(W, spec(4310)).L.T;
  for (const c of [T.karst(0, 1), T.karst(-3, -1)]) for (let i = 0; i < c.n.length; i += 4) { const [x, y, z, r] = c.n.slice(i, i + 4); T.at(x, z); if (!T.so) continue; under++; if (y + r * 1.14 > T.sb - 2) fail(`a passage at ${x | 0},${z | 0} cuts into the room under a slab (its top ${y + r * 1.14 | 0}, the ground ${T.sb | 0})`); }
  if (under < 10) fail(`only ${under} spheres of the caves lie under the slabs of seed 4310: choose another place`); }
for (let seed = 1; seed <= (ONLY ? 0 : 3); seed++) {
  const T = land(W, spec(seed)).L.T, U = land(W2, spec(seed)).L.T, C = new Map(), by = new Map(), Q = new Map();
  for (let gz = -N; gz < N; gz++) for (let gx = -N; gx < N; gx++) { const c = T.karst(gx, gz); if (c) C.set(gx + ',' + gz, c); }
  for (const [k, c] of [...C].reverse().filter((_, i) => i % 4 === 0)) { const [gx, gz] = k.split(',').map(Number), o = U.karst(gx, gz); if (!o || o.n.join() !== c.n.join() || o.b.join() !== c.b.join() || JSON.stringify(o.halls) !== JSON.stringify(c.halls)) fail(`seed ${seed} cell ${k}: not the same caves when asked in another order`); }
  for (const [k, c] of C) {
    const [gx, gz] = k.split(',').map(Number), id = `seed ${seed} cell ${k}`; cells++; halls += c.halls.length;
    for (const g of c.gates) { const p = g.x + ',' + g.z; if (!by.has(p)) by.set(p, []); by.get(p).push(k); if (by.get(p).y !== undefined && Math.abs(by.get(p).y - g.y) > 0) fail(`${id}: the two sides of the gate at ${p} differ in height`); by.get(p).y = g.y; }
    for (const h of c.halls) { kinds.add(h.kind); Q.set(Math.floor(h.x / (G / 2)) + ',' + Math.floor(h.z / (G / 2)), h.kind); }
    for (let i = 0; i < c.n.length; i += 4) { const [x, y, z, r] = c.n.slice(i, i + 4); if (y - r * .55 < 2 || y - r * .55 > W.LSY - 10) fail(`${id}: a sphere leaves the world (y ${y})`); if (Math.hypot(x - T.lx / 2, z - T.lz / 2) < 270) fail(`${id}: a passage under the home`); if (x - r < gx * G - 26 || x + r > (gx + 1) * G + 26 || z - r < gz * G - 26 || z + r > (gz + 1) * G + 26) fail(`${id}: a sphere leaves its cell by more than a radius (${x}, ${z}, ${r})`); }
    // a cave opens to the sky only where the ground is nobody's: no field, pen, way of a flock, road, trail or giant tree over the opening
    outs += c.mouths.length; for (let i = 0; i < c.n.length; i += 4) { const [x, y, z, r] = c.n.slice(i, i + 4); if (y + r * 1.14 < T.at(x, z) - 1 || T.lf > 1) continue; open++;   // (the wall of a gorge cuts into a passage by itself; a road goes over it on a bridge)
      const who = T.penNear(x, z, r) ? 'a pen' : T.onField(x, z, 0) ? 'a field' : !T.clear(x, z, r * .5) ? 'a road or a trail' : T.giants(x, z, x, z, []).some(g => Math.hypot(g.x - x, g.z - z) < g.r + r) ? 'a giant tree' : ''; if (who) fail(`${id}: a cave opens at ${x | 0},${z | 0} under ${who}`); }
    pick.push([seed, gx, gz, c.halls.length + c.mouths.length + c.gates.length * .1 + c.lv * .1]);
  }
  for (const [p, l] of by) { const [x, z] = p.split(',').map(Number); gates++; if (l.length < 2 && Math.abs(x) < N * G && Math.abs(z) < N * G) single++; }
  for (const [k, kd] of Q) { const [x, z] = k.split(',').map(Number); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && Q.get((x + dx) + ',' + (z + dz)) === kd) fail(`seed ${seed}: two halls of the kind ${kd} side by side at ${k}`); }
  // one network: flooded from cell to cell through the gates
  let best = 0; const seen = new Set(); for (const k0 of C.keys()) if (!seen.has(k0)) { const q = [k0]; seen.add(k0); for (const k of q) for (const g of C.get(k).gates) for (const o of by.get(g.x + ',' + g.z)) if (!seen.has(o)) { seen.add(o); q.push(o); } best = Math.max(best, q.length); }
  // a thread keeps the cells it looked up last, inside the bytes it is given, and a cell that was let go comes back the same
  if (seed === 1) { const [k0, c0] = C.entries().next().value, [gx, gz] = k0.split(',').map(Number), last = [...C.keys()].pop(), n0 = c0.n.join(), cap = c0.nb * 6; for (const k of C.keys()) T.karst(...k.split(',').map(Number));
    const cut = T.karstFit(cap), left = [...T.kc.values()].filter(Boolean), nb = left.reduce((a, c) => a + c.nb, 0);
    if (!cut || nb > cap || nb !== T.kb) fail(`the cave cells kept weigh ${nb} (counted ${T.kb}), the cap is ${cap}, ${cut} let go`);
    if (!left.includes(C.get(last))) fail('the cell looked up last was let go'); if (left.includes(c0)) fail('the cell looked up longest ago was kept');
    if (T.karst(gx, gz).n.join() !== n0) fail('a cell let go comes back another one'); if (T.karstFit(1e9)) fail('cells were let go though they fit'); }
  if (best < C.size * .85) fail(`seed ${seed}: of ${C.size} cells with caves only ${best} are one network`);
}
if (!ONLY) { if (kinds.size < 12) fail('kinds of halls never met in three worlds: only ' + [...kinds]); if (single > gates * .04) fail(`${single} of ${gates} gates lead nowhere on one side`); }
// ---- 4, 5: the voxels of a few cells (the richest of the first worlds) ----
let walked = 0, goals = 0; const chosen = []; for (const p of pick.sort((a, b) => b[3] - a[3])) if (chosen.length < many(2) && !chosen.some(c => c[0] === p[0])) chosen.push(p);
// cells whose walk once ended: a gorge with lava, a dry gorge, the bank of a brook, a way over a hollow of the land, a basin without a rim, a stair beside a gallery
if (!process.env.SEEDS) chosen.push([1, 1, -1], [3, 0, -2], [1, 1, 0], [2, 1, -1], [1, 1, 2], [3, -3, 1]);
for (const [seed, gx, gz] of ONLY ? [ONLY] : chosen) {
  const L = land(W, spec(seed)).L, T = L.T, c = T.karst(gx, gz), id = `seed ${seed} cell ${gx},${gz}`, X0 = gx * G - 32, Z0 = gz * G - 32, NX = G + 64, t0 = Date.now();
  if (!c) { console.log(id + ': no caves here'); continue; }
  let HY = 0; for (let i = 0; i < c.n.length; i += 4) HY = Math.max(HY, c.n[i + 1] + c.n[i + 3]); HY = Math.min(L.sy, Math.ceil(HY / 16) * 16 + 32);
  const need = new Set(), want = (x, z, r) => { for (let Z = Math.floor((z - r) / 16); Z <= Math.floor((z + r) / 16); Z++) for (let X = Math.floor((x - r) / 16); X <= Math.floor((x + r) / 16); X++) need.add(X + ',' + Z); };
  for (let i = 0; i < c.n.length; i += 4) want(c.n[i], c.n[i + 2], c.n[i + 3] + 3); for (const m of c.mouths) want(m.x, m.z, 24);
  const a = new Uint8Array(NX * NX * HY).fill(1), I = (x, y, z) => (y * NX + z) * NX + x;   // 1 solid, 0 air, 2 water, 4 a plant or another soft thing
  for (const k of need) { const [i, j] = k.split(',').map(Number), ch = L.col(i, j).ch;
    for (let cy = 0; cy < HY / 16; cy++) { const b = ch[cy]; for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const X = i * 16 + x - X0, Z = j * 16 + z - Z0; if (X < 0 || Z < 0 || X >= NX || Z >= NX) continue; const v = typeof b === 'number' ? b : b[(y << 8) | (z << 4) | x]; a[I(X, cy * 16 + y, Z)] = !v ? 0 : L.plant[v] || L.soft && L.soft[v] ? 4 : L.transp[v] === 2 ? 2 : 1; } } }
  const at = (x, y, z) => y < 0 || x < 0 || z < 0 || x >= NX || z >= NX ? 1 : y >= HY ? 0 : a[I(x, y, z)];
  const clear = (x, y, z) => { for (let k = 0; k < H; k++) if (at(x, y + k, z) === 1) return false; return true; }, stand = (x, y, z) => at(x, y - 1, z) === 1 && clear(x, y, z);
  const seen = new Uint8Array(NX * NX * HY), q = [], g0 = c.gates[0];
  for (let r = 0; r < 8 && !q.length; r++) for (let dz = -r; dz <= r && !q.length; dz++) for (let dx = -r; dx <= r && !q.length; dx++) for (let y = g0.y - 4; y < g0.y + 6; y++) if (stand(g0.x - X0 + dx, y, g0.z - Z0 + dz)) { q.push(g0.x - X0 + dx, y, g0.z - Z0 + dz); seen[I(...q)] = 1; break; }
  if (!q.length) { fail(`${id}: nowhere to stand at the gate`); continue; }
  for (let h = 0; h < q.length; h += 3) { const x = q[h], y = q[h + 1], z = q[h + 2];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= NX || Z >= NX) continue;
      for (let Y = Math.min(HY - 1, y + STEP); Y >= 1; Y--) if (stand(X, Y, Z)) { if (!seen[I(X, Y, Z)] && (Y > y ? clear(x, Y, z) : clear(X, y, Z))) { seen[I(X, Y, Z)] = 1; q.push(X, Y, Z); } break; } } }
  const reach = (x, y, z, r, dy) => { x = Math.round(x) - X0; z = Math.round(z) - Z0; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let Y = Math.max(1, y - dy); Y <= Math.min(HY - 1, y + dy); Y++) if (x + dx >= 0 && z + dz >= 0 && x + dx < NX && z + dz < NX && seen[I(x + dx, Y, z + dz)]) return true; return false; };
  const goal = (ok, what, p) => { goals++; if (!ok) fail(`${id}: no way on foot to ${what} at ${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`); };
  for (const g of c.gates) goal(reach(g.x, g.y, g.z, 6, 4), 'the gate', g);
  for (const h of c.halls) goal(reach(h.x, h.y, h.z, 10, 6), 'the hall ' + h.kind, h);
  for (const e of c.ends) goal(reach(e.x, e.y, e.z, 8, 6), 'the end of the old cave', e);
  if (c.pit) goal(reach(c.pit.x, c.pit.y, c.pit.z, 8, 6), 'the foot of the pit', c.pit);
  // where the walk ends: the points of the ways that nobody came to, next to one that somebody did
  if (process.env.WHY) for (const w of c.ways) for (let i = 3; i < w.length; i += 3) { const a = reach(w[i - 3], w[i - 2], w[i - 1], 5, 5), b = reach(w[i], w[i + 1], w[i + 2], 5, 5); if (a !== b) console.log(`  the walk ends between ${w.slice(i - 3, i)} and ${w.slice(i, i + 3)}`); }
  // a mouth: somebody who walked out stands under the open sky
  for (const m of c.mouths) { let open = false; for (let dz = -14; dz <= 14 && !open; dz++) for (let dx = -14; dx <= 14 && !open; dx++) for (let Y = m.y - 6; Y < m.y + 8 && !open; Y++) { const x = Math.round(m.x) - X0 + dx, z = Math.round(m.z) - Z0 + dz; if (Y > 0 && x >= 0 && z >= 0 && x < NX && z < NX && seen[I(x, Y, z)]) { open = true; for (let y = Y; y < HY; y++) if (at(x, y, z) === 1) { open = false; break; } } } goal(open, 'the open air through the mouth (' + m.k + ')', m); }
  // no hanging water under a roof of rock
  const ours = (x, y, z) => { for (let i = 0; i < c.n.length; i += 4) if (Math.abs(c.n[i] - x) < 40 && Math.hypot(c.n[i] - x, c.n[i + 1] - y, c.n[i + 2] - z) < c.n[i + 3] * 1.14 + 1) return true; return false; };
  { let bad = 0, first = ''; for (let i = 0; i < NX * NX * (HY - 14); i++) { if (a[i] !== 2) continue; const y = (i / (NX * NX)) | 0, z = ((i / NX) | 0) % NX, x = i % NX; if (y < 3 || !x || !z || x === NX - 1 || z === NX - 1) continue; let roof = false; for (let Y = y + 3; Y < y + 60 && Y < HY; Y++) if (at(x, Y, z) === 1) { roof = true; break; } if (!roof || y > T.natC(x + X0, z + Z0) - 3 || c.halls.some(h => h.fall && Math.hypot(h.fall.x - x - X0, h.fall.z - z - Z0) < 6)) continue;   // (the water of the rock, not that of a bird bath under a bush)
      if (!ours(x + X0, y, z + Z0)) continue;
      if (!a[i - NX * NX] || !a[i + 1] || !a[i - 1] || !a[i + NX] || !a[i - NX]) { bad++; first = first || `${x + X0},${y},${z + Z0}`; } } if (bad) fail(`${id}: ${bad} cells of cave water with air under or beside them, the first at ${first}`); }
  // a roof too thin to hold falls in: over a cave there are at least four cells of rock, or the open sky (a crust with holes hung stones in the air)
  { let bad = 0, first = ''; for (let i = 0; i < c.n.length; i += 4) { const [x, y, z, r] = c.n.slice(i, i + 4); if (y + r * 1.14 < T.at(x, z) - 26) continue;
      for (let Z = Math.floor(z - r); Z <= z + r; Z++) for (let X = Math.floor(x - r); X <= x + r; X++) { const d2 = (X + .5 - x) ** 2 + (Z + .5 - z) ** 2; if (d2 > r * r) continue; const h = Math.floor(T.at(X, Z)), top = y + Math.sqrt(r * r * 1.3 - d2); if (top < h - 5 || y > h || T.flat > 0 || T.pool || c.halls.some(q => q.kind === 'garden' && Math.hypot(q.x - X, q.z - Z) < q.R + 4)) continue;   // (in a garden lie the trunks that fell in with its vault)
       
        let n = 0; const col = [X - X0, Z - Z0]; while (n < 5 && at(col[0], h - 1 - n, col[1]) === 1) n++; if (n > 0 && n < 4 && !at(col[0], h - 1 - n, col[1]) && !at(col[0], h - 2 - n, col[1]) && !at(col[0], h - 3 - n, col[1])) { bad++; first = first || `${X},${h},${Z}`; } } }
    if (bad) fail(`${id}: over ${bad} columns of a cave the roof is a crust of less than four cells, the first at ${first}`); }
  walked++;
  if (process.env.VIEW) { fs.mkdirSync(process.env.VIEW, { recursive: true }); const buf = Buffer.alloc(NX * NX * 3); for (let z = 0; z < NX; z++) for (let x = 0; x < NX; x++) { const o = (z * NX + x) * 3; let y1 = 0, w = 0; for (let y = 1; y < HY; y++) { if (seen[I(x, y, z)]) y1 = y; if (at(x, y, z) === 2) w = 1; } const air = (() => { for (let y = 4; y < Math.min(HY, 60); y++) if (at(x, y, z) !== 1) return 1; return 0; })(); buf[o] = y1 ? 40 + y1 : air ? 160 : 24; buf[o + 1] = y1 ? 200 - y1 * .5 : air ? 40 : 24; buf[o + 2] = w ? 255 : 40; } fs.writeFileSync(`${process.env.VIEW}/deep-${seed}-${gx}-${gz}.ppm`, Buffer.concat([Buffer.from(`P6 ${NX} ${NX} 255\n`), buf])); console.log(`${id}: ${need.size} columns, ${q.length / 3} cells of floor, halls ${c.halls.map(h => h.kind)}, ${Date.now() - t0} ms`); }
}
console.log(`deep: ${cells} cells in 3 worlds, ${halls} halls of ${kinds.size} kinds, ${gates} gates (${single} one-sided at a shore), ${outs} ways out; walked ${walked} cells to ${goals} places`);
if (fails.length) { console.log('✗ deep:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(walked >= 1 || ONLY);
console.log('✓ deep');
