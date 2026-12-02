// Boats that the generators moor (Terr.moor: the rowing boat of the home; Terr.rents: the kayaks of the rental jetties) lie where a hull
// may lie (docs/ARCHITECTURE.md "Nothing is inside anything"): open water under every column of the hull (two cells of liquid water, not
// ice, not the bank) and not one solid block inside it, with the real models (their column heights) against the real voxels of the land.
// The same test as Occ.free in the game (src/game/71_occ.js) makes at runtime, so a mooring that passes here is never moved or skipped there.
import { land, seeds, many, vox } from './lib.mjs';
export async function run(R, W) {
  const SITES = process.env.SITE ? [process.env.SITE.split('+')] : [['river'], ['lake'], ['sea'], ['river', 'forest'], ['town', 'river'], ['sea', 'forest'], ['lake', 'mount'], ['island'], ['town', 'sea'], ['river', 'mount']];
  const BIOMES = ['any', 'snow', 'any', 'meadow'].filter(b => b === 'any' || (W.BIO || {})[b]);
  const model = id => { const m = W.Lib.get(id).model; return { m, hc: Uint8Array.from(m.hmap, v => v ? Math.max(1, Math.round(v / 4)) : 0) }; };
  const SOFT = new Set([W.MAT.leaves, W.MAT.petal, W.MAT.biolum]);   // foliage is passable (Occ.soft): reeds and lilies round a hull
  const ROW = model('rowboat'), KAY = model('kayak'), RR = +(process.env.RR || 900);
  let boats = 0, kayaks = 0;
  for (const [i, seed] of seeds(many(12), 11).entries()) {
    const spec = { seed, site: SITES[i % SITES.length], biome: BIOMES[i % BIOMES.length], outs: i % 3 ? [] : ['hut'] };
    let w; try { w = land(W, spec); } catch (e) { R.fail(`${JSON.stringify(spec)}: the world threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
    const L = w.L, T = L.T, wl = T.wl, id = JSON.stringify(spec);
    const wet = (X, Y, Z) => { const b = vox(L, X, Y, Z); return b && L.transp[b] === 2; };
    const hull = (what, B, x, z, yaw) => {
      const nx = B.m.cw, nz = B.m.cd, s = Math.sin(yaw), c = Math.cos(yaw), y0 = wl - .45; let inside = null, dry = null;
      for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) {
        const h = B.hc[k * nx + j]; if (!h) continue;
        for (const [di, dk] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
          const b = j + di - nx / 2, a = k + dk - nz / 2, X = Math.floor(x + s * a + c * b), Z = Math.floor(z + c * a - s * b);
          if (!dry && !(wet(X, wl - 1, Z) && wet(X, wl - 2, Z))) dry = [X, Z];
          for (let Y = Math.floor(y0); Y < y0 + h - .05 && !inside; Y++) { const v = vox(L, X, Y, Z); if (v && L.transp[v] !== 2 && !SOFT.has(L.pal[v][0])) inside = [X, Y, Z, L.pal[v].join('')]; }
        }
      }
      R.ok(!dry, () => `${id}: ${what} at ${x.toFixed(1)},${z.toFixed(1)} is not on open water at ${dry}`);
      R.ok(!inside, () => `${id}: ${what} at ${x.toFixed(1)},${z.toFixed(1)} has a block in its hull at ${inside}`);
    };
    const m = T.moor(); if (m) { boats++; hull('the rowing boat' + (T.berth() ? ' in the berth' : ' by the boardwalk'), ROW, m.x, m.z, m.yaw); }
    for (const r of T.rents(-RR, -RR, RR, RR, [])) for (let q = 0; q < 4; q++) { kayaks++; const [u, v] = W.rentSlot(r.b, q); hull(`kayak ${q} of the rental at ${r.x},${r.z}`, KAY, r.x + r.dx * u - r.dz * v + .5, r.z + r.dz * u + r.dx * v + .5, Math.atan2(r.dx, r.dz)); }
  }
  R.log(`${boats} rowing boats, ${kayaks} kayaks moored`);
  R.ok(boats > 0 && kayaks > 0, `too few moorings to say anything: ${boats} boats, ${kayaks} kayaks`);
}
