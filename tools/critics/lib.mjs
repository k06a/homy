// The critics of the world generators (tools/critics.test.mjs): what they share.
// A critic looks at a made world and lists what must never be there (docs/ARCHITECTURE.md "Critics of the worlds"). It never repairs and
// never knows how the thing was made: it asks the world the questions the game asks it (the navigator for a way, the ground finder for
// where a wheel stands, the blocks for what is in the way), so a fault it lists is a fault a player meets.
//   · a world: one seed, the options a new player gets, the whole game in a Node vm (tools/gen/load.mjs, the path the workers take);
//   · places: the home and a few squares far away, picked by the seed (the map has no end, a critic samples it);
//   · a finding: { kind, x, z, y, sev, msg }: counted per kind, the worst listed with the seed and the place, so anyone can stand there:
//     SEED=<n> AT=<x,z> repeats it (tools/critics.test.mjs).
import { game, land, dice } from '../gen/lib.mjs';
export { game, dice };

// ---- the world of a seed, as a new player gets it (the site is drawn from the seed so that every kind of land is met over the runs) ----
const SITES = [['town'], ['any'], ['river'], ['town', 'river'], ['mount'], ['lake', 'forest'], ['sea'], ['town', 'sea'], ['forest'], ['river', 'mount'], ['island', 'sea'], ['town', 'mount']];
export function spec(seed) { const d = dice(seed ^ 0x5eed); const site = SITES[d(SITES.length)]; return { seed, site: site[0] === 'any' ? 'any' : site, town: 2, furnish: false }; }
export function world(W, seed, opt = {}) {
  const sp = Object.assign(spec(seed), opt.spec || {}), w = land(W, sp), L = w.L, T = L.T, G = W.G;
  W.Walk.w = L; if (W.Fauna) W.Fauna.w = L;   // the one finder of the ground (71_ground.js) reads the world the player walks in
  G.Navi.full = 1;   // every town on the way with its streets (in the game a town far ahead gets them as the player comes near)
  return { W, G, L, T, seed, spec: sp, id: `seed ${seed} ${JSON.stringify(sp.site)}`, ST: W.ST_G };
}
// free the blocks made so far (a critic walks tens of thousands of columns; the generator's own caches stay)
export function forget(K) { K.L.cols.clear(); K.L.lastCol = null; }

// ---- the squares a critic looks at: the one round the home and n more, far away, drawn from the seed ----
// FAR: how far (in settlement cells of ST_G) a far square may lie: 400 cells = 128 km, the map a player can cross in a plane
export function squares(K, n, far = 400) {
  const d = dice(K.seed ^ 0x51a7e5), out = [{ gx: 0, gz: 0, r: 3, home: true }];
  for (let i = 0; i < n; i++) out.push({ gx: d(2 * far + 1) - far, gz: d(2 * far + 1) - far, r: 1, home: false });
  return out;
}

// ---- the findings of one critic ----
export class Critic {
  constructor(name) { this.name = name; this.kinds = new Map(); this.units = {}; this.t0 = performance.now(); this.notes = []; }
  // what was looked at, to read the counts against (cells of road, destinations, lanes …)
  unit(u, n = 1) { this.units[u] = (this.units[u] || 0) + n; }
  // a fault of a kind at a place; sev: how bad (the larger the worse: the list of the worst is sorted by it)
  add(kind, x, z, msg, sev = 1, y) { let k = this.kinds.get(kind); if (!k) this.kinds.set(kind, k = { n: 0, top: [] }); k.n++; k.top.push({ x: Math.round(x), z: Math.round(z), y: y == null ? undefined : Math.round(y), sev, msg }); if (k.top.length > 64) { k.top.sort((a, b) => b.sev - a.sev); k.top.length = 16; } }
  note(s) { this.notes.push(s); }
  count(kind) { const k = this.kinds.get(kind); return k ? k.n : 0; }
  worst(kind, n = 3) { const k = this.kinds.get(kind); return k ? k.top.slice().sort((a, b) => b.sev - a.sev).slice(0, n) : []; }
}

