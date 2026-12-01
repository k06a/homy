// The house and its lot (40_house.js, 41_villa.js, 45_furnish.js) for every house type the game has, a few seeds and option sets each:
//  · a person walks (no jumps, no climbing) from the gate to every room on every floor and to every door, outbuildings included;
//  · no piece of furniture stands inside a wall or inside another piece;
//  · no block hangs in the air (26 neighbours count as support; a few loose leaves of a crown are let through and counted);
//  · the house stays on its lot.
// New house types are picked up from HTYPES on their own: nothing to add here.
import { house, seeds, many, floatingWorld } from './lib.mjs';
import { walkable } from './lib.mjs';
export const FOLIAGE_MAX = 4;   // a hanging piece of foliage this small is a stray leaf of a crown, not a bug worth a red build
export async function run(R, W) {
  const types = Object.keys(W.HTYPES), GY = W.GY, FH = W.FH, foliage = new Set([W.MAT.leaves, W.MAT.petal, W.MAT.biolum].filter(v => v != null));
  const per = many(2), cases = [];
  types.forEach((type, i) => seeds(per, 100 + i).forEach((seed, k) => {
    const v = (i + k) % 3;
    cases.push({ seed, type, floors: 1 + (i + k) % 3, extras: v ? ['furnish', 'garage'] : ['furnish'], outs: v === 1 ? Object.keys(W.OUT_SIZE || {}) : v === 2 ? ['shed', 'gazebo'] : [], water: v === 2 ? ['pool', 'pond'] : ['pool'], fence: v, lot: 3 + v * 2 });
  }));
  let rooms = 0, doors = 0, insts = 0, leaves = 0, cells = 0, lilies = 0;
  for (const spec of cases) {
    const id = `${spec.type} seed ${spec.seed} (${JSON.stringify(spec)})`;
    let h; try { h = house(W, spec); } catch (e) { R.fail(`${id}: the house generator threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
    const w = h.lot, m = w.meta, ox = m.ox, oz = m.oz;
    // walking
    const S = walkable(w, [m.spawn.x, m.spawn.y, m.spawn.z]); let E = null;   // E: the same walk in the empty house, to tell walls from furniture
    const why = (...box) => (E = E || walkable(w, [m.spawn.x, m.spawn.y, m.spawn.z], { furniture: false })).any(...box) ? 'furniture blocks the way' : 'walls block the way';
    R.ok(S.n > 0, `${id}: the player has no place to stand at the spawn point ${[m.spawn.x, m.spawn.y, m.spawn.z]}`);
    for (const [f, type, x0, z0, x1, z1] of m.rooms) { rooms++; const y = GY + f * (m.fh || FH) + 1; const b = [ox + x0 + 1, y - 1, oz + z0 + 1, ox + x1 - 1, y + 3, oz + z1 - 1]; R.ok(S.any(...b), () => `${id}: the ${type} on floor ${f} (${ox + x0},${oz + z0} .. ${ox + x1},${oz + z1}) cannot be walked to from the gate: ${why(...b)}`); }
    for (const [did, x, y, z] of m.doors) { doors++; const b = [x - 2, y - 2, z - 2, x + 6, y + 2, z + 6]; R.ok(S.any(...b), () => `${id}: the ${did} at ${[x, y, z]} cannot be walked to from the gate: ${why(...b)}`); }
    // furniture
    const own = new Map();
    w.insts.forEach((it, k) => {
      if (!it || it.it.meta.walk) return; insts++;
      let wall = 0, both = 0;
      W.maskCells(it.it, it.r, (i, j, kk) => {
        const X = it.x + i, Y = it.y + j, Z = it.z + kk; if (!w.inb(X, Y, Z)) return;
        const b = w.get(X, Y, Z); if (b && w.transp[b] !== 2) wall++;
        const q = (Y * w.sz + Z) * w.sx + X, o = own.get(q); if (o != null && o !== k) both++; else own.set(q, k);
      }, it.h);
      R.ok(!wall, () => `${id}: ${it.id} at ${[it.x, it.y, it.z]} stands inside blocks (${wall} cells)`);
      R.ok(!both, () => `${id}: ${it.id} at ${[it.x, it.y, it.z]} shares ${both} cells with another piece of furniture`);
    });
    // hanging blocks
    for (const c of floatingWorld(w, b => b && w.transp[b] !== 2, b => b && w.pm[b] === W.MAT.water)) {
      if (c.wet) { lilies++; continue; }   // floats on the pond: water lilies
      const leafy = [...c.ids.keys()].every(b => foliage.has(w.pm[b]));
      if (leafy && c.cnt <= FOLIAGE_MAX) { leaves++; cells += c.cnt; continue; }
      R.fail(`${id}: ${c.cnt} blocks hang in the air at ${c.at} (${[...c.ids.keys()].map(b => w.pal[b].join('')).join(' ')})`);
    }
    // the house on its lot
    const bx = m.box; R.ok(bx.x0 >= 0 && bx.z0 >= 0 && bx.x1 <= w.sx && bx.z1 <= w.sz, `${id}: the house box ${JSON.stringify(bx)} leaves the lot ${w.sx}×${w.sz}`);
  }
  R.log(`${cases.length} houses of ${types.length} types: ${rooms} rooms and ${doors} doors walked to, ${insts} pieces of furniture, ${leaves} stray leaves (${cells} cells), ${lilies} pieces floating on water`);
}
