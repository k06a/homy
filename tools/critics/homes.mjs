// The critic of the homes: every building of every settlement of a square walked by a bot from the streets. The blocks are the ones the
// game makes of the plan (Settle.draw with the stairs and partitions of 49_dwell.js and the fittings of the shops), the bot is as wide and
// as tall as the player (2 × 2 cells, 9 cells of headroom), climbs 2 cells and drops 4 (tools/doors.test.mjs walkTown, the one walker
// of the towns). It knows nothing of how a house, a room or a garden was made: it asks only where it gets to.
//   home.shut   — a building whose ground floor the bot never stands on (no doorway it passes, or the doorway faces a fence or a wall)
//   home.storey — a storey with rooms the bot does not get up to (stairs that end under a ceiling, a flight too steep, a landing walled in)
//   home.room   — a room of a storey the bot stands on, with no part of its floor reached (a partition without a doorway, a door behind the stairs)
//   home.yard   — a garden of 60 cells or more (2.4 m²) no cell of which the bot reaches (a fence without a gate, a gate into a hedge)
//   home.tree   — a tree of the plan with its trunk inside a building (a house on posts is one: the tree grows through its floor)
// And measured by the codes of building (tools/inside.mjs, its head names them): the walker gets up a stair 0.6 m wide, a person does not
// like it.
//   home.stair  — stairs narrower than 1.0 m, steeper than a going of 0.4 m to a riser of 0.2 m, a level without a tread, a foot too short
//   home.small  — a room narrower than its kind wants (a room to live in 2.4 m, a bathroom 1.4 m, a hall 1.0 m)
//   home.bare   — a storey with rooms and no furniture, a room with less furniture than a room wants
//   home.cut    — a planned building the world does not draw whole
import { walkTown } from '../doors.test.mjs';
import { treesIn } from '../dwell.test.mjs';
import { measure } from '../inside.mjs';
export const KINDS = ['home.shut', 'home.storey', 'home.room', 'home.yard', 'home.tree', 'home.throw', 'home.stair', 'home.small', 'home.bare', 'home.cut'];
const INSIDE = { 'stair.width': 'home.stair', 'stair.going': 'home.stair', 'stair.riser': 'home.stair', 'stair.foot': 'home.stair', 'room.small': 'home.small', 'room.bare': 'home.bare', 'storey.bare': 'home.bare', 'built.cut': 'home.cut' };
export function run(K, C, sq) {
  const { W, T, L, ST } = K, rr = sq.r || 0, x0 = (sq.gx - rr) * ST, z0 = (sq.gz - rr) * ST, x1 = (sq.gx + rr + 1) * ST, z1 = (sq.gz + rr + 1) * ST;
  for (const s of W.Settle.over(T, x0, z0, x1, z1, [])) {
    if (!(s.x >= x0 && s.x < x1 && s.z >= z0 && s.z < z1)) continue;
    const name = `${['village', 'town', 'city'][s.kind] || 'place'} ${s.name}`; let P, bad;
    try { P = W.Settle.plan(L, s); bad = walkTown(W, L, s, P); } catch (e) { C.add('home.throw', s.x, s.z, `${name}: walking it threw ${String(e && e.stack || e).slice(0, 300)}`, 10); continue; }
    C.unit('settlements'); C.unit('buildings', P.bld.length); C.unit('rooms', bad.nrooms); C.unit('yards', bad.nyards);
    for (const { b, why } of bad) { const x = (b.x0 + b.x1) >> 1, z = (b.z0 + b.z1) >> 1; if (why === 'shut') C.add('home.shut', x, z, `${name}: no way into the building ${b.x0},${b.z0}..${b.x1},${b.z1}${b.shop ? ' (' + b.shop.kind + ')' : ''}`, 2); else C.add('home.storey', x, z, `${name}: ${why} of the building ${b.x0},${b.z0}..${b.x1},${b.z1} is not reached`, 1.5); }
    for (const q of bad.rooms) C.add('home.room', (q.r[0] + q.r[2]) >> 1, (q.r[1] + q.r[3]) >> 1, `${name}: the room '${q.t}' of storey ${q.i} (${q.r.join(',')}) is not reached from its own storey`, 1 + (q.i ? 0 : .5), q.y);
    for (const b of P.bld) for (const t of treesIn(P, b)) C.add('home.tree', t.x, t.z, `${name}: a tree ${t.H} cells high stands inside the building ${b.x0},${b.z0}..${b.x1},${b.z1}`, 2);
    for (const b of P.bld) {
      const d = W.Dwell.lay(P, b); if (!d) continue; let F;
      try { F = measure(W, L, s, P, b, d); } catch (e) { C.add('home.throw', b.x0, b.z0, `${name}: measuring the building ${b.x0},${b.z0}..${b.x1},${b.z1} threw ${String(e && e.stack || e).slice(0, 300)}`, 10); continue; }
      for (const f of F) C.add(INSIDE[f.k], (b.x0 + b.x1) >> 1, (b.z0 + b.z1) >> 1, `${name}: ${f.k} of the building ${b.x0},${b.z0}..${b.x1},${b.z1}, storey ${f.i}${f.t ? " room '" + f.t + "'" : ''}: ${f.v} (wanted ${f.need})`, f.k === 'room.bare' ? 1 : 2);
    }
    for (const y of bad.yards) C.add('home.yard', y.x, y.z, `${name}: a garden of ${y.n} cells that nobody can walk into`, 1 + y.n / 2000);
  }
}
