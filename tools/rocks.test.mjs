// Rock standing free (31_terrforms.js ROCK_GW: Terr.mkRocks, Terr.rockCave): hoodoos, fins with arches, tors, erratic boulders.
// node tools/rocks.test.mjs
//  1. the forms of a world are the same in a fresh game asked in another order, and each kind stands in its own nature: hoodoos and
//     fins in the dry lands, tors in the temperate ones, erratics in the cold and the temperate; none in jungle, swamp, mushroom land;
//  2. the natural land with the rule against the same land without it: it only raises ground, and only within a form;
//  3. in voxels: no rock hangs in the air (every cell of a stone is joined to the ground through rock), a hoodoo has a cap wider than
//     the neck under it, the window of an arch goes right through the fin at the ground with room for a person and rock over it;
//  4. every kind really occurs.
import assert from 'node:assert';
import fs from 'node:fs';
import { game, land, dense, many } from './gen/lib.mjs';
const W = await game(), W2 = await game(), GW = +fs.readFileSync(new URL('../src/game/31_terrforms.js', import.meta.url), 'utf8').match(/const ROCK_GW = (\d+)/)[1];
const KIND = f => f.t === 4 ? 'fin' : ['hoodoo', 'tor', 'erratic'][f.k], fails = [], fail = m => { if (fails.length < 20) fails.push(m); }, cnt = { hoodoo: 0, fin: 0, tor: 0, erratic: 0 }, seenK = { hoodoo: 0, fin: 0, tor: 0, erratic: 0 };
let caps = 0, capless = 0, arches = 0, cells = 0, raised = 0;
const all = (T, rev) => { const m = new Map(), R = 7; for (let a = -R; a < R; a++) for (let b = -R; b < R; b++) { const gz = rev ? -1 - a : a, gx = rev ? -1 - b : b; for (const f of T.forms(gx, gz)) if (f.t >= 3) m.set(f.x + ',' + f.z, f); } return [...m.values()].sort((p, q) => p.x - q.x || p.z - q.z); };
const desc = f => [KIND(f), f.x, f.z, Math.round(f.R), f.t === 4 ? [f.L, f.th, f.H].map(v => v.toFixed(2)) : f.S.map(v => (+v).toFixed(2))].join(' ');
for (let seed = 1; seed <= many(3); seed++) {
  const spec = { seed, site: ['town'], biome: 'meadow', town: 1, outs: [] }, L = land(W, spec).L, T = L.T, A = all(T, 0), Bq = all(land(W2, spec).L.T, 1);
  assert.equal(A.map(desc).join('|'), Bq.map(desc).join('|'), `seed ${seed}: the rock forms depend on what was asked first`);
  // (the land under a stone is the same whether the caves around it were asked before or not: a cave looks for its slope without the stones)
  { const TB = land(W2, spec).L.T; for (const f of A.slice(0, 12)) { const x = f.t === 4 ? f.x : f.S[0], z = f.t === 4 ? f.z : f.S[1]; T.caves(x - 40, z - 40, x + 40, z + 40, []); if (T.at(x, z) !== TB.at(x, z)) fail(`seed ${seed}: the height of the stone at ${x},${z} depends on whether the caves were asked first`); } }
  // 1. each kind in its own nature
  for (const f of A) { const k = KIND(f), b = T.biomeOf(f.x, f.z), dry = b === 2 || b === 6; seenK[k]++;
    if (b === 3 || b === 7 || b === 8) fail(`seed ${seed}: a ${k} in the nature ${b} at ${f.x},${f.z}`);
    if ((k === 'hoodoo' || k === 'fin') !== dry) fail(`seed ${seed}: a ${k} in the nature ${b} at ${f.x},${f.z}`);
    if (k === 'tor' && b === 1) fail(`seed ${seed}: a tor in the snow at ${f.x},${f.z}`); }
  // 2. with the rule against without it
  { const mk = gw => { const t = new W.Terr(seed, 120, 124, { site: ['town'], gw }); t.q = 0; return t; }, N = mk(GW), O = mk(GW - 1);
    for (const f of all(N, 0).slice(0, 40)) for (let z = f.z - Math.ceil(f.R) - 40; z <= f.z + f.R + 40; z += 5) for (let x = f.x - Math.ceil(f.R) - 40; x <= f.x + f.R + 40; x += 5) { const ho = O.nat(x, z), h = N.nat(x, z); if (h === ho) continue; raised++;
      if (h < ho) fail(`seed ${seed}: the land at ${x},${z} was lowered by a rock form (${ho.toFixed(1)} → ${h.toFixed(1)})`);
      if (Math.abs(x - f.x) > f.R + 12 || Math.abs(z - f.z) > f.R + 12) { const o = N.forms(Math.floor(x / 1200), Math.floor(z / 1200)).some(g => g.t >= 3 && Math.abs(x - g.x) <= g.R + 12 && Math.abs(z - g.z) <= g.R + 12); if (!o) fail(`seed ${seed}: the land changed at ${x},${z}, outside any rock form`); } } }
  // 3. voxels of the nearest forms of each kind that stand (on gentle dry ground, off the streets)
  const stands = f => { const x = f.t === 4 ? f.x : f.S[0], z = f.t === 4 ? f.z : f.S[1], top = T.at(x, z), rk = T.rk, fl = T.flat; return rk && !fl && top - T.at(x + (f.t === 4 ? f.az * f.th * 2 : f.S[2] * 2.2), z + (f.t === 4 ? -f.ax * f.th * 2 : 0)) > 5; };
  const near = A.filter(stands).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z)), done = {};
  for (const f of near) { const k = KIND(f); if ((done[k] = (done[k] || 0) + 1) > 2) continue; cnt[k]++;
    const cols = new Map(), col = (i, j) => { const key = i + ',' + j; let a = cols.get(key); if (!a) cols.set(key, a = dense(L, i, j, 1).a); return a; };
    const at = (x, y, z) => y < 1 || y >= L.sy ? 0 : col(x >> 4, z >> 4)[(y * 16 + (z & 15)) * 16 + (x & 15)], rock = b => b > 0 && L.transp[b] !== 2 && !L.plant[b], solid = b => b > 0 && L.transp[b] !== 2, stone = b => b > 0 && (L.pal[b][0] === W.MAT.stone || L.pal[b][0] === W.MAT.dirt || L.pal[b][0] === W.MAT.sand);   // rock: solid and not a plant; stone: the land's own matter
    // the stones to look at: [x, z, radius, top of the rule, ground beside]
    const ST = []; if (f.t === 4) ST.push([f.x, f.z, Math.ceil(f.L / 2 + 2), 0, 0]); else for (let j = 0; j < f.S.length; j += 4) ST.push([f.S[j], f.S[j + 1], f.S[j + 2] * 1.25, 0, 0]);
    for (const s of ST.slice(0, 6)) { const x0 = Math.floor(s[0] - s[2]), x1 = Math.ceil(s[0] + s[2]), z0 = Math.floor(s[1] - s[2]), z1 = Math.ceil(s[1] + s[2]);
      let g = 1e9, top = 0; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const h = Math.floor(T.at(x, z)); if (T.flat > 0 || T.lf > 1 || T.pool) { g = -1; break; } if (h < g) g = h; if (h > top) top = h; } if (g < 0 || top - g < 5) continue;
      // no rock in the air: flood the rock of the box from its lowest layer, every rock cell above must be reached (through faces: a cell that only
      // touches by an edge would fall)
      const NX = x1 - x0 + 1, NZ = z1 - z0 + 1, NY = top - g + 3, id = (x, y, z) => ((y - g) * NZ + z - z0) * NX + x - x0, seen = new Uint8Array(NX * NZ * NY), q = [];
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (solid(at(x, g, z))) { seen[id(x, g, z)] = 1; q.push(x, g, z); }
      while (q.length) { const z = q.pop(), y = q.pop(), x = q.pop(); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < x0 || X > x1 || Z < z0 || Z > z1 || Y < g || Y >= g + NY) continue; const i = id(X, Y, Z); if (seen[i] || !solid(at(X, Y, Z))) continue; seen[i] = 1; q.push(X, Y, Z); } }
      let hang = 0; const lay = new Int32Array(NY); for (let y = g; y < g + NY; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (rock(at(x, y, z))) { cells++; lay[y - g]++; if (!seen[id(x, y, z)] && stone(at(x, y, z)) && y < Math.floor(T.at(x, z))) hang++; }   // (under the surface of the land: a pebble or a clump of moss lying on a stone is not the stone)
      if (hang && process.env.DBG) { let n = 0; for (let y = g; y < g + NY && n < 2; y++) for (let z = z0; z <= z1 && n < 2; z++) for (let x = x0; x <= x1 && n < 2; x++) if (stone(at(x, y, z)) && !seen[id(x, y, z)] && y < Math.floor(T.at(x, z))) { n++; console.log('cell', x, y, z, k, s[0], s[1], 'd', Math.hypot(x + .5 - s[0], z + .5 - s[1]).toFixed(1), 'r', (s[2] / 1.25).toFixed(1), 'ground', g, 'top', top, 'pal', L.pal[at(x, y, z)].join('/')); for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { let o = ''; for (let Y = y - 8; Y <= y + 8; Y++) o += rock(at(x + dx, Y, z + dz)) ? '#' : at(x + dx, Y, z + dz) ? 'p' : '.'; console.log('  ', dx, dz, o, 'h', T.at(x + dx, z + dz).toFixed(1), 'flat', T.flat, 'rk', T.rk); } } }
      if (hang) fail(`seed ${seed}: ${hang} cells of rock hang in the air at the ${k} of ${Math.round(s[0])},${Math.round(s[1])}`);
    }
    if (k === 'hoodoo') { // a cap wider than the neck: the layers of each spire counted in its own cylinder
      for (let j = 0; j < f.S.length; j += 4) { const sx = f.S[j], sz = f.S[j + 1], sr = f.S[j + 2], top = Math.floor(T.at(sx, sz)); if (!T.rk || T.flat > 0) continue; const g = Math.floor(T.at(sx + sr * 2, sz)); if (top - g < 18) continue;
        const n = y => { let c = 0; for (let z = Math.floor(sz - sr * 1.2); z <= sz + sr * 1.2; z++) for (let x = Math.floor(sx - sr * 1.2); x <= sx + sr * 1.2; x++) if (rock(at(x, y, z))) c++; return c; };
        let neck = 1e9; for (let y = g + 5; y < top - 9; y++) neck = Math.min(neck, n(y)); const cap = n(top - 3);
        if (neck < 4) fail(`seed ${seed}: the hoodoo at ${sx},${sz} is cut through (radius ${sr.toFixed(1)}, ground ${g}, top ${top}, ${neck} cells in its thinnest layer)`); if (cap > neck * 1.4) caps++; else capless++; } }   // (a spire by a road or a lift keeps its full width: nothing is cut near what is built)
    if (k === 'fin') { const c = T.rockCave(f); if (!c) continue; const px = c.n[0], pz = c.n[2], g = Math.round(c.ey), r = c.n[3], top = Math.floor(T.at(px, pz));
      let clear = 1; for (let v = -f.th; v <= f.th; v++) for (let y = g + 1; y <= g + 9; y++) if (rock(at(Math.round(px - f.az * v), y, Math.round(pz + f.ax * v)))) clear = 0;
      if (!clear) fail(`seed ${seed}: the arch of the fin at ${f.x},${f.z} is not open for a person (window radius ${r.toFixed(1)})`);
      else if (!rock(at(Math.round(px), top - 1, Math.round(pz)))) fail(`seed ${seed}: no rock over the arch of the fin at ${f.x},${f.z}`); else arches++; }
  }
}
console.log(`rocks: forms ${JSON.stringify(seenK)}, made in voxels ${JSON.stringify(cnt)}, ${cells} cells of rock, ${caps} hoodoos with caps (${capless} without), ${arches} arches, ${raised} raised points`);
if (fails.length) { console.log('✗ rocks:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(seenK.hoodoo && seenK.fin && seenK.tor && seenK.erratic && cnt.hoodoo && cnt.fin && cnt.tor && cnt.erratic && caps >= 6 && caps >= capless * 4 && arches >= 1, 'a kind is missing');
console.log('✓ rocks');
