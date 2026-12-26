// The clear way of a carriageway holds nothing of another bridge: node tools/clearway.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since SP_WAY_GW (src/game/35_span.js Span.way, Span.span). Every bridge was drawn alone: where two roads met at one
// level on their bridges only the parapet, the kerb beam and the lamps of a deck were left out across the other road, and whatever else a
// kind of bridge has over its deck stood in the other carriageway. A track left the home road on its bridge over a lake: the track on a
// suspension bridge of its own, the road on a cable-stayed one, and the hangers and a tower of the first stood in a lane of the second
// (seed 1532667026 forest at 2352,-505: 17 of the 24 places of that world were cut off from the home). Since this version
//   1. the column maker (Span.cell, asked for every column where two ways share a column, in the worlds of the list) puts no block of a
//      bridge into the clear way of another deck or of a road on the ground under it: the height of a tunnel's bore over its surface,
//      across its carriageway. The slab of the bridge itself is not counted: the room between two levels is the planner's (xing.test);
//   2. a span that another road joins at its level (a level junction, the two roads of a corridor) is a plain one: a slab on piers, a
//      viaduct, an arch under the deck, with nothing but a parapet over it, and no pontoon: the two roads are at one height where they
//      meet (a pontoon comes down to the water: a track lay 4 cells under the home road it leaves, seed 1051566186 town + lake);
//   3. the named place: both lanes of the home road and of the track of seed 1532667026 are clear on the real blocks.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since SP_WAY_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Span, Xing, RD_CLS, BRT, SP_FOOT, SP_WAY, SP_WALK, Rail } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = true;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, WORLDS = [[1532667026, 'forest'], [1051566186, 'town', 'lake'], [1433777947, 'mount'], [4242, 'river', 'mount'], [880612074, 'river', 'mount'], [20261129, 'town', 'mount'], [3477181103, 'river', 'mount']];
const NAMED = { 1532667026: [['h1', 60, 78, 12, 'the home road on its bridge over the lake'], ['e2147581951:2147581953', 6, 20, 7, 'the track where it leaves the home road']] };
const KIND = []; for (const k in BRT) KIND[BRT[k]] = k.toLowerCase();
const PLAIN = new Set([BRT.BEAM, BRT.ARCH, BRT.VIA, BRT.DECK, BRT.BASC]);   // (a bridge that opens for ships stays one: the column maker keeps the lanes clear on it)
let T_ = null; const wd = (r, o) => r.cls === 5 ? RD_CLS[5].fb || SP_FOOT : r.rail ? r.w + (o ? Rail.dw(r, o.i, o.t) : 0) : RD_CLS[r.cls].w, hh = r => r.rail ? Rail.clr(T_) : r.cls === 5 ? SP_WALK : SP_WAY;   // the carriageway of a way and its clear height, as Span.cell and Span.way take them
const kind = e => { const r = e.r, s = r.sp && r.sp[r.spi[e.i] >= 0 ? r.spi[e.i] : r.spi[Math.min(r.n - 1, e.i + 1)]]; return s ? KIND[s.ty] : '?'; };
let cols = 0, shut = 0, meets = 0, fancy = 0, steps = 0;
for (const [seed, ...site] of WORLDS) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site.length ? { site } : {}) }), { T, L } = K; T_ = T; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), P = Span.pal(L);
  const roads = Roads.all(T, N, -R, -R, R, R).roads, seen = new Set(), by = {}; let n = 0, s = 0, first = '';
  // 1. the column maker in every column two ways share
  const check = (x, z) => { const k = x + ',' + z; if (seen.has(k)) return; seen.add(k); T.q = 0; const g = Math.floor(T.at(x, z)), D = T.dk; if (!D) return; const rg = T.rdg ? T.rd || 1 : 0, gr = rg ? T.rdr : null, wl = T.wl, B = [];
    for (const o of D) if (o.d <= wd(o.r, o)) B.push({ lo: Math.floor(o.y), hi: Math.floor(o.y) + hh(o.r), e: o, r: o.r });
    if (gr) B.push({ lo: g, hi: g + hh(gr), e: null, r: gr });
    if (B.length < 2 && !(B.length && D.length > 1)) return; n++; let hit = '';
    for (const e of D) { const y = Math.floor(e.y), ys = []; Span.cell(P, (X, Y, Z) => { if (X === x && Z === z) ys.push(Y); }, x, z, g, wl, e, rg, D, -1);
      for (const b of B) { if (b.e === e || b.r === e.r) continue; const Y = ys.find(Y => Y >= b.lo && Y < b.hi && !(Y >= y - 4 && Y < y)); if (Y !== undefined && !hit) { hit = `the ${kind(e)} bridge of ${e.r.key} has a block at ${x},${Y},${z} in the clear way of ${b.r.key} (class ${b.r.cls}, its surface at ${b.lo}${b.e ? '' : ', on the ground'})`; const kk = kind(e) + (b.r.rail ? ' over a railway' : b.r.cls === 5 ? ' over a footpath' : ' over a road') + (E.DY ? ' +' + (Y - b.lo) : ''); by[kk] = (by[kk] || 0) + 1; } } }
    if (hit) { s++; if (!first) first = hit; if (V && s <= 12) console.log('    ' + hit); } };
  for (const r of roads) { if (!r.br || !r.hy) continue; const w = wd(r) + 4;
    for (let i = 0; i + 1 < r.n; i++) { if (!r.br[i] && !r.br[i + 1]) continue; const dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d; let two = false;
      for (const t of [0, .5]) for (let l = -w; l <= w && !two; l += 5) { T.q = 0; T.at(Math.round(r.px[i] + dx * t + nx * l), Math.round(r.pz[i] + dz * t + nz * l)); if (T.dk && (T.dk.length > 1 || T.rdg)) two = true; }
      if (two) for (let a = 0; a < d; a++) for (let l = -w; l <= w; l++) check(Math.round(r.px[i] + dx * a / d + nx * l), Math.round(r.pz[i] + dz * a / d + nz * l)); } }
  // 2. the spans that another road joins at its level
  const done = new Set(), ya = (q, c) => { const i = Math.max(0, Math.min(q.n - 2, Math.floor(c))); return q.hy[i] + (q.hy[i + 1] - q.hy[i]) * (c - i); }; let m = 0, f = 0, ff = '', st = 0, fst = '';
  for (const r of roads) { if (r.cls === 5 || r.ramp || !r.hy) continue; for (const h of Xing.holds(T, N, r)) { const j = h.j; if (!j || j.far || !(j.sg || j.up < 0) || done.has(j)) continue; done.add(j);
    for (const q of [j.A, j.B]) if (!q.hy) Span.prof(T, N, q);
    { const a = ya(j.A, j.iA), b = ya(j.B, j.iB), dk = q => q.br && q.br[Math.max(0, Math.min(q.n - 1, Math.round(q === j.A ? j.iA : j.iB)))]; if ((dk(j.A) || dk(j.B)) && Math.abs(a - b) > 1.5) { st++; if (!fst) fst = `${j.A.key} is at ${a.toFixed(1)} and ${j.B.key} at ${b.toFixed(1)} where they meet on a deck at ${Math.round(j.x)},${Math.round(j.z)}`; } }
    for (const [q, c] of [[j.A, j.iA], [j.B, j.iB]]) { const i = Math.max(0, Math.min(q.n - 1, Math.round(c))); if (!q.br || !q.br[i] || !q.sp) continue; const sp = q.sp[q.spi[i]]; if (!sp || sp.nav) continue; m++;   // (a span over a sea lane keeps its one form, 38_seaway.js)
      if (!PLAIN.has(sp.ty)) { f++; if (!ff) ff = `the ${KIND[sp.ty]} span of ${q.key} (class ${q.cls}, ${Math.round(sp.L)} cells) is joined at its level by ${(q === j.A ? j.B : j.A).key} at ${Math.round(q.px[i])},${Math.round(q.pz[i])}`; } } } }
  // 3. the named places on the real blocks: a bus (13 cells) over both lanes
  for (const [key, i0, i1, lane, what] of NAMED[seed] || []) { const r = roads.find(r => String(r.key) === key); if (!r) { fail(`seed ${seed}: the named road ${key} is not in the world`); continue; } let wall = 0, deck = 0, at = '';
    for (let i = i0; i < Math.min(i1, r.n - 1); i++) for (let t = 0; t < 1; t += .25) { const dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1, y = Math.floor(r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t); if (r.br[i]) deck++;
      for (const sg of [-1, 1]) { const X = Math.round(r.px[i] + dx * t - dz / d * lane * sg), Z = Math.round(r.pz[i] + dz * t + dx / d * lane * sg); for (let Y = y + 1; Y <= y + 13; Y++) if (L.get(X, Y, Z)) { wall++; if (!at) at = `${X},${Y},${Z}`; } } }
    if (!deck) fail(`seed ${seed}: ${what} (${key}, points ${i0} to ${i1}) is on no deck: the place is not the one the test names`);
    if (wall) miss(`seed ${seed}: ${what}: ${wall} blocks in the 13 cells over its lanes, the first at ${at}`); else if (V) console.log(`  seed ${seed}: ${what}: both lanes clear`); }
  cols += n; shut += s; meets += m; fancy += f; steps += st;
  if (st) miss(`seed ${seed}: ${st} junctions on a deck have their two roads at two heights: ${fst}`);
  if (s) miss(`seed ${seed}: ${s} of ${n} columns two ways share have a block in a clear way (${Object.entries(by).map(e => e[1] + ' ' + e[0]).join(', ')}): ${first}`); else if (V) console.log(`  seed ${seed}: ${n} columns two ways share, each clear`);
  if (f) miss(`seed ${seed}: ${f} of ${m} spans a road joins at their level are no plain ones: ${ff}`); else if (V) console.log(`  seed ${seed}: ${m} spans a road joins at their level, each a plain one`);
  forget(K);
}
console.log(`  ${cols} columns two ways share, ${shut} with a block in a clear way; ${meets} spans joined at their level, ${fancy} of them no plain ones, ${steps} junctions on a deck at two heights`);
if (ON && !cols) fail('no two ways share a column in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ clearway'); process.exit(bad ? 1 : 0);
