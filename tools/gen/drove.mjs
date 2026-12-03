// The drove way of a fold (src/game/79_pen.js PEN_WAY_GW): a fold with a pasture is worked ground, and the flock is driven between the two
// twice a day. So the generator has to leave a way that can be walked, whatever the land around is (the fold of a snowy wood stood with
// its pasture behind a thicket, and no dog could bring the flock through). Two layers, as in clear.mjs:
//   · the generators: no tree, giant, bush, rock or fallen trunk of the wild stands on the way (WAY cells to either side of its line),
//     and no pen of any kind, nor the way of a fold, is on a field of the farms;
//   · the voxels: the corner posts of the fence stand on the ground and the line of the way is bare earth; then the columns along the
//     way are walked with the body of the keeper (a step of one cell up or down, his height of free room, a free cell on every side:
//     the widest and tallest of the three who use the way), from the ground in front of the gate to the pasture, inside its strip.
// GW=<n> grows the worlds with an older generator version (the one before PEN_WAY_GW shows what the rule is for), RR=<cells> the square that is searched,
// AT=<i> only the i-th world of the list.
import { land, seeds, many } from './lib.mjs';
export async function run(R, W) {
  const SITES = process.env.SITE ? [process.env.SITE.split('+')] : [['forest'], ['forest', 'mount'], ['lake', 'forest'], ['river', 'forest'], ['town', 'forest'], ['lake']];
  const BIOMES = ['snow', 'autumn', 'meadow', 'any', 'sakura'];
  const RR = +(process.env.RR || 2600), OLD = process.env.GW, WAY = 4, STRIP = 7, HH = 8;
  let folds = 0, pens = 0, worlds = 0, cells = 0, wild = 0, longest = 0;
  for (const [i, seed] of seeds(many(8), 31).entries()) {
    if (process.env.AT && +process.env.AT !== i) continue;
    const spec = { seed, site: SITES[i % SITES.length], biome: BIOMES[i % BIOMES.length] }; if (OLD) spec.gw = +OLD;
    let w; try { w = land(W, spec); } catch (e) { R.fail(`${JSON.stringify(spec)}: the world threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
    const L = w.L, T = L.T, id = JSON.stringify(spec); worlds++;
    // where a body can stand in a column, coming from height y: the feet level, or -1 (a wall, a step of two, no room, water)
    const feet = (X, Z, y) => {
      for (let Y = y + 1; Y >= y - 1; Y--) if (L.solid(X, Y - 1, Z) && !L.solid(X, Y, Z)) {
        for (let k = 1; k < HH; k++) if (L.solid(X, Y + k, Z)) return -1;
        const b = L.get(X, Y + 1, Z); return b && L.transp[b] === 2 ? -1 : Y;
      }
      return -1;
    };
    const fld = (x, z) => { T.at(x, z); return !T.flat && T.crop(x, z, T.b, T.m, T.f); };
    for (const q of T.pens(-RR, -RR, RR, RR, [])) {
      // the generators: no pen of any kind on a field of the farms
      { let on = null; for (let i = 0; i <= 4 && !on; i++) for (let j = 0; j <= 4 && !on; j++) { const x = q.x0 + (q.x1 - q.x0) * i / 4, z = q.z0 + (q.z1 - q.z0) * j / 4; if (fld(x, z)) on = [x, z]; }
        pens++; R.ok(!on, () => `${id}: the ${q.kind} at ${Math.round((q.x0 + q.x1) / 2)},${Math.round((q.z0 + q.z1) / 2)} stands on a field of the farms at ${on}`); }
      if (q.px == null) continue;
      const hd = (q.d & 1 ? q.z1 - q.z0 : q.x1 - q.x0) / 2, ax = (q.x0 + q.x1) / 2 + q.nx * (hd + 4), az = (q.z0 + q.z1) / 2 + q.nz * (hd + 4), bx = q.px - ax, bz = q.pz - az, len = Math.hypot(bx, bz);
      const wayD = (x, z) => { const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (len * len || 1))); return Math.hypot(x - ax - bx * t, z - az - bz * t); };
      const at = `${id}: the ${q.kind} at ${Math.round((q.x0 + q.x1) / 2)},${Math.round((q.z0 + q.z1) / 2)} (pasture ${q.px},${q.pz})`;
      folds++; longest = Math.max(longest, len);
      // the generators: the way to the pasture does not cross a field either
      { let on = null;
        for (let t = 0; t <= len && !on; t += 3) if (fld(ax + bx * t / len, az + bz * t / len)) on = [Math.round(ax + bx * t / len), Math.round(az + bz * t / len)];
        R.ok(!on, () => `${at}: the drove way crosses a field of the farms at ${on}`); }
      // the generators: nothing of the wild on the way
      const x0 = Math.min(ax, q.px) - 40, z0 = Math.min(az, q.pz) - 40, x1 = Math.max(ax, q.px) + 40, z1 = Math.max(az, q.pz) + 40; let bad = 0;
      for (const t of T.smalls(x0, z0, x1, z1, [])) { wild++; if (bad < 3 && wayD(t.x + .5, t.z + .5) < WAY) { bad++; R.fail(`${at}: a tree (${t.sp || 'tree'}, ${t.H} cells) stands on the drove way at ${t.x},${t.z}`); } }
      for (const t of T.giants(x0, z0, x1, z1, [])) { wild++; if (bad < 3 && wayD(t.x, t.z) < t.r + WAY) { bad++; R.fail(`${at}: a giant tree stands on the drove way at ${t.x},${t.z}`); } }
      for (const t of T.unders(x0, z0, x1, z1, [])) {
        wild++; if (bad >= 3) continue;
        const e = t.kind === 'log' ? Math.min(wayD(t.x - Math.cos(t.a) * t.len, t.z - Math.sin(t.a) * t.len), wayD(t.x + Math.cos(t.a) * t.len, t.z + Math.sin(t.a) * t.len)) : 1e9;
        if (Math.min(wayD(t.x + .5, t.z + .5), e) < WAY - 1) { bad++; R.fail(`${at}: a ${t.kind} lies on the drove way at ${t.x},${t.z}`); }
      }
      // the voxels: the fence stands on the ground (a keep set too early drops what the pen itself puts there), the way is trodden
      { let gap = null; for (const [x, z] of [[q.x0, q.z0], [q.x1, q.z0], [q.x0, q.z1], [q.x1, q.z1]]) for (let y = q.y; y < q.y + 4 && !gap; y++) if (!L.get(x, y, z)) gap = [x, y, z];
        R.ok(!gap, () => `${at}: a corner post of the fence has a hole at ${gap}`);
        let bare = 0, n = 0; for (let t = 8; t < len - 30; t += 2) { const x = Math.floor(ax + bx * t / len), z = Math.floor(az + bz * t / len); n++; for (let y = q.y + 16; y > q.y - 16; y--) { const b = L.get(x, y, z); if (b) { if (b === L.B.dirt) bare++; break; } } }
        R.ok(bare > n * .5, () => `${at}: the drove way is not trodden: bare earth on ${bare} of ${n} cells of its line`); }
      // the voxels: walk it
      const sx = Math.floor(ax), sz = Math.floor(az); let sy = -1; for (let y = q.y + 3; y >= q.y - 3 && sy < 0; y--) sy = feet(sx, sz, y);
      if (sy < 0) { R.fail(`${at}: nowhere to stand in front of the gate at ${sx},${sz}`); continue; }
      const K = (x, z) => (x + 32768) * 65536 + (z + 32768), seen = new Map([[K(sx, sz), sy]]), todo = [[sx, sz, sy]]; let got = false, near = 1e9, nx = sx, nz = sz;
      const room = (x, z, y) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && feet(x + a, z + b, y) < 0) return false; return true; };
      while (todo.length && !got) {
        const [x, z, y] = todo.shift(), d = Math.hypot(x + .5 - q.px, z + .5 - q.pz); cells++;
        if (d < near) { near = d; nx = x; nz = z; } if (d < 8) { got = true; break; }
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + a, Z = z + b, k = K(X, Z); if (seen.has(k) || wayD(X + .5, Z + .5) > STRIP) continue;
          const h = feet(X, Z, y); seen.set(k, h); if (h < 0 || !room(X, Z, h)) continue;
          todo.push([X, Z, h]);
        }
      }
      R.ok(got, () => `${at}: the drove way cannot be walked: ${Math.round(len)} cells long, the walk ends at ${nx},${nz}, ${Math.round(near)} cells short of the pasture`);
    }
  }
  R.log(`${pens} pens, ${folds} of them folds with a pasture, in ${worlds} worlds, the longest way ${Math.round(longest)} cells; ${wild} wild things looked at, ${cells} cells walked`);
  if (!process.env.AT) R.ok(folds >= 6, `too few folds to say anything: ${folds}`);
}
