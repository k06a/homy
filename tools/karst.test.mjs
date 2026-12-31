// Deep cave systems (src/game/31_terrkarst.js), without a browser: node tools/karst.test.mjs
// (worlds before generator 153: from DEEP_GW on the caves have no end, tools/deep.test.mjs)
// Rules (docs/ARCHITECTURE.md, "Underground"):
//  1. a system is a pure function of the seed and its cell: a fresh copy of the game asked in another order makes the same spheres;
//  2. it stays inside its cell of the grid, inside the world's height and away from the home; every sphere touches the rest (one network);
//  3. in the voxels of the land: a person walks (9 cells of headroom, steps of at most 2 cells, wading) from the mouth at the spring to the
//     floor under the pit and to every chamber; the pit is open to the sky; a chamber with a lake holds water;
//  4. no water of a system hangs: every water cell has water or rock under it and on its four sides;
//  5. the land above is the same with and without the systems (they are carved, the heights never change);
//  6. a lava tube has a skylight that reaches the surface.
//   SEEDS=n   — how many worlds for the voxel checks (default 2)
//   VIEW=dir  — pictures: the plan of each walked system and a section through its pit (PPM)
import assert from 'node:assert';
import fs from 'node:fs';
import { game, land, dense, many } from './gen/lib.mjs';
const W = await game(), W2 = await game(), STEP = 2, H = 9, G = 832;
const spec = seed => ({ seed, site: ['town'], biome: 'meadow', town: 1, outs: [], gw: W.DEEP_GW - 1 });
let systems = 0, spheres = 0, lakes = 0, walked = 0, skies = 0, levels = 0; const fails = [];
const fail = m => { if (fails.length < 30) fails.push(m); };
const all = (T, n) => { const o = []; for (let gz = -n; gz < n; gz++) for (let gx = -n; gx < n; gx++) { const c = T.karst(gx, gz); if (c) o.push([gx, gz, c]); } return o; };
const pick = [];
for (let seed = 1; seed <= (process.env.ONLY ? 0 : 6); seed++) {
  const A = land(W, spec(seed)).L, B = land(W2, spec(seed)).L, TA = A.T, TB = B.T;
  assert.equal(TA.gw, W.DEEP_GW - 1, 'the test worlds are made with the last generator that had single systems');
  // 5. the heights first, on a land that never heard of a system
  const P = []; for (let i = 0; i < 80; i++) P.push([Math.round((W.hash2(i, 1, seed) - .5) * 6000), Math.round((W.hash2(i, 2, seed) - .5) * 6000)]);
  const h0 = P.map(([x, z]) => TA.at(x, z));
  const t0 = Date.now(), SA = all(TA, 4), SB = all(TB, 4).reverse(); if (process.env.VIEW) console.log(`seed ${seed}: ${SA.length} systems, ${Date.now() - t0} ms`);
  P.forEach(([x, z], i) => { if (TA.at(x, z) !== h0[i]) fail(`seed ${seed}: the height at ${x},${z} changed after the systems were made`); });
  if (SA.length !== SB.length) fail(`seed ${seed}: ${SA.length} systems, a fresh game asked backwards made ${SB.length}`);
  for (const [gx, gz, c] of SA) {
    systems++; spheres += c.n.length / 4; levels += c.lv; const id = `seed ${seed} cell ${gx},${gz}`;
    const o = SB.find(e => e[0] === gx && e[1] === gz);
    if (!o || o[2].n.join() !== c.n.join() || o[2].b.join() !== c.b.join()) fail(`${id}: not the same system when asked in another order`);
    if (c.x0 < gx * G || c.z0 < gz * G || c.x1 > (gx + 1) * G || c.z1 > (gz + 1) * G) fail(`${id}: the system leaves its cell`);
    const n = c.n.length / 4;
    for (let i = 0; i < n; i++) {
      const x = c.n[i * 4], y = c.n[i * 4 + 1], z = c.n[i * 4 + 2], r = c.n[i * 4 + 3];
      if (y - r * .55 < 2 || y + r * .5 > W.LSY) fail(`${id}: sphere ${i} leaves the world (y ${y.toFixed(1)}, r ${r.toFixed(1)})`);
      if (Math.hypot(x - TA.lx / 2, z - TA.lz / 2) < 280) fail(`${id}: a sphere under the home`);
    }
    // one network: spheres that overlap, flooded from the last sphere (the mouth)
    const seen = new Uint8Array(n), q = [n - 1]; seen[n - 1] = 1; let cnt = 1;
    while (q.length) { const i = q.pop(); for (let j = 0; j < n; j++) if (!seen[j] && Math.hypot(c.n[i * 4] - c.n[j * 4], c.n[i * 4 + 1] - c.n[j * 4 + 1], c.n[i * 4 + 2] - c.n[j * 4 + 2]) < (c.n[i * 4 + 3] + c.n[j * 4 + 3]) * .8) { seen[j] = 1; cnt++; q.push(j); } }
    if (cnt !== n) fail(`${id}: ${n - cnt} of ${n} spheres are not joined to the mouth`);
    if (!c.pit || c.pit.top - c.pit.y < 14) fail(`${id}: no pit to speak of`);
    if (c.halls.length || c.lv > 1) pick.push([seed, gx, gz, c.halls.length * 10 + c.lv]);
  }
}
assert.ok(systems >= 8 || process.env.ONLY, 'too few systems in six worlds: ' + systems);
// ---- 3, 4: the voxels of a few systems (the richest of the first worlds) ----
const N = many(2), chosen = []; for (const p of pick.sort((a, b) => b[3] - a[3])) { if (chosen.length < N && !chosen.some(c => c[0] === p[0])) chosen.push(p); }
for (const [seed, gx, gz] of process.env.ONLY ? [process.env.ONLY.split(',').map(Number)] : chosen) {
  const L = land(W, spec(seed)).L, T = L.T, c = T.karst(gx, gz), id = `seed ${seed} cell ${gx},${gz}`;
  const cx0 = Math.floor((c.x0 - 20) / 16), cz0 = Math.floor((c.z0 - 20) / 16), n = Math.max(Math.ceil((c.x1 + 20) / 16) - cx0, Math.ceil((c.z1 + 20) / 16) - cz0);
  // only the columns a sphere reaches are made (a column of a mountain with a town near costs a third of a second); the rest of the box is rock
  const need = new Set(); for (let i = 0; i < c.n.length; i += 4) { const r = c.n[i + 3] + 3; for (let z = Math.floor((c.n[i + 2] - r) / 16); z <= Math.floor((c.n[i + 2] + r) / 16); z++) for (let x = Math.floor((c.n[i] - r) / 16); x <= Math.floor((c.n[i] + r) / 16); x++) need.add(x + ',' + z); }
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) need.add((Math.floor(c.ex / 16) + x) + ',' + (Math.floor(c.ez / 16) + z));
  const NX = n * 16, NZ = NX, HY = L.sy, X0 = cx0 * 16, Z0 = cz0 * 16, a = new Uint16Array(NX * NZ * HY).fill(65535), I = (x, y, z) => (y * NZ + z) * NX + x;
  for (const k of need) { const [i, j] = k.split(',').map(Number), D = dense(L, i, j, 1); for (let y = 0; y < HY; y++) for (let z = 0; z < 16; z++) a.set(D.a.subarray((y * 16 + z) * 16, (y * 16 + z) * 16 + 16), I((i - cx0) * 16, y, (j - cz0) * 16 + z)); }
  if (process.env.VIEW) console.log(`${id}: ${need.size} columns, ${c.n.length / 4} spheres, ${c.halls.length} chambers, ${c.lv} horizons`);
  const at = (x, y, z) => y < 0 || x < 0 || z < 0 || x >= NX || z >= NZ ? 1 : y >= HY ? 0 : a[I(x, y, z)];
  const solid = b => b && L.transp[b] !== 2 && !L.plant[b], water = b => b && L.transp[b] === 2;
  const clear = (x, y, z) => { for (let k = 0; k < H; k++) if (solid(at(x, y + k, z))) return false; return true; };
  const stand = (x, y, z) => solid(at(x, y - 1, z)) && clear(x, y, z);
  // the walk from the mouth
  const seen = new Uint8Array(NX * NZ * HY), q = [];
  { const x = c.ex - X0, z = c.ez - Z0; for (let r = 0; r < 12 && !q.length; r++) for (let dz = -r; dz <= r && !q.length; dz++) for (let dx = -r; dx <= r && !q.length; dx++) for (let y = c.ey - 6; y < c.ey + 12; y++) if (stand(x + dx, y, z + dz)) { q.push(x + dx, y, z + dz); seen[I(x + dx, y, z + dz)] = 1; break; } }
  if (!q.length) { fail(`${id}: nowhere to stand at the mouth ${c.ex},${c.ey},${c.ez}`); continue; }
  for (let h = 0; h < q.length; h += 3) {
    const x = q[h], y = q[h + 1], z = q[h + 2];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue;
      for (let Y = Math.min(HY - 1, y + STEP); Y >= 1; Y--) {
        if (stand(X, Y, Z)) { if (!seen[I(X, Y, Z)] && (Y > y ? clear(x, Y, z) : clear(X, y, Z))) { seen[I(X, Y, Z)] = 1; q.push(X, Y, Z); } break; }
      }
    }
  }
  const reach = (wx, wy, wz, r, dyv) => { for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let y = wy - dyv; y <= wy + dyv; y++) { const x = Math.round(wx) - X0 + dx, z = Math.round(wz) - Z0 + dz; if (x >= 0 && z >= 0 && x < NX && z < NZ && y > 0 && y < HY && seen[I(x, y, z)]) return true; } return false; };
  walked++;
  if (process.env.WAY) { const w = c.way, R = []; for (let i = 0; i < w.length; i += 3) R.push(reach(w[i], Math.round(w[i + 1]), w[i + 2], 5, 3)); console.log('way', R.map((r, i) => (r ? '#' : '.') + Math.round(w[i * 3 + 1])).join(' '));
    for (let i = 0; i + 1 < R.length; i++) if (R[i] !== R[i + 1]) { const ax = w[i * 3], ay = w[i * 3 + 1], az = w[i * 3 + 2], bx = w[i * 3 + 3], by = w[i * 3 + 4], bz = w[i * 3 + 5], len = Math.hypot(bx - ax, bz - az); console.log('link', ax, ay.toFixed(1), az, '->', bx, by.toFixed(1), bz);
      for (let wd = -9; wd <= 9; wd++) { let o = String(wd).padStart(4) + ' '; for (let t = -10; t <= len + 10; t++) { const x = Math.round(ax + (bx - ax) * t / len - (bz - az) / len * wd) - X0, z = Math.round(az + (bz - az) * t / len + (bx - ax) / len * wd) - Z0; let ch = ' '; const yl = Math.round(Math.min(ay, by)) - 3, yh = Math.round(Math.max(ay, by)) + 3; for (let y = yh; y >= yl; y--) { if (stand(x, y, z)) { ch = String.fromCharCode((seen[I(x, y, z)] ? 65 : 97) + Math.min(25, Math.max(0, Math.round((y - yl) / 2)))); break; } } o += ch; } console.log(o); } } }
  if (process.env.SLICE) for (const h of c.halls) if (!reach(h.x, h.y, h.z, Math.ceil(h.r), 8)) { console.log('hall', h.x, h.y, h.z, h.r.toFixed(1), h.lake);
    const sx = +(process.env.SX || 0), sz = +(process.env.SZ || 0); for (let z = Math.round(h.z) - Z0 - 34 + sz; z <= Math.round(h.z) - Z0 + 34 + sz; z++) { let o = ''; for (let x = Math.round(h.x) - X0 - 60 + sx; x <= Math.round(h.x) - X0 + 60 + sx; x++) { let ch = '?'; for (let y = h.y + 12; y >= h.y - 14; y--) { const b = at(x, y, z); if (seen[I(x, y + 1, z)]) { ch = 'o'; break; } if (solid(b) && !solid(at(x, y + 1, z)) && !solid(at(x, y + 5, z))) { const d = y + 1 - h.y; ch = water(at(x, y + 1, z)) ? '~' : d < -9 ? 'v' : d > 9 ? '^' : '0123456789'[Math.abs(d)] || '+'; break; } } o += ch === '?' ? ' ' : ch; } console.log(o); } }
  if (process.env.RAMP) for (const [ax, ay, az, bx, by, bz] of c.ramps.filter(r => reach(r[0], Math.round(r[1] - 4), r[2], 6, 4) !== reach(r[3], Math.round(r[4] - 4), r[5], 6, 4)).slice(0, +process.env.RAMP)) { const len = Math.hypot(bx - ax, bz - az), y0 = Math.round(Math.min(ay, by)) - 12, y1 = Math.round(Math.max(ay, by)) + 16; console.log('ramp', ax, ay.toFixed(1), az, '->', bx, by.toFixed(1), bz);
    for (let y = y1; y >= y0; y--) { let o = String(y).padStart(4) + ' '; for (let t = -14; t <= len + 14; t++) { const x = Math.round(ax + (bx - ax) * t / len) - X0, z = Math.round(az + (bz - az) * t / len) - Z0, b = at(x, y, z); o += solid(b) ? 'X' : water(b) ? '~' : seen[I(x, y, z)] ? 'o' : ' '; } console.log(o); } }
  if (process.env.VIEW) { let o = ''; for (let i = 0; i < c.n.length; i += 4) { const w = reach(c.n[i], Math.round(c.n[i + 1] - c.n[i + 3] * .55), c.n[i + 2], 3, 3); o += w ? '#' : '.'; if (!w && o.length > 1 && o[o.length - 2] === '#' || w && o.length > 1 && o[o.length - 2] === '.') { const x = Math.round(c.n[i]) - X0, z = Math.round(c.n[i + 2]) - Z0, fy = Math.round(c.n[i + 1] - c.n[i + 3] * .55); let colm = ''; for (let y = fy - 6; y < fy + 14; y++) colm += solid(at(x, y, z)) ? 'X' : water(at(x, y, z)) ? '~' : seen[I(x, y, z)] ? 'o' : '_'; console.log('  edge at sphere', i / 4, c.n.slice(i, i + 4).map(v => v.toFixed(1)).join(' '), 'b', c.b[i / 4], 'floor', fy, colm, 'prev', c.n.slice(i - 4, i).map(v => v.toFixed(1)).join(' ')); } } console.log(o); }
  if (!reach(c.pit.x, c.pit.y, c.pit.z, 9, 8)) fail(`${id}: no way on foot from the mouth to the foot of the pit at ${c.pit.x},${c.pit.y},${c.pit.z}`);
  for (const h of c.halls) {
    if (!reach(h.x, h.y, h.z, Math.ceil(h.r), 8)) fail(`${id}: no way on foot to the chamber at ${h.x},${h.y},${h.z}`);
    if (h.lake) { lakes++; let wn = 0; for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) for (let y = h.y - 5; y < h.y; y++) if (water(at(Math.round(h.x) - X0 + dx, y, Math.round(h.z) - Z0 + dz))) wn++; if (wn < 20) fail(`${id}: the lake of the chamber at ${h.x},${h.y},${h.z} holds ${wn} cells of water`); }
  }
  // the pit sees the sky
  { const x = Math.round(c.pit.x) - X0, z = Math.round(c.pit.z) - Z0; let open = false; for (let dz = -3; dz <= 3 && !open; dz++) for (let dx = -3; dx <= 3 && !open; dx++) { let ok = true; for (let y = c.pit.y + 6; y < HY; y++) if (solid(at(x + dx, y, z + dz))) { ok = false; break; } open = ok; } if (!open) fail(`${id}: the pit at ${c.pit.x},${c.pit.z} is closed from the sky`); }
  // no hanging water: the water of the system's pools (above the water level of the world, under the ground)
  { let bad = 0, first = '';
    for (let y = W.WL0 + 2; y < HY - 1; y++) for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
      if (!water(a[I(x, y, z)])) continue; let under = false; for (let Y = y + 3; Y < y + 12 && Y < HY; Y++) if (solid(at(x, Y, z))) { under = true; break; } if (!under) continue;   // only water with a roof over it: the system's own
      if (!at(x, y - 1, z) || !at(x + 1, y, z) || !at(x - 1, y, z) || !at(x, y, z + 1) || !at(x, y, z - 1)) { bad++; first = first || `${x + X0},${y},${z + Z0}`; }
    }
    if (bad) fail(`${id}: ${bad} cells of cave water with air under or beside them, the first at ${first}`); }
  if (process.env.VIEW) {
    fs.mkdirSync(process.env.VIEW, { recursive: true });
    // the plan: the depth of the highest cave air under the ground, the walked cells green, water blue
    const top = new Int16Array(NX * NZ); for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { let y = HY - 1; while (y > 0 && !solid(a[I(x, y, z)])) y--; top[z * NX + x] = a[I(x, 0, z)] === 65535 ? Math.round(T.at(x + X0, z + Z0)) : y; }
    let buf = Buffer.alloc(NX * NZ * 3);
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const o = (z * NX + x) * 3, t = top[z * NX + x]; let cav = 0, wt = 0, wk = 0; for (let y = 1; y < t - 1; y++) { const b = a[I(x, y, z)]; if (!b) cav = y; else if (water(b) && y > W.WL0 + 1) wt = 1; if (seen[I(x, y, z)]) wk = 1; }
      const g = 40 + Math.min(200, (t - 40) * .8); buf[o] = g; buf[o + 1] = g; buf[o + 2] = g; if (cav) { buf[o] = 30; buf[o + 1] = wk ? 170 : 60; buf[o + 2] = 40 + cav * .6; } if (wt) { buf[o] = 40; buf[o + 1] = 120; buf[o + 2] = 255; } if (t < W.WL0) { buf[o] = 60; buf[o + 1] = 90; buf[o + 2] = 160; } }
    fs.writeFileSync(`${process.env.VIEW}/karst-${seed}-plan.ppm`, Buffer.concat([Buffer.from(`P6 ${NX} ${NZ} 255\n`), buf]));
    // the section along x through the pit
    const zs = Math.round(c.pit.z) - Z0; buf = Buffer.alloc(NX * HY * 3);
    for (let y = 0; y < HY; y++) for (let x = 0; x < NX; x++) { const o = ((HY - 1 - y) * NX + x) * 3; let col = [150, 200, 240];
      for (const dz of [0, -3, 3, -6, 6]) { const b = at(x, y, zs + dz); if (water(b)) { col = [40, 110, 230]; break; } if (dz === 0 && solid(b)) col = [110, 100, 90]; if (dz !== 0 && !b && solid(at(x, y, zs)) && y < top[(zs + dz) * NX + x]) col = [50, 45, 40]; }
      if (!at(x, y, zs) && y < top[zs * NX + x]) col = seen[I(x, y, zs)] ? [60, 200, 90] : [25, 20, 20];
      buf[o] = col[0]; buf[o + 1] = col[1]; buf[o + 2] = col[2]; }
    fs.writeFileSync(`${process.env.VIEW}/karst-${seed}-section.ppm`, Buffer.concat([Buffer.from(`P6 ${NX} ${HY} 255\n`), buf]));
  }
}
const open = new Set(); let opened = 0;
// ---- 6. skylights among the caves of the old kind ----
for (let seed = 1; seed <= (process.env.ONLY ? 0 : 6); seed++) {
  const L = land(W, { seed, site: ['sea'], biome: 'tropic', town: 0, outs: [], relief: ['volcano', 'cave'] }).L, T = L.T;
  for (const c of T.caves(-1700, -1700, 1700, 1700, [])) {
    if (c.sky) { skies++; const hs = T.at(c.sky[0], c.sky[1]); let top = 0; for (let i = 0; i < c.n.length; i += 4) if (Math.hypot(c.n[i] - c.sky[0], c.n[i + 2] - c.sky[1]) < 3) top = Math.max(top, c.n[i + 1] + c.n[i + 3]); if (top < hs) fail(`seed ${seed}: the skylight at ${c.sky} stops ${Math.round(hs - top)} cells under the ground`);
      // in voxels: under the hole the air runs from the sky down into the tube (one column is made per world: a column costs a third of a second)
      if (!open.has(seed)) { open.add(seed); const x = Math.round(c.sky[0]), z = Math.round(c.sky[1]), D = dense(L, Math.floor(x / 16), Math.floor(z / 16), 1), g = Math.round(hs); let d = 0; while (d < 60 && !D.a[((g + 2 - d) * 16 + (z & 15)) * 16 + (x & 15)]) d++; if (d < 12) fail(`seed ${seed}: the skylight at ${c.sky} is closed ${d - 2} cells under the ground`); else opened++; } }
  }
}
console.log(`karst: ${systems} systems in 6 worlds, ${spheres} spheres, ${(levels / systems).toFixed(1)} horizons each; walked ${walked} (${lakes} lakes); ${skies} skylights`);
if (fails.length) { console.log('✗ karst:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(walked >= 1 && lakes >= 1, 'no system with a lake was walked');
assert.ok(skies >= 1, 'no lava tube with a skylight in six volcano worlds');
assert.ok(opened >= 1 || process.env.ONLY, 'no skylight was checked in voxels');
console.log('✓ karst');
