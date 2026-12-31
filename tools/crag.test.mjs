// Crags (31_terrcrag.js, CRAG_GW): lone mountains on calm plains and slabs of tilted rock standing out of the ground.
// @parts PART=law,voxels
// node tools/crag.test.mjs   (PART=law | voxels, SEEDS=n)
//  law     1. the crags of a world are the same in a fresh game asked in another order, and the land on them is the same at every scale's asking;
//          2. a crag is unexpected: the land around it, without it, is a plain (its rise is many times the relief of its surroundings), two of
//             a kind never stand in neighbouring cells, none stands by the home, on the street, or in a swamp;
//          3. no settlement is founded on one; a world of an older generator has none;
//  voxels  4. nothing of a slab hangs in the air: every cell of it is joined to the ground through rock; under its front there is room for a
//             person, and its back is a slope from the ground to the crest; the far tile keeps the same room under it;
//             the wood stops short of a crag, no giant tree stands over one, nothing grows or is dug on a slab;
//  both    5. every kind really occurs.
import assert from 'node:assert';
import { game, land, dense, many } from './gen/lib.mjs';
const PART = process.env.PART || '', W = await game(), W2 = await game(), GW = W.GENV.gw, G = 1200;
const fails = [], fail = m => { if (fails.length < 20) fails.push(m); }, seen = { dome: 0, horn: 0, butte: 0, tower: 0, slab: 0 };
const all = (T, R, rev) => { const m = new Map(); for (let a = -R; a < R; a++) for (let b = -R; b < R; b++) for (const f of T.forms(rev ? -1 - b : b, rev ? -1 - a : a)) if (f.t > 4) m.set(f.x + ',' + f.z, f); return [...m.values()].sort((p, q) => p.x - q.x || p.z - q.z); };
const desc = f => [f.t, f.k, f.x, f.z, f.R.toFixed(2), f.ax.toFixed(4), (f.S || [f.a, f.b, f.H]).map(v => (+v).toFixed(2))].join(' ');
const terr = (X, seed, gw = GW) => { const t = new X.Terr(seed, 120, 124, { site: ['town'], gw }); t.q = 0; return t; };
if (PART !== 'voxels') {
  let rise = 0, n = 0;
  for (let s = 1; s <= many(8); s++) {
    const seed = s * 7919, N = terr(W, seed), M = terr(W2, seed), O = terr(W, seed), A = all(N, 12), old = terr(W, seed, GW - 1);
    if (old.gw < W.CRAG_GW) assert.equal(all(old, 6).length, 0, 'a world of an older generator has crags');
    O.crag = () => null; O.fc.clear(); O.fl0 = null;   // (what the making of the world asked already is forgotten)
    { const Q = terr(W, seed); Q.q = 512; assert.equal(A.map(desc).join('|'), all(Q, 12).map(desc).join('|'), `seed ${seed}: the crags depend on the scale of who asks first (a mill stood elsewhere on a second run)`); }
    M.nat(4000, -9000); M.nat(-7000, 3000); assert.equal(A.map(desc).join('|'), all(M, 12, 1).map(desc).join('|'), `seed ${seed}: the crags depend on what was asked first`);
    for (const f of A) { seen[f.k]++;
      const cell = p => [Math.floor(p.x / G), Math.floor(p.z / G)], [i, j] = cell(f), b = N.biomeOf(f.x, f.z);
      if (b === 7) fail(`seed ${seed}: a ${f.k} in a swamp at ${f.x},${f.z}`);
      if (Math.hypot(f.x - 60, f.z - 62) < 1300 || Math.abs(f.z + 20) < 340 + f.R) fail(`seed ${seed}: a ${f.k} by the home or on the street at ${f.x},${f.z}`);
      if (W.Settle.kmax(N, Math.floor(f.x / W.ST_G), Math.floor(f.z / W.ST_G)) === 2) fail(`seed ${seed}: a ${f.k} at ${f.x},${f.z} in the cell of a city`);
      for (const o of A) if (o !== f && o.t === f.t) { const [a, c] = cell(o); if (Math.abs(a - i) < 2 && Math.abs(c - j) < 2) fail(`seed ${seed}: two crags of a kind side by side at ${f.x},${f.z} and ${o.x},${o.z}`); }
    }
    for (const f of A.slice(0, 14)) {   // the contrast, from the land with and without the rule
      let top = 0, lo = 1e9, hi = -1e9, mt = 0; const step = Math.max(3, f.R / 30);
      for (let a = -f.R; a <= f.R; a += step) for (let c = -f.R; c <= f.R; c += step) { const x = f.x + a, z = f.z + c, h = N.nat(x, z), h2 = M.nat(x, z); if (h !== h2) fail(`seed ${seed}: the height at ${x},${z} depends on what was asked first`); top = Math.max(top, h - O.nat(x, z)); }
      const ring = []; for (let a = 0; a < 24; a++) { const x = f.x + Math.cos(a * Math.PI / 12) * f.R * 1.3, z = f.z + Math.sin(a * Math.PI / 12) * f.R * 1.3; ring.push(O.nat(x, z)); if (O.m > .2) mt++; }
      ring.sort((p, q) => p - q); lo = ring[2]; hi = ring[21]; n++; rise += top / Math.max(4, hi - lo);   // (the middle of the ring: a pond is no relief)
      if (mt > 2) fail(`seed ${seed}: the ${f.k} at ${f.x},${f.z} stands in a mountain land, not on a plain`);
      if (top < (f.t === 6 ? 22 : 45)) fail(`seed ${seed}: the ${f.k} at ${f.x},${f.z} rises only ${top.toFixed(0)} cells`);
      if (top < (hi - lo) * 1.3) fail(`seed ${seed}: the ${f.k} at ${f.x},${f.z} rises ${top.toFixed(0)} cells in a relief of ${(hi - lo).toFixed(0)}`);
    }
  }
  console.log(`crag law: ${JSON.stringify(seen)}, a crag rises ${(rise / n).toFixed(1)} times the relief around it (${n} measured)`);
  { const L = land(W, { seed: 31676, site: ['town'], biome: 'meadow', town: 1, outs: [] }).L, T = L.T, A = all(T, 4); let st = 0;
    for (let gz = -2; gz < 2; gz++) for (let gx = -2; gx < 2; gx++) { const s = W.Settle.cell(T, gx, gz).s; if (!s) continue; st++; for (const f of A) if (Math.hypot(s.x - f.x, s.z - f.z) < s.R + f.R - 40) fail(`the settlement at ${s.x},${s.z} (radius ${s.R}) stands on the ${f.k} at ${f.x},${f.z}`); }
    assert.ok(st > 3, 'no settlements to look at'); }
  for (const k in seen) if (!seen[k]) fail(`no ${k} in any world`);
}
if (PART !== 'law') {
  let slabs = 0, open = 0, cells = 0, room = 0, far = 0;
  for (const [seed, R, max] of [[7919, 5, 3], [31676, 4, 3], [39595, 3, 2]]) {
    const L = land(W, { seed, site: ['town'], biome: 'meadow', town: 1, outs: [] }).L, T = L.T; let left = max;
    for (const f of all(T, R)) { if (f.t !== 6 || !left) continue; left--; const S = f.S;
      const cols = new Map(), at = (x, y, z) => { const k = (x >> 4) + ',' + (z >> 4); let a = cols.get(k); if (!a) cols.set(k, a = dense(L, x >> 4, z >> 4, 1).a); return a[(y * 16 + (z & 15)) * 16 + (x & 15)]; };
      const solid = b => b > 0 && L.transp[b] !== 2 && !L.plant[b];
      const bed = new Set([...L.B.strata, ...L.rfx().red]);   // (the rock of a slab: a toadstool on the floor of its room is no part of it)
      for (let n = 0; n < Math.min(3, S.length / 5); n++) { slabs++; const op = T.slabOpen(f, n), u0 = S[n * 5], v0 = S[n * 5 + 1], hw = S[n * 5 + 2], H = S[n * 5 + 3]; if (!op) continue; open++;
        // the columns of the plate, its top and the ground under it
        const P = new Map(), rd = Math.ceil(Math.hypot(H * 1.2 / f.tn, hw * 2)), mx = Math.round(f.x + (u0 + H / f.tn / 2) * f.ax - v0 * f.az), mz = Math.round(f.z + (u0 + H / f.tn / 2) * f.az + v0 * f.ax); let lo = 1e9, hi = 0;
        for (let z = mz - rd; z <= mz + rd; z++) for (let x = mx - rd; x <= mx + rd; x++) { const h = Math.floor(T.at(x, z)); if (!T.so || T.so.sd !== f.sd || T.sj !== n) continue; const g = Math.floor(T.sb); P.set(x + ',' + z, [x, z, h, g, T.su - T.st]); if (g < lo) lo = g; if (h > hi) hi = h; }
        // flood through the rock of the plate from the ground
        const ok = new Set(), q = [], id = (x, y, z) => x + ',' + y + ',' + z; for (const [x, z, , g] of P.values()) if (solid(at(x, g - 1, z))) { ok.add(id(x, g - 1, z)); q.push([x, g - 1, z]); }
        while (q.length) { const [x, y, z] = q.pop(); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + a, Y = y + b, Z = z + c, p = P.get(X + ',' + Z); if (!p || Y >= p[2] || Y < p[3] - 1) continue; const k = id(X, Y, Z); if (ok.has(k) || !solid(at(X, Y, Z))) continue; ok.add(k); q.push([X, Y, Z]); } }
        let hang = 0, high = 0, back = 0;
        for (const [x, z, h, g, un] of P.values()) { for (let y = g; y < h; y++) if (bed.has(at(x, y, z))) { cells++; if (!ok.has(id(x, y, z))) hang++; } if (un > 12) { let free = 1; for (let y = g; y < g + 9; y++) if (solid(at(x, y, z))) free = 0; if (free) high++; } if (!solid(at(x, h - 1, z))) back++; }
        if (hang) fail(`seed ${seed}: ${hang} cells of the slab ${n} at ${f.x},${f.z} hang in the air`);
        if (back) fail(`seed ${seed}: the back of the slab ${n} at ${f.x},${f.z} has ${back} holes`);
        if (process.env.DBG) console.log(seed, f.x, f.z, n, 'H', H.toFixed(0), 'tn', f.tn.toFixed(2), 'th', S[n * 5 + 4].toFixed(1), 'columns', P.size, 'high', high, 'under', [...P.values()].filter(p => p[4] > 12).length);
        if (high > 60) room++; else if (H > 45) fail(`seed ${seed}: no room under the slab ${n} at ${f.x},${f.z} (${high} columns a person can stand in)`);
        // the far tile over the front of the slab: its ground lies as low as in the voxels
        if (n === 0) { const step = 4, size = 128, quant = 2, d = H / f.tn * .8, x = f.x + (u0 + d) * f.ax - v0 * f.az, z = f.z + (u0 + d) * f.az + v0 * f.ax, own = L._lodBoxes; let F = null;
          L._lodBoxes = (...a) => { F = a; return null; }; L.lodData(Math.floor(x / size), Math.floor(z / size), size, step, quant); L._lodBoxes = own;
          const [X0, Z0, , , , , , N, hs] = F, brg = F[14]; let bad = 0, here = 0;
          for (let k = 1; k < N - 1; k++) for (let i = 1; i < N - 1; i++) { const px = X0 + (i - 1) * step + step / 2, pz = Z0 + (k - 1) * step + step / 2, h = T.at(px, pz); if (!T.so || T.so.sd !== f.sd || T.sj !== n || T.su - T.st < 6) continue; here++; const e = brg && brg[k * N + i]; if (!e || Math.abs(e[0] - h) > 4 || hs[k * N + i] > T.sb + 4) bad++; }
          if (bad) fail(`seed ${seed}: the far tile fills the room under the slab at ${f.x},${f.z} at ${bad} of ${here} points`); far += here; }
      } }
  }
  { const T = terr(W, 39595); let ring = 0, wide = 0, on = 0;   // the wood stops short of a crag, and nothing grows on, through or over a slab
    for (const f of all(T, 6)) {
      for (const t of T.smalls(f.x - f.R - 200, f.z - f.R - 200, f.x + f.R + 200, f.z + f.R + 200, [])) { const d = Math.hypot(t.x - f.x, t.z - f.z) - f.R; if (d > 0 && d < 45) ring += 1 / ((f.R + 22) * 45); else if (d > 110 && d < 155) wide += 1 / ((f.R + 132) * 45); if (f.t === 6 && T.slabBy(t.x, t.z, 2)) on++; }
      for (const g of T.giants(f.x - f.R, f.z - f.R, f.x + f.R, f.z + f.R, [])) if (Math.hypot(g.x - f.x, g.z - f.z) < f.R + g.H * .3) fail(`a giant tree over the ${f.k} at ${f.x},${f.z}`);
      if (f.t === 6) for (const l of T.lairs(f.x - f.R, f.z - f.R, f.x + f.R, f.z + f.R, [])) if (T.slabBy(l.x, l.z, 6)) fail(`a ${l.kind} in the slab at ${f.x},${f.z}`); }
    if (on) fail(`${on} trees grow on slabs`); if (!(ring < wide * .5)) fail(`the wood at the foot of a crag is as thick as beside it (${(ring * 1e4).toFixed(2)} and ${(wide * 1e4).toFixed(2)})`);
    console.log(`crag wood: ${(ring / wide * 100).toFixed(0)} % of the trees around are left at the foot`); }
  console.log(`crag voxels: ${slabs} slabs, ${open} stand free, ${room} with room under them, ${cells} cells of rock, ${far} points of far tiles over a room`);
  assert.ok(open >= 5 && open >= slabs * .6 && room >= 3 && far > 20, 'too few slabs stand free');
}
if (fails.length) { console.log('✗ crag:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('✓ crag');
