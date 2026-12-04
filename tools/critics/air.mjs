// The critic of the air over the runways: the obstacle limitation surfaces of every field of a square (the airports of 38_air.js, the
// seaplane docks of 38_dock.js), measured on the real blocks. The surfaces are the ones an aerodrome is held to (ICAO Annex 14 vol. I
// ch. 4, tables 4-1 and 4-2) for the runway the fields have: 168 m, code number 1, non-instrument. In cells of 20 cm, over the field:
//   · the strip: 30 m (150 cells) to either side of the centre line and beyond each threshold, at the height of the field;
//   · the approach and the take-off climb surface of each end (one trapezoid for code 1): 60 m wide at the end of the strip, 10% wider
//     to each side per cell, rising 5% (1 in 20), 1600 m long;
//   · the transitional surface: outwards from the sides of the strip and of the trapezoid, rising 20% (1 in 5) to 45 m.
// The critic keeps the numbers itself and asks the world only where a field lies and how its frame runs: it never asks the generator
// what the generator thinks the surfaces are. Every block higher than the surface over its cell is a fault:
//   air.land  — the ground itself (a hill, a bank, a rock of the land) stands over a surface
//   air.tree  — a tree (a giant, an ordinary tree) reaches over a surface
//   air.thing — anything else does: a house, a mast, a deck, a lamp, a nest; the finding names the block and the place
// What a field built itself inside its own rectangle stands by its plan (the terminal, the tower) and is not looked at.
// The map has no end and a column costs a few milliseconds, so the critic samples: near a runway (NEAR cells beyond the strip, where
// a surface is lower than an ordinary tree) every second column, further out (to FAR, where only a giant or a tower reaches) every
// ninth, and only as far to the sides as a giant reaches over the transitional surface. Faults next to each other are one spot.
import { forget, where } from './lib.mjs';
const RL = 420, IN = 150, D0 = 150, DIV = .1, SL = .05, LEN = 8000, TR = .2, TOP = 225;
const NEAR = 1200, NEAR_E = 300, FAR = 3600, FAR_E = 120, TOL = 1, SPOT = 64;
export const KINDS = ['air.land', 'air.tree', 'air.thing', 'air.throw'];
// the height over the field a surface allows at (u, v) of the frame of a runway (Infinity: no surface over this point)
export function over(u, v) {
  const d = Math.max(0, Math.abs(u) - RL - D0); if (d > LEN) return Infinity;
  const e = Math.abs(v) - IN - DIV * d; if (e <= 0) return SL * d;
  const h = SL * d + TR * e; return h < TOP ? h : Infinity;
}
export function run(K, C, sq, opt = {}) {
  const { W, G, T, L, ST } = K, Air = W.Air; if (!Air || !Air.ok(T)) return;
  const AG = ST * 4, rr = sq.r || 0, x0 = (sq.gx - rr) * ST, z0 = (sq.gz - rr) * ST, x1 = (sq.gx + rr + 1) * ST, z1 = (sq.gz + rr + 1) * ST;
  const seen = run.seen && run.seen.K === K ? run.seen : (run.seen = { K, s: new Set() }), LSY = L.sy, M = W.MAT;
  const mat = id => { const m = L.pm[id]; for (const k in M) if (M[k] === m) return k; return 'block'; };
  const fields = [];
  for (let rz = Math.floor(z0 / AG); rz <= Math.floor((z1 - 1) / AG); rz++) for (let rx = Math.floor(x0 / AG); rx <= Math.floor((x1 - 1) / AG); rx++)
    for (const A of [Air.site(T, rx, rz), Air.dok && Air.dok(T) ? Air.dsite(T, rx, rz) : null]) if (A && !seen.s.has(A.key)) { seen.s.add(A.key); fields.push(A); }
  for (const A of fields) {
    C.unit(A.dock ? 'docks' : 'airports');
    const own = (x, z) => A.dock ? x >= A.x0 && x <= A.x1 && z >= A.z0 && z <= A.z1 : Air.inside(A, x, z, 0);
    const U = RL + D0 + FAR, V = IN + DIV * FAR + NEAR_E, ax = Math.abs(A.dx) * U + Math.abs(A.nx) * V, az = Math.abs(A.dz) * U + Math.abs(A.nz) * V;
    const spots = new Map(); let cols = 0;
    for (let cz = Math.floor((A.z - az) / 16); cz <= Math.floor((A.z + az) / 16); cz++) for (let cx = Math.floor((A.x - ax) / 16); cx <= Math.floor((A.x + ax) / 16); cx++) {
      const mx = cx * 16 + 8, mz = cz * 16 + 8, eu = (mx - A.x) * A.dx + (mz - A.z) * A.dz, ev = (mx - A.x) * A.nx + (mz - A.z) * A.nz;
      const d = Math.max(0, Math.abs(eu) - RL - D0), e = Math.abs(ev) - IN - DIV * d;
      const near = d <= NEAR && e <= NEAR_E, far = d <= FAR && e <= FAR_E; if (!near && !far) continue;
      if (opt.all ? false : near ? (cx + cz) & 1 : ((cx % 3) + 3) % 3 || ((cz % 3) + 3) % 3) continue;
      const col = L.col(cx, cz); cols++;
      for (let o = 0; o < 256; o++) {
        const x = cx * 16 + (o & 15), z = cz * 16 + (o >> 4); if (own(x, z)) continue;
        const u = (x + .5 - A.x) * A.dx + (z + .5 - A.z) * A.dz, v = (x + .5 - A.x) * A.nx + (z + .5 - A.z) * A.nz, lim = A.y + over(u, v); if (lim >= LSY) continue;
        const top = L.topOf(col, o, LSY - 1); if (top <= lim + TOL) continue;
        const id = L.get(x, top, z); if (L.transp[id] === 2) continue;   // water (a lake higher than the field: the land's own fault is its bed or its bank)
        const key = Math.floor(x / SPOT) + ',' + Math.floor(z / SPOT), s = spots.get(key);
        if (!s) spots.set(key, { x, z, top, lim, id, n: 1 }); else { s.n++; if (top - lim > s.top - s.lim) { s.x = x; s.z = z; s.top = top; s.lim = lim; s.id = id; } }
      }
      if (cols % 600 === 0) forget(K);
    }
    C.unit('columns over the surfaces', cols);
    // what each spot is: the land itself, a tree of the wild, or a thing
    for (const s of spots.values()) {
      const u = (s.x + .5 - A.x) * A.dx + (s.z + .5 - A.z) * A.dz, v = (s.x + .5 - A.x) * A.nx + (s.z + .5 - A.z) * A.nz, d = Math.max(0, Math.abs(u) - RL - D0);
      const at = `${(s.top - s.lim).toFixed(0)} cells over the ${d > 0 ? Math.abs(v) <= IN + DIV * d ? 'approach' : 'transitional' : Math.abs(v) <= IN ? 'strip' : 'transitional'} surface of ${A.dock ? 'the dock of ' : ''}${A.name} (${(s.lim - A.y).toFixed(0)} allowed over the field, ${d.toFixed(0)} cells beyond the strip, ${Math.abs(v).toFixed(0)} from the centre line; ${s.n} cells of the spot)`;
      T.q = 0; const h = T.at(s.x, s.z);
      let tree = null;
      for (const t of T.giants(s.x, s.z, s.x, s.z, [])) if (Math.hypot(t.x - s.x, t.z - s.z) <= t.H * .5) tree = `a giant tree of ${t.H} cells`;
      if (!tree) for (const t of T.smalls(s.x - 1, s.z - 1, s.x + 1, s.z + 1, [])) if (t.y + t.H + 4 >= s.top) tree = `a tree (${t.sp || 'tree'}, ${t.H} cells)`;
      if (h > s.lim + TOL) C.add('air.land', s.x, s.z, `the ground (${(h - s.lim).toFixed(0)} cells of it${tree ? ', and ' + tree + ' on it' : ''}) ${at}`, 2 + (s.top - s.lim) / 4, s.top);
      else if (tree) C.add('air.tree', s.x, s.z, `${tree} ${at}`, 2 + (s.top - s.lim) / 4, s.top);
      else C.add('air.thing', s.x, s.z, `${mat(s.id)}, ${(s.top - h).toFixed(0)} cells over the ground (${where(K, s.x, s.z)}), ${at}`, 2 + (s.top - s.lim) / 4, s.top);
    }
    forget(K);
  }
}
