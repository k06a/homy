// The inside of the houses of villages and towns (49_dwell.js) checked on the blocks the game draws (Settle.draw, the same columns):
//   door  — straight in through the front door of a house (not a shop) the way is free: no partition, stair or wall within 1.6 m (8 cells) across the doorway
//   fall  — from no place to stand inside (solid with 1.2 m free over it) can one step off the stairs, a landing or the edge of a stairwell into a drop of 0.6 m (3 cells) or more:
//           every such edge has a wall or a railing (anything solid up to 0.8 m over the feet)
//   (the doorway of a lift is shut by its landing door)
//   (a box of the plan's street furniture inside a house is told apart and not counted: it is not the house's own)
//   grade — the plan critic (42_plan.js Grade.dwell): the mean score and the share of insides with an error (gw 44: at most GRADE_ERR)
//   tree  — no tree of the plan stands inside a building: its trunk is in the footprint of no volume it would reach (a house on posts is a
//           building too: a tree in the yard under it grows through its floor)
//   bed   — a bedroom holds its bed with a way round it: a double bed (1.8 x 2.2 m) wants 16 x 17 cells clear, a single bed 10 x 14;
//           (a bath beside it: 10 cells more along the long side)
// Anton (2026-12-02, Sundberg): one could fall off the wrong side of the stairs up, a wall stood opposite the door, the bedroom was too small.
//   node tools/dwell.test.mjs              — the seeds of doors.test.mjs; GW=n another generator version, list = every failure printed
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, fakeLand } from './doors.test.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GRADE_ERR = .25;   // gw 44: the share of insides the critic may still find an error in
const FREE = 8, DROP = 3, GUARD = 4, BODY = 6;   // a place to stand has BODY free cells over it (1.2 m: the body, not the head, which may pass under a slab)
const loc = (d, x, z) => { for (let u = -1; u <= d.len; u++) for (let w = -1; w <= d.dep; w++) { const p = d.pt(u, w); if (p[0] === x && p[1] === z) return [u, w]; } return [x, z]; };   // the frame (u along the front, w in) of a cell
// the trees of a plan that stand inside a building: the trunk in the footprint of a volume whose floor the tree reaches
// (a volume up to 3 cells high is a floor and not a building: the round platform under the tree of a village)
export const treesIn = (P, b) => P.trees.filter(t => b.vols.some(v => v.h > 3 && t.x >= v.x0 && t.x <= v.x1 && t.z >= v.z0 && t.z <= v.z1 && (v.y0 | 0) < t.H));
export const BED = { bed: [16, 17], bed1: [10, 14], bb: [16, 27], bb1: [10, 24] };   // the clear room a bed wants: short side, long side (bb: with a bath beside it)
// check one building with a plan of the inside; returns [{ k: 'door' | 'fall' | 'bed', at }]
export function checkHouse(X, L, s, P, b, d) {
  const out = [], gy = s.y, Y0 = gy + d.base.y0, x0 = b.x0 - 1, z0 = b.z0 - 1, nx = b.x1 - b.x0 + 3, nz = b.z1 - b.z0 + 3;
  const yb = Y0 - 2, ny = d.n * d.fh + 8, vox = new Uint8Array(nx * nz * ny);
  const put = (x, y, z, id, soft) => { if (soft) return; const lx = x - x0, lz = z - z0, yy = y - yb; if (lx < 0 || lz < 0 || lx >= nx || lz >= nz || yy < 0 || yy >= ny) return; vox[(lz * nx + lx) * ny + yy] = id ? 1 : 0; };
  for (let Z = Math.floor(z0 / 16) * 16; Z < z0 + nz; Z += 16) for (let Xc = Math.floor(x0 / 16) * 16; Xc < x0 + nx; Xc += 16) X.Settle.draw(L, Xc, Z, put);
  // the landing doors of a lift are things, not blocks of the plan: one stands shut in every doorway the car is not behind (77_hoist.js Hoist.doors)
  { const h = X.Dwell.hoist && X.Dwell.hoist(d, gy); if (h) for (const y of h.y) for (let a = -1; a <= 1; a++) for (let k = 0; k < 9; k++) put(h.door[0] + (h.ax ? 0 : a), y + k, h.door[1] + (h.ax ? a : 0), 1); }
  const at = (x, y, z) => { const lx = x - x0, lz = z - z0, yy = y - yb; return lx < 0 || lz < 0 || lx >= nx || lz >= nz || yy < 0 || yy >= ny ? 0 : vox[(lz * nx + lx) * ny + yy]; };
  // door: the box in front of the doorway, a storey's feet to 1.8 m, FREE cells deep
  const dw = d.base.dw | 0, dm = d.mr ? d.len - 1 - d.mid : d.mid;   // the frame of the plan may be mirrored: the door stays in the middle of the wall
  // (the ground floor of a shop is the shop's: 47_venue.js; a storey over another building of a stack is entered by that one's stairs)
  const stacked = P.bld.some(o => o !== b && o.x0 <= b.x1 && o.x1 >= b.x0 && o.z0 <= b.z1 && o.z1 >= b.z0 && (o = X.Dwell.lay(P, o)) && o.st && o.base.y0 < d.base.y0);
  if (!b.shop && !stacked) for (let u = dm - dw; u <= dm + dw && !out.length; u++) for (let w = 1; w <= FREE; w++) { const [x, z] = d.pt(u, w); let hit = 0; for (let y = Y0; y < Y0 + 9; y++) if (at(x, y, z)) hit = 1; if (hit) { const box = P.boxes.find(q => q[0] <= x && q[3] >= x && q[2] <= z && q[5] >= z); out.push({ k: box ? 'street' : 'door', at: [u, w], box }); break; } }
  // fall: a walker as wide as the player (2 x 2 cells, 9 cells of headroom, steps of 1 up, a tread, and 4 down; doors.test.mjs climbs 2 from the street) goes from the
  // floor of the ground storey wherever it can inside the walls; from every place it gets to, a step aside where its body (BODY cells)
  // fits but the floor is DROP or more cells lower is a fall
  const v = d.base, PW = 2, HEAD = 9, UP = 1, DOWN = 4, ins = (x, z) => x > v.x0 && x + PW - 1 < v.x1 && z > v.z0 && z + PW - 1 < v.z1;
  const free = (x, z, y, h) => { for (let a = 0; a < PW; a++) for (let c = 0; c < PW; c++) for (let k = 0; k < h; k++) if (at(x + a, y + k, z + c)) return false; return true; };
  const sup = (x, z, y) => { for (let a = 0; a < PW; a++) for (let c = 0; c < PW; c++) if (at(x + a, y - 1, z + c)) return true; return false; };
  const stand = (x, z, y) => ins(x, z) && y + HEAD < yb + ny && free(x, z, y, HEAD) && sup(x, z, y);   // (only as high as drawn)
  const seen = new Set(), Q = [], K = (x, y, z) => (x - x0) + nx * ((z - z0) + nz * (y - yb));
  for (let z = v.z0 + 1; z < v.z1; z++) for (let x = v.x0 + 1; x < v.x1; x++) if (stand(x, z, Y0) && !seen.has(K(x, Y0, z))) { seen.add(K(x, Y0, z)); Q.push([x, Y0, z]); }
  let falls = 0;
  while (Q.length) {
    const [x, y, z] = Q.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X2 = x + dx, Z2 = z + dz; if (!ins(X2, Z2)) continue;
      let to = null; for (let yy = y + UP; yy >= y - DOWN; yy--) if (stand(X2, Z2, yy)) { to = yy; break; }
      if (to != null) { const k = K(X2, to, Z2); if (!seen.has(k)) { seen.add(k); Q.push([X2, to, Z2]); } continue; }
      if (!free(X2, Z2, y, BODY)) continue;   // a wall, a railing: the body does not get there
      let t = y - 1; while (t > yb && !sup(X2, Z2, t + 1)) t--;
      if (y - (t + 1) >= DROP && ++falls === 1) { const uw = loc(d, x, z), u2 = loc(d, X2, Z2); out.push({ k: 'fall', at: ['u', uw[0], 'w', uw[1], 'y', y - Y0, 'to u', u2[0], 'w', u2[1]], drop: y - t - 1 }); }
    }
  }
  // bed: the bedrooms of the plan
  for (const r of d.rooms) for (const q of r.rs) {
    const m = BED[q.t]; if (!m) continue;
    // (gw 44: a room in the L round the stairs holds its bed in one of its parts, the bath of a bb in the other)
    const rs = q.L ? q.L.map(p => d.rect(...p)) : [q.r], mb = q.L ? BED[q.t === 'bb' ? 'bed' : q.t === 'bb1' ? 'bed1' : q.t] : m;
    const ok = rs.some(r => { const a = r[2] - r[0] + 1, c = r[3] - r[1] + 1; return Math.min(a, c) >= mb[0] && Math.max(a, c) >= mb[1]; });
    if (!ok) out.push({ k: 'bed', at: [r.i, q.t, rs.map(r => (r[2] - r[0] + 1) + 'x' + (r[3] - r[1] + 1)).join('+')] });
  }
  return out;
}
if (import.meta.url === new URL('file://' + path.resolve(process.argv[1] || '')).href) {
  const X = load(), GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
  const seeds = (process.env.SEEDS || '20261139,20261140,7,123456,99,20261133,4242,31337,555,8080,2718,161803').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
  const KIND = process.env.KIND, list = process.argv[2] === 'list', t0 = performance.now();
  let houses = 0, score = 0, graded = 0; const by = { door: 0, fall: 0, bed: 0, street: 0, tree: 0 }, errk = {};
  for (const [n, seed] of seeds.entries()) {
    const site = SITES[n % SITES.length], T = new X.Terr(seed, 120, 124, { site, gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
      const s = X.Settle.cell(T, gx, gz).s; if (!s || (KIND != null && s.kind !== +KIND)) continue;
      const P = X.Settle.plan(L, s);
      for (const b of P.bld) {
        for (const t of treesIn(P, b)) { by.tree++; if (list) console.log(`  seed ${seed} ${s.name} (kind ${s.kind}) ${b.x0},${b.z0}..${b.x1},${b.z1}: tree at ${t.x},${t.z}, ${t.H} cells high`); }
        const d = X.Dwell.lay(P, b); if (!d) continue; houses++;
        const g = X.Grade.dwell(d).g; score += g.score; if (g.errs) graded++; for (const q of g.list) if (q.e) errk[q.k + ' ' + q.t] = (errk[q.k + ' ' + q.t] || 0) + 1;
        for (const f of checkHouse(X, L, s, P, b, d)) { by[f.k]++; if (list) console.log(`  seed ${seed} ${s.name} (kind ${s.kind}) ${b.x0},${b.z0}..${b.x1},${b.z1} len ${d.len} dep ${d.dep} n ${d.n}${d.st ? d.st.side ? ' side stairs' : ' stairs' : ''}: ${f.k} ${JSON.stringify(f.at)}${f.drop ? ' drop ' + f.drop : ''}`); }
      }
    }
  }
  // grade: the plan critic (42_plan.js Grade.dwell) on every inside: since gw 44 the plans are chosen by it, at most GRADE_ERR of them
  // may keep an error (a room too small for what it is for, mostly: the smallest houses of the towns)
  const share = graded / Math.max(1, houses), gbad = GW >= 44 && share > GRADE_ERR;
  console.log(`grade: mean ${(score / Math.max(1, houses)).toFixed(1)}, ${(100 * share).toFixed(1)} % with an error${GW >= 44 ? ` (bar ${100 * GRADE_ERR} %)` : ''}; ` + Object.entries(errk).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', '));
  const bad = by.door + by.fall + by.bed + by.tree + (gbad ? 1 : 0);
  console.log(`${bad ? 'FAILED' : 'ok'}: ${houses} houses with rooms, ${by.door} with a wall in front of the door, ${by.fall} with a fall off the stairs, ${by.bed} small bedrooms, ${by.tree} trees inside a building (GW ${GW}) ${Math.round((performance.now() - t0) / 1000)} s${by.street ? `; not counted: ${by.street} with street furniture of the plan (a lamp, a sign) inside, in front of the door (34_settle.js boxes)` : ''}`);
  process.exit(bad ? 1 : 0);
}