// ---- a body driven along a line on the real blocks ----
// The line is one of the navigator (Navi.line: { pts, cum, L }); the body is as wide as a car and as tall as body.ht. At every cell along
// the line the wheels stand where the one ground finder of the game puts them (Ground.at with the default of feet and wheels), across the
// whole width; the limits are the ones of the driving physics (78_drive.js): a step of DRIVE_STEP cells is climbed, anything higher is
// hit; water is not driven into; nothing solid may stand in the body. Faults next to each other are one spot (SPOT cells along the line).
//   step  — the ground under the middle jumps more than a wheel climbs (up or down)
//   wall  — something solid stands in the body over the ground (within the height the physics looks at, WALL cells): a block, a trunk, a
//           post, the wall of a house, the face of a cutting; `what` says the material
//   hole  — nothing to stand on (the road ends in the air, a pit deeper than a fall the ground finder follows)
//   wet   — water under the wheels
//   edge  — under one side of the body the ground is more than a step off the middle (half the car hangs over a drop or rides a bank)
//   scrape — the same, but only the outer part of the width touches it (the drivers of the game pass when the inner CORE of their width
//           is free: a mirror on a railing)
//   low   — something solid over the body's lower part but under its roof (a deck or a crown too low to pass under)
//   steep — the slope over SLOPE cells is more than a car climbs (CLIMB)
export const BODY = { car: { hw: 5, ht: 10, name: 'car' }, bus: { hw: 6.5, ht: 16, name: 'bus' } };
const SPOT = 12, WALL = 8, SLOPE = 16, CLIMB = .26, CORE = .7;   // CORE: the inner part of the width that must stay free for a driver of the game to pass (74_town_ahead.js AHEAD.core, Taxi.core)
export function sweep(K, l, s0, s1, body, each) {
  const { G, L, W } = K, Gr = G.Ground, STEP = G.DRIVE_STEP || 2, M = W.MAT, mat = id => { const m = L.pm[id]; for (const k in M) if (M[k] === m) return k; return 'block'; };
  const reseat = (x, z, y) => { const X = Math.floor(x), Z = Math.floor(z); let g = Gr.cell(L, X, Z, Math.min(L.sy - 2, Math.floor(y) + 40), Math.max(1, Math.floor(y) - 80), 4); return g < 0 ? null : g; };
  const p0 = G.Navi.at(l, s0), T = K.T; let y; { const h = T.at(Math.floor(p0.x), Math.floor(p0.z)); y = reseat(p0.x, p0.z, Math.max(h, T.rdb || 0) + 2); if (y == null) y = h + 1; }
  const spots = [], hist = []; let cur = null, n = 0;
  const hit = (kind, x, z, yy, sev, what) => { const s = hist.length; if (cur && cur.s1 >= n - SPOT) { cur.s1 = n; cur.n++; if (sev > cur.sev) { cur.sev = sev; cur.kind = kind; cur.x = x; cur.z = z; cur.y = yy; cur.what = what; } cur.kinds[kind] = (cur.kinds[kind] || 0) + 1; return; } cur = { kind, x, z, y: yy, sev, what, s0: n, s1: n, n: 1, kinds: { [kind]: 1 } }; spots.push(cur); };
  for (let s = s0; s <= s1; s += 1, n++) {
    const p = G.Navi.at(l, s), sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), X = Math.floor(p.x), Z = Math.floor(p.z);
    let g = Gr.at(p.x, p.z, y);
    if (g == null) {
      // nothing within a step: what is it
      const up = Gr.hit(L, X, Z, Math.floor(y), Math.floor(y) + 4); let id = 0; for (let Y = Math.floor(y) + 3; Y > y - 8 && !id; Y--) { const b = L.get(X, Y, Z); if (b && L.transp[b] === 2) id = b; }
      const r = reseat(p.x, p.z, y);
      if (id) hit('wet', p.x, p.z, y, 6, 'water'); else if (up >= 0) hit('wall', p.x, p.z, y, 8 + (r == null ? 0 : Math.min(40, Math.abs(r - y))), mat(L.get(X, up, Z)) + (r == null ? '' : `, ${Math.round(r - y)} cells high`)); else hit('hole', p.x, p.z, y, 7, r == null ? 'nothing under the wheels' : `a drop of ${Math.round(y - r)} cells`);
      if (r != null) y = r; hist.push(y); if (each) each(p, y, null); continue;
    }
    const d = g - y; if (Math.abs(d) > STEP) hit('step', p.x, p.z, g, 3 + Math.abs(d), `${d > 0 ? 'up' : 'down'} ${Math.abs(d).toFixed(1)} cells`);
    { const b = L.get(X, Math.floor(g), Z); if (b && L.transp[b] === 2) hit('wet', p.x, p.z, g, 6, 'water'); }
    y = g; hist.push(g);
    if (hist.length > SLOPE) { const sl = (g - hist[hist.length - 1 - SLOPE]) / SLOPE; if (Math.abs(sl) > CLIMB) hit('steep', p.x, p.z, g, 2 + Math.abs(sl) * 4, `1 in ${(1 / Math.abs(sl)).toFixed(1)}`); }
    // across the width: the ground under each side, and nothing solid in the body
    for (let j = -Math.floor(body.hw); j <= Math.floor(body.hw); j++) {
      const px = p.x + cs * j, pz = p.z - sn * j, PX = Math.floor(px), PZ = Math.floor(pz);
      if (j) { const gj = Gr.at(px, pz, g); if (gj == null || Math.abs(gj - g) > STEP + 1) { const up = Gr.hit(L, PX, PZ, Math.floor(g) + STEP + 1, Math.floor(g) + WALL); if (up < 0) { if (Math.abs(j) < body.hw - 1) hit('edge', px, pz, g, 2, gj == null ? 'no ground under a side' : `a side ${(gj - g).toFixed(1)} off`); continue; } } }
      const up = Gr.hit(L, PX, PZ, Math.floor(g) + STEP + 1, Math.floor(g) + body.ht);
      if (up >= 0) { const m = mat(L.get(PX, up, PZ)), low = up >= Math.floor(g) + WALL, side = Math.abs(j) > body.hw * CORE; hit(low ? 'low' : side ? 'scrape' : 'wall', px, pz, up, low ? 4 : side ? 3 : 8, m + (low ? `, ${up - Math.floor(g)} cells over the road` : side ? ' at the side of the body' : '')); }
    }
    if (each) each(p, g, null);
  }
  return { spots, n };
}
// is a spot one that stops a vehicle (the others are faults of comfort and looks: it still gets through)
export const BLOCKS = { step: 1, wall: 1, hole: 1, wet: 1 };

