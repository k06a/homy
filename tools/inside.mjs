// The inside of a building measured as a person meets it (docs/ARCHITECTURE.md "A building is as large as what is inside it needs").
// The blocks are the ones the game makes of the plan (Settle.draw with the stairs and partitions of 49_dwell.js), the furniture the items
// the game puts into them (Dwell.furnish). The measures are the building codes in the cells of the game (a cell is 0.2 m; widths one
// passes through are 1.15 of the real ones, build/scale.mjs):
//   stair.width — the clear width of every tread and landing: 5 cells, 1.0 m (IRC R311.7.1: 36 in; SP 55.13330: 0.9 m)
//   stair.going — the going of every tread: 2 cells to a riser of 1, 27 degrees (Approved Document K, private stair: 42 degrees at most)
//   stair.riser — every level between two floors has its tread: a riser is one cell, 0.2 m (Approved Document K: 220 mm at most)
//   stair.foot  — the floor before the first tread, the way one comes to it, is as long as the flight is wide (IRC R311.7.6: a landing
//                 not shorter than the stairs are wide)
//   stair.head  — a tread counts only with 2.0 m free over it, so a flight under a low slab shows as a missing tread
//   room.small  — a room to live in is 12 cells (2.4 m) in every direction in its largest part (IRC R304: 7 ft; the nationally described
//                 space standard: a single bedroom 2.15 m wide), a bathroom 7 (1.4 m), a hall or a corridor 5 (1.0 m)
//   room.bare   — a room to live in on any storey holds less than 3 pieces of furniture, a bathroom less than 2
//   storey.bare — a storey with rooms that got no furniture at all
//   built.cut   — a planned building the world does not draw whole (a corner of it lies where the columns belong to no settlement or to
//                 another one); nothing else is measured in it
//   storey.lost — storeys that stand on another building of the plan (the terraces of a stack, the flats over a row of shops) and that the
//                 stairs of no building reach: lost(W, P), per settlement
// measure(W, L, s, P, b, d) → [{ k, i (storey), t (room), v (measured), need }] for one building with a plan of its inside (d = Dwell.lay)
export const NEED = { W: 5, T: 2, HEAD: 10, ROOM: 12, BATH: 7, WAY: 5, ITEMS: 3 };
const LIVE = { living: 1, kitchen: 1, dining: 1, office: 1, play: 1, bed: 1, bed1: 1, bb: 1, bb1: 1, kl: 1, kd: 1, studio: 1, cot: 1, work: 1 };
const WAYS = { hall: 1, corr: 1 };
// the blocks of a building as the game draws them: solid(x, y, z), and a stand-in world for Dwell.furnish
export function blocks(W, L, s, b, d) {
  const gy = s.y, x0 = b.x0 - 2, z0 = b.z0 - 2, nx = b.x1 - b.x0 + 5, nz = b.z1 - b.z0 + 5, yb = gy + d.base.y0 - 2, ny = d.n * d.fh + 12, vox = new Uint16Array(nx * nz * ny);
  const put = (x, y, z, id, soft) => { if (soft) return; const lx = x - x0, lz = z - z0, yy = y - yb; if (lx < 0 || lz < 0 || lx >= nx || lz >= nz || yy < 0 || yy >= ny) return; vox[(lz * nx + lx) * ny + yy] = id; };
  for (let Z = Math.floor(z0 / 16) * 16; Z < z0 + nz; Z += 16) for (let X = Math.floor(x0 / 16) * 16; X < x0 + nx; X += 16) W.Settle.draw(L, X, Z, put);
  const get = (x, y, z) => { const lx = x - x0, lz = z - z0, yy = y - yb; return lx < 0 || lz < 0 || lx >= nx || lz >= nz || yy < 0 || yy >= ny ? 0 : vox[(lz * nx + lx) * ny + yy]; };
  return { get, gy, w: { get, transp: new Uint8Array(65536), occAt: () => 0 } };
}
export function measure(W, L, s, P, b, d, opt = {}) {
  const out = [], drawn = (x, z) => { const X = x & ~15, Z = z & ~15; return W.Settle.at(L.T, X, Z) === s && !(s.x + s.R < X || s.x - s.R > X + 15 || s.z + s.R < Z || s.z - s.R > Z + 15); };
  if (!(drawn(b.x0, b.z0) && drawn(b.x1, b.z0) && drawn(b.x0, b.z1) && drawn(b.x1, b.z1))) return [{ k: 'built.cut', i: 0, v: 0, need: 1 }];
  const B = blocks(W, L, s, b, d), { get, gy } = B, Y0 = gy + d.base.y0, fh = d.fh, st = d.st;
  // a place to stand: a solid cell under the feet and HEAD free cells over it
  const stand = (x, z, y) => { if (!get(x, y - 1, z)) return false; for (let k = 0; k < NEED.HEAD; k++) if (get(x, y + k, z)) return false; return true; };
  // ---- the stairs: every level between two floors, read in the frame of the stairs over the two flights and the landing ----
  if (st) {
    const sb = d.sb == null ? d.s0 : d.sb, wb = st.e - 2 * st.SW;
    for (let i = sb; i < d.n - 1; i++) {
      let wmin = 1e9, gmin = 1e9, miss = 0;
      for (let y = Y0 + i * fh + 1; y < Y0 + (i + 1) * fh; y++) {
        // the tread of this level: the cells one can stand on, per line across the flight (u) the clear run of cells (w)
        let nu = 0, wl = 1e9;
        for (let u = st.u0; u <= st.uE; u++) { let run = 0, best = 0; for (let w = wb; w <= st.e; w++) { const p = st.pt(u, w); if (stand(p[0], p[1], y)) { run++; if (run > best) best = run; } else run = 0; } if (best) { nu++; if (best < wl) wl = best; } }
        if (!nu) { miss++; continue; }
        if (wl < wmin) wmin = wl; if (nu < gmin) gmin = nu;
      }
      let foot = 0; for (; foot < NEED.W; foot++) { let free = 1; for (let w = st.e - st.SW + 1; w <= st.e; w++) { const p = st.pt(st.u0 - 1 - foot, w); if (!stand(p[0], p[1], Y0 + i * fh)) free = 0; } if (!free) break; }
      if (foot < NEED.W) out.push({ k: 'stair.foot', i, v: foot, need: NEED.W });
      if (miss) out.push({ k: 'stair.riser', i, v: miss, need: 0 });
      if (wmin < NEED.W) out.push({ k: 'stair.width', i, v: wmin, need: NEED.W });
      if (gmin < NEED.T) out.push({ k: 'stair.going', i, v: gmin, need: NEED.T });
    }
  }
  // ---- the rooms: the largest part of each (an L round the stairs has two), in cells inside the walls ----
  const dims = q => (q.L ? q.L.map(p => d.rect(...p)) : [q.r]).map(r => [r[2] - r[0] + 1, r[3] - r[1] + 1]);
  if (!b.out) for (const rm of d.rooms) for (const q of rm.rs) {
    const need = LIVE[q.t] ? NEED.ROOM : q.t === 'bath' ? NEED.BATH : WAYS[q.t] ? NEED.WAY : 0; if (!need) continue;
    const m = Math.max(...dims(q).map(a => Math.min(a[0], a[1])));
    if (m < need) out.push({ k: 'room.small', i: rm.i, t: q.t, v: m, need });
  }
  // ---- the furniture: every storey the game furnishes, by the game's own code ----
  if (!opt.bare && !b.out) for (const rm of d.rooms) {
    let list; try { list = W.Dwell.furnish(B.w, { P, b, gy, lv: new Map() }, rm.i); } catch (e) { out.push({ k: 'storey.bare', i: rm.i, v: 'threw ' + String(e && e.message || e).slice(0, 120), need: 1 }); continue; }
    if (!list.length) { out.push({ k: 'storey.bare', i: rm.i, v: 0, need: 1 }); continue; }
    for (const q of rm.rs) {
      const need = LIVE[q.t] ? NEED.ITEMS : q.t === 'bath' ? 2 : 0; if (!need) continue;
      const r = q.r, n = list.filter(o => o.x + o.d[0] / 2 >= r[0] && o.x + o.d[0] / 2 <= r[2] + 1 && o.z + o.d[2] / 2 >= r[1] && o.z + o.d[2] / 2 <= r[3] + 1).length;
      if (n < need) out.push({ k: 'room.bare', i: rm.i, t: q.t, v: n, need });
    }
  }
  return out;
}
// the buildings of a plan that begin above the ground with rooms of their own and that no stairs climb into
export function lost(W, P) {
  const got = new Set();   // the volumes over a building with stairs, up to the storey its stairs reach
  for (const b of P.bld) { const d = W.Dwell.lay(P, b), B = d && d.st && d.base; if (B) for (const o of P.bld) for (const v of o.vols) if (v.y0 > B.y0 && v.y0 < B.y0 + d.n * d.fh && v.x0 >= B.x0 && v.x1 <= B.x1 && v.z0 >= B.z0 && v.z1 <= B.z1) got.add(v); }
  return P.bld.filter(b => !b.lmk && b.vols.length && b.vols.every(v => v.y0 >= 11) && b.vols.some(v => v.f0 >= 1 && v.door >= 0 && v.slab && v.gl !== 0 && !v.lo) && !b.vols.some(v => got.has(v)));
}
// every building with an inside of the settlements of a land round its origin (R cells of the settlement grid each way)
export function* buildings(W, L, R = 2) {
  for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) {
    const s = W.Settle.cell(L.T, gx, gz).s; if (!s) continue;
    const P = W.Settle.plan(L, s);
    for (const b of P.bld) { const d = W.Dwell.lay(P, b); if (d) yield { s, P, b, d }; }
  }
}
