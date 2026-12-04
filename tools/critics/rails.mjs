// The critic of the railways: every track of a square of the world (35_track.js: the loops round the towns of a region, the lines from
// town to town), as the generator answers along its axis, cell by cell (the walk the critic of the roads does: roads.mjs axis), and
// what stands on it. The plan of a track (closed loops, flat platforms, level crossings, the timetable) has tools/rail.test.mjs.
//   rail.lost    — along its axis a track has no bed of its own (it ends in the air, something else was laid over it)
//   rail.offline — the bed lies more than 3 cells off the grade line of the track
//   rail.step    — the bed jumps more than 2 cells from one cell to the next (a train follows the bed: it would leap), along its axis
//                  and along every track of it (Rail.lanes: the two of a double line, the tracks of a yard)
//   rail.wet     — the bed (on the ground or on a deck) lies under the water of its place
//   rail.clash   — a road or another track at the same point less than a train's height apart but not level (a deck too low over
//                  the track, a road laid along it: only a level crossing meets a track at its height)
//   rail.grade   — a stretch steeper than twice the grade the tracks are laid at (1 in 40; the bound of tools/rail.mjs test)
//   rail.bend    — a bend tighter than a train of three cars takes (radius under 40 cells)
//   rail.tree    — a tree, a giant, a bush or a fallen trunk of the wild stands on the bed
//   rail.house   — a building of a settlement plan stands on the bed
//   rail.stop    — a station no street, road or square comes within reach of, at its platform or at its door (a passenger cannot walk to it on a way)
import { axis } from './roads.mjs';
import { drivable } from './lib.mjs';
const BED = 5, WALK = 60, STEP = 2;
// The tracks of a bed, each along its own rails. The axis of a double line runs between its two tracks and that of a yard beside most of
// its tracks, so what stood on one track alone was never walked (a stone block a storey tall under the rails of one track of two: the
// report of 2026-12-03). What a wheel on that track stands on, cell by cell on either side of the axis at the track's distance: the
// land as it is built there, whoever laid it (off a bridge and out of a tunnel, where the land is not the bed)
export function lanes(K, C, r, inside) {
  const { G, T } = K, Rail = G.Rail, S = G.RD_STEP || 16; if (!Rail.lanes || !r.ln) return;
  const name = `track ${String(r.key).slice(0, 36)}`, prev = new Map();
  for (let i = 0; i + 1 < r.n; i++) {
    const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, d = Math.hypot(dx, dz) || 1;
    if (!inside(ax + dx / 2, az + dz / 2) || r.br && (r.br[i] >= .5 || r.br[i + 1] >= .5) || r.rtun && (r.rtun[i] || r.rtun[i + 1])) { prev.clear(); continue; }
    const n = Math.max(1, Math.round(d));
    for (let u = 0; u < n; u++) {
      const t = u / n, O = new Set(); for (const l of Rail.lanes(r, (i + t) * S)) if (Math.abs(l) > .5) { const k = Math.round(l * 2) / 2; O.add(k); O.add(-k); }
      for (const k of [...prev.keys()]) if (!O.has(k)) prev.delete(k);
      for (const l of O) {
        const x = Math.round(ax + dx * t - dz / d * l), z = Math.round(az + dz * t + dx / d * l); T.q = 0; T.dk = null; T.rdb = 0; const h = T.at(x, z);
        if (T.tn || T.rtn) { prev.delete(l); continue; }
        const p = prev.get(l); if (p != null && Math.abs(h - p) > STEP) C.add('rail.step', x, z, `${name}: its track ${Math.abs(l)} cells to the ${l < 0 ? 'left' : 'right'} of the axis: ${p.toFixed(1)} → ${h.toFixed(1)}`, Math.abs(h - p), h);
        prev.set(l, h);
      }
    }
  }
}
export const KINDS = ['rail.lost', 'rail.offline', 'rail.step', 'rail.wet', 'rail.clash', 'rail.grade', 'rail.bend', 'rail.tree', 'rail.house', 'rail.stop', 'rail.throw'];
export function run(K, C, sq) {
  const { W, G, T, L, ST } = K, Rail = G.Rail; if (!Rail || !Rail.ok(T)) return;
  const rr = sq.r || 0, x0 = (sq.gx - rr) * ST, z0 = (sq.gz - rr) * ST, x1 = (sq.gx + rr + 1) * ST, z1 = (sq.gz + rr + 1) * ST, inside = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1, where = sq.home ? 'home square' : `square ${sq.gx},${sq.gz}`;
  const tracks = Rail.list(T, x0, z0, x1, z1, 1), ctx = { P: 'rail', inside, onIsl: () => false, inJ: () => false }, seen = new Set();
  // how far a point is from the axis of any track of the square (cells; the bed is BED wide to either side)
  const near = (x, z, pad) => { for (const r of tracks) for (let i = 0; i + 1 < r.n; i++) { const ax = r.px[i], az = r.pz[i], bx = r.px[i + 1], bz = r.pz[i + 1]; if (Math.abs(x - ax) > 40 && Math.abs(x - bx) > 40 || Math.abs(z - az) > 40 && Math.abs(z - bz) > 40) continue; if (r.tn && (r.tn[i] || r.tn[i + 1]) || r.br && (r.br[i] >= .5 || r.br[i + 1] >= .5)) continue; const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < BED + pad) return r; } return null; };
  for (const r of tracks) {
    if (seen.has(r.key)) continue; seen.add(r.key); C.unit('tracks'); axis(K, C, r, ctx); lanes(K, C, r, inside);
    // the stations: a way a passenger walks comes to the platform
    // (a station is come to at its door, Rail.door: the kerb of the forecourt before its hall, which may stand 160 cells along the platform from its
    // middle. Asked at the middle alone, a station with a road to its hall was counted as one no way comes to: 25 in 12 worlds, 2026-12-03)
    for (const q of r.st || []) { const i = Math.min(r.n - 1, Math.max(0, Math.round(q.i))), x = r.px[i], z = r.pz[i]; if (!inside(x, z)) continue; C.unit('stations');
      let ok = false; for (const [cx, cz] of Rail.door ? [[x, z], Rail.door(T, r, q)] : [[x, z]]) for (let d = cx === x && cz === z ? 12 : 0; d <= WALK && !ok; d += 6) for (let a = 0; a < 16 && !ok; a++) { const px = cx + Math.cos(a * Math.PI / 8) * d, pz = cz + Math.sin(a * Math.PI / 8) * d; if (drivable(K, px, pz) || T.rd === 5) ok = true; }
      if (!ok) C.add('rail.stop', x, z, `station ${q.name || q.s && q.s.name || '?'}: no road, street, path or square within ${WALK} cells of its platform or of its door, ${where}`, 3); }
  }
  if (!tracks.length) return;
  { let n = 0;
    for (const t of T.smalls(x0, z0, x1, z1, [])) { n++; if (near(t.x + .5, t.z + .5, t.H > 24 ? 1.5 : 1)) C.add('rail.tree', t.x, t.z, `a tree (${t.sp || 'tree'}, ${t.H} cells) on a track, ${where}`, 1 + t.H / 20); }
    for (const t of T.giants(x0, z0, x1, z1, [])) { n++; if (near(t.x, t.z, t.r)) C.add('rail.tree', t.x, t.z, `a giant tree on a track, ${where}`, 4); }
    for (const t of T.unders(x0, z0, x1, z1, [])) { n++; if (near(t.x + .5, t.z + .5, 1)) C.add('rail.tree', t.x, t.z, `a ${t.kind} on a track, ${where}`, 1); } }
  { const SM = W.SM; for (const s of W.Settle.over(T, x0, z0, x1, z1, [])) { if (!inside(s.x, s.z)) continue; let P; try { P = W.Settle.plan(L, s); } catch (e) { continue; }
      let n = 0, at = null; for (let j = 0; j < P.S; j += 2) for (let i = 0; i < P.S; i += 2) if (P.m[j * P.S + i] === SM.BLD && near(P.ox + i, P.oz + j, -2)) { n++; at = at || [P.ox + i, P.oz + j]; }
      if (n) C.add('rail.house', at[0], at[1], `${n * 4} cells of buildings of ${s.name} on a track`, 2 + n / 20); } }
}