// where a place is, in the generator's words: on which road and how far from its axis, on a deck, in which settlement. A finding that
// says "12 cells outside the carriageway" belongs to whoever drew the way; one that says "on road class 3, 5 cells from the axis" to
// whoever put the thing there.
export function where(K, x, z) {
  const { W, T } = K; T.q = 0; T.dk = null; T.at(Math.round(x), Math.round(z)); const out = [];
  const dk = T.dk && T.dk.find(e => e.r.cls !== 5 && e.d <= e.r.w + 8);
  if (dk) out.push(`${dk.d <= dk.r.w ? 'on' : (dk.d - dk.r.w).toFixed(0) + ' cells beyond the edge of'} the deck of a class ${dk.r.cls} road (${dk.d.toFixed(0)} of ${dk.r.w} from its axis)`);
  else if (T.rd && T.rd !== 5 && T.rd !== 7) out.push(`on a class ${T.rd} road (${Math.abs(T.rdl || 0).toFixed(0)} from its axis)`);
  else if (T.rd === 7) out.push('on a railway');
  else if (T.lk) out.push('on the road to town');
  else { const sn = W.Roads.snap(T, x, z, 90, false); out.push(sn ? `${Math.max(0, sn.d - (K.G.RD_CLS[sn.r.cls] || { w: 0 }).w).toFixed(0)} cells outside the carriageway of a class ${sn.r.cls} road` : 'off every road'); }
  const s = W.Settle.at(T, x, z);
  if (s && Math.hypot(x - s.x, z - s.z) < s.R + 3) { const c = planCell(K, s, x, z), SM = W.SM, nm = Object.keys(SM).find(k => SM[k] === c); out.push(c ? `on a ${String(nm).toLowerCase()} cell of the plan` : 'on the bare plan (no street here)'); }
  if (s && Math.hypot(x - s.x, z - s.z) < s.R + 40) out.push(`${Math.hypot(x - s.x, z - s.z) < s.R ? 'in' : 'at the edge of'} ${['village', 'town', 'city'][s.kind] || 'place'} ${s.name}`);
  return out.join(', ');
}

// the cell of a settlement's plan at a point (0: nothing planned there, or outside the plan)
export function planCell(K, s, x, z) { let P; try { P = K.W.Settle.plan(K.L, s); } catch (e) { return 0; } const i = Math.round(x - P.ox), j = Math.round(z - P.oz); return i >= 0 && j >= 0 && i < P.S && j < P.S ? P.m[j * P.S + i] : 0; }
// may a car be here, as the generators see it: on the carriageway of a road (not a footpath), on a deck, in a road tunnel, on the home
// street or the road to town, on the asphalt of a settlement plan (a street, its markings, a car park, a square) or a dirt street of a village
export function drivable(K, x, z) {
  const { W, T } = K, X = Math.round(x), Z = Math.round(z); T.q = 0; T.dk = null; T.at(X, Z);
  if (T.dk && T.dk.some(e => e.r.cls !== 5 && !e.r.rail && e.d <= e.r.w)) return true;
  if (T.rd && T.rd !== 5 && T.rd !== 7 || T.tn || T.lk || T.road(X, Z)) return true;
  // a level crossing: its cells are the railway's (the bed wins them, T.rd 7), the road goes over them. The railway lists its level
  // crossings (r.xs, 35_track.js Rail.prof); without this a way over one counted as 16 to 18 cells off the network (seed 987654321 at 1086,1842)
  if (T.rd === 7 && T.rdr && T.rdr.xs && T.rdr.xs.some(j => j.lc && Math.hypot(j.x - x, j.z - z) <= (K.G.RD_CLS[(j.A.rail ? j.B : j.A).cls] || { w: 24 }).w + 16)) return true;
  if (Z >= W.ROAD.z0 && Z <= W.ROAD.z1 && X >= T.rdx0 && X <= T.rdx1) return true;
  const SM = W.SM;
  for (const s of W.Settle.over(T, x - 2, z - 2, x + 2, z + 2, [])) { if (Math.hypot(x - s.x, z - s.z) > s.R + 3) continue; const c = planCell(K, s, x, z); if (c === SM.ROAD || c === SM.LINE || c === SM.LOT || c === SM.PLAZA || s.kind === 0 && c === SM.PATH) return true; }
  return false;
}
