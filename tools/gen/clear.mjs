// Roads are kept clear of wild things (docs/ARCHITECTURE.md "Nothing is inside anything", src/game/32_land.js _kp): no tree trunk, no
// leaves, no bush stands on a road or hangs into the space over it up to the height of a bus (KEEP cells), whatever put the tree there
// (a forest stand, the trees along a road, a lone tree of the fields, the trees of a neighbour's lot). Two layers:
//   · the generators: no tree, giant, bush or fallen trunk of the wild (Terr.smalls, giants, unders) stands on a road or a footpath, in a
//     wide square round the home (RR, cells). Up close the land would cut a trunk there (_kp) but the far tiles drew it whole (Anton: a tree
//     in the middle of a forest road, seen from afar in a taxi);
//   · the voxels: every road column of a smaller square (RN) is generated and looked at, nothing of a tree up to the height of a bus.
import { land, seeds, many, vox } from './lib.mjs';
export async function run(R, W) {
  const SITES = process.env.SITE ? [process.env.SITE.split('+')] : [['forest'], ['town', 'forest'], ['river', 'forest'], ['mount', 'forest'], ['lake', 'forest'], ['town'], ['forest', 'mount']];
  const BIOMES = ['snow', 'any', 'autumn', 'meadow', 'tropic'].filter(b => b === 'any' || (W.BIO || {})[b] != null || true);
  const RR = +(process.env.RR || 1600), RN = +(process.env.RN || 240), KEEP = 30, M = W.MAT, TREE = new Set([M.leaves, M.wood, M.petal]);
  let cols = 0, worlds = 0, wild = 0;
  for (const [i, seed] of seeds(many(10), 23).entries()) {
    const spec = { seed, site: SITES[i % SITES.length], biome: BIOMES[i % BIOMES.length] };
    let w; try { w = land(W, spec); } catch (e) { R.fail(`${JSON.stringify(spec)}: the world threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
    const L = w.L, T = L.T, B = L.B, id = JSON.stringify(spec), road = new Set([B.asph, B.line].filter(Boolean)); worlds++;
    let bad = 0;
    // the generators: where every wild thing of the square stands
    if (T.gw >= W.CLEAR_GW) {
      const on = (x, z, pad) => W.Roads.on(T, x, z, pad, true);
      for (const t of T.smalls(-RR, -RR, RR, RR, [])) { wild++; if (bad < 3 && on(t.x + .5, t.z + .5, t.H > 24 ? 1.5 : 1)) { bad++; R.fail(`${id}: a tree (${t.sp || 'tree'}, ${t.H} cells) stands on a road at ${t.x},${t.z}`); } }
      for (const t of T.giants(-RR, -RR, RR, RR, [])) { wild++; if (bad < 3 && on(t.x, t.z, t.r)) { bad++; R.fail(`${id}: a giant tree stands on a road at ${t.x},${t.z}`); } }
      for (const t of T.unders(-RR / 2, -RR / 2, RR / 2, RR / 2, [])) { wild++; if (bad < 3 && (on(t.x + .5, t.z + .5, 1) || t.kind === 'log' && (on(t.x - Math.cos(t.a) * t.len, t.z - Math.sin(t.a) * t.len, t.rad) || on(t.x + Math.cos(t.a) * t.len, t.z + Math.sin(t.a) * t.len, t.rad)))) { bad++; R.fail(`${id}: a ${t.kind} lies on a road at ${t.x},${t.z}`); } }
    }
    // chunks with a road in them (a probe every 4 cells), then every column of those: in the square round the home and in one round the
    // place where the home street runs on as a road (since RING_OFF_GW no ring of a city lies beside the home: the 1770 road columns
    // this check used to find round the home were all of one such ring, and the square of the home alone has no road to look at)
    const E = T.se1 ? [(Math.round(T.rdx1) + 200) >> 4, W.ROAD.z0 >> 4] : T.se0 ? [(Math.round(T.rdx0) - 200) >> 4, W.ROAD.z0 >> 4] : null;
    for (const [ex, ez] of E ? [[0, 0], E] : [[0, 0]]) for (let cz = ez - (RN >> 4); cz < ez + (RN >> 4) && bad < 3; cz++) for (let cx = ex - (RN >> 4); cx < ex + (RN >> 4) && bad < 3; cx++) {
      let any = false; for (let k = 0; k < 16 && !any; k += 4) for (let j = 0; j < 16 && !any; j += 4) { T.at(cx * 16 + j + 2, cz * 16 + k + 2); if (T.rd && T.rd !== 7) any = true; }
      if (!any) continue;
      for (let z = cz * 16; z < cz * 16 + 16 && bad < 3; z++) for (let x = cx * 16; x < cx * 16 + 16 && bad < 3; x++) {
        const h = Math.max(Math.floor(T.at(x, z)), Math.floor(T.rdb || 0)); if (!T.rd || T.rd === 7 || T.tn || T.rtn) continue;   // roads in the open (not rails, not tunnels)
        let y0 = -1; for (let y = h + 2; y >= h - 3; y--) if (road.has(vox(L, x, y, z))) { y0 = y; break; } if (y0 < 0) continue;
        cols++;
        for (let y = y0 + 1; y < y0 + KEEP; y++) { const v = vox(L, x, y, z); if (v && TREE.has(L.pal[v][0])) { bad++; R.fail(`${id}: ${L.pal[v][0] === M.wood ? 'a trunk' : 'leaves'} over the road at ${x},${y},${z} (${y - y0} cells over the asphalt, road class ${T.rd})`); break; } }
      }
    }
  }
  R.log(`${wild} wild trees, bushes and trunks, ${cols} road columns in ${worlds} worlds`);
  R.ok(cols > 1000, `too few road columns to say anything: ${cols}`);
}
